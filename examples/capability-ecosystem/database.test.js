'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { test } = require('node:test');
const Database = require('better-sqlite3');
const { OperatorRuntime } = require('../../dist/index.js');
const { createHttpModule } = require('../../packages/capabilities-http');
const { createDataModule } = require('../../packages/capabilities-data');
const { createSqliteProvider, createSqliteModule } = require('../../packages/capabilities-sqlite');

test('governed HTTP to data to SQLite ingestion denies mutation before provider entry', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-capability-db-'));
  const databasePath = path.join(directory, 'items.db');
  const db = new Database(databasePath);
  db.exec('CREATE TABLE inventory (kind TEXT NOT NULL, name TEXT NOT NULL)');
  db.close();
  const server = http.createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/csv' });
    response.end('kind,name\r\nbook,Atlas\r\npen,Blue\r\n');
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    for (const allowed of [false, true]) {
      const provider = createSqliteProvider({ path: databasePath, allowedTables: ['inventory'] });
      const host = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
        async authorize({ capability }) {
          return { decision: capability.name === 'sqlite.rows.batchInsert' && !allowed ? 'deny' : 'allow' };
        },
      } });
      try {
        host.use(createHttpModule({ allowedOrigins: [origin] }));
        host.use(createDataModule());
        host.use(createSqliteModule(provider));
        const job = await host.executePlan({ version: '2.0', steps: [
          { id: 'fetch', capability: 'http.get', input: { url: `${origin}/items.csv` } },
          { id: 'parse', capability: 'data.csv.parse', input: { csv: { $ref: 'steps.fetch.result.body' } } },
          { id: 'insert', capability: 'sqlite.rows.batchInsert', input: {
            table: 'inventory', rows: { $ref: 'steps.parse.result.records' },
          } },
          { id: 'read', capability: 'sqlite.rows.select', input: { table: 'inventory', limit: 10 } },
        ] });
        assert.equal(job.status, allowed ? 'completed' : 'failed');
        assert.equal(job.events.some(event => event.type === 'capability.started' &&
          event.data?.capability === 'sqlite.rows.batchInsert'), allowed);
        const verifier = new Database(databasePath, { readonly: true });
        try {
          assert.equal(verifier.prepare('SELECT count(*) AS count FROM inventory').get().count, allowed ? 2 : 0);
        } finally {
          verifier.close();
        }
      } finally {
        await host.dispose();
        provider.close();
      }
    }
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
