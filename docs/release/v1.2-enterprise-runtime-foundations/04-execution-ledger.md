# Enterprise Runtime Foundations v1.2 — persistent execution ledger

This is the persistent initiative ledger. It records authorization, dependencies, decisions, work-package state and next actions. It is not an approval manifest and cannot advance a trusted baseline.

## Immutable context

| Field | Value |
| --- | --- |
| Initiative | Enterprise Runtime Foundations |
| Target | Veil v1.2 |
| Scope authorization | Full implementation authorized by maintainer on 2026-12-21; release, publication, merge and version changes remain unauthorized |
| Proposed scope | All WP-01 through WP-11, including conditional WP-05 PostgreSQL and WP-08 process isolation |
| Architecture lock | `v0.1.0-arch-lock` |
| Ecosystem checkpoint | `4618b3a` |
| Ecosystem governance proposal | `25ed412` |
| Fixed comparison base | `0546abf8e5d6e54154dfc9dec796032f52e5ca1c` |
| Current worktree | `feature/ecosystem-governance-adoption-proposal` after trusted ecosystem transition `ca254bd`; planning baseline `c7eb1f36710e9fa9148c3824a706968a7e0ae855` |
| Qualification implementation candidate | `3659a9cbeee0ec1d45257a195d23d16b4ad170cb` — ownership convergence, durable PostgreSQL approval integration, opt-in TLS transport, independent qualification evidence and release classification |
| Existing ecosystem gate | ECO-1 through ECO-4 approved for exact hashes and memberships; ECO-3 remains test-only and does not prove disposability; trusted transition `ca254bd` adopted |
| Adopted v1.2 implementation baseline | `c7eb1f36710e9fa9148c3824a706968a7e0ae855` — reconciled planning package; follow-up ledger commit `32a38179abe3b69cc639f1daf273213949fa87b8` preserves the baseline scope |
| Merge/publication/version authorization | None |

## Work-package state

| WP | State | Entry condition | Exit evidence | Owner/next action |
| --- | --- | --- | --- | --- |
| WP-01 | Implemented | Authorized baseline; public Core contracts preserved | `21e911f`: narrow adapter, forged-authority and caller propagation tests; no Core contract/root export changes | Independent package/artifact qualification remains in WP-11 |
| WP-02 | Implemented | WP-01 adapter | `f120b19` plus current HTTP/HTTPS adapter: bounded service operations, authenticated Python client and evidence retrieval | C# unavailable; certificate/trust/deployment ownership remains host responsibility |
| WP-03 | Implemented | Identity inputs and policy model | `f120b19` plus 200-case independent differential corpus: deterministic ordering, deny-overrides and fail-closed unavailable/invalid policies | Qualified for the recorded policy profile |
| WP-04 | Implemented | WP-02/WP-03 identity seam | `f120b19`: authenticated caller propagation, instance-local ownership and cross-caller denial tests | Shared multi-tenant isolation is outside scope; external service review remains |
| WP-05 | Implemented / conditional | Persistence SPI and authorization | `d0b8e3d` plus current approval-store adapter: PostgreSQL 18 passed 32-way approval race, 100 concurrent transitions, duplicate rejection, crash/reopen and two-manager approval replay resistance | Managed-provider/version matrix, TLS and least-privilege review remain |
| WP-06 | Implemented | Event/evidence semantics | `4594407` plus iterator fix: Python/OpenSSL verification and all 24 RFC 8785 Appendix B number vectors plus section sample | Broader non-JavaScript canonicalizer corpus remains an opportunity |
| WP-07 | Implemented / conditional feature | WP-06 bytes and trust model | `93dc204`: host-owned Ed25519 signer/verifier, key lifecycle time/revocation and tamper tests | Independent key-custody and algorithm qualification remains |
| WP-08 | Implemented / conditional | Approved isolation threat model | `aea5807`: real Linux credential, output-exhaustion and timeout vectors; network-none failed closed without namespace permission | cwd-only filesystem profile and adversarial escape review remain |
| WP-09 | Implemented / conditional | Identity, policy and evidence binding | `f0fccb4` plus PostgreSQL approval-store adapter: two managers atomically consumed one approval; persisted consumed state and reopen replay rejection passed | Managed-provider and deployment limitations remain |
| WP-10 | Implemented / qualification open | Service and package threat model | `9372f62`: safe error projection, per-caller rate/capacity limits and no-dispatch exhaustion tests; `aea5807` isolation boundary tests | External security, load and deployment-profile review |
| WP-11 | Blocked release gate | All selected work-package evidence | Package/integration suite passed 17/17; Core `npm run check` passed 586/586 with packed verification; Python/OpenSSL/HTTPS/PostgreSQL/isolation qualification passed; C# and adopted live ecosystem services unavailable | Obtain final external profiles and maintainer release decision; no release claim |

