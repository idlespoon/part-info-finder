import type { ApprovalQueue } from './approval-queue';
import { pendingApprovals } from './approval-queue';
import type { CostLedger } from './costs';
import type { ClassifiedDependencyPr } from './dependency-policy';
import type { IssueLifecycleReport } from './issue-lifecycle';
import type { MonitorReport } from './monitor';
import type { PullRequestReadiness } from './pr-readiness';
import type { RootCauseReport } from './root-cause';

export interface FounderDecision {
  action: string;
  riskLevel: 'low' | 'medium' | 'high';
  recommendedDecision: string;
  expectedConsequences: string;
}

export interface FounderOperationsReport {
  generatedAt: string;
  milestone: '0.2.6';
  aiUsed: false;
  productionCodeModified: false;
  autoMerge: false;
  autoDeploy: false;
  systemHealth: {
    githubActionsStatus: string;
    activeFailures: number;
    newFailures: string[];
    resolvedFailures: string[];
    rootCauseCount: number;
  };
  developmentStatus: {
    openPullRequests: Array<{ number: number; title: string; readiness: string }>;
    mergeReadyPullRequests: number[];
    blockedPullRequests: number[];
    dependencyUpdates: ClassifiedDependencyPr[];
  };
  automationStatus: {
    n8nWorkflowStatus: string;
    lastSuccessfulExecution: string | null;
    failedExecutions: number | null;
    estimatedOperatingCostUsd: number;
  };
  founderDecisions: FounderDecision[];
  integration?: {
    pullRequest14State: string | null;
    pullRequest14MergedAt: string | null;
    pullRequest14MergedBy: string | null;
    mainVercelStatus: string | null;
    mainVercelUrl: string | null;
    githubDeployments: number | null;
  };
}

function dependencyCloseRecommendation(updates: ClassifiedDependencyPr[]): string {
  const closable = updates.filter((item) => item.recommendClose).map((item) => `#${item.number}`);
  const review = updates.filter((item) => item.classification === 'REQUIRES_SECURITY_REVIEW').map((item) => `#${item.number}`);
  const closeText = closable.length ? `Recommend closure only after authorization: ${closable.join(', ')}.` : 'No Dependabot pull request is recommended for closure.';
  const reviewText = review.length ? ` Hold for security review: ${review.join(', ')}.` : '';
  return `Do not close until explicitly authorized. ${closeText}${reviewText}`;
}

export function buildFounderOperationsReport(input: {
  monitor: MonitorReport;
  rootCauses: RootCauseReport;
  lifecycle: IssueLifecycleReport;
  queue: ApprovalQueue;
  costs: CostLedger;
  pullRequests: PullRequestReadiness[];
  dependencyUpdates: ClassifiedDependencyPr[];
  n8n: {
    workflowStatus: string;
    lastSuccessfulExecution: string | null;
    failedExecutions: number | null;
  };
  integration?: FounderOperationsReport['integration'];
}): FounderOperationsReport {
  const pending = pendingApprovals(input.queue);
  const pr14Open = input.pullRequests.some((pr) => pr.number === 14);
  const pr14State = input.integration?.pullRequest14State || (pr14Open ? 'OPEN' : null);
  return {
    generatedAt: new Date().toISOString(),
    milestone: '0.2.6',
    aiUsed: false,
    productionCodeModified: false,
    autoMerge: false,
    autoDeploy: false,
    systemHealth: {
      githubActionsStatus:
        input.monitor.failedRuns > 0
          ? 'failing-runs-present'
          : input.monitor.runs.some((run) => run.status && run.status !== 'completed')
            ? 'in-progress'
            : 'green',
      activeFailures: input.monitor.failedRuns,
      newFailures: input.lifecycle.newFailures.map((issue) => issue.signature),
      resolvedFailures: input.lifecycle.resolvedThisPoll.map((issue) => issue.signature),
      rootCauseCount: input.rootCauses.groupCount,
    },
    developmentStatus: {
      openPullRequests: input.pullRequests.map((pr) => ({
        number: pr.number,
        title: pr.title,
        readiness: pr.readiness,
      })),
      mergeReadyPullRequests: input.pullRequests.filter((pr) => pr.readiness === 'merge-ready').map((pr) => pr.number),
      blockedPullRequests: input.pullRequests.filter((pr) => pr.readiness === 'blocked').map((pr) => pr.number),
      dependencyUpdates: input.dependencyUpdates,
    },
    automationStatus: {
      n8nWorkflowStatus: input.n8n.workflowStatus,
      lastSuccessfulExecution: input.n8n.lastSuccessfulExecution,
      failedExecutions: input.n8n.failedExecutions,
      estimatedOperatingCostUsd: input.costs.estimatedCostUsd,
    },
    integration: input.integration,
    founderDecisions: [
      {
        action: pr14State === 'MERGED' ? 'Review PR #14 merge outcome' : 'Merge PR #14',
        riskLevel: 'high',
        recommendedDecision:
          pr14State === 'MERGED'
            ? 'PR #14 is already merged. Confirm whether the Vercel deployment on main is production before any further merge or promote action.'
            : 'Hold merge until Vercel production-deploy behavior is confirmed.',
        expectedConsequences:
          input.integration?.mainVercelStatus
            ? `Main currently reports Vercel status ${input.integration.mainVercelStatus}. GitHub deployments API count: ${input.integration.githubDeployments ?? 'unavailable'}.`
            : 'Merging to main may create a Vercel deployment because Git integration already built a preview for this pull request.',
      },
      {
        action: 'Close Dependabot pull requests',
        riskLevel: 'medium',
        recommendedDecision: dependencyCloseRecommendation(input.dependencyUpdates),
        expectedConsequences: 'Closing held majors reduces CI noise. Closing a security update without review could leave a vulnerability unpatched.',
      },
      {
        action: 'Replace GitHub monitoring credentials',
        riskLevel: 'medium',
        recommendedDecision: 'Create a read-only token first. Do not revoke the current login until the replacement is tested.',
        expectedConsequences: 'Least-privilege monitoring. A premature revoke would stop live GitHub polling.',
      },
      {
        action: 'Remount shared n8n',
        riskLevel: 'medium',
        recommendedDecision: 'Do not recreate or restart the shared container while Supplier workflows use it.',
        expectedConsequences: 'A remount would change /files to the DevOps worktree and interrupt the current Supplier n8n environment.',
      },
      ...pending.slice(0, 8).map((item) => ({
        action: item.title,
        riskLevel: item.action === 'deploy' || item.action === 'merge' ? ('high' as const) : ('medium' as const),
        recommendedDecision: 'Leave pending until the founder records an explicit decision.',
        expectedConsequences: 'No code change, merge, deploy, or paid automation occurs while the item remains pending.',
      })),
    ],
  };
}
