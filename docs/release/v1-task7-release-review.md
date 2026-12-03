# Core v1 Task 7: adoption proposal and candidate qualification

2026-12-02. Recommendation: **hold tagging pending maintainer adoption and support
decisions**. This report and the [unsigned proposal](v1-task7-adoption-proposal.json)
grant no approval. Package version remains 0.6.0. No baseline, approval record,
checker control, workflow, runtime implementation or public contract was changed
by Task 7. All incoming Tasks 1–6 changes are preserved.

## Exact governance proposal

Authority: the hash-bound approval and trusted-base procedures in
[quality harness](../contributing/quality-harness.html), the historical
[release procedure](../contributing/releases.html), and
[Task 6](v1-hardening-task6-review.html). The historical v0.6.0 adoption did not
authorize these replacement identities. Passing tests cannot supply approval.

Fixed comparison base and current HEAD: `be9d158643209324137ec3ca8474edeb6af4db61`.
Independent unchanged-scanner inspection of `git show` base bytes and candidate
bytes confirms all seven pairs below. The JSON proposal records their **full
original/candidate anchors, kinds, raw file hashes and locations**. All eleven
control hashes also match Task 6 exactly. No production identity-only edit can
recover the old identities without undoing or restructuring the hardening.

| ID | Candidate location / kind | Individual rationale proposed for maintainer review |
| --- | --- | --- |
| G1 | src/runtime/execution/governed-value.ts:84:30 / dynamic | Own array length-descriptor inspection remains after brand/prototype rejection. Rejects excessive edges before key enumeration; no accessor invocation or capability dispatch. Exact operation-count regressions cover early rejection. |
| G2 | src/runtime/execution/governed-value.ts:103:24 / dynamic | Own data-descriptor validation retains the strict passive domain. Key bounds and canonical-index cardinality avoid quadratic density scans; string leaves are charged once. Boundary and passive-capture regressions cover the change. |
| G3 | src/runtime/jobs/job-manager.ts:142:12 / job-manager | Existing governed delegation now follows structural rejection of malformed fields and holes before Job creation. Version, caller, authorization, supervision and tracking remain forwarded. Structural tests prove no side effects on rejection. |
| G4 | src/runtime/jobs/job-manager.ts:240:9 / dynamic | Fixed Symbol.dispose still owns only the invocation logger, with contained cleanup and delayed disposal until actual settlement. Outer finally now includes terminal persistence. No shared-service disposal or new execution authority. |
| G5 | src/runtime/jobs/job-manager.ts:370:44 / execute | Capability invocation retains resolution, receiving validation, explicit allow, V2 copying and checkpoint. Outcome is selected once and persisted before publication; failed writes cannot retry effects or manufacture another outcome. V1/V2 persistence and late-abort regressions cover this. |
| G6 | src/runtime/operator-runtime.ts:187:20 / job-manager | Public-to-JobManager boundary retains host policy, immutable caller, reservation, supervision and work tracking. Registration now validates the complete batch and rechecks global collisions before commit. Atomic and reentrant tests retain global visibility. |
| G7 | src/runtime/operator-runtime.ts:240:13 / execute | Router-selected strategy still reasons before public executePlan. Registration hardening changes this enclosing class's identity, without giving reasoning provider or capability authority. Planning and route tests pass. |

Each requires a **fresh individual hash-bound approval as GOVERNED_MACHINERY**,
not insertion into the frozen legacy identity set. A real maintainer must record
their name, stable identity, actual approval date, decision and site-specific
rationale. The proposed rationales above are review material, not signed decisions.
Explicitly accept or reject the Task 1/2/3/5 compatibility deltas documented in the
[freeze candidate](../reference/core-v1-contract.html). A locked-contract change,
if requested, needs a separate maintainer architecture decision.

The eleven findings are **eleven distinct files**, not eleven execution sites:

