'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { unzipSync, strFromU8 } = require('fflate');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createArchiveModule } = require('../index.js');
const plan = entries => ({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.createText', input: { entries } }] });
test('bounded ZIP creation has accurate contract and readable text entries', async () => {
  const moduleDefinition = createArchiveModule();
  assert.deepEqual(moduleDefinition.manifest.capabilities, ['archive.zip.createText']);
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  host.use(moduleDefinition);
  const job = await host.executePlan(plan([{ path: 'reports/a.txt', text: 'Hello' }]));
  assert.equal(job.status, 'completed');
  const files = unzipSync(Buffer.from(job.result.zipBase64, 'base64'));
  assert.equal(strFromU8(files['reports/a.txt']), 'Hello');
  for (const entries of [
    [{ path: '../escape', text: 'x' }], [{ path: '/absolute', text: 'x' }],
    [{ path: 'a\\b', text: 'x' }], [{ path: 'same', text: 'a' }, { path: 'same', text: 'b' }],
  ]) assert.equal((await host.executePlan(plan(entries))).status, 'failed');
  await host.dispose();
});
test('invalid input and denial do not start ZIP creation', async () => {
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  host.use(createArchiveModule());
  await assert.rejects(() => host.executePlan(plan([{ path: '', text: 'x' }])));
  const job = await host.executePlan(plan([{ path: 'a', text: 'x' }]));
  assert.notEqual(job.status, 'completed');
  assert.equal(job.events.some(event => event.type === 'capability.started'), false);
  await host.dispose();
});
