import { analyzeFailures } from './analyze';
import type {
  AnalysisResult,
  DefectDiagnosisReport,
  DevelopmentTask,
  FailureEvent,
  KnownIssue,
  WorkstreamOwner,
} from './types';

function ownerFromEvidence(evidence: string[]): WorkstreamOwner {
  const blob = evidence.join(' ').toLowerCase();
  if (blob.includes('partinfo-finder') || blob.includes('next.js')) return 'mvp';
  if (blob.includes('partintel-automation') || blob.includes('supplier')) return 'supplier';
  if (blob.includes('partintel-qa') || blob.includes('.github') || blob.includes('workflow')) return 'devops';
  return 'founder';
}

function taskFromDefect(
  fingerprint: string,
  title: string,
  rootCause: string,
  evidence: string[],
  index: number
): DevelopmentTask {
  return {
    id: `task-${fingerprint}-${index + 1}`,
    title: `Investigate ${title}`,
    owningWorkstream: ownerFromEvidence(evidence),
    recommendedAction: `${rootCause} Prepare a founder-reviewed fix. Do not modify code, merge, or deploy from this diagnosis.`,
    requiresFounderApproval: true,
    autoFixAllowed: false,
  };
}

function ownerFromContext(evidence: string[], branch = '', job = ''): WorkstreamOwner {
  const blob = `${evidence.join(' ')} ${branch} ${job}`.toLowerCase();
  if (blob.includes('partinfo-finder') || blob.includes('next.js')) return 'mvp';
  if (blob.includes('partintel-automation') || blob.includes('supplier')) return 'supplier';
  if (blob.includes('partintel-qa') || blob.includes('.github') || blob.includes('workflow') || blob.includes('qa foundation')) {
    return 'devops';
  }
  return ownerFromEvidence(evidence);
}

export function diagnoseFailures(
  failures: FailureEvent[],
  known: KnownIssue[] = [],
  source: DefectDiagnosisReport['source'] = 'log',
  context: { branch?: string } = {}
): DefectDiagnosisReport {
  const analysis: AnalysisResult = analyzeFailures(failures, known);
  const developmentTasks = analysis.defects.map((defect, index) => {
    const failure = failures[index];
    const task = taskFromDefect(defect.fingerprint, defect.title, defect.likelyRootCause, defect.evidence, index);
    task.owningWorkstream = ownerFromContext(defect.evidence, context.branch || '', failure?.suite || '');
    return task;
  });
  const recommendedActions = [
    'Review the structured defect drafts before any code change.',
    'Keep GitHub issue creation, merges, and production deploys founder-controlled.',
    ...analysis.defects.flatMap((defect) => defect.recommendedRegressionTests.slice(0, 1)),
  ];

  return {
    generatedAt: new Date().toISOString(),
    milestone: '0.2.2',
    source,
    aiUsed: false,
    productionCodeModified: false,
    autoFixAllowed: false,
    founderApprovalRequired: analysis.defects.length > 0,
    defects: analysis.defects,
    issues: analysis.issues,
    duplicates: analysis.duplicates,
    developmentTasks,
    recommendedActions,
  };
}
