'use strict';

const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const LIMIT = 200000;
const VERSION = '0.1.0';
const filePath = { type: 'string', minLength: 1, maxLength: 1024 };
const content = { type: 'string', maxLength: LIMIT };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const flags = fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK;

function configuredRoot(root) {
  if (process.platform !== 'linux') throw new Error('Filesystem capabilities require Linux procfs');
  if (typeof root !== 'string' || !path.isAbsolute(root) || root.includes('\0')) throw new Error('An absolute filesystem root is required');
  const canonical = fs.realpathSync(root);
  if (canonical !== path.resolve(root) || !fs.statSync(canonical).isDirectory()) throw new Error('Root must be a real directory without links');
  return canonical;
}

function partsFor(root, input) {
  if (typeof input !== 'string' || !input || input.includes('\0')) throw new Error('A relative file path is required');
  if (path.isAbsolute(input)) throw new Error('Absolute file paths are not allowed');
  const parts = input.split('/');
  if (parts.length > 64 || parts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) throw new Error('Invalid relative file path');
  const selected = path.resolve(root, ...parts);
  const relative = path.relative(root, selected);
  if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('Path is outside configured root');
  return parts;
}

function listPath(root, input) {
  if (input === '.') return [];
  return partsFor(root, input);
}

async function withListedDirectory(root, input, action) {
  const parts = listPath(root, input);
  const handles = [];
  try {
    let directory = await fsp.open(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
    handles.push(directory);
    if (await fsp.realpath(`/proc/self/fd/${directory.fd}`) !== root) throw new Error('Root changed');
    for (const part of parts) {
      const selected = `/proc/self/fd/${directory.fd}/${part}`;
      const stat = await fsp.lstat(selected);
      if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Path contains a link or non-directory');
      directory = await fsp.open(selected, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
      handles.push(directory);
    }
    return await action(directory, handles);
  } finally {
    const results = await Promise.allSettled(handles.map(handle => handle.close()));
    const rejected = results.find(result => result.status === 'rejected');
    if (rejected) throw rejected.reason;
  }
}

async function withParent(root, input, action) {
  const parts = partsFor(root, input);
  const handles = [];
  try {
    let directory = await fsp.open(root, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
    handles.push(directory);
    if (await fsp.realpath(`/proc/self/fd/${directory.fd}`) !== root) throw new Error('Root changed');
    for (const part of parts.slice(0, -1)) {
      const selected = `/proc/self/fd/${directory.fd}/${part}`;
      const stat = await fsp.lstat(selected);
      if (stat.isSymbolicLink() || !stat.isDirectory()) throw new Error('Path contains a link or non-directory');
      directory = await fsp.open(selected, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | flags);
      handles.push(directory);
    }
    return await action(`/proc/self/fd/${directory.fd}/${parts.at(-1)}`, handles);
  } finally {
    const results = await Promise.allSettled(handles.map(handle => handle.close()));
    const rejected = results.find(result => result.status === 'rejected');
    if (rejected) throw rejected.reason;
  }
}

async function opened(root, input, signal, action) {
  return withParent(root, input, async (selected, handles) => {
    if (signal?.aborted) throw new Error('Operation cancelled');
    const before = await fsp.lstat(selected);
    if (!before.isFile() || before.isSymbolicLink() || before.nlink !== 1) throw new Error('Only regular single-link files are allowed');
    if (before.size > LIMIT) throw new Error('File exceeds 200000-byte limit');
    const handle = await fsp.open(selected, fs.constants.O_RDONLY | flags);
    handles.push(handle);
    const actual = await handle.stat();
    if (actual.dev !== before.dev || actual.ino !== before.ino || actual.nlink !== 1 || !actual.isFile()) throw new Error('File identity changed');
    const real = await fsp.realpath(`/proc/self/fd/${handle.fd}`);
    const relative = path.relative(root, real);
    if (!relative || relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('File escaped configured root');
    return action(handle, actual);
  });
}

async function readBounded(handle, signal) {
  const buffer = Buffer.alloc(LIMIT + 1);
  let length = 0;
  while (length < buffer.length) {
    if (signal?.aborted) throw new Error('Operation cancelled');
    const result = await handle.read(buffer, length, buffer.length - length, length);
    if (!result.bytesRead) break;
    length += result.bytesRead;
  }
  if (length > LIMIT) throw new Error('File exceeds 200000-byte limit');
  if (signal?.aborted) throw new Error('Operation cancelled');
  return buffer.subarray(0, length);
}

function capability(name, description, risk, inputJsonSchema, outputJsonSchema, execute) {
  return { name, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)),
    outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)), execute };
}

