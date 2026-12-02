# v1 hardening Task 6: contract freeze and release qualification

Date: 2026-12-02. Fixed base remains
`be9d158643209324137ec3ca8474edeb6af4db61`. Tasks 1–5 and their uncommitted
changes are preserved. This is technical evidence and a maintainer approval
proposal, **not approval**. No public API, package version, CI matrix, approval
baseline, manifest or checker control changed. Nothing was published, pushed or tagged.

## Governance review and adoption requirements

The [Task 5 report](v1-hardening-task5-review.html) supplies the seven original and
candidate anchors, raw source hashes and persistence decision. Task 6 independently
re-ran the unchanged inspectSource scanner on original fixed-base bytes from
`git show` and current bytes; all seven original sites match the approved legacy
baseline, and all candidate anchors/raw hashes match Task 5. The baseline reasons
were inspected along with the complete source diffs and relevant regression tests.
Scanner evidence is `/tmp/veil-task6-identities.json`.

The scanner binds normalized enclosing top-level declarations, structural address
and statement index. All seven remaining identity changes bind substantive
hardening in inspect, JobManager or OperatorRuntime. There is no harmless
identity-only production edit to revert. Recovering those hashes would require
reverting fixes or extracting/reordering machinery merely to recover allowances.
No such restructuring is proposed. During Task 6, an added ESM fixture import
initially shifted its existing negative-import identity; placing new checks after
the original statements preserved that approved operation and identity. CommonJS
negative imports use explicit package paths. Final inventory adds no governance
sites beyond Task 5's seven.

Proposed disposition for G1–G7: reauthorize each as GOVERNED_MACHINERY after real
maintainer review. Execution authority is unchanged; validation, registration and
terminal persistence behavior deliberately change as follows.

| Site | Original approved implementation versus candidate; necessity and evidence |
| --- | --- |
| G1 governed-value.ts:84:30 | Same own array length-descriptor inspection after Proxy/brand/prototype rejection. Candidate rejects length exceeding remaining edges before key enumeration. Bounds allocation/traversal; no accessor invocation or dispatch. governed-value-limits tests check exact descriptor/enumeration counts. |
| G2 governed-value.ts:103:24 | Same own data descriptor validation, accessor/symbol/hidden-property rejection and recursive capture. Candidate bounds keys, proves array density by unique canonical-index cardinality, charges string leaves once in make. Avoids quadratic scans and incorrect double charging; strict domain remains. Exact boundary and passive-capture tests retain coverage. |
| G3 job-manager.ts:142:12 | Same delegation after version admission, captured-plan validation and Job creation. Candidate rejects malformed structural entries/IDs/names and holes before persistence; caller, authorizer, semantic version, supervision and tracking still forwarded. plan-structure tests assert no Job/events/authorization/invocation on rejection across both versions and limit modes. |
| G4 job-manager.ts:240:9 | Same fixed Symbol.dispose on invocation-owned JobLogSink, contained cleanup and deferred actual-settlement disposal. Task 5 outer finally encloses terminal persistence too. No shared-service disposal or execution authority. Existing logging/supervision tests remain unchanged and pass. |
| G5 job-manager.ts:370:44 | Same invocation after resolution, receiving validation, explicit valid allow, V2 copy and checkpoint. Task 5 selects outcome once and persists before publication; it cannot retry the capability or convert completed effects into failure after a rejected write. terminal-persistence tests cover V1/V2 completion, denial-independent execution failure, cancellation, transient/permanent write failure and late abort/capacity retention. |
| G6 operator-runtime.ts:187:20 | Same public-to-JobManager boundary with host policy, caller snapshot, reservation, supervision and tracking. Candidate use validates the complete registration batch and rechecks global collisions before committing. atomic-registration tests show failure leaves no partial batch, reentrant collision is caught, and successful global visibility remains. |
| G7 operator-runtime.ts:240:13 | Same router-selected strategy reasoning, then public executePlan. Only registration hardening changes this enclosing class. No provider/capability authority is granted to planning; existing planning and route-governance tests pass. |

### Exact candidate source bindings

The original anchors and individual candidate anchors remain exactly those listed
under G1–G7 in Task 5; the following file hashes bind all candidate source bytes:

