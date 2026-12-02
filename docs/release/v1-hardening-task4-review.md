# v1 hardening: governance review and Task 4

Review date: 2026-12-02. Fixed comparison base:
`be9d158643209324137ec3ca8474edeb6af4db61` (HEAD at task entry).
The working tree already contained Tasks 1–3; those changes are preserved.
This report is technical evidence and proposed disposition, **not approval**.
No baseline, approval manifest, checker, public contract or version changed.

## Seven changed approval identities

The scanner hashes the entire normalized enclosing top-level statement plus
its index and reference address. Each changed operation existed at the base;
none is a new execution entrance. The two classes and `inspect` function have
substantive hardening changes, so their existing operations acquire new hashes.
Restoring those hashes would require reverting Tasks 1–3 or restructuring these
declarations primarily to recover an allowance. Neither is an appropriate fix.

All seven classify as **unchanged authority**, with the validation and registry
behavior differences explicitly described below. No new guarded operation or
governance violation was found. Recommend maintainer review and reauthorization
of these exact identities as GOVERNED_MACHINERY, conditional on accepting the
documented validation corrections and atomic-registration behavior.

| Site | Exact declaration and guarded operation | Comparison with approved base; boundaries and disposition evidence |
| --- | --- | --- |
| G1 `src/runtime/execution/governed-value.ts:84:30` | `inspect`, `Object.getOwnPropertyDescriptor(value, 'length')` | Same own array-length data-descriptor read. Proxy/brand and prototype rejection still precede it; getters are not invoked. Length is now bounded against remaining edges before key enumeration. No provider, registry or dispatch authority. Earlier rejection of oversized arrays is intentional. |
| G2 `src/runtime/execution/governed-value.ts:103:24` | `inspect`, `Object.getOwnPropertyDescriptor(value, key)` | Same own-property descriptor read with accessor/nonenumerable and canonical-index rejection. Key enumeration gains an early edge bound; unique valid indices plus equal cardinality replace quadratic density scans. String leaves are charged once in `make`, rather than twice. This admits previously over-rejected strings within the documented UTF-16 budget, without admitting accessors, cycles, sparse arrays or new executable values. |
| G3 `src/runtime/jobs/job-manager.ts:142:12` | `JobManager.executePlan`, `this.execute(...)` | Same admitted, validated, persisted-job delegation with unchanged caller, authorizer, version, supervision and work-tracking arguments. Task 1 rejects malformed step arrays, holes, inherited array entries, invalid step objects and empty/non-string IDs/names before persistence. Nullish plan version now follows unsupported-version diagnostics. These tighten structural admission; duplicate IDs retain existing diagnostics. No new public diagnostic code or bypass. |
| G4 `src/runtime/jobs/job-manager.ts:240:9` | `JobManager.execute`, nested `disposeLogs`, `logSink[Symbol.dispose]()` | Exact fixed built-in symbol, same invocation-owned JobLogSink. Same contained cleanup and deferred disposal while actual capability work remains pending. Only the containing class changed through admission hardening. No shared-service disposal or new side effect. |
| G5 `src/runtime/jobs/job-manager.ts:369:42` | `JobManager.execute`, nested `invokeCapability`, `capability.execute(...)` | Same input resolution, V2 capture, input validation, explicit allow validation, V2 copy, cancellation checkpoint and sequential entry. Caller/logger/signal and capacity tracking are unchanged. Provider effects remain reachable only after authorization. Only the class's admission method changed. |
| G6 `src/runtime/operator-runtime.ts:187:20` | `OperatorRuntime.executePlan`, `jobManager.executePlan(...)` | Same public runtime delegation, admission ownership, immutable caller, host authorizer/version/limits and supervision/work tracker. Reservation and release logic unchanged. `use` now captures names and validates a complete batch before committing, including a registry recheck for reentrant collisions; unsuccessful registration no longer partially installs earlier entries. Registry remains internal and process-global. |
| G7 `src/runtime/operator-runtime.ts:240:13` | `OperatorRuntime.run`, `strategy.execute(...)` | Same router-selected planning strategy and planner context, followed by public `this.executePlan` forwarding. Reasoning does not acquire capability/provider authority. Only the containing class's registration method and type import changed. |

