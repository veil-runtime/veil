# @veil-runtime/capabilities-mysql

Eight governed operations for host-selected MySQL base tables: connection validation, table and column
metadata, bounded row selection, one-row insert, transactional batch insert,
update by key and delete by key. Plans contain no arbitrary SQL. Table and column
identifiers are allowlisted or discovered and validated; values use prepared
statement parameters. Insert, batch and update are `write` risk; delete is
`destructive`. The host must supply appropriate database permissions and an
authorizer. A `read` risk label does not prove that database functions, policies
or virtual tables are free of side effects. Select may request at most 1000
rows. The returned `{ rows }` set must also fit Core `maxValueNodes` 10000,
text budget 1048576 and serialized JSON size 1048576. Oversized results fail
closed and are not truncated.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createMysqlProvider, createMysqlModule } = require('@veil-runtime/capabilities-mysql');
const provider = createMysqlProvider({ host: 'db.internal', port: 3306,
  database: 'app', user: hostUser, password: hostPassword,
  allowedTables: ['orders'], ssl: true });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createMysqlModule(provider));
// Submit governed plans. After active work settles, await provider.close().
```

The provider uses MySQL2's promise pool with at most four connections, a bounded
wait queue and query/connect timeouts. `batchInsert` owns one connection from
begin through commit or rollback and releases it in `finally`. A cancellation
signal is checked before dispatch and between batch statements; the driver
does not prove termination of an in-flight statement. A commit error or late
cancel can leave the external effect uncertain. No automatic retry or
exactly-once guarantee is provided. Dates and large numeric values are
returned as strings; BLOBs and unsupported result values fail. Local live
qualification uses disposable MySQL 8.4; managed MySQL and MariaDB compatibility
are unverified. The host owns pool closure and database credentials.
The loopback test explicitly enables server-key retrieval for MySQL 8.4's
default authentication. The provider rejects that option for non-loopback hosts;
remote hosts should use verified TLS.