- `src/runtime/execution/governed-value.ts`: `d1351e52ee01ceaa12282eb9aa35db493f981f46a0e6d9659f6f6f76591a99ad`
- `src/runtime/jobs/job-manager.ts`: `482f04ee274be81fba538d0be1cd2aaf07093d372d9bd40fa91bcbfa7a5fe956`
- `src/runtime/operator-runtime.ts`: `fb44c52a7f8d1cb084aca29dc406d1ca362129fa4e3aef0e328a46d0d0ce9424`

| Candidate site / kind | Original anchor | Candidate anchor |
| --- | --- | --- |
| src/runtime/execution/governed-value.ts:84:30 / dynamic | `8dd63a8040d329c82382bc4ae292a642e8a44479de63b274242748bbd7c8e0d1` | `053fcaf3857b1a0a91f350c516df8df4e479c8ead33aaba515ff47b193326767` |
| src/runtime/execution/governed-value.ts:103:24 / dynamic | `bea564db8bd711e6fc0e2b17e6ab2e34929980c9cd32d31ee32b3434924b65bb` | `588445d6a5ca1f2f5a2837fc76ce70be08739b1864a0e1ac256580b86536c389` |
| src/runtime/jobs/job-manager.ts:142:12 / job-manager | `f1d32dd14560fcf9883e25c30c3663dc0078ebd49de915f920ec6abb1aca5849` | `92aac7987fa8112650576d4d831adb22647c4f0aff6e10646ffd8a62ad429721` |
| src/runtime/jobs/job-manager.ts:240:9 / dynamic | `86079973f34a21759ce6f2d9e713ba8bf8a7b3741f0adefe90ec08671ab0749e` | `83242c10a414556386a508077185d96061593f2000d5bbf11b611ddf4730ad21` |
| src/runtime/jobs/job-manager.ts:370:44 / execute | `1de7ac2827640d7ab79d276299f619e963f329668ec66628268887da6fc4c44e` | `25c73a7e79567ec4dc9cbd76bc991af9907f5d25bd7b47273c30b824e4bda234` |
| src/runtime/operator-runtime.ts:187:20 / job-manager | `f77cd0abb36b9b5030798b0bf36a75810ed3567c11336fe22d9a03efcbd42855` | `94488aa1c2e0e9be06f6010e6cc4712c3418d9758ffdbf55075aa63ecbaa2bbe` |
| src/runtime/operator-runtime.ts:240:13 / execute | `fc5e6e062ae4f33959c02e83b0b03b9e4fffd1bcc00166a369a3a9b4c167a6b4` | `79da4620008f213ad7dcef3d1c16123608bd92fb253e0c45ef7ac4508154edf2` |

### Every test-control finding

All six original test files are absent at the approved fixed base. They add
coverage; no approved fixed-base test is removed or weakened. Task 5's historical
replacement of four Task 4 defect characterizations is documented in Task 5,
not misrepresented as removing approved-base acceptance tests. Selected terminal
semantics follow Task 5's authorized correction; the candidate tests are proposed
acceptance evidence, not independent maintainer approval.

| Control | Comparison / governance coverage / proposed disposition |
| --- | --- |
| test/atomic-registration.test.ts | Six new cases: late undeclared/duplicate/global collision/throwing name, successful cross-runtime execution and captured-name/reentrant collision. Proves all-or-none batch registration while retaining global scope. Necessary acceptance additions; approve after review. |
| test/governed-value-limits.test.ts | Five new cases across capture and mutable/frozen copies: UTF-16 exact budgets, shared graph accounting, aggregate edge limits, strict arrays, linear scan counts and early over-limit rejection. Probes restore mocked built-ins. No domain guard or checker suppressed. Necessary performance/correctness regressions; approve after review. |
| test/mcp-stdio.test.ts | One new actual compiled-host subprocess test: initialize/list/read/error/ping, every stdout line valid JSON-RPC, stderr execution diagnostics, persisted SQLite logging. Defaults exercised with fixture cwd and cleaned subprocess/database. Strengthens transport coverage without changing policy; approve after review. |
| test/plan-structure.test.ts | Sixteen new cases across V1/V2 and bounded/default admission. Reject malformed required fields and missing/inherited array entries with zero Jobs/events/auth/capability calls; preserve duplicate diagnostics and valid exact strings/prototypes. Necessary structural-gate coverage; approve after review. |
| test/sqlite-job-store.test.ts | Nine new cases: relative/absolute parent initialization, reopen/schema preservation, SQLite special paths, invalid paths, injected EACCES, corrupt file preservation and schema/close failure containment. Private db close used only for fixture cleanup. No storage API exposure; approve after review. |
| test/terminal-persistence.test.ts | Fifteen new acceptance cases across V1/V2 and late abort: selected outcome/effects retained, one attempted terminal write, no contradictory event/retry, persistence-before-publication, failed/cancelled persistence and capacity retention. Snapshot mock separates durable state from memory aliases; assertions examine attempted and stored snapshots. Necessary Task 5 regression coverage; approve after review. |

