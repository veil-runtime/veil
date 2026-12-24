---
title: Object storage package
description: Install, configure and execute @veil-runtime/capabilities-object-storage.
---
# @veil-runtime/capabilities-object-storage

Read, write, delete and list text objects in one host-selected bucket through a host-supplied provider.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-object-storage@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createObjectStorageModule } = require('@veil-runtime/capabilities-object-storage');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createObjectStorageModule({ bucket: 'reports', provider: hostScopedProvider }));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createObjectStorageModule({ bucket, provider })`. The provider implements `get(key, signal)`, `put(key, content, signal)`, `delete(key, signal)` and `list(prefix, limit, signal)`.

Factory: `createObjectStorageModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `object.text.get` | read | `key`:string | `found`:boolean, `content`:string |
| `object.text.put` | write | `key`:string, `content`:string | `stored`:boolean |
| `object.delete` | destructive | `key`:string | `deleted`:boolean |
| `object.keys.list` | read | `prefix`:string, `limit`:integer | `keys`:string[] |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

The bucket name appears only in factory configuration. Text is bounded to 200000 UTF-16 code units and keys to 512 characters. Keys are normalized relative slash paths. Missing objects return `{ found: false, content: '' }`. Writes and deletes are uncertain after a transport failure or cancellation. Package tests qualify an in-memory provider only. AWS, Azure and Google Cloud compatibility is unverified.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

