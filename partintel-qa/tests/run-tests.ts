import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { analyzeFailures, analyzeReport } from '../src/analyze';
import { classifyFailure } from '../src/classify';
import { fingerprintFailure } from '../src/fingerprint';
import { parseFailureLog } from '../src/parse';
import { containsSecretLikeValue, redactSecrets } from '../src/redact';
import type { CiReport, KnownIssue } from '../src/types';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void): void {
  try {
    fn();
    passed += 1;
    console.log('PASS  ' + name);
  } catch (error) {
    failed += 1;
    const message = error instanceof Error ? error.message : String(error);
    console.log('FAIL  ' + name + ' — ' + message);
  }
}

test('redacts GitHub tokens and database URLs', () => {
  const redacted = redactSecrets('token ghp_abcdefghijklmnopqrstuvwxyz123456 and postgres://user:pass@host/db');
  assert.equal(redacted.includes('ghp_'), false);
  assert.equal(redacted.includes('postgres://user:pass'), false);
  assert.equal(containsSecretLikeValue('hello world'), false);
  assert.equal(containsSecretLikeValue('apiKey: null'), false);
  assert.equal(containsSecretLikeValue('spending authorization: **$0.00**'), false);
  assert.equal(containsSecretLikeValue("apiKey: 'live-production-secret-value'"), true);
  assert.equal(containsSecretLikeValue('postgresql://localhost:5432/partintel'), false);
  assert.equal(containsSecretLikeValue('postgres://user:pass@host/db'), true);
  assert.equal(containsSecretLikeValue('const apiKey = process.env.OPENAI_API_KEY;'), false);
});

test('parses unit test failure lines', () => {
  const failures = parseFailureLog('unit', 'FAIL  scoring is deterministic — expected 10, got 11');
  assert.equal(failures.length, 1);
  assert.equal(failures[0].name, 'scoring is deterministic');
});

test('classifies TypeScript errors', () => {
  const defect = classifyFailure({
    check: 'typecheck',
    name: 'TS2322',
    message: 'Type string is not assignable to type number',
    file: 'src/example.ts',
    line: 12,
  });
  assert.equal(defect.defectClass, 'TYPE_ERROR');
  assert.equal(defect.autoFixAllowed, false);
});

test('classifies unit failures and recommends a regression test', () => {
  const defect = classifyFailure({
    check: 'unit',
    name: 'duplicate detection flags same Cleveland company',
    message: 'expected DUPLICATE, got UNIQUE',
  });
  assert.equal(defect.defectClass, 'UNIT_TEST');
  assert.ok(defect.recommendedRegressionTests.length > 0);
});

test('fingerprints are stable across numeric noise', () => {
  const a = fingerprintFailure({ check: 'unit', name: 'score', message: 'expected 10, got 11' });
  const b = fingerprintFailure({ check: 'unit', name: 'score', message: 'expected 12, got 13' });
  assert.equal(a, b);
});

test('detects duplicate issues by fingerprint', () => {
  const failure = {
    check: 'unit' as const,
    name: 'duplicate detection flags same Cleveland company',
    message: 'expected DUPLICATE, got UNIQUE',
  };
  const first = analyzeFailures([failure]);
  const known: KnownIssue[] = [
    { fingerprint: first.defects[0].fingerprint, title: first.defects[0].title, status: 'open' },
  ];
  const second = analyzeFailures([failure], known);
  assert.equal(second.duplicates.length, 1);
  assert.equal(second.issues[0].duplicateOf, first.defects[0].fingerprint);
});

test('analysis never claims production code was modified', () => {
  const report = JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'fixtures', 'sample-ci-failure.json'), 'utf8')
  ) as CiReport;
  const result = analyzeReport(report);
  assert.equal(result.productionCodeModified, false);
  assert.equal(result.defects[0].autoFixAllowed, false);
  assert.ok(result.issues[0].body.includes('Do not merge to main'));
});

test('issue drafts do not include raw secrets', () => {
  const result = analyzeFailures([
    {
      check: 'secrets',
      name: 'log leak',
      message: 'found postgres://neon:secret@ep-example.neon.tech/neondb',
    },
  ]);
  assert.equal(result.issues[0].body.includes('postgres://neon:secret'), false);
  assert.equal(result.defects[0].requiresFounderApproval, true);
});

test('QA reports can be written without touching application source', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'partintel-qa-'));
  const out = path.join(dir, 'analysis.json');
  const result = analyzeFailures([
    { check: 'lint', name: 'no-unused-vars', message: 'x is defined but never used', file: 'src/cli.ts', line: 4 },
  ]);
  fs.writeFileSync(out, JSON.stringify(result, null, 2));
  assert.equal(fs.existsSync(out), true);
  assert.equal(result.productionCodeModified, false);
});

console.log('');
console.log(passed + ' passed, ' + failed + ' failed');
if (failed) process.exit(1);
