'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createQueueModule } = require('../index.js');

function fixture() {
  const messages = [];
  const calls = [];
  let next = 1;
  const provider = {
    async send(queue, body) { calls.push('send'); const messageId = String(next++); messages.push({ queue, messageId, body }); return { messageId }; },
    async receive(queue, maxMessages) { calls.push('receive'); return messages.filter(item => item.queue === queue).slice(0, maxMessages).map(({ messageId, body }) => ({ messageId, body })); },
    async acknowledge(queue, messageId) { calls.push('acknowledge'); const index = messages.findIndex(item => item.queue === queue && item.messageId === messageId); if (index < 0) throw new Error('Unknown message'); messages.splice(index, 1); },
    async inspect(queue) { calls.push('inspect'); return { available: messages.filter(item => item.queue === queue).length }; },
  };
  return { provider, calls, messages };
}
function host(provider, authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
  runtime.use(createQueueModule({ provider, allowedQueues: ['q'] }));
  return runtime;
}
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });

test('manifest, catalogue, risk and configuration match', () => {
  assert.throws(() => createQueueModule({ provider: {} }));
  const { provider } = fixture();
  assert.throws(() => createQueueModule({ provider }));
  const moduleDefinition = createQueueModule({ provider, allowedQueues: ['q'] });
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(moduleDefinition.capabilities.map(item => item.risk), ['write', 'write', 'destructive', 'read']);
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
});

test('controlled local queue flow', async () => {
  const { provider, calls } = fixture();
  const runtime = host(provider);
  assert.deepEqual((await run(runtime, 'queue.message.send', { queue: 'q', body: 'hello' })).result, { messageId: '1' });
  assert.deepEqual((await run(runtime, 'queue.inspect', { queue: 'q' })).result, { available: 1 });
  assert.deepEqual((await run(runtime, 'queue.message.receive', { queue: 'q', maxMessages: 1 })).result,
    { messages: [{ messageId: '1', body: 'hello' }] });
  assert.deepEqual((await run(runtime, 'queue.message.acknowledge', { queue: 'q', messageId: '1' })).result, { acknowledged: true });
  assert.deepEqual((await run(runtime, 'queue.inspect', { queue: 'q' })).result, { available: 0 });
  assert.deepEqual(calls, ['send', 'inspect', 'receive', 'acknowledge', 'inspect']);
  await runtime.dispose();
});

test('denied and invalid input cause zero provider calls; malformed response fails', async () => {
  const { provider, calls } = fixture();
  const runtime = host(provider, { async authorize() { return { decision: 'deny' }; } });
  await assert.rejects(() => run(runtime, 'queue.message.send', { queue: '', body: 'x' }));
  assert.notEqual((await run(runtime, 'queue.message.send', { queue: 'q', body: 'x' })).status, 'completed');
  assert.deepEqual(calls, []);
  await runtime.dispose();
  const restricted = host(provider);
  assert.equal((await run(restricted, 'queue.message.send', { queue: 'other', body: 'x' })).status, 'failed');
  assert.deepEqual(calls, []);
  await restricted.dispose();
  provider.receive = async () => [{ messageId: '1', body: 'x'.repeat(65537) }];
  const allowed = host(provider);
  const failed = await run(allowed, 'queue.message.receive', { queue: 'q', maxMessages: 1 });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.steps[0].result, undefined);
  await allowed.dispose();
});

test('every queue operation fails closed on provider rejection and in-flight cancellation', async () => {
  const cases = [
    ['queue.message.send', 'send', { queue: 'q', body: 'hello' }],
    ['queue.message.receive', 'receive', { queue: 'q', maxMessages: 1 }],
    ['queue.message.acknowledge', 'acknowledge', { queue: 'q', messageId: 'one' }],
    ['queue.inspect', 'inspect', { queue: 'q' }],
  ];
  for (const [capability, method, input] of cases) {
    const failedProvider = fixture().provider;
    failedProvider[method] = async () => { throw new Error('fixture dependency unavailable'); };
    const failedRuntime = host(failedProvider);
    const failed = await run(failedRuntime, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture dependency unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await failedRuntime.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const delayedProvider = fixture().provider;
      delayedProvider[method] = async () => { entered(); await pending; throw new Error('late dependency failure'); };
      const runtime = host(delayedProvider);
      const controller = new AbortController();
      const jobPromise = runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] },
        termination === 'cancel' ? { signal: controller.signal } : { timeoutMs: 250 });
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
