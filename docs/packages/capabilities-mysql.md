---
title: MySQL package
description: Install, configure and execute @veil-runtime/capabilities-mysql.
---
# @veil-runtime/capabilities-mysql

Run governed operations on host-allowlisted MySQL base tables. Plans contain no arbitrary SQL.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-mysql@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `mysql2` `3.27.0`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createMysqlProvider, createMysqlModule } = require('@veil-runtime/capabilities-mysql');
const provider = createMysqlProvider({
  host: '127.0.0.1', port: 3306, database: 'app',
  user: process.env.MYSQL_USER, password: process.env.MYSQL_PASSWORD,
  allowedTables: ['orders'], ssl: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createMysqlModule(provider));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createMysqlProvider({ host, port, database, user, password, allowedTables, timeoutMs?, ssl?, allowPublicKeyRetrieval? })` then `createMysqlModule(provider)`. Close the provider after work settles.

Factory: `createMysqlModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `mysql.connection.validate` | read | (no fields) | `connected`:boolean |
| `mysql.tables.list` | read | (no fields) | `tables`:string[] |
| `mysql.columns.list` | read | `table`:string | `columns`:object[] |
| `mysql.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] |
| `mysql.rows.insert` | write | `table`:string, `values`:object | `changes`:integer |
| `mysql.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer |
| `mysql.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer |
| `mysql.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Plans contain no arbitrary SQL. Identifiers are allowlisted or discovered and validated; values use prepared parameters. Select may request at most 1000 rows and must also fit Core value budgets. Insert, batch and update are write risk; delete is destructive. A read label does not prove database functions or virtual tables are side-effect free. Dates and large numeric values are returned as strings; BLOBs fail. Live qualification covers disposable MySQL 8.4. Managed MySQL and MariaDB are unverified. `allowPublicKeyRetrieval` is rejected for non-loopback hosts. Close the provider after active work settles.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

