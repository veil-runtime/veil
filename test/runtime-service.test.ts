import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { OperatorRuntime, type ExecutionContext, type ExecutionPlan } from '../src/index.js';
import type { RuntimeAdapter } from '../packages/runtime-adapter/index.js';
import type { PolicyComposer, PolicyInput } from '../packages/runtime-policy/index.js';
import type { RuntimeService } from '../packages/runtime-service/index.js';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createRuntimeAdapter } = requireFromRoot('./packages/runtime-adapter/index.js') as {
  createRuntimeAdapter(runtime: OperatorRuntime): RuntimeAdapter;
};
const { createPolicyComposer } = requireFromRoot('./packages/runtime-policy/index.js') as {
  createPolicyComposer(policies: unknown[], options?: { version?: string }): PolicyComposer;
};
const { createRuntimeService, ServiceError } = requireFromRoot('./packages/runtime-service/index.js') as {
  createRuntimeService(options: unknown): RuntimeService;
  ServiceError: new (code: string, status?: number) => Error & { code: string; status: number };
};

function plan(name: string): ExecutionPlan { return { version: '1.0', steps: [{ id: 'one', capability: name, input: {} }] }; }

test('policy composition is deterministic, deny-overrides and fail-closed', async () => {
  const policy = createPolicyComposer([
    { id: 'allow', order: 20, async evaluate() { return { decision: 'allow' as const }; } },
    { id: 'deny', order: 10, async evaluate() { return { decision: 'deny' as const, reason: 'risk' }; } },
  ], { version: 'v1' });
  const result = await policy.evaluate({ caller: { subject: 'a' } });
  assert.equal(result.decision, 'deny');
  assert.deepEqual(result.decisions?.map(item => item.policy), ['deny', 'allow']);
  const unavailable = createPolicyComposer([{ id: 'unavailable', order: 1, async evaluate() { throw new Error('secret'); } }]);
  assert.equal((await unavailable.evaluate({})).decision, 'deny');
  assert.equal((await unavailable.evaluate({})).reason, 'Policy unavailable: unavailable');
});

test('service preserves caller-owned instance state and uses Core only through adapter', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'service.fixture';
  let seen: string | undefined;
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'service fixture', risk: 'read',
    async execute(_input, context?: ExecutionContext) { seen = context?.caller?.subject; return 'ok'; },
  }] });
  const adapter = createRuntimeAdapter(runtime);
  const policy = createPolicyComposer([{ id: 'permit', order: 1, async evaluate(input: PolicyInput) {
    return input.caller?.subject === 'alice' ? { decision: 'allow' as const } : { decision: 'deny' as const };
  } }]);
  const service = createRuntimeService({ adapter, policy, authenticate: async (request: unknown) => ({
    subject: (request as { identity?: string }).identity ?? 'alice',
  }) });
  const job = await service.submit({ requestId: 'r1', plan: plan(name), identity: 'alice' } as never);
  assert.equal(job.status, 'completed');
  assert.equal(seen, 'alice');
  assert.equal((await service.getJob({ id: job.id, identity: 'alice' } as never))?.id, job.id);
  await assert.rejects(() => service.getJob({ id: job.id, identity: 'bob' } as never),
    (error: unknown) => error instanceof ServiceError && error.code === 'NOT_FOUND');
  await assert.rejects(() => service.submit({ requestId: 'r2', plan: { ...plan(name), caller: { subject: 'forged' } } } as never),
    (error: unknown) => error instanceof ServiceError && error.code === 'UNTRUSTED_AUTHORITY_FIELD');
  runtime.dispose();
});

test('service projects failures safely and rejects caller exhaustion before dispatch', async () => {
  const calls: unknown[] = [];
  const policy = { async evaluate() { return { decision: 'allow' as const, policyDigest: 'p' }; } };
  const service = createRuntimeService({
    adapter: {
      async submit() { calls.push('submit'); return { id: 'job', status: 'failed', outcome: 'failed', error: 'secret provider detail', steps: [], events: [] }; },
      async getJob() { throw new Error('database password leaked'); }, async listJobs() { return []; },
    }, policy, maxRequestsPerWindow: 1, rateWindowMs: 60_000,
    authenticate: async (request: unknown) => ({ subject: (request as { identity?: string }).identity ?? 'alice' }),
  });
  const first = await service.submit({ requestId: 'one', plan: { version: '1.0', steps: [{ id: 's', capability: 'x' }] }, identity: 'alice' } as never);
  assert.equal(first.error, 'EXECUTION_FAILED');
  assert.equal((first as { steps: unknown[] }).steps.length, 0);
  await assert.rejects(() => service.submit({ requestId: 'two', plan: { version: '1.0', steps: [{ id: 's', capability: 'x' }] }, identity: 'alice' } as never), /RATE_LIMIT_EXCEEDED/);
  assert.deepEqual(calls, ['submit']);
  await assert.rejects(() => service.getJob({ id: 'job', identity: 'alice' } as never), /STORAGE_UNAVAILABLE/);
});
