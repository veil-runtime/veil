---
title: SQLite package
description: Install, configure and execute @veil-runtime/capabilities-sqlite.
---
# @veil-runtime/capabilities-sqlite

Run governed table operations against a host-selected SQLite database. Plans contain no SQL.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-sqlite@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `better-sqlite3` `^13.2.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqliteProvider, createSqliteModule } = require('@veil-runtime/capabilities-sqlite');
const provider = createSqliteProvider({ path: './app.db', allowedTables: ['orders'] });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqliteModule(provider));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'select', capability: 'sqlite.rows.select', input: { table: 'orders', limit: 10 } },
] });
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createSqliteProvider({ path, allowedTables, readonly? })` then `createSqliteModule(provider)`. Close the provider after runtime work completes. `better-sqlite3` is a native dependency.

Factory: `createSqliteModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `sqlite.tables.list` | read | (no fields) | `tables`:string[] |
| `sqlite.columns.list` | read | `table`:string | `columns`:object[] |
| `sqlite.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] |
| `sqlite.rows.insert` | write | `table`:string, `values`:object | `changes`:integer |
| `sqlite.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer |
| `sqlite.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer |
| `sqlite.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Plans contain no SQL. Select requires `table` and `limit`, may request at most 1000 rows, and must fit Core value budgets. Boolean binds are stored as integers 1 and 0. Key matches currently accept string values only. Column discovery returns at most 128 columns. Batch insert accepts at most 100 rows in one transaction. Insert and update are write risk; delete is destructive. BLOB and bigint results fail. Close the provider after runtime work completes. `better-sqlite3` is a native dependency.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

