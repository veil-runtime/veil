# v1 hardening Task 5: persistence correction and pending governance evidence

Date: 2026-12-02. Fixed base: `be9d158643209324137ec3ca8474edeb6af4db61`.
Tasks 1–4 are preserved. This document supersedes the Task 4 report's pending
terminal decision and candidate JobManager hashes; that historical report is
unchanged. This is technical review evidence and proposed disposition, **not
maintainer approval**.

## Implemented terminal semantics and compatibility

Public contracts inspected: `src/runtime/jobs/job.ts`, `job-status.ts`,
`job-step.ts`, `job-event.ts`, `job-store.ts`, the runtime event contracts,
`src/index.ts`, and OperatorRuntime submission/capacity/supervision behavior.
No public type, export, status, outcome, event name, storage method, schema or
error class changed. ExecutionPlan and governed entry/authorization stay intact.

1. Execution selects completed/success or failed/failed once. Completed steps
   and their results are retained. Cancellation keeps its existing failed Job
   representation and `Execution cancelled` message, with no new cancelled status.
2. Append exactly one selected terminal event to the in-process Job without
   publishing. Attempt exactly one terminal update containing that event.
3. Only after update resolves, publish the same event ID/timestamp/data and return
   the Job. Both completion and failure publication follow required persistence.
4. If the update rejects, propagate the original storage rejection. No terminal
   event is published, no failure outcome substitutes for completed execution,
   and no second write or capability retry occurs. Capability observations already
   emitted remain observations of execution, not proof of durable terminal state.
5. Hold capacity through persistence. Preserve logging finally and pending-work
   retention. Abort during the final write cannot reverse the selected outcome.

Compatibility: successful execution, ordinary execution failure and cancellation
retain their returned Job shapes. Terminal notification happens later. A transient
completion-write failure now rejects with the storage error rather than resolving
a fabricated failed Job after a second write; this is the intended consistency bug
correction authorized by Task 5. Permanent write failure already rejected. Failed
execution plus failed persistence still rejects with the storage error. Hosts must
handle submission rejection without assuming effects were rolled back and must
not blindly resubmit. These behavioral changes are explicit; no incompatible
public API additions are implemented.

Persistence rejection is the separate observable failure channel. The selected
Job/result and original execution error remain in the attempted snapshot but are
not newly attached to the public error or automatically logged/serialized. Durable
storage can remain at its last successful snapshot. The memory store aliases
objects and offers no durability guarantee. A store rejection can also be an
ambiguous commit: no stronger transaction guarantee is inferred. Crash between
write and publication can lose notification; subscribers remain best effort.

Deferred options requiring a maintainer contract decision: a structured persistence
error exposing selected Job/cause evidence (ownership and redaction implications),
a new persistence outcome/event, or a transactional outbox with recovery/schema
changes. None is necessary for the compatible correction and none is implemented.

## Seven exact identities for maintainer review

Generated using the unchanged `inspectSource` scanner from
`tools/quality-governance.mjs`. Locations are one-based line:column. Anchors hash
normalized enclosing declarations and structural positions; raw file hashes below
bind exact candidate bytes. No new governance site was introduced by Task 5.
All seven proposed dispositions are **reauthorize as GOVERNED_MACHINERY, pending
maintainer review**; existing execution authority remains unchanged.

### G1: `src/runtime/execution/governed-value.ts:84:30` (dynamic)

- Approved baseline anchor: `8dd63a8040d329c82382bc4ae292a642e8a44479de63b274242748bbd7c8e0d1`
- Proposed candidate anchor: `053fcaf3857b1a0a91f350c516df8df4e479c8ead33aaba515ff47b193326767`
- Candidate file SHA-256: `d1351e52ee01ceaa12282eb9aa35db493f981f46a0e6d9659f6f6f76591a99ad`

Own array-length descriptor validation only. `excludedBrand` rejects Proxies before prototype/descriptor access; prototype must be the built-in array prototype. Require a data descriptor with a safe nonnegative integer length and bound it before enumeration. No getter invocation, callable extraction or dispatch.

### G2: `src/runtime/execution/governed-value.ts:103:24` (dynamic)

- Approved baseline anchor: `bea564db8bd711e6fc0e2b17e6ab2e34929980c9cd32d31ee32b3434924b65bb`
- Proposed candidate anchor: `588445d6a5ca1f2f5a2837fc76ce70be08739b1864a0e1ac256580b86536c389`
- Candidate file SHA-256: `d1351e52ee01ceaa12282eb9aa35db493f981f46a0e6d9659f6f6f76591a99ad`

