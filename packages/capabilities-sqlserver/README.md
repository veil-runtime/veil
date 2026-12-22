# @veil-runtime/capabilities-sqlserver

Eight governed operations for host-selected SQL Server `dbo` base tables:
connection validation, table and column metadata, bounded row selection,
single-row insert, transactional batch insert, update by key and delete by key.
Plans contain no arbitrary SQL. Identifiers are allowlisted or discovered and
validated; values use `mssql` request parameters. Insert, batch and update
are `write` risk; delete is `destructive`. The host supplies database permissions,
authorization and pool lifetime. A `read` label does not prove database
functions, policies or triggers are side-effect free. Select may request at
most 1000 rows. The returned `{ rows }` set must also fit Core `maxValueNodes`
10000, text budget 1048576 and serialized JSON size 1048576. Oversized results
fail closed and are not truncated. Live SQL Server remains unqualified by
design; the source and schema use the same joint budget as the other database
packages.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqlServerProvider, createSqlServerModule } = require('@veil-runtime/capabilities-sqlserver');
const provider = createSqlServerProvider({ server: 'db.internal', port: 1433,
  database: 'app', user: hostUser, password: hostPassword,
  allowedTables: ['orders'], encrypt: true });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqlServerModule(provider));
// Submit governed plans. After active work settles, await provider.close().
```

The provider uses `mssql` with the Tedious driver, a four-connection pool,
bounded connection and request timeouts, and explicit `pool.close()` ownership.
Batch insert holds one transaction from begin through commit or rollback.
Cancellation is checked before dispatch and between batch statements; it does
not prove termination of an in-flight request. Commit errors and late cancel
can leave remote effects uncertain. There are no automatic retries or
exactly-once guarantees. `trustServerCertificate` is permitted only for
loopback qualification. Disabling encryption is also restricted to loopback;
remote deployments should use verified TLS.

Stored procedures and output parameters are deferred until a host-approved
procedure allowlist, effect classification and result schema are qualified.
Local live evidence covers disposable SQL Server 2022 Developer Edition only;
Azure SQL, Windows authentication and other server versions are unverified.
