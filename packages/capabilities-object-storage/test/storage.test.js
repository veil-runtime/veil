'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createObjectStorageModule } = require('../index.js');

function fixture(allow = true) {
  const objects = new Map();
  const calls = [];
  const provider = {
    async get(key) { calls.push(['get', key]); return objects.get(key) ?? null; },
    async put(key, content) { calls.push(['put', key]); objects.set(key, content); },
    async delete(key) { calls.push(['delete', key]); objects.delete(key); },
    async list(prefix, limit) { calls.push(['list', prefix]); return [...objects.keys()].filter(key => key.startsWith(prefix)).slice(0, limit); },
  };
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() {
    return { decision: allow ? 'allow' : 'deny' };
  } } });
  host.use(createObjectStorageModule({ bucket: 'reports', provider }));
  const run = (capability, input) => host.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
  return { host, objects, calls, run };
}

test('host-scoped object operations and catalogue match', async () => {
  const item = fixture();
  const catalogue = require('../catalogue.json');
  assert.deepEqual(catalogue.capabilities.map(entry => entry.name),
    createObjectStorageModule({ bucket: 'reports', provider: {
      async get() { return null; }, async put() {}, async delete() {}, async list() { return []; },
    } }).manifest.capabilities);
  assert.equal((await item.run('object.text.put', { key: '2026/report.txt', content: 'hello' })).status, 'completed');
  assert.deepEqual((await item.run('object.text.get', { key: '2026/report.txt' })).result, { found: true, content: 'hello' });
  assert.deepEqual((await item.run('object.keys.list', { prefix: '2026/', limit: 10 })).result, { keys: ['2026/report.txt'] });
  assert.equal((await item.run('object.delete', { key: '2026/report.txt' })).status, 'completed');
  assert.deepEqual((await item.run('object.text.get', { key: '2026/report.txt' })).result, { found: false, content: '' });
  await item.host.dispose();
});

test('invalid input and denied mutations never call provider', async () => {
  const item = fixture(false);
  await assert.rejects(() => item.run('object.text.put', { key: '', content: 'x' }));
  const job = await item.run('object.text.put', { key: 'safe', content: 'x' });
  assert.notEqual(job.status, 'completed');
  assert.deepEqual(item.calls, []);
  await item.host.dispose();
  const allowed = fixture();
  const badKey = await allowed.run('object.text.put', { key: '../escape', content: 'x' });
  assert.equal(badKey.status, 'failed');
  assert.deepEqual(allowed.calls, []);
  await allowed.host.dispose();
});

test('invalid configuration and provider failures are predictable', async () => {
  assert.throws(() => createObjectStorageModule({ bucket: '../bad', provider: {} }), /bucket/);
  assert.throws(() => createObjectStorageModule({ bucket: 'valid', provider: {} }), /provider/);
  const item = fixture();
  const original = item.run;
  await assert.rejects(() => original('object.text.put', { key: '', content: 'x' }));
  const oversized = 'x'.repeat(200001);
  await assert.rejects(() => original('object.text.put', { key: 'safe', content: oversized }));
  assert.deepEqual(item.calls, []);
  await item.host.dispose();
});

test('every object operation fails closed on provider rejection and in-flight deadline', async () => {
  const cases = [
    ['object.text.get', 'get', { key: 'report' }],
    ['object.text.put', 'put', { key: 'report', content: 'hello' }],
    ['object.delete', 'delete', { key: 'report' }],
    ['object.keys.list', 'list', { prefix: 'reports/', limit: 2 }],
  ];
  for (const [capability, method, input] of cases) {
    const rejectingProvider = {
      async get() { return null; }, async put() {}, async delete() {}, async list() { return []; },
    };
    rejectingProvider[method] = async () => { throw new Error('fixture dependency unavailable'); };
    const rejectingRuntime = new OperatorRuntime({ state: 'isolated', authorizer: {
      async authorize() { return { decision: 'allow' }; },
    } });
    rejectingRuntime.use(createObjectStorageModule({ bucket: 'reports', provider: rejectingProvider }));
    const plan = { version: '1.0', steps: [{ id: 'one', capability, input }] };
    const rejected = await rejectingRuntime.executePlan(plan);
    assert.equal(rejected.status, 'failed', capability);
    assert.match(rejected.steps[0].error, /fixture dependency unavailable/);
    assert.equal(rejected.steps[0].result, undefined);
    await rejectingRuntime.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      rejectingProvider[method] = async () => { entered(); await pending; throw new Error('late dependency failure'); };
      const runtime = new OperatorRuntime({ state: 'isolated', authorizer: {
        async authorize() { return { decision: 'allow' }; },
      } });
      runtime.use(createObjectStorageModule({ bucket: 'reports', provider: rejectingProvider }));
      const controller = new AbortController();
      const jobPromise = runtime.executePlan(plan, termination === 'cancel'
        ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', capability);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await runtime.dispose();
    }
  }
});