| Control | Relationship and proposed action |
| --- | --- |
| test/atomic-registration.test.ts | Original six, new file; six atomic/global/reentrant registration cases. Review and accept exact added acceptance coverage. |
| test/governed-value-limits.test.ts | Original six, new file; five budget/domain/linear-work cases, with built-in probes restored. Review and accept exact added acceptance coverage. |
| test/mcp-stdio.test.ts | Original six, new file; actual compiled source host, JSON-RPC stdout, stderr diagnostics and SQLite logging. Review and accept exact added coverage. |
| test/plan-structure.test.ts | Original six, new file; sixteen V1/V2 bounded/default admission cases with side-effect assertions. Review and accept exact added coverage. |
| test/sqlite-job-store.test.ts | Original six, new file; nine path, restart, schema, corruption and failure-containment cases. Review and accept exact added coverage. |
| test/terminal-persistence.test.ts | Original six, new file; fifteen selected-outcome, write-failure, cancellation and capacity cases. Review the Task 5 semantics and accept the matching tests. |
| tools/verify-package.mjs | Task 6 addition to the control delta; retains prior assertions and fresh install, adds identical repeat pack, installed production audit, both stores and CJS process. Review and accept additive verification. |
| test/fixtures/package-consumer/verify.mjs | Task 6; prior assertions and dynamic negative-import identity retained; adds public get/list and completed-job restart fixture. Review and accept additions. |
| test/fixtures/package-consumer/tsconfig.json | Task 6; adds index.cts to strict NodeNext compilation; no compiler option relaxation. Review and accept addition. |
| test/fixtures/package-consumer/index.cts | Task 6, new file; CJS declaration consumer. Review and accept addition. |
| test/fixtures/package-consumer/verify.cjs | Task 6, new file; exact seven runtime exports, private-path rejection, public execution and cross-process storage checks. Review and accept addition. |

All six original test files are absent at the fixed base; no approved-base test
was removed. Task 5 replaced four earlier uncommitted defect characterizations;
that history is documented in Task 5, not treated as approved-base coverage.
All eleven controls need human review. They are not approval-manifest entries
and must not be made invisible by a baseline refresh.

### Smallest authorized adoption change, proposed only

1. Maintainer reviews the seven sites and eleven controls, accepts the freeze and
   compatibility deltas, and explicitly authorizes a separate Core governance
   adoption change. Record actual decisions; do not copy a historical reviewer
   identity into a new signature.
2. Add one scanner-owned `core-v1` scope: recursively all filesystem files under
   `src/` and `test/`, plus package.json, package-lock.json, tsconfig.json,
   tsconfig.build.json, tsconfig.test.json, tools/verify-package.mjs, README.md,
   LICENSE and NOTICE. The unsigned proposal enumerates **139 exact members and
   hashes**, including ignored/untracked members. The three shipped prose/legal
   files complete Task 6's proposed scope so the reviewed context binds the whole
   shipped payload. No approval manifest is hashed into itself. No route rule,
   dynamic-use rule, legacy freeze, fail-closed behavior or UI scope changes.
3. Add a single `core-v1-hardening` context and seven reviewed hash-bound records
   using the existing approval schema and real reviewer fields. Retire exactly
   the seven original legacy tuples; retain the other **24 legacy records** and
   all **12 UI approvals and their context** byte-for-byte in meaning and bytes
   where preserved. Do not replace the frozen historical identity whitelist.
4. Regenerate the **derived inventory assertions** from the resulting scanner
   output: exact **43 tuples = 24 legacy + 7 Core + 12 UI**. The existing test
   currently assumes 31 matching legacy tuples and only 12 additional UI tuples;
   its dynamic legacy list also loses G1/G2/G4 (19 to 16). Preserve exact-set
   assertions and classification/route/bypass checks; do not merely permit any
   extra finding or increase a count. This mechanical inventory regeneration
   does not approve a site. Editing that protected test still requires the
   authorization in step 1. Add scope-specific membership/hash, ignored-file,
   symlink, stale/malformed, metadata-invalidation and no-self-approval tests,
   preserving existing negative and forbidden-route coverage.
5. Run check, test:quality and the original fixed-base quality comparison. Review
   the governance patch itself as additional protected-control changes. Adopt
   through the normal maintainer-controlled trusted branch process. Only then
   may a subsequent legitimate comparison use that adopted commit as its base.
   Preserve the original exit-2 report; never change this task's comparison base.

**Expected results, not results obtained here:** inventory repair plus the new
regressions should make test:quality pass all tests (233 existing plus new tests;
do not promise a fixed new count). check must still pass. The original-base
comparison remains exit 2 because candidate approvals cannot authorize themselves;
it also reports the reviewed adoption-control changes. A later legitimate
post-adoption comparison with unchanged approved context and no new control
changes should exit 0, retain the 12 UI approvals, recognize seven Core approvals,
and report zero unresolved/invalidated/stale sites. Subsequent context changes
must invalidate the Core approvals and require renewed review.

