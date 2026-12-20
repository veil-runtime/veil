'use strict';
const assert = require('node:assert/strict'); const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createOperationsModule } = require('../index.js');
function host(moduleDefinition, decision = 'allow') {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(moduleDefinition); return runtime;
}
function execute(runtime, capability, input = {}) { return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] }); }
test('named host probes, metadata and diagnostic execute through plans', async () => {
  const calls = [];
  const runtime = host(createOperationsModule({
    checks: { database: async () => { calls.push('database'); return { healthy: true, detail: 'up' }; },
      queue: async () => { calls.push('queue'); return { healthy: false, detail: 'down' }; } },
    metadata: async () => ({ region: 'local' }),
    diagnostics: { cache: async () => { calls.push('cache'); return { status: 'ok', detail: 'checked' }; } },
  }));
  assert.deepEqual((await execute(runtime, 'operations.health.check', { name: 'database' })).result, { healthy: true, detail: 'up' });
  assert.deepEqual((await execute(runtime, 'operations.health.batch', { names: ['database', 'queue'] })).result.results.map(item => item.healthy), [true, false]);
  assert.deepEqual((await execute(runtime, 'operations.metadata.read')).result, { entries: [{ name: 'region', value: 'local' }] });
  assert.equal((await execute(runtime, 'operations.diagnostic.run', { name: 'cache' })).result.status, 'ok');
  assert.deepEqual(calls, ['database', 'database', 'queue', 'cache']);
  assert.equal(runtime.describeCapability('operations.diagnostic.run').risk, 'write');
  assert.equal(runtime.describeCapability('operations.health.check').risk, 'write');
  await runtime.dispose();
});
test('denial and invalid input make zero provider calls', async () => {
  let calls = 0;
  const runtime = host(createOperationsModule({ checks: { one: async () => { calls++; return { healthy: true, detail: '' }; } } }), 'deny');
  assert.equal((await execute(runtime, 'operations.health.check', { name: 'one' })).status, 'failed');
  await assert.rejects(() => execute(runtime, 'operations.health.check', { name: '' }));
  assert.equal(calls, 0); await runtime.dispose();
});
test('unconfigured names and invalid provider output fail predictably', async () => {
  const runtime = host(createOperationsModule({ checks: { bad: async () => ({ healthy: 'yes', detail: '' }) } }));
  for (const name of ['absent', 'bad']) {
    const job = await execute(runtime, 'operations.health.check', { name });
    assert.equal(job.status, 'failed'); assert.equal(job.steps[0].result, undefined);
  }
  await runtime.dispose();
});
test('every host operation rejects dependency failure and in-flight cancellation', async () => {
  const cases = [
    ['operations.health.check', { name: 'probe' }],
    ['operations.health.batch', { names: ['probe'] }],
    ['operations.metadata.read', {}],
    ['operations.diagnostic.run', { name: 'probe' }],
  ];
  for (const [capability, input] of cases) {
    const configure = action => ({ checks: { probe: action }, diagnostics: { probe: action }, metadata: action });
    const rejecting = host(createOperationsModule(configure(async () => { throw new Error('fixture probe unavailable'); })));
    const failed = await execute(rejecting, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture probe unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await rejecting.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const delayed = host(createOperationsModule(configure(async () => {
        entered(); await pending; throw new Error('late probe failure');
      })));
      const controller = new AbortController();
      const jobPromise = delayed.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] },
        termination === 'cancel' ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', capability);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await delayed.dispose();
    }
  }
});
