# @veil-runtime/runtime-postgres

Optional PostgreSQL persistence provider for Enterprise Runtime Foundations.
It owns a fixed migration and exposes bounded job, transition, approval,
evidence and recovery-record operations. SQL is internal and parameterized;
there is no generic query, capability execution or provider escape hatch.

Approval consumption is an atomic conditional update in a transaction. A
missing, expired, mismatched, revoked or already-consumed approval returns no
record. Recovery records report state and never replay an uncertain external
effect. Credentials and connection details remain host-owned and are not
serialized into records.
