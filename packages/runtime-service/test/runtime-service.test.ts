// Package-owned qualification for the transport-neutral service boundary.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { OperatorRuntime, type ExecutionContext, type ExecutionPlan } from '../../../src/index.js';
import type { RuntimeAdapter } from '../../runtime-adapter/index.js';
import type { PolicyComposer, PolicyInput } from '../../runtime-policy/index.js';
import type { RuntimeService } from '../index.js';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createRuntimeAdapter } = requireFromRoot('./packages/runtime-adapter/index.js') as {
  createRuntimeAdapter(runtime: OperatorRuntime): RuntimeAdapter;
};
const { createPolicyComposer } = requireFromRoot('./packages/runtime-policy/index.js') as {
  createPolicyComposer(policies: unknown[], options?: { version?: string }): PolicyComposer;
};
const { createRuntimeService, createRuntimeHttpServer, ServiceError } = requireFromRoot('./packages/runtime-service/index.js') as {
  createRuntimeService(options: unknown): RuntimeService;
  createRuntimeHttpServer(options: unknown): import('node:http').Server;
  ServiceError: new (code: string, status?: number) => Error & { code: string; status: number };
};

function plan(name: string): ExecutionPlan { return { version: '1.0', steps: [{ id: 'one', capability: name, input: {} }] }; }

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