## Decision and authorization log

| Date | Record | Decision/state | Consequence |
| --- | --- | --- | --- |
| 2026-12-21 | Fresh-session inspection | Repository clean at `25ed412`; `4618b3a`, `25ed412` and fixed base located. | Existing ecosystem files are preserved; new records are additive. |
| 2026-12-21 | Existing ecosystem adoption review | Three execution-site decisions remain deferred and unapproved. | No candidate approval, baseline advance or v1.2 implementation baseline may rely on them. |
| 2026-12-21 | Fresh local qualification rerun | `npm run check` passed; the package/workflow sweep passed 104 tests with 7 unavailable live-database cases skipped; `node tools/qualify-capabilities.mjs` passed 20/20 packed consumers. `npm run test:quality` remains 244/245 because of the same three-site inventory assertion. | Local compatibility and packed-artifact evidence is current; unavailable live services and governance trust remain explicit limits. |
| 2026-12-21 | Governance candidate preparation | Added the review-only [ecosystem governance-control candidate](../ecosystem-governance-control-candidate.md) with exact scope membership, hashes and proposed inventory delta. | No scanner, approval manifest, baseline, inventory test, package source, merge, publication or baseline advance changed. |
| 2026-12-21 | Maintainer ecosystem decisions | ECO-1 through ECO-4 approved for their exact reviewed sites, hashes and memberships. ECO-3 remains strictly test-only; its loopback and marker safeguards do not independently prove database disposability. | ECO-5 implementation was authorized and committed as `ca254bd`; trusted adoption is now recorded, while merge and publication remain separate decisions. |
| 2026-12-21 | Enterprise architecture direction | Single-tenant deployments with authenticated caller identity, instance-owned state and explicit job ownership are in scope. Shared multi-tenant runtime support, mandatory tenant identifiers, tenant-aware persistence/provisioning and shared multi-tenant Core infrastructure are outside v1.2. RFC 8785 constrained canonical JSON, SHA-256 chains, optional Ed25519 checkpoints, host-owned trust, durable atomic approvals and Linux-first fail-closed isolation are approved in principle, subject to qualification. | Planning decisions are recorded in the exact v1.2 baseline; implementation authorization remains outstanding. |
| 2026-12-21 | ECO-3 safeguard candidate | Added the fail-closed test-only guard requiring a valid configured forwarded port and `VEIL_ORACLE_DISPOSABLE=1`; invalid or unmarked configured targets are rejected. New fixture hash: `edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317`; new site anchor: `beb04788a6c97b467c31fdb9e743ab6026dbc6ca956ee4d64685727e0ae0c6b0`. | Focused no-service and adversarial guard checks passed. Full unchanged qualification is intentionally not rerun; ECO-3 final approval remains requested. |
| 2026-12-21 | ECO-5 trusted adoption | Applied and explicitly adopted the exact three scopes, three hash-bound contexts, three site approvals and corresponding inventory assertions, together with the approved ECO-3 guard, in commit `ca254bd`. | Post-transition quality with `ca254bd` as trust context passed with no unapproved execution references; fixed-base history remains unchanged. |
| 2026-12-21 | v1.2 planning baseline | Reconciled and committed all eleven Enterprise Runtime Foundations work packages and their architecture, dependency, qualification, design and test records in `c7eb1f36710e9fa9148c3824a706968a7e0ae855`. | Exact implementation baseline is recorded; no implementation, package version, merge or publication authorization follows from the planning commit. |
| 2026-12-21 | v1.2 mandate | Scope approved in principle for refinement, discovery and planning; all eleven WPs retained. | WP-05/WP-08 remain conditional qualification items, not premature deferrals. |
| 2026-12-21 | Authorization boundary | No locked-contract, implementation, version, merge, publication or release change authorized. | Planning baseline is established; implementation remains blocked pending separate authorization. |
| 2026-12-21 | Full implementation authorization | Maintainer authorized all eleven work packages against `c7eb1f36710e9fa9148c3824a706968a7e0ae855`, preserving `32a38179abe3b69cc639f1daf273213949fa87b8`, `ca254bd` and the fixed comparison base. | Implementation may proceed autonomously in the exact sequence; no locked-contract change, merge, publication, promotion or version change is authorized. |
| 2026-12-21 | WP-01 through WP-09 implementation | Focused commits `21e911f`, `f120b19`, `d0b8e3d`, `4594407`, `f0fccb4`, `93dc204`, `aea5807` implement the approved passive boundaries and lifecycle primitives. | Existing Core contracts, planner/intelligence qualification boundaries and single-tenant scope are preserved; WP-05/WP-07/WP-08 remain conditional pending independent qualification. |
| 2026-12-21 | Planner/intelligence reconciliation | Existing `test/local-planner.test.ts`, planner routing tests, external model harness and `packages/capabilities-intelligence` qualification remain unchanged and in the v1.2 regression scope. | No planner/model output gains authority; intelligence providers remain host-injected capabilities behind Core authorization; no capability was silently omitted. |
| 2026-12-21 | WP-10/WP-11 qualification result | `npm run check` passed 600/600 with build and packed Core verification. `npm run test:quality` failed only because the current governance inventory expected set lacks the new `packages/runtime-evidence/index.js` dynamic canonical traversal; fixed comparison reports that site plus the three historical ecosystem sites. | Scanner, approval manifest, trusted contexts, fixed base and historical results were not changed. WP-11 remains blocked from release qualification pending independent governance review. |
| 2026-12-21 | WP-05 disposable local provider qualification | Named local PostgreSQL 18 profile passed migration, job round-trip, transition append, atomic approval consume/replay rejection, evidence append/read and recovery-record vectors using `@veil-runtime/runtime-postgres`. | Local compatibility is positive evidence only; managed-provider compatibility, crash/restart, concurrency stress, least-privilege and independent review remain open. |
| 2026-12-21 | Final independent qualification pass | Python HTTP client passed Core-backed submit/status/authentication; Python/OpenSSL passed evidence and Ed25519 verification; PostgreSQL 18 passed concurrency/crash vectors; Linux isolation passed credential/output/termination vectors; planner/intelligence gates passed 11/11, 28/28 and 4/4. | C# runtime unavailable; MySQL/Oracle disposable services unavailable; conditional security/provider limitations remain. |
| 2026-12-21 | Evidence governance-site remediation | Replaced computed `records[index]` with direct iteration. Original file hash `f94389...`, scanner anchor `b61a4338...`; current file hash `42f60d...`; no current scanner finding. | Retire the old finding without approval; review only the separate changed root-test membership in `core-v1-hardening`. |
| 2026-12-21 | Qualification ownership convergence | Moved the eight new package/integration qualification files out of Core's fixed `test/` context into package `test/` directories and `integration/`; retained the pre-existing Core state-ownership tests. | No context membership, approval manifest, scanner or fixed-base change was required; package/integration suite passed 17/17. |
| 2026-12-21 | Durable approval integration | Added `createPostgresApprovalStore`, persisted consumed state and provider-atomic consumption; two independent managers against real PostgreSQL 18 produced one success, persisted consumption and rejected replay after reopen. | WP-09 is qualified for PostgreSQL 18; managed-provider, TLS and least-privilege profiles remain unclaimed. |
| 2026-12-21 | Final convergence qualification | HTTPS listener passed a real TLS handshake and authenticated request; RFC 8785 Appendix B and section vectors passed; independent policy differential passed 200 generated cases; Core check passed 586/586 and package/integration suite 17/17. | C#, live MySQL/Oracle services and conditional deployment/security profiles remain release blockers or limitations. |

