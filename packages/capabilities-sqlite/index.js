'use strict';
const Database = require('better-sqlite3');
const VERSION = '0.1.0';
const identifier = { type: 'string', minLength: 1, maxLength: 128 };
const rows = { type: 'array', maxItems: 1000, items: { type: 'object', additionalProperties: true } };
const values = { type: 'object', additionalProperties: true };
function schema(properties, required) { return { type: 'object', properties, required, additionalProperties: false }; }
function quote(name) {
  if (typeof name !== 'string' || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error('Invalid SQLite identifier');
  return `"${name}"`;
}
const CORE_MAX_NODES = 10000;
const CORE_MAX_TEXT = 1048576;
function scalar(value) {
  if (value === true) return 1;
  if (value === false) return 0;
  if (value === null || typeof value === 'string' ||
      (typeof value === 'number' && Number.isFinite(value))) return value;
  throw new Error('SQLite values must be finite JSON scalars or null');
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
function createSqliteProvider(options) {
  if (!options || typeof options.path !== 'string' || !options.path ||
      !Array.isArray(options.allowedTables) || options.allowedTables.length === 0) throw new Error('SQLite path and allowedTables are required');
  const allowed = new Set(options.allowedTables.map(name => { quote(name); return name; }));
  const db = new Database(options.path, { readonly: options.readonly === true, fileMustExist: options.readonly === true });
  function table(name) {
    if (!allowed.has(name)) throw new Error('SQLite table is not approved');
    return quote(name);
  }
  function columns(name) {
    const items = db.prepare(`PRAGMA table_info(${table(name)})`).all().map(item => item.name);
    if (items.length === 0) throw new Error('SQLite table does not exist');
    return new Set(items);
  }
  function column(name, key) {
    if (!columns(name).has(key)) throw new Error('SQLite column is not present');
    return quote(key);
  }
  function fields(name, value) {
    const entries = Object.entries(value);
    if (entries.length === 0 || entries.length > 128) throw new Error('SQLite values must contain 1 to 128 fields');
    const available = columns(name);
    return entries.map(([key, item]) => {
      if (!available.has(key)) throw new Error('SQLite column is not present');
      return [quote(key), scalar(item)];
    });
  }
  function cleanRow(row) {
    for (const value of Object.values(row)) {
      if (typeof value === 'bigint' || Buffer.isBuffer(value)) throw new Error('SQLite result has unsupported BLOB or bigint');
    }
    return row;
  }
  return {
    listTables() { return db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name").all()
      .map(item => item.name).filter(name => allowed.has(name)); },
    listColumns({ table: name }) {
      const columns = db.prepare(`PRAGMA table_info(${table(name)})`).all();
      if (columns.length > 128) throw new Error('SQLite column limit exceeded');
      return columns.map(item => ({ name: item.name, type: String(item.type), nullable: item.notnull === 0 }));
    },
    select({ table: name, key, value, limit }) {
      const source = table(name);
      const where = key === undefined ? '' : ` WHERE ${column(name, key)} = ?`;
      const statement = db.prepare(`SELECT * FROM ${source}${where} LIMIT ?`);
      return assertSelectBudget(statement.all(...(key === undefined ? [] : [scalar(value)]), limit).map(cleanRow));
    },
    insert({ table: name, values: input }) {
      const fieldsInput = fields(name, input);
      const result = db.prepare(`INSERT INTO ${table(name)} (${fieldsInput.map(item => item[0]).join(',')}) VALUES (${fieldsInput.map(() => '?').join(',')})`)
        .run(...fieldsInput.map(item => item[1]));
      return { changes: result.changes };
    },
    batchInsert({ table: name, rows: input }) {
      const source = table(name);
      const transaction = db.transaction(() => {
        let changes = 0;
        for (const row of input) {
          const selected = fields(name, row);
          changes += db.prepare(`INSERT INTO ${source} (${selected.map(item => item[0]).join(',')}) VALUES (${selected.map(() => '?').join(',')})`)
            .run(...selected.map(item => item[1])).changes;
        }
        return { changes };
      });
      return transaction();
    },
    update({ table: name, key, value, values: input }) {
      const fieldsInput = fields(name, input);
      const result = db.prepare(`UPDATE ${table(name)} SET ${fieldsInput.map(item => `${item[0]} = ?`).join(',')} WHERE ${column(name, key)} = ?`)
        .run(...fieldsInput.map(item => item[1]), scalar(value));
      return { changes: result.changes };
    },
    delete({ table: name, key, value }) {
      const result = db.prepare(`DELETE FROM ${table(name)} WHERE ${column(name, key)} = ?`).run(scalar(value));
      return { changes: result.changes };
    },
    close() { db.close(); },
  };
}
function createSqliteModule(provider) {
  if (!provider || ['listTables', 'listColumns', 'select', 'insert', 'batchInsert', 'update', 'delete'].some(name => typeof provider[name] !== 'function')) {
    throw new Error('Configured SQLite provider is required');
  }
  const table = { type: 'string', minLength: 1, maxLength: 128 };
  const key = { type: 'string', minLength: 1, maxLength: 128 };
  const value = { type: 'string', maxLength: 1048576 };
  const count = schema({ changes: { type: 'integer', minimum: 0 } }, ['changes']);
  const definitions = [
    ['sqlite.tables.list', 'List approved SQLite tables.', 'read', schema({}, []), schema({ tables: { type: 'array', items: identifier } }, ['tables']), 'listTables'],
    ['sqlite.columns.list', 'List bounded metadata for columns in an approved table.', 'read', schema({ table }, ['table']), schema({ columns: { type: 'array', maxItems: 128, items: schema({ name: identifier, type: { type: 'string' }, nullable: { type: 'boolean' } }, ['name', 'type', 'nullable']) } }, ['columns']), 'listColumns'],
    ['sqlite.rows.select', 'Select rows from an approved table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.', 'read', schema({ table, key, value, limit: { type: 'integer', minimum: 1, maximum: 1000 } }, ['table', 'limit']), schema({ rows }, ['rows']), 'select'],
    ['sqlite.rows.insert', 'Insert one row using bound scalar values.', 'write', schema({ table, values }, ['table', 'values']), count, 'insert'],
    ['sqlite.rows.batchInsert', 'Insert up to 100 rows in one SQLite transaction.', 'write', schema({ table, rows: { type: 'array', minItems: 1, maxItems: 100, items: values } }, ['table', 'rows']), count, 'batchInsert'],
    ['sqlite.rows.updateByKey', 'Update rows matched by one bound key.', 'write', schema({ table, key, value, values }, ['table', 'key', 'value', 'values']), count, 'update'],
    ['sqlite.rows.deleteByKey', 'Delete rows matched by one bound key.', 'destructive', schema({ table, key, value }, ['table', 'key', 'value']), count, 'delete'],
  ];
  const capabilities = definitions.map(([name, description, risk, inputJsonSchema, outputJsonSchema, action]) => ({
    name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      if (action === 'listTables') return { tables: provider.listTables() };
      if (action === 'listColumns') return { columns: provider.listColumns(input) };
      if (action === 'select') return { rows: provider.select(input) };
      if (action === 'insert') return provider.insert(input);
      if (action === 'batchInsert') return provider.batchInsert(input);
      if (action === 'update') return provider.update(input);
      return provider.delete(input);
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-sqlite', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-selected SQLite database and table allowlist'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createSqliteProvider, createSqliteModule };
