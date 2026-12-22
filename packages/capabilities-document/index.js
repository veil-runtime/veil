'use strict';
const { zipSync, strToU8 } = require('fflate');
const { readWorkbook } = require('./xlsx-inline-reader.js');
const { readGeneralWorkbook } = require('./xlsx-reader.js');
const { readDocument } = require('./docx-text-reader.js');
const { readPdfText } = require('./pdf-reader.js');
const { readDocxText } = require('./docx-reader.js');

const VERSION = '0.1.0';
const short = () => ({ type: 'string', maxLength: 2000 });
const output = { type: 'string', maxLength: 500000 };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const stringList = (maxItems = 100) => ({ type: 'array', maxItems, items: { type: 'string', maxLength: 2000 } });
const capability = (name, description, inputJsonSchema, outputJsonSchema, execute) => ({
  name, version: VERSION, description, risk: 'read', inputJsonSchema, outputJsonSchema,
  async execute(input, context) {
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    const result = await execute(input, context);
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    return result;
  },
});
function bounded(text) {
  if (text.length > 500000) throw new Error('Document exceeds output limit');
  return text;
}
function escapeHtml(value) {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}
function escapeCell(value) {
  return value.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r\n?|\n/g, '<br>');
}
function makePdf(lines) {
  if (lines.length > 40 || lines.some(line => !/^[\x20-\x7e]*$/.test(line) || line.length > 100)) {
    throw new Error('PDF supports at most 40 ASCII lines of 100 characters');
  }
  const commands = ['BT', '/F1 12 Tf', '50 750 Td'];
  lines.forEach((line, index) => {
    if (index) commands.push('0 -16 Td');
    commands.push(`(${line.replace(/[\\()]/g, character => '\\' + character)}) Tj`);
  });
  commands.push('ET');
  const stream = commands.join('\n') + '\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xref = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii').toString('base64');
}
function readPdf(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 50000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new Error('Invalid PDF base64');
  }
  const bytes = Buffer.from(encoded, 'base64');
  const pdf = bytes.toString('ascii');
  if (!Buffer.from(pdf, 'ascii').equals(bytes) || !pdf.startsWith('%PDF-1.4\n')) {
    throw new Error('Unsupported PDF encoding');
  }
  const start = pdf.indexOf('stream\n');
  const end = pdf.indexOf('\nendstream', start + 7);
  if (start < 0 || end < 0) throw new Error('PDF text stream is missing');
  const commands = pdf.slice(start + 7, end + 1).split('\n');
  if (commands.at(-1) !== '' || commands[0] !== 'BT' || commands[1] !== '/F1 12 Tf' ||
      commands[2] !== '50 750 Td' || commands.at(-2) !== 'ET') throw new Error('Unsupported PDF text commands');
  const lines = [];
  for (let index = 3; index < commands.length - 2; index++) {
    if (lines.length && commands[index++] !== '0 -16 Td') throw new Error('Unsupported PDF text positioning');
    const match = /^\(((?:\\[\\()]|[^\\()])*)\) Tj$/.exec(commands[index]);
    if (!match) throw new Error('Unsupported PDF text command');
    lines.push(match[1].replace(/\\([\\()])/g, '$1'));
  }
  if (!Buffer.from(makePdf(lines), 'base64').equals(bytes)) throw new Error('PDF differs from bounded ASCII subset');
  return { lines };
}

