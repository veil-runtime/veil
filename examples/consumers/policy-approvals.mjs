import assert from 'node:assert/strict';
import { createApprovalManager, createMemoryApprovalStore } from '@veil-runtime/runtime-approvals';
import { createEvidenceChain, verifyEvidence } from '@veil-runtime/runtime-evidence';
import { createPolicyComposer } from '@veil-runtime/runtime-policy';

const policy = createPolicyComposer([
  { id: 'allow-reviewed', order: 1, async evaluate() { return { decision: 'allow' }; } },
], { version: 'local-v1' });
const decision = await policy.evaluate({
  caller: { subject: 'caller' },
  capability: { name: 'file.createText', risk: 'write' },
});
assert.equal(decision.decision, 'allow');

const manager = createApprovalManager({
  store: createMemoryApprovalStore(),
  policy: {
    policyDigest: decision.policyDigest,
    async evaluate() { return { decision: 'allow', policyDigest: decision.policyDigest }; },
  },
  async authorizeApprover() { return { decision: 'allow' }; },
});
const approval = await manager.issue({
  approver: { subject: 'approver' },
  caller: { subject: 'caller' },
  jobId: 'job',
  stepId: 'step',
  operationDigest: 'operation',
  capability: 'file.createText',
  risk: 'write',
  policyDigest: decision.policyDigest,
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
});
const consumed = await manager.consume({
  approvalId: approval.approvalId,
  caller: { subject: 'caller' },
  jobId: 'job',
  stepId: 'step',
  operationDigest: 'operation',
  policyDigest: decision.policyDigest,
});
assert.equal(consumed.approvalId, approval.approvalId);

const chain = createEvidenceChain({
  jobId: 'job',
  submissionId: 'submission',
  producer: 'consumer-example',
  operationDigest: 'operation',
  policyDigest: decision.policyDigest,
});
const first = chain.append({ kind: 'started', eventTime: new Date().toISOString(), payload: { approvalId: approval.approvalId } });
const last = chain.append({
  kind: 'completed',
  eventTime: new Date().toISOString(),
  payload: { outcome: 'success' },
  terminal: true,
});
const checked = verifyEvidence([first, last], { expectedHead: last.recordHash, expectedOutcome: 'success' });
assert.equal(checked.valid, true);
console.log(JSON.stringify({
  policy: decision.decision,
  approval: consumed.approvalId,
  evidence: checked.valid,
}));
