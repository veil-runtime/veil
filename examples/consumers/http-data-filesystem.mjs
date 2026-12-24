import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { OperatorRuntime } from '@veil-runtime/core';
import { createDataModule } from '@veil-runtime/capabilities-data';
import { createFilesystemModule } from '@veil-runtime/capabilities-filesystem';
import { createHttpModule } from '@veil-runtime/capabilities-http';

const root = await mkdtemp(join(tmpdir(), 'veil-http-data-fs-'));
const server = createServer((_request, response) => {
  response.writeHead(200, { 'content-type': 'text/csv' });
  response.end('kind,name\r\nbook,Atlas\r\npen,Blue\r\nbook,Maps\r\n');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

function plan(path) {
  return {
    version: '2.0',
    steps: [
      { id: 'fetch', capability: 'http.get', input: { url: `${origin}/inventory.csv` } },
      { id: 'parse', capability: 'data.csv.parse', input: { csv: { $ref: 'steps.fetch.result.body' } } },
      { id: 'filter', capability: 'data.records.filterEquals', input: {
        records: { $ref: 'steps.parse.result.records' }, field: 'kind', value: 'book',
      } },
      { id: 'generate', capability: 'data.csv.generate', input: {
        records: { $ref: 'steps.filter.result.records' }, fields: ['kind', 'name'],
      } },
      { id: 'save', capability: 'file.createText', input: {
        path, content: { $ref: 'steps.generate.result.csv' },
      } },
    ],
  };
}

async function execute(allowWrite, path) {
  const runtime = new OperatorRuntime({
    state: 'isolated',
    planVersions: ['2.0'],
    authorizer: {
      async authorize({ capability }) {
        if (capability.risk === 'read') return { decision: 'allow' };
        return { decision: allowWrite && capability.name === 'file.createText' ? 'allow' : 'deny' };
      },
    },
  });
  runtime.use(createHttpModule({ allowedOrigins: [origin] }));
  runtime.use(createDataModule());
  runtime.use(createFilesystemModule({ root }));
  try {
    return await runtime.executePlan(plan(path));
  } finally {
    await runtime.dispose();
  }
}

try {
  const denied = await execute(false, 'denied.csv');
  assert.notEqual(denied.status, 'completed');
  await assert.rejects(() => stat(join(root, 'denied.csv')), { code: 'ENOENT' });

  const allowed = await execute(true, 'approved.csv');
  assert.equal(allowed.status, 'completed', allowed.steps.find(step => step.error)?.error);
  assert.equal(
    await readFile(join(root, 'approved.csv'), 'utf8'),
    'kind,name\r\nbook,Atlas\r\nbook,Maps\r\n',
  );
  console.log(JSON.stringify({ denied: denied.status, allowed: allowed.status }));
} finally {
  server.closeAllConnections();
  await new Promise(resolve => server.close(resolve));
  await rm(root, { recursive: true, force: true });
}
