'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const mysql = require('../../packages/capabilities-mysql/node_modules/mysql2/promise');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDataModule } = require('../../packages/capabilities-data');
const { createMysqlProvider, createMysqlModule } = require('../../packages/capabilities-mysql');
const port = Number(process.env.VEIL_MYSQL_PORT || 0);
const connection = { host: '127.0.0.1', port, database: 'veil_test', user: 'root',
  password: 'veil-test-only-20261220', allowPublicKeyRetrieval: true };
(port ? test : test.skip)('governed MySQL to data transformation denies mutation before database entry', async t => {
  const admin = await mysql.createConnection(connection);
  await admin.query('DROP TABLE IF EXISTS workflow_items');
  await admin.query('CREATE TABLE workflow_items (id VARCHAR(64) PRIMARY KEY, kind VARCHAR(64))');
  await admin.query("INSERT INTO workflow_items (id, kind) VALUES ('a', 'book'), ('b', 'pen')");
  t.after(async () => { await admin.query('DROP TABLE workflow_items'); await admin.end(); });
  for (const allowed of [false, true]) {
    const provider = createMysqlProvider({ ...connection, allowedTables: ['workflow_items'] });
    const runtime = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
      async authorize({ capability }) { return { decision: capability.name === 'mysql.rows.insert' && !allowed ? 'deny' : 'allow' }; },
    } });
    try {
      runtime.use(createMysqlModule(provider));
      runtime.use(createDataModule());
      const job = await runtime.executePlan({ version: '2.0', steps: [
        { id: 'read', capability: 'mysql.rows.select', input: { table: 'workflow_items', limit: 10 } },
        { id: 'filter', capability: 'data.records.filterEquals', input: {
          records: { $ref: 'steps.read.result.rows' }, field: 'kind', value: 'book',
        } },
        { id: 'insert', capability: 'mysql.rows.insert', input: { table: 'workflow_items', values: { id: 'c', kind: 'book' } } },
      ] });
      assert.equal(job.status, allowed ? 'completed' : 'failed');
      assert.deepEqual(job.steps[1].result, { records: [{ id: 'a', kind: 'book' }] });
      assert.equal(job.events.some(event => event.type === 'capability.started' && event.data?.capability === 'mysql.rows.insert'), allowed);
      assert.equal((await admin.query('SELECT COUNT(*) AS count FROM workflow_items'))[0][0].count, allowed ? 3 : 2);
    } finally { await runtime.dispose(); await provider.close(); }
  }
});
