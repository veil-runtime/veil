'use strict';

function createContributorModule() {
  const capability = {
    name: 'contrib.text.normalizeWhitespace', version: '0.1.0',
    description: 'Collapse Unicode whitespace to single spaces and trim edges.',
    risk: 'read',
    inputJsonSchema: { type: 'object', additionalProperties: false, required: ['text'],
      properties: { text: { type: 'string', maxLength: 100000 } } },
    outputJsonSchema: { type: 'object', additionalProperties: false, required: ['text'],
      properties: { text: { type: 'string', maxLength: 100000 } } },
    async execute({ text }, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      return { text: text.replace(/\s+/gu, ' ').trim() };
    },
  };
  return { manifest: { name: '@example/veil-capability', version: '0.1.0',
    description: 'Independent contributor sample', capabilities: [capability.name],
    operator: { minVersion: '1.1.0' } }, capabilities: [capability] };
}

module.exports = { createContributorModule };
