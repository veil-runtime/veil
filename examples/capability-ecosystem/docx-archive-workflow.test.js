'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const nativeFs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../dist/index.js');
const { createDocumentModule } = require('../../packages/capabilities-document');
const { createArchiveModule } = require('../../packages/capabilities-archive');

(process.platform === 'linux' ? test : test.skip)('ordinary DOCX text flows through governed ZIP creation and scoped extraction', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'veil-docx-archive-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const docxBase64 = nativeFs.readFileSync(path.join(__dirname,
    '../../packages/capabilities-document/test/fixtures/docx-library.docx')).toString('base64');
  const plan = { version: '2.0', steps: [
    { id: 'read', capability: 'document.docx.extractText', input: { docxBase64 } },
    { id: 'zip', capability: 'archive.zip.createText', input: { entries: [
      { path: 'report.txt', text: { $ref: 'steps.read.result.text' } },
    ] } },
    { id: 'write', capability: 'archive.zip.extractFiles', input: {
      zipBase64: { $ref: 'steps.zip.result.zipBase64' }, destination: '.',
    } },
  ] };
  for (const allowWrite of [false, true]) {
    const runtime = new OperatorRuntime({ state: 'isolated', planVersions: ['2.0'], authorizer: {
      async authorize({ capability }) {
        return { decision: capability.name === 'archive.zip.extractFiles' && !allowWrite ? 'deny' : 'allow' };
      },
    } });
    try {
      runtime.use(createDocumentModule());
      runtime.use(createArchiveModule({ root }));
      const job = await runtime.executePlan(plan);
      assert.equal(job.status, allowWrite ? 'completed' : 'failed');
      assert.match(job.steps[0].result.text, /Independent report/);
      assert.equal(job.events.some(event => event.type === 'capability.started' &&
        event.data?.capability === 'archive.zip.extractFiles'), allowWrite);
      if (allowWrite) {
        assert.equal(job.steps[2].result.status, 'completed');
        assert.match(await fs.readFile(path.join(root, 'report.txt'), 'utf8'), /Independent report/);
      } else await assert.rejects(() => fs.stat(path.join(root, 'report.txt')));
    } finally { await runtime.dispose(); }
  }
});
