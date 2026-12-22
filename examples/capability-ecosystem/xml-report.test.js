'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createXmlModule } = require('../../packages/capabilities-xml');
const { createDocumentModule } = require('../../packages/capabilities-document');
const { createObjectStorageModule } = require('../../packages/capabilities-object-storage');

test('XML report composition writes to host scoped storage only after authorization', async () => {
  const stored = new Map();
  let puts = 0;
  const provider = {
    async get(key) { return stored.get(key) ?? null; },
    async put(key, content) { puts++; stored.set(key, content); },
    async delete(key) { stored.delete(key); },
    async list() { return [...stored.keys()]; },
  };
  const plan = { version: '2.0', steps: [
    { id: 'extract', capability: 'data.xml.selectText', input: {
      xml: '<people><name>Ada &amp; Bob</name></people>', path: 'people/name',
    } },
    { id: 'report', capability: 'document.html.report', input: {
      title: 'People', sections: [{ heading: 'First', body: { $ref: 'steps.extract.result.values.0' } }],
    } },
    { id: 'store', capability: 'object.text.put', input: {
      key: 'reports/people.html', content: { $ref: 'steps.report.result.html' },
    } },
  ] };
  for (const allowed of [false, true]) {
    const host = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
      async authorize({ capability }) {
        return { decision: capability.name === 'object.text.put' && !allowed ? 'deny' : 'allow' };
      },
    } });
    try {
      host.use(createXmlModule());
      host.use(createDocumentModule());
      host.use(createObjectStorageModule({ bucket: 'reports', provider }));
      const job = await host.executePlan(plan);
      assert.equal(job.status, allowed ? 'completed' : 'failed');
      assert.equal(puts, allowed ? 1 : 0);
    } finally {
      await host.dispose();
    }
  }
  assert.match(stored.get('reports/people.html'), /Ada &amp; Bob/);
});
