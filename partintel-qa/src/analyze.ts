import { classifyFailure } from './classify';
import { draftIssue, findDuplicate } from './issues';
import { failuresFromReport } from './parse';
import type { AnalysisResult, CiReport, FailureEvent, KnownIssue } from './types';

export function analyzeFailures(failures: FailureEvent[], known: KnownIssue[] = []): AnalysisResult {
  const defects = failures.map(classifyFailure);
  const issues = defects.map((defect) => draftIssue(defect, known));
  const duplicates = defects
    .map((defect) => {
      const existing = findDuplicate(defect, known);
      return existing ? { fingerprint: defect.fingerprint, existingTitle: existing.title } : null;
    })
    .filter((item): item is { fingerprint: string; existingTitle: string } => item !== null);

  return {
    generatedAt: new Date().toISOString(),
    defects,
    issues,
    duplicates,
    founderApprovalsRequired: defects
      .filter((defect) => defect.requiresFounderApproval)
      .map((defect) => defect.title),
    productionCodeModified: false,
  };
}

export function analyzeReport(report: CiReport, known: KnownIssue[] = []): AnalysisResult {
  return analyzeFailures(failuresFromReport(report), known);
}
