'use strict';

const nodemailer = require('nodemailer');
const VERSION = '0.1.0';
const destination = { type: 'string', minLength: 1, maxLength: 320 };
const text = { type: 'string', minLength: 1, maxLength: 100000 };
const resultSchema = { type: 'object', required: ['accepted'], additionalProperties: false,
  properties: { accepted: { type: 'boolean', const: true } } };
function schema(properties, required) { return { type: 'object', properties, required, additionalProperties: false }; }

function isEmailAddress(value) {
  if (typeof value !== 'string') return false;
  let at = -1;
  let dotAfterAt = -1;
  for (let index = 0; index < value.length; index += 1) {
    const character = value[index];
    if (character.trim().length === 0) return false;
    if (character === '@') {
      if (at !== -1) return false;
      at = index;
    } else if (at !== -1 && character === '.' && dotAfterAt === -1) {
      dotAfterAt = index;
    }
  }
  return at > 0 && dotAfterAt > at + 1 && dotAfterAt < value.length - 1;
}

function createSmtpProvider(options) {
  if (!options || typeof options.host !== 'string' || !options.host ||
      !Number.isInteger(options.port) || options.port < 1 || options.port > 65535 ||
      typeof options.secure !== 'boolean' || typeof options.from !== 'string' ||
      !Array.isArray(options.allowedRecipients) || options.allowedRecipients.length === 0 ||
      options.allowedRecipients.some(value => !isEmailAddress(value)) ||
      !isEmailAddress(options.from)) throw new Error('Invalid host SMTP configuration');
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid SMTP timeout');
  if (options.auth && (!options.secure || typeof options.auth.user !== 'string' || typeof options.auth.pass !== 'string')) {
    throw new Error('SMTP credentials require implicit TLS');
  }
  const allowed = new Set(options.allowedRecipients);
  const transport = nodemailer.createTransport({ host: options.host, port: options.port,
    secure: options.secure, auth: options.auth, connectionTimeout: timeoutMs,
    greetingTimeout: timeoutMs, socketTimeout: timeoutMs, pool: false });
  return {
    async send(input, signal) {
      if (!allowed.has(input.to)) throw new Error('SMTP recipient is not approved');
      if (signal?.aborted) throw new Error('Operation cancelled');
      const info = await transport.sendMail({ from: options.from, to: input.to,
        subject: input.subject, text: input.text, disableFileAccess: true, disableUrlAccess: true });
      if (!Array.isArray(info.accepted) || !info.accepted.includes(input.to)) throw new Error('SMTP recipient not accepted');
      if (signal?.aborted) throw new Error('SMTP send completed after cancellation; remote effect may have occurred');
    },
    close() { transport.close(); },
  };
}

function createCommunicationModule(options) {
  if (!options || !['smtp', 'slack', 'teams', 'sms'].some(name => options[name])) throw new Error('At least one provider is required');
  for (const name of ['smtp', 'slack', 'teams', 'sms']) {
    if (options[name] && typeof options[name].send !== 'function') throw new Error(`Invalid ${name} provider`);
  }
  const capabilities = [];
  function add(name, description, inputJsonSchema, provider, mapInput) {
    capabilities.push({ name, version: VERSION, description, risk: 'write',
      inputJsonSchema, outputJsonSchema: JSON.parse(JSON.stringify(resultSchema)),
      async execute(input, context) {
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        await provider.send(mapInput(input), context?.signal);
        return { accepted: true };
      },
    });
  }
  if (options.smtp) add('communication.smtp.sendText', 'Send bounded plain text through host SMTP transport.',
    schema({ to: destination, subject: { type: 'string', minLength: 1, maxLength: 998 }, text }, ['to', 'subject', 'text']),
    options.smtp, input => input);
  if (options.slack) add('communication.slack.postText', 'Post bounded text through a host Slack provider.',
    schema({ destination, text }, ['destination', 'text']), options.slack, input => input);
  if (options.teams) add('communication.teams.postText', 'Post bounded text through a host Teams provider.',
    schema({ destination, text }, ['destination', 'text']), options.teams, input => input);
  if (options.sms) add('communication.sms.sendText', 'Send bounded text through a host SMS provider.',
    schema({ destination, text: { type: 'string', minLength: 1, maxLength: 1600 } }, ['destination', 'text']), options.sms, input => input);
  return { manifest: { name: '@veil-runtime/capabilities-communication', version: VERSION,
    capabilities: capabilities.map(item => item.name), providerRequirements: ['host-configured communication providers'],
    operator: { minVersion: '1.1.0' } }, capabilities };
}

module.exports = { createSmtpProvider, createCommunicationModule };
