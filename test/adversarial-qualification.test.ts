import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import {
  McpAdapter, OperatorRuntime, type Capability, type ExecutePlanOptions, type ExecutionPlan, type Job,
  type OperatorRuntimeOptions,
} from '../src/index.js';
import { jobStore } from '../src/runtime/jobs/job-store.js';
import { runtimeEventBus } from '../src/runtime/events/memory-event-bus.js';

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(yes => { resolve = yes; });
  return { promise, resolve };
}

test('sparse host plan-version allowlists reject instead of silently enabling undefined', () => {
  for (const planVersions of [new Array<string>(1), ['1.0', ,], ['2.0', ,]]) {
    assert.throws(() => new OperatorRuntime({ planVersions: planVersions as string[] }),
      /planVersions must contain unique supported semantic versions/);
  }
});

for (const stop of ['pre-abort', 'zero deadline'] as const) {
  test(`MCP reports ${stop} before the first step as an error, with no capability entry`, async t => {
    const controller = new AbortController();
    controller.abort();
    // A host wrapper applies its execution budget using supported public APIs.
    class BudgetedRuntime extends OperatorRuntime {
      override executePlan(plan: ExecutionPlan, options: ExecutePlanOptions = {}): Promise<Job> {
        return super.executePlan(plan, {
          ...options,
          ...(stop === 'pre-abort' ? { signal: controller.signal } : { timeoutMs: 0 }),
        });
      }
    }
    let effects = 0;
    const runtime = new BudgetedRuntime();
    const name = `adversarial.mcp.${randomUUID()}`;
    runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
      name, version: '1', description: 'Host-budgeted MCP', risk: 'read',
      async execute() { effects++; return 'unexpected'; },
    }] });
    const adapter = new McpAdapter(runtime);
    const client = new Client({ name: 'adversarial', version: '1' });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    t.after(async () => { await client.close(); await adapter.server.close(); });
    await adapter.server.connect(serverTransport);
    await client.connect(clientTransport);
    const response = await client.callTool({ name, arguments: {} });
    const [job] = await runtime.listJobs({ capability: name });
    assert.equal(effects, 0);
    assert.equal(job.status, 'failed');
    assert.equal(job.steps[0].status, 'pending');
    assert.equal(response.isError, true);
    assert.deepEqual(response.structuredContent, { code: stop === 'pre-abort'
      ? 'EXECUTION_CANCELLED' : 'EXECUTION_DEADLINE_EXCEEDED' });
    assert.notDeepEqual(response.content, [{ type: 'text', text: job.error }]);
  });
}

function fixture(version: '1.0' | '2.0', execute: Capability['execute'] = async () => 'ok',
  options: OperatorRuntimeOptions = {}) {
  const name = `adversarial.${randomUUID()}`;
  const runtime = new OperatorRuntime({ planVersions: [version], maxActiveExecutions: 1, ...options });
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Adversarial qualification', risk: 'read', execute,
  }] });
  return { runtime, plan: { version, steps: [{ id: 'first', capability: name }] } };
}

