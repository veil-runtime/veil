import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { OperatorRuntime, isPlanAdmissionError } from '../src/index.js';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => { resolve = done; });
  return { promise, resolve };
}
function runtimeWith(execute: (id: string) => Promise<unknown>, options: ConstructorParameters<typeof OperatorRuntime>[0] = {}) {
  const runtime = new OperatorRuntime({ state: 'isolated', maxConcurrentSteps: 2,
    authorizer: { async authorize() { return { decision: 'allow' }; } }, ...options });
  runtime.use({ manifest: { name: 'graph', version: '1', capabilities: ['graph.step'] }, capabilities: [{
    name: 'graph.step', version: '1', description: 'Graph fixture', risk: 'read',
    async execute(input) { return execute((input as { id: string }).id); },
  }] });
  return runtime;
}
const plan = (...steps: Array<{ id: string; dependsOn?: string[] }>) => ({ version: '1.0',
  steps: steps.map(step => ({ id: step.id, capability: 'graph.step', input: { id: step.id },
    ...(step.dependsOn === undefined ? {} : { dependsOn: step.dependsOn }) })) });

test('graph overlaps independent work, then admits dependent work in declared result order', async () => {
  const gate = deferred();
  const both = deferred();
  const entered: string[] = [];
  const runtime = runtimeWith(async id => {
    entered.push(id);
    if (entered.length === 2) both.resolve();
    if (id !== 'c') await gate.promise;
    return id;
  });
  try {
    const running = runtime.executePlan(plan({ id: 'a', dependsOn: [] },
      { id: 'b', dependsOn: [] }, { id: 'c', dependsOn: ['a', 'b'] }));
    await both.promise;
    assert.deepEqual(entered, ['a', 'b']);
    gate.resolve();
    const job = await running;
    assert.equal(job.status, 'completed');
    assert.deepEqual(entered, ['a', 'b', 'c']);
    assert.deepEqual(job.result, ['a', 'b', 'c']);
  } finally { runtime.dispose(); }
});

test('graph rejects cycles before Job creation or capability entry', async () => {
  let entries = 0;
  const runtime = runtimeWith(async () => { entries++; });
  try {
    await assert.rejects(runtime.executePlan(plan({ id: 'a', dependsOn: ['b'] },
      { id: 'b', dependsOn: ['a'] })), error => {
      assert.equal(isPlanAdmissionError(error), true); return true;
    });
    assert.deepEqual(await runtime.listJobs(), []);
    assert.equal(entries, 0);
  } finally { runtime.dispose(); }
});

test('graph failure skips dependent and later independent admission', async () => {
  const entered: string[] = [];
  const runtime = runtimeWith(async id => { entered.push(id); if (id === 'a') throw new Error('boom'); },
    { maxConcurrentSteps: 1 });
  try {
    const job = await runtime.executePlan(plan({ id: 'a', dependsOn: [] },
      { id: 'b', dependsOn: ['a'] }, { id: 'c', dependsOn: [] }));
    assert.equal(job.status, 'failed');
    assert.deepEqual(job.steps.map(step => step.status), ['failed', 'skipped', 'skipped']);
    assert.deepEqual(entered, ['a']);
  } finally { runtime.dispose(); }
});

test('durable graph retains concurrent settled receipts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-graph-'));
  const path = join(directory, 'jobs.db');
  const runtime = runtimeWith(async id => id, { persistence: { kind: 'sqlite', path } });
  try {
    const job = await runtime.executePlan(plan({ id: 'a', dependsOn: [] }, { id: 'b', dependsOn: [] }));
    assert.equal(job.status, 'completed');
    const reports = await runtime.reconcileInterrupted();
    assert.equal(reports.find(report => report.jobId === job.id)?.kind, 'completed');
    assert.deepEqual(reports.find(report => report.jobId === job.id)?.observedEffects
      .map(effect => [effect.stepId, effect.phase]).sort(), [['a', 'settled'], ['b', 'settled']]);
  } finally { runtime.dispose(); rmSync(directory, { recursive: true, force: true }); }
});