function makeWorkbook(headers, rows) {
  if (rows.some(row => row.length !== headers.length)) throw new Error('Every row must match the header width');
  let characters = 0;
  const xmlCell = value => {
    for (const character of value) {
      const code = character.codePointAt(0);
      if ((code < 32 && code !== 9 && code !== 10 && code !== 13) ||
        (code >= 0xD800 && code <= 0xDFFF) || code === 0xFFFE || code === 0xFFFF) {
        throw new Error('Workbook contains invalid XML character');
      }
    }
    characters += value.length;
    if (characters > 200000) throw new Error('Workbook text limit exceeded');
    return escapeHtml(value);
  };
  function column(index) {
    let result = '';
    for (let value = index + 1; value; value = Math.floor((value - 1) / 26)) result = String.fromCharCode(65 + ((value - 1) % 26)) + result;
    return result;
  }
  const grid = [headers, ...rows].map((row, rowIndex) => '<row r="' + (rowIndex + 1) + '">' +
    row.map((value, columnIndex) => `<c r="${column(columnIndex)}${rowIndex + 1}" t="inlineStr"><is><t xml:space="preserve">${xmlCell(value)}</t></is></c>`).join('') + '</row>').join('');
  const worksheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + grid + '</sheetData></worksheet>';
  const entries = {
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': worksheet,
  };
  const archive = zipSync(Object.fromEntries(Object.entries(entries).map(([name, value]) => [name, strToU8(value)])), { level: 1 });
  if (archive.length > 750000) throw new Error('Workbook output limit exceeded');
  return Buffer.from(archive).toString('base64');
}