for (const version of ['1.0', '2.0'] as const) {
  test(`${version}: hostile plan roots reject before Job creation and recover capacity`, async () => {
    let effects = 0;
    const { runtime, plan } = fixture(version, async () => { effects++; });
    const before = (await runtime.listJobs()).length;
    const captureError = new Error('hostile version read');
    const hostile = new Proxy(plan, { get() { throw captureError; } });
    const revoked = Proxy.revocable(plan, {});
    revoked.revoke();
    for (const root of [undefined, null, false, 1n, Symbol('plan'), hostile, revoked.proxy]) {
      await assert.rejects(runtime.executePlan(root as ExecutionPlan));
    }
    await assert.rejects(runtime.executePlan(hostile), error => error === captureError);
    assert.equal((await runtime.listJobs()).length, before);
    assert.equal(effects, 0);
    assert.equal((await runtime.executePlan(plan)).status, 'completed');
  });

  for (const stage of ['authorization', 'capability'] as const) {
    test(`${version}: nonsettling ${stage} returns on deadline but continues to own capacity`, async t => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const entered = deferred<void>();
      const never = new Promise<never>(() => {});
      let effects = 0;
      const { runtime, plan } = fixture(version, () => {
        effects++;
        entered.resolve();
        return never;
      }, stage === 'authorization' ? {
        authorizer: { authorize() { entered.resolve(); return never; } },
      } : {});
      const pending = runtime.executePlan(plan, { timeoutMs: 1000 });
      await entered.promise;
      t.mock.timers.tick(1000);
      const job = await pending;
      assert.equal(job.status, 'failed');
      assert.equal(job.error, 'Execution deadline exceeded');
      assert.equal(effects, stage === 'capability' ? 1 : 0);
      await assert.rejects(runtime.executePlan(plan), /Active execution capacity exceeded/);
      assert.equal(job.events.filter(event => event.type === 'job.failed').length, 1);
    });
  }

  for (const outcome of ['completion', 'admission rejection', 'cancellation'] as const) {
    test(`${version}: throwing signal cleanup releases settled capacity after ${outcome}`, async t => {
      const { runtime, plan } = fixture(version);
      const controller = new AbortController();
      if (outcome === 'cancellation') controller.abort();
      const original = controller.signal.removeEventListener.bind(controller.signal);
      const cleanupError = new Error('injected signal cleanup failure');
      // Host fault injection, not a hostile-plugin security boundary. Remove the
      // real listener before throwing so the fixture itself leaves no resource.
      t.mock.method(controller.signal, 'removeEventListener', (...args: Parameters<typeof original>) => {
        original(...args);
        throw cleanupError;
      });
      await assert.rejects(runtime.executePlan(
        outcome === 'admission rejection' ? { ...plan, steps: [] } : plan,
        { signal: controller.signal },
      ), error => error === cleanupError);
      assert.equal((await runtime.executePlan(plan)).status, 'completed');
    });
  }

  test(`${version}: throwing cleanup retains capacity until cancelled work really settles`, async t => {
    const entered = deferred<void>();
    const work = deferred<unknown>();
    let calls = 0;
    const { runtime, plan } = fixture(version, () => {
      entered.resolve();
      return ++calls === 1 ? work.promise : Promise.resolve('recovered');
    });
    const controller = new AbortController();
    const original = controller.signal.removeEventListener.bind(controller.signal);
    const cleanupError = new Error('injected signal cleanup failure');
    t.mock.method(controller.signal, 'removeEventListener', (...args: Parameters<typeof original>) => {
      original(...args);
      throw cleanupError;
    });
    const pending = runtime.executePlan(plan, { signal: controller.signal });
    await entered.promise;
    controller.abort();
    await assert.rejects(pending, error => error === cleanupError);
    await assert.rejects(runtime.executePlan(plan), /Active execution capacity exceeded/);
    work.resolve('late');
    await new Promise<void>(resolve => setImmediate(resolve));
    assert.equal((await runtime.executePlan(plan)).status, 'completed');
  });

  for (const stage of ['create', 'update'] as const) {
    test(`${version}: ${stage} failure before execution invokes no capability and releases capacity`, async t => {
      let effects = 0;
      const { runtime, plan } = fixture(version, async () => { effects++; });
      const storageError = new Error(`injected ${stage} failure`);
      const original = stage === 'create' ? jobStore.create.bind(jobStore) : jobStore.update.bind(jobStore);
      const mock = t.mock.method(jobStore, stage, async () => { throw storageError; });
      await assert.rejects(runtime.executePlan(plan), error => error === storageError);
      assert.equal(effects, 0);
      mock.mock.mockImplementation(original);
      assert.equal((await runtime.executePlan(plan)).status, 'completed');
      assert.equal(effects, 1);
    });
  }

  test(`${version}: commit-then-reject terminal write does not retry effects or publish a terminal event`, async t => {
    let effects = 0;
    const { runtime, plan } = fixture(version, async () => { effects++; return 'effect happened'; });
    const storageError = new Error('commit acknowledged as failure');
    const update = jobStore.update.bind(jobStore);
    let committed: Job | undefined;
    let terminalWrites = 0;
    const terminalEvents: string[] = [];
    t.after(runtimeEventBus.subscribe('*', event => {
      if (event.type === 'job.completed' || event.type === 'job.failed') terminalEvents.push(event.type);
    }));
    t.mock.method(jobStore, 'update', async (job: Job) => {
      await update(job);
      if (job.status === 'completed' || job.status === 'failed') {
        terminalWrites++;
        committed = structuredClone(job);
        throw storageError;
      }
      return job;
    });
    await assert.rejects(runtime.executePlan(plan), error => error === storageError);
    assert.equal(effects, 1);
    assert.equal(terminalWrites, 1);
    assert.equal(committed?.status, 'completed');
    assert.equal(committed?.result, 'effect happened');
    assert.deepEqual(terminalEvents, []);
    assert.equal((await runtime.getJob(committed!.id))?.status, 'completed');
  });
}
