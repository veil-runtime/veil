---
title: Archive package
description: Install, configure and execute @veil-runtime/capabilities-archive.
---
# @veil-runtime/capabilities-archive

Create, inspect and extract bounded ZIP archives. Text operations stay in memory. Filesystem extraction writes under a host-configured Linux root.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-archive@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `fflate` `0.8.4`, `yauzl` `3.4.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createArchiveModule } = require('@veil-runtime/capabilities-archive');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createArchiveModule());
const job = await runtime.executePlan({
  version: '1.0',
  steps: [{ id: 'zip', capability: 'archive.zip.createText', input: {
    entries: [{ path: 'readme.txt', text: 'Hello from Veil' }],
  } }],
});
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createArchiveModule()` registers the in-memory text operations. `createArchiveModule({ root })` is required for `archive.zip.extractFiles`. The root must be an existing absolute Linux directory. Published types currently declare `createArchiveModule()` with no argument; the runtime accepts the optional `root` used by package tests.

Factory: `createArchiveModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `archive.zip.createText` | read | `entries`:object[] | `zipBase64`:string |
| `archive.zip.extractText` | read | `zipBase64`:string | `entries`:object[] |
| `archive.zip.inspectText` | read | `zipBase64`:string | `entries`:object[] |
| `archive.zip.extractFiles` | write | `zipBase64`:string, `destination`:string | `status`:string, `createdFiles`:string[], `createdDirectories`:string[], `error`:string |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

`archive.zip.createText` accepts at most 100 UTF-8 text entries. Text ZIP input and total uncompressed output are capped at 750000 bytes; text entries are capped at 100000 characters. Paths reject absolute names, traversal, Windows separators, duplicate names and colon-containing names. `archive.zip.extractText` and `archive.zip.inspectText` accept a strict stored/DEFLATE subset, validate headers, sizes, CRC-32 and UTF-8, and do not write files. They reject encryption, data descriptors, ZIP64, extra fields, symbolic links and other non-regular entries. DEFLATE uses a 1000:1 expansion ceiling. `archive.zip.extractFiles` requires `{ root }`, writes under an existing relative destination, accepts at most 2 MB compressed input, 100 entries, 8 MB expanded data and 1 MB per file, never overwrites, and can return `status: "partial"` after a late collision. Cancellation can leave effects. Published types currently omit the optional `root` argument.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

