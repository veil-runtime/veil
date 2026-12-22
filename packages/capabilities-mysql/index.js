'use strict';
const mysql = require('mysql2/promise');
const VERSION = '0.1.0';
const identifier = { type: 'string', minLength: 1, maxLength: 128 };
const text = { type: 'string', maxLength: 100000 };
const values = { type: 'object', additionalProperties: true };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
function quote(name) {
  if (typeof name !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Invalid MySQL identifier');
  return '`' + name + '`';
}
const CORE_MAX_NODES = 10000;
const CORE_MAX_TEXT = 1048576;
function scalar(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))) return value;
  throw new Error('MySQL values must be finite JSON scalars or null');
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
function createMysqlProvider(options) {
  if (!options || typeof options.host !== 'string' || !options.host ||
      !Number.isInteger(options.port) || options.port < 1 || options.port > 65535 ||
      typeof options.database !== 'string' || !options.database ||
      typeof options.user !== 'string' || !options.user ||
      typeof options.password !== 'string' ||
      !Array.isArray(options.allowedTables) || options.allowedTables.length === 0 || options.allowedTables.length > 1000) {
    throw new Error('Invalid MySQL configuration');
  }
  const allowed = new Set(options.allowedTables.map(name => { quote(name); return name; }));
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid MySQL timeout');
  if (options.allowPublicKeyRetrieval === true && !['127.0.0.1', '::1', 'localhost'].includes(options.host)) {
    throw new Error('MySQL public key retrieval is permitted only for loopback qualification');
  }
  const pool = mysql.createPool({ host: options.host, port: options.port, database: options.database,
    user: options.user, password: options.password, ssl: options.ssl === true ? {} : undefined,
    allowPublicKeyRetrieval: options.allowPublicKeyRetrieval === true,
    waitForConnections: true, connectionLimit: 4, queueLimit: 16, connectTimeout: timeoutMs,
    dateStrings: true, supportBigNumbers: true, bigNumberStrings: true });
  function runPrepared(connection, sql, params) {
    return connection.execute({ sql, timeout: timeoutMs }, params);
  }
  function table(name) {
    if (!allowed.has(name)) throw new Error('MySQL table is not approved');
    return quote(name);
  }
  async function columns(name) {
    table(name);
    const [rows] = await runPrepared(pool, 'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?', [name]);
    if (rows.length === 0) throw new Error('MySQL table does not exist');
    return new Set(rows.map(row => row.name));
  }
  function fields(input, available) {
    const entries = Object.entries(input);
    if (entries.length === 0 || entries.length > 128) throw new Error('MySQL values must contain 1 to 128 fields');
    for (const [key] of entries) if (!available.has(key)) throw new Error('MySQL column is not present');
    return entries.map(([key, value]) => [quote(key), scalar(value)]);
  }
  function clean(row) {
    for (const value of Object.values(row)) {
      if (value !== null && typeof value !== 'string' && typeof value !== 'boolean' &&
          !(typeof value === 'number' && Number.isFinite(value))) throw new Error('MySQL result has unsupported value');
    }
    return row;
  }
  function execute(sql, params) { return runPrepared(pool, sql, params); }
  return {
    async validate() {
      const connection = await pool.getConnection();
      try { await connection.ping(); return { connected: true }; }
      finally { connection.release(); }
    },
    async listTables() {
      const [rows] = await execute("SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME", []);
      return rows.map(row => row.name).filter(name => allowed.has(name)).slice(0, 1000);
    },
    async listColumns({ table: name }) {
      table(name);
      const [rows] = await execute('SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type, IS_NULLABLE AS nullable FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION', [name]);
      if (rows.length > 128) throw new Error('MySQL column limit exceeded');
      return rows.map(row => ({ name: row.name, type: row.type, nullable: row.nullable === 'YES' }));
    },
    async select({ table: name, key, value, limit }) {
      const source = table(name);
      if (key !== undefined && !(await columns(name)).has(key)) throw new Error('MySQL column is not present');
      const sql = key === undefined ? `SELECT * FROM ${source} LIMIT ?` : `SELECT * FROM ${source} WHERE ${quote(key)} = ? LIMIT ?`;
      const [rows] = await execute(sql, key === undefined ? [limit] : [scalar(value), limit]);
      return assertSelectBudget(rows.map(clean));
    },
    async insert({ table: name, values: input }) {
      const selected = fields(input, await columns(name));
      const [result] = await execute(`INSERT INTO ${table(name)} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map(() => '?').join(',')})`, selected.map(item => item[1]));
      return { changes: result.affectedRows };
    },
    async batchInsert({ table: name, rows }, signal) {
      const source = table(name);
      if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100) throw new Error('MySQL batch requires 1 to 100 rows');
      const available = await columns(name);
      const connection = await pool.getConnection();
      let began = false;
      let committed = false;
      try {
        if (signal?.aborted) throw new Error('Operation cancelled');
        await connection.beginTransaction(); began = true;
        let changes = 0;
        for (const row of rows) {
          if (signal?.aborted) throw new Error('Operation cancelled');
          const selected = fields(row, available);
          const [result] = await runPrepared(connection, `INSERT INTO ${source} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map(() => '?').join(',')})`, selected.map(item => item[1]));
          changes += result.affectedRows;
        }
        if (signal?.aborted) throw new Error('Operation cancelled');
        await connection.commit(); committed = true;
        if (signal?.aborted) throw new Error('MySQL commit completed after cancellation; effect may have occurred');
        return { changes };
      } catch (error) {
        if (began && !committed) {
          try { await connection.rollback(); }
          catch (rollbackError) { throw new AggregateError([error, rollbackError], 'MySQL rollback uncertain'); }
        }
        throw error;
      } finally { connection.release(); }
    },
    async update({ table: name, key, value, values: input }) {
      const available = await columns(name);
      if (!available.has(key)) throw new Error('MySQL column is not present');
      const selected = fields(input, available);
      const [result] = await execute(`UPDATE ${table(name)} SET ${selected.map(item => `${item[0]} = ?`).join(',')} WHERE ${quote(key)} = ?`, [...selected.map(item => item[1]), scalar(value)]);
      return { changes: result.affectedRows };
    },
    async delete({ table: name, key, value }) {
      if (!(await columns(name)).has(key)) throw new Error('MySQL column is not present');
      const [result] = await execute(`DELETE FROM ${table(name)} WHERE ${quote(key)} = ?`, [scalar(value)]);
      return { changes: result.affectedRows };
    },
    async close() { await pool.end(); },
  };
}
function createMysqlModule(provider) {
  const methods = ['validate', 'listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'update', 'delete'];
  if (!provider || methods.some(name => typeof provider[name] !== 'function')) throw new Error('Configured MySQL provider is required');
  const count = schema({ changes: { type: 'integer', minimum: 0 } }, ['changes']);
  const definitions = [
    ['mysql.connection.validate', 'Validate the host-selected MySQL connection.', 'read', schema({}, []), schema({ connected: { type: 'boolean', const: true } }, ['connected']), 'validate'],
    ['mysql.tables.list', 'List approved base tables.', 'read', schema({}, []), schema({ tables: { type: 'array', maxItems: 1000, items: identifier } }, ['tables']), 'listTables'],
    ['mysql.columns.list', 'List columns of an approved table.', 'read', schema({ table: identifier }, ['table']), schema({ columns: { type: 'array', maxItems: 128, items: schema({ name: identifier, type: text, nullable: { type: 'boolean' } }, ['name', 'type', 'nullable']) } }, ['columns']), 'listColumns'],
    ['mysql.rows.select', 'Select rows from an approved base table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.', 'read', schema({ table: identifier, key: identifier, value: text, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['table', 'limit']), schema({ rows: { type: 'array', maxItems: 1000, items: values } }, ['rows']), 'select'],
    ['mysql.rows.insert', 'Insert one row with bound scalar values.', 'write', schema({ table: identifier, values }, ['table', 'values']), count, 'insert'],
    ['mysql.rows.batchInsert', 'Insert up to 100 rows in one transaction.', 'write', schema({ table: identifier, rows: { type: 'array', minItems: 1, maxItems: 100, items: values } }, ['table', 'rows']), count, 'batchInsert'],
    ['mysql.rows.updateByKey', 'Update rows matched by one bound key.', 'write', schema({ table: identifier, key: identifier, value: text, values }, ['table', 'key', 'value', 'values']), count, 'update'],
    ['mysql.rows.deleteByKey', 'Delete rows matched by one bound key.', 'destructive', schema({ table: identifier, key: identifier, value: text }, ['table', 'key', 'value']), count, 'delete'],
  ];
  const capabilities = definitions.map(([name, description, risk, inputJsonSchema, outputJsonSchema, method]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)),
    outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const result = method === 'validate' ? await provider.validate() :
        method === 'listTables' ? await provider.listTables() :
        method === 'listColumns' ? await provider.listColumns(input) :
        method === 'select' ? await provider.select(input) :
        method === 'insert' ? await provider.insert(input) :
        method === 'batchInsert' ? await provider.batchInsert(input, context?.signal) :
        method === 'update' ? await provider.update(input) : await provider.delete(input);
      if (context?.signal?.aborted) throw new Error('MySQL operation completed after cancellation; effect may have occurred');
      if (method === 'listTables') return { tables: result };
      if (method === 'listColumns') return { columns: result };
      if (method === 'select') return { rows: result };
      return result;
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-mysql', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected MySQL database, credentials and table allowlist'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createMysqlProvider, createMysqlModule };
