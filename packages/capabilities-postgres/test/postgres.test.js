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
  const connection = { host: '127.0.0.1', port, database: 'postgres', user: process.env.USER, password: '' };
  const setup = new Pool({ host: connection.host, port: connection.port, database: connection.database, user: connection.user });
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
test('explicit credentials, ambient PGPASSWORD rejection and joint select budgets', async t => {
  assert.throws(() => createPostgresProvider({ host: '127.0.0.1', port: 5432, database: 'postgres',
    user: 'u', allowedTables: ['orders'] }), /password/);
  const previous = process.env.PGPASSWORD;
  process.env.PGPASSWORD = 'ambient-secret';
  t.after(() => { if (previous === undefined) delete process.env.PGPASSWORD; else process.env.PGPASSWORD = previous; });
  assert.throws(() => createPostgresProvider({ host: '127.0.0.1', port: 5432, database: 'postgres',
    user: 'u', allowedTables: ['orders'] }), /password/);
  const { runtime, connection } = await fixture(t);
  const setup = new Pool({ host: connection.host, port: connection.port, database: connection.database, user: connection.user });
  t.after(() => setup.end());
  await setup.query('CREATE TABLE wide (c01 text,c02 text,c03 text,c04 text,c05 text,c06 text,c07 text,c08 text,c09 text,c10 text,c11 text,c12 text,c13 text)');
  await setup.query('CREATE TABLE narrow (id text)');
  const wideProvider = createPostgresProvider({ ...connection, allowedTables: ['wide', 'narrow'] });
  const wideRuntime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  wideRuntime.use(createPostgresModule(wideProvider));
  t.after(async () => { await wideRuntime.dispose(); await wideProvider.close(); });
  for (let index = 0; index < 800; index++) {
    await setup.query('INSERT INTO wide VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)',
      Array.from({ length: 13 }, (_, column) => `r${index}c${column}`));
  }
  for (let index = 0; index < 1000; index++) await setup.query('INSERT INTO narrow VALUES ($1)', [`n${index}`]);
  const wide = await execute(wideRuntime, 'postgres.rows.select', { table: 'wide', limit: 800 });
  assert.equal(wide.status, 'failed');
  assert.match(wide.steps[0].error, /Core result budget/);
  const narrow = await execute(wideRuntime, 'postgres.rows.select', { table: 'narrow', limit: 1000 });
  assert.equal(narrow.status, 'completed', narrow.steps[0].error);
  assert.equal(narrow.result.rows.length, 1000);
  const listed = await execute(runtime, 'postgres.tables.list', {});
  assert.equal(listed.status, 'completed');
});
test('SCRAM authentication uses only the explicit password', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'veil-postgres-scram-'));
  const database = path.join(dir, 'cluster');
  const pwfile = path.join(dir, 'pw');
  const port = await freePort();
  fs.writeFileSync(pwfile, 'explicit-secret\n');
  execFileSync(path.join(bin, 'initdb'), ['-D', database, '--auth=scram-sha-256', `--pwfile=${pwfile}`, '--username', process.env.USER, '--no-instructions'], { stdio: 'ignore' });
  execFileSync(path.join(bin, 'pg_ctl'), ['-D', database, '-o', `-h 127.0.0.1 -p ${port} -k ${dir}`, '-w', 'start'], { stdio: 'ignore' });
  t.after(() => {
    execFileSync(path.join(bin, 'pg_ctl'), ['-D', database, '-m', 'immediate', '-w', 'stop'], { stdio: 'ignore' });
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const previous = process.env.PGPASSWORD;
  process.env.PGPASSWORD = 'explicit-secret';
  t.after(() => { if (previous === undefined) delete process.env.PGPASSWORD; else process.env.PGPASSWORD = previous; });
  const base = { host: '127.0.0.1', port, database: 'postgres', user: process.env.USER, allowedTables: ['orders'] };
  assert.throws(() => createPostgresProvider(base), /password/);
  const wrong = createPostgresProvider({ ...base, password: 'wrong-secret' });
  await assert.rejects(() => wrong.listTables());
  await wrong.close();
  const setup = new Pool({ host: base.host, port, database: 'postgres', user: base.user, password: 'explicit-secret' });
  await setup.query('CREATE TABLE orders (id TEXT PRIMARY KEY)');
  await setup.end();
  process.env.PGPASSWORD = 'wrong-secret';
  const provider = createPostgresProvider({ ...base, password: 'explicit-secret' });
  assert.deepEqual(await provider.listTables(), ['orders']);
  await provider.close();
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
