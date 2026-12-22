'use strict';
const oracledb = require('oracledb');
const VERSION = '0.1.0';
const identifier = { type: 'string', minLength: 1, maxLength: 128 };
const text = { type: 'string', maxLength: 100000 };
const values = { type: 'object', additionalProperties: true };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
function quote(name) {
  if (typeof name !== 'string' || !/^[A-Z][A-Z0-9_]*$/.test(name) || name.length > 128) throw new Error('Invalid Oracle identifier');
  return '"' + name + '"';
}
const CORE_MAX_NODES = 10000;
const CORE_MAX_TEXT = 1048576;
function scalar(value) {
  if (value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) return value;
  throw new Error('Oracle values must be finite string or number scalars or null');
}
function numberBind(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?$/.test(value)) {
    throw new Error('Oracle number arguments must be finite decimal numbers');
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error('Oracle number arguments must be finite decimal numbers');
  return parsed;
}
function assertSelectBudget(rows) {
  const result = { rows };
  let nodes = 0;
  let text = 0;
  const visit = value => {
    if (++nodes > CORE_MAX_NODES) throw new Error('Database select exceeds Core result budget');
    if (typeof value === 'string') {
      text += value.length;
      if (text > CORE_MAX_TEXT) throw new Error('Database select exceeds Core result budget');
      return;
    }
    if (value === null || typeof value === 'boolean' || typeof value === 'number') return;
    if (Array.isArray(value)) { for (const item of value) visit(item); return; }
    if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        text += key.length;
        if (text > CORE_MAX_TEXT) throw new Error('Database select exceeds Core result budget');
        visit(item);
      }
      return;
    }
    throw new Error('Database select exceeds Core result budget');
  };
  visit(result);
  if (JSON.stringify(result).length > CORE_MAX_TEXT) throw new Error('Database select exceeds Core result budget');
  return rows;
}
function createOracleProvider(options) {
  if (!options || typeof options.connectString !== 'string' || !options.connectString ||
      typeof options.user !== 'string' || !options.user || typeof options.password !== 'string' ||
      !Array.isArray(options.allowedTables) || !options.allowedTables.length || options.allowedTables.length > 1000 ||
      !options.allowedProcedures || typeof options.allowedProcedures !== 'object' || Array.isArray(options.allowedProcedures)) {
    throw new Error('Invalid Oracle configuration');
  }
  if (!oracledb.thin) throw new Error('Oracle Thin mode is required');
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid Oracle timeout');
  const allowed = new Set(options.allowedTables.map(name => { quote(name); return name; }));
  const procedures = new Map(Object.entries(options.allowedProcedures).map(([name, params]) => {
    quote(name);
    if (!Array.isArray(params) || params.length > 32) throw new Error('Invalid Oracle procedure parameters');
    const seen = new Set();
    const normalized = params.map(param => {
      if (!param || typeof param !== 'object' || !['in', 'out', 'inout'].includes(param.direction) ||
          !['string', 'number'].includes(param.type) || seen.has(param.name)) throw new Error('Invalid Oracle procedure parameter');
      quote(param.name); seen.add(param.name);
      if (param.type === 'string' && (!Number.isSafeInteger(param.maxSize) || param.maxSize < 1 || param.maxSize > 10000)) throw new Error('Invalid Oracle output size');
      return { ...param };
    });
    return [name, normalized];
  }));
  let poolPromise;
  function pool() { poolPromise ??= oracledb.createPool({ user: options.user, password: options.password,
    connectString: options.connectString, poolMin: 0, poolMax: 4, poolIncrement: 1,
    queueMax: 16, queueTimeout: timeoutMs }); return poolPromise; }
  async function connection() { const c = await (await pool()).getConnection(); c.callTimeout = timeoutMs; return c; }
  function run(c, statement, binds, settings = {}) { return c.execute(statement, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT, ...settings }); }
  async function owned(work) { const c = await connection(); try { return await work(c); } finally { await c.close(); } }
  function table(name) { if (!allowed.has(name)) throw new Error('Oracle table is not approved'); return quote(name); }
  async function columns(name) {
    table(name);
    return owned(async c => {
      const result = await run(c, 'SELECT COLUMN_NAME AS "name" FROM USER_TAB_COLUMNS WHERE TABLE_NAME = :tableName', { tableName: name });
      if (!result.rows.length) throw new Error('Oracle table does not exist');
      if (result.rows.length > 128) throw new Error('Oracle column limit exceeded');
      return new Set(result.rows.map(row => row.name));
    });
  }
  function fields(input, available) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid Oracle row');
    const entries = Object.entries(input);
    if (!entries.length || entries.length > 128) throw new Error('Oracle row requires 1 to 128 fields');
    for (const [key] of entries) if (!available.has(key)) throw new Error('Oracle column is not present');
    return entries.map(([key, value]) => [quote(key), scalar(value)]);
  }
  function clean(row) { for (const value of Object.values(row)) scalar(value); return row; }
  function changes(result) { return { changes: result.rowsAffected ?? 0 }; }
  return {
    async validate() { return owned(async () => ({ connected: true })); },
    async listTables() { return owned(async c => {
      const result = await run(c, 'SELECT TABLE_NAME AS "name" FROM USER_TABLES ORDER BY TABLE_NAME', {});
      return result.rows.map(row => row.name).filter(name => allowed.has(name)).slice(0, 1000);
    }); },
    async listColumns({ table: name }) { table(name); return owned(async c => {
      const result = await run(c, 'SELECT COLUMN_NAME AS "name", DATA_TYPE AS "type", NULLABLE AS "nullable" FROM USER_TAB_COLUMNS WHERE TABLE_NAME = :tableName ORDER BY COLUMN_ID', { tableName: name });
      if (result.rows.length > 128) throw new Error('Oracle column limit exceeded');
      return result.rows.map(row => ({ name: row.name, type: row.type, nullable: row.nullable === 'Y' }));
    }); },
    async select({ table: name, key, value, limit }) {
      const source = table(name);
      if (key !== undefined && !(await columns(name)).has(key)) throw new Error('Oracle column is not present');
      return owned(async c => {
        await run(c, 'SET TRANSACTION READ ONLY', {});
        try {
          const statement = key === undefined ? `SELECT * FROM ${source} FETCH FIRST :maxRows ROWS ONLY` :
            `SELECT * FROM ${source} WHERE ${quote(key)} = :matchValue FETCH FIRST :maxRows ROWS ONLY`;
          const result = await run(c, statement, key === undefined ? { maxRows: limit } : { matchValue: scalar(value), maxRows: limit },
            { resultSet: true, fetchArraySize: 1, prefetchRows: 0 });
          const cursor = result.resultSet;
          const rows = [];
          try {
            for (let index = 0; index < limit; index++) {
              const row = await cursor.getRow();
              if (!row) break;
              clean(row);
              if (Object.keys(row).length > 128) throw new Error('Oracle result column limit exceeded');
              rows.push(row);
            }
            return assertSelectBudget(rows);
          } finally { await cursor.close(); }
        } finally { await c.rollback(); }
      });
    },
    async insert({ table: name, values: input }) {
      const selected = fields(input, await columns(name));
      return owned(async c => changes(await run(c,
        `INSERT INTO ${table(name)} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map((_, i) => ':v' + i).join(',')})`,
        Object.fromEntries(selected.map((item, i) => ['v' + i, item[1]])), { autoCommit: true })));
    },
    async batchInsert({ table: name, rows }, signal) {
      const source = table(name);
      if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new Error('Oracle batch requires 1 to 100 rows');
      const available = await columns(name);
      return owned(async c => {
        let committed = false;
        try {
          let count = 0;
          for (const row of rows) {
            if (signal?.aborted) throw new Error('Operation cancelled');
            const selected = fields(row, available);
            count += changes(await run(c, `INSERT INTO ${source} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map((_, i) => ':v' + i).join(',')})`,
              Object.fromEntries(selected.map((item, i) => ['v' + i, item[1]])))).changes;
          }
          if (signal?.aborted) throw new Error('Operation cancelled');
          await c.commit(); committed = true;
          if (signal?.aborted) throw new Error('Oracle commit completed after cancellation; effect may have occurred');
          return { changes: count };
        } catch (error) {
          if (!committed) { try { await c.rollback(); } catch (rollbackError) { throw new AggregateError([error, rollbackError], 'Oracle rollback uncertain'); } }
          throw error;
        }
      });
    },
    async callProcedure({ procedure, args }, signal) {
      const params = procedures.get(procedure);
      if (!params) throw new Error('Oracle procedure is not approved');
      if (!Array.isArray(args) || args.length !== params.filter(param => param.direction !== 'out').length) throw new Error('Oracle procedure argument mismatch');
      const binds = []; let next = 0;
      for (const param of params) {
        const dir = param.direction === 'in' ? oracledb.BIND_IN : param.direction === 'out' ? oracledb.BIND_OUT : oracledb.BIND_INOUT;
        const bind = { dir, type: param.type === 'string' ? oracledb.STRING : oracledb.NUMBER };
        if (param.type === 'string') bind.maxSize = param.maxSize;
        if (param.direction !== 'out') {
          const value = args.at(next++);
          bind.val = param.type === 'number' ? numberBind(value) : value;
          scalar(bind.val);
        }
        binds.push(bind);
      }
      return owned(async c => {
        if (signal?.aborted) throw new Error('Operation cancelled');
        let committed = false;
        try {
          const result = await run(c, `BEGIN ${quote(procedure)}(${params.map((_, i) => ':' + (i + 1)).join(',')}); END;`, binds);
          if (signal?.aborted) throw new Error('Oracle procedure completed after cancellation; effect may have occurred');
          let outputIndex = 0;
          const outputs = Object.fromEntries(params.flatMap(param => param.direction === 'in' ? [] :
            [[param.name, scalar(result.outBinds[outputIndex++])]]));
          await c.commit();
          committed = true;
          if (signal?.aborted) throw new Error('Oracle procedure committed after cancellation; effect may have occurred');
          return { outputs };
        } catch (error) {
          if (!committed) { try { await c.rollback(); } catch (rollbackError) { throw new AggregateError([error, rollbackError], 'Oracle procedure rollback uncertain'); } }
          throw error;
        }
      });
    },
    async close() {
      if (!poolPromise) return;
      let established;
      try { established = await poolPromise; } catch { return; }
      await established.close(0);
    },
  };
}
function createOracleModule(provider) {
  const methods = ['validate', 'listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'callProcedure'];
  if (!provider || methods.some(name => typeof provider[name] !== 'function')) throw new Error('Configured Oracle provider is required');
  const count = schema({ changes: { type: 'integer', minimum: 0 } }, ['changes']);
  const definitions = [
    ['oracle.connection.validate', 'Validate a host-selected Oracle connection.', 'read', schema({}, []), schema({ connected: { type: 'boolean', const: true } }, ['connected']), 'validate'],
    ['oracle.tables.list', 'List approved tables.', 'read', schema({}, []), schema({ tables: { type: 'array', maxItems: 1000, items: identifier } }, ['tables']), 'listTables'],
    ['oracle.columns.list', 'List columns of an approved table.', 'read', schema({ table: identifier }, ['table']), schema({ columns: { type: 'array', maxItems: 128, items: schema({ name: identifier, type: { type: 'string', maxLength: 100 }, nullable: { type: 'boolean' } }, ['name', 'type', 'nullable']) } }, ['columns']), 'listColumns'],
    ['oracle.rows.select', 'Select rows in a read-only transaction; provider permissions remain authoritative. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.', 'read', schema({ table: identifier, key: identifier, value: text, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['table', 'limit']), schema({ rows: { type: 'array', maxItems: 1000, items: values } }, ['rows']), 'select'],
    ['oracle.rows.insert', 'Insert one row using named binds.', 'write', schema({ table: identifier, values }, ['table', 'values']), count, 'insert'],
    ['oracle.rows.batchInsert', 'Insert up to 100 rows in one transaction.', 'write', schema({ table: identifier, rows: { type: 'array', minItems: 1, maxItems: 100, items: values } }, ['table', 'rows']), count, 'batchInsert'],
    ['oracle.procedures.call', 'Call a host-approved procedure using positional IN, OUT and IN OUT binds; treat effects as destructive.', 'destructive', schema({ procedure: identifier, args: { type: 'array', maxItems: 32, items: text } }, ['procedure', 'args']), schema({ outputs: values }, ['outputs']), 'callProcedure'],
  ];
  const capabilities = definitions.map(([name, description, risk, inputJsonSchema, outputJsonSchema, method]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const result = method === 'validate' ? await provider.validate() : method === 'listTables' ? await provider.listTables() :
        method === 'listColumns' ? await provider.listColumns(input) : method === 'select' ? await provider.select(input) :
        method === 'insert' ? await provider.insert(input) : method === 'batchInsert' ? await provider.batchInsert(input, context?.signal) :
          await provider.callProcedure(input, context?.signal);
      if (context?.signal?.aborted) throw new Error('Oracle operation completed after cancellation; effect may have occurred');
      return method === 'listTables' ? { tables: result } : method === 'listColumns' ? { columns: result } : method === 'select' ? { rows: result } : result;
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-oracle', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected Oracle database, Thin-mode credentials, table and procedure allowlists'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createOracleProvider, createOracleModule };
