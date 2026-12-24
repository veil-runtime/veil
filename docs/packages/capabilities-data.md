---
title: Data package
description: Install, configure and execute @veil-runtime/capabilities-data.
---
# @veil-runtime/capabilities-data

Transform, filter, join and summarize in-memory records, JSON, CSV and text. All operations are deterministic reads with no credentials.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-data@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createDataModule } = require('@veil-runtime/capabilities-data');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDataModule());
const job = await runtime.executePlan({
  version: '1.0',
  steps: [{ id: 'filter', capability: 'data.records.filterEquals',
    input: { records: [{ kind: 'book' }, { kind: 'pen' }], field: 'kind', value: 'book' } }],
});
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createDataModule()` takes no host configuration.

Factory: `createDataModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `data.records.filterEquals` | read | `records`:object[], `field`:string, `value`:string | `records`:object[] |
| `data.records.select` | read | `records`:object[], `fields`:string[] | `records`:object[] |
| `data.records.sort` | read | `records`:object[], `field`:string, `direction`:string | `records`:object[] |
| `data.records.deduplicate` | read | `records`:object[], `field`:string | `records`:object[] |
| `data.records.groupCount` | read | `records`:object[], `field`:string | `groups`:object[] |
| `data.json.canonicalize` | read | `json`:string | `json`:string |
| `data.csv.parse` | read | `csv`:string | `records`:object[] |
| `data.csv.generate` | read | `records`:object[], `fields`:string[] | `csv`:string |
| `data.records.sum` | read | `records`:object[], `field`:string | `sum`:number, `count`:integer |
| `data.records.renameField` | read | `records`:object[], `from`:string, `to`:string | `records`:object[] |
| `data.records.filterNumberRange` | read | `records`:object[], `field`:string, `minimum`:number, `maximum`:number | `records`:object[] |
| `data.records.groupSum` | read | `records`:object[], `groupField`:string, `numberField`:string | `groups`:object[] |
| `data.text.replace` | read | `text`:string, `search`:string, `replacement`:string | `text`:string |
| `data.json.selectPointer` | read | `json`:string, `pointer`:string | `json`:string |
| `data.records.innerJoin` | read | `left`:object[], `right`:object[], `leftKey`:string, `rightKey`:string, `rightPrefix`:string | `records`:object[] |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

All fifteen operations are deterministic reads with no credentials. Invalid field values in sort, group or deduplication fail the step. JSON Pointer selection returns JSON text. Inner joins require unique scalar keys on the right, prefix every right-side field and reject key or output-field collisions. `data.text.replace` replaces every literal occurrence, including `$&` and related replacement tokens. CSV generation preserves cell text literally; hosts exporting untrusted CSV to spreadsheet software must apply their own formula-cell policy. `npm test` and `npm run catalogue` are repository maintenance commands, not consumer install steps.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

