# @veil-runtime/runtime-postgres

Optional PostgreSQL persistence provider for Enterprise Runtime Foundations.
It owns a fixed migration and exposes bounded job, transition, approval,
evidence and recovery-record operations. SQL is internal and parameterized;
there is no generic query, capability execution or provider escape hatch.

Approval consumption is an atomic conditional update in a transaction. The
row is locked first, then expiry is compared with `clock_timestamp()`, so a
lock wait that crosses wall-clock expiry cannot consume the approval. A
missing, expired, mismatched, revoked or already-consumed approval returns no
record. Recovery records report state and never replay an uncertain external
effect. Credentials and connection details remain host-owned and are not
serialized into records. `password` is required and must be an explicit
string. An empty string is permitted only when the host deliberately chooses
trust or peer authentication. The provider never inherits `PGPASSWORD`,
`pgpass` or other ambient libpq credential variables. This is a breaking
configuration contract for callers that previously omitted `password`.

Evidence index columns `record_digest` and `predecessor_digest` store the
canonical chain `recordHash` and `predecessorHash`. They are not JSON storage
digests. `appendEvidence` requires those canonical hashes and returns
`recordHash`. This is a breaking persistence contract for callers that
previously omitted chain hashes.

`createPostgresApprovalStore` adapts these operations to
`@veil-runtime/runtime-approvals`. Multiple approval managers can share the
provider; consumption remains atomic at the database boundary. Approval
updates cannot rewrite a terminal `consumed`, `revoked`, `superseded`,
`expired` or `invalidated` record. PostgreSQL
version, role privileges, TLS and deployment profile remain host qualification
responsibilities.
