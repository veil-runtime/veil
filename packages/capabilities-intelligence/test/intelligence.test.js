'use strict';
const assert = require('node:assert/strict'); const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createIntelligenceModule } = require('../index.js');
function runtime(providers, decision = 'allow') {
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  host.use(createIntelligenceModule(providers)); return host;
}
function execute(host, capability, input) { return host.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] }); }
test('deterministic providers exercise five bounded operations', async () => {
  const providers = {
    async classify() { return { label: 'spam', confidence: 0.9 }; },
    async extract() { return { values: { name: 'Ada' } }; },
    async summarize() { return { summary: 'Brief' }; },
    async embed() { return { vector: [0.1, 0.2] }; },
    async retrieve() { return { matches: [{ id: 'a', score: 0.8, text: 'match' }] }; },
  };
  const host = runtime(providers);
  for (const [name, input] of [
    ['intelligence.classify', { text: 'hello', labels: ['spam', 'ham'] }],
    ['intelligence.extract', { text: 'Ada', fields: ['name'] }],
    ['intelligence.summarize', { text: 'long text', maxLength: 10 }],
    ['intelligence.embed', { text: 'hello' }],
    ['intelligence.retrieve', { query: 'hello', limit: 2 }],
  ]) assert.equal((await execute(host, name, input)).status, 'completed', name);
  assert.equal(host.listCapabilities().length, 5);
  assert.ok(host.listCapabilities().every(item => item.risk === 'write'));
  await host.dispose();
});
test('denial and invalid input keep provider invocation at zero', async () => {
  let calls = 0;
  const host = runtime({ async classify() { calls++; return { label: 'a', confidence: 1 }; } }, 'deny');
  assert.equal((await execute(host, 'intelligence.classify', { text: 'x', labels: ['a', 'b'] })).status, 'failed');
  await assert.rejects(() => execute(host, 'intelligence.classify', { text: '', labels: ['a'] }));
  assert.equal(calls, 0); await host.dispose();
});
test('untrusted provider output fails without published result', async () => {
  const host = runtime({ async classify() { return { label: 'undeclared', confidence: 1 }; },
    async embed() { return { vector: [Infinity] }; } });
  for (const [name, input] of [
    ['intelligence.classify', { text: 'x', labels: ['a', 'b'] }],
    ['intelligence.embed', { text: 'x' }],
  ]) {
    const job = await execute(host, name, input);
    assert.equal(job.status, 'failed'); assert.equal(job.steps[0].result, undefined);
  }
  await host.dispose();
});
test('every intelligence operation rejects provider failure and in-flight deadline', async () => {
  const cases = [
    ['intelligence.classify', 'classify', { text: 'hello', labels: ['spam', 'ham'] }],
    ['intelligence.extract', 'extract', { text: 'hello', fields: ['name'] }],
    ['intelligence.summarize', 'summarize', { text: 'hello', maxLength: 10 }],
    ['intelligence.embed', 'embed', { text: 'hello' }],
    ['intelligence.retrieve', 'retrieve', { query: 'hello', limit: 2 }],
  ];
  for (const [capability, method, input] of cases) {
    const rejecting = runtime({ [method]: async () => { throw new Error('fixture model unavailable'); } });
    const failed = await execute(rejecting, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture model unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await rejecting.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const delayed = runtime({ [method]: async () => { entered(); await pending; throw new Error('late model failure'); } });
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