Evidence: `git diff be9d158 --` the three files above and
`src/runtime/registry/registry.ts`; existing baseline reasons in
`tools/quality-governance-baseline.json`; Task 1–3 regressions in
`test/plan-structure.test.ts`, `test/atomic-registration.test.ts`,
`test/governed-value-limits.test.ts`, `test/mcp-stdio.test.ts`; existing
admission, V2, authorization, supervision, capacity and logging tests.
The string correction follows `docs/reference/execution-plan-v2.md:103` and
`docs/architecture/governed-value-implementation-readiness.md:272` (one charge
per string edge, plus primitive root; array length is not a data edge).

### Exact pending identity replacements

These are scanner outputs, not proposed legacy-baseline edits. New legacy
identities are forbidden by the current checker.

| Site / kind | Approved baseline anchor | Candidate anchor |
| --- | --- | --- |
| G1 / dynamic | `8dd63a8040d329c82382bc4ae292a642e8a44479de63b274242748bbd7c8e0d1` | `053fcaf3857b1a0a91f350c516df8df4e479c8ead33aaba515ff47b193326767` |
| G2 / dynamic | `bea564db8bd711e6fc0e2b17e6ab2e34929980c9cd32d31ee32b3434924b65bb` | `588445d6a5ca1f2f5a2837fc76ce70be08739b1864a0e1ac256580b86536c389` |
| G3 / job-manager | `f1d32dd14560fcf9883e25c30c3663dc0078ebd49de915f920ec6abb1aca5849` | `2bb4a3d2a7c51768d924ff33424a0b74a867a0f0b16186112225b738611c6b40` |
| G4 / dynamic | `86079973f34a21759ce6f2d9e713ba8bf8a7b3741f0adefe90ec08671ab0749e` | `47034ac4e49ae9b04108b4c1c7ac035458dcb70980e93e4032a1eff1c2c85621` |
| G5 / execute | `1de7ac2827640d7ab79d276299f619e963f329668ec66628268887da6fc4c44e` | `adb94ca7a23092f71aef49198014713b32031343a81011f24c449f928b4c45ee` |
| G6 / job-manager | `f77cd0abb36b9b5030798b0bf36a75810ed3567c11336fe22d9a03efcbd42855` | `94488aa1c2e0e9be06f6010e6cc4712c3418d9758ffdbf55075aa63ecbaa2bbe` |
| G7 / execute | `fc5e6e062ae4f33959c02e83b0b03b9e4fffd1bcc00166a369a3a9b4c167a6b4` | `79da4620008f213ad7dcef3d1c16123608bd92fb253e0c45ef7ac4508154edf2` |

Exact raw-byte candidate file SHA-256 values:

| File | SHA-256 |
| --- | --- |
| `src/runtime/execution/governed-value.ts` | `d1351e52ee01ceaa12282eb9aa35db493f981f46a0e6d9659f6f6f76591a99ad` |
| `src/runtime/jobs/job-manager.ts` | `95cae9c4d68d2bc25f7f26a8f0aacce5ddb00ffda839b9f216d359d1ea7c5621` |
| `src/runtime/operator-runtime.ts` | `fb44c52a7f8d1cb084aca29dc406d1ca362129fa4e3aef0e328a46d0d0ce9424` |

Proposed disposition, left pending: accept/reject each rationale and exact
identity above with a real reviewer identity and date. The current hash-bound
mechanism supports only `ui-showcase-v1`; it cannot express a valid Core runtime
context. Maintainer governance-policy work must define an appropriate reviewed
context before these can become hash-bound approvals. Do not reuse the UI
context, append legacy identities or infer authority from this report. A later
approved adoption must separately address retired legacy records and inventory
expectations. This task changes none of those controls. Fixed-base comparisons
remain non-green even after candidate approval records are proposed.

## SQLite initialization correction

`JobStore` accepts async create/get/list/update; the provider constructor opens a
path string with better-sqlite3 and creates the existing jobs table if absent.
It has no migration or public connection-lifecycle contract. The log sink already
creates its parent directory, but the independently initialized job store did not.

