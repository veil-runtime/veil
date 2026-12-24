---
title: Runtime adapter package
description: Install, configure and use @veil-runtime/runtime-adapter.
---
# @veil-runtime/runtime-adapter

Connect a hosted application to the public `OperatorRuntime` submission and
query API. The adapter forwards plans, planning requests and read-only job or
catalogue queries. It does not import Core registries, stores, validators,
providers or capabilities, and it cannot grant authority or execute a
capability directly.

Published version: `0.1.0`. Requires Node.js 24 or newer and
`@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/runtime-adapter@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.

## Public exports

- `createRuntimeAdapter(runtime)`
- `RuntimeAdapter` with `submit`, `run`, `getJob`, `listJobs`,
  `listCapabilities` and `listPlanners`

## Register and execute

```js
const { OperatorRuntime, createCapability } = require('@veil-runtime/core');
const { createRuntimeAdapter } = require('@veil-runtime/runtime-adapter');

const echo = createCapability({
  name: 'example.echo', version: '1.0.0', description: 'Return a value', risk: 'read',
  inputSchema: { value: { type: 'string', required: true, description: 'Text' } },
  async execute({ input }) { return input.value; },
});
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use({
  manifest: { name: 'example', version: '1.0.0', capabilities: [echo.name] },
  capabilities: [echo],
});
const adapter = createRuntimeAdapter(runtime);
const job = await adapter.submit({
  version: '1.0',
  steps: [{ id: 'echo', capability: 'example.echo', input: { value: 'Hello from Veil' } }],
}, { caller: { subject: 'local-developer' } });
```

The host remains responsible for authenticated caller identity and passes it
only through `ExecutePlanOptions.caller`. Caller fields in a plan are not
authority. Cancellation and deadlines retain Core's cooperative semantics:
already dispatched external effects are not undone.

## How this fits with other runtime packages

`runtime-service` requires an adapter-shaped object with `submit`, `getJob`
and `listJobs`. Policy, approvals and evidence remain separate host
components. Runtime policy does not replace Core authorization. Core still
validates the plan, authorizes each capability and records the job.

## Security boundaries and limitations

The adapter is an integration seam, not a network service, sandbox or
multi-tenant host. Job visibility follows the supplied `OperatorRuntime`
instance. The package does not persist jobs, authenticate callers or compose
policy.
