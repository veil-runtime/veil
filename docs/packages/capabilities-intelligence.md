---
title: Intelligence package
description: Install, configure and execute @veil-runtime/capabilities-intelligence.
---
# @veil-runtime/capabilities-intelligence

Adapt host-provided classify, extract, summarize, embed and retrieve functions into governed capabilities.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-intelligence@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createIntelligenceModule } = require('@veil-runtime/capabilities-intelligence');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createIntelligenceModule({
  classify: async ({ text, labels }) => ({ label: labels[0], confidence: 1 }),
}));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createIntelligenceModule({ classify?, extract?, summarize?, embed?, retrieve? })`. Each provider receives the catalogue input and an optional `AbortSignal` and must return the catalogue output shape as plain JSON.

Factory: `createIntelligenceModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `intelligence.classify` | write | `text`:string, `labels`:string[] | `label`:string, `confidence`:number |
| `intelligence.extract` | write | `text`:string, `fields`:string[] | `values`:object |
| `intelligence.summarize` | write | `text`:string, `maxLength`:integer | `summary`:string |
| `intelligence.embed` | write | `text`:string | `vector`:number[] |
| `intelligence.retrieve` | write | `query`:string, `limit`:integer | `matches`:object[] |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

All five operations are write risk because provider calls may bill or log, and they are not replay safe by default. Provider responses are untrusted. Core enforces canonical output schemas; the package also checks declared labels, extraction fields and requested result limits. Host adapters must return passive plain JSON. Cancellation cannot undo an already sent provider request. External model and retrieval services are unverified.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

