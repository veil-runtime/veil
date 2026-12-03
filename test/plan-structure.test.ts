import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { OperatorRuntime, isPlanAdmissionError, type ExecutionPlan } from '../src/index.js';
import { runtimeEventBus } from '../src/runtime/events/memory-event-bus.js';

for (const version of ['1.0', '2.0']) {
  for (const bounded of [false, true]) {
    const label = `${version}, ${bounded ? 'bounded' : 'default'}`;
    function fixture() {
      let executions = 0;
      let authorizations = 0;
      const name = `structure.${randomUUID()}`;
      const runtime = new OperatorRuntime({ planVersions: [version],
        ...(bounded ? { maxPlanSteps: 100 } : {}),
        authorizer: { async authorize() { authorizations++; return { decision: 'allow' }; } },
      });
      runtime.use({ manifest: { name, version: '1', capabilities: [name] }, capabilities: [{
        name, version: '1', risk: 'read', description: 'Structure fixture',
        async execute() { executions++; return 'ok'; },
      }] });
      return { runtime, name, counts: () => [executions, authorizations] };
    }

    test(`${label}: malformed required fields reject before Job, events, authorization or invocation`, async t => {
      const { runtime, name, counts } = fixture();
      const before = await runtime.listJobs();
      let events = 0;
      const unsubscribe = runtimeEventBus.subscribe('*', () => { events++; });
      t.after(unsubscribe);
      const steps: unknown[] = [
        undefined, null, false, 1, 'step', [], {}, { capability: name },
        ...[undefined, null, '', false, 1, NaN, 1n, Symbol('id'), [], {}, new String('id')]
          .map(id => ({ id, capability: name })),
        ...[undefined, null, '', false, 1, Symbol('capability'), {}, new String(name)]
          .map(capability => ({ id: 'bad', capability })),
      ];
      for (const step of steps) {
        const plan = { version, steps: [{ id: 'valid', capability: name }, step] } as ExecutionPlan;
        await assert.rejects(runtime.executePlan(plan), error => {
          assert.ok(error instanceof Error);
          assert.equal(isPlanAdmissionError(error), false, 'no new public diagnostic codes');
          assert.match(error.message, /^Execution plan step at index 1 /);
          return true;
        });
      }
      assert.deepEqual(await runtime.listJobs(), before);
      assert.deepEqual(counts(), [0, 0]);
      assert.equal(events, 0);
    });

    test(`${label}: steps must be an array with present object entries`, async t => {
      const { runtime, name, counts } = fixture();
      const before = await runtime.listJobs();
      let events = 0;
      t.after(runtimeEventBus.subscribe('*', () => { events++; }));
      const inherited = Array(1);
      Object.setPrototypeOf(inherited, { 0: { id: 'inherited', capability: name } });
      for (const steps of [undefined, null, false, 'steps', {}, { length: 1 }, Array(1),
        [{ id: 'valid', capability: name }, ,], inherited]) {
        await assert.rejects(runtime.executePlan({ version, steps } as ExecutionPlan),
          /Invalid (?:bounded )?execution plan steps|Execution plan step at index \d+ is missing/);
      }
      const invalid = { capability: name, get input(): never { throw new Error('input read before required id'); } };
      await assert.rejects(runtime.executePlan({ version, steps: [invalid] } as unknown as ExecutionPlan),
        /nonempty string id/);
      assert.deepEqual(await runtime.listJobs(), before);
      assert.deepEqual(counts(), [0, 0]);
      assert.equal(events, 0);
    });

    test(`${label}: duplicate IDs retain structured diagnostics and never create a Job`, async () => {
      const { runtime, name, counts } = fixture();
      const before = await runtime.listJobs();
      await assert.rejects(runtime.executePlan({ version, steps: [
        { id: 'same', capability: name }, { id: 'same', capability: name },
      ] }), error => {
        assert.ok(isPlanAdmissionError(error));
        assert.equal(error.message, 'Execution plan failed validation: Duplicate step ID: same');
        assert.deepEqual(error.issues.map(issue => [issue.code, issue.stepIndex]), [['DUPLICATE_STEP_ID', 1]]);
        return true;
      });
      assert.deepEqual(await runtime.listJobs(), before);
      assert.deepEqual(counts(), [0, 0]);
    });

    test(`${label}: nonempty exact-string IDs and valid object shapes remain compatible`, async () => {
      const { runtime, name, counts } = fixture();
      const ids = ['0', 's', 'S', ' s', 's ', ' ', '__proto__', '😀', 'é', 'e\u0301'];
      const steps = ids.map(id => Object.freeze({ id, capability: name }));
      const nullPrototype = Object.assign(Object.create(null), { id: 'null-prototype', capability: name });
      const inheritedFields = Object.create({ id: 'inherited-fields', capability: name });
      const job = await runtime.executePlan({ version, steps: [...steps, nullPrototype, inheritedFields] });
      assert.equal(job.status, 'completed');
      assert.deepEqual(job.steps.map(step => step.id), [...ids, 'null-prototype', 'inherited-fields']);
      assert.deepEqual(counts(), [ids.length + 2, ids.length + 2]);
    });
  }
}
