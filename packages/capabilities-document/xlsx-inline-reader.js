'use strict';
const { parseXml, exact } = require('./office-xml.js');
const { extractText } = require('./strict-zip-text.js');

const expectedParts = ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels',
  'xl/workbook.xml', 'xl/worksheets/sheet1.xml'];
const spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const packageRelationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships';
const officeRelationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument';
const worksheetRelationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet';

function relationship(xml, type, target) {
  const root = exact(parseXml(xml), 'Relationships', ['Relationship'], ['xmlns']);
  if (root.attrs.xmlns !== packageRelationshipNamespace || root.children.length !== 1) {
    throw new Error('Workbook requires one internal relationship');
  }
  const item = exact(root.children[0], 'Relationship', [], ['Id', 'Type', 'Target']);
  if (item.attrs.Id !== 'rId1' || item.attrs.Type !== type || item.attrs.Target !== target) {
    throw new Error('Unsupported or external workbook relationship');
  }
}
function column(index) {
  let name = '';
  for (let value = index + 1; value; value = Math.floor((value - 1) / 26)) {
    name = String.fromCharCode(65 + ((value - 1) % 26)) + name;
  }
  return name;
}
function readWorkbook(encoded) {
  const entries = extractText(encoded);
  const names = entries.map(entry => entry.path).sort();
  if (JSON.stringify(names) !== JSON.stringify(expectedParts)) throw new Error('Unsupported XLSX part set');
  const parts = Object.fromEntries(entries.map(entry => [entry.path, entry.text]));
  const types = exact(parseXml(parts['[Content_Types].xml']), 'Types', ['Default', 'Override'], ['xmlns']);
  const contentTypes = types.children.map(child => {
    exact(child, child.name, [], child.name === 'Default' ? ['Extension', 'ContentType'] : ['PartName', 'ContentType']);
    return `${child.name}:${child.attrs.Extension ?? child.attrs.PartName}:${child.attrs.ContentType}`;
  }).sort();
  const requiredTypes = [
    'Default:rels:application/vnd.openxmlformats-package.relationships+xml',
    'Default:xml:application/xml',
    'Override:/xl/workbook.xml:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml',
    'Override:/xl/worksheets/sheet1.xml:application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml',
  ].sort();
  if (types.attrs.xmlns !== 'http://schemas.openxmlformats.org/package/2006/content-types' ||
      JSON.stringify(contentTypes) !== JSON.stringify(requiredTypes)) {
    throw new Error('Unsupported XLSX content types');
  }
  relationship(parts['_rels/.rels'], officeRelationship, 'xl/workbook.xml');
  relationship(parts['xl/_rels/workbook.xml.rels'], worksheetRelationship, 'worksheets/sheet1.xml');
  const workbook = exact(parseXml(parts['xl/workbook.xml']), 'workbook', ['sheets'], ['xmlns', 'xmlns:r']);
  if (workbook.attrs.xmlns !== spreadsheetNamespace ||
      workbook.attrs['xmlns:r'] !== 'http://schemas.openxmlformats.org/officeDocument/2006/relationships' ||
      workbook.children.length !== 1) throw new Error('Unsupported XLSX workbook');
  const sheets = exact(workbook.children[0], 'sheets', ['sheet'], []);
  if (sheets.children.length !== 1) throw new Error('Only one XLSX sheet is supported');
  const sheet = exact(sheets.children[0], 'sheet', [], ['name', 'sheetId', 'r:id']);
  if (sheet.attrs.sheetId !== '1' || sheet.attrs['r:id'] !== 'rId1' ||
      typeof sheet.attrs.name !== 'string' || !sheet.attrs.name || sheet.attrs.name.length > 100) {
    throw new Error('Invalid XLSX sheet');
  }
  const worksheet = exact(parseXml(parts['xl/worksheets/sheet1.xml']), 'worksheet', ['sheetData'], ['xmlns']);
  if (worksheet.attrs.xmlns !== spreadsheetNamespace || worksheet.children.length !== 1) throw new Error('Unsupported XLSX worksheet');
  const sheetData = exact(worksheet.children[0], 'sheetData', ['row'], []);
  if (!sheetData.children.length || sheetData.children.length > 101) throw new Error('XLSX row limit exceeded');
  let width;
  let characters = 0;
  const rows = sheetData.children.map((entry, rowIndex) => {
    const row = exact(entry, 'row', ['c'], ['r']);
    if (row.attrs.r !== String(rowIndex + 1) || !row.children.length || row.children.length > 20 ||
        (width !== undefined && row.children.length !== width)) throw new Error('Unsupported sparse or wide XLSX row');
    width ??= row.children.length;
    return row.children.map((item, cellIndex) => {
      const cell = exact(item, 'c', ['is'], ['r', 't']);
      if (cell.attrs.r !== `${column(cellIndex)}${rowIndex + 1}` || cell.attrs.t !== 'inlineStr' || cell.children.length !== 1) {
        throw new Error('Only dense inline-string XLSX cells are supported');
      }
      const inline = exact(cell.children[0], 'is', ['t'], []);
      if (inline.children.length !== 1) throw new Error('Unsupported XLSX inline string');
      const value = inline.children[0];
      if (value.name !== 't' || value.children.length ||
          Object.keys(value.attrs).some(key => key !== 'xml:space') ||
          (value.attrs['xml:space'] !== undefined && value.attrs['xml:space'] !== 'preserve') ||
          value.text.length > 2000) throw new Error('Unsupported XLSX cell text');
      characters += value.text.length;
      if (characters > 100000) throw new Error('XLSX cell text limit exceeded');
      return value.text;
    });
  });
  return { sheetName: sheet.attrs.name, headers: rows[0], rows: rows.slice(1) };
}
module.exports = { readWorkbook };
