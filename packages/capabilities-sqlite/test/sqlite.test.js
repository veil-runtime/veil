'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const Database = require('better-sqlite3');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createSqliteProvider, createSqliteModule } = require('../index.js');
function execute(runtime, capability, input) {
  return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}
function fixture(t, decision = 'allow') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-cap-sqlite-'));
  const file = path.join(dir, 'data.db');
  const setup = new Database(file);
  setup.exec('CREATE TABLE orders (id TEXT PRIMARY KEY, state TEXT); CREATE TABLE secret (value TEXT)');
  setup.close();
  const provider = createSqliteProvider({ path: file, allowedTables: ['orders'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(createSqliteModule(provider));
  t.after(async () => { await runtime.dispose(); provider.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  return { runtime, file };
}
test('local SQLite table operations and conservative risks', async t => {
  const { runtime } = fixture(t);
  assert.deepEqual((await execute(runtime, 'sqlite.tables.list', {})).result, { tables: ['orders'] });
  assert.deepEqual((await execute(runtime, 'sqlite.columns.list', { table: 'orders' })).result,
    { columns: [{ name: 'id', type: 'TEXT', nullable: true }, { name: 'state', type: 'TEXT', nullable: true }] });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.insert', { table: 'orders', values: { id: 'a', state: 'new' } })).result, { changes: 1 });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.select', { table: 'orders', limit: 10 })).result,
    { rows: [{ id: 'a', state: 'new' }] });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.updateByKey', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } })).result, { changes: 1 });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.deleteByKey', { table: 'orders', key: 'id', value: 'a' })).result, { changes: 1 });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.batchInsert', { table: 'orders', rows: [
    { id: 'b', state: 'new' }, { id: 'c', state: 'new' },
  ] })).result, { changes: 2 });
  assert.equal(runtime.describeCapability('sqlite.rows.deleteByKey').risk, 'destructive');
});
test('denial and invalid input invoke no database mutation', async t => {
  const { runtime, file } = fixture(t, 'deny');
  const job = await execute(runtime, 'sqlite.rows.insert', { table: 'orders', values: { id: 'a' } });
  assert.equal(job.status, 'failed');
  await assert.rejects(() => execute(runtime, 'sqlite.rows.insert', { table: 'orders' }));
  const check = new Database(file);
  assert.equal(check.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  check.close();
});
test('unapproved tables and SQL-like identifiers fail safely', async t => {
  const { runtime } = fixture(t);
  for (const input of [{ table: 'secret', limit: 1 }, { table: 'orders; DROP TABLE secret', limit: 1 }]) {
    const job = await execute(runtime, 'sqlite.rows.select', input);
    assert.equal(job.status, 'failed');
  }
  const job = await execute(runtime, 'sqlite.rows.insert', { table: 'orders', values: { 'id) VALUES (1); --': 'x' } });
  assert.equal(job.status, 'failed');
});
test('transaction rolls back all rows on a constraint failure', async t => {
  const { runtime, file } = fixture(t);
  const job = await execute(runtime, 'sqlite.rows.batchInsert', { table: 'orders', rows: [
    { id: 'same', state: 'first' }, { id: 'same', state: 'second' },
  ] });
  assert.equal(job.status, 'failed');
  const check = new Database(file);
  assert.equal(check.prepare('SELECT COUNT(*) AS n FROM orders').get().n, 0);
  check.close();
});
test('boolean binds succeed and wide selects fail closed on the Core result budget', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-cap-sqlite-budget-'));
  const file = path.join(dir, 'data.db');
  const setup = new Database(file);
  setup.exec('CREATE TABLE flags (id TEXT PRIMARY KEY, active INTEGER); CREATE TABLE wide (c01,c02,c03,c04,c05,c06,c07,c08,c09,c10,c11,c12,c13); CREATE TABLE narrow (id TEXT)');
  const insertWide = setup.prepare('INSERT INTO wide VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
  const insertNarrow = setup.prepare('INSERT INTO narrow VALUES (?)');
  const fill = setup.transaction(() => {
    for (let index = 0; index < 800; index++) insertWide.run(...Array.from({ length: 13 }, (_, column) => `r${index}c${column}`));
    for (let index = 0; index < 1000; index++) insertNarrow.run(`n${index}`);
  });
  fill();
  setup.close();
  const provider = createSqliteProvider({ path: file, allowedTables: ['flags', 'wide', 'narrow'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createSqliteModule(provider));
  t.after(async () => { await runtime.dispose(); provider.close(); fs.rmSync(dir, { recursive: true, force: true }); });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.insert', { table: 'flags', values: { id: 'a', active: true } })).result, { changes: 1 });
  assert.deepEqual((await execute(runtime, 'sqlite.rows.select', { table: 'flags', limit: 1 })).result, { rows: [{ id: 'a', active: 1 }] });
  const wide = await execute(runtime, 'sqlite.rows.select', { table: 'wide', limit: 800 });
  assert.equal(wide.status, 'failed');
  assert.match(wide.steps[0].error, /Core result budget/);
  assert.equal(wide.steps[0].result, undefined);
  const narrow = await execute(runtime, 'sqlite.rows.select', { table: 'narrow', limit: 1000 });
  assert.equal(narrow.status, 'completed', narrow.steps[0].error);
  assert.equal(narrow.result.rows.length, 1000);
});
test('every SQLite operation rejects a provider failure without publishing output', async () => {
  const cases = [
    ['sqlite.tables.list', 'listTables', {}],
    ['sqlite.columns.list', 'listColumns', { table: 'orders' }],
    ['sqlite.rows.select', 'select', { table: 'orders', limit: 1 }],
    ['sqlite.rows.insert', 'insert', { table: 'orders', values: { id: 'a' } }],
    ['sqlite.rows.batchInsert', 'batchInsert', { table: 'orders', rows: [{ id: 'a' }] }],
    ['sqlite.rows.updateByKey', 'update', { table: 'orders', key: 'id', value: 'a', values: { state: 'done' } }],
    ['sqlite.rows.deleteByKey', 'delete', { table: 'orders', key: 'id', value: 'a' }],
  ];
  for (const [capability, method, input] of cases) {
    const provider = Object.fromEntries(['listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'update', 'delete']
      .map(name => [name, () => { if (name === method) throw new Error('fixture database unavailable'); }]));
    const runtime = new OperatorRuntime({ state: 'isolated', authorizer: {
      async authorize() { return { decision: 'allow' }; },
    } });
    runtime.use(createSqliteModule(provider));
    const job = await execute(runtime, capability, input);
    assert.equal(job.status, 'failed', capability);
    assert.match(job.steps[0].error, /fixture database unavailable/);
    assert.equal(job.steps[0].result, undefined);
    await runtime.dispose();
  }
});
