'use strict';
const yauzl = require('yauzl');
const readExcelFile = require('read-excel-file/node').default;
const { fork } = require('node:child_process');
const path = require('node:path');
const { inspectRelationships } = require('./office-xml.js');
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function columnIndex(letters) {
  let value = 0;
  for (const letter of letters.toUpperCase()) value = value * 26 + (letter.charCodeAt(0) - 64);
  return value;
}

function inspectSheetBounds(content) {
  const refs = [];
  const dimension = /<(?:[\w.]+:)?dimension\b[^>]*\bref\s*=\s*["']([^"']+)["']/i.exec(content);
  if (dimension) refs.push(...dimension[1].split(':'));
  for (const match of content.matchAll(/<(?:[\w.]+:)?c\b[^>]*\br\s*=\s*["']([A-Za-z]+)(\d+)["']/g)) {
    refs.push(`${match[1]}${match[2]}`);
  }
  let rows = 0;
  for (const match of content.matchAll(/<(?:[\w.]+:)?row\b([^>]*)>/g)) {
    if (++rows > 1001) throw new Error('XLSX sheet shape limit exceeded');
    const row = /(?:^|\s)r\s*=\s*["'](\d+)["']/.exec(match[1]);
    if (row && Number(row[1]) > 1001) throw new Error('XLSX sheet shape limit exceeded');
  }
  if (refs.length > 40040 || (content.match(/<(?:[\w.]+:)?c\b/g) || []).length > 40040) {
    throw new Error('XLSX sheet shape limit exceeded');
  }
  for (const ref of refs) {
    const parsed = /^([A-Za-z]+)(\d+)$/.exec(ref.trim());
    if (!parsed) throw new Error('XLSX sheet shape limit exceeded');
    if (columnIndex(parsed[1]) > 40 || Number(parsed[2]) > 1001) throw new Error('XLSX sheet shape limit exceeded');
  }
}

function inspectZip(bytes) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(bytes, { lazyEntries: true, autoClose: true, validateEntrySizes: true }, (error, zip) => {
      if (error) return reject(error);
      let count = 0;
      let total = 0;
      let finished = false;
      const names = new Set();
      const fail = reason => { if (!finished) { finished = true; zip.close(); reject(new Error(reason)); } };
      zip.on('error', error => fail(error.message));
      zip.on('entry', entry => {
        count++;
        total += entry.uncompressedSize;
        const name = entry.fileName.toLowerCase();
        if (count > 200 || total > 8000000 || entry.uncompressedSize > 2000000 ||
            entry.fileName.length > 512 || entry.fileName.startsWith('/') || entry.fileName.includes('\\') ||
            entry.fileName.split('/').some(part => part === '..' || part === '.') ||
            names.has(name) || /(?:^|\/)(?:vbaProject\.bin|externalLinks|embeddings|activeX)(?:\/|$)/i.test(entry.fileName) ||
            ((entry.externalFileAttributes >>> 16) & 0xF000) === 0xA000 ||
            (entry.generalPurposeBitFlag & 1) ||
            (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) ||
            (entry.compressedSize && entry.uncompressedSize > entry.compressedSize * 1000)) {
          return fail('Unsupported or oversized XLSX ZIP entry');
        }
        names.add(name);
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return fail(streamError.message);
          let observed = 0;
          let crc = 0xFFFFFFFF;
          const xml = /(?:\.xml|\.rels)$/i.test(name) || name === '[content_types].xml';
          const chunks = xml ? [] : null;
          stream.on('data', chunk => {
            observed += chunk.length;
            for (const byte of chunk) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
            if (observed > 2000000 || observed > entry.uncompressedSize) {
              stream.destroy();
              fail('XLSX expanded entry limit exceeded');
            }
            if (xml && !finished) chunks.push(chunk);
          });
          stream.on('error', streamError => fail(streamError.message));
          stream.on('end', () => {
            if (observed !== entry.uncompressedSize) return fail('XLSX expanded entry size mismatch');
            if (((crc ^ 0xFFFFFFFF) >>> 0) !== entry.crc32) return fail('XLSX entry CRC mismatch');
            if (xml) {
              const content = Buffer.concat(chunks).toString('utf8');
              if (content.includes('\uFFFD') || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(content) ||
                  /TargetMode\s*=\s*["']External["']/i.test(content)) return fail('Unsupported XLSX XML');
              if (name.endsWith('.rels')) {
                try { inspectRelationships(content); } catch (error) { return fail(error.message); }
              }
              if (/^xl\/worksheets\/[^/]+\.xml$/.test(name)) {
                try { inspectSheetBounds(content); } catch (error) { return fail(error.message); }
              }
            }
            if (!finished) zip.readEntry();
          });
        });
      });
      zip.on('end', () => { if (!finished) { finished = true; resolve(); } });
      zip.readEntry();
    });
  });
}

async function parseWorkbook(encoded) {
  if (typeof encoded !== 'string' || encoded.length > 3000000 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('Invalid XLSX base64');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > 2000000) throw new Error('XLSX input limit exceeded');
  await inspectZip(bytes);
  const sheets = await readExcelFile(bytes);
  if (!Array.isArray(sheets) || !sheets.length || sheets.length > 10) throw new Error('XLSX sheet limit exceeded');
  let characters = 0;
  return { sheets: sheets.map(({ sheet, data }) => {
    if (typeof sheet !== 'string' || sheet.length > 100 || !Array.isArray(data) || data.length > 1001) throw new Error('XLSX sheet shape limit exceeded');
    return { name: sheet, rows: data.map(row => {
      if (!Array.isArray(row) || row.length > 40) throw new Error('XLSX row width limit exceeded');
      return row.map(value => {
        const kind = value instanceof Date ? 'date' : value === null ? 'blank' :
          typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'text';
        if (value instanceof Date) {
          if (!Number.isFinite(value.getTime())) throw new Error('Invalid XLSX date');
          value = value.toISOString();
        }
        if (value !== null && typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') throw new Error('Unsupported XLSX cell');
        if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid XLSX number');
        if (typeof value === 'string') { characters += value.length; if (value.length > 2000 || characters > 200000) throw new Error('XLSX text limit exceeded'); }
        return { kind, value: value === null ? '' : String(value) };
      });
    }) };
  }) };
}

async function readGeneralWorkbook(encoded, signal) {
  if (typeof encoded !== 'string' || encoded.length > 3000000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('Invalid XLSX base64');
  if (signal?.aborted) throw new Error('Operation cancelled');
  return new Promise((resolve, reject) => {
    const child = fork(path.join(__dirname, 'xlsx-reader-worker.js'), [], {
      execArgv: ['--max-old-space-size=64'], stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    });
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      if (child.connected) child.disconnect();
      if (child.exitCode === null) child.kill('SIGKILL');
      if (error) reject(error); else resolve(result);
    };
    const abort = () => finish(new Error('Operation cancelled'));
    const timer = setTimeout(() => finish(new Error('XLSX parsing time limit exceeded')), 5000);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) return abort();
    child.once('message', message => message?.error ? finish(new Error(message.error)) : finish(null, message?.result));
    child.once('error', error => finish(new Error(`XLSX parser failed: ${error.message}`)));
    child.once('exit', (code, termination) => finish(new Error(`XLSX parser exited (${termination || code})`)));
    child.send(encoded, error => { if (error) finish(new Error(`XLSX parser failed: ${error.message}`)); });
  });
}
module.exports = { readGeneralWorkbook, parseWorkbook };
