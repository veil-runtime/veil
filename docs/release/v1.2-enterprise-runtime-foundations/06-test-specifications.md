# Enterprise Runtime Foundations v1.2 — non-invasive test specifications

These are test designs, not executed qualification. They are intended to be implemented only after the exact v1.2 baseline and implementation authorization are recorded.

## Required negative/security cases

| Area | Cases |
| --- | --- |
| Direct execution | Service, policy, approval, evidence, persistence and isolation packages attempt capability/provider entry; every case is rejected or structurally impossible, and provider entry count remains zero. |
| Ownership | Caller A cannot read, cancel, approve, revoke or retrieve evidence for caller B’s job; identifier substitution and guessed IDs do not disclose existence. |
| Organisational boundary | v1.2 does not claim shared multi-tenant isolation. Independent deployments must enforce their own host, credential, persistence and infrastructure boundary; future multi-tenant extension tests must not be mistaken for v1.2 evidence. |
| Approval | Wrong approver, wrong operation digest, wrong step/job, expired, revoked, consumed, superseded, stale-policy and duplicate-concurrent use all fail closed. |
| Policy | Missing, unavailable, conflicting, downgraded, changed and malformed policies deny or require reauthorization; approval never overrides current policy. |
| Credentials | Bad authentication, expired credentials, rotation, malformed tokens and provider auth failures do not disclose secrets or raw provider details. |
| Limits | Request/body/result caps, concurrent-job caps, evidence page limits, rate limits and queue exhaustion reject safely and release resources. |
| Cancellation | Unauthorized cancellation is denied; authorized cancellation stops new admission; already dispatched work is reported with uncertainty where termination is not proven. |
| Recovery | Crash before/after dispatch and before/after evidence append never replay an uncertain provider effect; recovered state identifies incomplete evidence. |

## Evidence and signing vectors

Prepare fixtures for:

- byte-identical canonical serialization across two independent implementations;
- reordered fields, alternate number/string encodings, omitted/null fields and invalid Unicode;
- valid chain, predecessor mismatch, sequence gap, duplicate sequence, wrong payload digest and missing terminal;
- explicit truncation at every prefix and a signed visible prefix that must remain incomplete;
- valid signature, unknown key, wrong key, malformed signature, revoked-before-issue, revoked-after-issue and rotated-key historical validation;
- changed policy digest, changed operation digest and changed caller/job scope;
- trust-anchor replacement and unavailable trust configuration.

## PostgreSQL qualification vectors (WP-05)

Use a named PostgreSQL version and driver profile. Exercise clean migration, restart, concurrent transition writers, approval consume race, revocation race, connection exhaustion, statement timeout, transaction rollback, partial evidence append, corrupted/incomplete record, credential rotation, least-privilege failure, recovery after process death and bounded cleanup. Verify no generic SQL or provider execution path is exposed and no uncertain effect is replayed.

## Process-isolation qualification vectors (WP-08)

Use a named operating-system/runtime profile. Exercise startup failure, malformed IPC, oversized messages, CPU/memory/time limits, filesystem traversal, unauthorized environment/credential access, network escape, child crash, forced termination, cancellation, orphan cleanup, concurrent workers and attempted alternate capability/provider entry. Verify a failed isolation setup cannot fall back silently and that claims are limited to the tested threat model.

## Interoperability and independent review

At least two language clients should exchange the same protocol and evidence vectors. The verifier must run without the service host, Core runtime or provider credentials. Independent qualification should reproduce the critical vectors from the published test specification, inspect exact artifacts and record environment, limitations, reviewer identity and unresolved failures. A passing local suite is necessary but not sufficient.

## Required repository gates after authorization

Run the existing functional/package gate, the quality test suite and the fixed comparison:

```sh
npm run check
npm run test:quality
npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c
```

For a later authorized implementation, use the exact adopted baseline selected by the maintainer in addition to preserving the historical fixed-base result. Do not change the base, scanner, approval manifest, inventory or verification controls to obtain a pass. Report exact failures, source/test/harness deltas, package/artifact results and remaining qualification work.
