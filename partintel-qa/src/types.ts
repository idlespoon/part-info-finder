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
  milestone: '0.2.0';
  gitRemoteVerified: false;
  productionChanges: false;
  checks: CiCheckResult[];
  failures: FailureEvent[];
}

export interface AnalysisResult {
  generatedAt: string;
  defects: ClassifiedDefect[];
  issues: IssueDraft[];
  duplicates: Array<{ fingerprint: string; existingTitle: string }>;
  founderApprovalsRequired: string[];
  productionCodeModified: false;
}
