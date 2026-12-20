'use strict';
const VERSION = '0.1.0';
const name = { type: 'string', minLength: 1, maxLength: 128 };
const detail = { type: 'string', maxLength: 4096 };
function schema(properties, required) { return { type: 'object', properties, required, additionalProperties: false }; }
function validName(value) { return /^[A-Za-z][A-Za-z0-9_.-]{0,127}$/.test(value); }
function createOperationsModule(options = {}) {
  const checks = new Map(Object.entries(options.checks ?? {}));
  const diagnostics = new Map(Object.entries(options.diagnostics ?? {}));
  for (const table of [checks, diagnostics]) for (const [key, action] of table) {
    if (!validName(key) || typeof action !== 'function') throw new Error('Invalid configured operation');
  }
  if (options.metadata !== undefined && typeof options.metadata !== 'function') throw new Error('Invalid metadata provider');
  async function call(table, key, signal) {
    if (signal?.aborted) throw new Error('Operation cancelled');
    const action = table.get(key);
    if (!action) throw new Error('Operation is not configured');
    const result = await action(signal);
    if (signal?.aborted) throw new Error('Operation cancelled');
    return result;
  }
  const checkOutput = schema({ healthy: { type: 'boolean' }, detail }, ['healthy', 'detail']);
  const resultItem = schema({ name, healthy: { type: 'boolean' }, detail }, ['name', 'healthy', 'detail']);
  const specs = [
    ['operations.health.check', 'Run one host configured health probe.', 'write', schema({ name }, ['name']), checkOutput,
      async (input, context) => call(checks, input.name, context?.signal)],
    ['operations.health.batch', 'Run up to twenty named health probes.', 'write',
      schema({ names: { type: 'array', minItems: 1, maxItems: 20, items: name } }, ['names']),
      schema({ results: { type: 'array', maxItems: 20, items: resultItem } }, ['results']),
      async (input, context) => {
        const results = [];
        for (const item of input.names) results.push({ name: item, ...await call(checks, item, context?.signal) });
        return { results };
      }],
    ['operations.metadata.read', 'Read host supplied bounded operational metadata.', 'read', schema({}, []),
      schema({ entries: { type: 'array', maxItems: 100, items: schema({ name, value: detail }, ['name', 'value']) } }, ['entries']),
      async (_, context) => {
        if (!options.metadata) throw new Error('Metadata provider is not configured');
        const values = await options.metadata(context?.signal);
        if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Invalid metadata provider result');
        return { entries: Object.entries(values).map(([key, value]) => ({ name: key, value })) };
      }],
    ['operations.diagnostic.run', 'Run one named host approved diagnostic.', 'write', schema({ name }, ['name']),
      schema({ status: name, detail }, ['status', 'detail']),
      async (input, context) => call(diagnostics, input.name, context?.signal)],
  ];
  const capabilities = specs.map(([id, description, risk, inputJsonSchema, outputJsonSchema, action]) => ({
    name: id, version: VERSION, description, risk,
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) { if (context?.signal?.aborted) throw new Error('Operation cancelled'); return action(input, context); },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-operations', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host configured probes, diagnostics and metadata'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createOperationsModule };
