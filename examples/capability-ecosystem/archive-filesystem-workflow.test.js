'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { zipSync, strToU8 } = require('../../packages/capabilities-archive/node_modules/fflate');
const { OperatorRuntime } = require('../../dist/index.js');
const { createArchiveModule } = require('../../packages/capabilities-archive');
const { createFilesystemModule } = require('../../packages/capabilities-filesystem');

const plan = (capability, input) => ({ version: '1.0', steps: [{ id: 'one', capability, input }] });
async function extract(runtime, zipBase64) {
  const job = await runtime.executePlan(plan('archive.zip.extractText', { zipBase64 }));
  return job.status === 'completed' ? job.result.entries : null;
}
async function writeEntries(runtime, entries) {
  return runtime.executePlan({ version: '1.0', steps: entries.map((entry, index) => ({
    id: `file${index}`, capability: 'file.createText', input: { path: entry.path, content: entry.text },
  })) });
}
(process.platform === 'linux' ? test : test.skip)('strict text ZIP entries use governed scoped writes and expose partial failures', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-archive-files-'));
  const outside = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-archive-outside-'));
  t.after(async () => { await fs.rm(root, { recursive: true, force: true }); await fs.rm(outside, { recursive: true, force: true }); });
  await fs.mkdir(path.join(root, 'sub'));
  const makeRuntime = allowWrites => {
    const runtime = new OperatorRuntime({ state: 'isolated', authorizer: { async authorize({ capability }) {
      return { decision: capability.name === 'file.createText' && !allowWrites ? 'deny' : 'allow' };
    } } });
    runtime.use(createArchiveModule());
    runtime.use(createFilesystemModule({ root }));
    return runtime;
  };
  const zipBase64 = Buffer.from(zipSync({ 'first.txt': strToU8('first'), 'sub/second.txt': strToU8('second') },
    { level: 1 })).toString('base64');
  const denied = makeRuntime(false);
  try {
    const entries = await extract(denied, zipBase64);
    assert.deepEqual(entries.map(entry => entry.path), ['first.txt', 'sub/second.txt']);
    const job = await writeEntries(denied, entries);
    assert.equal(job.status, 'failed');
    assert.equal(job.events.some(event => event.type === 'capability.started' &&
      event.data?.capability === 'file.createText'), false);
    await assert.rejects(() => fs.stat(path.join(root, 'first.txt')), { code: 'ENOENT' });
  } finally { await denied.dispose(); }
  const allowed = makeRuntime(true);
  try {
    const entries = await extract(allowed, zipBase64);
    const success = await writeEntries(allowed, entries);
    assert.equal(success.status, 'completed');
    assert.equal(await fs.readFile(path.join(root, 'first.txt'), 'utf8'), 'first');
    assert.equal(await fs.readFile(path.join(root, 'sub/second.txt'), 'utf8'), 'second');
    const hostile = Buffer.from(zipSync({ '../escape.txt': strToU8('bad') })).toString('base64');
    assert.equal(await extract(allowed, hostile), null);
    await assert.rejects(() => fs.stat(path.join(outside, 'escape.txt')), { code: 'ENOENT' });
    await fs.symlink(path.join(outside, 'target.txt'), path.join(root, 'link.txt'));
    const collided = await writeEntries(allowed, [{ path: 'sub/new.txt', text: 'new' },
      { path: 'link.txt', text: 'blocked' }]);
    assert.equal(collided.status, 'failed');
    assert.equal(collided.steps[0].status, 'completed');
    assert.equal(collided.steps[1].status, 'failed');
    assert.equal(await fs.readFile(path.join(root, 'sub/new.txt'), 'utf8'), 'new');
    await assert.rejects(() => fs.stat(path.join(outside, 'target.txt')), { code: 'ENOENT' });
  } finally { await allowed.dispose(); }
});
