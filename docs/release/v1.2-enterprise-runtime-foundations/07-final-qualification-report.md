# Enterprise Runtime Foundations v1.2 — final qualification report

Checkpoint `98c62d1` is accepted as an intermediate engineering milestone.
This report does not authorize merge, publication, version changes, trust
advancement or release promotion.

Accepted engineering checkpoint: `0f06ac6a5829f18442ec940a8df11cbd80efb138`.
Qualification implementation parent: `3659a9cbeee0ec1d45257a195d23d16b4ad170cb`.
The final documentation candidate records the qualification completed against
that checkpoint and does not change package versions or governance trust.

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
| WP-02 | Implemented and independently qualified for HTTP/HTTPS profiles | Real Core-backed HTTP and TLS listeners passed authenticated bounded requests with an independent Python profile. C# is deferred; certificate issuance, trust and production deployment remain host limitations. |
| WP-03 | Implemented and independently qualified for the recorded policy profile | 200 generated differential cases passed deterministic ordering, deny-overrides, unavailable-policy and invalid-result fail-closed behavior. |
| WP-04 | Implemented and locally qualified | Cross-caller job/evidence access, active cancellation ownership and caller propagation pass; shared multi-tenant isolation is not implemented or claimed. |
| WP-05 | Implemented and conditionally qualified for PostgreSQL 18 | PostgreSQL 18 passed migration, 32-way approval race, 100 concurrent transitions, duplicate rejection, crash/reopen durability and two-manager durable approval consumption. The supported profile excludes managed-provider, TLS and least-privilege claims. |
| WP-06 | Implemented and independently qualified for the constrained JCS profile | Python/OpenSSL verification plus all 24 RFC 8785 Appendix B number vectors, non-finite rejection and the RFC section sample passed. Broader corpus and non-JavaScript canonicalizer remain opportunities. |
| WP-07 | Implemented and conditionally qualified | Python/OpenSSL verification and key rotation, historical validation and revocation vectors pass; HSM/custody and archival trust remain. |
| WP-08 | Implemented but conditionally qualified for the tested Linux profile | Supported restrictions are Linux, fixed absolute executable/arguments, no shell, explicit environment, selected `cwd` filesystem, bounded JSON IPC, `prlimit`, timeout/kill and fail-closed `network:none` when `unshare` is unavailable. The tested network profile is host networking; no successful network confinement or general hostile-code isolation claim is made. |
| WP-09 | Implemented and conditionally qualified | Operation binding, expiry/revocation, stale-policy and concurrent replay pass; real PostgreSQL two-manager atomic consume, persisted state and reopen replay rejection passed. Managed-provider limitations remain. |
| WP-10 | Implemented and locally qualified | Safe error projection, rate/capacity, direct-entry prevention, cancellation and ownership pass; external security/load review remains. |
| WP-11 | Implemented and qualified for the bounded release profiles; promotion remains unauthorized | Core `npm run check` passed 586/586; package/integration suite passed 17/17; live MySQL 8.4 and Oracle Free qualification passed 6/6 and 5/5; dedicated-credential Core→HTTP→provider workflows passed; packed consumers, independent installation, reproducibility and audit passed. External security certification is not claimed, C# remains deferred, and bounded profile limitations remain. |

## Preserved original requirements

- Local planner: 11/11 explicit tests pass.
- External model reasoner harness: 28/28 pass.
- Local intelligence package: 4/4 pass across five bounded operations.
- Planner/model output remains untrusted and cannot grant execution authority.

## Release convergence classification

| Requirement | Classification | Disposition |
| --- | --- | --- |
| Core boundary, caller identity, ownership, policy, evidence, approval and service security | Mandatory release gate | Implemented and qualified for the recorded profiles; no functional gate is outstanding in the tested environments. External security review is a blocker only if required by the release policy, and release promotion still requires separate authorization. |
| PostgreSQL provider | Conditional package inclusion blocker | PostgreSQL 18 local profile is qualified, including durable approval integration; no managed-provider or least-privilege claim. |
| Ed25519 signing | Conditional package inclusion blocker | Key ownership, rotation, revocation and verification vectors pass; HSM/certified custody and archival trust are not claimed. |
| Linux process isolation | Conditional package inclusion blocker | Tested Linux profile is fail-closed and conditional; no production escape, network or tenant-isolation guarantee beyond tested vectors. |
| Python service interoperability | Supported-profile limitation | Qualified initial language-independent profile. |
| C# interoperability | Future qualification opportunity | Required runtime unavailable; no C# claim. |
| MySQL/Oracle live integration | Supported-profile limitation | Loopback-only disposable MySQL 8.4 and Oracle Free latest-lite services passed their existing suites (6/6 and 5/5) and dedicated-credential Core→HTTP→provider workflows. Production TLS, least privilege and broader provider compatibility remain unclaimed. |
| Shared multi-tenant runtime, mandatory tenant IDs, tenant-aware Core persistence/provisioning | Explicitly excluded capability | Outside v1.2; independent deployments may define organisational boundaries through host configuration and infrastructure. |

## Ecosystem integration evidence and limitations

Loopback-only disposable MySQL 8.4 and Oracle Free latest-lite containers were
provisioned with dedicated runtime credentials and removed after qualification.
The unchanged MySQL capability suite passed 6/6 and the unchanged Oracle suite
passed 5/5. A live integrated workflow passed Core module registration, the
runtime adapter, deterministic policy composition, the HTTP service and the
provider operation for both databases; cross-caller job access was denied.

The MySQL fixture required explicit `allowPublicKeyRetrieval` for its
non-TLS disposable connection, so production TLS is not claimed. The Oracle
fixture used a dedicated user with explicit grants and a disposable SYSTEM
quota; this is positive integration evidence, not a least-privilege or managed
provider qualification. The approved execution-site hashes and governance
controls were not changed.

## Release readiness

The bounded technical qualification is complete for the authorized profiles,
but release promotion is not authorized. Core, package, integration, provider,
artifact, interoperability and security-vector gates are green within their
recorded environments. C# compatibility, managed providers, production TLS and
least-privilege provider profiles, HSM/certified signing custody, successful
network confinement and general hostile-code isolation remain explicitly
unclaimed. No external security certification or independent external reviewer
was available; local adversarial qualification must not be represented as such.
The normal Oracle package install executed the upstream `oracledb@26.1.0`
install hook successfully on Node 24.18.1/Linux x64. It reports that Thin mode
needs no additional client; optional Thick mode remains host-owned. npm emitted
an `allowScripts` review warning, but installation succeeded and no repository
script approval was added. This is a local package-manager policy notice, not a
failed pre-merge qualification.

No package version, merge, publication, trust or release action was taken.