**Stopped actions:** no Core scope implementation, legacy retirement, inventory
test regeneration, approval-manifest write or trusted-branch adoption was performed.
These are protected maintainer actions under the procedure above.

## Qualification and reproducibility

Actual environment: Node **24.18.1**, npm **11.16.0**, Linux **x64**, Ubuntu 26.04
userspace on a WSL2 Linux kernel. This is not a Windows-native qualification.

| Command / evidence | Exact result |
| --- | --- |
| npm run check | Exit 0: typecheck; 507/507 tests, zero skipped; clean build; 112-file package; fresh install/audit and declaration/runtime consumers. |
| npm test, independent second full run | Exit 0: 507/507, zero skipped. |
| npm run test:quality | Exit 1: 232/233. Sole failure is `complete relevant repository parses and current individual sites classify correctly`, tools/quality-governance.test.mjs:565:10. Expected 12 extra UI tuples; actual includes the seven changed Core tuples too. |
| npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61 | Exit 2: 200 candidate code files parsed; seven unresolved/seven retired identities, eleven controls, twelve UI approvals retained. |
| npm audit --omit=dev --json | Exit 0: zero vulnerabilities at every severity. Separate archived installed-consumer audit also zero. |
| node --test .tmp/test-build/test/sqlite-job-store.test.js .tmp/test-build/test/terminal-persistence.test.js .tmp/test-build/test/mcp-stdio.test.js | Exit 0: 25/25 on repeat. |
| node /tmp/veil-task7-candidate/archive.mjs | Exit 0: retained two identical tarballs, exact member allowlist, per-member byte comparison, fresh install/lock/audit/tree, ESM/CJS compilation and execution in memory/SQLite including process restart. |
| node /tmp/veil-task7-candidate/inspect.mjs | Exit 0: independently confirms all seven original/candidate identities, eleven hashes, 139 context members and matching 41-name source/emitted declaration barrel inventories. |
| python3 tools/verify-documentation.py; git diff --check | Exit 0; 335 source links/routes/fragments across 78 changed Markdown documents checked. Rendered Jekyll output is not qualified. |
| python3 tools/verify-documentation.test.py | Exit 0: 6/6 verifier regression tests. |

Root and SDK barrels and public plan/capability/job/event contract files are
unchanged against the fixed base. Source and emitted barrels expose seven values
and 34 type-only names, matching the freeze/public inventory; generated declaration
files are hashed in public-exports.json. Clean declaration emission and strict
NodeNext ESM/CJS consumers pass. This is not an exhaustive automated semantic API
compatibility proof. Internal declaration dependencies remain package-internal;
private subpath imports are blocked. Source MCP stdio tests initialize, list, read,
reject an invalid call and ping while requiring every stdout line to be JSON-RPC;
diagnostics remain on stderr. There is no packaged stdio CLI claim.

The tarball member set equals all clean-built dist files plus package.json,
README.md, LICENSE and NOTICE, with byte comparison to those inputs. No source,
tests, tools, examples, docs, workflow, dependency directory, database, dotenv,
private-key file, source map or build cache is shipped. Internal runtime/storage
JS/declarations are expected dependencies of the root build. Content scan found
zero private-key/AWS-access-key/GitHub-token/npm-token pattern matches; this is a
bounded credential scan, not proof that arbitrary encoded secrets cannot exist.

Repeat packs and this clean build match Task 6's independent clean-build
integrity. Full test results reproduce twice; the targeted 25 reproduce again.
This establishes local toolchain repeatability, not independent-host reproducibility
or deterministic external/native dependency resolution. Fresh dependencies use
ranges; the archived consumer lock and audit bind the actually tested resolution.

### Exact artifact and source provenance

Archive directory: `/tmp/veil-task7-candidate/`. It retains the tarballs, pack JSON,
112 member hashes, extracted bytes, consumer lock/audit/tree, source snapshot,
source manifest, source patch, public export/declaration inventory and environment.
Temporary local evidence must be copied into durable maintainer-controlled release
storage before tagging; `/tmp` is not a permanent release archive.

