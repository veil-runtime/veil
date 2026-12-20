'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDataModule } = require('../../packages/capabilities-data');
const { createFilesystemModule } = require('../../packages/capabilities-filesystem');
const { createHttpModule } = require('../../packages/capabilities-http');

function ingestionPlan(url, outputPath) {
  return { version: '2.0', steps: [
    { id: 'fetch', capability: 'http.get', input: { url } },
    { id: 'parse', capability: 'data.csv.parse', input: { csv: { $ref: 'steps.fetch.result.body' } } },
    { id: 'filter', capability: 'data.records.filterEquals', input: {
      records: { $ref: 'steps.parse.result.records' }, field: 'kind', value: 'book',
    } },
    { id: 'generate', capability: 'data.csv.generate', input: {
      records: { $ref: 'steps.filter.result.records' }, fields: ['kind', 'name'],
    } },
    { id: 'save', capability: 'file.createText', input: {
      path: outputPath, content: { $ref: 'steps.generate.result.csv' },
    } },
    { id: 'hash', capability: 'file.hashSha256', input: { path: outputPath } },
  ] };
}

test('governed HTTP ingestion composes data and filesystem packages; denied write does no file work', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-capability-workflow-'));
  let requests = 0;
  const server = http.createServer((_request, response) => {
    requests++;
    response.writeHead(200, { 'content-type': 'text/csv' });
    response.end('kind,name\r\nbook,Atlas\r\npen,Blue\r\nbook,Maps\r\n');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const url = `${origin}/inventory.csv`;
  const hosts = [];
  try {
    for (const allowWrite of [false, true]) {
      const host = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
        async authorize({ capability }) {
          return { decision: capability.name === 'file.createText' && !allowWrite ? 'deny' : 'allow' };
        },
      } });
      hosts.push(host);
      host.use(createDataModule());
      host.use(createFilesystemModule({ root }));
      host.use(createHttpModule({ allowedOrigins: [origin] }));
      const filename = allowWrite ? 'approved.csv' : 'denied.csv';
      const job = await host.executePlan(ingestionPlan(url, filename));
      if (allowWrite) {
        assert.equal(job.status, 'completed', job.steps.find(step => step.error)?.error);
        assert.equal(await fs.readFile(path.join(root, filename), 'utf8'), 'kind,name\r\nbook,Atlas\r\nbook,Maps\r\n');
        assert.match(job.steps.find(step => step.id === 'hash').result.sha256, /^[a-f0-9]{64}$/);
      } else {
        assert.notEqual(job.status, 'completed');
        assert.equal(job.events.some(event => event.type === 'capability.started' && event.data?.capability === 'file.createText'), false);
        await assert.rejects(() => fs.stat(path.join(root, filename)), { code: 'ENOENT' });
      }
    }
    assert.equal(requests, 2);
  } finally {
    await Promise.all(hosts.map(host => host.dispose()));
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await fs.rm(root, { recursive: true, force: true });
  }
});
