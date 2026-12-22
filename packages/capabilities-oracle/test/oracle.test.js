'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const oracledb = require('oracledb');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createOracleProvider, createOracleModule } = require('../index.js');
const configuredPort = process.env.VEIL_ORACLE_PORT;
const port = Number(configuredPort || 0);
if (configuredPort && (!Number.isInteger(port) || port < 1 || port > 65535)) throw new Error('Invalid disposable Oracle port');
if (port && process.env.VEIL_ORACLE_DISPOSABLE !== '1') {
  throw new Error('Set VEIL_ORACLE_DISPOSABLE=1 for the disposable Oracle fixture');
}
const connection = { connectString: `127.0.0.1:${port || 1521}/FREEPDB1`, user: 'system', password: 'Veil-test-Only-2026!',
  allowedTables: ['ORDERS'], allowedProcedures: { VEIL_BUMP: [
    { name: 'P_ID', direction: 'in', type: 'string', maxSize: 64 },
    { name: 'P_COUNT', direction: 'out', type: 'number' }] } };
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
const fake = () => ({ validate: async () => ({ connected: true }), listTables: async () => [], listColumns: async () => [],
  select: async () => [], insert: async () => ({ changes: 1 }), batchInsert: async () => ({ changes: 1 }),
  callProcedure: async () => ({ outputs: { P_COUNT: 1 } }) });
