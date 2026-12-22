'use strict';
const { Pool } = require('pg');
const VERSION = '0.1.0';
const identifier = { type: 'string', minLength: 1, maxLength: 128 };
const values = { type: 'object', additionalProperties: true };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
function quote(value) {
  if (typeof value !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) throw new Error('Invalid PostgreSQL identifier');
  return `"${value}"`;
}
const CORE_MAX_NODES = 10000;
const CORE_MAX_TEXT = 1048576;
function scalar(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))) return value;
  throw new Error('PostgreSQL values must be finite JSON scalars or null');
}
function explicitPassword(password) {
  if (typeof password !== 'string') throw new Error('PostgreSQL password must be an explicit string');
  return () => password;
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
function createPostgresProvider(options) {
  if (!options || typeof options.host !== 'string' || !options.host ||
      !Number.isInteger(options.port) || options.port < 1 || options.port > 65535 ||
      typeof options.database !== 'string' || !options.database ||
      typeof options.user !== 'string' || !options.user ||
      !Array.isArray(options.allowedTables) || options.allowedTables.length === 0) throw new Error('Invalid PostgreSQL configuration');
  const password = explicitPassword(options.password);
  const allowed = new Set(options.allowedTables.map(name => { quote(name); return name; }));
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid PostgreSQL timeout');
  const pool = new Pool({ host: options.host, port: options.port, database: options.database,
    user: options.user, password, ssl: options.ssl === true, application_name: 'veil-capabilities-postgres',
    client_encoding: 'UTF8', max: 4, connectionTimeoutMillis: timeoutMs, idleTimeoutMillis: timeoutMs,
    statement_timeout: timeoutMs, query_timeout: timeoutMs });
  function table(name) {
    if (!allowed.has(name)) throw new Error('PostgreSQL table is not approved');
    return quote(name);
  }
  async function columns(name) {
    table(name);
    const result = await pool.query("SELECT column_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = $1", [name]);
    if (result.rows.length === 0) throw new Error('PostgreSQL table does not exist');
    return new Set(result.rows.map(row => row.column_name));
  }
  function clean(row) {
    for (const value of Object.values(row)) {
      if (value !== null && typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
        throw new Error('PostgreSQL result contains unsupported value');
      }
    }
    return row;
  }
  return {
    async listTables() {
      const result = await pool.query("SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name");
      return result.rows.map(row => row.table_name).filter(name => allowed.has(name));
    },
    async select({ table: name, key, value, limit }) {
      const source = table(name);
      const available = await columns(name);
      if (key !== undefined && !available.has(key)) throw new Error('PostgreSQL column is not present');
      const query = key === undefined ? `SELECT * FROM public.${source} LIMIT $1` :
        `SELECT * FROM public.${source} WHERE ${quote(key)} = $1 LIMIT $2`;
      const result = await pool.query(query, key === undefined ? [limit] : [scalar(value), limit]);
      return assertSelectBudget(result.rows.map(clean));
    },
    async insert({ table: name, values: input }) {
      const source = table(name);
      const entries = Object.entries(input);
      if (entries.length === 0 || entries.length > 128) throw new Error('PostgreSQL insert requires 1 to 128 fields');
      const available = await columns(name);
      for (const [key] of entries) if (!available.has(key)) throw new Error('PostgreSQL column is not present');
      const query = `INSERT INTO public.${source} (${entries.map(([key]) => quote(key)).join(',')}) VALUES (${entries.map((_, index) => `$${index + 1}`).join(',')})`;
      const result = await pool.query(query, entries.map(([, value]) => scalar(value)));
      return { changes: result.rowCount };
    },
    async close() { await pool.end(); },
  };
}
function createPostgresModule(provider) {
  if (!provider || typeof provider.listTables !== 'function' || typeof provider.select !== 'function' ||
      typeof provider.insert !== 'function') throw new Error('Configured PostgreSQL provider is required');
  const definitions = [
    ['postgres.tables.list', 'List approved public base tables.', 'read', schema({}, []), schema({ tables: { type: 'array', maxItems: 1000, items: identifier } }, ['tables']), 'list'],
    ['postgres.rows.select', 'Select rows from an approved public table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.', 'read', schema({ table: identifier, key: identifier, value: { type: 'string', maxLength: 100000 }, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['table', 'limit']), schema({ rows: { type: 'array', maxItems: 1000, items: values } }, ['rows']), 'select'],
    ['postgres.rows.insert', 'Insert one row into an approved public table.', 'write', schema({ table: identifier, values }, ['table', 'values']), schema({ changes: { type: 'integer', minimum: 0 } }, ['changes']), 'insert'],
  ];
  const capabilities = definitions.map(([name, description, risk, inputJsonSchema, outputJsonSchema, action]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      if (action === 'list') return { tables: await provider.listTables() };
      if (action === 'select') return { rows: await provider.select(input) };
      return provider.insert(input);
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-postgres', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected PostgreSQL database and table allowlist'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createPostgresProvider, createPostgresModule };
