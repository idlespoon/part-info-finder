export type CheckName =
  | 'install'
  | 'typecheck'
  | 'lint'
  | 'unit'
  | 'build'
  | 'security'
  | 'automation'
  | 'workflow'
  | 'secrets'
  | 'unknown';

export type DefectClass =
  | 'DEPENDENCY'
  | 'TYPE_ERROR'
  | 'LINT'
  | 'UNIT_TEST'
  | 'BUILD'
  | 'SECURITY'
  | 'SECRET_EXPOSURE'
  | 'ENVIRONMENT'
  | 'CONFIGURATION'
  | 'FLAKY_SUSPECTED'
  | 'UNKNOWN';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface FailureEvent {
  check: CheckName;
  suite?: string;
  name: string;
  message: string;
  file?: string;
  line?: number;
  raw?: string;
}

export interface ClassifiedDefect {
  fingerprint: string;
  defectClass: DefectClass;
  severity: Severity;
  title: string;
  likelyRootCause: string;
  evidence: string[];
  recommendedRegressionTests: string[];
  requiresFounderApproval: boolean;
  autoFixAllowed: false;
}

export interface IssueDraft {
  fingerprint: string;
  title: string;
  body: string;
  labels: string[];
  duplicateOf?: string;
}

export interface KnownIssue {
  fingerprint: string;
  title: string;
  status: 'open' | 'resolved';
}

export interface CiCheckResult {
  name: CheckName;
  command: string;
  ok: boolean;
  exitCode: number;
  durationMs: number;
  stdout: string;
  stderr: string;
}

export interface CiReport {
  generatedAt: string;
  project: 'PartIntel';
  milestone: string;
  gitRemoteVerified: false;
  productionChanges: false;
  nodeVersion?: string;
  platform?: string;
  checks: CiCheckResult[];
  failures: FailureEvent[];
}

export type WorkstreamOwner = 'devops' | 'mvp' | 'supplier' | 'founder';

export interface DevelopmentTask {
  id: string;
  title: string;
  owningWorkstream: WorkstreamOwner;
  recommendedAction: string;
  requiresFounderApproval: true;
  autoFixAllowed: false;
}

export interface DefectDiagnosisReport {
  generatedAt: string;
  milestone: '0.2.2';
  source: 'ci-report' | 'github-run' | 'log';
  aiUsed: false;
  productionCodeModified: false;
  autoFixAllowed: false;
  founderApprovalRequired: boolean;
  defects: ClassifiedDefect[];
  issues: IssueDraft[];
  duplicates: Array<{ fingerprint: string; existingTitle: string }>;
  developmentTasks: DevelopmentTask[];
  recommendedActions: string[];
}

export interface AnalysisResult {
  generatedAt: string;
  defects: ClassifiedDefect[];
  issues: IssueDraft[];
  duplicates: Array<{ fingerprint: string; existingTitle: string }>;
  founderApprovalsRequired: string[];
  productionCodeModified: false;
}
