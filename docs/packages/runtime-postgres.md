---
title: Runtime PostgreSQL persistence package
description: Install, configure and use @veil-runtime/runtime-postgres.
---
# @veil-runtime/runtime-postgres

Persist bounded jobs, transitions, approvals, evidence and recovery records
in PostgreSQL. SQL is internal and parameterized. There is no generic query,
capability execution or provider escape hatch.

Published version: `0.1.0`. Requires Node.js 24 or newer and a host-selected
PostgreSQL service.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-postgres@0.1.0
```

Package dependencies: `pg` `^8.23.1`.

## Public exports

- `createPostgresPersistence(options)`
- `createPostgresApprovalStore(persistence)`
- `POSTGRES_MIGRATION`
- `RuntimePostgresPersistence`, `PostgresApprovalStore`

## Configure and migrate

```js
const { createPostgresPersistence } = require('@veil-runtime/runtime-postgres');

const persistence = createPostgresPersistence({
  host: '127.0.0.1',
  port: 5432,
  database: 'veil_runtime',
  user: process.env.VEIL_PG_USER,
  password: process.env.VEIL_PG_PASSWORD,
  ssl: true,
});
await persistence.migrate();
```

`password` is required and must be an explicit string. An empty string is
permitted only when the host deliberately chooses trust or peer
authentication. The provider never inherits `PGPASSWORD`, `pgpass` or other
ambient libpq credential variables.

This example needs a disposable local PostgreSQL database. Do not point it at
a production server. Close the provider with `persistence.close()` after work
settles.

## How this fits with other runtime packages

`createPostgresApprovalStore` adapts these operations to
`@veil-runtime/runtime-approvals`. Evidence index columns `record_digest` and
`predecessor_digest` store the canonical chain `recordHash` and
`predecessorHash`. `appendEvidence` requires those canonical hashes and
returns `recordHash`. Recovery records report state and never replay an
uncertain external effect. Persistence does not replace Core authorization
or Core's optional SQLite checkpoints.

## Security boundaries and limitations

Approval consumption is an atomic conditional update. A missing, expired,
mismatched, revoked or already-consumed approval returns no record. Approval
updates cannot rewrite a terminal `consumed`, `revoked`, `superseded`,
`expired` or `invalidated` record. Credentials are not serialized into
records. PostgreSQL version, role privileges, TLS and deployment profile
remain host qualification responsibilities. The recorded live profile is
PostgreSQL 18. Production managed-provider, TLS and least-privilege profiles
remain unclaimed.
