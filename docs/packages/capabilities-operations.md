---
title: Operations package
description: Install, configure and execute @veil-runtime/capabilities-operations.
---
# @veil-runtime/capabilities-operations

Run host-controlled health checks, metadata reads and diagnostics. Plan input only selects configured names.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-operations@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createOperationsModule } = require('@veil-runtime/capabilities-operations');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createOperationsModule({
  checks: { database: async () => ({ healthy: true, detail: 'database' }) },
  metadata: async () => ({ region: 'local' }),
  diagnostics: { cache: async () => ({ status: 'ok', detail: 'cache' }) },
}));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createOperationsModule({ checks?, diagnostics?, metadata? })`. Checks return `{ healthy, detail }`. Diagnostics return `{ status, detail }`. Metadata returns a string map.

Factory: `createOperationsModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `operations.health.check` | write | `name`:string | `healthy`:boolean, `detail`:string |
| `operations.health.batch` | write | `names`:string[] | `results`:object[] |
| `operations.metadata.read` | read | (no fields) | `entries`:object[] |
| `operations.diagnostic.run` | write | `name`:string | `status`:string, `detail`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Plan input only selects configured names. No arbitrary shell, environment, file or credential access is exposed. Metadata reads are read risk. Health probes and diagnostics are write risk because host procedures may have effects. Results are not redacted. Batch checks run sequentially and stop on the first failure. Cancellation does not undo earlier probes.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

