import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { OperatorRuntime } from '@veil-runtime/core';
import { createSqliteModule, createSqliteProvider } from '@veil-runtime/capabilities-sqlite';

const require = createRequire(import.meta.url);
const Database = require('better-sqlite3');
const dir = await mkdtemp(join(tmpdir(), 'veil-sqlite-'));
const dbPath = join(dir, 'app.db');
const setup = new Database(dbPath);
setup.exec('CREATE TABLE orders (id TEXT PRIMARY KEY, item TEXT NOT NULL)');
setup.prepare('INSERT INTO orders (id, item) VALUES (?, ?)').run('1', 'Atlas');
setup.close();

const provider = createSqliteProvider({ path: dbPath, allowedTables: ['orders'] });

async function execute(allowWrite, plan) {
  const runtime = new OperatorRuntime({
    state: 'isolated',
    authorizer: {
      async authorize({ capability }) {
        if (capability.risk === 'read') return { decision: 'allow' };
        return { decision: allowWrite ? 'allow' : 'deny' };
      },
    },
  });
  runtime.use(createSqliteModule(provider));
  try {
    return await runtime.executePlan(plan);
  } finally {
    await runtime.dispose();
  }
}

try {
  const read = await execute(false, {
    version: '1.0',
    steps: [{ id: 'select', capability: 'sqlite.rows.select', input: { table: 'orders', limit: 10 } }],
  });
  assert.equal(read.status, 'completed', read.error);
  assert.equal(read.steps[0].result.rows.length, 1);

  const denied = await execute(false, {
    version: '1.0',
    steps: [{
      id: 'insert',
      capability: 'sqlite.rows.insert',
      input: { table: 'orders', values: { id: '2', item: 'Maps' } },
    }],
  });
  assert.notEqual(denied.status, 'completed');

  const allowed = await execute(true, {
    version: '1.0',
    steps: [{
      id: 'insert',
      capability: 'sqlite.rows.insert',
      input: { table: 'orders', values: { id: '2', item: 'Maps' } },
    }],
  });
  assert.equal(allowed.status, 'completed', allowed.error);

  const after = await execute(false, {
    version: '1.0',
    steps: [{ id: 'select', capability: 'sqlite.rows.select', input: { table: 'orders', limit: 10 } }],
  });
  assert.equal(after.steps[0].result.rows.length, 2);
  console.log(JSON.stringify({
    read: read.status,
    denied: denied.status,
    allowed: allowed.status,
    rows: after.steps[0].result.rows.length,
  }));
} finally {
  provider.close();
  await rm(dir, { recursive: true, force: true });
}