Own data-property descriptor validation only. Brand/prototype checks precede enumeration; symbols/accessors/nonenumerable data are rejected. Array keys must be canonical indices within length; cardinality proves density. Retained values are recursively captured by `make`, which rejects functions and unsupported objects. String leaves now consume budget once. No callable invocation or authority grant.

### G3: `src/runtime/jobs/job-manager.ts:142:12` (job-manager)

- Approved baseline anchor: `f1d32dd14560fcf9883e25c30c3663dc0078ebd49de915f920ec6abb1aca5849`
- Proposed candidate anchor: `92aac7987fa8112650576d4d831adb22647c4f0aff6e10646ffd8a62ad429721`
- Candidate file SHA-256: `482f04ee274be81fba538d0be1cd2aaf07093d372d9bd40fa91bcbfa7a5fe956`

Same validated/persisted-job delegation with caller, authorizer, semantic version, supervision and tracking unchanged. Task 1 tightens malformed step admission. Task 5 separates execution outcome selection from persistence; it adds no execution entrance.

### G4: `src/runtime/jobs/job-manager.ts:240:9` (dynamic)

- Approved baseline anchor: `86079973f34a21759ce6f2d9e713ba8bf8a7b3741f0adefe90ec08671ab0749e`
- Proposed candidate anchor: `83242c10a414556386a508077185d96061593f2000d5bbf11b611ddf4730ad21`
- Candidate file SHA-256: `482f04ee274be81fba538d0be1cd2aaf07093d372d9bd40fa91bcbfa7a5fe956`

Same fixed built-in Symbol.dispose on this invocation's JobLogSink. Outer finally still encloses execution and terminal persistence; disposal remains deferred until actual capability settlement and contains cleanup throws. No registry/provider access.

### G5: `src/runtime/jobs/job-manager.ts:370:44` (execute)

- Approved baseline anchor: `1de7ac2827640d7ab79d276299f619e963f329668ec66628268887da6fc4c44e`
- Proposed candidate anchor: `25c73a7e79567ec4dc9cbd76bc991af9907f5d25bd7b47273c30b824e4bda234`
- Candidate file SHA-256: `482f04ee274be81fba538d0be1cd2aaf07093d372d9bd40fa91bcbfa7a5fe956`

Same capability invocation after resolution, V2 capture, validation, explicit allow, V2 input copy and supervision checkpoint. Caller/logger/signal/work tracking unchanged. Terminal persistence no longer reclassifies completed effects or causes another terminal write. No retry or authorization bypass.

### G6: `src/runtime/operator-runtime.ts:187:20` (job-manager)

- Approved baseline anchor: `f77cd0abb36b9b5030798b0bf36a75810ed3567c11336fe22d9a03efcbd42855`
- Proposed candidate anchor: `94488aa1c2e0e9be06f6010e6cc4712c3418d9758ffdbf55075aa63ecbaa2bbe`
- Candidate file SHA-256: `fb44c52a7f8d1cb084aca29dc406d1ca362129fa4e3aef0e328a46d0d0ce9424`

Same OperatorRuntime to JobManager delegation with host policy, caller capture, admission ownership, capacity reservation and supervision. Task 2 registration validates complete batches before committing; authority does not expand.

### G7: `src/runtime/operator-runtime.ts:240:13` (execute)

- Approved baseline anchor: `fc5e6e062ae4f33959c02e83b0b03b9e4fffd1bcc00166a369a3a9b4c167a6b4`
- Proposed candidate anchor: `79da4620008f213ad7dcef3d1c16123608bd92fb253e0c45ef7ac4508154edf2`
- Candidate file SHA-256: `fb44c52a7f8d1cb084aca29dc406d1ca362129fa4e3aef0e328a46d0d0ce9424`

Same router-selected strategy reasoning delegation, then public executePlan. No capability/provider authority moves into reasoning. Containing class changed through Task 2 registration hardening only.

The baseline reasons and Task 4 review preserve the earlier approval history.
G1/G2 remain strictly guarded validation; their conservative scanner findings
must not be suppressed or reclassified by heuristic. Existing passive-capture
regressions reject Proxies, throwing accessors, functions, sparse arrays and
unsupported brands; edge/string-limit tests cover the changed validation.

