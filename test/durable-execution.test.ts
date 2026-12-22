import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test, type TestContext } from 'node:test';
import { OperatorRuntime } from '../src/index.js';
import { DurableSQLiteJobStore } from '../src/providers/storage/sqlite-job-store.js';
import { DuplicateExecutionError } from '../src/runtime/jobs/durable-execution-store.js';
import type { Job } from '../src/runtime/jobs/job.js';
import type { ExecutionPlan } from '../src/runtime/planner/planner.js';

function database(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'veil-durable-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  return join(directory, 'jobs.db');
}

function fixture(runtime: OperatorRuntime, name: string, execute: () => Promise<unknown>) {
  runtime.use({ manifest: { name, version: '1', capabilities: [name] },
    capabilities: [{ name, version: '1', description: name, risk: 'read', execute }] });
  return { version: '1.0', steps: [{ id: 'one', capability: name }] } satisfies ExecutionPlan;
}

test('durable Jobs survive reopening while owned paths and other runtimes remain isolated', async t => {
  const path = database(t);
  const name = 'durable.fixture';
  let calls = 0;
  const first = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  const plan = fixture(first, name, async () => ++calls);
  assert.throws(() => new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } }),
    /already owned/);
  const job = await first.executePlan(plan, { idempotencyKey: 'host-key' });
  assert.equal(job.result, 1);
  await assert.rejects(first.executePlan(plan, { idempotencyKey: 'host-key' }),
    error => error instanceof DuplicateExecutionError && error.jobId === job.id);
  assert.equal(calls, 1);
  first.dispose();

  const reopened = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  fixture(reopened, name, async () => ++calls);
  assert.equal((await reopened.getJob(job.id))?.result, 1);
  assert.equal((await reopened.reconcileInterrupted())[0]?.kind, 'completed');
  await assert.rejects(reopened.executePlan(plan, { idempotencyKey: 'host-key' }),
    error => error instanceof DuplicateExecutionError && error.jobId === job.id);
  assert.equal(calls, 1);
  reopened.dispose();

  const separate = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path: `${path}.other` } });
  assert.equal(await separate.getJob(job.id), undefined);
  separate.dispose();
});

test('recovery classifies interrupted and uncertain work without replay, even when declared safe', async t => {
  const path = database(t);
  const store = new DurableSQLiteJobStore(path);
  const base = (id: string): Job => ({ id, goal: id, status: 'created',
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
    steps: [{ id: 'one', capability: 'recovery.fixture', status: 'pending', createdAt: new Date().toISOString() }],
    events: [] });
  const interrupted = base('interrupted');
  await store.admit(interrupted, 'interrupted-key');
  const uncertain = base('uncertain');
  await store.admit(uncertain, 'uncertain-key');
  uncertain.status = 'executing';
  uncertain.steps[0].status = 'running';
  await store.checkpoint(uncertain, 'one', 'invoking', { sideEffects: 'possible', replaySafety: 'safe' });
  const priorEffect = base('prior-effect');
  priorEffect.steps.push({ id: 'two', capability: 'recovery.fixture', status: 'pending',
    createdAt: new Date().toISOString() });
  await store.admit(priorEffect, 'prior-effect-key');
  priorEffect.status = 'executing';
  priorEffect.steps[0].status = 'completed';
  await store.checkpoint(priorEffect, 'one', 'settled', { sideEffects: 'possible', replaySafety: 'unsafe' });
  store.close();

  let calls = 0;
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  fixture(runtime, 'recovery.fixture', async () => { calls++; return 'unexpected'; });
  const reports = await runtime.reconcileInterrupted();
  assert.deepEqual(reports.map(report => [report.jobId, report.kind]).sort(),
    [['interrupted', 'interrupted'], ['prior-effect', 'interrupted'], ['uncertain', 'uncertain']]);
  const uncertainReport = reports.find(report => report.jobId === 'uncertain');
  assert.equal(uncertainReport?.replaySafety, 'safe');
  assert.equal(uncertainReport?.sideEffects, 'possible');
  assert.deepEqual(reports.find(report => report.jobId === 'prior-effect')?.observedEffects,
    [{ stepId: 'one', phase: 'settled', sideEffects: 'possible', replaySafety: 'unsafe' }]);
  assert.equal(calls, 0);
  assert.equal((await runtime.getJob('uncertain'))?.outcome, 'inconclusive');
  assert.equal((await runtime.getJob('interrupted'))?.status, 'failed');
  assert.deepEqual(await runtime.reconcileInterrupted(), reports);
  runtime.dispose();
});

test('durable dispatch still requires authorization and never treats a plan key as a host reservation', async t => {
  const path = database(t);
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  let calls = 0;
  const name = 'durable.write';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] },
    capabilities: [{ name, version: '1', description: name, risk: 'write',
      async execute() { calls++; } }] });
  const plan = { version: '1.0', idempotencyKey: 'plan-metadata',
    steps: [{ id: 'one', capability: name }] } satisfies ExecutionPlan;
  const first = await runtime.executePlan(plan);
  const second = await runtime.executePlan(plan);
  assert.equal(first.status, 'failed');
  assert.equal(second.status, 'failed');
  assert.equal(calls, 0);
  assert.equal((await runtime.reconcileInterrupted()).every(report => report.kind === 'failed'), true);
  runtime.dispose();
});

