'use strict';

const VERSION = '0.1.0';
const queue = { type: 'string', minLength: 1, maxLength: 128 };
const body = { type: 'string', maxLength: 65536 };
const token = { type: 'string', minLength: 1, maxLength: 512 };
const schema = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const capability = (name, description, risk, inputJsonSchema, outputJsonSchema, execute) => ({
  name, version: VERSION, description, risk, inputJsonSchema, outputJsonSchema, execute,
});
function requireProvider(provider) {
  if (!provider || ['send', 'receive', 'acknowledge', 'inspect'].some(name => typeof provider[name] !== 'function')) {
    throw new Error('Queue provider must implement send, receive, acknowledge and inspect');
  }
  return provider;
}
function validToken(value, label) {
  if (typeof value !== 'string' || value.length < 1 || value.length > 512) throw new Error(`Invalid provider ${label}`);
  return value;
}
function createQueueModule(config) {
  const provider = requireProvider(config?.provider);
  const allowedQueues = config?.allowedQueues;
  if (!Array.isArray(allowedQueues) || allowedQueues.length < 1 || allowedQueues.length > 100 ||
      allowedQueues.some(name => typeof name !== 'string' || !name || name.length > 128)) {
    throw new Error('allowedQueues must contain 1 to 100 nonempty queue names');
  }
  const destinations = new Set(allowedQueues);
  const requireAllowed = name => {
    if (!destinations.has(name)) throw new Error('Queue is not allowed by host configuration');
  };
  const capabilities = [
    capability('queue.message.send', 'Send one bounded message to a host-configured queue.', 'write',
      schema({ queue, body }, ['queue', 'body']), schema({ messageId: token }, ['messageId']),
      async (input, context) => {
        requireAllowed(input.queue);
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const result = await provider.send(input.queue, input.body, { signal: context?.signal });
        return { messageId: validToken(result?.messageId, 'messageId') };
      }),
    capability('queue.message.receive', 'Receive up to ten messages; provider visibility may change.', 'write',
      schema({ queue, maxMessages: { type: 'integer', minimum: 1, maximum: 10 } }, ['queue', 'maxMessages']),
      schema({ messages: { type: 'array', maxItems: 10, items: schema({ messageId: token, body: { type: 'string', maxLength: 65536 } }, ['messageId', 'body']) } }, ['messages']),
      async (input, context) => {
        requireAllowed(input.queue);
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const messages = await provider.receive(input.queue, input.maxMessages, { signal: context?.signal });
        if (!Array.isArray(messages) || messages.length > input.maxMessages || messages.some(item =>
          !item || typeof item.body !== 'string' || item.body.length > 65536 ||
          typeof item.messageId !== 'string' || item.messageId.length > 512 || item.messageId.length < 1)) {
          throw new Error('Invalid provider receive response; remote effects may have occurred');
        }
        return { messages: messages.map(item => ({ messageId: item.messageId, body: item.body })) };
      }),
    capability('queue.message.acknowledge', 'Acknowledge one received message by host-managed message identifier.', 'destructive',
      schema({ queue, messageId: token }, ['queue', 'messageId']), schema({ acknowledged: { type: 'boolean', const: true } }, ['acknowledged']),
      async (input, context) => {
        requireAllowed(input.queue);
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        await provider.acknowledge(input.queue, input.messageId, { signal: context?.signal });
        return { acknowledged: true };
      }),
    capability('queue.inspect', 'Inspect available message count without consuming messages.', 'read',
      schema({ queue }, ['queue']), schema({ available: { type: 'integer', minimum: 0 } }, ['available']),
      async (input, context) => {
        requireAllowed(input.queue);
        if (context?.signal?.aborted) throw new Error('Operation cancelled');
        const result = await provider.inspect(input.queue, { signal: context?.signal });
        if (!Number.isSafeInteger(result?.available) || result.available < 0) throw new Error('Invalid provider inspect response');
        return { available: result.available };
      }),
  ];
  return { manifest: { name: '@veil-runtime/capabilities-queue', version: VERSION,
    description: 'Host-injected queue operations', capabilities: capabilities.map(item => item.name),
    providerRequirements: ['Host-supplied QueueProvider'], operator: { minVersion: '1.1.0' } }, capabilities };
}
module.exports = { createQueueModule };
