# @veil-runtime/capabilities-sqlite

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqliteProvider, createSqliteModule } = require('@veil-runtime/capabilities-sqlite');
const provider = createSqliteProvider({ path: './app.db', allowedTables: ['orders'] });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqliteModule(provider));
// After runtime work is complete: provider.close().
```

The host selects the database, table allowlist and authorizer. Plans contain
no SQL. Table and column identifiers are checked and quoted; values are bound
parameters. Boolean bind values are stored as SQLite integers `1` and `0`;
selected boolean cells are returned as those integers. Select operations may
request at most 1,000 rows. The returned `{ rows }` set must also fit Core
`maxValueNodes` 10000, text budget 1048576 and serialized JSON size 1048576.
A wide result that exceeds any of those joint limits fails closed and is not
truncated. A narrow table can still return the documented 1,000-row maximum
when the joint budget allows it. BLOB and bigint result
values fail predictably. Key matches currently accept string values only.
Column discovery returns at most 128 declared columns for an approved table.
Batch insert accepts at most 100 rows and uses one SQLite transaction; a
statement failure rolls back that batch.
Insert, update and delete perform one atomic SQLite statement each; they are
classified as write, write and destructive respectively. No automatic retry or
rollback of previously committed operations is provided. Cancellation is checked
before each synchronous statement, not during a statement. Host code must close
the provider after runtime work completes. `better-sqlite3` is a native package;
compatibility is locally verified only on the tested platform.
