'use strict';
const { createHash, timingSafeEqual } = require('node:crypto');

const VERSION = '0.1.0';
const text = { type: 'string', maxLength: 150000 };
const digest = { type: 'string', minLength: 64, maxLength: 64 };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const capability = (name, description, inputJsonSchema, outputJsonSchema, execute) => ({
  name, version: VERSION, description, risk: 'read', inputJsonSchema, outputJsonSchema,
  async execute(input, context) {
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    const result = execute(input);
    if (context?.signal?.aborted) throw new Error('Operation cancelled');
    return result;
  },
});

function createSecurityModule(config = {}) {
  const literals = config.redactLiterals ?? [];
  if (!Array.isArray(literals) || literals.length > 32 || literals.some(value => typeof value !== 'string' || value.length < 4 || value.length > 256)) {
    throw new Error('redactLiterals must contain at most 32 strings of 4 to 256 characters');
  }
  const orderedLiterals = [...new Set(literals)].sort((a, b) => b.length - a.length);
  const capabilities = [
    capability('security.text.redactKnownPatterns', 'Replace common email addresses, bearer tokens and AWS access key identifiers with markers.',
      schema({ text }, ['text']), schema({ text: { type: 'string', maxLength: 900000 } }, ['text']),
      ({ text: source }) => {
        let redacted = source;
        for (const literal of orderedLiterals) redacted = redacted.split(literal).join('[REDACTED]');
        redacted = redacted
          .replace(/\bBearer\s+[A-Za-z0-9._~+/-]{8,}=*\b/gi, 'Bearer [REDACTED]')
          .replace(/\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g, '[AWS_KEY_REDACTED]')
          .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[EMAIL_REDACTED]');
        return { text: redacted };
      }),
    capability('security.digest.verifySha256', 'Compare a supplied SHA-256 digest with the digest of bounded UTF-8 text.',
      schema({ text, expectedSha256: digest }, ['text', 'expectedSha256']),
      schema({ matches: { type: 'boolean' } }, ['matches']),
      ({ text: source, expectedSha256 }) => {
        if (!/^[a-fA-F0-9]{64}$/.test(expectedSha256)) throw new Error('Expected SHA-256 must contain 64 hexadecimal characters');
        const actual = createHash('sha256').update(source, 'utf8').digest();
        return { matches: timingSafeEqual(actual, Buffer.from(expectedSha256, 'hex')) };
      }),
    capability('security.html.escapeText', 'Escape text for an HTML text node.',
      schema({ text }, ['text']), schema({ text: { type: 'string', maxLength: 900000 } }, ['text']),
      ({ text: source }) => ({ text: source.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]) })),
    capability('security.path.validateRelative', 'Validate a normalized slash-separated relative path without traversal.',
      schema({ path: { type: 'string', minLength: 1, maxLength: 1024 } }, ['path']),
      schema({ path: { type: 'string', minLength: 1, maxLength: 1024 } }, ['path']),
      ({ path }) => {
        if (path.includes('\0') || path.includes('\\') || path.startsWith('/') ||
          !path.split('/').every(part => part && part !== '.' && part !== '..' && !part.includes(':'))) {
          throw new Error('Path must be a normalized relative slash-separated path');
        }
        return { path };
      }),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-security', version: VERSION,
    description: 'Bounded security utilities', capabilities: capabilities.map(item => item.name),
    operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createSecurityModule };
