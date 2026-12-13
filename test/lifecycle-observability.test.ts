import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { OperatorRuntime, isPlanAdmissionError, type LifecycleEvent,
  type LifecycleEventType, type JobEventType } from '../src/index.js';
import { plannerRouterRegistry } from '../src/runtime/planner/planner-router-registry.js';
import { plannerStrategyRegistry } from '../src/runtime/planner/strategies/planner-strategy-registry.js';
import { DurableSQLiteJobStore } from '../src/providers/storage/sqlite-job-store.js';
import type { Job } from '../src/runtime/jobs/job.js';

// A closed legacy union remains usable by exhaustive consumers.
const legacyNames: Record<JobEventType, true> = {
  'job.created': true, 'planning.started': true, 'planning.completed': true,
  'approval.requested': true, 'approval.granted': true, 'execution.started': true,
  'capability.denied': true, 'capability.started': true, 'capability.completed': true,
  'capability.failed': true, 'job.completed': true, 'job.failed': true,
  'job.cancelled': true, 'job.reviewed': true,
};
void legacyNames;

function fixture(runtime: OperatorRuntime, name: string, execute: () => Promise<unknown>) {
  runtime.use({ manifest: { name, version: '1', capabilities: [name] },
    capabilities: [{ name, version: '1', description: 'Lifecycle fixture', risk: 'read', execute }] });
  return { version: '1.0', steps: [{ id: 'one', capability: name }] } as const;
}

test('opt-in lifecycle correlates admission, execution and actual settlement without changing legacy delivery', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const plan = fixture(runtime, 'lifecycle.basic', async () => 'ok');
  const lifecycle: LifecycleEvent[] = [];
  const legacy: string[] = [];
  runtime.subscribeLifecycle('*', event => { lifecycle.push(event); });
  runtime.subscribe('*', event => { legacy.push(event.type); });
  await assert.rejects(runtime.executePlan({ version: '1.0', steps: [] }), isPlanAdmissionError);
  const rejection = lifecycle.find(event => event.type === 'admission.rejected');
  assert.equal(rejection?.scope, 'submission');
  assert.equal(rejection?.jobId, undefined);
  assert.equal(rejection?.code, 'EMPTY_PLAN');
  assert.deepEqual(legacy, []);

  const job = await runtime.executePlan(plan);
  const accepted = lifecycle.find(event => event.type === 'admission.accepted');
  assert.equal(accepted?.jobId, job.id);
  const submission = accepted?.submissionId;
  assert.ok(submission);
  const related = lifecycle.filter(event => event.submissionId === submission);
  assert.deepEqual(related.map(event => event.type), [
    'admission.started', 'admission.accepted', 'step.scheduled', 'step.started',
    'work.settled', 'step.settled', 'execution.terminal',
  ]);
  assert.ok(related.every(event => event.version === '1.0'));
  assert.ok(related.filter(event => event.scope === 'step').every(event => event.stepId === 'one'));
  assert.deepEqual(legacy, job.events.map(event => event.type));
  runtime.dispose();
});

test('run-level routing and planning have submission correlation before Job admission', async t => {
  const runtime = new OperatorRuntime({ state: 'isolated' });
  const plan = fixture(runtime, 'lifecycle.run', async () => 'ok');
  const strategy = `lifecycle.strategy.${Date.now()}`;
  plannerStrategyRegistry.register({ id: strategy, type: 'test', async execute() { return plan; } });
  t.mock.method(plannerRouterRegistry, 'getDefault', () => ({ async select() { return { strategy }; } }));
  const events: LifecycleEvent[] = [];
  runtime.subscribeLifecycle('*', event => { events.push(event); });
  const job = await runtime.run('run fixture');
  assert.deepEqual(events.slice(0, 5).map(event => event.type), [
    'routing.started', 'routing.completed', 'planning.started', 'planning.completed', 'admission.started',
  ]);
  assert.ok(events.slice(0, 5).every(event => event.submissionId === events[0].submissionId));
  assert.ok(events.slice(0, 5).every(event => event.jobId === undefined));
  assert.equal(events.find(event => event.type === 'admission.accepted')?.jobId, job.id);
  runtime.dispose();
});

test('cancelled external work reports logical terminal state before actual settlement', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated', maxActiveExecutions: 1 });
  let release!: () => void;
  const work = new Promise<void>(resolve => { release = resolve; });
  let entered!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const plan = fixture(runtime, 'lifecycle.unsettled', async () => { entered(); await work; return 'late'; });
  const controller = new AbortController();
  const events: LifecycleEvent[] = [];
  runtime.subscribeLifecycle('*', event => { events.push(event); });
  const pending = runtime.executePlan(plan, { signal: controller.signal });
  await started;
  controller.abort();
  const job = await pending;
  assert.equal(job.outcome, 'inconclusive');
  assert.ok(events.some(event => event.type === 'execution.cancelled' && event.jobId === job.id));
  assert.ok(events.some(event => event.type === 'execution.unsettled' && event.jobId === job.id));
  assert.ok(events.some(event => event.type === 'execution.terminal' && event.jobId === job.id));
  assert.ok(!events.some(event => event.type === 'work.settled'));
  release();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(events.some(event => event.type === 'work.settled' && event.jobId === job.id));
  runtime.dispose();
});

