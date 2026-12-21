'use strict';
const yauzl = require('yauzl');
const readExcelFile = require('read-excel-file/node').default;

function inspectZip(bytes) {
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(bytes, { lazyEntries: true, autoClose: true, validateEntrySizes: true }, (error, zip) => {
      if (error) return reject(error);
      let count = 0;
      let total = 0;
      let finished = false;
      const fail = reason => { if (!finished) { finished = true; zip.close(); reject(new Error(reason)); } };
      zip.on('error', error => fail(error.message));
      zip.on('entry', entry => {
        count++;
        total += entry.uncompressedSize;
        if (count > 200 || total > 8000000 || entry.uncompressedSize > 2000000 ||
            entry.fileName.length > 512 || entry.fileName.startsWith('/') || entry.fileName.includes('\\') ||
            entry.fileName.split('/').some(part => part === '..' || part === '.') ||
            (entry.generalPurposeBitFlag & 1) ||
            (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) ||
            (entry.compressedSize && entry.uncompressedSize > entry.compressedSize * 1000)) {
          return fail('Unsupported or oversized XLSX ZIP entry');
        }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return fail(streamError.message);
          let observed = 0;
          stream.on('data', chunk => {
            observed += chunk.length;
            if (observed > 2000000 || observed > entry.uncompressedSize) {
              stream.destroy();
              fail('XLSX expanded entry limit exceeded');
            }
          });
          stream.on('error', streamError => fail(streamError.message));
          stream.on('end', () => {
            if (observed !== entry.uncompressedSize) return fail('XLSX expanded entry size mismatch');
            if (!finished) zip.readEntry();
          });
        });
      });
      zip.on('end', () => { if (!finished) { finished = true; resolve(); } });
      zip.readEntry();
    });
  });
}

async function readGeneralWorkbook(encoded) {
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
        if (value instanceof Date) value = value.toISOString();
        if (value !== null && typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') throw new Error('Unsupported XLSX cell');
        if (typeof value === 'number' && !Number.isFinite(value)) throw new Error('Invalid XLSX number');
        if (typeof value === 'string') { characters += value.length; if (value.length > 2000 || characters > 200000) throw new Error('XLSX text limit exceeded'); }
        return { kind, value: value === null ? '' : String(value) };
      });
    }) };
  }) };
}
module.exports = { readGeneralWorkbook };
