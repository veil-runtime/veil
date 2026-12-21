// Package-owned qualification for canonical evidence verification.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const evidence = requireFromRoot('./packages/runtime-evidence/index.js') as typeof import('../index.js');

test('evidence canonicalization and verification accept a complete chain', () => {
  assert.equal(evidence.canonicalEvidence({ b: 2, a: 1 }), '{"a":1,"b":2}');
  const chain = evidence.createEvidenceChain({ jobId: 'job', submissionId: 'submission', producer: 'runtime', operationDigest: 'op', policyDigest: 'policy' });
  const first = chain.append({ kind: 'started', eventTime: '2026-12-21T00:00:00.000Z', payload: { value: 'x' } });
  const last = chain.append({ kind: 'completed', eventTime: '2026-12-21T00:00:01.000Z', payload: { outcome: 'success' }, terminal: true });
  const checked = evidence.verifyEvidence([first, last], { expectedHead: last.recordHash, expectedOutcome: 'success' });
  assert.equal(checked.valid, true);
  assert.equal(checked.complete, true);
});

test('evidence verification rejects gaps, mutation and truncated prefixes', () => {
  const chain = evidence.createEvidenceChain({ jobId: 'job', submissionId: 'submission', producer: 'runtime', operationDigest: 'op', policyDigest: 'policy' });
  const first = chain.append({ kind: 'started', eventTime: '2026-12-21T00:00:00.000Z', payload: null });
  const terminal = chain.append({ kind: 'completed', eventTime: '2026-12-21T00:00:01.000Z', payload: { outcome: 'success' }, terminal: true });
  const altered = { ...terminal, payload: { outcome: 'failed' } };
  assert.equal(evidence.verifyEvidence([first, altered]).valid, false);
  assert.equal(evidence.verifyEvidence([first]).complete, false);
  const openChain = evidence.createEvidenceChain({ jobId: 'job-2', submissionId: 'submission-2', producer: 'runtime', operationDigest: 'op', policyDigest: 'policy' });
  assert.throws(() => openChain.append({ kind: 'later', eventTime: '2026-12-21T00:00:02.000Z', completeness: 'truncated' }), /completeness/);
  assert.throws(() => evidence.canonicalEvidence(Number.NaN), /non-finite/);
  assert.throws(() => evidence.canonicalEvidence('\ud800'), /ill-formed/);
});
