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
test('all PostgreSQL operations reject provider failure and in-flight deadline', async () => {
  const cases = [
    ['postgres.tables.list', 'listTables', {}],
    ['postgres.rows.select', 'select', { table: 'orders', limit: 1 }],
    ['postgres.rows.insert', 'insert', { table: 'orders', values: { id: 'a' } }],
  ];
  const makeRuntime = provider => {
    const runtime = new OperatorRuntime({ state: 'isolated', authorizer: {
      async authorize() { return { decision: 'allow' }; },
    } });
    runtime.use(createPostgresModule(provider));
    return runtime;
  };
  for (const [capability, method, input] of cases) {
    const provider = { async listTables() { return []; }, async select() { return []; }, async insert() { return { changes: 1 }; } };
    provider[method] = async () => { throw new Error('fixture database unavailable'); };
    const rejecting = makeRuntime(provider);
    const failed = await execute(rejecting, capability, input);
    assert.equal(failed.status, 'failed', capability);
    assert.match(failed.steps[0].error, /fixture database unavailable/);
    assert.equal(failed.steps[0].result, undefined);
    await rejecting.dispose();

    for (const termination of ['cancel', 'deadline']) {
      let entered;
      let release;
      const started = new Promise(resolve => { entered = resolve; });
      const pending = new Promise(resolve => { release = resolve; });
      provider[method] = async () => { entered(); await pending; throw new Error('late database failure'); };
      const delayed = makeRuntime(provider);
      const controller = new AbortController();
      const jobPromise = delayed.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] },
        termination === 'cancel' ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', capability);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.steps[0].result, undefined);
      release();
      await new Promise(resolve => setImmediate(resolve));
      await delayed.dispose();
    }
  }
});
