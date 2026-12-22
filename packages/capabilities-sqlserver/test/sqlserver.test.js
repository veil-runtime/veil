'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const sql = require('mssql');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createSqlServerProvider, createSqlServerModule } = require('../index.js');
const port = Number(process.env.VEIL_SQLSERVER_PORT || 0);
const connection = { server: '127.0.0.1', port: port || 1433, database: 'veil_test', user: 'sa',
  password: 'Veil-test-Only-2026!', encrypt: true, trustServerCertificate: true };
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
const fake = () => ({ validate: async () => ({ connected: true }), listTables: async () => [], listColumns: async () => [],
  select: async () => [], insert: async () => ({ changes: 1 }), batchInsert: async () => ({ changes: 1 }),
  update: async () => ({ changes: 1 }), delete: async () => ({ changes: 1 }) });
const cases = [
  ['sqlserver.connection.validate', 'validate', {}],
  ['sqlserver.tables.list', 'listTables', {}],
  ['sqlserver.columns.list', 'listColumns', { table: 'orders' }],
  ['sqlserver.rows.select', 'select', { table: 'orders', limit: 1 }],
  ['sqlserver.rows.insert', 'insert', { table: 'orders', values: { id: 'a' } }],
  ['sqlserver.rows.batchInsert', 'batchInsert', { table: 'orders', rows: [{ id: 'a' }] }],
  ['sqlserver.rows.updateByKey', 'update', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } }],
  ['sqlserver.rows.deleteByKey', 'delete', { table: 'orders', key: 'id', value: 'a' }],
];
test('module, catalogue and risk labels match eight public operations', () => {
  const moduleDefinition = createSqlServerModule(fake());
  assert.deepEqual(moduleDefinition.manifest.capabilities, cases.map(item => item[0]));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), cases.map(item => item[0]));
  assert.deepEqual(moduleDefinition.capabilities.map(item => item.risk), ['read', 'read', 'read', 'read', 'write', 'write', 'write', 'destructive']);
  assert.throws(() => createSqlServerModule({}), /provider/);
  assert.throws(() => createSqlServerProvider({ ...connection, allowedTables: ['orders; DROP TABLE secret'] }), /identifier/);
  assert.throws(() => createSqlServerProvider({ ...connection, server: 'remote.example', allowedTables: ['orders'] }), /loopback/);
  assert.throws(() => createSqlServerProvider({ ...connection, server: 'remote.example', encrypt: false,
    trustServerCertificate: false, allowedTables: ['orders'] }), /Unencrypted/);
  assert.match(moduleDefinition.capabilities.find(item => item.name === 'sqlserver.rows.select').description, /Core value-node/);
  assert.equal(moduleDefinition.capabilities.find(item => item.name === 'sqlserver.rows.select').inputJsonSchema.properties.limit.maximum, 1000);
  assert.equal(require('../catalogue.json').capabilities.find(item => item.name === 'sqlserver.rows.select').inputJsonSchema.properties.limit.maximum, 1000);
});
test('denial and invalid input prevent provider entry; failures publish no result', async () => {
  for (const [capability, method, input] of cases) {
    let calls = 0;
    const provider = fake(); provider[method] = async () => { calls++; throw new Error('database fixture failure'); };
    const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
    denied.use(createSqlServerModule(provider));
    assert.equal((await run(denied, capability, input)).status, 'failed');
    assert.equal(calls, 0);
    await denied.dispose();
    const allowed = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    allowed.use(createSqlServerModule(provider));
    const failed = await run(allowed, capability, input);
    assert.equal(failed.status, 'failed');
    assert.equal(calls, 1);
    assert.match(failed.steps[0].error, /database fixture failure/);
    assert.equal(failed.steps[0].result, undefined);
    await allowed.dispose();
  }
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { throw new Error('should not authorize'); } } });
  runtime.use(createSqlServerModule(fake()));
  await assert.rejects(() => run(runtime, 'sqlserver.rows.insert', 42));
  await runtime.dispose();
});
test('all operations retain active work through in-flight cancellation and late settlement', async () => {
  for (const [capability, method, input] of cases) {
    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const provider = fake(); provider[method] = async () => { entered(); await pending; throw new Error('late database failure'); };
      const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
      runtime.use(createSqlServerModule(provider));
      const controller = new AbortController();
      const jobPromise = runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] },
        termination === 'cancel' ? { signal: controller.signal } : { timeoutMs: 100 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed');
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await runtime.dispose();
    }
  }
});
async function live(t) {
  const master = new sql.ConnectionPool({ ...connection, database: 'master', options: { encrypt: true, trustServerCertificate: true } });
  await master.connect();
  await master.request().query("IF DB_ID('veil_test') IS NULL CREATE DATABASE veil_test");
  await master.close();
  const admin = new sql.ConnectionPool({ ...connection, options: { encrypt: true, trustServerCertificate: true } });
  await admin.connect();
  await admin.request().query('IF OBJECT_ID(\'dbo.orders\', \'U\') IS NOT NULL DROP TABLE dbo.orders');
  await admin.request().query('IF OBJECT_ID(\'dbo.secret\', \'U\') IS NOT NULL DROP TABLE dbo.secret');
  await admin.request().query('CREATE TABLE dbo.orders (id NVARCHAR(64) PRIMARY KEY, state NVARCHAR(64))');
  await admin.request().query('CREATE TABLE dbo.secret (id NVARCHAR(64))');
  t.after(async () => { await admin.request().query('DROP TABLE dbo.orders'); await admin.request().query('DROP TABLE dbo.secret'); await admin.close(); });
  const provider = createSqlServerProvider({ ...connection, allowedTables: ['orders'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createSqlServerModule(provider));
  t.after(async () => { await runtime.dispose(); await provider.close(); });
  return { runtime, admin };
}
(port ? test : test.skip)('disposable SQL Server performs bound reads, mutations and batch rollback', async t => {
  const { runtime, admin } = await live(t);
  assert.deepEqual((await run(runtime, 'sqlserver.connection.validate', {})).result, { connected: true });
  assert.deepEqual((await run(runtime, 'sqlserver.tables.list', {})).result, { tables: ['orders'] });
  assert.deepEqual((await run(runtime, 'sqlserver.columns.list', { table: 'orders' })).result.columns.map(x => x.name), ['id', 'state']);
  assert.deepEqual((await run(runtime, 'sqlserver.rows.insert', { table: 'orders', values: { id: 'a', state: 'new' } })).result, { changes: 1 });
  assert.deepEqual((await run(runtime, 'sqlserver.rows.batchInsert', { table: 'orders', rows: [{ id: 'b', state: 'new' }, { id: 'c', state: 'new' }] })).result, { changes: 2 });
  assert.equal((await run(runtime, 'sqlserver.rows.batchInsert', { table: 'orders', rows: [{ id: 'd' }, { id: 'a' }] })).status, 'failed');
  assert.equal((await admin.request().query('SELECT COUNT(*) AS count FROM dbo.orders')).recordset[0].count, 3);
  assert.deepEqual((await run(runtime, 'sqlserver.rows.select', { table: 'orders', key: 'id', value: 'a', limit: 10 })).result, { rows: [{ id: 'a', state: 'new' }] });
  assert.deepEqual((await run(runtime, 'sqlserver.rows.updateByKey', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } })).result, { changes: 1 });
  assert.deepEqual((await run(runtime, 'sqlserver.rows.deleteByKey', { table: 'orders', key: 'id', value: 'b' })).result, { changes: 1 });
  for (const table of ['secret', 'orders; DROP TABLE secret']) assert.equal((await run(runtime, 'sqlserver.rows.select', { table, limit: 1 })).status, 'failed');
  assert.equal((await run(runtime, 'sqlserver.rows.insert', { table: 'orders', values: { 'id); --': 'x' } })).status, 'failed');
  const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  denied.use(createSqlServerModule(fake()));
  const before = (await admin.request().query('SELECT COUNT(*) AS count FROM dbo.orders')).recordset[0].count;
  assert.equal((await run(denied, 'sqlserver.rows.deleteByKey', { table: 'orders', key: 'id', value: 'a' })).status, 'failed');
  assert.equal((await admin.request().query('SELECT COUNT(*) AS count FROM dbo.orders')).recordset[0].count, before);
  await denied.dispose();
});
(port ? test : test.skip)('disposable SQL Server rejects bad credentials and closes the pool', async () => {
  const provider = createSqlServerProvider({ ...connection, password: 'wrong', allowedTables: ['orders'], timeoutMs: 1000 });
  await assert.rejects(() => provider.validate());
  await provider.close();
});
