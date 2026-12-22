# @veil-runtime/capabilities-oracle

Seven governed operations for a host-selected Oracle database using node-oracledb
Thin mode: connection validation, approved table and column metadata, bounded
row selection, one-row insert, transactional batch insert and a host-approved
stored procedure call with positional IN, OUT and IN OUT binds. SQL row operations
use named binds. Plans supply no SQL text, connection strings or credentials.

The host owns database permissions, table and procedure allowlists, authorization
and pool lifetime. Table and column names are unquoted uppercase identifiers.
Only string, finite number and null cells are returned; DATE, LOB, RAW, JSON,
interval and object values are rejected rather than silently converted. Select
may request at most 1000 rows. The returned `{ rows }` set must also fit Core
`maxValueNodes` 10000, text budget 1048576 and serialized JSON size 1048576.
Oversized results fail closed and are not truncated. Select
runs in an Oracle read-only transaction, but functions and autonomous work may
still have effects; the host must use a restricted database role. Procedure
number arguments must be finite decimal numbers; empty, whitespace and
non-decimal strings such as `1e2` are rejected before bind. Procedure
calls are conservatively `destructive` and may have external effects even if
the call fails or is cancelled.

The provider limits pools to four connections and sixteen queued requests,
with per-call timeout. That timeout is per network round trip, not a total
job deadline. Cancellation checks run before dispatch and between batch rows;
they do not prove in-flight termination. Transaction rollback is attempted on
pre-commit failure. Commit uncertainty and remote effects are not reversible.
The host must wait for active work to settle before calling `provider.close()`.

The package uses no Oracle Client library. Local live qualification covers
Oracle AI Database 26ai Free Lite 23.26.4.0.0 with node-oracledb 26.1.0.
Thick mode, older database versions, managed Oracle services and additional
data types are unverified. The live suite is conditional on a disposable
Oracle Free service.