Task 6 adds five further legitimate verification-control changes:

| Control | Approved original versus candidate; proposed disposition |
| --- | --- |
| tools/verify-package.mjs | Retains exclusions/sole-root assertions and fresh installation; adds byte-identical second pack, consumer lock and explicit production audit, runs both storage modes and new CommonJS process. No ignore-scripts or bypass; audit/network/native failures fail the gate. Accept after review. |
| test/fixtures/package-consumer/verify.mjs | All original assertions and approved dynamic negative-import identity retained. Appends public get/list consistency and selected completed Job ID fixture for restart checks. Accept additive coverage. |
| test/fixtures/package-consumer/tsconfig.json | Adds index.cts to existing strict NodeNext compilation; no compiler option relaxed. Accept additive coverage. |
| test/fixtures/package-consumer/index.cts | New CommonJS declaration consumer for runtime/options/plan/Job. Compiled only; runtime require is exercised separately. Accept additive coverage. |
| test/fixtures/package-consumer/verify.cjs | New exact seven-export assertion, static private-path denial, public execution and SQLite process-reopen/memory-reset checks. Uses public root only. Accept additive coverage. |

Exact SHA-256 control bindings for the proposal:

- `test/atomic-registration.test.ts`: `0a0061bb63351edcb2c756946954ef478766029ab20ac4a05959e9606eb8c389`
- `test/governed-value-limits.test.ts`: `c828e7fec1436134f37ef60ae7f5bee411cd831ad05e79d0bc113433de1e7dd7`
- `test/mcp-stdio.test.ts`: `21d32924cbf94734c8fc53aebd12a014b4b0ad2c9e90d247c3779ed82538852f`
- `test/plan-structure.test.ts`: `23aa2c3bf95d57dd80094ff31e0993d61b4b297904d27b20ec78b97e5827192d`
- `test/sqlite-job-store.test.ts`: `5b5521a185573801b69d443278669ec731a5d59126acdb8baa513a5b4e276626`
- `test/terminal-persistence.test.ts`: `cc9bf2d314fb21cd319155c555ef94a7443823a81a7c8b8b5b9f719937d2b064`
- `tools/verify-package.mjs`: `aba58a4856e1a98848677dfa55f245d392d362f622bb9befaea93c5d8f7dd604`
- `test/fixtures/package-consumer/verify.mjs`: `dfd16c95075f7d9dbdfc132a229734d3c9608cbd236c5e499323b269367882bc`
- `test/fixtures/package-consumer/tsconfig.json`: `35cfbd28f3a3f88c8bfcfbc16a7d7b67e4f61ed6d7fb10fedc5e527bc992485b`
- `test/fixtures/package-consumer/index.cts`: `18905e5ba87dd3d8b195a113402a373e21252246fb698f07ce494123a0841869`
- `test/fixtures/package-consumer/verify.cjs`: `65d0401da735c67b0366c45da21788436ce861779f832b7d75e4d651a198f5f7`

### Authorized adoption procedure — pending maintainer action

