---
title: HTTP APIs package
description: Install, configure and execute @veil-runtime/capabilities-http.
---
# @veil-runtime/capabilities-http

Make host-allowlisted HTTP and GraphQL requests. Credentials stay in factory headers and never enter plan input.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-http@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createHttpModule } = require('@veil-runtime/capabilities-http');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createHttpModule({
  allowedOrigins: ['https://api.example.com'],
  headers: { authorization: `Bearer ${process.env.API_TOKEN}` },
}));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'get', capability: 'http.getJson', input: { url: 'https://api.example.com/status' } },
] });
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createHttpModule({ allowedOrigins, headers?, fetch?, timeoutMs?, maxResponseBytes? })`. Origin matching is exact. Redirects are rejected.

Factory: `createHttpModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `http.get` | read | `url`:string | `status`:integer, `body`:string |
| `http.getJson` | read | `url`:string | `status`:integer, `body`:string |
| `http.getPages` | read | `url`:string, `startPage`:integer, `maxPages`:integer | `pages`:string[] |
| `http.postJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string |
| `http.putJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string |
| `http.patchJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string |
| `http.delete` | destructive | `url`:string | `status`:integer, `body`:string |
| `http.graphqlQuery` | write | `url`:string, `query`:string | `status`:integer, `body`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Origin matching is exact. Redirects are rejected, including same-origin redirects. `http.getJson` requires a successful status and parseable JSON. `http.getPages` reads at most ten pages and stops at an empty JSON array. `http.postJson`, `http.putJson` and `http.patchJson` require `json` as a string, not an object. `http.get` is read risk; POST/PUT/PATCH/GraphQL are write risk; DELETE is destructive. GraphQL cannot prove a document is read-only. Responses are bounded to 1 MiB by default. The package does not retry uncertain remote mutations. Allowlisting assumes trusted DNS and does not by itself stop DNS rebinding.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

