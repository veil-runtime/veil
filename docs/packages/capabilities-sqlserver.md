---
title: SQL Server package
description: Install, configure and execute @veil-runtime/capabilities-sqlserver.
---
# @veil-runtime/capabilities-sqlserver

Run governed operations on host-allowlisted SQL Server `dbo` base tables. Plans contain no arbitrary SQL.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-sqlserver@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `mssql` `12.8.9`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqlServerProvider, createSqlServerModule } = require('@veil-runtime/capabilities-sqlserver');
const provider = createSqlServerProvider({
  server: '127.0.0.1', port: 1433, database: 'app',
  user: process.env.SQLSERVER_USER, password: process.env.SQLSERVER_PASSWORD,
  allowedTables: ['orders'], encrypt: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqlServerModule(provider));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createSqlServerProvider({ server, port, database, user, password, allowedTables, timeoutMs?, encrypt?, trustServerCertificate? })` then `createSqlServerModule(provider)`.

Factory: `createSqlServerModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `sqlserver.connection.validate` | read | (no fields) | `connected`:boolean |
| `sqlserver.tables.list` | read | (no fields) | `tables`:string[] |
| `sqlserver.columns.list` | read | `table`:string | `columns`:object[] |
| `sqlserver.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] |
| `sqlserver.rows.insert` | write | `table`:string, `values`:object | `changes`:integer |
| `sqlserver.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer |
| `sqlserver.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer |
| `sqlserver.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Plans contain no arbitrary SQL. Select may request at most 1000 rows and must fit Core value budgets. Package tests can exercise a disposable SQL Server when `VEIL_SQLSERVER_PORT` is set. The published v1.2.0 release notes state that SQL Server has no named live qualification. Azure SQL, Windows authentication and other versions are unverified. Stored procedures are deferred. `trustServerCertificate` and disabled encryption are loopback-only. Close the provider after active work settles.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

