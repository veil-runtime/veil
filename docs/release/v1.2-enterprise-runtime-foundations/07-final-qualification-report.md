# Enterprise Runtime Foundations v1.2 — final qualification report

Checkpoint `98c62d1` is accepted as an intermediate engineering milestone.
This report does not authorize merge, publication, version changes, trust
advancement or release promotion.

Qualification implementation candidate: `3659a9cbeee0ec1d45257a195d23d16b4ad170cb`.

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

The qualification tests were reviewed as package-owned tests or cross-package
integration tests, not Core contract tests. They now reside under each package's
`test/` directory or `integration/`; the pre-existing Core tests remain under
`test/`. No trusted context membership, approval manifest or scanner control
was changed.

## Qualification classification

| Work package | State | Evidence and limitation |
| --- | --- | --- |
| WP-01 | Implemented and locally qualified | Adapter, caller propagation and forged-authority tests pass; no locked Core contract/root export changed. |
| WP-02 | Implemented and independently qualified for HTTP/HTTPS profiles | Real Core-backed HTTP and TLS listeners passed authenticated bounded requests with an independent Python profile. C# unavailable; certificate issuance, trust and production deployment remain host limitations. |
| WP-03 | Implemented and independently qualified for the recorded policy profile | 200 generated differential cases passed deterministic ordering, deny-overrides, unavailable-policy and invalid-result fail-closed behavior. |
| WP-04 | Implemented and locally qualified | Cross-caller job/evidence access, active cancellation ownership and caller propagation pass; shared multi-tenant isolation is not implemented or claimed. |
| WP-05 | Implemented and conditionally qualified | PostgreSQL 18 passed migration, 32-way approval race, 100 concurrent transitions, duplicate rejection, crash/reopen durability and two-manager durable approval consumption; managed-provider, TLS and least-privilege profiles remain. |
| WP-06 | Implemented and independently qualified for the constrained JCS profile | Python/OpenSSL verification plus all 24 RFC 8785 Appendix B number vectors, non-finite rejection and the RFC section sample passed. Broader corpus and non-JavaScript canonicalizer remain opportunities. |
| WP-07 | Implemented and conditionally qualified | Python/OpenSSL verification and key rotation, historical validation and revocation vectors pass; HSM/custody and archival trust remain. |
| WP-08 | Implemented but conditionally qualified | Linux `prlimit`, credential projection, output exhaustion and timeout pass; `network:none` failed closed without namespace permission and filesystem is `cwd` only. |
| WP-09 | Implemented and conditionally qualified | Operation binding, expiry/revocation, stale-policy and concurrent replay pass; real PostgreSQL two-manager atomic consume, persisted state and reopen replay rejection passed. Managed-provider limitations remain. |
| WP-10 | Implemented and locally qualified | Safe error projection, rate/capacity, direct-entry prevention, cancellation and ownership pass; external security/load review remains. |
| WP-11 | Implemented but release-blocked | Package/integration suite passed 17/17 and Core `npm run check` passed 586/586 with packed verification. C#, live MySQL/Oracle services and conditional provider/deployment decisions prevent final release qualification. |

## Preserved original requirements

- Local planner: 11/11 explicit tests pass.
- External model reasoner harness: 28/28 pass.
- Local intelligence package: 4/4 pass across five bounded operations.
- Planner/model output remains untrusted and cannot grant execution authority.

## Release convergence classification

| Requirement | Classification | Disposition |
| --- | --- | --- |
| Core boundary, caller identity, ownership, policy, evidence, approval and service security | Mandatory release blocker | Implemented and qualified for the recorded profiles; final integrated release decision remains blocked by external profiles and ecosystem infrastructure. |
| PostgreSQL provider | Conditional package inclusion blocker | PostgreSQL 18 local profile is qualified, including durable approval integration; no managed-provider or least-privilege claim. |
| Ed25519 signing | Conditional package inclusion blocker | Key ownership, rotation, revocation and verification vectors pass; HSM/certified custody and archival trust are not claimed. |
| Linux process isolation | Conditional package inclusion blocker | Tested Linux profile is fail-closed and conditional; no production escape, network or tenant-isolation guarantee beyond tested vectors. |
| Python service interoperability | Supported-profile limitation | Qualified initial language-independent profile. |
| C# interoperability | Future qualification opportunity | Required runtime unavailable; no C# claim. |
| MySQL/Oracle live integration | Mandatory release blocker for combined ecosystem claim | Disposable services are unavailable; adopted site approvals remain hash-bound, and no live provider compatibility claim is made. |
| Shared multi-tenant runtime, mandatory tenant IDs, tenant-aware Core persistence/provisioning | Explicitly excluded capability | Outside v1.2; independent deployments may define organisational boundaries through host configuration and infrastructure. |

## Ecosystem integration limitation

This environment has no `mysqld`, MySQL client or Oracle `sqlplus` service.
Existing ecosystem qualification retains skipped live-database cases. The
service/Core integration was qualified with deterministic local capabilities;
an end-to-end service → adopted MySQL/Oracle provider run remains blocked by
unavailable disposable infrastructure and ECO-3 host responsibilities.

## Release readiness

The current candidate is not release-ready. Remaining blockers are the
unavailable C# and MySQL/Oracle environments, conditional PostgreSQL/signing/
isolation deployment decisions, and final independent security review. No
package version, merge, publication, trust or release action was taken.
