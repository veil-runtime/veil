// Cross-package integration qualification; not a Core contract test.
import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { OperatorRuntime, type ExecutionContext } from '../src/index.js';
import type { RuntimeAdapter } from '../packages/runtime-adapter/index.js';
import type { PolicyComposer } from '../packages/runtime-policy/index.js';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createRuntimeAdapter } = requireFromRoot('./packages/runtime-adapter/index.js') as { createRuntimeAdapter(runtime: OperatorRuntime): RuntimeAdapter };
const { createPolicyComposer } = requireFromRoot('./packages/runtime-policy/index.js') as { createPolicyComposer(policies: unknown[], options?: { version?: string }): PolicyComposer };
const { createRuntimeService } = requireFromRoot('./packages/runtime-service/index.js') as any;
const { createApprovalManager, createMemoryApprovalStore } = requireFromRoot('./packages/runtime-approvals/index.js') as any;
const { createEvidenceChain, verifyEvidence } = requireFromRoot('./packages/runtime-evidence/index.js') as any;
const { createSigner, verifySignature } = requireFromRoot('./packages/runtime-signing/index.js') as any;

test('authorized foundations compose without bypassing Core authority', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'foundations.integration.read';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'integration fixture', risk: 'read',
    async execute(_input, context?: ExecutionContext) { return { caller: context?.caller?.subject }; },
  }] });
  const adapter = createRuntimeAdapter(runtime);
  const policy = createPolicyComposer([{ id: 'runtime-allow', order: 1, async evaluate() { return { decision: 'allow' as const }; } }]);
  const service = createRuntimeService({ adapter, policy, authenticate: async () => ({ subject: 'alice' }) });
  const job = await service.submit({ requestId: 'integration-1', plan: { version: '1.0', steps: [{ id: 'step', capability: name, input: {} }] } });
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result, { caller: 'alice' });
  assert.equal((await service.listJobs()).length, 1);

  const approvals = createApprovalManager({
    store: createMemoryApprovalStore(),
    async authorizeApprover() { return { decision: 'allow' }; },
    policy: { async evaluate() { return { decision: 'allow', policyDigest: policy.digest }; } },
  });
  const approval = await approvals.issue({ approver: { subject: 'maintainer' }, caller: { subject: 'alice' }, jobId: job.id,
    stepId: 'step', operationDigest: 'operation-1', capability: name, risk: 'read', policyDigest: policy.digest,
    expiresAt: new Date(Date.now() + 60_000).toISOString() });
  assert.equal((await approvals.consume({ approvalId: approval.approvalId, caller: { subject: 'alice' }, jobId: job.id,
    stepId: 'step', operationDigest: 'operation-1', policyDigest: policy.digest })).approvalId, approval.approvalId);

  const chain = createEvidenceChain({ jobId: job.id, submissionId: 'integration-1', producer: 'runtime', operationDigest: 'operation-1', policyDigest: policy.digest });
  const started = chain.append({ kind: 'started', eventTime: '2026-12-21T00:00:00.000Z', payload: { caller: 'alice' } });
  const completed = chain.append({ kind: 'completed', eventTime: '2026-12-21T00:00:01.000Z', payload: { outcome: job.outcome }, terminal: true });
  assert.equal(verifyEvidence([started, completed], { expectedHead: completed.recordHash, expectedOutcome: 'success' }).valid, true);

  const keys = generateKeyPairSync('ed25519');
  const signer = createSigner({ keyId: 'integration-key', privateKey: keys.privateKey.export({ format: 'pem', type: 'pkcs8' }), owner: 'host', purpose: 'evidence' });
  const signature = signer.sign(completed.recordHash, '2026-12-21T00:00:02.000Z');
  assert.equal(verifySignature(completed.recordHash, signature, {
    'integration-key': { publicKey: keys.publicKey.export({ format: 'pem', type: 'spki' }) },
  }).valid, true);
  runtime.dispose();
});