test('cancellation reports uncertainty and retains capacity until external work settles', async () => {
  const gate = deferred();
  const entered = deferred();
  let entries = 0;
  const controller = new AbortController();
  const runtime = runtimeWith(async () => { entries++; entered.resolve(); await gate.promise; },
    { maxConcurrentSteps: 1, maxActiveExecutions: 1 });
  try {
    const running = runtime.executePlan(plan({ id: 'a', dependsOn: [] }, { id: 'b', dependsOn: [] }),
      { signal: controller.signal });
    await entered.promise;
    controller.abort();
    const job = await running;
    assert.equal(job.status, 'failed');
    assert.equal(job.outcome, 'inconclusive');
    assert.equal(entries, 1);
    await assert.rejects(runtime.executePlan(plan({ id: 'next' })), /capacity/);
    gate.resolve();
    await new Promise(resolve => setImmediate(resolve));
  } finally { gate.resolve(); runtime.dispose(); }
});

test('failed settled checkpoint retains uncertainty and does not replay effects', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-graph-failure-'));
  const path = join(directory, 'jobs.db');
  let entries = 0;
  const runtime = runtimeWith(async id => { entries++; return id; },
    { persistence: { kind: 'sqlite', path }, maxConcurrentSteps: 1 });
  const store = (runtime as unknown as { durable: { checkpoint: (...args: unknown[]) => Promise<void> } }).durable;
  const original = store.checkpoint.bind(store);
  store.checkpoint = async (...args) => {
    if (args[2] === 'settled') throw new Error('settlement write failed');
    await original(...args);
  };
  try {
    const job = await runtime.executePlan(plan({ id: 'a', dependsOn: [] },
      { id: 'b', dependsOn: ['a'] }));
    assert.equal(job.status, 'failed');
    assert.equal(job.outcome, 'inconclusive');
    assert.deepEqual(job.steps.map(step => step.status), ['failed', 'skipped']);
    assert.equal(entries, 1);
    const before = { error: job.error, outcome: job.outcome, events: job.events.map(event => event.type) };
    const report = (await runtime.reconcileInterrupted()).find(record => record.jobId === job.id);
    assert.equal(report?.kind, 'uncertain');
    assert.equal(report?.observedEffects[0]?.phase, 'invoking');
    const recovered = await runtime.getJob(job.id);
    assert.equal(recovered?.error, before.error);
    assert.equal(recovered?.outcome, before.outcome);
    assert.deepEqual(recovered?.events.map(event => event.type), before.events);
  } finally { runtime.dispose(); rmSync(directory, { recursive: true, force: true }); }
});

test('simultaneous durable settlements preserve both receipts and one terminal result', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'veil-graph-race-'));
  const gate = deferred();
  const both = deferred();
  let entered = 0;
  const runtime = runtimeWith(async id => { if (++entered === 2) both.resolve(); await gate.promise; return id; },
    { persistence: { kind: 'sqlite', path: join(directory, 'jobs.db') } });
  try {
    const running = runtime.executePlan(plan({ id: 'a', dependsOn: [] }, { id: 'b', dependsOn: [] }));
    await both.promise;
    gate.resolve();
    const job = await running;
    assert.equal(job.status, 'completed');
    assert.deepEqual(job.steps.map(step => step.status), ['completed', 'completed']);
    assert.equal(job.events.filter(event => event.type === 'job.completed').length, 1);
    const report = (await runtime.reconcileInterrupted()).find(record => record.jobId === job.id);
    assert.deepEqual(report?.observedEffects.map(effect => effect.phase), ['settled', 'settled']);
  } finally { gate.resolve(); runtime.dispose(); rmSync(directory, { recursive: true, force: true }); }
});

test('forward result reference waits for its explicit dependency', async () => {
  const runtime = runtimeWith(async id => ({ id }));
  try {
    const job = await runtime.executePlan({ version: '1.0', steps: [
      { id: 'consumer', capability: 'graph.step', dependsOn: ['producer'],
        input: { id: { $ref: 'steps.producer.result.id' } } },
      { id: 'producer', capability: 'graph.step', dependsOn: [], input: { id: 'value' } },
    ] });
    assert.equal(job.status, 'completed');
    assert.deepEqual(job.result, [{ id: 'value' }, { id: 'value' }]);
    await assert.rejects(runtime.executePlan({ version: '1.0', steps: [
      { id: 'producer', capability: 'graph.step', dependsOn: [], input: { id: 'value' } },
      { id: 'consumer', capability: 'graph.step', dependsOn: [],
        input: { id: { $ref: 'steps.producer.result.id' } } },
    ] }), error => { assert.equal(isPlanAdmissionError(error), true); return true; });
  } finally { runtime.dispose(); }
});
