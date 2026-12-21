import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createPostgresPersistence } = requireFromRoot('./packages/runtime-postgres/index.js') as {
  createPostgresPersistence(options: Record<string, unknown>): unknown;
};

test('PostgreSQL persistence rejects unsafe configuration before allocation', () => {
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 0, database: 'x', user: 'u' }), /port/);
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 5432, database: '', user: 'u' }), /database/);
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 5432, database: 'x', user: 'u', timeoutMs: 0 }), /timeout/);
});