function createDocumentModule() {
  const capabilities = [
    capability('document.markdown.table', 'Render a bounded Markdown table with escaped cells.',
      schema({ headers: { type: 'array', minItems: 1, maxItems: 20, items: short() }, rows: { type: 'array', maxItems: 100, items: stringList(20) } }, ['headers', 'rows']),
      schema({ markdown: output }, ['markdown']),
      ({ headers, rows }) => {
        if (rows.some(row => row.length !== headers.length)) throw new Error('Every row must match the header width');
        const line = values => `| ${values.map(escapeCell).join(' | ')} |`;
        return { markdown: bounded([line(headers), line(headers.map(() => '---')), ...rows.map(line)].join('\n') + '\n') };
      }),
    capability('document.html.report', 'Render a standalone HTML report from plain text sections.',
      schema({ title: short(), sections: { type: 'array', maxItems: 100, items: schema({ heading: short(), body: short() }, ['heading', 'body']) } }, ['title', 'sections']),
      schema({ html: output }, ['html']),
      ({ title, sections }) => ({ html: bounded('<!doctype html>\n<html lang="en"><meta charset="utf-8"><title>' + escapeHtml(title) +
        '</title><main><h1>' + escapeHtml(title) + '</h1>' + sections.map(section => '<section><h2>' + escapeHtml(section.heading) +
        '</h2><p>' + escapeHtml(section.body) + '</p></section>').join('') + '</main></html>\n') })),
    capability('document.template.render', 'Replace named literal placeholders with escaped-free plain text values.',
      schema({ template: { type: 'string', maxLength: 100000 }, variables: { type: 'object', additionalProperties: true } }, ['template', 'variables']),
      schema({ text: output }, ['text']),
      ({ template, variables }) => {
        if (Object.keys(variables).length > 100 || Object.entries(variables).some(([key, value]) =>
          !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(key) || typeof value !== 'string' || value.length > 2000)) throw new Error('Invalid template variables');
        const rendered = template.replace(/\{\{([A-Za-z][A-Za-z0-9_]{0,63})\}\}/g, (_, key) => {
          if (!Object.hasOwn(variables, key)) throw new Error('Template variable is missing');
          return variables[key];
        });
        if (/\{\{.*?\}\}/s.test(rendered)) throw new Error('Unresolved template placeholder');
        return { text: bounded(rendered) };
      }),
    capability('document.pdf.asciiText', 'Generate one-page PDF from bounded printable ASCII lines.',
      schema({ lines: { type: 'array', maxItems: 40, items: { type: 'string', maxLength: 100 } } }, ['lines']),
      schema({ pdfBase64: { type: 'string', maxLength: 50000 } }, ['pdfBase64']),
      ({ lines }) => ({ pdfBase64: makePdf(lines) })),
    capability('document.pdf.readAsciiText', 'Read text only from the exact bounded one-page ASCII PDF subset.',
      schema({ pdfBase64: { type: 'string', minLength: 1, maxLength: 50000 } }, ['pdfBase64']),
      schema({ lines: { type: 'array', maxItems: 40, items: { type: 'string', maxLength: 100 } } }, ['lines']),
      ({ pdfBase64 }) => readPdf(pdfBase64)),
    capability('document.pdf.readText', 'Extract bounded native text from PDF pages in an isolated parser worker.',
      schema({ pdfBase64: { type: 'string', minLength: 1, maxLength: 2800000 } }, ['pdfBase64']),
      schema({ pages: { type: 'array', minItems: 1, maxItems: 20, items: { type: 'string', maxLength: 20000 } } }, ['pages']),
      ({ pdfBase64 }, context) => readPdfText(pdfBase64, context?.signal)),
    capability('document.xlsx.generateStrings', 'Generate a one-sheet XLSX workbook of bounded string cells.',
      schema({ headers: { type: 'array', minItems: 1, maxItems: 20, items: short() },
        rows: { type: 'array', maxItems: 1000, items: stringList(20) } }, ['headers', 'rows']),
      schema({ xlsxBase64: { type: 'string', maxLength: 1000000 } }, ['xlsxBase64']),
      ({ headers, rows }) => ({ xlsxBase64: makeWorkbook(headers, rows) })),
    capability('document.xlsx.readInlineStrings', 'Read a bounded one-sheet XLSX subset with dense inline-string cells only.',
      schema({ xlsxBase64: { type: 'string', minLength: 1, maxLength: 1000000 } }, ['xlsxBase64']),
      schema({ sheetName: { type: 'string', minLength: 1, maxLength: 100 },
        headers: { type: 'array', minItems: 1, maxItems: 20, items: short() },
        rows: { type: 'array', maxItems: 100, items: stringList(20) } }, ['sheetName', 'headers', 'rows']),
      ({ xlsxBase64 }) => readWorkbook(xlsxBase64)),
    capability('document.xlsx.readWorkbook', 'Read bounded XLSX worksheets with ordinary cell values.',
      schema({ xlsxBase64: { type: 'string', minLength: 1, maxLength: 3000000 } }, ['xlsxBase64']),
      schema({ sheets: { type: 'array', minItems: 1, maxItems: 10, items: schema({
        name: { type: 'string', maxLength: 100 }, rows: { type: 'array', maxItems: 1001, items: {
          type: 'array', maxItems: 40, items: schema({
            kind: { type: 'string', enum: ['text', 'number', 'boolean', 'date', 'blank'] },
            value: { type: 'string', maxLength: 2000 },
          }, ['kind', 'value']),
        } },
      }, ['name', 'rows']) } }, ['sheets']),
      ({ xlsxBase64 }, context) => readGeneralWorkbook(xlsxBase64, context?.signal)),
    capability('document.docx.readText', 'Read plain paragraphs, headings and tables from a strict bounded DOCX subset.',
      schema({ docxBase64: { type: 'string', minLength: 1, maxLength: 1000000 } }, ['docxBase64']),
      schema({ blocks: { type: 'array', maxItems: 100, items: schema({
        kind: { type: 'string', enum: ['paragraph', 'heading', 'table'] },
        text: { type: 'string', maxLength: 100000 },
      }, ['kind', 'text']) } }, ['blocks']),
      ({ docxBase64 }) => readDocument(docxBase64)),
    capability('document.docx.extractText', 'Extract bounded plain text from an ordinary DOCX in an isolated parser worker.',
      schema({ docxBase64: { type: 'string', minLength: 1, maxLength: 2800000 } }, ['docxBase64']),
      schema({ text: { type: 'string', maxLength: 100000 } }, ['text']),
      ({ docxBase64 }, context) => readDocxText(docxBase64, context?.signal)),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-document', version: VERSION,
    description: 'Bounded document generation', capabilities: capabilities.map(item => item.name),
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createDocumentModule };
