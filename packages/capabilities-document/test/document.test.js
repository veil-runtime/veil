'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { unzipSync, strFromU8, zipSync, strToU8 } = require('fflate');
const { createDocumentModule } = require('../index.js');

test('independently packed XLSX reads shared strings, numeric cached formula values and multiple sheets', async () => {
  const fixture = require('node:fs').readFileSync(require('node:path').join(__dirname, 'fixtures/python-general.xlsx')).toString('base64');
  const runtime = host();
  const job = await run(runtime, 'document.xlsx.readWorkbook', { xlsxBase64: fixture });
  assert.equal(job.status, 'completed');
  assert.deepEqual(job.result.sheets.map(sheet => sheet.name), ['Sales', 'Totals']);
  assert.deepEqual(job.result.sheets[0].rows[1], [
    { kind: 'number', value: '7' }, { kind: 'number', value: '14' },
  ]);
  await runtime.dispose();
});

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

test('bounded inline-string XLSX reader round-trips literal cells and rejects hostile parts', async () => {
  const runtime = host();
  const workbook = (await run(runtime, 'document.xlsx.generateStrings', {
    headers: ['Name', 'Value'], rows: [['Ada', '=1+1'], ['O’Neil', '😀 & <x>']],
  })).result.xlsxBase64;
  const read = input => run(runtime, 'document.xlsx.readInlineStrings', { xlsxBase64: input });
  assert.deepEqual((await read(workbook)).result, { sheetName: 'Sheet1', headers: ['Name', 'Value'],
    rows: [['Ada', '=1+1'], ['O’Neil', '😀 & <x>']] });
  const pythonZip = fs.readFileSync(path.join(__dirname, 'fixtures/python-inline.xlsx')).toString('base64');
  assert.deepEqual((await read(pythonZip)).result, { sheetName: 'Sheet1', headers: ['Name', 'Kind'], rows: [['Ada', 'book']] });
  const original = Object.fromEntries(Object.entries(unzipSync(Buffer.from(workbook, 'base64')))
    .map(([name, bytes]) => [name, strFromU8(bytes)]));
  const encoded = files => Buffer.from(zipSync(Object.fromEntries(Object.entries(files)
    .map(([name, value]) => [name, strToU8(value)])), { level: 1 })).toString('base64');
  const sheet = original['xl/worksheets/sheet1.xml'];
  const cases = [
    { ...original, 'xl/worksheets/sheet1.xml': sheet.replace('<is><t', '<f>1+1</f><is><t') },
    { ...original, 'xl/worksheets/sheet1.xml': sheet.replace('t="inlineStr"', 't="s"') },
    { ...original, 'xl/worksheets/sheet1.xml': sheet.replace('r="A2"', 'r="C2"') },
    { ...original, 'xl/worksheets/sheet1.xml': sheet.replace('<sheetData>', '<!DOCTYPE sheetData><sheetData>') },
    { ...original, '_rels/.rels': original['_rels/.rels'].replace('Target="xl/workbook.xml"',
      'Target="https://example.com/book" TargetMode="External"') },
    { ...original, 'xl/externalLinks/externalLink1.xml': '<externalLink/>' },
    { ...original, 'xl/worksheets/sheet1.xml': ' '.repeat(700000) },
  ];
  for (const files of cases) assert.equal((await read(encoded(files))).status, 'failed');
  const corruptCrc = Buffer.from(workbook, 'base64');
  const footer = corruptCrc.length - 22;
  const firstCentral = corruptCrc.readUInt32LE(footer + 16);
  const wrongCrc = (corruptCrc.readUInt32LE(14) ^ 1) >>> 0;
  corruptCrc.writeUInt32LE(wrongCrc, 14);
  corruptCrc.writeUInt32LE(wrongCrc, firstCentral + 16);
  assert.equal((await read(corruptCrc.toString('base64'))).status, 'failed');
  assert.equal((await read(workbook.slice(0, -4))).status, 'failed');
  await runtime.dispose();
});

test('bounded ASCII PDF reader extracts only the fixed one-page text subset', async () => {
  const runtime = host();
  const lines = ['Hello (PDF)', 'backslash \\', 'endstream'];
  const written = await run(runtime, 'document.pdf.asciiText', { lines });
  const encoded = written.result.pdfBase64;
  const read = input => run(runtime, 'document.pdf.readAsciiText', { pdfBase64: input });
  assert.deepEqual((await read(encoded)).result, { lines });
  const ascii = Buffer.from(encoded, 'base64').toString('ascii');
  for (const changed of [
    ascii.replace('/F1 12 Tf', '/F1 11 Tf'),
    ascii.replace('xref\n', '/JavaScript\nxref\n'),
    ascii.replace('%%EOF', '%%BROKEN'),
    ascii.replace('(Hello \\(PDF\\)) Tj', '(Hello PDF) Tj'),
  ]) assert.equal((await read(Buffer.from(changed, 'ascii').toString('base64'))).status, 'failed');
  assert.equal((await read(encoded.slice(0, -4))).status, 'failed');
  assert.equal((await read('not base64')).status, 'failed');
  await runtime.dispose();
});

test('strict DOCX reader extracts plain blocks and rejects relationships and active parts', async () => {
  const runtime = host();
  const original = fs.readFileSync(path.join(__dirname, 'fixtures/python-plain.docx')).toString('base64');
  const read = input => run(runtime, 'document.docx.readText', { docxBase64: input });
  assert.deepEqual((await read(original)).result, { blocks: [
    { kind: 'heading', text: 'Report' },
    { kind: 'paragraph', text: 'Ada & Bob' },
    { kind: 'table', text: 'Name\tKind\nAda\tbook' },
  ] });
  const files = Object.fromEntries(Object.entries(unzipSync(Buffer.from(original, 'base64')))
    .map(([name, bytes]) => [name, strFromU8(bytes)]));
  const encoded = parts => Buffer.from(zipSync(Object.fromEntries(Object.entries(parts)
    .map(([name, value]) => [name, strToU8(value)])), { level: 1 })).toString('base64');
  const document = files['word/document.xml'];
  const cases = [
    { ...files, 'word/document.xml': document.replace('<w:body>', '<!DOCTYPE w:body><w:body>') },
    { ...files, 'word/document.xml': document.replace('<w:r>', '<w:object/><w:r>') },
    { ...files, 'word/document.xml': document.replace('<w:t>Report</w:t>', '<w:instrText>MACRO</w:instrText>') },
    { ...files, '_rels/.rels': files['_rels/.rels'].replace('Target="word/document.xml"',
      'Target="https://example.com/file" TargetMode="External"') },
    { ...files, 'word/vbaProject.bin': 'active content' },
    { ...files, 'word/document.xml': ' '.repeat(700000) },
  ];
  for (const parts of cases) assert.equal((await read(encoded(parts))).status, 'failed');
  assert.equal((await read(original.slice(0, -4))).status, 'failed');
  await runtime.dispose();
});
