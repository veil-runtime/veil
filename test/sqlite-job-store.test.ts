import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join, relative } from 'node:path';
import { tmpdir } from 'node:os';
import { test, type TestContext } from 'node:test';
import Database from 'better-sqlite3';
import { SQLiteJobStore } from '../src/providers/storage/sqlite-job-store.js';
import type { Job } from '../src/runtime/jobs/job.js';

function directory(t: TestContext): string {
  const root = fs.mkdtempSync(join(tmpdir(), 'veil-sqlite-init-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  return root;
}

function open(t: TestContext, path: string): SQLiteJobStore {
  const store = new SQLiteJobStore(path);
  // The store has no lifecycle method; close only this fixture-owned connection.
  t.after(() => (store as unknown as { db: Database.Database }).db.close());
  return store;
}

const job: Job = {
  id: 'retained', goal: 'retain existing data', status: 'created',
  createdAt: '2026-12-02T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z',
  steps: [], events: [],
};

for (const relativePath of [false, true]) {
  test(`fresh nested ${relativePath ? 'relative' : 'absolute'} database path initializes and persists`, async t => {
    const absolute = join(directory(t), 'new', 'nested', 'jobs.db');
    const store = open(t, relativePath ? relative(process.cwd(), absolute) : absolute);
    await store.create(job);
    assert.deepEqual(await store.get(job.id), job);
    await store.update({ ...job, status: 'completed', outcome: 'success' });
    assert.equal((await store.list())[0].status, 'completed');
    assert.ok(fs.statSync(absolute).isFile());
  });
}

test('reopening an existing database preserves jobs, unrelated schema and schema version', async t => {
  const path = join(directory(t), 'existing.db');
  const first = open(t, path);
  await first.create(job);
  const seed = new Database(path);
  seed.exec('CREATE TABLE retained (value TEXT); INSERT INTO retained VALUES (\'keep\'); PRAGMA user_version = 7');
  seed.close();
  const reopened = open(t, path);
  assert.deepEqual(await reopened.get(job.id), job);
  const inspect = new Database(path);
  try {
    assert.deepEqual(inspect.prepare('SELECT value FROM retained').get(), { value: 'keep' });
    assert.equal(inspect.pragma('user_version', { simple: true }), 7);
  } finally { inspect.close(); }
});

for (const path of [':memory:', '']) {
  test(`SQLite special path ${JSON.stringify(path)} does not create directories`, async t => {
    const mkdir = t.mock.method(fs, 'mkdirSync', () => { throw new Error('unexpected mkdir'); });
    const store = open(t, path);
    await store.create(job);
    assert.deepEqual(await store.get(job.id), job);
    assert.equal(mkdir.mock.callCount(), 0);
  });
}

test('invalid parent and directory-as-database paths identify the target and preserve existing files', t => {
  const root = directory(t);
  const parent = join(root, 'file');
  fs.writeFileSync(parent, 'preserve');
  for (const path of [join(parent, 'jobs.db'), root]) {
    assert.throws(() => new SQLiteJobStore(path), error => {
      assert.ok(error instanceof Error);
      assert.ok(error.message.includes(JSON.stringify(path)));
      assert.match(error.message, /path and directory\/file permissions/);
      assert.ok(error.cause instanceof Error);
      return true;
    });
  }
  assert.equal(fs.readFileSync(parent, 'utf8'), 'preserve');
});

test('permission failure includes the original EACCES cause and path', t => {
  const path = join(directory(t), 'restricted', 'jobs.db');
  const cause = Object.assign(new Error('EACCES: permission denied, mkdir'), { code: 'EACCES' });
  t.mock.method(fs, 'mkdirSync', () => { throw cause; });
  assert.throws(() => new SQLiteJobStore(path), error => {
    assert.ok(error instanceof Error);
    assert.equal(error.cause, cause);
    assert.ok(error.message.includes(JSON.stringify(path)));
    assert.match(error.message, /EACCES.*permissions/);
    return true;
  });
});

test('corrupt existing database is rejected without replacing its contents', t => {
  const path = join(directory(t), 'corrupt.db');
  fs.writeFileSync(path, 'not a SQLite database');
  assert.throws(() => new SQLiteJobStore(path), /Unable to initialize SQLite job store.*not a database/);
  assert.equal(fs.readFileSync(path, 'utf8'), 'not a SQLite database');
});

test('schema failure closes the new connection and retains the primary error even if close fails', t => {
  const cause = new Error('SQLITE_READONLY: attempt to write a readonly database');
  const close = Database.prototype.close;
  let closed = 0;
  t.mock.method(Database.prototype, 'exec', () => { throw cause; });
  t.mock.method(Database.prototype, 'close', function(this: Database.Database) {
    close.call(this);
    closed++;
    throw new Error('cleanup failure');
  });
  assert.throws(() => new SQLiteJobStore(':memory:'), error => {
    assert.ok(error instanceof Error);
    assert.equal(error.cause, cause);
    assert.match(error.message, /SQLITE_READONLY.*permissions/);
    return true;
  });
  assert.equal(closed, 1);
});
