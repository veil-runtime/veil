---
title: Oracle Database package
description: Install, configure and execute @veil-runtime/capabilities-oracle.
---
# @veil-runtime/capabilities-oracle

Run governed Thin-mode operations on host-allowlisted Oracle tables and approved stored procedures. Plans contain no SQL text or credentials.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-oracle@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `oracledb` `26.1.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createOracleProvider, createOracleModule } = require('@veil-runtime/capabilities-oracle');
const provider = createOracleProvider({
  connectString: '127.0.0.1:1521/FREEPDB1',
  user: process.env.ORACLE_USER, password: process.env.ORACLE_PASSWORD,
  allowedTables: ['ORDERS'],
  allowedProcedures: {},
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createOracleModule(provider));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createOracleProvider({ connectString, user, password, allowedTables, timeoutMs?, allowedProcedures })` then `createOracleModule(provider)`. Procedure allowlist entries declare `{ name, direction, type, maxSize? }`.

Factory: `createOracleModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `oracle.connection.validate` | read | (no fields) | `connected`:boolean |
| `oracle.tables.list` | read | (no fields) | `tables`:string[] |
| `oracle.columns.list` | read | `table`:string | `columns`:object[] |
| `oracle.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] |
| `oracle.rows.insert` | write | `table`:string, `values`:object | `changes`:integer |
| `oracle.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer |
| `oracle.procedures.call` | destructive | `procedure`:string, `args`:string[] | `outputs`:object |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Table and column names are unquoted uppercase identifiers. Only string, finite number and null cells are returned. Select may request at most 1000 rows and must fit Core value budgets. Select runs in a read-only transaction, but functions and autonomous work may still have effects. Procedure number arguments must be finite decimal numbers. Procedure calls are destructive and may have effects even if the call fails or is cancelled. Live qualification covers Oracle AI Database 26ai Free Lite with node-oracledb Thin mode. Thick mode and managed Oracle services are unverified. Close the provider after active work settles.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

