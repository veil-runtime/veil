'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDocumentModule } = require('../../packages/capabilities-document');
const { createObjectStorageModule } = require('../../packages/capabilities-object-storage');

test('bounded workbook reading composes with a report and governed storage write', async () => {
  const stored = new Map();
  let puts = 0;
  const provider = {
    async get(key) { return stored.get(key) ?? null; },
    async put(key, content) { puts++; stored.set(key, content); },
    async delete(key) { stored.delete(key); },
    async list() { return [...stored.keys()]; },
  };
  const plan = { version: '2.0', steps: [
    { id: 'generate', capability: 'document.xlsx.generateStrings', input: {
      headers: ['Name', 'Kind'], rows: [['Ada', 'book'], ['Blue', 'pen']],
    } },
    { id: 'read', capability: 'document.xlsx.readInlineStrings', input: {
      xlsxBase64: { $ref: 'steps.generate.result.xlsxBase64' },
    } },
    { id: 'report', capability: 'document.markdown.table', input: {
      headers: { $ref: 'steps.read.result.headers' }, rows: { $ref: 'steps.read.result.rows' },
    } },
    { id: 'store', capability: 'object.text.put', input: {
      key: 'reports/workbook.md', content: { $ref: 'steps.report.result.markdown' },
    } },
  ] };
  for (const allowed of [false, true]) {
    const runtime = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
      async authorize({ capability }) {
        return { decision: capability.name === 'object.text.put' && !allowed ? 'deny' : 'allow' };
      },
    } });
    try {
      runtime.use(createDocumentModule());
      runtime.use(createObjectStorageModule({ bucket: 'reports', provider }));
      const job = await runtime.executePlan(plan);
      assert.equal(job.status, allowed ? 'completed' : 'failed');
      assert.deepEqual(job.steps[1].result, { sheetName: 'Sheet1', headers: ['Name', 'Kind'],
        rows: [['Ada', 'book'], ['Blue', 'pen']] });
      assert.equal(job.steps[2].result.markdown, '| Name | Kind |\n| --- | --- |\n| Ada | book |\n| Blue | pen |\n');
      assert.equal(puts, allowed ? 1 : 0);
      assert.equal(job.events.some(event => event.type === 'capability.started' &&
        event.data?.capability === 'object.text.put'), allowed);
    } finally { await runtime.dispose(); }
  }
  assert.equal(stored.get('reports/workbook.md'), '| Name | Kind |\n| --- | --- |\n| Ada | book |\n| Blue | pen |\n');
});
