'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { execFileSync } = require('node:child_process');
const { test } = require('node:test');
const { Pool } = require('pg');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createPostgresProvider, createPostgresModule } = require('../index.js');
const bin = '/usr/lib/postgresql/18/bin';
async function freePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function fixture(t, decision = 'allow') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-postgres-'));
  const database = path.join(dir, 'cluster');
  const port = await freePort();
  execFileSync(path.join(bin, 'initdb'), ['-D', database, '--auth=trust', '--no-instructions'], { stdio: 'ignore' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D', database, '-o', `-h 127.0.0.1 -p ${port} -k ${dir}`, '-w', 'start'], { stdio: 'ignore' });
  t.after(() => {
    execFileSync(path.join(bin, 'pg_ctl'), ['-D', database, '-m', 'immediate', '-w', 'stop'], { stdio: 'ignore' });
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const connection = { host: '127.0.0.1', port, database: 'postgres', user: process.env.USER };
  const setup = new Pool(connection);
  await setup.query('CREATE TABLE orders (id TEXT PRIMARY KEY, state TEXT)');
  await setup.query('CREATE TABLE secret (value TEXT)');
  await setup.end();
  const provider = createPostgresProvider({ ...connection, allowedTables: ['orders'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision }; } } });
  runtime.use(createPostgresModule(provider));
  t.after(async () => { await runtime.dispose(); await provider.close(); });
  return { runtime, connection };
}
function execute(runtime, capability, input) {
  return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}
test('real local PostgreSQL table listing, select and parameterized insert', async t => {
  const { runtime } = await fixture(t);
  assert.deepEqual((await execute(runtime, 'postgres.tables.list', {})).result, { tables: ['orders'] });
  assert.deepEqual((await execute(runtime, 'postgres.rows.insert', { table: 'orders', values: { id: 'a', state: 'new' } })).result, { changes: 1 });
  assert.deepEqual((await execute(runtime, 'postgres.rows.select', { table: 'orders', key: 'id', value: 'a', limit: 10 })).result,
    { rows: [{ id: 'a', state: 'new' }] });
  assert.equal(runtime.describeCapability('postgres.rows.insert').risk, 'write');
});
test('denial and invalid input never mutate the database', async t => {
  const { runtime, connection } = await fixture(t, 'deny');
  assert.equal((await execute(runtime, 'postgres.rows.insert', { table: 'orders', values: { id: 'x' } })).status, 'failed');
  await assert.rejects(() => execute(runtime, 'postgres.rows.insert', { table: 'orders' }));
  const check = new Pool(connection);
  assert.equal((await check.query('SELECT COUNT(*)::int AS count FROM orders')).rows[0].count, 0);
  await check.end();
});
test('table allowlist and SQL-like identifiers block unauthorized access', async t => {
  const { runtime } = await fixture(t);
  for (const table of ['secret', 'orders; DROP TABLE secret']) {
    assert.equal((await execute(runtime, 'postgres.rows.select', { table, limit: 1 })).status, 'failed');
  }
  assert.equal((await execute(runtime, 'postgres.rows.insert', { table: 'orders', values: { 'id); --': 'x' } })).status, 'failed');
});
