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
  const expiring = await manager.issue({ ...input(), expiresAt: new Date(Date.now() + 40).toISOString() });
  await new Promise(resolve => setTimeout(resolve, 60));
  await assert.rejects(() => manager.consume({ approvalId: expiring.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /not usable/);
});

test('approval consumption rechecks expiry after policy evaluation', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let holdConsume = false;
  const policy = { policyDigest: 'policy-1', async evaluate() {
    if (holdConsume) await gate;
    return { decision: 'allow', policyDigest: 'policy-1' };
  } };
  const manager = createApprovalManager({ store: createMemoryApprovalStore(), policy, async authorizeApprover() { return { decision: 'allow' }; } });
  const approval = await manager.issue({ ...input(), expiresAt: new Date(Date.now() + 50).toISOString() });
  holdConsume = true;
  const pending = manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' });
  await new Promise(resolve => setTimeout(resolve, 80));
  release();
  await assert.rejects(() => pending, /not usable/);
});

test('consumed approvals cannot be rewritten by a later revoke', async () => {
  const store = createMemoryApprovalStore();
  const manager = createApprovalManager({ store, policy: { async evaluate() { return { decision: 'allow', policyDigest: 'policy-1' }; } },
    async authorizeApprover() { return { decision: 'allow' }; } });
  const approval = await manager.issue(input());
  await manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' });
  await assert.rejects(() => manager.revoke(approval.approvalId, { subject: 'revoker' }), /not usable/);
  assert.equal((await store.get(approval.approvalId)).state, 'consumed');
});

test('revoke and supersede require authorization and an eligible replacement', async () => {
  const store = createMemoryApprovalStore();
  const manager = createApprovalManager({
    store,
    policy: { async evaluate() { return { decision: 'allow', policyDigest: 'policy-1' }; } },
    async authorizeApprover(input: { actor?: { subject: string }; approver: { subject: string }; action?: string }) {
      const subject = input.actor?.subject ?? input.approver.subject;
      return { decision: subject === 'approver' || subject === 'revoker' ? 'allow' : 'deny' };
    },
  });
  const approval = await manager.issue(input());
  await assert.rejects(() => manager.revoke(approval.approvalId, { subject: 'unrelated-stranger' }), /not authorized/);
  assert.equal((await store.get(approval.approvalId)).state, 'usable');
  await manager.revoke(approval.approvalId, { subject: 'revoker' });
  await assert.rejects(() => manager.consume({ approvalId: approval.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /not usable/);

  const original = await manager.issue(input());
  await assert.rejects(() => manager.supersede(original.approvalId, 'does-not-exist', { subject: 'approver' }), /not usable/);
  assert.equal((await store.get(original.approvalId)).state, 'usable');
  const replacement = await manager.issue(input());
  await assert.rejects(() => manager.supersede(original.approvalId, replacement.approvalId, { subject: 'unrelated-stranger' }), /not authorized/);
  const superseded = await manager.supersede(original.approvalId, replacement.approvalId, { subject: 'approver' });
  assert.equal(superseded.state, 'superseded');
  await assert.rejects(() => manager.consume({ approvalId: original.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' }), /not usable/);
  assert.equal((await manager.consume({ approvalId: replacement.approvalId, caller: { subject: 'caller' }, jobId: 'job', stepId: 'step', operationDigest: 'operation', policyDigest: 'policy-1' })).approvalId, replacement.approvalId);
});
