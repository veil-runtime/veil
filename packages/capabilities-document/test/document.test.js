'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const { OperatorRuntime } = require('../../../dist/index.js');
const { unzipSync, strFromU8, zipSync, strToU8 } = require('fflate');
const { createDocumentModule } = require('../index.js');
const { readPdfText } = require('../pdf-reader.js');
const { readDocxText } = require('../docx-reader.js');
function corruptCentralCrc(bytes) {
  const copy = Buffer.from(bytes);
  const central = copy.indexOf(Buffer.from([0x50, 0x4B, 0x01, 0x02]));
  assert.ok(central >= 0);
  copy.writeUInt32LE((copy.readUInt32LE(central + 16) ^ 1) >>> 0, central + 16);
  return copy.toString('base64');
}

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

test('ordinary XLSX reader converts styled dates and rejects hostile workbooks', async () => {
  const runtime = host();
  const original = fs.readFileSync(path.join(__dirname, 'fixtures/python-general.xlsx'));
  const files = Object.fromEntries(Object.entries(unzipSync(original)));
  const strings = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, strFromU8(bytes)]));
  const encoded = parts => Buffer.from(zipSync(Object.fromEntries(Object.entries(parts)
    .map(([name, value]) => [name, typeof value === 'string' ? strToU8(value) : value])), { level: 1 })).toString('base64');
  const read = value => run(runtime, 'document.xlsx.readWorkbook', { xlsxBase64: value });
  const dated = { ...strings,
    'xl/styles.xml': '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14" applyNumberFormat="1"/></cellXfs></styleSheet>',
    'xl/worksheets/sheet1.xml': strings['xl/worksheets/sheet1.xml'].replace('r="A2" t="n"><v>7', 'r="A2" s="1" t="n"><v>45292'),
  };
  dated['[Content_Types].xml'] = dated['[Content_Types].xml'].replace('</Types>', '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
  dated['xl/_rels/workbook.xml.rels'] = dated['xl/_rels/workbook.xml.rels'].replace('</Relationships>', '<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
  const result = await read(encoded(dated));
  assert.equal(result.status, 'completed');
  assert.deepEqual(result.result.sheets[0].rows[1][0], { kind: 'date', value: '2024-01-01T00:00:00.000Z' });
  const epoch1904 = { ...dated,
    'xl/workbook.xml': dated['xl/workbook.xml'].replace('<sheets>', '<workbookPr date1904="1"/><sheets>'),
    'xl/worksheets/sheet1.xml': dated['xl/worksheets/sheet1.xml'].replace('<v>45292</v>', '<v>43830</v>'),
  };
  assert.deepEqual((await read(encoded(epoch1904))).result.sheets[0].rows[1][0],
    { kind: 'date', value: '2024-01-01T00:00:00.000Z' });
  for (const parts of [
    { ...dated, 'xl/styles.xml': dated['xl/styles.xml'].replace('numFmtId="14"', 'numFmtId="0"') },
  ]) assert.equal((await read(encoded(parts))).result.sheets[0].rows[1][0].kind, 'number');
  for (const parts of [
    { ...dated, 'xl/worksheets/sheet1.xml': dated['xl/worksheets/sheet1.xml'].replace('<sheetData>', '<!DOCTYPE sheetData><sheetData>') },
    { ...dated, 'xl/externalLinks/link1.xml': '<link/>' },
    { ...dated, 'xl/vbaProject.bin': 'macro' },
    { ...dated, '_rels/.rels': dated['_rels/.rels'].replace('</Relationships>', '<Relationship TargetMode="External" Target="https://example.com"/></Relationships>') },
    { ...dated, '_rels/.rels': dated['_rels/.rels'].replace('</Relationships>', '<Relationship TargetMode="Ex&#116;ernal" Target="https://example.com"/></Relationships>') },
    { ...dated, 'XL/WORKBOOK.XML': dated['xl/workbook.xml'] },
    { ...dated, 'xl/styles.xml': ' '.repeat(2000001) },
  ]) assert.equal((await read(encoded(parts))).status, 'failed');
  assert.equal((await read(corruptCentralCrc(Buffer.from(encoded(dated), 'base64')))).status, 'failed');
  assert.equal((await read(encoded(dated).slice(0, -4))).status, 'failed');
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
  assert.equal(moduleDefinition.manifest.capabilities.length, 11);
  assert.match(require('node:fs').readFileSync(require('node:path').join(__dirname, '../README.md'), 'utf8'), /All eleven operations/);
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

test('isolated PDF reader extracts native page text and rejects malformed or encrypted input', async () => {
  const runtime = host();
  const encoded = (await run(runtime, 'document.pdf.asciiText', { lines: ['First', 'Second'] })).result.pdfBase64;
  const read = pdfBase64 => run(runtime, 'document.pdf.readText', { pdfBase64 });
  const result = await read(encoded);
  assert.equal(result.status, 'completed');
  assert.equal(result.result.pages.length, 1);
  assert.match(result.result.pages[0], /First/);
  assert.match(result.result.pages[0], /Second/);
  for (const value of ['not base64', Buffer.from('NOT-A-PDF').toString('base64'), Buffer.from('%PDF-1.4\n/Encrypt\n%%EOF').toString('base64')]) {
    assert.equal((await read(value)).status, 'failed');
  }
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

test('isolated DOCX reader extracts ordinary text and rejects active or external parts', async () => {
  const runtime = host();
  const original = fs.readFileSync(path.join(__dirname, 'fixtures/python-plain.docx'));
  const read = value => run(runtime, 'document.docx.extractText', { docxBase64: value });
  const result = await read(original.toString('base64'));
  assert.equal(result.status, 'completed');
  assert.match(result.result.text, /Report/);
  assert.match(result.result.text, /Ada & Bob/);
  const parts = Object.fromEntries(Object.entries(unzipSync(original)).map(([name, bytes]) => [name, strFromU8(bytes)]));
  const encoded = files => Buffer.from(zipSync(Object.fromEntries(Object.entries(files)
    .map(([name, value]) => [name, strToU8(value)])), { level: 1 })).toString('base64');
  for (const files of [
    { ...parts, 'word/vbaProject.bin': 'macro' },
    { ...parts, 'word/document.xml': parts['word/document.xml'].replace('<w:body>', '<!DOCTYPE w:body><w:body>') },
    { ...parts, '_rels/.rels': parts['_rels/.rels'].replace('</Relationships>', '<Relationship TargetMode="External" Target="https://example.com"/></Relationships>') },
    { ...parts, '_rels/.rels': parts['_rels/.rels'].replace('</Relationships>', '<Relationship TargetMode="Ex&#116;ernal" Target="https://example.com"/></Relationships>') },
  ]) assert.equal((await read(encoded(files))).status, 'failed');
  assert.equal((await read(corruptCentralCrc(original))).status, 'failed');
  await runtime.dispose();
});

test('independent document libraries produce compatible workbook, multipage PDF and DOCX text', async () => {
  const runtime = host();
  const fixture = name => fs.readFileSync(path.join(__dirname, 'fixtures', name)).toString('base64');
  const workbook = await run(runtime, 'document.xlsx.readWorkbook', { xlsxBase64: fixture('exceljs-dates.xlsx') });
  assert.equal(workbook.status, 'completed');
  assert.deepEqual(workbook.result.sheets.map(sheet => sheet.name), ['Calendar', 'Notes']);
  assert.deepEqual(workbook.result.sheets[0].rows[1], [
    { kind: 'date', value: '2024-01-01T00:00:00.000Z' },
    { kind: 'number', value: '42' },
    { kind: 'boolean', value: 'true' },
  ]);
  const pdf = await run(runtime, 'document.pdf.readText', { pdfBase64: fixture('pdfkit-two-pages.pdf') });
  assert.equal(pdf.status, 'completed');
  assert.equal(pdf.result.pages.length, 2);
  assert.match(pdf.result.pages[0], /Independent first page/);
  assert.match(pdf.result.pages[1], /Independent second page/);
  assert.equal((await run(runtime, 'document.pdf.readText', { pdfBase64: fixture('pdfkit-21-pages.pdf') })).status, 'failed');
  assert.equal((await run(runtime, 'document.pdf.readText', { pdfBase64: fixture('pdfkit-encrypted.pdf') })).status, 'failed');
  const word = await run(runtime, 'document.docx.extractText', { docxBase64: fixture('docx-library.docx') });
  assert.equal(word.status, 'completed');
  assert.match(word.result.text, /Independent report/);
  assert.match(word.result.text, /Alpha and beta/);
  assert.match(word.result.text, /One/);
  await runtime.dispose();
});

test('isolated document parser workers settle promptly after cancellation', async () => {
  const fixture = name => fs.readFileSync(path.join(__dirname, 'fixtures', name)).toString('base64');
  for (const [reader, name] of [[readPdfText, 'pdfkit-two-pages.pdf'], [readDocxText, 'docx-library.docx']]) {
    const controller = new AbortController();
    const pending = reader(fixture(name), controller.signal);
    setTimeout(() => controller.abort(), 10);
    await assert.rejects(pending, /Operation cancelled/);
  }
});

test('Word-authored fixture metadata and ordinary text extraction agree', async () => {
  const runtime = host();
  for (const [name, expected] of [
    ['word-paragraph.docx', ['Walking on imported air']],
    ['word-tables.docx', ['Above', 'Top left', 'Top right', 'Bottom left', 'Bottom right', 'Below']],
  ]) {
    const bytes = fs.readFileSync(path.join(__dirname, 'fixtures', name));
    const files = unzipSync(bytes);
    assert.match(strFromU8(files['docProps/app.xml']), /<Application>Microsoft Office Word<\/Application>/);
    const job = await run(runtime, 'document.docx.extractText', { docxBase64: bytes.toString('base64') });
    assert.equal(job.status, 'completed', job.error);
    for (const text of expected) assert.match(job.result.text, new RegExp(text));
  }
  await runtime.dispose();
});

test('independent CC0 XLSX corpus covers styled dates, sheets, malformed parts and literal formula caches', async () => {
  const runtime = host();
  const read = name => run(runtime, 'document.xlsx.readWorkbook', { xlsxBase64:
    fs.readFileSync(path.join(__dirname, 'fixtures', `sheetparity-${name}.xlsx`)).toString('base64') });
  const dates = await read('good-03-dates');
  assert.equal(dates.status, 'completed');
  assert.deepEqual(dates.result.sheets[0].rows[5][5], { kind: 'date', value: '2026-12-31T00:00:00.000Z' });
  const sheets = await read('good-18-multiple-sheets');
  assert.equal(sheets.status, 'completed');
  assert.deepEqual(sheets.result.sheets.map(sheet => sheet.name), ['Report', 'Inputs']);
  for (const name of ['bad-09-malformed-workbook-xml', 'bad-11-broken-relationship-target']) {
    assert.equal((await read(name)).status, 'failed');
  }
  const stale = await read('bad-17-stale-cache-d6');
  assert.equal(stale.status, 'completed');
  assert.deepEqual(stale.result.sheets[0].rows[5][3], { kind: 'number', value: '0' });
  await runtime.dispose();
});

test('sparse XLSX used ranges fail closed before host materialization', async () => {
  const runtime = host();
  const sparse = fs.readFileSync(path.join(__dirname, 'fixtures/sparse.xlsx')).toString('base64');
  const parts = unzipSync(fs.readFileSync(path.join(__dirname, 'fixtures/python-general.xlsx')));
  const altered = xml => Buffer.from(zipSync({ ...parts, 'xl/worksheets/sheet1.xml': strToU8(xml) })).toString('base64');
  const cases = [sparse,
    altered('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1048576"><c><v>1</v></c></row></sheetData></worksheet>'),
    altered('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="5000"><c><v>1</v></c></row></sheetData></worksheet>'),
    altered('<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="ZZ1000000"><v>1</v></c></row></sheetData></worksheet>'),
  ];
  for (const xlsxBase64 of cases) {
    const failed = await run(runtime, 'document.xlsx.readWorkbook', { xlsxBase64 });
    assert.equal(failed.status, 'failed');
  }
  const legitimate = await run(runtime, 'document.xlsx.readWorkbook', {
    xlsxBase64: fs.readFileSync(path.join(__dirname, 'fixtures/python-general.xlsx')).toString('base64'),
  });
  assert.equal(legitimate.status, 'completed');
  await runtime.dispose();
});
