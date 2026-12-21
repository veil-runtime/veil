# Ecosystem database governance review packets

These are the separate VEIL-GOV-001 review packets for the database candidate on `feature/ecosystem-completion-qualification`. The immutable quality comparison base is `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`. Final trusted records are hash-bound in `ca254bd`; the fixed-base comparison remains historical and intentionally retains the three pre-transition findings.

## MySQL provider call

| Field | Review evidence |
| --- | --- |
| Site | `packages/capabilities-mysql/index.js:38:12`, `connection.execute` inside `runPrepared` |
| Scanner anchor | `e34bb75d4a39faf90c341b5e23cfa17ed60c2e68727b8f3bf0761cc872d6faef` |
| File SHA-256 | `4270b1ce147ae35df9de915400da1fd8d786d39c101c6b35fbc9c8bacdad967f` |
| Scope | Production MySQL2 prepared-statement call only. |
| Boundary | Host supplies credentials and approved tables. Validated, allowlisted identifiers form SQL; plan values are bound parameters. Capability entry is governed by `OperatorRuntime`. |
| Evidence | Disposable MySQL 8.4.13 covered eight operations, rollback, read-only role, bad credentials, denied deletion, and pool closure. Fixture cancellation does not establish driver-side query termination. |
| Decision | Normal hash-bound review was authorized previously; trusted site approval and reviewed inventory remain outstanding. |

## Oracle provider call

| Field | Review evidence |
| --- | --- |
| Site | `packages/capabilities-oracle/index.js:45:61`, `c.execute` inside `run` |
| Scanner anchor | `35364dcfdfa3c5dbce7c0281326fd379d702b56fb32c0d12143b0ae1df1d7bf6` |
| File SHA-256 | `6118365cabf078360b33a5b8beb2c4e0bd78e4f0b7e8e61446b412af5c431816` |
| Scope | Production node-oracledb Thin-mode call only; separate from the Oracle fixture and MySQL call. |
| Boundary | Host supplies credentials, allowed tables, and allowed procedures. Row values use named binds; procedure IN/OUT values use positional binds. Identifiers are validated and procedure risk is destructive. Entry is governed by `OperatorRuntime`. |
| Evidence | Disposable Oracle Free Lite 23.26.4.0.0 covered seven operations, binds, rollback, denied procedure entry, bad credentials, and pool closure. Other versions and Thick mode remain unverified. |
| Decision | The maintainer authorized normal hash-bound review in this session; trusted site approval and reviewed inventory remain outstanding. |

## Oracle disposable test fixture

| Field | Review evidence |
| --- | --- |
| Site | `packages/capabilities-oracle/test/oracle.test.js:77:33`, `setup.execute` inside `runSetup` |
| Scanner anchor | `beb04788a6c97b467c31fdb9e743ab6026dbc6ca956ee4d64685727e0ae0c6b0` |
| File SHA-256 | `edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317` |
| Scope | Test-only setup, teardown, and inspection of fixed disposable objects; no production capability authority. |
| Boundary | The fixture connects outside the runtime to check resulting rows and does not accept plan-generated SQL. Destructive cases require a valid forwarded loopback port and explicit `VEIL_ORACLE_DISPOSABLE=1`; otherwise the fixture fails closed or skips. Governed capability calls remain subject to authorization in the test. |
| Decision | ECO-3 is approved only for this exact guarded test-only hash. The loopback and marker safeguards do not independently prove database disposability; dedicated credentials and disposable infrastructure remain host responsibilities. Provider-site approval does not cover it. |

At the pre-transition candidate, fixed-base quality failed only on these three unresolved references. The adopted transition changed only the reviewed scopes, contexts, approvals and inventory assertions; the baseline and scanner strictness remain preserved. Publication, merging into `develop`, and release promotion require separate maintainer decisions.

## Exact execution paths for maintainer inspection

**MySQL, `index.js:26–68,80–134,151–165`.** `createMysqlProvider` validates the configured host, database, credentials and table allowlist, caps the timeout, and creates a four-connection pool. `runPrepared` forwards only an internally constructed SQL string and parameter array to MySQL2 `connection.execute({ sql, timeout }, params)`. `columns` checks the approved table against `information_schema`; row methods quote validated identifiers and bind scalar values. Batch insert gets one connection, checks the signal around each row, commits once, rolls back on pre-commit failure and releases in `finally`. `createMysqlModule` exposes eight fixed capability names; Core authorizes their entry. Review must account for database triggers/functions, host roles, TLS choice and uncertainty after commit or cancellation. The requested exception is **driver execution after governed entry**, not a new Core dispatch entrance or permission grant.

**Oracle provider, `index.js:16–46,77–172,177–203`.** `createOracleProvider` validates a Thin-mode connection, approved table names and a bounded procedure catalogue. `run` is the single `c.execute(statement, binds, settings)` call. The read path starts an Oracle read-only transaction, limits rows through a cursor and closes cursor/connection; inserts use named binds, batch insert commits or rolls back, and the approved procedure uses positional IN/OUT binds and a destructive risk. `owned` closes connections in `finally`; the host closes the pool after work settles. Review must account for procedure bodies, triggers, role permissions, connection routing and uncertain commit state. The requested exception covers this **provider driver call only**.

**Oracle fixture, `oracle.test.js:70–111`.** `setup` is a test-owned connection; `runSetup` invokes `setup.execute(statement)` for literal drop/create statements and an inspection query. It creates `ORDERS` and `VEIL_BUMP` in a disposable local database, checks rollback and output values, and closes the setup connection after teardown. The capability work in the same test still enters `OperatorRuntime`. The fixture can change its disposable database directly, so it must be reviewed separately as **test-only direct execution**; it is not covered by the provider rationale.

## Proposed approval scope and inventory change

The maintainer can review three distinct contexts named `mysql-provider`, `oracle-provider` and `oracle-fixture`, each tied to exactly one `execute` finding, its current file SHA-256 and an individual rationale/reviewer/date. Proposed scanner scope templates are `mysql-package-v1`, `oracle-provider-package-v1` and `oracle-fixture-package-v1`. Each should bind its package's `index.js`, `index.d.ts`, `package.json`, `package-lock.json`, `catalogue.json`, `metadata.json`, `generate-catalogue.js`, `README.md`, `LICENSE` and `NOTICE`; Oracle contexts should additionally bind `test/oracle.test.js`, and the MySQL context its package tests. Test-directory prefixes plus explicit root-file requirements avoid traversing local `node_modules`, which the current scope discovery would otherwise include. The fixture scope may include the same package files but must remain a separately named context and approval. Maintainers should decide whether the release manifest and packed-consumer tool also belong in each context; changing those shared files would then invalidate approval.

The normal reviewed inventory change is to add exactly the three `path:anchor:execute` identities to `tools/quality-governance.test.mjs`'s expected repository findings and adjust its total approved-site count once trusted approvals exist. Approval records would be individual entries in `tools/quality-governance-approvals.json`; scanner scope templates would be explicit entries in `tools/quality-governance.mjs`. The frozen legacy baseline should **not** receive new allowances. No proposed file here has been edited; these are review instructions, not candidate self-authorization.

There is a trust-order blocker to resolve before applying that proposal. `checkGovernance` loads trusted approvals from `before(approvalsPath)`, the fixed comparison commit, and checks that each approved finding existed in that base. The three sites did not exist in base `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`. Therefore adding scope templates, approvals and inventory only to this candidate still cannot make fixed-base quality pass. The maintainer needs an explicit trusted approval/adoption mechanism or sequencing decision that keeps the immutable quality comparison baseline; changing the base merely to obtain a pass would violate this initiative's control.