`src/providers/storage/sqlite-job-store.ts` now recursively creates missing
parents for ordinary relative/absolute file paths. `:memory:` and the empty-string
temporary database retain SQLite semantics and perform no directory creation.
The SQL schema and CRUD code are unchanged. Existing files are opened without
replacement; permissions are inherited from the host's normal mkdir/umask policy.
Open/schema/directory errors now name the configured path, retain the original
cause and message (including OS/SQLite codes when supplied), and suggest checking
path and directory/file permissions. Schema failure closes the newly owned
connection; cleanup failure cannot replace the primary cause.

Nine tests in `test/sqlite-job-store.test.ts` cover new nested relative/absolute
paths and CRUD, existing jobs/unrelated tables/user_version, both special paths,
file-as-parent, directory-as-database, corrupt-file preservation, injected EACCES,
and injected read-only schema failure with failing cleanup. Permission failures
are injected deterministically; native permissions on macOS/Windows are not
qualified by this Linux run. No migration was added.

## Terminal persistence: architecture decision required

Production terminal handling is unchanged. AGENTS.md requires stopping for a
locked public job/result/event contract change. Existing public types contain no
separate persistence outcome; `docs/release/v0.6.0-phase2.md` explicitly retains
failed-Job handling for persistence failure. Fixing this needs a decision about
what the returned result, rejection and terminal event promise.

Complete lifecycle investigated:

1. OperatorRuntime reserves host capacity, creates supervision, captures caller
   and delegates. Admission validates before Job creation. Create persists a
   created Job; a subsequent update stores planned pending steps. Storage waits
   are not raced against abort.
2. Execute loads the Job, marks executing and publishes execution.started.
   Each step resolves/validates input, authorizes, checks cancellation, invokes
   the capability under work tracking, records its result and publishes
   capability.completed. Explicit denial and execution errors use the existing
   failure path. Completed external effects cannot be rolled back.
3. After the final checkpoint, success sets completed/success, timestamps and
   result, appends AND immediately publishes job.completed, then updates storage.
   The same outer catch covers both execution and that write.
4. A completion-write error changes Job status/outcome to failed, retains completed
   steps/results, sets error to the storage message, appends/publishes job.failed
   and attempts another update. If this succeeds, the API resolves a failed Job
   containing both terminal events. If it fails, the API rejects with the second
   storage error; a detached store retains only its last successful snapshot.
5. A genuine execution failure followed by failed persistence publishes only
   job.failed and rejects with the persistence error, potentially hiding the
   original execution error from the caller. In-memory storage aliases Job
   references, so it cannot demonstrate durable recording. The SQLite store
   serializes snapshots; tests use detached snapshots to model that distinction.
6. Finally disposes logs immediately or on actual capability settlement.
   Runtime finally disposes supervision and releases capacity only after the
   submission and tracked work settle. Late abort cannot reverse a selected
   completion; late capability settlement cannot mutate terminal state.
   A subscriber is best effort and is not durable evidence.

Four fault-injection tests in `test/terminal-persistence.test.ts` characterize
single completion-write failure, repeated terminal-write failure, genuine
execution failure plus write failure, and late abort while final persistence is
blocked. They confirm one external effect per submission, completed-result
retention in attempted writes, observable contradictory events, stale durable
state on repeated failures, rejection distinct from admission evidence, and
capacity held through persistence. These passing characterization tests document
the defect; **they are not acceptance tests approving contradictory events**.
Replace their defect assertions with the approved behavior when implementing.

### Proposed alternatives (all pending)

