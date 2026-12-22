'use strict';

const VERSION = '0.1.0';
const keySchema = { type: 'string', minLength: 1, maxLength: 512 };
const contentSchema = { type: 'string', maxLength: 200000 };
const schema = (properties, required) => ({ type: 'object', additionalProperties: false,
  properties: JSON.parse(JSON.stringify(properties)), required });

function safeKey(key, allowEmpty = false, allowTrailingSlash = false) {
  const segments = allowTrailingSlash && key.endsWith('/') ? key.slice(0, -1) : key;
  if (typeof key !== 'string' || (!allowEmpty && !key) || key.length > 512 ||
    key.includes('\0') || key.includes('\\') || key.startsWith('/') ||
    (segments && segments.split('/').some(part => !part || part === '.' || part === '..'))) {
    throw new Error('Object key must be a normalized relative slash path');
  }
  return key;
}

function createObjectStorageModule(config) {
  if (!config || typeof config.bucket !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(config.bucket)) {
    throw new Error('A host-selected bucket name is required');
  }
  const provider = config.provider;
  if (!provider || typeof provider.get !== 'function' || typeof provider.put !== 'function' ||
    typeof provider.delete !== 'function' || typeof provider.list !== 'function') {
    throw new Error('A scoped object store provider is required');
  }
  function capability(name, description, risk, inputJsonSchema, outputJsonSchema, work) {
    return { name, version: VERSION, description, risk, inputJsonSchema, outputJsonSchema,
      async execute(input, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        return work(input, context?.signal);
      },
    };
  }
  const capabilities = [
    capability('object.text.get', 'Read bounded UTF-8 text from the configured bucket.', 'read',
      schema({ key: keySchema }, ['key']),
      schema({ found: { type: 'boolean' }, content: contentSchema }, ['found', 'content']),
      async ({ key }, signal) => {
        const value = await provider.get(safeKey(key), signal);
        if (value === null) return { found: false, content: '' };
        if (typeof value !== 'string' || value.length > 200000) throw new Error('Provider returned invalid or oversized text');
        return { found: true, content: value };
      }),
    capability('object.text.put', 'Write bounded UTF-8 text to the configured bucket.', 'write',
      schema({ key: keySchema, content: contentSchema }, ['key', 'content']),
      schema({ stored: { type: 'boolean', const: true } }, ['stored']),
      async ({ key, content }, signal) => {
        await provider.put(safeKey(key), content, signal);
        return { stored: true };
      }),
    capability('object.delete', 'Delete one key from the configured bucket.', 'destructive',
      schema({ key: keySchema }, ['key']),
      schema({ deleted: { type: 'boolean', const: true } }, ['deleted']),
      async ({ key }, signal) => {
        await provider.delete(safeKey(key), signal);
        return { deleted: true };
      }),
    capability('object.keys.list', 'List bounded keys by a normalized prefix.', 'read',
      schema({ prefix: { type: 'string', maxLength: 512 }, limit: { type: 'integer', minimum: 1, maximum: 1000 } },
        ['prefix', 'limit']),
      schema({ keys: { type: 'array', maxItems: 1000, items: keySchema } }, ['keys']),
      async ({ prefix, limit }, signal) => {
        const keys = await provider.list(safeKey(prefix, true, true), limit, signal);
        if (!Array.isArray(keys) || keys.length > limit || keys.some(key => safeKey(key) !== key)) {
          throw new Error('Provider returned invalid keys');
        }
        return { keys };
      }),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-object-storage', version: VERSION,
    description: 'Host-scoped object storage operations', capabilities: capabilities.map(item => item.name),
    providerRequirements: ['host-supplied scoped object storage provider'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}

module.exports = { createObjectStorageModule };
