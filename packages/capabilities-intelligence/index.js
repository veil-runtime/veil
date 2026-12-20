'use strict';
const VERSION = '0.1.0';
const text = { type: 'string', minLength: 1, maxLength: 65536 };
const label = { type: 'string', minLength: 1, maxLength: 128 };
function schema(properties, required) { return { type: 'object', properties, required, additionalProperties: false }; }
function createIntelligenceModule(providers) {
  if (!providers || typeof providers !== 'object') throw new Error('Host intelligence providers are required');
  const specs = [
    ['intelligence.classify', 'Classify text among host supplied labels.', 'classify',
      schema({ text, labels: { type: 'array', minItems: 2, maxItems: 32, items: label } }, ['text', 'labels']),
      schema({ label, confidence: { type: 'number', minimum: 0, maximum: 1 } }, ['label', 'confidence'])],
    ['intelligence.extract', 'Extract named string fields from text.', 'extract',
      schema({ text, fields: { type: 'array', minItems: 1, maxItems: 32, items: label } }, ['text', 'fields']),
      schema({ values: { type: 'object', additionalProperties: true } }, ['values'])],
    ['intelligence.summarize', 'Summarize bounded text.', 'summarize',
      schema({ text, maxLength: { type: 'integer', minimum: 1, maximum: 4096 } }, ['text', 'maxLength']),
      schema({ summary: { type: 'string', maxLength: 4096 } }, ['summary'])],
    ['intelligence.embed', 'Generate a bounded numeric embedding.', 'embed',
      schema({ text }, ['text']),
      schema({ vector: { type: 'array', minItems: 1, maxItems: 4096, items: { type: 'number' } } }, ['vector'])],
    ['intelligence.retrieve', 'Retrieve bounded semantic matches.', 'retrieve',
      schema({ query: text, limit: { type: 'integer', minimum: 1, maximum: 20 } }, ['query', 'limit']),
      schema({ matches: { type: 'array', maxItems: 20, items: schema({ id: label,
        score: { type: 'number', minimum: 0, maximum: 1 }, text }, ['id', 'score', 'text']) } }, ['matches'])],
  ];
  const capabilities = specs.map(([name, description, method, inputJsonSchema, outputJsonSchema]) => ({
    name, version: VERSION, description, risk: 'write',
    inputJsonSchema: JSON.parse(JSON.stringify(inputJsonSchema)), outputJsonSchema: JSON.parse(JSON.stringify(outputJsonSchema)),
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const provider = method === 'classify' ? providers.classify
        : method === 'extract' ? providers.extract
        : method === 'summarize' ? providers.summarize
        : method === 'embed' ? providers.embed
        : providers.retrieve;
      if (typeof provider !== 'function') throw new Error(`${method} provider is not configured`);
      const result = await provider(input, context?.signal);
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      if (method === 'classify' && !input.labels.includes(result?.label)) throw new Error('Provider selected an undeclared label');
      if (method === 'extract') {
        if (!result?.values || typeof result.values !== 'object' || Array.isArray(result.values) ||
            Object.keys(result.values).some(key => !input.fields.includes(key) || typeof result.values[key] !== 'string')) {
          throw new Error('Provider returned undeclared extraction fields');
        }
      }
      if (method === 'summarize' && result?.summary?.length > input.maxLength) throw new Error('Summary exceeds requested length');
      if (method === 'retrieve' && result?.matches?.length > input.limit) throw new Error('Retrieval exceeds requested limit');
      return result;
    },
  }));
  return { manifest: { name: '@veil-runtime/capabilities-intelligence', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-injected model and retrieval providers'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createIntelligenceModule };
