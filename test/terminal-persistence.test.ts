import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test, type TestContext } from 'node:test';
import { OperatorRuntime, isPlanAdmissionError, type Job } from '../src/index.js';
import { jobStore } from '../src/runtime/jobs/job-store.js';
import { runtimeEventBus } from '../src/runtime/events/memory-event-bus.js';

function fixture(t: TestContext, failWrites: number, capabilityFails = false) {
  const durable = new Map<string, Job>();
  const attempts: Job[] = [];
  const observed: string[] = [];
  let effects = 0;
  let failures = 0;
  const persistenceError = new Error('injected terminal persistence failure');
  t.mock.method(jobStore, 'create', async (job: Job) => {
    durable.set(job.id, structuredClone(job)); return job;
  });
  t.mock.method(jobStore, 'get', async (id: string) => {
    const job = durable.get(id); return job && structuredClone(job);
  });
  t.mock.method(jobStore, 'update', async (job: Job) => {
    attempts.push(structuredClone(job));
    if (job.status === 'completed' || job.status === 'failed') {
      if (failures++ < failWrites) throw persistenceError;
    }
    durable.set(job.id, structuredClone(job)); return job;
  });
  t.after(runtimeEventBus.subscribe('*', event => {
    if (event.type === 'job.completed' || event.type === 'job.failed') observed.push(event.type);
  }));
  const name = `terminal.${randomUUID()}`;
  const runtime = new OperatorRuntime({ maxActiveExecutions: 1, planVersions: ['1.0', '2.0'] });
  runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
    name, version: '1', risk: 'read', description: 'effect counter fixture',
    async execute() {
      effects++;
      if (capabilityFails) throw new Error('execution failed after external effect');
      return { externalEffect: 'already occurred' };
    },
  }] });
  const plan = { version: '1.0', steps: [{ id: 'effect', capability: name }] };
  return { runtime, plan, durable, attempts, observed, persistenceError, effects: () => effects };
}

for (const version of ['1.0', '2.0'] as const) {
  test(`${version}: completion is durable before publication with the identical terminal event`, async t => {
    const f = fixture(t, 0);
    const plan = { ...f.plan, version };
    let published = 0;
    let publicationSnapshot: Job | undefined;
    let eventId: string | undefined;
    t.after(runtimeEventBus.subscribe('job.completed', event => {
      publicationSnapshot = f.durable.get(event.jobId!);
      eventId = event.id;
      published++;
    }));
    const job = await f.runtime.executePlan(plan);
    assert.equal(published, 1);
    assert.equal(publicationSnapshot?.status, 'completed');
    assert.equal(publicationSnapshot?.events.at(-1)?.id, eventId);
    assert.equal(job.status, 'completed');
    assert.equal(job.outcome, 'success');
    assert.equal(f.effects(), 1);
    assert.deepEqual(f.observed, ['job.completed']);
    assert.deepEqual(f.durable.get(job.id), job);
    assert.deepEqual(f.attempts.map(j => j.status), ['created', 'completed']);
  });

  for (const failures of [1, Infinity]) {
    test(`${version}: ${failures === 1 ? 'transient' : 'permanent'} completion persistence failure rejects without contradictory outcomes or retries`, async t => {
      const f = fixture(t, failures);
      await assert.rejects(f.runtime.executePlan({ ...f.plan, version }), error => {
        assert.equal(error, f.persistenceError);
        assert.equal(isPlanAdmissionError(error), false);
        return true;
      });
      assert.equal(f.effects(), 1);
      assert.deepEqual(f.observed, []);
      assert.deepEqual(f.attempts.map(j => j.status), ['created', 'completed']);
      const attempted = f.attempts.at(-1)!;
      assert.equal(attempted.outcome, 'success');
      assert.equal(attempted.error, undefined);
      assert.equal(attempted.steps[0].status, 'completed');
      assert.deepEqual(attempted.result, { externalEffect: 'already occurred' });
      assert.deepEqual(attempted.events.filter(e => e.type.startsWith('job.')).map(e => e.type), ['job.created', 'job.completed']);
      const durable = [...f.durable.values()][0];
      assert.equal(durable.status, 'created');
      assert.equal(durable.steps[0].status, 'pending');
      assert.equal(durable.events.some(e => e.type === 'job.completed' || e.type === 'job.failed'), false);
      // A fresh explicit submission proves capacity release; it is not a runtime retry.
      if (failures === 1) assert.equal((await f.runtime.executePlan({ ...f.plan, version })).status, 'completed');
      else await assert.rejects(f.runtime.executePlan({ ...f.plan, version }), f.persistenceError);
      assert.equal(f.effects(), 2);
    });
  }

  for (const failures of [0, Infinity]) {
    test(`${version}: execution failure with ${failures ? 'failed' : 'successful'} persistence retains its selected outcome`, async t => {
      const f = fixture(t, failures, true);
      const running = f.runtime.executePlan({ ...f.plan, version });
      if (failures) await assert.rejects(running, f.persistenceError);
      else {
        const job = await running;
        assert.equal(job.status, 'failed');
        assert.deepEqual(f.durable.get(job.id), job);
      }
      assert.equal(f.effects(), 1);
      assert.deepEqual(f.observed, failures ? [] : ['job.failed']);
      assert.equal(f.attempts.at(-1)?.error, 'execution failed after external effect');
      assert.deepEqual(f.attempts.map(j => j.status), ['created', 'failed']);
      assert.equal(f.attempts.at(-1)?.events.at(-1)?.type, 'job.failed');
    });

    test(`${version}: cancellation with ${failures ? 'failed' : 'successful'} persistence never invokes the capability`, async t => {
      const f = fixture(t, failures);
      const controller = new AbortController();
      controller.abort();
      const running = f.runtime.executePlan({ ...f.plan, version }, { signal: controller.signal });
      if (failures) await assert.rejects(running, f.persistenceError);
      else assert.equal((await running).status, 'failed');
      assert.equal(f.effects(), 0);
      assert.deepEqual(f.observed, failures ? [] : ['job.failed']);
      assert.equal(f.attempts.at(-1)?.error, 'Execution cancelled');
      assert.deepEqual(f.attempts.map(j => j.status), ['created', 'failed']);
    });
  }
}

test('late abort during terminal persistence retains completion and capacity until write settles', async t => {
  const f = fixture(t, 0);
  const update = jobStore.update.bind(jobStore);
  let release!: () => void;
  let entered!: () => void;
  const writing = new Promise<void>(resolve => { entered = resolve; });
  const blocked = new Promise<void>(resolve => { release = resolve; });
  t.mock.method(jobStore, 'update', async (job: Job) => {
    if (job.status === 'completed') { entered(); await blocked; }
    return update(job);
  });
  const controller = new AbortController();
  const running = f.runtime.executePlan(f.plan, { signal: controller.signal });
  await writing;
  try {
    assert.deepEqual(f.observed, []);
    controller.abort();
    await assert.rejects(f.runtime.executePlan(f.plan), /Active execution capacity exceeded/);
    assert.equal(f.effects(), 1);
  } finally { release(); }
  assert.equal((await running).status, 'completed');
  assert.deepEqual(f.observed, ['job.completed']);
});