const cases = [
  ['oracle.connection.validate', 'validate', {}], ['oracle.tables.list', 'listTables', {}],
  ['oracle.columns.list', 'listColumns', { table: 'ORDERS' }],
  ['oracle.rows.select', 'select', { table: 'ORDERS', limit: 1 }],
  ['oracle.rows.insert', 'insert', { table: 'ORDERS', values: { ID: 'a' } }],
  ['oracle.rows.batchInsert', 'batchInsert', { table: 'ORDERS', rows: [{ ID: 'a' }] }],
  ['oracle.procedures.call', 'callProcedure', { procedure: 'VEIL_BUMP', args: ['a'] }],
];
test('Thin mode, public contracts and conservative procedure risk', () => {
  assert.equal(oracledb.thin, true);
  const moduleDefinition = createOracleModule(fake());
  assert.deepEqual(moduleDefinition.manifest.capabilities, cases.map(item => item[0]));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), cases.map(item => item[0]));
  assert.deepEqual(moduleDefinition.capabilities.map(item => item.risk), ['read', 'read', 'read', 'read', 'write', 'write', 'destructive']);
  assert.throws(() => createOracleModule({}), /provider/);
  assert.throws(() => createOracleProvider({ ...connection, allowedTables: ['ORDERS;DROP'] }), /identifier/);
  assert.throws(() => createOracleProvider({ ...connection, allowedProcedures: { 'BAD;DROP': [] } }), /identifier/);
});
test('Oracle number binds reject empty, whitespace and non-decimal strings before connect', async () => {
  const provider = createOracleProvider({ ...connection, allowedProcedures: {
    VEIL_NUM: [{ name: 'P_IN', direction: 'in', type: 'number' }],
  } });
  await assert.rejects(() => provider.callProcedure({ procedure: 'VEIL_NUM', args: [''] }), /decimal/);
  await assert.rejects(() => provider.callProcedure({ procedure: 'VEIL_NUM', args: [' 1'] }), /decimal/);
  await assert.rejects(() => provider.callProcedure({ procedure: 'VEIL_NUM', args: ['1e2'] }), /decimal/);
  await provider.close();
});
test('denied work has zero provider entry; provider failures have no result', async () => {
  for (const [capability, method, input] of cases) {
    let calls = 0;
    const provider = fake(); provider[method] = async () => { calls++; throw new Error('Oracle fixture failure'); };
    const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
    denied.use(createOracleModule(provider));
    assert.equal((await run(denied, capability, input)).status, 'failed');
    assert.equal(calls, 0);
    await denied.dispose();
    const allowed = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    allowed.use(createOracleModule(provider));
    const failed = await run(allowed, capability, input);
    assert.equal(failed.status, 'failed');
    assert.equal(failed.steps[0].result, undefined);
    assert.equal(calls, 1);
    await allowed.dispose();
  }
});
test('all operations retain active work through cancellation and late settlement', async () => {
  for (const [capability, method, input] of cases) {
    let entered; let release;
    const started = new Promise(resolve => { entered = resolve; });
    const pending = new Promise(resolve => { release = resolve; });
    const provider = fake(); provider[method] = async () => { entered(); await pending; throw new Error('late failure'); };
    const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
    runtime.use(createOracleModule(provider));
    const controller = new AbortController();
    const jobPromise = runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] }, { signal: controller.signal });
    await started; controller.abort();
    const job = await jobPromise;
    assert.equal(job.outcome, 'inconclusive');
    assert.equal(job.steps[0].result, undefined);
    release(); await new Promise(resolve => setImmediate(resolve));
    await runtime.dispose();
  }
});
(port ? test : test.skip)('disposable Oracle Free performs named binds, positional OUT binds and rollback', async t => {
  const setup = await oracledb.getConnection(connection);
  const runSetup = statement => setup.execute(statement);
  let provider; let runtime;
  t.after(async () => {
    if (runtime) await runtime.dispose();
    if (provider) await provider.close();
    try { await runSetup('DROP PROCEDURE VEIL_BUMP'); await runSetup('DROP TABLE ORDERS PURGE'); }
    finally { await setup.close(); }
  });
  try { await runSetup('DROP PROCEDURE VEIL_BUMP'); } catch (error) { if (!String(error.message).includes('ORA-04043')) throw error; }
  try { await runSetup('DROP TABLE ORDERS PURGE'); } catch (error) { if (!String(error.message).includes('ORA-00942')) throw error; }
  await runSetup('CREATE TABLE ORDERS (ID VARCHAR2(64) PRIMARY KEY, STATE VARCHAR2(64))');
  await runSetup(`CREATE OR REPLACE PROCEDURE VEIL_BUMP(P_ID IN VARCHAR2, P_COUNT OUT NUMBER) AS
    BEGIN UPDATE ORDERS SET STATE = 'done' WHERE ID = P_ID; P_COUNT := SQL%ROWCOUNT; END;`);
  // Oracle's read-only snapshot can precede immediately preceding fixture DDL.
  await new Promise(resolve => setTimeout(resolve, 1500));
  provider = createOracleProvider(connection);
  runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createOracleModule(provider));
  assert.deepEqual((await run(runtime, 'oracle.connection.validate', {})).result, { connected: true });
  assert.deepEqual((await run(runtime, 'oracle.tables.list', {})).result, { tables: ['ORDERS'] });
  assert.deepEqual((await run(runtime, 'oracle.columns.list', { table: 'ORDERS' })).result.columns.map(item => item.name), ['ID', 'STATE']);
  assert.deepEqual((await run(runtime, 'oracle.rows.insert', { table: 'ORDERS', values: { ID: 'a', STATE: 'new' } })).result, { changes: 1 });
  const selected = await run(runtime, 'oracle.rows.select', { table: 'ORDERS', key: 'ID', value: 'a', limit: 2 });
  assert.equal(selected.status, 'completed', JSON.stringify(selected));
  assert.deepEqual(selected.result, { rows: [{ ID: 'a', STATE: 'new' }] });
  assert.equal((await run(runtime, 'oracle.rows.batchInsert', { table: 'ORDERS', rows: [{ ID: 'b' }, { ID: 'a' }] })).status, 'failed');
  assert.equal((await runSetup('SELECT COUNT(*) AS "count" FROM ORDERS')).rows[0][0], 1);
  assert.deepEqual((await run(runtime, 'oracle.procedures.call', { procedure: 'VEIL_BUMP', args: ['a'] })).result, { outputs: { P_COUNT: 1 } });
  assert.deepEqual((await run(runtime, 'oracle.rows.select', { table: 'ORDERS', key: 'ID', value: 'a', limit: 2 })).result,
    { rows: [{ ID: 'a', STATE: 'done' }] });
  const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  denied.use(createOracleModule(provider));
  assert.equal((await run(denied, 'oracle.procedures.call', { procedure: 'VEIL_BUMP', args: ['a'] })).status, 'failed');
  await denied.dispose();
});
(port ? test : test.skip)('disposable Oracle Free enforces the joint Core select budget', async t => {
  const setup = await oracledb.getConnection(connection);
  t.after(async () => {
    try { await setup.execute('DROP TABLE WIDEBUDGET PURGE'); } catch {}
    try { await setup.execute('DROP TABLE NARROWBUDGET PURGE'); } catch {}
    await setup.close();
  });
  try { await setup.execute('DROP TABLE WIDEBUDGET PURGE'); } catch {}
  try { await setup.execute('DROP TABLE NARROWBUDGET PURGE'); } catch {}
  await setup.execute('CREATE TABLE WIDEBUDGET (C01 VARCHAR2(32),C02 VARCHAR2(32),C03 VARCHAR2(32),C04 VARCHAR2(32),C05 VARCHAR2(32),C06 VARCHAR2(32),C07 VARCHAR2(32),C08 VARCHAR2(32),C09 VARCHAR2(32),C10 VARCHAR2(32),C11 VARCHAR2(32),C12 VARCHAR2(32),C13 VARCHAR2(32))');
  await setup.execute('CREATE TABLE NARROWBUDGET (ID VARCHAR2(32))');
  for (let index = 0; index < 800; index++) {
    await setup.execute('INSERT INTO WIDEBUDGET VALUES (:1,:2,:3,:4,:5,:6,:7,:8,:9,:10,:11,:12,:13)',
      Array.from({ length: 13 }, (_, column) => `r${index}c${column}`), { autoCommit: true });
  }
  for (let index = 0; index < 1000; index++) await setup.execute('INSERT INTO NARROWBUDGET VALUES (:1)', [`n${index}`], { autoCommit: true });
  const provider = createOracleProvider({ ...connection, allowedTables: ['WIDEBUDGET', 'NARROWBUDGET'] });
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createOracleModule(provider));
  t.after(async () => { await runtime.dispose(); await provider.close(); });
  const wide = await run(runtime, 'oracle.rows.select', { table: 'WIDEBUDGET', limit: 800 });
  assert.equal(wide.status, 'failed');
  assert.match(wide.steps[0].error, /Core result budget/);
  const narrow = await run(runtime, 'oracle.rows.select', { table: 'NARROWBUDGET', limit: 1000 });
  assert.equal(narrow.status, 'completed', narrow.steps[0].error);
  assert.equal(narrow.result.rows.length, 1000);
});
(port ? test : test.skip)('disposable Oracle Free rejects bad credentials and closes a failed pool', async () => {
  const bad = createOracleProvider({ ...connection, password: 'wrong', timeoutMs: 1000 });
  await assert.rejects(() => bad.validate());
  await bad.close();
});