- Candidate: `pack-a/veil-runtime-core-0.6.0.tgz`, 112 files.
- SHA-256: `9d79306474da32ca4cf27f3beee72ea5777ebb8b9f7be3336f362025bfa1ac76`.
- SHA-512: `c85fa29969bad6ede3c2afc3f6d0658bf423696e6a23e6b2f8f524e3329b0e4cb3f3982f79113b2decb7799faa0bc9281b3087026f6330a4f63d6cceeb8b0198`.
- npm integrity: `sha512-yF+imWm61u3jwq/D9tBli/QjaW5qI+ay+PUk4zKbDkyz85gveRE7Ley3eZ+qC8koGzCHAm9jMKT2PWzO64sBmA==`.
- HEAD: `be9d158643209324137ec3ca8474edeb6af4db61`; committed tree:
  `bea214df0ef940bd16ec1b2e1a015a12777b6fb9`. **The candidate contains uncommitted
  Tasks 1–6 bytes; it was not built solely from this commit.**
- Captured working-tree Git-format tree ID:
  `ca229123f5edd4f14010aa9848ed922433ea9b9b`. Computed without writing Git objects
  or index; it is not an existing commit. Snapshot captures 421 Git-discovered
  tracked/nonignored-untracked files, including the unsigned proposal, before
  this prose report; ignored dependencies/build output are recorded separately.
- source-snapshot.tar.gz SHA-256:
  `cfc0640adffd02c4f9e9af35fa7f4a125866dc1c9a1a42224b81036b41024bc3`.
- source-files.json SHA-256:
  `bab16c7bb9f94cd6a0547bdabe9f6d1c95c84dfb1c8fdef707976ac4183db012`.
- Repository package-lock.json SHA-256:
  `9316e12d30a0cc842887418d35cabc97dc5b4afc60ab3bbcfe13ec5ac1116f95`.
- Installed consumer lock SHA-256:
  `e9fad92d01d33ffc199e8610a8120e64db1b92b376f610020dc4656372627ccc`.
- Installed audit JSON SHA-256:
  `206f7cd01bc4d703193ab300475d1c7845061ac45b3be5c8730297ba5efdcc32`.
- Unsigned proposal SHA-256:
  `bfd89d11205ec0a56ee611a902cb9880a17616f1f58f4da2010526cf99470363`.

The archive's evidence-sha256.json binds retained evidence files and report copies;
the source snapshot deliberately predates this report to avoid recursive hashing.

Original sandbox attempts are not acceptance evidence: check exited 1 with five
failed test workers (external-model-reasoner, external-reasoner,
filesystem-confinement, local-planner, mcp-stdio); test:quality exited 1 with both
workers failing; repeat regressions exited 1 on the MCP worker; audit exited 1
with EAI_AGAIN registry.npmjs.org. Archive orchestration initially failed on
spawnSync which EPERM. Required outside-sandbox reruns produced the results above.
An inspection helper initially assumed the old TypeScript compiler API path and
failed with ERR_MODULE_NOT_FOUND; corrected to the existing pinned Babel parser.
Snapshot helper initially failed on os.uname()._asdict and was corrected; final
snapshot completed. No repository control was altered to avoid any failure.

Logs: `/tmp/veil-task7-{check-final,tests-repeat-final,test-quality-final,quality-final,repeat-final,archive-final,inspect-final,documentation}.log`,
`/tmp/veil-task7-audit-final.json`, `/tmp/veil-task7-snapshot.log`.
Quality deltas against the fixed base: source **+56 LOC (+281/-225)**, tests
**+732 (+732/-0)**, harness **0**; no direct dependency delta. Existing lockfile
remediation remains. Task 7 adds no source/test/control delta.

## Platform decision and smallest CI proposal

The repository does **not** establish that one exact Node patch is the intended
v1 support scope. README currently says Node 24+ and fully qualified Linux with
Node 24+; package engines is >=24. The freeze/readiness documents explicitly
leave precise release support to the maintainer. Existing CI runs the complete
gate only on Ubuntu Node 24.x; Windows/macOS run filesystem-security tests only.
These do not prove native package/SQLite qualification there, all Node >=24
versions, Linux arm64, musl, or every Linux distribution.

