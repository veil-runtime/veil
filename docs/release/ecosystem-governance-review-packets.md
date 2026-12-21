# Ecosystem database governance review packets

These are separate VEIL-GOV-001 review requests for the candidate on `feature/ecosystem-completion-qualification`. The immutable quality comparison base is `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`. No entry below is a trusted approval. The scanner has no package approval scope; any scope and exact-site inventory update needs trusted maintainer review.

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
| Site | `packages/capabilities-oracle/test/oracle.test.js:72:33`, `setup.execute` inside `runSetup` |
| Scanner anchor | `813d644a1d88eafdc17b22c9c2be9d7375eacb02c2b22b00977facf8d81c524d` |
| File SHA-256 | `7491a03f652276c0647f25ae7e6277f9ee9e48de789eeb7e14a5287e8c777957` |
| Scope | Test-only setup, teardown, and inspection of fixed disposable objects; no production capability authority. |
| Boundary | The fixture connects outside the runtime to check resulting rows and does not accept plan-generated SQL. Governed capability calls remain subject to authorization in the test. |
| Decision | The maintainer separately authorized normal hash-bound review in this session; trusted site approval and reviewed inventory remain outstanding. Provider-site approval would not cover it. |

At this candidate, fixed-base quality fails only on these three unresolved references, and the exact-site inventory test reports the same three additions. The approval manifest, baseline, scanner, and verification controls have not been changed. Publication, merging into `develop`, and release promotion require separate maintainer decisions.