Maintainer action: review each exact identity and behavioral rationale, record a
real reviewer identity/date and disposition, and authorize a Core approval-context
and adoption path. Current hash-bound scope supports only `ui-showcase-v1`; do not
reuse it for Core or append forbidden new legacy allowances. Retirement of seven
legacy identities and updates to inventory expectations require that reviewed
adoption. Fixed-base findings must remain visible after any future candidate
proposal. The twelve existing UI approvals remain valid. No baseline, approval
manifest, checker, inventory expectation or historical approval was modified.

Six test controls also need review: `test/atomic-registration.test.ts`,
`test/governed-value-limits.test.ts`, `test/mcp-stdio.test.ts`,
`test/plan-structure.test.ts`, `test/sqlite-job-store.test.ts`, and
`test/terminal-persistence.test.ts`. These add structural admission, atomic
registration, bounded capture, protocol, SQLite initialization and terminal
persistence assertions. The last replaces four defect-characterization tests
with fifteen acceptance cases, across V1/V2 where applicable, covering success,
transient/permanent storage failure, execution failure, cancellation and late
abort/capacity retention. No existing Tasks 1–4 assertion was weakened outside
those explicitly replaced contradictory-event characterizations.

## Whitespace and changed files

The 26 findings were CR bytes at the ends of added SQLite provider lines, not
spaces or a functional SQLite defect. Only those 26 added lines had CR removed;
all unchanged bytes/line endings and file mode are preserved. No Git whitespace
configuration was changed. Plain `git diff --check` passes.

Task 5 edits only `src/runtime/jobs/job-manager.ts`,
`src/providers/storage/sqlite-job-store.ts` (the 26 line endings),
`test/terminal-persistence.test.ts`, and this report. The nested execution catch
is indented within the existing cleanup try/finally, accounting for much of the
textual diff. Entry-state package lock, MCP, governed values, registry,
OperatorRuntime and Task 1–4 tests/report remain preserved.

## Verification

| Command | Result |
| --- | --- |
| `npm run check` | PASS outside sandbox, exit 0: typecheck, 507/507 tests, build, package consumer verification; 112 packaged files; consumer audit zero vulnerabilities. |
| `npm run test:quality` | FAIL outside sandbox, exit 1: 232/233 pass. Sole failure: `tools/quality-governance.test.mjs:565`, inventory expects twelve UI additions but also sees seven unapproved changed Core identities. Controls unchanged. |
| `npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61` | REVIEW REQUIRED, exit 2: seven unresolved Core findings, seven retired legacy identities, six test controls; twelve UI approvals retained. |
| `git diff --check` | PASS, exit 0, plain command. |
| `npm audit --omit=dev --json` | PASS outside sandbox, exit 0: zero production vulnerabilities. |
| Focused compiled tests: terminal-persistence, execution-supervision, execution-capacity, governed-value-limits, governed-value-v2, governance-routes | PASS outside sandbox, exit 0: 134/134 tests. Full quality regressions above separately exercise checker fail-closed behavior. |

Quality delta against the unchanged fixed base: source +56 LOC (+281/-225),
tests +688 LOC (+688/-0), harness 0. Compared with Task 4: source net +3,
tests +40, no new governance sites, no direct dependency changes. Full-source
line churn includes required indentation of the nested execution catch.

Initial sandbox check failed five test workers (external-model-reasoner,
external-reasoner, filesystem-confinement, local-planner, mcp-stdio); quality tests
failed both worker files. Outside-sandbox reruns gave the final results above.
Initial production audit failed `EAI_AGAIN registry.npmjs.org`; rerun passed.
The initial focused sandbox run reported six worker files rather than individual
cases; it is not counted as acceptance evidence. The outside-sandbox run above
executed all 134 cases.
No verification control or comparison base was relaxed to obtain a pass.

Logs: `/tmp/veil-task5-check-escalated.log`,
`/tmp/veil-task5-test-quality-escalated.log`, `/tmp/veil-task5-quality.log`,
`/tmp/veil-task5-audit.json`, `/tmp/veil-task5-focused-escalated.log`.
Scanner evidence: `/tmp/veil-task5-identities.json`.

## Remaining release blockers

Clean qualification is still blocked by maintainer governance adoption and the
associated failing inventory check; self-approval is expressly unauthorized.
The terminal inconsistency and plain whitespace failure are resolved. Broader
v1 qualification still needs the supported contract/platform matrix, host security
and isolation guarantees, documentation/readiness reconciliation and provenance
and consumer validation of the exact eventual release artifact, as tracked in
`docs/release/v1-readiness-register.md`. No publication, push, tag or version bump
was performed; this is not a v1 release qualification claim.
