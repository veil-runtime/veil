---
title: Filesystem package
description: Install, configure and execute @veil-runtime/capabilities-filesystem.
---
# @veil-runtime/capabilities-filesystem

Perform confined Linux file reads, metadata, hashing, copies, text creation and directory listing under a host-selected root.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-filesystem@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createFilesystemModule } = require('@veil-runtime/capabilities-filesystem');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createFilesystemModule({ root: '/host/approved-directory' }));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'read', capability: 'file.readText', input: { path: 'report.txt' } },
] });
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createFilesystemModule({ root })` requires an absolute, existing, real directory. Linux procfs must be mounted. The package is trusted in-process code, not a sandbox.

Factory: `createFilesystemModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `file.readText` | read | `path`:string | `content`:string |
| `file.metadata` | read | `path`:string | `size`:integer, `modifiedMs`:number |
| `file.hashSha256` | read | `path`:string | `sha256`:string |
| `file.createText` | write | `path`:string, `content`:string | `bytesWritten`:integer |
| `file.copy` | write | `source`:string, `destination`:string | `bytesCopied`:integer |
| `directory.list` | read | `path`:string | `entries`:object[] |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

The package rejects traversal, symbolic links and hard-linked files, and bounds each file to 200000 bytes. `directory.list` returns at most 1000 sorted names and may report a link without following it. Path `.` lists the configured root. `file.createText` and `file.copy` create new files with mode 0600 and never overwrite. Writes can succeed even if a late failure is reported. Concurrent edits and mount changes are outside the guarantee. Move operations are deferred. Archive extraction lives in `@veil-runtime/capabilities-archive`.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