function createFilesystemModule(config) {
  const root = configuredRoot(config?.root);
  const capabilities = [
    capability('file.readText', 'Read a confined UTF-8 file up to 200000 bytes.', 'read',
      schema({ path: filePath }, ['path']), schema({ content }, ['content']),
      async (input, context) => opened(root, input.path, context?.signal, async handle => {
        const bytes = await readBounded(handle, context?.signal);
        const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
        return { content: decoded };
      })),
    capability('file.metadata', 'Read confined file size and modification time.', 'read',
      schema({ path: filePath }, ['path']), schema({ size: { type: 'integer', minimum: 0, maximum: LIMIT }, modifiedMs: { type: 'number', minimum: 0 } }, ['size', 'modifiedMs']),
      async (input, context) => opened(root, input.path, context?.signal, async (handle, stat) => ({ size: stat.size, modifiedMs: stat.mtimeMs }))),
    capability('file.hashSha256', 'Hash a confined file with SHA-256.', 'read',
      schema({ path: filePath }, ['path']), schema({ sha256: { type: 'string', minLength: 64, maxLength: 64 } }, ['sha256']),
      async (input, context) => opened(root, input.path, context?.signal, async handle => ({ sha256: createHash('sha256').update(await readBounded(handle, context?.signal)).digest('hex') }))),
    capability('file.createText', 'Create a new confined UTF-8 file without replacing an existing path.', 'write',
      schema({ path: filePath, content }, ['path', 'content']), schema({ bytesWritten: { type: 'integer', minimum: 0, maximum: LIMIT } }, ['bytesWritten']),
      async (input, context) => withParent(root, input.path, async (selected, handles) => {
        const bytes = Buffer.from(input.content, 'utf8');
        if (bytes.length > LIMIT) throw new Error('Content exceeds 200000-byte limit');
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const handle = await fsp.open(selected, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | flags, 0o600);
        handles.push(handle);
        try {
          await handle.writeFile(bytes);
          await handle.sync();
          if (context?.signal?.aborted) throw new Error('Operation cancelled');
        } catch (error) {
          const opened = await handle.stat().catch(() => null);
          const current = await fsp.lstat(selected).catch(() => null);
          if (opened && current && opened.dev === current.dev && opened.ino === current.ino) {
            await fsp.unlink(selected).catch(() => {});
          }
          throw error;
        }
        return { bytesWritten: bytes.length };
      })),
    capability('file.copy', 'Copy a confined regular file to a new confined path.', 'write',
      schema({ source: filePath, destination: filePath }, ['source', 'destination']),
      schema({ bytesCopied: { type: 'integer', minimum: 0, maximum: LIMIT } }, ['bytesCopied']),
      async (input, context) => opened(root, input.source, context?.signal, async source => {
        const bytes = await readBounded(source, context?.signal);
        return withParent(root, input.destination, async (selected, handles) => {
          if (context?.signal?.aborted) throw new Error('Operation cancelled');
          const target = await fsp.open(selected, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | flags, 0o600);
          handles.push(target);
          try {
            await target.writeFile(bytes);
            await target.sync();
            if (context?.signal?.aborted) throw new Error('Operation cancelled');
          } catch (error) {
            const openedTarget = await target.stat().catch(() => null);
            const current = await fsp.lstat(selected).catch(() => null);
            if (openedTarget && current && openedTarget.dev === current.dev && openedTarget.ino === current.ino) {
              await fsp.unlink(selected).catch(() => {});
            }
            throw error;
          }
          return { bytesCopied: bytes.length };
        });
      })),
    capability('directory.list', 'List at most 1000 entries in a confined directory. Use path "." for the configured root.', 'read',
      schema({ path: filePath }, ['path']),
      schema({ entries: { type: 'array', maxItems: 1000, items: schema({ name: { type: 'string', minLength: 1 }, kind: { type: 'string', enum: ['file', 'directory', 'link', 'other'] } }, ['name', 'kind']) } }, ['entries']),
      async (input, context) => withListedDirectory(root, input.path, async directory => {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const real = await fsp.realpath(`/proc/self/fd/${directory.fd}`);
        const relative = path.relative(root, real);
        if (relative === '..' || relative.startsWith('..' + path.sep) || path.isAbsolute(relative)) throw new Error('Directory escaped configured root');
        if (input.path === '.' ? real !== root : !relative) throw new Error('Directory escaped configured root');
        const entries = [];
        const listing = await fsp.opendir(`/proc/self/fd/${directory.fd}`);
        for await (const entry of listing) {
          if (context?.signal?.aborted) throw new Error('Operation cancelled');
          if (entries.length === 1000) throw new Error('Directory entry limit exceeded');
          entries.push({ name: entry.name, kind: entry.isFile() ? 'file' : entry.isDirectory() ? 'directory' : entry.isSymbolicLink() ? 'link' : 'other' });
        }
        entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
        return { entries };
      })),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-filesystem', version: VERSION,
    description: 'Confined Linux filesystem operations', capabilities: capabilities.map(item => item.name),
    providerRequirements: ['Linux procfs', 'host-configured trusted root'], operator: { minVersion: '1.1.0' } }, capabilities };
}

module.exports = { createFilesystemModule };