## Verification record for this planning change

| Command | Result | Interpretation |
| --- | --- | --- |
| `git diff --check` | Passed | New documentation has no whitespace errors. |
| `npm run check` | Passed: typecheck, 602/602 tests, build, packed consumer verification, repeat-pack integrity and production audit | Authoritative Core/package gate is green. |
| `node --import tsx --test packages/runtime-*/test/*.test.ts integration/*.test.ts` | Passed: 17/17 | Package-owned and cross-package qualification is independently runnable outside the fixed Core context. |
| `npm run check` | Passed: typecheck, 586/586 Core tests, build, packed consumer verification, repeat-pack integrity and production audit | Core/package gate remains green after ownership convergence. |
| `npm run test:quality` | 244/245 before staged rename; failure was an unreadable old path in the unstaged index | The fixed context itself was not changed; the rename must be committed before the regression harness can read the candidate tree. |
| `npm run test:quality` | Passed: 245/245 after the ownership convergence commit | Fixed `core-v1-hardening` membership, scanner strictness and adopted approvals remain unchanged. |
| `npm run quality -- --base c7eb1f36710e9fa9148c3824a706968a7e0ae855` | Passed; source/test/harness deltas `0/0/0`, no unresolved current findings | Approved planning comparison remains unchanged by test ownership convergence. |
| `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` | Historical fixed-base comparison reports only the three approved ecosystem-site identities as unresolved | Fixed comparison base and historical evidence remain preserved; no approval or scanner weakening occurred. |
| `postgres-approval-cross-instance` | Passed real PostgreSQL 18 two-manager atomic consume, persisted state and reopen replay rejection | Durable approval integration is qualified for the PostgreSQL 18 profile. |
| `postgres-approval-revocation-policy` | Passed real PostgreSQL 18 revocation rejection and stale-policy denial | Revocation and current-policy reauthorization are qualified for the PostgreSQL 18 profile. |
| `rfc8785-appendix-b` | Passed 24 number vectors, non-finite rejection and RFC section sample | Constrained ECMAScript/JCS profile is qualified; broader corpus remains an opportunity. |
| `policy-differential` | Passed 200 generated ordering/deny-overrides cases plus unavailable/invalid fail-closed cases | Independent policy profile evidence is positive. |
| `https-service` | Passed real TLS handshake, authenticated request and bounded response | TLS listener is qualified; certificate issuance, trust anchors, rotation and network deployment remain host responsibilities. |
| `npm run test:quality` | 244/245 passed; one failure: `base: context file membership changed` | New root qualification tests require explicit context review; scanner controls were not weakened. |
| `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` | Exit 1; exactly three unresolved VEIL-GOV-001 references | Fixed base was preserved. Source/test/harness deltas are `0/0/0`; root lockfile and verification controls are unchanged. The findings are the deferred MySQL production, Oracle production and Oracle test-only sites. |
| `node --test $(find packages -path '*/node_modules' -prune -o -path '*/test/*.test.js' -print | sort) $(find examples/capability-ecosystem -maxdepth 1 -name '*.test.js' -print | sort)` | Passed: 104; skipped: 7 unavailable live-database cases | Current local package and workflow qualification passed. Skips are MySQL, Oracle and SQL Server disposable-service cases, not successful compatibility evidence. |
| `node tools/qualify-capabilities.mjs` | Passed: 20 packed consumers; production audit passed | Fresh repeat-pack and installed packed-consumer qualification passed. npm reported `oracledb` install-script approval pending; no install-script approval was granted by this run. |
| `node --test packages/capabilities-oracle/test/oracle.test.js` | Passed: 3; skipped: 2 live Oracle cases | Focused fixture regression after the guard; no disposable service was available. |
| `VEIL_ORACLE_PORT=not-a-port node --test packages/capabilities-oracle/test/oracle.test.js` | Failed closed as expected with `Invalid disposable Oracle port` | Adversarial safeguard evidence; no database connection was attempted. |
| `npm run quality -- --base ca254bd4262a6c6836bc85714bb0edffc2e9a512` | Passed; no unapproved execution references; source/test/harness deltas `0/0/0` | Post-transition verification using the explicitly adopted trust context. |
| `npm run check` | Passed: typecheck, 600/600 tests, build, packed Core verification, repeat-pack integrity and production audit | Authoritative Core/package gate is green; optional package qualification limitations remain separate. |
| `npm run test:quality` | Failed: governance regression expected-set mismatch for one new `packages/runtime-evidence/index.js` dynamic site | New evidence canonicalization requires independent governance review; controls were not relaxed. |
| `npm run quality -- --base c7eb1f36710e9fa9148c3824a706968a7e0ae855` | Exit 2; source delta `0`, test delta `+300`, one unresolved new runtime-evidence site | Approved implementation comparison preserves baseline and exposes the exact new governance limitation. |
| `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` | Exit 2; source delta `0`, test delta `+300`, one new runtime-evidence site plus the exact three historical ecosystem findings | Fixed comparison base and historical verification evidence remain unchanged; no control weakening was attempted. |
| Python HTTP client | Passed real Core-backed submit/status/authentication and cross-caller rejection | Independent non-JavaScript client evidence; C# unavailable because `dotnet` is not installed. |
| Python/OpenSSL evidence verifier | Passed canonical payload/record hash, terminal, tamper and Ed25519 signature vectors | Independent verifier evidence; full RFC 8785 conformance remains open. |
| PostgreSQL 18 stress/crash script | Passed 32-way approval race, 100 concurrent transitions, duplicate rejection and crash/reopen | Local PostgreSQL evidence; managed-provider compatibility and least privilege remain open. |
| Linux isolation threat probes | Passed credential projection, output exhaustion and timeout termination; `network:none` failed closed | No network/filesystem escape or tenant-isolation claim. |

## Blocking conditions

- The exact ecosystem adoption is complete within the reviewed scope at `ca254bd`. The fixed-base comparison remains historical and unresolved by design; it is not replaced or weakened.
- Qualification must confirm the approved canonicalization/signing profile, human approval lifecycle, service identity/ownership model and Linux-first isolation threat model.
- Shared multi-tenant runtime support is explicitly outside v1.2; future extensibility must not introduce mandatory tenant infrastructure into Core.
- New package versions remain local `0.1.0` implementation metadata; no release package version change is authorized.
- WP-05, WP-07 and WP-08 are implemented but cannot enter a release claim until their independent qualification gates pass.

## Next authorized actions

1. Complete WP-10 cross-cutting adversarial security and exhaustion review.
2. Complete WP-11 integration, package/artifact, governance and release qualification.
3. Preserve all conditional limitations and request a separate maintainer release decision; do not merge, publish, promote or change versions.

This ledger records implementation authorization only; it does not authorize merge, publication, release promotion or package-version changes. The ecosystem trusted transition is the separately authorized `ca254bd`.
