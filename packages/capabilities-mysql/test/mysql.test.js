'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const mysql = require('mysql2/promise');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createMysqlProvider, createMysqlModule } = require('../index.js');
const port = Number(process.env.VEIL_MYSQL_PORT || 0);
const connection = { host: '127.0.0.1', port: port || 3306, database: 'veil_test', user: 'root', password: 'veil-test-only-20261220', allowPublicKeyRetrieval: true };
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
const fake = () => ({ validate: async () => ({ connected: true }), listTables: async () => [], listColumns: async () => [], select: async () => [],
  insert: async () => ({ changes: 1 }), batchInsert: async () => ({ changes: 1 }),
  update: async () => ({ changes: 1 }), delete: async () => ({ changes: 1 }) });
const cases = [
  ['mysql.connection.validate', 'validate', {}],
  ['mysql.tables.list', 'listTables', {}],
  ['mysql.columns.list', 'listColumns', { table: 'orders' }],
  ['mysql.rows.select', 'select', { table: 'orders', limit: 1 }],
  ['mysql.rows.insert', 'insert', { table: 'orders', values: { id: 'a' } }],
  ['mysql.rows.batchInsert', 'batchInsert', { table: 'orders', rows: [{ id: 'a' }] }],
  ['mysql.rows.updateByKey', 'update', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } }],
  ['mysql.rows.deleteByKey', 'delete', { table: 'orders', key: 'id', value: 'a' }],
];
test('public module and catalogue expose eight conservative contracts', () => {
  const moduleDefinition = createMysqlModule(fake());
  assert.deepEqual(moduleDefinition.manifest.capabilities, cases.map(item => item[0]));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), cases.map(item => item[0]));
  assert.deepEqual(moduleDefinition.capabilities.map(item => item.risk), ['read', 'read', 'read', 'read', 'write', 'write', 'write', 'destructive']);
  assert.throws(() => createMysqlModule({}), /provider/);
  assert.throws(() => createMysqlProvider({ ...connection, allowedTables: ['orders; DROP TABLE secret'] }), /identifier/);
  assert.throws(() => createMysqlProvider({ ...connection, host: 'remote.example', allowedTables: ['orders'] }), /loopback/);
});
test('all operations deny before provider entry and reject provider failures', async () => {
  for (const [capability, method, input] of cases) {
    let calls = 0;
    const provider = fake(); provider[method] = async () => { calls++; throw new Error('database fixture failure'); };
    const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
    denied.use(createMysqlModule(provider));
    assert.equal((await run(denied, capability, input)).status, 'failed');
    assert.equal(calls, 0);
    await denied.dispose();
    const allowed = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    allowed.use(createMysqlModule(provider));
    const failed = await run(allowed, capability, input);
    assert.equal(failed.status, 'failed');
    assert.equal(calls, 1);
    assert.match(failed.steps[0].error, /database fixture failure/);
    assert.equal(failed.steps[0].result, undefined);
    await allowed.dispose();
  }
});
test('invalid root input never reaches policy', async () => {
  let calls = 0;
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { calls++; return { decision: 'allow' }; } } });
  runtime.use(createMysqlModule(fake()));
  await assert.rejects(() => run(runtime, 'mysql.rows.insert', 42));
  assert.equal(calls, 0);
  await runtime.dispose();
});
test('all operations retain active work through in-flight cancellation and late settlement', async () => {
  for (const [capability, method, input] of cases) {
    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      const provider = fake();
      provider[method] = async () => { entered(); await pending; throw new Error('late database failure'); };
      const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
      runtime.use(createMysqlModule(provider));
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
  const setup = await mysql.createConnection(connection);
  await setup.query('DROP TABLE IF EXISTS orders');
  await setup.query('DROP TABLE IF EXISTS secret');
  await setup.query('CREATE TABLE orders (id VARCHAR(64) PRIMARY KEY, state VARCHAR(64))');
  await setup.query('CREATE TABLE secret (id VARCHAR(64))');
  t.after(async () => { await setup.query('DROP TABLE IF EXISTS orders'); await setup.query('DROP TABLE IF EXISTS secret'); await setup.end(); });
  const provider = createMysqlProvider({ ...connection, allowedTables: ['orders'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createMysqlModule(provider));
  t.after(async () => { await runtime.dispose(); await provider.close(); });
  return { runtime, setup };
}
(port ? test : test.skip)('disposable MySQL performs metadata, bound reads, mutations and transaction rollback', async t => {
  const { runtime, setup } = await live(t);
  assert.deepEqual((await run(runtime, 'mysql.connection.validate', {})).result, { connected: true });
  assert.deepEqual((await run(runtime, 'mysql.tables.list', {})).result, { tables: ['orders'] });
  assert.deepEqual((await run(runtime, 'mysql.columns.list', { table: 'orders' })).result.columns.map(x => x.name), ['id', 'state']);
  assert.deepEqual((await run(runtime, 'mysql.rows.insert', { table: 'orders', values: { id: 'a', state: 'new' } })).result, { changes: 1 });
  assert.deepEqual((await run(runtime, 'mysql.rows.batchInsert', { table: 'orders', rows: [{ id: 'b', state: 'new' }, { id: 'c', state: 'new' }] })).result, { changes: 2 });
  const rollback = await run(runtime, 'mysql.rows.batchInsert', { table: 'orders', rows: [{ id: 'd' }, { id: 'a' }] });
  assert.equal(rollback.status, 'failed');
  const [count] = await setup.query('SELECT COUNT(*) AS count FROM orders');
  assert.equal(count[0].count, 3);
  assert.deepEqual((await run(runtime, 'mysql.rows.select', { table: 'orders', key: 'id', value: 'a', limit: 10 })).result, { rows: [{ id: 'a', state: 'new' }] });
  assert.deepEqual((await run(runtime, 'mysql.rows.updateByKey', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } })).result, { changes: 1 });
  assert.deepEqual((await run(runtime, 'mysql.rows.deleteByKey', { table: 'orders', key: 'id', value: 'b' })).result, { changes: 1 });
  for (const table of ['secret', 'orders; DROP TABLE secret']) {
    assert.equal((await run(runtime, 'mysql.rows.select', { table, limit: 1 })).status, 'failed');
  }
  assert.equal((await run(runtime, 'mysql.rows.insert', { table: 'orders', values: { 'id); --': 'x' } })).status, 'failed');
  const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  const deniedProvider = createMysqlProvider({ ...connection, allowedTables: ['orders'] });
  denied.use(createMysqlModule(deniedProvider));
  const before = (await setup.query('SELECT COUNT(*) AS count FROM orders'))[0][0].count;
  assert.equal((await run(denied, 'mysql.rows.deleteByKey', { table: 'orders', key: 'id', value: 'a' })).status, 'failed');
  assert.equal((await setup.query('SELECT COUNT(*) AS count FROM orders'))[0][0].count, before);
  await denied.dispose();
  await deniedProvider.close();
  await setup.query("CREATE USER IF NOT EXISTS 'veil_reader'@'%' IDENTIFIED BY 'veil-reader-test'");
  await setup.query('GRANT SELECT ON veil_test.orders TO \'veil_reader\'@\'%\'');
  t.after(async () => { const admin = await mysql.createConnection(connection);
    try { await admin.query("DROP USER IF EXISTS 'veil_reader'@'%'"); } finally { await admin.end(); } });
  const reader = createMysqlProvider({ ...connection, user: 'veil_reader', password: 'veil-reader-test', allowedTables: ['orders'] });
  const readRuntime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  readRuntime.use(createMysqlModule(reader));
  assert.equal((await run(readRuntime, 'mysql.rows.select', { table: 'orders', limit: 1 })).status, 'completed');
  assert.equal((await run(readRuntime, 'mysql.rows.insert', { table: 'orders', values: { id: 'blocked' } })).status, 'failed');
  await readRuntime.dispose();
  await reader.close();
});
(port ? test : test.skip)('disposable MySQL enforces the joint Core select budget', async t => {
  const setup = await mysql.createConnection(connection);
  t.after(async () => {
    try { await setup.query('DROP TABLE IF EXISTS wide'); await setup.query('DROP TABLE IF EXISTS narrow'); }
    finally { await setup.end(); }
  });
  await setup.query('DROP TABLE IF EXISTS wide');
  await setup.query('DROP TABLE IF EXISTS narrow');
  await setup.query('CREATE TABLE wide (c01 VARCHAR(32),c02 VARCHAR(32),c03 VARCHAR(32),c04 VARCHAR(32),c05 VARCHAR(32),c06 VARCHAR(32),c07 VARCHAR(32),c08 VARCHAR(32),c09 VARCHAR(32),c10 VARCHAR(32),c11 VARCHAR(32),c12 VARCHAR(32),c13 VARCHAR(32))');
  await setup.query('CREATE TABLE narrow (id VARCHAR(32))');
  for (let index = 0; index < 800; index++) {
    await setup.query('INSERT INTO wide VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', Array.from({ length: 13 }, (_, column) => `r${index}c${column}`));
  }
  for (let index = 0; index < 1000; index++) await setup.query('INSERT INTO narrow VALUES (?)', [`n${index}`]);
  const budgetProvider = createMysqlProvider({ ...connection, allowedTables: ['wide', 'narrow'] });
  const budgetRuntime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  budgetRuntime.use(createMysqlModule(budgetProvider));
  t.after(async () => { await budgetRuntime.dispose(); await budgetProvider.close(); });
  const wide = await run(budgetRuntime, 'mysql.rows.select', { table: 'wide', limit: 800 });
  assert.equal(wide.status, 'failed');
  assert.match(wide.steps[0].error, /Core result budget/);
  const narrow = await run(budgetRuntime, 'mysql.rows.select', { table: 'narrow', limit: 1000 });
  assert.equal(narrow.status, 'completed', narrow.steps[0].error);
  assert.equal(narrow.result.rows.length, 1000);
  assert.equal(budgetRuntime.describeCapability('mysql.rows.select').description.includes('Core value-node'), true);
});
(port ? test : test.skip)('disposable MySQL rejects bad credentials and releases the pool', async () => {
  const provider = createMysqlProvider({ ...connection, password: 'wrong', allowedTables: ['orders'], timeoutMs: 1000 });
  await assert.rejects(() => provider.listTables());
  await provider.close();
});