| Alternative | Compatibility implications |
| --- | --- |
| A: execution-terminal observation before persistence | Select the execution outcome once; emit only its terminal event. Move the final write outside the execution-error catch. On write failure reject with separate persistence evidence retaining the selected Job/result and original cause. Events explicitly describe execution, not durable storage. Transient write failure would reject instead of returning a failed Job; a new documented error/result evidence contract is required. |
| B: publish terminal events after successful persistence (recommended for decision) | Select the execution outcome once, construct/append one terminal event without publishing, persist that snapshot outside the execution-error catch, then publish the same event. If writing fails, reject with persistence evidence and the selected Job snapshot, retain prior capability observations, and emit no opposite terminal event. This changes event timing, subscriber reentrancy and transient failure return behavior; define the persistence error contract and evidence ownership/redaction before implementation. |
| C: transactional durable event delivery | Outbox/recovery semantics could close crash gaps, but require storage schema/migration and delivery changes outside this task. |

For A/B: no capability replay, automatic execution retry, result erasure, new
authorization grant or rollback claim. Keep existing checkpoints and uninterruptible
storage waits; preserve logging finally and pending-work capacity retention.
Select completion before awaiting storage, so a late abort does not replace it.
Execution failures should remain failed execution outcomes even if their final
write also fails; persistence diagnostics must preserve both causes and prior
completed-step evidence. Result snapshots may contain sensitive/cyclic V1 values:
do not automatically serialize, log or place them on a wire. Exactly which error
fields/API exports are public is part of the required maintainer decision.

## Verification

| Command | Final result |
| --- | --- |
| `npm run check` | PASS outside sandbox: typecheck, 496/496 tests, build and package consumer verification (112 packaged files); consumer install reports zero vulnerabilities. Includes all Task 1–3 regressions, nine SQLite and four terminal characterization tests. |
| `npm run test:quality` | FAIL, exit 1: 232/233 pass. `tools/quality-governance.test.mjs:565` inventory comparison finds the seven changed Core identities in addition to the twelve expected UI sites. No test expectation weakened. |
| `npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61` | REVIEW REQUIRED, exit 2: exactly seven unresolved Core sites, seven retired legacy identities, six new test-file verification controls. Twelve UI findings remain approved; no newly invalidated UI approval. |
| `git diff --check` | FAIL, exit 2: 26 added lines in the storage provider are flagged as trailing whitespace because they preserve that file's existing CRLF line endings. No line-ending cleanup or Git configuration change made. |
| `git -c core.whitespace=cr-at-eol diff --check` | PASS; additional diagnostic recognizing the existing CRLF convention. |
| `npm audit --omit=dev --json` | PASS, exit 0: zero production vulnerabilities. |

Fixed-base deltas including Tasks 1–3: source +53 LOC (+90/-37), tests +648 LOC,
harness 0. Incremental Task 4: source +22 LOC (+26/-4), tests +231 LOC.
No direct dependency changes; package-lock.json was already changed at task entry.
No additional governance sites were introduced by Task 4.

Initial sandbox runs: check failed external-model-reasoner, external-reasoner,
filesystem-confinement, local-planner and mcp-stdio test workers; quality failed
both worker files; audit failed `EAI_AGAIN registry.npmjs.org`; read-only governance
extraction failed `spawnSync git EPERM`. Required outside-sandbox reruns produced
the final results above. Initial SQLite tests had three mock errors from mocking
an import namespace; corrected to the Node fs default object before the passing
full check. No production failure was hidden by that test correction.

Full local logs: `/tmp/veil-v1-check-escalated.log`,
`/tmp/veil-v1-test-quality-escalated.log`, `/tmp/veil-v1-quality.log`,
`/tmp/veil-v1-audit-escalated.json`.

## Changed files and remaining v1 blockers

Task 4 changes only `src/providers/storage/sqlite-job-store.ts`,
`test/sqlite-job-store.test.ts`, `test/terminal-persistence.test.ts`, and this
report. Entry-state package lock, MCP, governed-value, JobManager, OperatorRuntime,
registry and four Task 1–3 test files were preserved.

Known blockers from this task: seven pending governance reauthorizations and a
reviewed Core approval-context/adoption path; the associated failing inventory
gate and six test-control reviews; the terminal persistence public-contract
decision followed by implementation and acceptance tests; plain diff whitespace
gate resolution consistent with the existing CRLF convention. Broader v1
qualification in `v1-readiness-register.md` remains outstanding, including native
platform qualification and exact release artifact verification. This task makes
no v1 readiness, publication or release claim.
