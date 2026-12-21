# Enterprise Runtime Foundations v1.2 — final qualification report

Checkpoint `98c62d1` is accepted as an intermediate engineering milestone.
This report does not authorize merge, publication, version changes, trust
advancement or release promotion.

## Governance review — retired evidence scanner site

At the checkpoint, the scanner reported:

| Field | Checkpoint value |
| --- | --- |
| Site | `packages/runtime-evidence/index.js:85:20` |
| Purpose | `verifyEvidence` read one candidate record from the evidence array before checking sequence, profile, predecessor hash, payload digest, record hash and terminal state. |
| File SHA-256 | `f94389c7e07d6017f8e0328e5ab340e3174bd8f65a6141f5283f05f8730a63d1` |
| Scanner anchor | `b61a43381bd794751afb3e39d9395820a498d955001f3b30aec49619b89896d4` |
| Classification | `dynamic` — unsupported dynamic invocation or executable extraction |

The complete path was `consumer → verifyEvidence(records) → candidate record
read → structural/hash checks → verification result`. There was no call,
constructor, module load, capability/provider handle, registry, authorizer,
Core runtime or authority-bearing result at the site.

The implementation now uses a direct array iterator, preserving validation
semantics without computed access. Current file SHA-256 is
`42f60d129692ff1a4efbdbf221ea53c24793e68942d8ebf38f5f2f8992e8a8f4` and the
scanner no longer reports the site. Recommended decision: retire the old
finding as eliminated by safer implementation; create no approval and weaken
no scanner rule.

The remaining governance failure is separate: the fixed `core-v1-hardening`
context does not include newly added root qualification tests. That exact
context-membership change requires explicit governance review.

## Qualification classification

| Work package | State | Evidence and limitation |
| --- | --- | --- |
| WP-01 | Implemented and locally qualified | Adapter, caller propagation and forged-authority tests pass; no locked Core contract/root export changed. |
| WP-02 | Implemented and independently qualified for HTTP profile | Real Core-backed HTTP host passed an independent Python client for submit/status/authentication. C# unavailable; TLS and production authentication deployment remain unqualified. |
| WP-03 | Implemented and locally qualified | Deterministic ordering, deny-overrides and unavailable-policy denial pass; independent differential corpus remains. |
| WP-04 | Implemented and locally qualified | Cross-caller job/evidence access, active cancellation ownership and caller propagation pass; shared multi-tenant isolation is not implemented or claimed. |
| WP-05 | Implemented and conditionally qualified | PostgreSQL 18 passed migration, 32-way approval race, 100 concurrent transitions, duplicate rejection and crash/reopen durability; managed-provider and least-privilege matrix remains. |
| WP-06 | Implemented and independently qualified for recorded vectors | Python reproduced constrained hashes and OpenSSL verified the checkpoint; full RFC 8785 number/Unicode/omitted-null corpus remains. |
| WP-07 | Implemented and conditionally qualified | Python/OpenSSL verification and key rotation, historical validation and revocation vectors pass; HSM/custody and archival trust remain. |
| WP-08 | Implemented but conditionally qualified | Linux `prlimit`, credential projection, output exhaustion and timeout pass; `network:none` failed closed without namespace permission and filesystem is `cwd` only. |
| WP-09 | Implemented but conditionally qualified | Operation binding, expiry/revocation, stale-policy and concurrent replay pass with memory store; durable cross-instance manager integration remains. |
| WP-10 | Implemented and locally qualified | Safe error projection, rate/capacity, direct-entry prevention, cancellation and ownership pass; external security/load review remains. |
| WP-11 | Implemented but release-blocked | `npm run check` is green at 602/602; governance context membership, independent provider/client review and unavailable ecosystem services prevent final release qualification. |

## Preserved original requirements

- Local planner: 11/11 explicit tests pass.
- External model reasoner harness: 28/28 pass.
- Local intelligence package: 4/4 pass across five bounded operations.
- Planner/model output remains untrusted and cannot grant execution authority.

## Ecosystem integration limitation

This environment has no `mysqld`, MySQL client or Oracle `sqlplus` service.
Existing ecosystem qualification retains skipped live-database cases. The
service/Core integration was qualified with deterministic local capabilities;
an end-to-end service → adopted MySQL/Oracle provider run remains blocked by
unavailable disposable infrastructure and ECO-3 host responsibilities.

## Release readiness

The current candidate is not release-ready. Remaining blockers are governance
context review, independent provider/client/security review, and disposable
MySQL/Oracle integration environments. No package version, merge, publication,
trust or release action was taken.
