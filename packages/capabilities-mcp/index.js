'use strict';

function validate(options) {
  if (!options || typeof options.capabilityName !== 'string' || !/^[a-z][a-z0-9.]{2,127}$/.test(options.capabilityName) ||
      typeof options.capabilityVersion !== 'string' || !options.capabilityVersion ||
      typeof options.description !== 'string' || !options.description ||
      !['read', 'write', 'destructive'].includes(options.risk) ||
      typeof options.toolName !== 'string' || !options.toolName || options.toolName.length > 128 ||
      !options.inputJsonSchema || options.inputJsonSchema.type !== 'object' ||
      !options.outputJsonSchema || options.outputJsonSchema.type !== 'object' ||
      !options.client || typeof options.client.callTool !== 'function') throw new Error('Invalid fixed MCP configuration');
}
function createMcpCatalogueEntry(options) {
  validate(options);
  return { name: options.capabilityName, version: options.capabilityVersion,
    description: options.description, risk: options.risk,
    inputJsonSchema: options.inputJsonSchema, outputJsonSchema: options.outputJsonSchema,
    effects: options.risk === 'read' ? 'host-declared read' : 'possible external mutation',
    replaySafety: options.risk === 'read' ? 'host review required' : 'unsafe',
    qualification: 'host-specific verification required' };
}
function createMcpModule(options) {
  validate(options);
  const entry = createMcpCatalogueEntry(options);
  const capability = {
    name: entry.name, version: entry.version, description: entry.description, risk: entry.risk,
    inputJsonSchema: entry.inputJsonSchema, outputJsonSchema: entry.outputJsonSchema,
    async execute(input, context) {
      if (context?.signal?.aborted) throw new Error('Operation cancelled');
      const response = await options.client.callTool({ name: options.toolName, arguments: input }, context?.signal);
      if (context?.signal?.aborted) throw new Error('MCP call cancelled; remote effect may have occurred');
      if (!response || response.isError === true || response.structuredContent === undefined) {
        throw new Error('MCP tool returned an error or no structured content; remote effect may have occurred');
      }
      return response.structuredContent;
    },
  };
  return { manifest: { name: '@veil-runtime/capabilities-mcp', version: '0.1.0',
    description: 'One host-fixed MCP tool adaptation', capabilities: [capability.name],
    providerRequirements: ['host-configured MCP client and tool authorization'],
    operator: { minVersion: '1.1.0' } }, capabilities: [capability] };
}
module.exports = { createMcpModule, createMcpCatalogueEntry };
