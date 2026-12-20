'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createFilesystemModule } = require('../index.js');

async function fixture(t) {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-fs-package-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const root = path.join(base, 'root');
  const outside = path.join(base, 'outside');
  await fs.mkdir(root); await fs.mkdir(outside); await fs.mkdir(path.join(root, 'sub'));
  await fs.writeFile(path.join(root, 'safe.txt'), 'inside');
  await fs.writeFile(path.join(outside, 'secret.txt'), 'outside');
  return { root, outside };
}
function host(root, authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
  runtime.use(createFilesystemModule({ root }));
  return runtime;
}
async function run(runtime, capability, input) {
  return runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });
}

test('package contract, read, metadata, hash and create only write', async t => {
  const { root } = await fixture(t);
  const moduleDefinition = createFilesystemModule({ root });
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  const runtime = host(root);
  assert.deepEqual((await run(runtime, 'file.readText', { path: 'safe.txt' })).result, { content: 'inside' });
  assert.equal((await run(runtime, 'file.metadata', { path: 'safe.txt' })).result.size, 6);
  assert.match((await run(runtime, 'file.hashSha256', { path: 'safe.txt' })).result.sha256, /^[a-f0-9]{64}$/);
  assert.deepEqual((await run(runtime, 'file.createText', { path: 'new.txt', content: 'new' })).result, { bytesWritten: 3 });
  assert.equal(await fs.readFile(path.join(root, 'new.txt'), 'utf8'), 'new');
  assert.equal((await run(runtime, 'file.createText', { path: 'new.txt', content: 'overwrite' })).status, 'failed');
  assert.equal(await fs.readFile(path.join(root, 'new.txt'), 'utf8'), 'new');
  assert.deepEqual((await run(runtime, 'file.copy', { source: 'safe.txt', destination: 'copy.txt' })).result, { bytesCopied: 6 });
  assert.equal(await fs.readFile(path.join(root, 'copy.txt'), 'utf8'), 'inside');
  assert.equal((await run(runtime, 'file.copy', { source: 'safe.txt', destination: 'copy.txt' })).status, 'failed');
  assert.deepEqual((await run(runtime, 'directory.list', { path: 'sub' })).result, { entries: [] });
  await runtime.dispose();
});

test('traversal, links, hard links, oversized files and bad configuration fail', async t => {
  const { root, outside } = await fixture(t);
  assert.throws(() => createFilesystemModule({ root: 'relative' }));
  await fs.symlink(path.join(outside, 'secret.txt'), path.join(root, 'link'));
  await fs.symlink(outside, path.join(root, 'dirlink'));
  await fs.link(path.join(outside, 'secret.txt'), path.join(root, 'hard'));
  const runtime = host(root);
  for (const candidate of ['../outside/secret.txt', '/etc/passwd', 'link', 'dirlink/secret.txt', 'hard']) {
    assert.equal((await run(runtime, 'file.readText', { path: candidate })).status, 'failed');
  }
  await fs.writeFile(path.join(root, 'large'), Buffer.alloc(200001));
  assert.equal((await run(runtime, 'file.readText', { path: 'large' })).status, 'failed');
  for (const candidate of ['link', 'hard', '../outside/secret.txt']) {
    assert.equal((await run(runtime, 'file.copy', { source: candidate, destination: 'bad-copy' })).status, 'failed');
  }
  assert.equal((await run(runtime, 'file.copy', { source: 'safe.txt', destination: '../outside/copied' })).status, 'failed');
  assert.equal((await run(runtime, 'directory.list', { path: 'dirlink' })).status, 'failed');
  assert.equal((await run(runtime, 'directory.list', { path: 'safe.txt' })).status, 'failed');
  await runtime.dispose();
});

test('denial and invalid input prevent file creation', async t => {
  const { root } = await fixture(t);
  let calls = 0;
  const runtime = host(root, { async authorize() { calls++; return { decision: 'deny' }; } });
  await assert.rejects(() => run(runtime, 'file.createText', { path: '', content: 'bad' }));
  assert.equal(calls, 0);
  assert.notEqual((await run(runtime, 'file.createText', { path: 'denied', content: 'bad' })).status, 'completed');
  await assert.rejects(() => fs.stat(path.join(root, 'denied')));
  await runtime.dispose();
});

test('all filesystem operations fail without result on local dependency errors', async t => {
  const { root } = await fixture(t);
  const runtime = host(root);
  const cases = [
    ['file.readText', { path: 'missing.txt' }],
    ['file.metadata', { path: 'missing.txt' }],
    ['file.hashSha256', { path: 'missing.txt' }],
    ['file.createText', { path: 'safe.txt', content: 'must not overwrite' }],
    ['file.copy', { source: 'missing.txt', destination: 'partial.txt' }],
    ['directory.list', { path: 'missing-directory' }],
  ];
  for (const [capability, input] of cases) {
    const job = await run(runtime, capability, input);
    assert.equal(job.status, 'failed', capability);
    assert.equal(job.steps[0].result, undefined);
  }
  assert.equal(await fs.readFile(path.join(root, 'safe.txt'), 'utf8'), 'inside');
  await assert.rejects(() => fs.stat(path.join(root, 'partial.txt')));
  const oversizedUtf8 = await run(runtime, 'file.createText', { path: 'oversized.txt', content: 'é'.repeat(100001) });
  assert.equal(oversizedUtf8.status, 'failed');
  await assert.rejects(() => fs.stat(path.join(root, 'oversized.txt')));
  await runtime.dispose();
});