test('graph scheduling shows skipped dependants and deadline without changing Job events', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated', maxConcurrentSteps: 2 });
  const name = 'lifecycle.graph';
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Graph fixture', risk: 'read',
    async execute(input) { if ((input as { fail?: boolean }).fail) throw new Error('private failure');
      return 'ok'; },
  }] });
  const events: LifecycleEvent[] = [];
  runtime.subscribeLifecycle('*', event => { events.push(event); });
  const job = await runtime.executePlan({ version: '1.0', steps: [
    { id: 'a', capability: name, input: { fail: true }, dependsOn: [] },
    { id: 'b', capability: name, input: {}, dependsOn: [] },
    { id: 'c', capability: name, input: {}, dependsOn: ['a'] },
  ] });
  assert.equal(job.status, 'failed');
  assert.equal(job.steps[2].status, 'skipped');
  assert.ok(events.some(event => event.type === 'step.skipped' && event.stepId === 'c'));
  assert.ok(events.some(event => event.type === 'step.failed' && event.stepId === 'a'));
  assert.ok(events.some(event => event.type === 'step.scheduled' && event.stepId === 'b'));
  assert.ok(!events.some(event => event.type === 'step.started' && event.stepId === 'c'));
  const deadline = await runtime.executePlan({ version: '1.0', steps: [
    { id: 'one', capability: name, input: {} },
  ] }, { timeoutMs: 0 });
  assert.equal(deadline.status, 'failed');
  assert.ok(events.some(event => event.type === 'execution.deadline' && event.jobId === deadline.id));
  runtime.dispose();
});

test('recovery observations are isolated and correlate existing Jobs without replay', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-lifecycle-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'jobs.db');
  const initial = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  const plan = fixture(initial, 'lifecycle.recovery', async () => 'ok');
  const job = await initial.executePlan(plan);
  initial.dispose();
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  const other = new OperatorRuntime({ state: 'isolated' });
  const own: LifecycleEvent[] = [];
  const foreign: LifecycleEvent[] = [];
  runtime.subscribeLifecycle('*', event => { own.push(event); });
  other.subscribeLifecycle('*', event => { foreign.push(event); });
  const reports = await runtime.reconcileInterrupted();
  assert.equal(reports[0]?.jobId, job.id);
  assert.deepEqual(own.map(event => event.type), ['recovery.started', 'recovery.completed']);
  assert.equal(own[1].jobId, job.id);
  assert.equal(own[1].submissionId, undefined);
  assert.deepEqual(foreign, []);
  runtime.dispose(); other.dispose();
});

test('uncertain durable receipts report uncertainty without replay or new submission identity', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-lifecycle-uncertain-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, 'jobs.db');
  const store = new DurableSQLiteJobStore(path);
  const now = new Date().toISOString();
  const job: Job = { id: 'uncertain-job', goal: 'test', status: 'executing',
    createdAt: now, updatedAt: now, steps: [{ id: 'one', capability: 'test.capability',
      status: 'running', createdAt: now }], events: [] };
  await store.admit(job);
  await store.checkpoint(job, 'one', 'invoking', { sideEffects: 'possible', replaySafety: 'unsafe' });
  store.close();
  const runtime = new OperatorRuntime({ state: 'isolated', persistence: { kind: 'sqlite', path } });
  const observed: LifecycleEvent[] = [];
  runtime.subscribeLifecycle('*', event => { observed.push(event); });
  const reports = await runtime.reconcileInterrupted();
  assert.equal(reports[0]?.kind, 'uncertain');
  assert.equal(observed.find(event => event.type === 'recovery.uncertain')?.jobId, job.id);
  assert.equal(observed.find(event => event.type === 'recovery.uncertain')?.submissionId, undefined);
  runtime.dispose();
});

test('disposing one shared runtime releases only its lifecycle subscriptions', async () => {
  const first = new OperatorRuntime();
  const second = new OperatorRuntime();
  const plan = fixture(second, `lifecycle.shared.${Date.now()}`, async () => 'ok');
  let firstDeliveries = 0;
  let secondDeliveries = 0;
  first.subscribeLifecycle('*', () => { firstDeliveries++; });
  second.subscribeLifecycle('*', () => { secondDeliveries++; });
  first.dispose();
  await second.executePlan(plan);
  assert.equal(firstDeliveries, 0);
  assert.ok(secondDeliveries > 0);
  second.dispose();
});

const allLifecycleTypes: LifecycleEventType[] = ['routing.started', 'routing.completed', 'routing.failed',
  'planning.started', 'planning.completed', 'planning.failed', 'admission.started', 'admission.accepted',
  'admission.rejected', 'step.scheduled', 'step.started', 'step.settled', 'step.failed', 'step.skipped',
  'execution.cancelled', 'execution.deadline', 'execution.unsettled',
  'execution.terminal', 'work.settled', 'recovery.started', 'recovery.completed', 'recovery.uncertain'];
void allLifecycleTypes;
