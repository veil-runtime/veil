'use strict';
const sql = require('mssql');
const VERSION = '0.1.0';
const identifier = { type: 'string', minLength: 1, maxLength: 128 };
const text = { type: 'string', maxLength: 100000 };
const values = { type: 'object', additionalProperties: true };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
function quote(name) {
  if (typeof name !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Invalid SQL Server identifier');
  return '[' + name + ']';
}
const CORE_MAX_NODES = 10000;
const CORE_MAX_TEXT = 1048576;
function scalar(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))) return value;
  throw new Error('SQL Server values must be finite JSON scalars or null');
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
function createSqlServerProvider(options) {
  if (!options || typeof options.server !== 'string' || !options.server ||
      !Number.isInteger(options.port) || options.port < 1 || options.port > 65535 ||
      typeof options.database !== 'string' || !options.database ||
      typeof options.user !== 'string' || !options.user || typeof options.password !== 'string' ||
      !Array.isArray(options.allowedTables) || options.allowedTables.length < 1 || options.allowedTables.length > 1000) {
    throw new Error('Invalid SQL Server configuration');
  }
  const allowed = new Set(options.allowedTables.map(name => { quote(name); return name; }));
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid SQL Server timeout');
  if (options.trustServerCertificate === true && !['127.0.0.1', '::1', 'localhost'].includes(options.server)) {
    throw new Error('Unverified SQL Server certificate is permitted only for loopback qualification');
  }
  if (options.encrypt === false && !['127.0.0.1', '::1', 'localhost'].includes(options.server)) {
    throw new Error('Unencrypted SQL Server connections are permitted only for loopback qualification');
  }
  const pool = new sql.ConnectionPool({ server: options.server, port: options.port, database: options.database,
    user: options.user, password: options.password, options: { encrypt: options.encrypt !== false,
      trustServerCertificate: options.trustServerCertificate === true },
    pool: { max: 4, min: 0, idleTimeoutMillis: timeoutMs },
    connectionTimeout: timeoutMs, requestTimeout: timeoutMs });
  let connection;
  function connected() { connection ??= pool.connect(); return connection; }
  function table(name) { if (!allowed.has(name)) throw new Error('SQL Server table is not approved'); return quote(name); }
  async function request() { return new sql.Request(await connected()); }
  async function columns(name) {
    table(name);
    const work = await request(); work.input('tableName', sql.NVarChar(128), name);
    const result = await work.query("SELECT COLUMN_NAME AS name FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = @tableName");
    if (result.recordset.length === 0) throw new Error('SQL Server table does not exist');
    return new Set(result.recordset.map(row => row.name));
  }
  function fields(input, available) {
    const entries = Object.entries(input);
    if (entries.length < 1 || entries.length > 128) throw new Error('SQL Server values must contain 1 to 128 fields');
    for (const [key] of entries) if (!available.has(key)) throw new Error('SQL Server column is not present');
    return entries.map(([key, value]) => [quote(key), scalar(value)]);
  }
  function clean(row) {
    for (const value of Object.values(row)) {
      if (value !== null && typeof value !== 'string' && typeof value !== 'boolean' &&
          !(typeof value === 'number' && Number.isFinite(value))) throw new Error('SQL Server result has unsupported value');
    }
    return row;
  }
  function count(result) { return { changes: result.rowsAffected.reduce((sum, value) => sum + value, 0) }; }
  return {
    async validate() { await connected(); return { connected: true }; },
    async listTables() {
      const work = await request();
      const result = await work.query("SELECT TABLE_NAME AS name FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = 'dbo' AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME");
      return result.recordset.map(row => row.name).filter(name => allowed.has(name)).slice(0, 1000);
    },
    async listColumns({ table: name }) {
      table(name);
      const work = await request(); work.input('tableName', sql.NVarChar(128), name);
      const result = await work.query("SELECT COLUMN_NAME AS name, DATA_TYPE AS type, IS_NULLABLE AS nullable FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = 'dbo' AND TABLE_NAME = @tableName ORDER BY ORDINAL_POSITION");
      if (result.recordset.length > 128) throw new Error('SQL Server column limit exceeded');
      return result.recordset.map(row => ({ name: row.name, type: row.type, nullable: row.nullable === 'YES' }));
    },
    async select({ table: name, key, value, limit }) {
      const source = table(name);
      if (key !== undefined && !(await columns(name)).has(key)) throw new Error('SQL Server column is not present');
      const work = await request(); work.input('maxRows', sql.Int, limit);
      if (key !== undefined) work.input('matchValue', scalar(value));
      const query = key === undefined ? `SELECT TOP (@maxRows) * FROM dbo.${source}` :
        `SELECT TOP (@maxRows) * FROM dbo.${source} WHERE ${quote(key)} = @matchValue`;
      const result = await work.query(query);
      return assertSelectBudget(result.recordset.map(clean));
    },
    async insert({ table: name, values: input }) {
      const selected = fields(input, await columns(name));
      const work = await request(); selected.forEach((item, index) => work.input('v' + index, item[1]));
      const result = await work.query(`INSERT INTO dbo.${table(name)} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map((_, i) => '@v' + i).join(',')})`);
      return count(result);
    },
    async batchInsert({ table: name, rows }, signal) {
      const source = table(name);
      if (!Array.isArray(rows) || rows.length < 1 || rows.length > 100) throw new Error('SQL Server batch requires 1 to 100 rows');
      const available = await columns(name);
      const transaction = new sql.Transaction(await connected());
      let began = false; let committed = false;
      try {
        if (signal?.aborted) throw new Error('Operation cancelled');
        await transaction.begin(); began = true;
        let changes = 0;
        for (const row of rows) {
          if (signal?.aborted) throw new Error('Operation cancelled');
          const selected = fields(row, available);
          const work = new sql.Request(transaction);
          selected.forEach((item, index) => work.input('v' + index, item[1]));
          const result = await work.query(`INSERT INTO dbo.${source} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map((_, i) => '@v' + i).join(',')})`);
          changes += count(result).changes;
        }
        if (signal?.aborted) throw new Error('Operation cancelled');
        await transaction.commit(); committed = true;
        if (signal?.aborted) throw new Error('SQL Server commit completed after cancellation; effect may have occurred');
        return { changes };
      } catch (error) {
        if (began && !committed) {
          try { await transaction.rollback(); }
          catch (rollbackError) { throw new AggregateError([error, rollbackError], 'SQL Server rollback uncertain'); }
        }
        throw error;
      }
    },
    async update({ table: name, key, value, values: input }) {
      const available = await columns(name);
      if (!available.has(key)) throw new Error('SQL Server column is not present');
      const selected = fields(input, available);
      const work = await request(); selected.forEach((item, index) => work.input('v' + index, item[1]));
      work.input('matchValue', scalar(value));
      return count(await work.query(`UPDATE dbo.${table(name)} SET ${selected.map((item, i) => `${item[0]} = @v${i}`).join(',')} WHERE ${quote(key)} = @matchValue`));
    },
    async delete({ table: name, key, value }) {
      if (!(await columns(name)).has(key)) throw new Error('SQL Server column is not present');
      const work = await request(); work.input('matchValue', scalar(value));
      return count(await work.query(`DELETE FROM dbo.${table(name)} WHERE ${quote(key)} = @matchValue`));
    },
    async close() { await pool.close(); },
  };
}
function createSqlServerModule(provider) {
  const methods = ['validate', 'listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'update', 'delete'];
  if (!provider || methods.some(name => typeof provider[name] !== 'function')) throw new Error('Configured SQL Server provider is required');
  const count = schema({ changes: { type: 'integer', minimum: 0 } }, ['changes']);
  const definitions = [
    ['sqlserver.connection.validate', 'Validate the host-selected SQL Server connection.', 'read', schema({}, []), schema({ connected: { type: 'boolean', const: true } }, ['connected']), 'validate'],
    ['sqlserver.tables.list', 'List approved base tables.', 'read', schema({}, []), schema({ tables: { type: 'array', maxItems: 1000, items: identifier } }, ['tables']), 'listTables'],
    ['sqlserver.columns.list', 'List columns of an approved table.', 'read', schema({ table: identifier }, ['table']), schema({ columns: { type: 'array', maxItems: 128, items: schema({ name: identifier, type: text, nullable: { type: 'boolean' } }, ['name', 'type', 'nullable']) } }, ['columns']), 'listColumns'],
    ['sqlserver.rows.select', 'Select rows from an approved base table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.', 'read', schema({ table: identifier, key: identifier, value: text, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['table', 'limit']), schema({ rows: { type: 'array', maxItems: 1000, items: values } }, ['rows']), 'select'],
    ['sqlserver.rows.insert', 'Insert one row with bound scalar values.', 'write', schema({ table: identifier, values }, ['table', 'values']), count, 'insert'],
    ['sqlserver.rows.batchInsert', 'Insert up to 100 rows in one transaction.', 'write', schema({ table: identifier, rows: { type: 'array', minItems: 1, maxItems: 100, items: values } }, ['table', 'rows']), count, 'batchInsert'],
    ['sqlserver.rows.updateByKey', 'Update rows matched by one bound key.', 'write', schema({ table: identifier, key: identifier, value: text, values }, ['table', 'key', 'value', 'values']), count, 'update'],
    ['sqlserver.rows.deleteByKey', 'Delete rows matched by one bound key.', 'destructive', schema({ table: identifier, key: identifier, value: text }, ['table', 'key', 'value']), count, 'delete'],
  ];
  const capabilities = definitions.map(([name, description, risk, inputJsonSchema, outputJsonSchema, method]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const result = method === 'validate' ? await provider.validate() :
        method === 'listTables' ? await provider.listTables() :
        method === 'listColumns' ? await provider.listColumns(input) :
        method === 'select' ? await provider.select(input) :
        method === 'insert' ? await provider.insert(input) :
        method === 'batchInsert' ? await provider.batchInsert(input, context?.signal) :
        method === 'update' ? await provider.update(input) : await provider.delete(input);
      if (context?.signal?.aborted) throw new Error('SQL Server operation completed after cancellation; effect may have occurred');
      if (method === 'listTables') return { tables: result };
      if (method === 'listColumns') return { columns: result };
      if (method === 'select') return { rows: result };
      return result;
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-sqlserver', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected SQL Server database, credentials and table allowlist'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createSqlServerProvider, createSqlServerModule };
