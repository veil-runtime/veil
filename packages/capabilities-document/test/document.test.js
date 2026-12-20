'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { unzipSync, strFromU8 } = require('fflate');
const { createDocumentModule } = require('../index.js');

function host(authorizer = { async authorize() { return { decision: 'allow' }; } }) {
  const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
  runtime.use(createDocumentModule());
  return runtime;
}
const run = (runtime, capability, input) => runtime.executePlan({ version: '1.0', steps: [{ id: 'one', capability, input }] });

test('manifest, catalogue and canonical contracts match', () => {
  const moduleDefinition = createDocumentModule();
  assert.deepEqual(moduleDefinition.manifest.capabilities, moduleDefinition.capabilities.map(item => item.name));
  assert.deepEqual(require('../catalogue.json').capabilities.map(item => item.name), moduleDefinition.manifest.capabilities);
  assert.ok(moduleDefinition.capabilities.every(item => item.inputJsonSchema && item.outputJsonSchema));
});

test('Markdown, HTML, template and PDF generation are bounded and deterministic', async () => {
  const runtime = host();
  assert.deepEqual((await run(runtime, 'document.markdown.table', { headers: ['A|B'], rows: [['x\ny']] })).result,
    { markdown: '| A\\|B |\n| --- |\n| x<br>y |\n' });
  const html = (await run(runtime, 'document.html.report', { title: '<t>', sections: [{ heading: 'A&B', body: '"quoted"' }] })).result.html;
  assert.match(html, /&lt;t&gt;/);
  assert.match(html, /A&amp;B/);
  assert.equal(html.includes('<t>'), false);
  assert.deepEqual((await run(runtime, 'document.template.render', { template: 'Hello {{name}}', variables: { name: 'Alice' } })).result,
    { text: 'Hello Alice' });
  assert.equal((await run(runtime, 'document.template.render', { template: 'Hello {{missing}}', variables: {} })).status, 'failed');
  const encoded = (await run(runtime, 'document.pdf.asciiText', { lines: ['Hello (PDF)'] })).result.pdfBase64;
  const pdf = Buffer.from(encoded, 'base64').toString('ascii');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('(Hello \\(PDF\\)) Tj'));
  assert.match(pdf, /startxref\n\d+\n%%EOF/);
  assert.equal((await run(runtime, 'document.pdf.asciiText', { lines: ['é'] })).status, 'failed');
  assert.equal((await run(runtime, 'document.markdown.table', { headers: ['A'], rows: [['x', 'y']] })).status, 'failed');
  const workbook = (await run(runtime, 'document.xlsx.generateStrings', {
    headers: ['Name', 'Value'], rows: [['Ada', '=1+1'], ['O’Neil', '😀 & <x>']],
  })).result.xlsxBase64;
  const files = unzipSync(Buffer.from(workbook, 'base64'));
  assert.deepEqual(Object.keys(files).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml']);
  const sheet = strFromU8(files['xl/worksheets/sheet1.xml']);
  assert.match(sheet, /t="inlineStr"/);
  assert.match(sheet, /<t xml:space="preserve">=1\+1<\/t>/);
  assert.match(sheet, /😀 &amp; &lt;x&gt;/);
  assert.equal((await run(runtime, 'document.xlsx.generateStrings', { headers: ['A'], rows: [['x', 'y']] })).status, 'failed');
  assert.equal((await run(runtime, 'document.xlsx.generateStrings', { headers: ['A'], rows: [['\u0001']] })).status, 'failed');
  await runtime.dispose();
});

test('invalid canonical input and denied work never execute', async () => {
  let calls = 0;
  const runtime = host({ async authorize() { calls++; return { decision: 'deny' }; } });
  await assert.rejects(() => run(runtime, 'document.markdown.table', { headers: [] }));
  assert.equal(calls, 0);
  assert.notEqual((await run(runtime, 'document.markdown.table', { headers: ['A'], rows: [] })).status, 'completed');
  assert.equal(calls, 1);
  await runtime.dispose();
});