test('concurrent duplicate reservation cannot enter a second capability or reconcile active work', async t => {
  const path = database(t);
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  let entered!: () => void;
  let release!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const pendingEffect = new Promise<void>(resolve => { release = resolve; });
  let calls = 0;
  const plan = fixture(runtime, 'durable.concurrent', async () => {
    calls++; entered(); await pendingEffect; return 'done';
  });
  const first = runtime.executePlan(plan, { idempotencyKey: 'same-key' });
  await started;
  await assert.rejects(runtime.reconcileInterrupted(), /active work/);
  await assert.rejects(runtime.executePlan(plan, { idempotencyKey: 'same-key' }),
    error => error instanceof DuplicateExecutionError);
  assert.equal(calls, 1);
  release();
  assert.equal((await first).status, 'completed');
  runtime.dispose();
});

function terminalSnapshot(job: Job) {
  return {
    status: job.status,
    outcome: job.outcome,
    error: job.error,
    completedAt: job.completedAt,
    steps: job.steps.map(step => ({ id: step.id, status: step.status, error: step.error, result: step.result })),
    events: job.events.map(event => ({ type: event.type, data: event.data })),
  };
}

test('reconcileInterrupted leaves already-terminal durable Jobs unchanged', async t => {
  const path = database(t);
  const throwRuntime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  const throwPlan = fixture(throwRuntime, 'durable.terminal.throw', async () => { throw new Error('provider failed'); });
  const thrown = await throwRuntime.executePlan(throwPlan);
  const beforeThrow = terminalSnapshot(thrown);
  const throwReport = (await throwRuntime.reconcileInterrupted()).find(report => report.jobId === thrown.id);
  assert.equal(throwReport?.kind, 'uncertain');
  assert.deepEqual(terminalSnapshot((await throwRuntime.getJob(thrown.id))!), beforeThrow);
  assert.equal((await throwRuntime.listJobs()).find(job => job.id === thrown.id)?.events
    .filter(event => event.type === 'job.failed').length, 1);
  throwRuntime.dispose();

  const schemaPath = `${path}.schema`;
  const schemaRuntime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path: schemaPath } });
  schemaRuntime.use({ manifest: { name: 'durable.terminal.schema', version: '1', capabilities: ['durable.terminal.schema'] },
    capabilities: [{ name: 'durable.terminal.schema', version: '1', description: 'schema', risk: 'read',
      outputJsonSchema: { type: 'object', required: ['ok'], properties: { ok: { type: 'boolean' } }, additionalProperties: false },
      async execute() { return { unexpected: true }; } }] });
  const schemaJob = await schemaRuntime.executePlan({ version: '1.0',
    steps: [{ id: 'one', capability: 'durable.terminal.schema' }] });
  const beforeSchema = terminalSnapshot(schemaJob);
  assert.equal((await schemaRuntime.reconcileInterrupted())[0]?.kind, 'uncertain');
  assert.deepEqual(terminalSnapshot((await schemaRuntime.getJob(schemaJob.id))!), beforeSchema);
  schemaRuntime.dispose();

  const successPath = `${path}.success`;
  const successRuntime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path: successPath } });
  const successPlan = fixture(successRuntime, 'durable.terminal.success', async () => 'ok');
  const success = await successRuntime.executePlan(successPlan);
  const beforeSuccess = terminalSnapshot(success);
  assert.equal((await successRuntime.reconcileInterrupted())[0]?.kind, 'completed');
  assert.deepEqual(terminalSnapshot((await successRuntime.getJob(success.id))!), beforeSuccess);
  successRuntime.dispose();
});

test('cancelled in-flight durable effect remains uncertain after late settlement', async t => {
  const path = database(t);
  const name = 'durable.uncertain';
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path },
    effects: { [name]: { sideEffects: 'possible', replaySafety: 'safe' } } });
  let entered!: () => void;
  let release!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const late = new Promise<void>(resolve => { release = resolve; });
  const plan = fixture(runtime, name, async () => { entered(); await late; return 'late'; });
  const controller = new AbortController();
  const pending = runtime.executePlan(plan, { signal: controller.signal });
  await started;
  controller.abort();
  const failed = await pending;
  assert.equal(failed.status, 'failed');
  await assert.rejects(runtime.reconcileInterrupted(), /active work/);
  release();
  await new Promise(resolve => setImmediate(resolve));
  const before = terminalSnapshot(failed);
  const reports = await runtime.reconcileInterrupted();
  assert.equal(reports[0]?.kind, 'uncertain');
  assert.equal(reports[0]?.stepId, 'one');
  assert.equal(reports[0]?.replaySafety, 'safe');
  assert.deepEqual(terminalSnapshot((await runtime.getJob(failed.id))!), before);
  assert.equal((await runtime.getJob(failed.id))?.outcome, 'inconclusive');
  runtime.dispose();
});

test('live durable execution authorizes and dispatches the admitted V1 value, not JSON reload', async t => {
  const path = database(t);
  const name = 'durable.value';
  let authorized = 0;
  let executed = 0;
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path },
    authorizer: { async authorize(context) {
      authorized++;
      assert.equal(Number.isNaN((context.input as { value: number }).value), true);
      return { decision: 'allow' };
    } } });
  runtime.use({ manifest: { name, version: '1', capabilities: [name] },
    capabilities: [{ name, version: '1', description: name, risk: 'read',
      async execute(input) {
        executed++;
        assert.equal(Number.isNaN((input as { value: number }).value), true);
        return 'ok';
      } }] });
  const plan = { version: '1.0', steps: [{ id: 'one', capability: name, input: { value: NaN } }] };
  assert.equal((await runtime.executePlan(plan)).status, 'completed');
  assert.equal(authorized, 1);
  assert.equal(executed, 1);
  runtime.dispose();
});