The current policy in tools/quality-governance.mjs and
[quality-harness documentation](../contributing/quality-harness.html#hash-bound-approvals)
accepts only the ui-showcase-v1 hash-bound scope. It forbids new legacy identities.
There is currently **no executable Core adoption path** under that unchanged scope.
A prose approval alone cannot make the gate pass. Required sequence:

1. A real maintainer reviews G1–G7 and all eleven control changes above, records
   reviewer name/stable identity, actual decision/date and site-specific rationale,
   and authorizes a reviewed Core scope/adoption change. Accept or reject the
   documented behavior and compatibility deltas explicitly. Do not infer this
   authorization from prior Tasks 1–5 implementation instructions.
2. In a separately authorized governance change, define and test a scanner-owned
   Core context. Proposed scope for maintainer consideration: all files under
   src/ and test/, plus package.json, package-lock.json, tsconfig.json,
   tsconfig.build.json, tsconfig.test.json and tools/verify-package.mjs. Enumerate
   exact files/bytes, including ignored/untracked members and finding files,
   without self-referential manifest hashing. The maintainer must decide scope
   completeness; this proposal does not enable it or weaken route prohibitions.
3. Bind the seven reviewed candidate path/anchor/kind/file hashes to that context
   in hash-bound approval records with the real reviewer fields. Retire only the
   seven stale legacy entries; never insert replacement identities in the frozen
   legacy format. Preserve the twelve existing UI approvals and context exactly.
   Review inventory assertions for the exact legitimate new set while retaining
   fail-closed, stale/malformed/context-change and forbidden-route regressions.
4. Run check, test:quality and the original fixed-base comparison. Candidate
   approvals cannot authorize themselves; preserve the original exit-2 adoption
   evidence. Adopt the reviewed change through the normal maintainer-controlled
   trusted branch process. Only a later legitimate comparison rooted in that
   adopted commit can trust its records. Do not switch this task's base to make
   its findings disappear. Then requalify and archive the final release artifact.

No step above has been self-approved or implemented here. This task stops at the
explicit maintainer authorization boundary with all safe implementation complete.

## Public contract and documentation readiness

[Core v1 contract freeze candidate](../reference/core-v1-contract.html) documents
runtime/registration, independent plan versions, authorization, all failure
channels, cooperative cancellation/deadline limits, terminal persistence, supported
storage, global isolation/host trust, Node/package compatibility and breaking-change
risks. Existing public-export inventory remains intact. No new public API was
needed. Maintainer freeze acceptance is pending.

Updated docs: v1-readiness-register replaces obsolete milestones and unavailable
cancellation claims; package-verification describes actual installed checks and
limits; public-exports links the freeze; execution-plan-v1 corrects structural
capture and cancellation; operator-runtime describes atomic registration and
persistence rejection; execution-lifecycle and jobs-and-outcomes describe terminal
publication after persistence. Verified guarantees, accepted limits, pending
approval and deferred work are explicit. Historical Task 4/5 reports are retained.

## Verification and qualification

| Command / evidence | Final result |
| --- | --- |
| npm run check | PASS, exit 0; typecheck, 507/507 tests, clean build, packed consumer qualification, 112 shipped files. |
| npm run test:quality | FAIL, exit 1; 232/233. Sole failure tools/quality-governance.test.mjs:565: complete inventory expects twelve UI additions and also sees the same seven unapproved Core identities. No Task 6 governance sites remain. |
| npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61 | REVIEW REQUIRED, exit 2; seven unresolved identities/seven retired legacy sites, eleven controls; twelve UI approvals retained. |
| git diff --check | PASS, exit 0. |
| npm audit --omit=dev --json | PASS, exit 0; zero production vulnerabilities. |
| Installed-artifact npm audit --omit=dev | PASS inside final check; zero vulnerabilities in newly installed consumer tree. |
| ESM / CommonJS declaration and runtime consumers | PASS with fresh tarball installation; private exports blocked and exact seven CommonJS runtime exports retained. Compiler is repository TypeScript, not independently installed. |
| Memory / SQLite installed initialization | PASS in fresh cwd; get/list consistency, completed result and cancellation; SQLite survives fresh process, memory resets. |
| MCP stdio | PASS actual source-host initialize/list/read/error/ping and logging integrity. CLI excluded from packed library; no packaged CLI claim. |
| Repeat persistence/SQLite/stdio regressions | PASS, exit 0, 25/25 using compiled tests after full check. Stable outcomes across both runs; no claim of exhaustive timing determinism. |
| Reproducible local packaging | Both full checks clean-built and emitted the identical integrity below; each also compared two tarballs byte-for-byte. This is same-host/toolchain evidence, not cross-host reproducibility. |

Candidate: veil-runtime-core-0.6.0.tgz, 112 files. Both clean-build qualification
runs emitted:
`sha512-yF+imWm61u3jwq/D9tBli/QjaW5qI+ay+PUk4zKbDkyz85gveRE7Ley3eZ+qC8koGzCHAm9jMKT2PWzO64sBmA==`.
Temporary consumers/tarballs are cleaned; archive final release provenance after
adoption. No final published-artifact claim is made.

Platform: Node v24.18.1, Linux x64. Full check is not available natively here for
Windows/macOS/other architectures or other Node versions. Existing CI runs the
full check on Ubuntu Node 24.x and only filesystem security on macOS/Windows.
Node >=24 remains the declared range, not an assertion that all versions were
qualified. No CI expansion or support-range change is silently introduced.

Quality deltas versus the unchanged base: source +56 LOC (+281/-225), tests
+732 (+732/-0), harness 0; no direct dependency change. Compared with Task 5,
Task 6 adds 44 test LOC and five reviewed-control proposals, zero source/harness
LOC and zero governance sites. Existing cross-spawn/hono lockfile remediation
is preserved. The verifier is a protected control outside those LOC categories.

Initial sandbox check failed five test workers (external-model-reasoner,
external-reasoner, filesystem-confinement, local-planner, mcp-stdio); quality suite
failed both worker files; production audit failed EAI_AGAIN registry.npmjs.org.
Required outside-sandbox reruns produced the final results above. Read-only Node
scanner evidence initially hit spawnSync git EPERM and was rerun outside sandbox.
No sandbox failure is counted as acceptance evidence or used to relax controls.

Logs: /tmp/veil-task6-check-final.log,
/tmp/veil-task6-test-quality-final.log, /tmp/veil-task6-quality-final.log,
/tmp/veil-task6-audit-escalated.json, /tmp/veil-task6-repeat-tests.log.
The earlier completed check log /tmp/veil-task6-check-escalated.log retains the
first clean-build integrity for reproducibility comparison.

Documentation verification also passes: `python3 tools/verify-documentation.py`
checked 330 source links/routes/fragments across 77 changed Markdown documents,
navigation and current HTML templates. Rendered Jekyll output was not checked.
Final `git diff --check` passes; `git diff --quiet` confirms no change to package.json,
the four quality harness files, governance baseline or approval manifest.

Task 6 changed files (all other entry changes are preserved):

- tools/verify-package.mjs
- test/fixtures/package-consumer/index.cts (new)
- test/fixtures/package-consumer/verify.cjs (new)
- test/fixtures/package-consumer/verify.mjs
- test/fixtures/package-consumer/tsconfig.json
- docs/reference/core-v1-contract.md (new)
- docs/reference/public-exports.md
- docs/reference/execution-plan-v1.md
- docs/reference/operator-runtime.md
- docs/architecture/execution-lifecycle.md
- docs/concepts/jobs-and-outcomes.md
- docs/contributing/package-verification.md
- docs/release/v1-readiness-register.md
- docs/release/v1-hardening-task6-review.md (new)

## Exact remaining blockers

- Maintainer authorization and adoption of the Core governance context, seven
  site approvals and eleven verification controls; until then quality remains
  232/233 and the fixed-base comparison remains exit 2.
- Maintainer acceptance of the public freeze/compatibility deltas and precise
  Node/OS support scope. Any broader claim needs native qualification; changing
  declared compatibility requires an explicit release decision.
- Qualify/archive the exact final artifact and its installed dependency resolution
  after governance adoption and any final release metadata change. Current local
  artifact evidence does not substitute for that eventual release provenance.

Deferred architecture enhancements are listed in the freeze/readiness documents;
they are not represented as implemented v1 guarantees. No safe implementation work
remains in this task before the explicit maintainer action above.
