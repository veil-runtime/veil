'use strict';
const { zipSync, strToU8 } = require('fflate');
const VERSION = '0.1.0';
const MAX_BYTES = 750000;
const pathSchema = { type: 'string', minLength: 1, maxLength: 1024 };
const entrySchema = { type: 'object', additionalProperties: false, required: ['path', 'text'],
  properties: { path: pathSchema, text: { type: 'string', maxLength: 100000 } } };
const entriesSchema = { type: 'array', maxItems: 100, items: entrySchema };
const schema = (properties, required) => ({ type: 'object', additionalProperties: false, properties, required });
function safePath(name) {
  if (!name || name.length > 1024 || name.startsWith('/') || name.includes('\\') || name.includes('\0') ||
      name.split('/').some(part => !part || part === '.' || part === '..' || part.includes(':'))) {
    throw new Error('Unsafe ZIP path');
  }
  return name;
}
function bounded(entries) {
  if (entries.length > 100) throw new Error('ZIP entry count exceeded');
  const names = new Set();
  let total = 0;
  for (const entry of entries) {
    safePath(entry.path);
    if (names.has(entry.path)) throw new Error('Duplicate ZIP path');
    names.add(entry.path);
    total += Buffer.byteLength(entry.text, 'utf8');
    if (total > MAX_BYTES) throw new Error('ZIP uncompressed byte limit exceeded');
  }
}
function createArchiveModule() {
  const capabilities = [
    { name: 'archive.zip.createText', version: VERSION, description: 'Create a bounded ZIP from plain text entries.', risk: 'read',
      inputJsonSchema: schema({ entries: entriesSchema }, ['entries']),
      outputJsonSchema: schema({ zipBase64: { type: 'string', maxLength: 1000000 } }, ['zipBase64']),
      async execute({ entries }, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        bounded(entries);
        const archive = zipSync(Object.fromEntries(entries.map(entry => [entry.path, strToU8(entry.text)])), { level: 1 });
        if (archive.length > MAX_BYTES) throw new Error('ZIP compressed byte limit exceeded');
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        return { zipBase64: Buffer.from(archive).toString('base64') };
      } },
  ];
  return { manifest: { name: '@veil-runtime/capabilities-archive', version: VERSION,
    capabilities: capabilities.map(item => item.name), operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createArchiveModule };
