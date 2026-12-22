# @veil-runtime/capabilities-postgres

Three narrow operations for host-selected PostgreSQL public base tables:
list approved tables, select rows, and parameterized single-row
insert. The host supplies the connection, table allowlist, credentials,
authorization and provider lifetime. `password` is required and must be an
explicit string. An empty string is permitted only when the host deliberately
chooses trust or peer authentication. The provider never reads `PGPASSWORD`,
`pgpass` or other ambient libpq credential variables. Select may request at
most 1000 rows. The returned `{ rows }` set must also fit Core `maxValueNodes`
10000, text budget 1048576 and serialized JSON size 1048576. Oversized results
fail closed and are not truncated. Plans contain no SQL. Identifiers are
validated and quoted; values are bound parameters. The insert is `write` risk.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createPostgresProvider, createPostgresModule } = require('@veil-runtime/capabilities-postgres');
const provider = createPostgresProvider({ host: 'db.internal', port: 5432,
  database: 'app', user: hostUser, password: hostPassword,
  allowedTables: ['orders'], ssl: true });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createPostgresModule(provider));
// Submit a plan, then await provider.close() during shutdown.
```

Result BLOBs, dates and other non-JSON values fail predictably. Cancellation is
checked before dispatch; an in-flight query may still complete. No retries or
exactly-once claim are made. Local integration uses a temporary PostgreSQL 18
server; external managed service compatibility is unverified.
