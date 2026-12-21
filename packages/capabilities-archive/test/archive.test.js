'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { zipSync, strToU8, unzipSync, strFromU8 } = require('fflate');
const { OperatorRuntime } = require('../../../dist/index.js');
const { createArchiveModule } = require('../index.js');
const plan = entries => ({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.createText', input: { entries } }] });
test('bounded ZIP creation has accurate contract and readable text entries', async () => {
  const moduleDefinition = createArchiveModule();
  assert.deepEqual(moduleDefinition.manifest.capabilities, ['archive.zip.createText', 'archive.zip.extractText', 'archive.zip.inspectText', 'archive.zip.extractFiles']);
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  host.use(moduleDefinition);
  const job = await host.executePlan(plan([{ path: 'reports/a.txt', text: 'Hello' }]));
  assert.equal(job.status, 'completed');
  const files = unzipSync(Buffer.from(job.result.zipBase64, 'base64'));
  assert.equal(strFromU8(files['reports/a.txt']), 'Hello');
  const extracted = await host.executePlan({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.extractText', input: job.result }] });
  assert.deepEqual(extracted.result, { entries: [{ path: 'reports/a.txt', text: 'Hello' }] });
  const inspected = await host.executePlan({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.inspectText', input: job.result }] });
  assert.deepEqual(inspected.result, { entries: [{ path: 'reports/a.txt', byteLength: 5, characterLength: 5 }] });
  for (const entries of [
    [{ path: '../escape', text: 'x' }], [{ path: '/absolute', text: 'x' }],
    [{ path: 'a\\b', text: 'x' }], [{ path: 'same', text: 'a' }, { path: 'same', text: 'b' }],
  ]) assert.equal((await host.executePlan(plan(entries))).status, 'failed');
  await host.dispose();
});

test('filesystem extraction writes bounded binary files, reports partial effects and rejects hostile paths', async t => {
  const base = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-archive-extract-'));
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const root = path.join(base, 'root');
  const outside = path.join(base, 'outside');
  await fs.mkdir(root); await fs.mkdir(outside);
  await fs.mkdir(path.join(root, 'destination'));
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  host.use(createArchiveModule({ root }));
  const run = files => host.executePlan({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.extractFiles',
    input: { destination: 'destination', zipBase64: Buffer.from(files).toString('base64') } }] });
  const binary = Buffer.from([0, 255, 1, 128]);
  const created = await run(zipSync({ 'nested/data.bin': binary }));
  assert.equal(created.status, 'completed');
  assert.deepEqual(created.result.createdFiles, ['nested/data.bin']);
  assert.deepEqual(await fs.readFile(path.join(root, 'destination/nested/data.bin')), binary);
  const partial = await run(zipSync({ 'first.txt': strToU8('first'), 'nested/data.bin': strToU8('overwrite') }));
  assert.equal(partial.status, 'completed');
  assert.equal(partial.result.status, 'partial');
  assert.deepEqual(partial.result.createdFiles, ['first.txt']);
  assert.equal((await fs.readFile(path.join(root, 'destination/nested/data.bin'))).equals(binary), true);
  await fs.symlink(outside, path.join(root, 'destination/link'));
  for (const files of [
    zipSync({ '../escape': strToU8('x') }),
    zipSync({ '/absolute': strToU8('x') }),
    zipSync({ 'link/escape': strToU8('x') }),
    zipSync({ 'bomb': strToU8('x'.repeat(1000001)) }),
  ]) assert.equal((await run(files)).status, 'failed');
  const crc = Buffer.from(zipSync({ 'crc.bin': binary }));
  crc[30 + 'crc.bin'.length] ^= 1;
  assert.equal((await run(crc)).status, 'failed');
  const symbolic = Buffer.from(zipSync({ 'symbolic': strToU8('target') }));
  const central = symbolic.indexOf(Buffer.from([0x50, 0x4B, 0x01, 0x02]));
  symbolic.writeUInt16LE((3 << 8) | 20, central + 4);
  symbolic.writeUInt32LE((0o120777 << 16) >>> 0, central + 38);
  assert.equal((await run(symbolic)).status, 'failed');
  const link = await run(zipSync({ 'link/escape': strToU8('x') }));
  assert.equal(link.status, 'failed');
  await assert.rejects(() => fs.stat(path.join(outside, 'escape')));
  await fs.mkdir(path.join(root, 'destination/race'));
  const originalOpen = fs.open;
  let moved = false;
  try {
    fs.open = async (...args) => {
      const handle = await originalOpen(...args);
      if (!moved && String(args[0]).endsWith('/race')) {
        moved = true;
        await fs.rename(path.join(root, 'destination/race'), path.join(outside, 'moved'));
      }
      return handle;
    };
    assert.equal((await run(zipSync({ 'race/escape': strToU8('x') }))).status, 'failed');
  } finally { fs.open = originalOpen; }
  await assert.rejects(() => fs.stat(path.join(outside, 'moved/escape')));
  try {
    fs.open = async (...args) => {
      const handle = await originalOpen(...args);
      if (String(args[0]).endsWith('/disk.txt')) {
        handle.writeFile = async bytes => {
          await handle.write(bytes.subarray(0, 1));
          throw Object.assign(new Error('disk full'), { code: 'ENOSPC' });
        };
      }
      return handle;
    };
    const disk = await run(zipSync({ 'before.txt': strToU8('before'), 'disk.txt': strToU8('disk') }));
    assert.equal(disk.result.status, 'partial');
    assert.deepEqual(disk.result.createdFiles, ['before.txt']);
  } finally { fs.open = originalOpen; }
  await assert.rejects(() => fs.stat(path.join(root, 'destination/disk.txt')));
  await host.dispose();
  const denied = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  denied.use(createArchiveModule({ root }));
  const deniedResult = await denied.executePlan({ version: '1.0', steps: [{ id: 'one', capability: 'archive.zip.extractFiles',
    input: { destination: 'destination', zipBase64: Buffer.from(zipSync({ 'denied.txt': strToU8('x') })).toString('base64') } }] });
  assert.equal(deniedResult.status, 'failed');
  await assert.rejects(() => fs.stat(path.join(root, 'destination/denied.txt')));
  await denied.dispose();
});
test('ZIP extraction rejects bombs, dishonest sizes, traversal, links and malformed structures', async () => {
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  host.use(createArchiveModule());
  const extract = bytes => host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'archive.zip.extractText', input: { zipBase64: Buffer.from(bytes).toString('base64') } }] });
  const assertRejected = async bytes => {
    const job = await extract(bytes);
    assert.equal(job.status, 'failed');
    assert.equal(job.steps[0].result, undefined);
  };
  await assertRejected(zipSync({ '../escape': strToU8('x') }));
  await assertRejected(zipSync({ bomb: strToU8('x'.repeat(750001)) }));
  const compressedBomb = zipSync({ bomb: strToU8('x'.repeat(700000)) });
  const compressedJob = await extract(compressedBomb);
  assert.equal(compressedJob.status, 'failed');
  assert.match(compressedJob.error, /compression ratio limit/);
  const inspectedBomb = await host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'archive.zip.inspectText', input: { zipBase64: Buffer.from(compressedBomb).toString('base64') } }] });
  assert.equal(inspectedBomb.status, 'failed');
  const dishonest = Buffer.from(zipSync({ bomb: strToU8('x'.repeat(200000)) }));
  const central = dishonest.indexOf(Buffer.from([0x50, 0x4B, 0x01, 0x02]));
  assert.ok(central > 0);
  dishonest.writeUInt32LE(1, 22);
  dishonest.writeUInt32LE(1, central + 24);
  await assertRejected(dishonest);
  const link = Buffer.from(zipSync({ 'link.txt': strToU8('x') }));
  const linkCentral = link.indexOf(Buffer.from([0x50, 0x4B, 0x01, 0x02]));
  link.writeUInt16LE((3 << 8) | 20, linkCentral + 4);
  link.writeUInt32LE((0o120777 << 16) >>> 0, linkCentral + 38);
  await assertRejected(link);
  const ordinary = Buffer.from(zipSync({ 'a.txt': strToU8('x') }));
  await assertRejected(ordinary.subarray(0, ordinary.length - 1));
  const corrupt = Buffer.from(ordinary);
  corrupt[30 + 'a.txt'.length] ^= 1;
  await assertRejected(corrupt);
  await host.dispose();
});
test('invalid input and denial do not start ZIP creation', async () => {
  const host = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'deny' }; } } });
  host.use(createArchiveModule());
  await assert.rejects(() => host.executePlan(plan([{ path: '', text: 'x' }])));
  const job = await host.executePlan(plan([{ path: 'a', text: 'x' }]));
  assert.notEqual(job.status, 'completed');
  assert.equal(job.events.some(event => event.type === 'capability.started'), false);
  await assert.rejects(() => host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'archive.zip.extractText', input: { zipBase64: '' } }] }));
  const deniedExtract = await host.executePlan({ version: '1.0', steps: [{ id: 'one',
    capability: 'archive.zip.extractText', input: { zipBase64: 'eA==' } }] });
  assert.equal(deniedExtract.status, 'failed');
  assert.equal(deniedExtract.events.some(event => event.type === 'capability.started'), false);
  await host.dispose();
});

