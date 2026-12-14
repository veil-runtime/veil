# Veil Core v1 readiness register

**Historical snapshot (2026-12-02).** The candidate described below was later
published on [npm](https://www.npmjs.com/package/@veil-runtime/core/v/1.0.0) and
as the [v1.0.0 GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.0.0)
on 2026-12-06. The dated readiness findings below remain a record of the
pre-release review.

Updated 2026-12-02 for the v1.0.0 release candidate. This supersedes the older
v0.4/v0.5 planning register. The reviewed hardening and governance adoption are
present at trusted merge `87725a73bf2f1c7b575dd812b44c9e2410f7a415`.
Package metadata is now 1.0.0 and renewed governance approval is adopted, but
the candidate is not authorized for publication or published;
the architecture lock remains authoritative.

| Area | Verified behavior / accepted architectural limit | Remaining release requirement |
| --- | --- | --- |
| Public contract | Root-only exports and existing public types audited; no new API. Registration, versions, authorization, cancellation, persistence, storage and host trust are documented in the [freeze candidate](../reference/core-v1-contract.html). | Final release authorization for the exact candidate artifact. |
| Governance | Renewed approval of seven Core identities and the exact 140-member candidate context was adopted before the main merge; 13 controls remain unchanged. | Preserve historical approval and renewal records. No further Core approval is identified for this unchanged candidate. |
| Execution and values | Sequential plans remain compatible; V1 is default and V2 is host opt-in. Adopted graph plans add explicit `dependsOn` edges and trusted `maxConcurrentSteps` bounds. Structural admission, atomic registration and bounded capture regressions pass. | No implicit graph upgrade, automatic retry, rollback or exactly-once external effect. |
| Authorization and trust | Explicit valid allow before capability entry; default read allow/write deny. Caller identity comes from the host. | Production host must authenticate, supply caller provenance and scope providers. No hostile same-process plugin or tenant isolation claim. |
| Cancellation/resources | Cooperative signal/deadline; failed Job representation; pending work retains capacity. Persistence is awaited without a hard deadline; no rollback. | Accept these documented limits. Hard termination and aggregate budgets are deferred. |
| Persistence/observation | One selected terminal update before terminal publication; rejection propagates without retries or outcome substitution. Memory aliases live objects; SQLite uses JSON. Events are best effort. | Accept ambiguous-commit/crash-notification limits; durable outbox and structured storage errors are deferred. |
| Package qualification | Fresh tarball install, ESM/CJS runtime and declarations, both storage modes, SQLite process reopen, installed-tree audit and repeat-pack equality. Source MCP stdio integrity is tested separately. | Review the additive final v1.0.0 provenance. No packaged stdio CLI is promised. |
| Platforms | Task 6 verified Node 24.18.1, Linux x64. Node >=24 is the current manifest range. macOS/Windows filesystem tests are narrower evidence. | Maintainer must accept the proposed Linux x64, Node 24.18.1 qualification statement; run native qualification for every broader claim. Other Node releases/architectures/OSes remain unqualified. |

Tasks 1–5 fixes and their authorized Task 12 adoption are retained. The
[Task 6 report](v1-hardening-task6-review.html) remains historical review evidence.
The renewed approval covers the candidate package/lock/README hashes.

Deferred post-v1 enhancements: isolated registries/services, hostile-code sandboxing,
DAG/parallel planning, retries/deduplication, recovery/replay, durable event outbox,
structured persistence evidence, hard cancellation and cross-instance budgets.
These are proposals, not missing guarantees implied by v1.
