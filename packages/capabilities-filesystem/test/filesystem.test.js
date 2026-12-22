'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const nativeFs = require('node:fs');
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
  assert.deepEqual((await run(runtime, 'directory.list', { path: '.' })).result.entries.map(entry => entry.name).sort(),
    ['copy.txt', 'new.txt', 'safe.txt', 'sub']);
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
  assert.equal((await run(runtime, 'directory.list', { path: '..' })).status, 'failed');
  assert.equal((await run(runtime, 'directory.list', { path: '/etc' })).status, 'failed');
  assert.equal((await run(runtime, 'file.readText', { path: '.' })).status, 'failed');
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

test('every filesystem operation settles late work, closes handles and contains cancellation', async t => {
  const { root } = await fixture(t);
  const cases = [
    ['file.readText', { path: 'safe.txt' }],
    ['file.metadata', { path: 'safe.txt' }],
    ['file.hashSha256', { path: 'safe.txt' }],
    ['file.createText', { path: 'cancel-create.txt', content: 'written before cancellation' }],
    ['file.copy', { source: 'safe.txt', destination: 'cancel-copy.txt' }],
    ['directory.list', { path: 'sub' }],
  ];
  const originalOpen = fs.open;
  for (const [capability, input] of cases) for (const termination of ['cancel', 'deadline']) {
    let entered;
    let release;
    let heldRead = false;
    let opened = 0;
    let closed = 0;
    const started = new Promise(resolve => { entered = resolve; });
    const pending = new Promise(resolve => { release = resolve; });
    const writeOperation = capability === 'file.createText' || capability === 'file.copy';
    const runtime = new OperatorRuntime({ state: 'isolated', maxActiveExecutions: 1,
      authorizer: { async authorize() { return { decision: 'allow' }; } },
    });
    const lifecycle = [];
    let settle;
    let rejectSettlement;
    const workSettled = new Promise((resolve, reject) => {
      settle = resolve;
      rejectSettlement = reject;
    });
    runtime.subscribeLifecycle('*', event => {
      lifecycle.push(event);
      if (event.type === 'work.settled') settle();
    });
    runtime.use(createFilesystemModule({ root }));
    fs.open = async (...args) => {
      const handle = await originalOpen(...args);
      opened++;
      const close = handle.close.bind(handle);
      handle.close = async () => { closed++; return close(); };
      if (writeOperation && (args[1] & nativeFs.constants.O_WRONLY)) {
        const writeFile = handle.writeFile.bind(handle);
        handle.writeFile = async bytes => { await writeFile(bytes); entered(); await pending; };
      } else if (!writeOperation && !heldRead) {
        heldRead = true;
        entered();
        await pending;
      }
      return handle;
    };
    const controller = new AbortController();
    const plan = { version: '1.0', steps: [{ id: 'one', capability, input }] };
    try {
      const jobPromise = runtime.executePlan(plan, termination === 'cancel'
        ? { signal: controller.signal } : { timeoutMs: 250 });
      await started;
      if (termination === 'cancel') controller.abort();
      const job = await jobPromise;
      assert.equal(job.status, 'failed', `${capability}: ${termination}`);
      assert.equal(job.outcome, 'inconclusive');
      assert.equal(job.error, termination === 'cancel' ? 'Execution cancelled' : 'Execution deadline exceeded');
      assert.equal(job.result, undefined);
      assert.equal(job.steps[0].result, undefined);
      assert.equal(job.events.some(event => event.type === 'capability.completed'), false);
      assert.ok(lifecycle.some(event => event.type === 'execution.unsettled' && event.jobId === job.id));
      assert.throws(() => runtime.dispose(), /active work/);
      await assert.rejects(() => runtime.executePlan(plan), /capacity/);
      const snapshot = JSON.stringify(job);
      release();
      // Measure late settlement after release, not scheduling time before the held I/O starts.
      const timer = setTimeout(() => rejectSettlement(new Error(`${capability}: late work did not settle`)), 2000);
      try { await workSettled; }
      finally { clearTimeout(timer); }
      assert.equal(JSON.stringify(job), snapshot);
      assert.ok(lifecycle.some(event => event.type === 'work.settled' && event.jobId === job.id));
      assert.equal(opened, closed, capability);
      if (writeOperation) await assert.rejects(() => fs.stat(path.join(root, input.path ?? input.destination)));
      runtime.dispose();
    } finally {
      release();
      fs.open = originalOpen;
    }
  }
  assert.equal(await fs.readFile(path.join(root, 'safe.txt'), 'utf8'), 'inside');
});
