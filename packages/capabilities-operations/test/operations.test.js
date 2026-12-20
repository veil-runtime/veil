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
