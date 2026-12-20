# @veil-runtime/capabilities-mcp

This package adapts one host-fixed MCP tool into one Veil capability. The host
chooses its name, version, risk, canonical schemas, tool name and client before
registration. Plan input cannot choose another tool. `createMcpCatalogueEntry`
produces metadata for that host configuration; the package catalogue marks a
dynamic adapter and lists no static operations. A host must qualify each
configured tool separately. Catalogue discovery grants no authorization.

The host client supplies credentials and destination policy. This package
passes a cancellation signal but cannot undo a remote effect or guarantee that
the client honors cancellation. MCP structured content is untrusted and Core
validates it against the host-supplied output schema. Tool errors and missing
structured content fail the Job. The adapter does not retry. Use `write` or
`destructive` risk whenever a tool may mutate state; a tool name or description
is insufficient evidence of read-only behavior.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createMcpModule } = require('@veil-runtime/capabilities-mcp');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createMcpModule({
  capabilityName: 'example.inventory.read', capabilityVersion: '1.0.0',
  description: 'Read approved inventory', risk: 'read', toolName: 'inventory_read',
  inputJsonSchema: { type: 'object', required: ['sku'], additionalProperties: false,
    properties: { sku: { type: 'string' } } },
  outputJsonSchema: { type: 'object', required: ['count'], additionalProperties: false,
    properties: { count: { type: 'integer', minimum: 0 } } }, client: hostClient,
}));
```
