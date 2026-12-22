// Package-owned qualification for PostgreSQL configuration boundaries.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { test } from 'node:test';

const requireFromRoot = createRequire(resolve(process.cwd(), 'package.json'));
const { createPostgresPersistence, createPostgresApprovalStore } = requireFromRoot('./packages/runtime-postgres/index.js') as {
  createPostgresPersistence(options: Record<string, unknown>): unknown;
  createPostgresApprovalStore(persistence: Record<string, unknown>): any;
};

test('PostgreSQL persistence rejects unsafe configuration before allocation', () => {
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 0, database: 'x', user: 'u', password: '' }), /port/);
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 5432, database: '', user: 'u', password: '' }), /database/);
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 5432, database: 'x', user: 'u', password: '', timeoutMs: 0 }), /timeout/);
  assert.throws(() => createPostgresPersistence({ host: 'db', port: 5432, database: 'x', user: 'u' }), /password/);
});

test('PostgreSQL persistence uses only the explicit password decision', () => {
  let seen: Record<string, unknown> | undefined;
  createPostgresPersistence({
    host: 'db', port: 5432, database: 'x', user: 'u', password: '',
    poolFactory: class {
      constructor(options: Record<string, unknown>) { seen = options; }
      async query() { return { rows: [] }; }
      async connect() { return { query: async () => ({ rows: [] }), release() {} }; }
      async end() {}
    },
  });
  assert.equal(typeof seen?.password, 'function');
  assert.equal((seen?.password as () => string)(), '');
  assert.equal(seen?.host, 'db');
  assert.equal(seen?.user, 'u');
});

test('PostgreSQL approval store exposes durable-manager atomic consume seam', async () => {
  const calls: string[] = [];
  const record = { approvalId: 'a', operationDigest: 'op', callerSubject: 'caller', policyDigest: 'policy' };
  const store = createPostgresApprovalStore({
    async putApproval(value: unknown) { calls.push(`put:${(value as typeof record).approvalId}`); },
    async getApproval(id: string) { calls.push(`get:${id}`); return record; },
    async consumeApproval(...values: string[]) { calls.push(`consume:${values.join(':')}`); return { ...record, state: 'consumed' }; },
  });
  await store.create(record);
  assert.deepEqual(await store.get('a'), record);
  await store.update({ ...record, state: 'revoked' });
  assert.deepEqual(await store.consume(record), { ...record, state: 'consumed' });
  assert.deepEqual(calls, ['put:a', 'get:a', 'put:a', 'consume:a:op:caller:policy']);
});