**Smallest proposed release scope:** claim full qualification only for Node
24.18.1, Linux x64 in the recorded environment. Maintainer must explicitly accept
that narrower v1 tested-support contract and replace README's broad qualification
sentence with that exact claim; engines >=24 describes installation eligibility,
not evidence that the whole range was tested. No metadata/support change is made
here. If >=24 is intended as a tested support promise, this narrow matrix is
insufficient and additional qualification is a release blocker.

Proposed complete-check matrix after that decision, not applied:

```yaml
strategy:
  matrix:
    include:
      - os: ubuntu-24.04
        node: '24.18.1'
runs-on: ${{ matrix.os }}
```

Use matrix.node with the existing setup-node action. On this x64 runner run npm ci,
npm run check and npm run test:quality; pin the real accepted comparison base for
the complementary quality run, preserving the historical fixed-base evidence.
Archive pack/environment/consumer-resolution evidence. Ubuntu CI itself is an
additional host check and must pass; it has not been run from this session.
Retain existing cross-platform filesystem jobs as limited security evidence.
The matrix has one full-qualification cell and makes no Windows/macOS native claim.

If broader Linux Node 24+ support is retained, add a production-artifact consumer
job on minimum Node 24.0.0, a full-check job on rolling 24.x, and a full-check job
for each additional Node major the maintainer explicitly supports. Enumerate those
majors and their minimum patches in the adopted support policy; an unbounded
>=24 expression cannot freeze future-version test evidence. Dev parser engines is
^22.18.0 || >=24.11.0, so minimum-24.0 runtime qualification must install only
production artifact dependencies and run JS consumers/storage, with declarations
compiled on the qualified development toolchain. Do not weaken engine checks to
force the full development suite onto 24.0.0. Any promised macOS/Windows or other
architecture needs the same complete native install/storage/transport gates on
that target, not filesystem tests alone. These checks are not yet qualified.

## Release matrix and remaining actions

| Status | Scope |
| --- | --- |
| Verified and accepted under existing policy | Functional/package gate on the recorded Linux x64 Node 24.18.1 host; ESM/CJS, declaration emission, memory/SQLite initialization/restart, source MCP stdio, production audits, local test/pack repeatability, bounded package-content inspection. Existing 24 matching legacy sites and 12 UI approvals retain trusted-base authority. Functional verification is not maintainer adoption of changed behavior. |
| Implemented but awaiting approval | Tasks 1–6 hardening, seven changed governed identities, eleven controls, public freeze/compatibility deltas. Core adoption/inventory changes and CI/support wording are proposals only, not implemented. |
| Not yet qualified | Trusted post-adoption quality exit 0; adopted support matrix CI; other Node/OS/architecture targets; final versioned RC from an immutable adopted source commit; durable provenance archive. Rendered documentation build also not performed. |
| Explicitly deferred beyond v1 | Isolated registries/services, hostile-code sandboxing, DAG/parallel planning, automatic retry/deduplication, replay/recovery, durable events/outbox, structured storage errors, hard cancellation, aggregate cross-instance budgets. Broader platforms may be deferred only if the maintainer adopts the narrow support scope. |

Before an RC can be tagged, the maintainer must:

1. Decide the seven approvals, eleven control reviews, public freeze and explicit
   compatibility limits; authorize and review the separate governance adoption
   implementation and its new protected-control delta.
2. Adopt the reviewed scope, exact approvals, seven retirements and regenerated
   derived inventory on the trusted branch. Re-run all gates; preserve historical
   exit 2 and obtain the later legitimate trusted-base exit 0.
3. Adopt precise platform/Node support wording and the corresponding CI matrix;
   complete every required native job. No broader support is accepted by this report.
4. Under separate release authorization, select final release metadata/version
   and immutable source commit/tree. This current 0.6.0 dirty-tree artifact cannot
   be represented as the final v1 RC. Requalify after any shipped-byte, metadata,
   dependency-resolution or approval-context change; renew approvals where needed.
5. Archive the exact final tarball/hashes, pack inventory, source commit/tree,
   locks, installed dependency resolution/audit, environment, decisions and gate
   logs in durable release storage, then perform final maintainer release review.

Task 7 changed only this report and the unsigned JSON proposal. No version bump,
publication, push, tag, merge or commit was performed. Work stops at the explicit
maintainer authorization boundary above.
