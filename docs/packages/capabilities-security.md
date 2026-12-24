---
title: Security utilities package
description: Install, configure and execute @veil-runtime/capabilities-security.
---
# @veil-runtime/capabilities-security

Redact known secret-like patterns, verify SHA-256 digests, escape HTML text and validate relative paths.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-security@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSecurityModule } = require('@veil-runtime/capabilities-security');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createSecurityModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'escape', capability: 'security.html.escapeText', input: { text: '<title>' } },
] });
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createSecurityModule({ redactLiterals? })` accepts up to 32 exact literals that stay in the factory closure.

Factory: `createSecurityModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `security.text.redactKnownPatterns` | read | `text`:string | `text`:string |
| `security.digest.verifySha256` | read | `text`:string, `expectedSha256`:string | `matches`:boolean |
| `security.html.escapeText` | read | `text`:string | `text`:string |
| `security.path.validateRelative` | read | `path`:string | `path`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

`security.text.redactKnownPatterns` matches common email addresses, bearer tokens and AWS access key identifiers. Redaction is not a general secret detector and cannot undo prior disclosure. HTML escaping is for text nodes only. Path validation is lexical and does not confine a filesystem. Digest verification checks UTF-8 text bytes and does not authenticate a source.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

