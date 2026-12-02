# Veil Core v1 readiness register

Updated 2026-12-02 for Tasks 1–6. This supersedes the older v0.4/v0.5 planning
register. Core is a v1 freeze candidate, not an approved or published v1 release.
The package remains 0.6.0; the architecture lock remains authoritative.

| Area | Verified behavior / accepted architectural limit | Remaining release requirement |
| --- | --- | --- |
| Public contract | Root-only exports and existing public types audited; no new API. Registration, versions, authorization, cancellation, persistence, storage and host trust are documented in the [freeze candidate](../reference/core-v1-contract.html). | Maintainer acceptance of the freeze and explicit compatibility risks. |
| Governance | Seven changed identities retain the governed entrances; no authority expansion found. Six original test additions strengthen coverage. No approval baseline/checker altered. | Real maintainer review and authorized Core approval-context adoption. Quality remains blocked; see [Task 6](v1-hardening-task6-review.html). |
| Execution and values | Sequential plans; V1 default, V2 host opt-in. Structural admission, atomic batch registration and bounded capture regressions pass. V1 sharing and pre-capture reference getters remain limits. | No silent V1 semantic upgrade. New locked contracts need architecture decisions. |
| Authorization and trust | Explicit valid allow before capability entry; default read allow/write deny. Caller identity comes from the host. | Production host must authenticate, supply caller provenance and scope providers. No hostile same-process plugin or tenant isolation claim. |
| Cancellation/resources | Cooperative signal/deadline; failed Job representation; pending work retains capacity. Persistence is awaited without a hard deadline; no rollback. | Accept these documented limits. Hard termination and aggregate budgets are deferred. |
| Persistence/observation | One selected terminal update before terminal publication; rejection propagates without retries or outcome substitution. Memory aliases live objects; SQLite uses JSON. Events are best effort. | Accept ambiguous-commit/crash-notification limits; durable outbox and structured storage errors are deferred. |
| Package qualification | Fresh tarball install, ESM/CJS runtime and declarations, both storage modes, SQLite process reopen, installed-tree audit and repeat-pack equality. Source MCP stdio integrity is tested separately. | Qualify the final adopted artifact and archive provenance after any shipped-byte/metadata change. No packaged stdio CLI is promised. |
| Platforms | Task 6 verified Node 24.18.1, Linux x64. Node >=24 is the current manifest range. macOS/Windows filesystem tests are narrower evidence. | Maintainer must accept a precise release support scope; run native qualification for every broader claim. Other Node releases/architectures/OSes remain unqualified. |

Tasks 1–5 fixes are retained. The [Task 6 report](v1-hardening-task6-review.html)
records commands, exact failures, test-control review and the required governance
procedure. Functional check success does not override the failing governance
inventory test or fixed-base review-required exit.

Deferred post-v1 enhancements: isolated registries/services, hostile-code sandboxing,
DAG/parallel planning, retries/deduplication, recovery/replay, durable event outbox,
structured persistence evidence, hard cancellation and cross-instance budgets.
These are proposals, not missing guarantees implied by v1.
