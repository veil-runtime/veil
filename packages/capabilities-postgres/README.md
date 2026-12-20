# @veil-runtime/capabilities-postgres

Three narrow operations for host-selected PostgreSQL public base tables:
list approved tables, select at most 1000 rows, and parameterized single-row
insert. The host supplies the connection, table allowlist, credentials,
authorization and provider lifetime. Plans contain no SQL. Identifiers are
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
