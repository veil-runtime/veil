'use strict';
const { zipSync, strToU8 } = require('fflate');
const { inflateRawSync } = require('node:zlib');
const { configuredRoot, extractToFilesystem } = require('./zip-extract-filesystem.js');
const VERSION = '0.1.0';
const MAX_BYTES = 750000;
const MAX_COMPRESSION_RATIO = 1000;
const pathSchema = { type: 'string', minLength: 1, maxLength: 1024 };
const entrySchema = { type: 'object', additionalProperties: false, required: ['path', 'text'],
  properties: { path: pathSchema, text: { type: 'string', maxLength: 100000 } } };
const entriesSchema = { type: 'array', maxItems: 100, items: entrySchema };
const zipInput = { zipBase64: { type: 'string', minLength: 1, maxLength: 1000000 } };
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
const utf8 = new TextDecoder('utf-8', { fatal: true });
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function extractText(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 1000000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    throw new Error('Invalid ZIP base64');
  }
  const zip = Buffer.from(encoded, 'base64');
  if (zip.length < 22 || zip.length > MAX_BYTES) throw new Error('ZIP byte limit or footer invalid');
  let footer = -1;
  for (let offset = zip.length - 22; offset >= Math.max(0, zip.length - 22 - 65535); offset--) {
    if (zip.readUInt32LE(offset) === 0x06054B50 && offset + 22 + zip.readUInt16LE(offset + 20) === zip.length) {
      footer = offset;
      break;
    }
  }
  if (footer < 0 || zip.readUInt16LE(footer + 4) !== 0 || zip.readUInt16LE(footer + 6) !== 0 ||
      zip.readUInt16LE(footer + 8) !== zip.readUInt16LE(footer + 10)) throw new Error('Unsupported ZIP footer');
  const count = zip.readUInt16LE(footer + 10);
  const directorySize = zip.readUInt32LE(footer + 12);
  const directoryOffset = zip.readUInt32LE(footer + 16);
  if (count > 100 || directoryOffset + directorySize !== footer) throw new Error('Invalid ZIP central directory');
  const entries = [];
  const spans = [];
  const names = new Set();
  let cursor = directoryOffset;
  let total = 0;
  for (let index = 0; index < count; index++) {
    if (cursor + 46 > footer || zip.readUInt32LE(cursor) !== 0x02014B50) throw new Error('Invalid ZIP central entry');
    const madeBy = zip.readUInt16LE(cursor + 4);
    const version = zip.readUInt16LE(cursor + 6);
    const flags = zip.readUInt16LE(cursor + 8);
    const method = zip.readUInt16LE(cursor + 10);
    const checksum = zip.readUInt32LE(cursor + 16);
    const compressed = zip.readUInt32LE(cursor + 20);
    const uncompressed = zip.readUInt32LE(cursor + 24);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const disk = zip.readUInt16LE(cursor + 34);
    const mode = zip.readUInt32LE(cursor + 38) >>> 16;
    const localOffset = zip.readUInt32LE(cursor + 42);
    const end = cursor + 46 + nameLength + extraLength + commentLength;
    if (end > footer || nameLength < 1 || nameLength > 1024 || extraLength || disk || version > 20 ||
        (flags & ~0x800) || (method !== 0 && method !== 8) ||
        compressed === 0xFFFFFFFF || uncompressed === 0xFFFFFFFF ||
        ((madeBy >>> 8) === 3 && (mode & 0xF000) !== 0 && (mode & 0xF000) !== 0x8000)) {
      throw new Error('Unsupported ZIP entry');
    }
    const nameBytes = zip.subarray(cursor + 46, cursor + 46 + nameLength);
    const path = safePath(utf8.decode(nameBytes));
    if (names.has(path)) throw new Error('Duplicate ZIP path');
    names.add(path);
    if (localOffset + 30 > directoryOffset || zip.readUInt32LE(localOffset) !== 0x04034B50) throw new Error('Invalid ZIP local entry');
    const localNameLength = zip.readUInt16LE(localOffset + 26);
    const localExtraLength = zip.readUInt16LE(localOffset + 28);
    const start = localOffset + 30 + localNameLength + localExtraLength;
    const dataEnd = start + compressed;
    if (localNameLength !== nameLength || localExtraLength || dataEnd > directoryOffset ||
        zip.readUInt16LE(localOffset + 4) !== version || zip.readUInt16LE(localOffset + 6) !== flags ||
        zip.readUInt16LE(localOffset + 8) !== method || zip.readUInt32LE(localOffset + 14) !== checksum ||
        zip.readUInt32LE(localOffset + 18) !== compressed || zip.readUInt32LE(localOffset + 22) !== uncompressed ||
        !zip.subarray(localOffset + 30, localOffset + 30 + nameLength).equals(nameBytes)) {
      throw new Error('ZIP local and central entries differ');
    }
    if (uncompressed > MAX_BYTES - total) throw new Error('ZIP uncompressed byte limit exceeded');
    if (method === 8 && uncompressed > compressed * MAX_COMPRESSION_RATIO) {
      throw new Error('ZIP compression ratio limit exceeded');
    }
    const source = zip.subarray(start, dataEnd);
    if (method === 0 && compressed !== uncompressed) throw new Error('Invalid stored ZIP size');
    const bytes = method === 0 ? source : inflateRawSync(source, { maxOutputLength: uncompressed + 1 });
    if (bytes.length !== uncompressed || crc32(bytes) !== checksum) throw new Error('ZIP size or checksum mismatch');
    const text = utf8.decode(bytes);
    if (text.length > 100000) throw new Error('ZIP text entry limit exceeded');
    total += bytes.length;
    entries.push({ path, text });
    spans.push([localOffset, dataEnd]);
    cursor = end;
  }
  if (cursor !== footer) throw new Error('ZIP central directory size mismatch');
  spans.sort((a, b) => a[0] - b[0]);
  let end = 0;
  for (const [start, next] of spans) {
    if (start !== end) throw new Error('ZIP local entries overlap or contain gaps');
    end = next;
  }
  if (end !== directoryOffset) throw new Error('ZIP local entry region invalid');
  return entries;
}
function createArchiveModule(config) {
  const root = config?.root === undefined ? undefined : configuredRoot(config.root);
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
    { name: 'archive.zip.extractText', version: VERSION, description: 'Extract bounded UTF-8 text entries from a strict ZIP subset.', risk: 'read',
      inputJsonSchema: schema(zipInput, ['zipBase64']),
      outputJsonSchema: schema({ entries: entriesSchema }, ['entries']),
      async execute({ zipBase64 }, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const entries = extractText(zipBase64);
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        return { entries };
      } },
    { name: 'archive.zip.inspectText', version: VERSION, description: 'List validated UTF-8 text entries and their decoded sizes from a strict ZIP subset.', risk: 'read',
      inputJsonSchema: schema(zipInput, ['zipBase64']),
      outputJsonSchema: schema({ entries: { type: 'array', maxItems: 100, items: schema({
        path: pathSchema, byteLength: { type: 'integer', minimum: 0, maximum: MAX_BYTES },
        characterLength: { type: 'integer', minimum: 0, maximum: 100000 },
      }, ['path', 'byteLength', 'characterLength']) } }, ['entries']),
      async execute({ zipBase64 }, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const entries = extractText(zipBase64).map(({ path, text }) => ({
          path, byteLength: Buffer.byteLength(text, 'utf8'), characterLength: text.length,
        }));
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        return { entries };
      } },
    { name: 'archive.zip.extractFiles', version: VERSION, description: 'Extract bounded ZIP files into a configured Linux root without overwriting.', risk: 'write',
      inputJsonSchema: schema({ zipBase64: { type: 'string', minLength: 1, maxLength: 2800000 },
        destination: { type: 'string', minLength: 1, maxLength: 1024 } }, ['zipBase64', 'destination']),
      outputJsonSchema: schema({ status: { type: 'string', enum: ['completed', 'partial'] },
        createdFiles: { type: 'array', maxItems: 100, items: { ...pathSchema } },
        createdDirectories: { type: 'array', maxItems: 100, items: { ...pathSchema } },
        error: { type: 'string', maxLength: 2000 } }, ['status', 'createdFiles', 'createdDirectories', 'error']),
      async execute({ zipBase64, destination }, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        return extractToFilesystem(zipBase64, root, destination, context?.signal);
      } },
  ];
  return { manifest: { name: '@veil-runtime/capabilities-archive', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['Linux procfs and trusted host-configured root for archive.zip.extractFiles'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createArchiveModule };
