# WP-06/WP-07 coordinated implementation checkpoint

Base: documented adopted `develop` at
`dac4e0e72054722d72e91f35627ebcad02e25105`.
Status: coherent implementation candidate; combined governance renewal and
adoption remain pending. No package publication or release.

WP-06 adds optional instance-owned SQLite Job persistence, explicit database
closure, pre-dispatch and post-settlement checkpoints, and an explicit
`reconcileInterrupted()` operation. Recovery reports distinguish completed,
failed, interrupted and uncertain Jobs and include all observed step receipts.
Unfinished Jobs become failed/inconclusive on reconciliation; no capability is
replayed. The existing shared and isolated in-memory modes remain available.

WP-07 adds host-option idempotency keys with atomic SQLite Job/key admission,
durable duplicate detection and host-owned per-capability effect/replay-safety
claims. Plan and step keys remain metadata. Unsettled invocation receipts are
uncertain even when declared replay safe. Neither declarations nor stored Jobs
grant execution authority. Authorization, supervision, validation and terminal
publication boundaries remain in `OperatorRuntime` and `JobManager`.

The architectural decision and limits are in
`docs/architecture/core-durability-idempotency.md`. `ExecutionPlan`,
`Capability`, Job, result and event contracts and package root exports are
unchanged. SQLite's unique constraint protects key reservation within the
database; it is not an external-effect transaction or exactly-once claim.
Hosts must provide cross-process path exclusivity before reconciliation.

## Qualification

`npm run check` passed on Node 24.18.1/Linux x64: 560/560 tests, typecheck,
package and installed-consumer verification, repeat-pack integrity and
production audit with zero vulnerabilities. The focused durable execution test
also passed. A first full check passed 559 tests but failed package verification
because a second provider file was excluded by the existing package verifier;
the implementation was moved into the existing SQLite storage provider file
without changing the verifier. Review also removed a live-input JSON reload
that could change V1 authorization values before dispatch. The final full
check passed.

`npm run quality -- --base dac4e0e` exited 2, review required. Source grew
7242 to 7509 physical lines (net +267), tests 7146 to 7331 (net +185),
harness unchanged. The new `test/durable-execution.test.ts` control needs
review. Four shifted Core scanner sites in `job-manager.ts` and
`operator-runtime.ts` are unresolved against the trusted base; previously
approved Core sites are invalidated because context membership changed. The
approval manifest, legacy allowances, scanner, enforcement and comparison
base have not been modified. Combined governance review and renewal are
deferred to the adoption decision for this coherent candidate.
