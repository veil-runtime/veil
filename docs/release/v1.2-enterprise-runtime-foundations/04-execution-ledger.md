# Enterprise Runtime Foundations v1.2 — persistent execution ledger

This is the persistent initiative ledger. It records authorization, dependencies, decisions, work-package state and next actions. It is not an approval manifest and cannot advance a trusted baseline.

## Immutable context

| Field | Value |
| --- | --- |
| Initiative | Enterprise Runtime Foundations |
| Target | Veil v1.2 |
| Scope authorization | Architectural refinement, discovery and planning only |
| Proposed scope | All WP-01 through WP-11, including conditional WP-05 PostgreSQL and WP-08 process isolation |
| Architecture lock | `v0.1.0-arch-lock` |
| Ecosystem checkpoint | `4618b3a` |
| Ecosystem governance proposal | `25ed412` |
| Fixed comparison base | `0546abf8e5d6e54154dfc9dec796032f52e5ca1c` |
| Current worktree | `feature/ecosystem-governance-adoption-proposal` after trusted ecosystem transition `ca254bd`; planning baseline `c7eb1f36710e9fa9148c3824a706968a7e0ae855` |
| Existing ecosystem gate | ECO-1 through ECO-4 approved for exact hashes and memberships; ECO-3 remains test-only and does not prove disposability; trusted transition `ca254bd` adopted |
| Adopted v1.2 implementation baseline | `c7eb1f36710e9fa9148c3824a706968a7e0ae855` — reconciled planning package; implementation not authorized |
| Merge/publication/version authorization | None |

## Work-package state

| WP | State | Entry condition | Exit evidence | Owner/next action |
| --- | --- | --- | --- | --- |
| WP-01 | Planned | Adopted baseline and implementation authorization | Core seam review and no-contract-change proof | Maintainer: approve adapter boundary |
| WP-02 | Planned | WP-01 boundary | Interoperable service profile and security qualification | Runtime-service owner: prepare protocol vectors |
| WP-03 | Planned | Identity inputs and policy model | Deterministic composition corpus | Policy owner: resolve precedence/version rules |
| WP-04 | Planned | WP-02/WP-03 identity seam | Ownership and authority negative matrix | Security owner: define caller and optional host-boundary profile |
| WP-05 | Planned / conditional | Persistence SPI and authorization | Independent PostgreSQL qualification | Persistence owner: prepare version/driver test profile |
| WP-06 | Planned | Event/evidence semantics | Independent canonical/hash verifier vectors | Evidence owner: freeze canonical profile proposal |
| WP-07 | Planned / conditional feature | WP-06 bytes and trust model | Independent signing/key lifecycle qualification | Security owner: prepare key custody decision |
| WP-08 | Planned / conditional | Approved isolation threat model | Independent adversarial isolation report | Isolation owner: define supported process profile |
| WP-09 | Planned | Identity, policy and evidence binding | Approval lifecycle/replay/stale-policy corpus | Maintainer: decide prepared ADR-V12-09 |
| WP-10 | Planned | Service and package threat model | External security and exhaustion evidence | Security owner: draft attack matrix |
| WP-11 | Planned | All selected work-package evidence | Full functional, governance, artifact and release review | Release steward: define final evidence bundle |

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

## Verification record for this planning change

| Command | Result | Interpretation |
| --- | --- | --- |
| `git diff --check` | Passed | New documentation has no whitespace errors. |
| `npm run check` | Passed: typecheck, 586/586 Core tests, build, packed consumer verification, repeat-pack integrity and production audit | Functional/package gate remains green; no source or package behavior changed here. |
| `npm run test:quality` | 245/245 passed | Post-transition governance and adversarial regression passed under the adopted candidate. |
| `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` | Exit 1; exactly three unresolved VEIL-GOV-001 references | Fixed base was preserved. Source/test/harness deltas are `0/0/0`; root lockfile and verification controls are unchanged. The findings are the deferred MySQL production, Oracle production and Oracle test-only sites. |
| `node --test $(find packages -path '*/node_modules' -prune -o -path '*/test/*.test.js' -print | sort) $(find examples/capability-ecosystem -maxdepth 1 -name '*.test.js' -print | sort)` | Passed: 104; skipped: 7 unavailable live-database cases | Current local package and workflow qualification passed. Skips are MySQL, Oracle and SQL Server disposable-service cases, not successful compatibility evidence. |
| `node tools/qualify-capabilities.mjs` | Passed: 20 packed consumers; production audit passed | Fresh repeat-pack and installed packed-consumer qualification passed. npm reported `oracledb` install-script approval pending; no install-script approval was granted by this run. |
| `node --test packages/capabilities-oracle/test/oracle.test.js` | Passed: 3; skipped: 2 live Oracle cases | Focused fixture regression after the guard; no disposable service was available. |
| `VEIL_ORACLE_PORT=not-a-port node --test packages/capabilities-oracle/test/oracle.test.js` | Failed closed as expected with `Invalid disposable Oracle port` | Adversarial safeguard evidence; no database connection was attempted. |
| `npm run quality -- --base ca254bd4262a6c6836bc85714bb0edffc2e9a512` | Passed; no unapproved execution references; source/test/harness deltas `0/0/0` | Post-transition verification using the explicitly adopted trust context. |

## Blocking conditions

- The exact ecosystem adoption is complete within the reviewed scope at `ca254bd`. The fixed-base comparison remains historical and unresolved by design; it is not replaced or weakened.
- Qualification must confirm the approved canonicalization/signing profile, human approval lifecycle, service identity/ownership model and Linux-first isolation threat model.
- Shared multi-tenant runtime support is explicitly outside v1.2; future extensibility must not introduce mandatory tenant infrastructure into Core.
- No package version or dependency set is selected or approved.
- A future implementation request must name the exact baseline, work-package sequence, package boundaries, contract decisions and qualification environments.

## Next authorized actions

1. Review this proposal, decision register, dependency graph and qualification matrix with the maintainer.
2. Refine the non-invasive design and test specifications in this directory.
3. Use baseline `c7eb1f36710e9fa9148c3824a706968a7e0ae855` for the implementation authorization review.
4. Present the final eleven-work-package execution sequence and request separate implementation authorization; do not begin implementation before that authorization.

No action in this ledger authorizes Enterprise Runtime Foundations implementation, package changes, merge, publication or release promotion. The ecosystem trusted transition is the separately authorized `ca254bd`.
