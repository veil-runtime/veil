import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { OperatorRuntime, isPlanAdmissionError, type Capability, type ExecutionPlan } from '../src/index.js';
import { plannerRouterRegistry } from '../src/runtime/planner/planner-router-registry.js';
import { plannerStrategyRegistry } from '../src/runtime/planner/strategies/planner-strategy-registry.js';

function fixture(runtime: OperatorRuntime, name: string, execute: Capability['execute']) {
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', description: 'Owned state fixture', risk: 'read', execute,
  }] });
  return { version: '1.0', steps: [{ id: 'one', capability: name }] } satisfies ExecutionPlan;
}

test('isolated runtimes own same-named capability registrations, jobs, and events independently', async () => {
  const name = `owned.${randomUUID()}`;
  const a = new OperatorRuntime({ state: 'isolated' });
  const b = new OperatorRuntime({ state: 'isolated' });
  const shared = new OperatorRuntime();
  const eventsA: string[] = [];
  const eventsB: string[] = [];
  a.subscribe('*', event => { eventsA.push(event.jobId!); });
  b.subscribe('*', event => { eventsB.push(event.jobId!); });
  const plan = fixture(a, name, async () => 'A');
  fixture(b, name, async () => 'B');
  assert.equal(shared.describeCapability(name), undefined);
  assert.equal((await a.executePlan(plan)).result, 'A');
  const jobB = await b.executePlan(plan);
  assert.equal(jobB.result, 'B');
  const [jobA] = await a.listJobs();
  assert.equal((await b.getJob(jobA.id)), undefined);
  assert.equal((await a.getJob(jobB.id)), undefined);
  assert.ok(eventsA.length > 0 && eventsA.every(id => id === jobA.id));
  assert.ok(eventsB.length > 0 && eventsB.every(id => id === jobB.id));
  await assert.rejects(shared.executePlan(plan), isPlanAdmissionError);
  a.dispose();
  assert.equal((await b.executePlan(plan)).result, 'B');
  b.dispose();
  shared.dispose();
});

test('isolated admission and capability dispatch use only the owning registry', async () => {
  const name = `owned.schema.${randomUUID()}`;
  const a = new OperatorRuntime({ state: 'isolated' });
  const b = new OperatorRuntime({ state: 'isolated' });
  const plan = fixture(a, name, async () => 'A');
  await assert.rejects(b.executePlan(plan), isPlanAdmissionError);
  fixture(b, name, async () => 'B');
  assert.equal((await b.executePlan(plan)).result, 'B');
  a.dispose(); b.dispose();
});

test('disposal refuses active work, then clears owned state and rejects later use', async () => {
  const runtime = new OperatorRuntime({ state: 'isolated', maxActiveExecutions: 1 });
  let release!: (value: string) => void;
  let entered!: () => void;
  const started = new Promise<void>(resolve => { entered = resolve; });
  const work = new Promise<string>(resolve => { release = resolve; });
  const name = `owned.pending.${randomUUID()}`;
  const plan = fixture(runtime, name, () => { entered(); return work; });
  const pending = runtime.executePlan(plan);
  await started;
  assert.throws(() => runtime.dispose(), /active work/);
  release('done');
  assert.equal((await pending).status, 'completed');
  runtime.dispose();
  runtime.dispose();
  assert.throws(() => runtime.listCapabilities(), /disposed/);
  await assert.rejects(runtime.executePlan(plan), /disposed/);
});

test('legacy runtimes continue to share capability and job services', async () => {
  const a = new OperatorRuntime();
  const b = new OperatorRuntime();
  const name = `shared.${randomUUID()}`;
  const plan = fixture(a, name, async () => 'shared');
  const job = await b.executePlan(plan);
  assert.equal(job.result, 'shared');
  assert.equal((await a.getJob(job.id))?.id, job.id);
  a.dispose();
  assert.equal((await b.executePlan(plan)).result, 'shared');
  b.dispose();
});

test('isolated run draws planning history from its own Job store', async t => {
  const a = new OperatorRuntime({ state: 'isolated' });
  const b = new OperatorRuntime({ state: 'isolated' });
  const name = `owned.history.${randomUUID()}`;
  const plan = fixture(a, name, async () => 'done');
  fixture(b, name, async () => 'done');
  await a.executePlan({ ...plan, goal: 'Inspect history fixture' });
  const observed: number[] = [];
  const strategy = `owned.strategy.${randomUUID()}`;
  plannerStrategyRegistry.register({ id: strategy, type: 'test', async execute(request) {
    observed.push(request.context?.previousJobs?.length ?? 0);
    return plan;
  } });
  t.mock.method(plannerRouterRegistry, 'getDefault', () => ({ async select() { return { strategy }; } }));
  await b.run('Inspect history fixture');
  await a.run('Inspect history fixture');
  assert.deepEqual(observed, [0, 1]);
  a.dispose(); b.dispose();
});

test('isolated run passes only its capability catalogue to planning', async t => {
  const a = new OperatorRuntime({ state: 'isolated' });
  const b = new OperatorRuntime({ state: 'isolated' });
  const nameA = `owned.catalogue.a.${randomUUID()}`;
  const nameB = `owned.catalogue.b.${randomUUID()}`;
  const plan = fixture(a, nameA, async () => 'A');
  fixture(b, nameB, async () => 'B');
  const strategy = `owned.catalogue.${randomUUID()}`;
  plannerStrategyRegistry.register({ id: strategy, type: 'test', async execute(request) {
    assert.deepEqual(request.context?.capabilities?.map(item => item.name), [nameA]);
    return plan;
  } });
  t.mock.method(plannerRouterRegistry, 'getDefault', () => ({ async select() { return { strategy }; } }));
  assert.equal((await a.run('catalogue')).result, 'A');
  a.dispose(); b.dispose();
});

test('disposing a shared runtime releases only its subscriptions', async () => {
  const a = new OperatorRuntime();
  const b = new OperatorRuntime();
  const name = `shared.subscription.${randomUUID()}`;
  const plan = fixture(b, name, async () => 'done');
  let deliveriesA = 0;
  let deliveriesB = 0;
  const unsubscribeA = a.subscribe('job.completed', () => { deliveriesA++; });
  b.subscribe('job.completed', () => { deliveriesB++; });
  a.dispose();
  unsubscribeA();
  await b.executePlan(plan);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(deliveriesA, 0);
  assert.equal(deliveriesB, 1);
  b.dispose();
});