test('cancelled extraction settles late work and retains an earlier file', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-archive-cancel-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize() { return { decision: 'allow' }; } } });
  runtime.use(createArchiveModule({ root }));
  let entered;
  let release;
  let settled;
  const started = new Promise(resolve => { entered = resolve; });
  const pending = new Promise(resolve => { release = resolve; });
  const finished = new Promise(resolve => { settled = resolve; });
  runtime.subscribeLifecycle('*', event => { if (event.type === 'work.settled') settled(); });
  const originalOpen = fs.open;
  fs.open = async (...args) => {
    const handle = await originalOpen(...args);
    if (String(args[0]).endsWith('/second.txt')) {
      const writeFile = handle.writeFile.bind(handle);
      handle.writeFile = async bytes => { entered(); await pending; return writeFile(bytes); };
    }
    return handle;
  };
  const zipBase64 = Buffer.from(zipSync({ 'first.txt': strToU8('first'), 'second.txt': strToU8('second') })).toString('base64');
  const controller = new AbortController();
  try {
    const jobPromise = runtime.executePlan({ version: '1.0', steps: [{ id: 'one',
      capability: 'archive.zip.extractFiles', input: { zipBase64, destination: '.' } }] }, { signal: controller.signal });
    await started;
    controller.abort();
    const job = await jobPromise;
    assert.equal(job.status, 'failed');
    assert.equal(job.outcome, 'inconclusive');
    release();
    await finished;
    assert.equal(await fs.readFile(path.join(root, 'first.txt'), 'utf8'), 'first');
    await assert.rejects(() => fs.stat(path.join(root, 'second.txt')));
  } finally {
    release?.();
    fs.open = originalOpen;
    await runtime.dispose();
  }
});
