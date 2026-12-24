---
title: PostgreSQL package
description: Install, configure and execute @veil-runtime/capabilities-postgres.
---
# @veil-runtime/capabilities-postgres

List approved PostgreSQL public base tables, select bounded rows and insert one parameterized row.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-postgres@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
Package dependencies: `pg` `^8.23.1`.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createPostgresProvider, createPostgresModule } = require('@veil-runtime/capabilities-postgres');
const provider = createPostgresProvider({
  host: '127.0.0.1', port: 5432, database: 'app',
  user: process.env.PGUSER, password: process.env.PGPASSWORD_EXPLICIT,
  allowedTables: ['orders'], ssl: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createPostgresModule(provider));
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createPostgresProvider({ host, port, database, user, password, allowedTables, ssl?, timeoutMs? })` then `createPostgresModule(provider)`. `password` is required and may be an empty string only for deliberate trust or peer authentication.

Factory: `createPostgresModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `postgres.tables.list` | read | (no fields) | `tables`:string[] |
| `postgres.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] |
| `postgres.rows.insert` | write | `table`:string, `values`:object | `changes`:integer |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

The provider never reads `PGPASSWORD`, `pgpass` or other ambient libpq credentials. Plans contain no SQL. Select may request at most 1000 rows and must fit Core value budgets. Insert is write risk. BLOBs, dates and other non-JSON values fail. Cancellation is checked before dispatch; an in-flight query may still complete. Local integration uses PostgreSQL 18. Managed-service compatibility is unverified. Close the provider during shutdown.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

