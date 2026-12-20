'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createMcpModule, createMcpCatalogueEntry } = require('../index.js');
const config = client => ({ capabilityName: 'example.inventory.read', capabilityVersion: '1.0.0',
  description: 'Read inventory', risk: 'read', toolName: 'inventory_read', client,
  inputJsonSchema: { type: 'object', required: ['sku'], additionalProperties: false,
    properties: { sku: { type: 'string' } } },
  outputJsonSchema: { type: 'object', required: ['count'], additionalProperties: false,
    properties: { count: { type: 'integer', minimum: 0 } } } });
const plan = input => ({ version: '1.0', steps: [{ id: 'one', capability: 'example.inventory.read', input }] });

test('fixed MCP tool executes through Core and returns validated structured content', async () => {
  const calls = [];
  const client = { async callTool(request) { calls.push(request); return { structuredContent: { count: 3 } }; } };
  const moduleDefinition = createMcpModule(config(client));
  assert.deepEqual(moduleDefinition.manifest.capabilities, ['example.inventory.read']);
  assert.equal(createMcpCatalogueEntry(config(client)).name, 'example.inventory.read');
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  host.use(moduleDefinition);
  const job = await host.executePlan(plan({ sku: 'book' }));
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result, { count: 3 });
  assert.deepEqual(calls, [{ name: 'inventory_read', arguments: { sku: 'book' } }]);
  await host.dispose();
});

test('denial and invalid input make zero MCP client calls', async () => {
  let calls = 0;
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  host.use(createMcpModule(config({ async callTool() { calls++; return { structuredContent: { count: 1 } }; } })));
  await assert.rejects(() => host.executePlan(plan({ sku: 4 })));
  assert.equal((await host.executePlan(plan({ sku: 'book' }))).status, 'failed');
  assert.equal(calls, 0);
  await host.dispose();
});

test('invalid MCP output and tool errors fail without successful result', async () => {
  for (const response of [{ structuredContent: { count: -1 } }, { isError: true }]) {
    const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    host.use(createMcpModule(config({ async callTool() { return response; } })));
    const job = await host.executePlan(plan({ sku: 'book' }));
    assert.equal(job.status, 'failed');
    assert.equal(job.steps[0].result, undefined);
    await host.dispose();
  }
  assert.throws(() => createMcpModule(config(null)));
  assert.deepEqual(require('../catalogue.json').capabilities, []);
});
test('fixed MCP tool rejects client failure and late cancellation', async () => {
  const createHost = client => {
    const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    host.use(createMcpModule(config(client)));
    return host;
  };
  const rejecting = createHost({ async callTool() { throw new Error('fixture MCP unavailable'); } });
  const failed = await rejecting.executePlan(plan({ sku: 'book' }));
  assert.equal(failed.status, 'failed');
  assert.match(failed.steps[0].error, /fixture MCP unavailable/);
  assert.equal(failed.steps[0].result, undefined);
  await rejecting.dispose();

  for (const termination of ['cancel', 'deadline']) {
    let entered;
    let release;
    const started = new Promise(resolve => { entered = resolve; });
    const pending = new Promise(resolve => { release = resolve; });
    const delayed = createHost({ async callTool() { entered(); await pending; return { structuredContent: { count: 3 } }; } });
    const controller = new AbortController();
    const jobPromise = delayed.executePlan(plan({ sku: 'book' }), termination === 'cancel'
      ? { signal: controller.signal } : { timeoutMs: 250 });
    await started;
    if (termination === 'cancel') controller.abort();
    const job = await jobPromise;
    assert.equal(job.status, 'failed');
    assert.equal(job.outcome, 'inconclusive');
    assert.equal(job.steps[0].result, undefined);
    release();
    await new Promise(resolve => setImmediate(resolve));
    await delayed.dispose();
  }
});