test('HTTP adapter exposes only bounded service operations', async () => {
  const policy = { async evaluate() { return { decision: 'allow' as const }; } };
  const service = createRuntimeService({
    adapter: {
      async submit() { return { id: 'http-job', status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async getJob() { return { id: 'http-job', status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async listJobs() { return []; },
    }, policy,
    authenticate: async (request: unknown) => {
      const token = (request as { headers?: { authorization?: string } }).headers?.authorization;
      if (token !== 'Bearer alice') throw new Error('bad token');
      return { subject: 'alice' };
    },
  });
  const server = createRuntimeHttpServer({ service });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const response = await fetch(`http://127.0.0.1:${address.port}/v1/jobs`, {
    method: 'POST', headers: { authorization: 'Bearer alice', 'content-type': 'application/json' },
    body: JSON.stringify({ requestId: 'http-1', plan: { version: '1.0', steps: [{ id: 's', capability: 'x' }] } }),
  });
  assert.equal(response.status, 201);
  assert.equal((await response.json()).id, 'http-job');
  const denied = await fetch(`http://127.0.0.1:${address.port}/v1/jobs`, { headers: { authorization: 'Bearer bob' } });
  assert.equal(denied.status, 401);
  await new Promise<void>(resolve => server.close(() => resolve()));
});

test('concurrent admission reserves capacity and request identity before authentication', async () => {
  let entered = 0;
  let releaseAuth!: () => void;
  const authGate = new Promise<void>(resolve => { releaseAuth = resolve; });
  let adapterCalls = 0;
  const policy = { async evaluate() { return { decision: 'allow' as const }; } };
  const service = createRuntimeService({
    adapter: {
      async submit() { adapterCalls++; return { id: `job-${adapterCalls}`, status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async getJob() { return undefined; }, async listJobs() { return []; },
    }, policy, maxActiveRequests: 1,
    authenticate: async () => { entered++; await authGate; return { subject: 'alice' }; },
  });
  const plan = { version: '1.0', steps: [{ id: 's', capability: 'x' }] };
  const first = service.submit({ requestId: 'same', plan } as never);
  const second = service.submit({ requestId: 'same', plan } as never);
  const duplicateResultsPending = Promise.allSettled([first, second]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(entered, 1);
  releaseAuth();
  const results = await duplicateResultsPending;
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal(adapterCalls, 1);
  const rejected = results.find(result => result.status === 'rejected') as PromiseRejectedResult;
  assert.equal((rejected.reason as { code?: string }).code === 'DUPLICATE_REQUEST' ||
    (rejected.reason as { code?: string }).code === 'SERVICE_CAPACITY_EXCEEDED', true);

  let releaseDupAuth!: () => void;
  const dupGate = new Promise<void>(resolve => { releaseDupAuth = resolve; });
  let dupEntered = 0;
  const duplicates = createRuntimeService({
    adapter: {
      async submit() { adapterCalls++; return { id: `job-${adapterCalls}`, status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async getJob() { return undefined; }, async listJobs() { return []; },
    }, policy, maxActiveRequests: 2,
    authenticate: async () => { dupEntered++; await dupGate; return { subject: 'alice' }; },
  });
  const dupFirst = duplicates.submit({ requestId: 'dup', plan } as never);
  const dupSecond = duplicates.submit({ requestId: 'dup', plan } as never);
  const dupPending = Promise.allSettled([dupFirst, dupSecond]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(dupEntered, 1);
  releaseDupAuth();
  const dupResults = await dupPending;
  assert.equal(dupResults.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal((dupResults.find(result => result.status === 'rejected') as PromiseRejectedResult).reason.code, 'DUPLICATE_REQUEST');

  let releaseSecondAuth!: () => void;
  const secondGate = new Promise<void>(resolve => { releaseSecondAuth = resolve; });
  let secondEntered = 0;
  const capacity = createRuntimeService({
    adapter: {
      async submit() { adapterCalls++; return { id: `job-${adapterCalls}`, status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async getJob() { return undefined; }, async listJobs() { return []; },
    }, policy, maxActiveRequests: 1,
    authenticate: async () => { secondEntered++; await secondGate; return { subject: 'alice' }; },
  });
  const uniqueFirst = capacity.submit({ requestId: 'a', plan } as never);
  const uniqueSecond = capacity.submit({ requestId: 'b', plan } as never);
  const capacityPending = Promise.allSettled([uniqueFirst, uniqueSecond]);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(secondEntered, 1);
  releaseSecondAuth();
  const capacityResults = await capacityPending;
  assert.equal(capacityResults.filter(result => result.status === 'fulfilled').length, 1);
  assert.equal((capacityResults.find(result => result.status === 'rejected') as PromiseRejectedResult).reason.code, 'SERVICE_CAPACITY_EXCEEDED');
});

test('service cancellation and evidence reads enforce active ownership', async () => {
  let entered!: () => void;
  let release!: (value: string) => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const pending = new Promise<string>(resolve => { release = resolve; });
  const policy = { async evaluate() { return { decision: 'allow' as const }; } };
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'service.cancel.fixture';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{ name, version: '1', risk: 'read', description: 'cancel', async execute() { entered(); return pending; } }] });
  const adapter = createRuntimeAdapter(runtime);
  const service = createRuntimeService({ adapter, policy, evidence: { async read() { return [{ sequence: 0 }]; } }, authenticate: async (request: unknown) => ({ subject: (request as { identity?: string }).identity ?? 'alice' }) });
  const running = service.submit({ requestId: 'cancel-1', plan: { version: '1.0', steps: [{ id: 's', capability: name, input: {} }] }, identity: 'alice' } as never);
  await started;
  assert.deepEqual(await service.cancel({ requestId: 'cancel-1', identity: 'alice' } as never), { requestId: 'cancel-1', cancelled: true });
  await assert.rejects(() => service.cancel({ requestId: 'cancel-1', identity: 'bob' } as never), /NOT_FOUND/);
  const stopped = await running;
  assert.equal(stopped.outcome, 'inconclusive');
  const [job] = await service.listJobs({ identity: 'alice' } as never);
  assert.deepEqual(await service.readEvidence({ id: job.id, identity: 'alice' } as never), { records: [{ sequence: 0 }], truncated: false, nextAfter: 0 });
  await assert.rejects(() => service.readEvidence({ id: job.id, identity: 'bob' } as never), /NOT_FOUND/);
  release('late');
  await new Promise(resolve => setImmediate(resolve));
  runtime.dispose();
});

test('cancel uses deployment visibility and missing owned jobs return NOT_FOUND', async () => {
  let entered!: () => void;
  let release!: (value: string) => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const pending = new Promise<string>(resolve => { release = resolve; });
  const policy = { async evaluate() { return { decision: 'allow' as const }; } };
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const name = 'service.deploy.fixture';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', risk: 'read', description: 'deploy', async execute() { entered(); return pending; },
  }] });
  const adapter = createRuntimeAdapter(runtime);
  const service = createRuntimeService({
    adapter, policy,
    authenticate: async (request: unknown) => ({
      subject: (request as { identity?: string }).identity ?? 'alice',
      metadata: { deployment: (request as { deployment?: string }).deployment ?? 'alpha' },
    }),
  });
  const running = service.submit({
    requestId: 'deploy-1', plan: { version: '1.0', steps: [{ id: 's', capability: name, input: {} }] },
    identity: 'alice', deployment: 'alpha',
  } as never);
  await started;
  await assert.rejects(() => service.cancel({ requestId: 'deploy-1', identity: 'alice', deployment: 'beta' } as never),
    (error: unknown) => error instanceof ServiceError && error.code === 'NOT_FOUND');
  assert.deepEqual(await service.cancel({ requestId: 'deploy-1', identity: 'alice', deployment: 'alpha' } as never),
    { requestId: 'deploy-1', cancelled: true });
  const stopped = await running;
  assert.equal(stopped.outcome, 'inconclusive');
  release('late');
  await new Promise(resolve => setImmediate(resolve));
  runtime.dispose();

  const missing = createRuntimeService({
    adapter: {
      async submit() { return { id: 'owned-missing', status: 'completed', outcome: 'success', steps: [], events: [] }; },
      async getJob() { return undefined; }, async listJobs() { return []; },
    }, policy,
    authenticate: async () => ({ subject: 'alice' }),
  });
  await missing.submit({ requestId: 'missing-1', plan: { version: '1.0', steps: [{ id: 's', capability: 'x' }] } } as never);
  await assert.rejects(() => missing.getJob({ id: 'owned-missing' } as never),
    (error: unknown) => error instanceof ServiceError && error.code === 'NOT_FOUND' && error.status === 404);
  const server = createRuntimeHttpServer({ service: missing });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const response = await fetch(`http://127.0.0.1:${address.port}/v1/jobs/owned-missing`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { error: 'NOT_FOUND' });
  await new Promise<void>(resolve => server.close(() => resolve()));
});
