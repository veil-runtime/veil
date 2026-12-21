'use strict';
const { extractText } = require('./strict-zip-text.js');
const { parseXml, exact } = require('./office-xml.js');

const partsExpected = ['[Content_Types].xml', '_rels/.rels', 'word/document.xml'];
const wordNamespace = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const relationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships';
const officeDocumentType = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument';

function paragraph(node) {
  const value = exact(node, 'w:p', ['w:pPr', 'w:r'], []);
  if (value.children.filter(child => child.name === 'w:pPr').length > 1 ||
      value.children.slice(1).some(child => child.name === 'w:pPr')) throw new Error('Unsupported DOCX paragraph properties');
  let kind = 'paragraph';
  if (value.children[0]?.name === 'w:pPr') {
    const props = exact(value.children[0], 'w:pPr', ['w:pStyle'], []);
    if (props.children.length !== 1) throw new Error('Unsupported DOCX paragraph style');
    const style = exact(props.children[0], 'w:pStyle', [], ['w:val']).attrs['w:val'];
    if (!['Normal', 'Heading1', 'Heading2', 'Heading3'].includes(style)) throw new Error('Unsupported DOCX style');
    if (style !== 'Normal') kind = 'heading';
  }
  let text = '';
  for (const run of value.children.filter(child => child.name === 'w:r')) {
    exact(run, 'w:r', ['w:t'], []);
    if (run.children.length !== 1) throw new Error('Unsupported DOCX run');
    const part = run.children[0];
    if (part.name !== 'w:t' || part.children.length ||
        Object.keys(part.attrs).some(key => key !== 'xml:space') ||
        (part.attrs['xml:space'] !== undefined && part.attrs['xml:space'] !== 'preserve')) {
      throw new Error('Unsupported DOCX text run');
    }
    text += part.text;
    if (text.length > 2000) throw new Error('DOCX paragraph text limit exceeded');
  }
  return { kind, text };
}
function table(node) {
  const rows = exact(node, 'w:tbl', ['w:tr'], []).children;
  if (!rows.length || rows.length > 100) throw new Error('DOCX table row limit exceeded');
  let width;
  const text = rows.map(row => {
    const cells = exact(row, 'w:tr', ['w:tc'], []).children;
    if (!cells.length || cells.length > 20 || (width !== undefined && cells.length !== width)) {
      throw new Error('Unsupported DOCX table shape');
    }
    width ??= cells.length;
    return cells.map(cell => {
      const content = exact(cell, 'w:tc', ['w:p'], []).children;
      if (content.length !== 1) throw new Error('DOCX table cell requires one paragraph');
      const read = paragraph(content[0]);
      if (read.kind !== 'paragraph' || /[\t\r\n]/.test(read.text)) throw new Error('Unsupported DOCX table cell text');
      return read.text;
    }).join('\t');
  }).join('\n');
  return { kind: 'table', text };
}
function readDocument(encoded) {
  const entries = extractText(encoded);
  if (JSON.stringify(entries.map(entry => entry.path).sort()) !== JSON.stringify(partsExpected)) {
    throw new Error('Unsupported DOCX part set');
  }
  const parts = Object.fromEntries(entries.map(entry => [entry.path, entry.text]));
  const types = exact(parseXml(parts['[Content_Types].xml']), 'Types', ['Default', 'Override'], ['xmlns']);
  const names = types.children.map(child => {
    exact(child, child.name, [], child.name === 'Default' ? ['Extension', 'ContentType'] : ['PartName', 'ContentType']);
    return `${child.name}:${child.attrs.Extension ?? child.attrs.PartName}:${child.attrs.ContentType}`;
  }).sort();
  if (types.attrs.xmlns !== 'http://schemas.openxmlformats.org/package/2006/content-types' ||
      JSON.stringify(names) !== JSON.stringify([
        'Default:rels:application/vnd.openxmlformats-package.relationships+xml',
        'Default:xml:application/xml',
        'Override:/word/document.xml:application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
      ].sort())) throw new Error('Unsupported DOCX content types');
  const relationships = exact(parseXml(parts['_rels/.rels']), 'Relationships', ['Relationship'], ['xmlns']);
  if (relationships.attrs.xmlns !== relationshipNamespace || relationships.children.length !== 1) {
    throw new Error('Unsupported DOCX relationships');
  }
  const link = exact(relationships.children[0], 'Relationship', [], ['Id', 'Type', 'Target']);
  if (link.attrs.Id !== 'rId1' || link.attrs.Type !== officeDocumentType || link.attrs.Target !== 'word/document.xml') {
    throw new Error('External or unsupported DOCX relationship');
  }
  const document = exact(parseXml(parts['word/document.xml']), 'w:document', ['w:body'], ['xmlns:w']);
  if (document.attrs['xmlns:w'] !== wordNamespace || document.children.length !== 1) throw new Error('Unsupported DOCX root');
  const body = exact(document.children[0], 'w:body', ['w:p', 'w:tbl'], []);
  if (body.children.length > 100) throw new Error('DOCX block limit exceeded');
  let characters = 0;
  const blocks = body.children.map(child => {
    const block = child.name === 'w:p' ? paragraph(child) : table(child);
    characters += block.text.length;
    if (characters > 100000) throw new Error('DOCX text limit exceeded');
    return block;
  });
  return { blocks };
}
module.exports = { readDocument };
