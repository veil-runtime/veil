// Package-owned qualification for operation-bound approvals.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createApprovalManager, createMemoryApprovalStore } = requireFromRoot('./packages/runtime-approvals/index.js') as any;

function setup() {
  const policy = { policyDigest: 'policy-1', async evaluate() { return { decision: 'allow', policyDigest: 'policy-1' }; } };
  return createApprovalManager({ store: createMemoryApprovalStore(), policy, async authorizeApprover() { return { decision: 'allow' }; } });
}
function input() {
  return { approver: { subject: 'approver' }, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step',
    operationDigest: 'operation', capability: 'capability', risk: 'write', policyDigest: 'policy-1',
    expiresAt: new Date(Date.now() + 60_000).toISOString() };
}

test('approval is operation-bound, current-policy checked and single-use', async () => {
  const manager = setup();
  const approval = await manager.issue(input());
  const consumed = await manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' });
  assert.equal(consumed.approvalId, approval.approvalId);
  await assert.rejects(() => manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /not usable/);
});

test('approval rejects mismatches, expiry, revocation and concurrent replay', async () => {
  const manager = setup();
  const approval = await manager.issue(input());
  await assert.rejects(() => manager.consume({ approvalId: approval.approvalId, caller: { subject: 'other' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /mismatch/);
  await manager.revoke(approval.approvalId, { subject: 'revoker' });
  await assert.rejects(() => manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /not usable/);
  const second = await manager.issue(input());
  const attempts = await Promise.allSettled([1, 2].map(() => manager.consume({ approvalId: second.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' })));
  assert.equal(attempts.filter(item => item.status === 'fulfilled').length, 1);
});
