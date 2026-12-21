'use strict';
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const yauzl = require('yauzl');

const crcTable = Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xEDB88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});
function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function configuredRoot(root) {
  if (process.platform !== 'linux') throw new Error('ZIP filesystem extraction requires Linux procfs');
  if (typeof root !== 'string' || !path.isAbsolute(root) || root.includes('\0')) throw new Error('An absolute archive root is required');
  const canonical = fs.realpathSync(root);
  if (canonical !== path.resolve(root) || !fs.statSync(root).isDirectory()) throw new Error('Archive root must be a real directory');
  return canonical;
}
function partsFor(name, directory = false) {
  if (typeof name !== 'string' || !name || name.length > 1024 || name.startsWith('/') || name.includes('\\') || name.includes('\0')) throw new Error('Unsafe ZIP path');
  const parts = name.replace(/\/$/, '').split('/');
  if (parts.length > 64 || parts.some(part => !part || part === '.' || part === '..' || part.includes(':'))) throw new Error('Unsafe ZIP path');
  if (!directory && name.endsWith('/')) throw new Error('Unsafe ZIP file path');
  return parts;
}
function inspect(encoded) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > 2800000 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error('Invalid ZIP base64');
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > 2000000) throw new Error('ZIP input limit exceeded');
  return new Promise((resolve, reject) => {
    yauzl.fromBuffer(bytes, { lazyEntries: true, autoClose: true, validateEntrySizes: true }, (error, zip) => {
      if (error) return reject(error);
      const entries = [];
      const names = new Set();
      let total = 0;
      let done = false;
      const fail = reason => { if (!done) { done = true; zip.close(); reject(new Error(reason)); } };
      zip.on('error', error => fail(error.message));
      zip.on('entry', entry => {
        const directory = entry.fileName.endsWith('/');
        let parts;
        try { parts = partsFor(entry.fileName, directory); } catch (error) { return fail(error.message); }
        const name = parts.join('/');
        const kind = (entry.externalFileAttributes >>> 16) & 0xF000;
        total += entry.uncompressedSize;
        if (entries.length >= 100 || total > 8000000 || entry.uncompressedSize > 1000000 ||
            names.has(name.toLowerCase()) || (kind && kind !== (directory ? 0x4000 : 0x8000)) ||
            entry.generalPurposeBitFlag & 1 || ![0, 8].includes(entry.compressionMethod) ||
            (entry.compressedSize && entry.uncompressedSize > entry.compressedSize * 1000) ||
            (directory && (entry.uncompressedSize || entry.compressedSize))) return fail('Unsupported or oversized ZIP entry');
        names.add(name.toLowerCase());
        if (directory) { entries.push({ name, parts, directory, bytes: null }); zip.readEntry(); return; }
        zip.openReadStream(entry, (streamError, stream) => {
          if (streamError) return fail(streamError.message);
          const chunks = [];
          let observed = 0;
          stream.on('data', chunk => {
            observed += chunk.length;
            if (observed > entry.uncompressedSize || observed > 1000000) { stream.destroy(); fail('ZIP expanded entry limit exceeded'); }
            if (!done) chunks.push(chunk);
          });
          stream.on('error', error => fail(error.message));
          stream.on('end', () => {
            if (done) return;
            const content = Buffer.concat(chunks);
            if (content.length !== entry.uncompressedSize || crc32(content) !== entry.crc32) return fail('ZIP size or CRC mismatch');
            entries.push({ name, parts, directory, bytes: content });
            zip.readEntry();
          });
        });
      });
      zip.on('end', () => {
        if (done) return;
        const directories = new Set();
        for (const entry of entries) for (let i = 1; i < entry.parts.length; i++) {
          const prefix = entry.parts.slice(0, i).join('/').toLowerCase();
          if (entries.some(other => other.name.toLowerCase() === prefix && !other.directory)) return fail('ZIP file and directory conflict');
          directories.add(prefix);
        }
        for (const entry of entries) if (entry.directory) directories.add(entry.name.toLowerCase());
        if (directories.size > 100) return fail('ZIP directory limit exceeded');
        done = true; resolve(entries);
      });
      zip.readEntry();
    });
  });
}
async function extractToFilesystem(encoded, root, destination, signal) {
  if (!root) throw new Error('Archive extraction requires a configured root');
  const entries = await inspect(encoded);
  const destinationParts = destination === '.' ? [] : partsFor(destination);
  const flags = fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;
  const opened = [];
  const createdFiles = [];
  const createdDirectories = [];
  const withinRoot = async handle => {
    const real = await fsp.realpath(`/proc/self/fd/${handle.fd}`);
    if (real !== root && !real.startsWith(root + path.sep)) throw new Error('Archive destination moved outside root');
  };
  async function child(parent, name, create, relative) {
    await withinRoot(parent);
    const selected = `/proc/self/fd/${parent.fd}/${name}`;
    let before;
    try { before = await fsp.lstat(selected); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (!before) {
      if (!create) throw new Error('Archive destination directory is missing');
      await fsp.mkdir(selected, { mode: 0o700 });
      createdDirectories.push(relative);
      before = await fsp.lstat(selected);
    }
    if (!before.isDirectory() || before.isSymbolicLink()) throw new Error('Archive path contains a link or non-directory');
    const handle = await fsp.open(selected, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
    opened.push(handle);
    const actual = await handle.stat();
    if (actual.dev !== before.dev || actual.ino !== before.ino) throw new Error('Archive directory identity changed');
    await withinRoot(handle);
    return handle;
  }
  try {
    let base = await fsp.open(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
    opened.push(base);
    if (await fsp.realpath(`/proc/self/fd/${base.fd}`) !== root) throw new Error('Archive root changed');
    for (const part of destinationParts) base = await child(base, part, false, '');
    for (const entry of entries) {
      if (signal?.aborted) throw new Error('Operation cancelled');
      let parent = base;
      for (let i = 0; i < entry.parts.length - (entry.directory ? 0 : 1); i++) {
        parent = await child(parent, entry.parts[i], true, entry.parts.slice(0, i + 1).join('/'));
      }
      if (entry.directory) continue;
      await withinRoot(parent);
      const selected = `/proc/self/fd/${parent.fd}/${entry.parts.at(-1)}`;
      const file = await fsp.open(selected, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | flags, 0o600);
      opened.push(file);
      try {
        await file.writeFile(entry.bytes);
        await file.sync();
        if (signal?.aborted) throw new Error('Operation cancelled');
        createdFiles.push(entry.name);
      } catch (error) {
        const actual = await file.stat().catch(() => null);
        const current = await fsp.lstat(selected).catch(() => null);
        if (actual && current && actual.dev === current.dev && actual.ino === current.ino) await fsp.unlink(selected).catch(() => {});
        throw error;
      }
    }
    return { status: 'completed', createdFiles, createdDirectories, error: '' };
  } catch (error) {
    if (!createdFiles.length && !createdDirectories.length) throw error;
    return { status: 'partial', createdFiles, createdDirectories, error: String(error.message).slice(0, 2000) };
  } finally {
    await Promise.allSettled(opened.map(handle => handle.close()));
  }
}
module.exports = { configuredRoot, extractToFilesystem };
