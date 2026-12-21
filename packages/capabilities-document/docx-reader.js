'use strict';
const yauzl = require('yauzl');
const { Worker } = require('node:worker_threads');
const path = require('node:path');
const { inspectRelationships } = require('./office-xml.js');
const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function preflight(bytes) {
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
        const name = entry.fileName.toLowerCase();
        count++;
        total += entry.uncompressedSize;
        if (count > 200 || total > 8000000 || entry.uncompressedSize > 2000000 ||
            !entry.fileName || entry.fileName.length > 512 || entry.fileName.startsWith('/') || entry.fileName.includes('\\') ||
            entry.fileName.split('/').some(part => part === '.' || part === '..') || names.has(name) ||
            /(?:^|\/)(?:vbaproject\.bin|externallinks|embeddings|activex)(?:\/|$)/i.test(entry.fileName) ||
            ((entry.externalFileAttributes >>> 16) & 0xF000) === 0xA000 ||
            (entry.generalPurposeBitFlag & 1) || (entry.compressionMethod !== 0 && entry.compressionMethod !== 8) ||
            (entry.compressedSize && entry.uncompressedSize > entry.compressedSize * 1000)) return fail('Unsupported DOCX ZIP entry');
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
            if (observed > 2000000 || observed > entry.uncompressedSize) { stream.destroy(); fail('DOCX expanded entry limit exceeded'); }
            if (xml && !finished) chunks.push(chunk);
          });
          stream.on('error', error => fail(error.message));
          stream.on('end', () => {
            if (observed !== entry.uncompressedSize) return fail('DOCX expanded entry size mismatch');
            if (((crc ^ 0xFFFFFFFF) >>> 0) !== entry.crc32) return fail('DOCX entry CRC mismatch');
            if (xml) {
              const content = Buffer.concat(chunks).toString('utf8');
              if (content.includes('\uFFFD') || /<!\s*(?:DOCTYPE|ENTITY)\b/i.test(content) ||
                  /TargetMode\s*=\s*["']External["']/i.test(content)) return fail('Unsupported DOCX XML');
              if (name.endsWith('.rels')) {
                try { inspectRelationships(content); } catch (error) { return fail(error.message); }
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

async function readDocxText(encoded, signal) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 2800000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('Invalid DOCX base64');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > 2000000) throw new Error('DOCX input limit exceeded');
  await preflight(bytes);
  if (signal?.aborted) throw new Error('Operation cancelled');
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'docx-reader-worker.js'), { workerData: bytes,
      resourceLimits: { maxOldGenerationSizeMb: 64, maxYoungGenerationSizeMb: 16, stackSizeMb: 2 } });
    let settled = false;
    const finish = (error, result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      worker.terminate().catch(() => {});
      if (error) reject(error); else resolve(result);
    };
    const abort = () => finish(new Error('Operation cancelled'));
    const timer = setTimeout(() => finish(new Error('DOCX parsing time limit exceeded')), 3000);
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    worker.once('message', message => message.error ? finish(new Error(message.error)) : finish(null, message.result));
    worker.once('error', error => finish(error));
    worker.once('exit', code => { if (code !== 0) finish(new Error('DOCX parser worker exited')); });
  });
}
module.exports = { readDocxText };
