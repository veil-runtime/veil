---
title: MCP package
description: Install, configure and execute @veil-runtime/capabilities-mcp.
---
# @veil-runtime/capabilities-mcp

Adapt one host-fixed MCP tool into one Veil capability. Plan input cannot choose another tool.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-mcp@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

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
    properties: { count: { type: 'integer', minimum: 0 } } },
  client: hostClient,
}));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createMcpModule({ capabilityName, capabilityVersion, description, risk, toolName, inputJsonSchema, outputJsonSchema, client })`. The client must implement `callTool({ name, arguments }, signal)` and return `{ isError?, structuredContent? }`. `createMcpCatalogueEntry(options)` produces metadata for that host configuration.

Factory: `createMcpModule`.

## Operations

This package publishes no static operations. It is a dynamic MCP adapter.

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

The package catalogue lists no static operations. Each configured tool must be qualified separately. MCP structured content is untrusted and Core validates it against the host-supplied output schema. Tool errors and missing structured content fail the Job. Use write or destructive risk whenever a tool may mutate state. The adapter does not retry and cannot undo a remote effect.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

