const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const api = require('@veil-runtime/core');

assert.deepEqual(Object.keys(api).sort(), [
  'LifecycleLoggingMiddleware', 'McpAdapter', 'OperatorRuntime', 'TimeoutMiddleware',
  'createCapability', 'isPlanAdmissionError', 'operatorRuntime',
]);
assert.throws(() => require('@veil-runtime/core/dist/index.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
assert.throws(() => require('@veil-runtime/core/src/index.js'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });
assert.throws(() => require('@veil-runtime/core/runtime/operator-runtime'), { code: 'ERR_PACKAGE_PATH_NOT_EXPORTED' });

async function verify() {
  const retained = await api.operatorRuntime.getJob(readFileSync('job-id.txt', 'utf8'));
  if (process.env.JOB_STORE === 'sqlite') {
    assert.equal(retained?.status, 'completed', 'SQLite job must survive a fresh process');
    assert.equal(retained.result, 'ok');
  } else {
    assert.equal(retained, undefined, 'Memory jobs must remain process-local');
  }
  const runtime = new api.OperatorRuntime();
  const capability = api.createCapability({ name: 'fixture.commonjs', version: '1',
    risk: 'read', description: 'CommonJS consumer', async execute() { return 'cjs'; } });
  runtime.use({ manifest: { name: 'commonjs', version: '1', capabilities: [capability.name] },
    capabilities: [capability] });
  const job = await runtime.executePlan({ version: '1.0',
    steps: [{ id: 'cjs', capability: capability.name }] });
  assert.equal(job.status, 'completed');
  assert.equal(job.result, 'cjs');
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
