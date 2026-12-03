# Core Task 10: stability closure and unsigned governance freeze

Prepared 2026-12-02. Engineering recommendation: **ready for maintainer governance
review; release remains BLOCKED**. No unresolved critical or high-severity runtime
defect was confirmed within the documented v1 scope. This is bounded inspection
and test evidence, not proof of absence. Architecture, runtime authority, public
contracts and package version 0.6.0 are unchanged by Task 10.

The only existing file changed in this task is
`test/execution-integration.test.ts`: the cleanup/error test uses a host signal
without a deadline, retaining supervision. All other additions are in this review
directory. Incoming Tasks 1–9/adversarial work is preserved. No protected checker,
approval or baseline was edited; the proposed changes below exist only as data.
No commit, push, merge, tag, publication or version bump occurred.

## Timing investigation and correction

The [complete original failing output](evidence/original-full-failure.log) was
retrieved from `/tmp/veil-v1-adversarial-check-deadline-failure.log`, rather than
reconstructed from the prior summary. Exact failure:

- Test: `2.0: cleanup failure preserves execution failure and releases capacity`.
- Assertion: `assert.equal(job.error, 'primary execution failure')`, source test
  line 175 before correction; compiled test line 192, declaration line 178.
- Actual: `Execution deadline exceeded`; expected: `primary execution failure`.
- Configured runtime deadline: 1000 ms on each submission. Observed **whole-test**
  duration: 1559.345176 ms; full-suite duration: 6738.066472 ms, 529/530 passing.
  The log does not measure each submission, SQLite call or scheduling interval.

`ExecutionSupervision.wait` checks the monotonic deadline when consuming rejected
work. The fixture's async capability logs synchronously through SQLite before
throwing. Its assertion assumes this work will fail within one second; the
cleanup/primary-error invariant itself makes no such timing promise. The
documented contract explicitly permits blocking storage/event-loop delays and
does not guarantee completion latency or preservation of a capability rejection
after the deadline has already expired. Deadline precedence here is correct.

Controlled experiments ran the compiled test in a fresh Node process per run,
with `--test-isolation=none` to expose full assertion/probe output. No production
timer or clock was changed. The preload intercepts the first execution-log INSERT
preparation and blocks for 1100 ms using `Atomics.wait`; subsequent database work
and cleanup run normally. It records elapsed wall time and process CPU usage.

| Fixture | Conditions | Result |
| --- | --- | --- |
| Original | 12 ordinary isolated runs | 12/12 pass |
| Original | Three runs with one 1100 ms synchronous logging stall | 3/3 reproduce the exact deadline-versus-primary-error assertion |
| Corrected | 20 ordinary isolated runs after compilation finished | 20/20 pass |
| Corrected | Five runs with the same 1100 ms stall | 5/5 pass |
| Portable checked-in probe | Three further stalled runs | 3/3 pass |

Example controlled failure: logging stall 1100.152229 ms, CPU 88 microseconds
user / 12 microseconds system, whole test 1115.097754 ms. Thus high CPU usage is
not necessary to reproduce it. The blocking logging operation prevents both
timer dispatch and promise processing; the rejection checkpoint correctly notices
elapsed time even before the overdue timer can run. Subprocess startup precedes
`executePlan` and does not consume its deadline. Cleanup runs after outcome
selection and cannot explain this substitution. Scheduling/I/O delay during the
execution window is sufficient; the original log cannot distinguish disk
latency, CPU contention or OS descheduling as its physical source. No claim of
such historical tracing is made.

The smallest correction replaces the cleanup fixture's deadline with a fresh
host signal. It keeps the same supervised wait path, primary error assertion,
step error assertion, exactly one terminal event, two submissions proving slot
reuse, and real SQLite connection closure despite injected close exceptions.
No timeout was increased. Runtime deadline tests, deadline checkpoints,
first-stop precedence, late settlement and actual-work ownership tests remain
unchanged and pass. No runtime race was found or runtime correction needed.

[Before](evidence/before-veil-task10-stall-1.log) and
[after](evidence/after-veil-task10-stall-1.log) outputs are retained, together with
all repeated-run logs. To reproduce on the current compiled tree:

```sh
./node_modules/.bin/tsc --project tsconfig.test.json
python3 docs/release/v1-task10-stability-review/evidence/repeat.py baseline 20
python3 docs/release/v1-task10-stability-review/evidence/repeat.py stall 3
```

Do not compile concurrently with these commands: an initial overlapping repeat
attempt lost the compiled file during `npm test`'s clean rebuild (11 passes,
nine `Could not find` exits). That attempt is not repeatability evidence; the
reported 20/20 run was repeated after compilation. Initial isolated-child
preload attempts returned file-level failures without assertions; the explicit
no-isolation diagnostic mode supplied the complete failures used above.

## Revalidation of the four adversarial corrections

| Correction | Review and regression conclusion |
| --- | --- |
| D1: capacity after host cleanup throws | The nested finally always marks submission settlement and attempts release. `reservationHeld` is cleared before decrement, preventing double release. `pendingWork === 0` and `submissionSettled` jointly gate release; both promise outcomes remain observed. Tests cover success, admission rejection, pre-cancellation, unsettled cancellation and later slot recovery in V1/V2. Cleanup rejection still propagates without retrying effects or rewriting an already selected terminal Job. No authority change. |
| D2: failed pending Job through MCP | Adapter checks failed Job or failed step and falls back to Job error. Real SDK calls return `isError: true` for pre-abort and zero deadline, with no capability entry. The adapter still constructs V1 and delegates to public `executePlan`; host authorizer/default deny and V2-only rejection remain. No cancellation status, retry or second terminal outcome introduced. |
| D3: version allowlist holes | `findIndex` visits sparse slots that `some` skipped. Nonempty array, exact supported strings and uniqueness checks remain; validated values are copied into the private Set. Sparse/unsupported configuration rejects, dense V1/V2 configuration remains supported, and serialized versions reject before Job/auth/effects. This is trusted-host configuration validation, not a new authority input. |
| D4: rendered evidence link | Package-verification documentation now names repository release evidence because release pages are intentionally excluded from Jekyll. Source documentation verification passes. The prior rendered qualification is retained in the adversarial report; Task 10 does not claim a new rendered/browser audit. No execution effect. |

Inspection followed admission through JobManager authorization, capability entry,
supervision, cleanup, selected terminal persistence and publication. Existing
terminal-write failure and commit-then-reject regressions pass: no retries,
contradictory terminal publications or capacity recovery before actual work
settlement. No new bypass or execution-authority change was found.

## Exact governance candidate

The [unsigned proposal](unsigned-proposal.json), [adoption diff](proposed.patch),
[patch preimage/output hashes](patch-inputs.json) and
[structural validation](validation.json) supersede Task 9's draft. Historical
Task 7/9 files remain historical evidence and must not supply current hashes.
`freeze.py` is the reproducible preparation script; it writes only this review
directory and a temporary proposed copy. Do not regenerate a frozen candidate
to silently accept new bytes: use `verify.py` for subsequent verification.

All seven old anchors were rescanned from Git bytes at fixed base
`be9d158643209324137ec3ca8474edeb6af4db61`; all replacements were rescanned from
current source. G1–G5 match the prior anchors only after fresh verification.
G6/G7 have changed again and their stale Task 9 anchors are absent. Full anchors,
current raw source hashes, kinds and locations are in the proposal. G1–G6 retain
GOVERNED_MACHINERY. G7 remains LEGITIMATE_NON_CAPABILITY_EXECUTE: the unchanged
strategy operation reasons to an ExecutionPlan before public runtime execution.
Its enclosing class changed; its operation and authority did not. Its individual
rationale and proposed inventory regression retain that distinction.

Complete Core membership is **140 files**: every filesystem file recursively
under src/ and test/ (including ignored/untracked), plus package.json, lockfile,
three tsconfigs, package verifier, README, LICENSE and NOTICE. Symlinks are rejected.
The adversarial file adds the member missing from Task 9's 139-file context.
The integration fixture's new bytes are included. The approval manifest stays
outside its own context. Any member addition/removal/byte change requires review.

All **twelve incoming controls** are present at their current hashes: six original
hardening tests, the adversarial test, package verifier, and four consumer fixture
changes. The timing correction adds **one more control**, integration.test,
for **thirteen** total, matching the unchanged quality harness exactly. Each has
its own pending decision. No hash or approval was inferred from old reports.

The adoption diff proposes only five files:

1. `tools/quality-governance.mjs`: add the fixed Core scope only.
2. `tools/quality-governance-baseline.json`: retire exactly seven obsolete records;
   retain the other 24 byte-equivalent records. No baseline regeneration.
3. `tools/quality-governance-approvals.json`: append the fresh 140-file context and
   seven individual **unsigned** records, each with null reviewer/date/decision.
4. `tools/quality-governance.test.mjs`: exact 43-tuple inventory, G7 rationale and
   twelve scope/trust/negative regressions, refreshed against current anchors.
5. `docs/contributing/quality-harness.md`: explain scope, unsigned status and limits.

The four proposed governance control edits require separate authorization:
**seventeen** total controls against the original base after adoption. The draft
preserves all twelve UI records and their context unchanged and verifies all UI
member hashes. The 31-identity frozen whitelist, route/execution rules, parser
implementation and trusted-base checks are unchanged. Target inventory is exactly
**43 = 24 retained legacy + seven Core replacements + twelve UI**. No obsolete
identity survives. The unchanged parser implementation with the proposed scope
rejects unsigned records; the current checker also rejects the unadopted scope.
No Core reviewer, identity, approval date or trust was fabricated.

`seal.json` binds all current Git-visible candidate paths outside this directory,
plus every review artifact except the seal itself. The Core manifest additionally
binds ignored scope members. This is a content freeze for human review, not an
immutable committed release or a digital approval signature. Verify without
changing hashes:

```sh
python3 docs/release/v1-task10-stability-review/verify.py
git apply --check docs/release/v1-task10-stability-review/proposed.patch
```

## Verification results

| Command / scope | Result |
| --- | --- |
| `npm run check` | Authorized run exit 0: typecheck; **530/530** tests; clean build; exact packed-consumer gate. [Full output](evidence/check-authorized.log). |
| Focused compiled regressions | Exit 0: **198/198**, including adversarial, capacity, supervision, integration, terminal persistence, registration, structure, version, SQLite, real stdio and introspection MCP files. [Full output](evidence/focused-authorized.log). |
| Package consumer verification (part of check) | 112-file package; byte-identical repeat pack; fresh installed ESM/CJS runtime and declarations; blocked private subpaths; memory/SQLite fresh-process reopen; installed-tree production audit pass. Linux x64, Node 24.18.1. |
| `npm audit --omit=dev --json` | Exit 0: **zero** reported vulnerabilities at every severity. [Resolved production report](evidence/audit-authorized.json). |
| `npm run test:quality` | Exit 1: **232/233**; sole failure at tools/quality-governance.test.mjs:565:10, repository inventory expects twelve UI additions but sees seven unadopted Core replacements too. Protected expectation remains unchanged. [Full output](evidence/quality-tests-authorized.log). |
| `npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61` | Exit 2: seven unresolved Core sites, seven retired identities, thirteen review-required controls, twelve approved UI sites, 202 candidate code files parsed. [Full output](evidence/final-quality.log). |
| Temporary unsigned draft harness | Exit 0: **244/244 selected tests**; twelve new Core negative/trust regressions included. Production inventory was explicitly excluded because real Core approvals are absent. This is not a full production governance pass. [Output](evidence/draft-tests.log). |
| `python3 .../freeze.py` | Pass: seven source pairs, thirteen controls, 140 Core members, exact 43-site inventory, retained UI, frozen protections, unchanged protected preimages equal to fixed base. |
| `git apply --check .../proposed.patch` | Exit 0; proposed data applies to exact preimages, without application. |
| `python3 tools/verify-documentation.py` | Exit 0: source links/routes/fragments pass. |
| `git diff --check` and added-text whitespace check | Exit 0; no formatting/mode/line-ending sweep. Raw historical logs and unified patch context are preserved as evidence. |

Packed integrity from the passing check:
`sha512-6QcuzFKOfaNSQkFMo6Aq5AgjJ4Ju9SPOiFw5N6rlBk89EoevPV0uveiMpHFjHRdwdi9aT7SFpfQUGkU/G6OsOQ==`.
No shipped bytes changed in Task 10; the earlier adversarial package has the same
integrity. Audit results describe the inspected resolved trees, not all future
dependency-range resolutions.

Fixed-base quality deltas: source **+292/-231, net +61**; tests **+939/-1, net
+938**; harness **+0/-0**. Task 10 itself changes zero runtime lines and adds
two net test lines (+3/-1). The unadopted proposed harness is outside these
working-tree deltas. Required reviews remain reviews even when coverage grows.

Initial sandbox full check failed five subprocess test files; both quality test
workers also failed at file level. The sandbox audit failed EAI_AGAIN contacting
npm. Authorized reruns above resolved those environment restrictions. An initial
focused sandbox run reported only ten worker passes, so the 198 individual test
results above use the authorized rerun. Initial preparation diagnostics caught a
scope-versus-null-record rejection assertion and a dynamic import in the portable
probe; both were corrected, with no production checker changes. The final static
probe introduces no extra execution inventory site.

## Public compatibility and remaining blockers

Task 10 changes no public API, runtime semantics, exports, execution authority or
dependency declarations. The adversarial fixes preserve existing cleanup-error
propagation and fail-closed authorization; MCP now correctly reports stopped
unstarted Jobs as errors; sparse invalid host version configuration now throws.
The earlier proposed v1 compatibility deltas still need explicit acceptance:
stricter malformed-plan admission, atomic failed batch registration, corrected
value budgeting, and terminal publication only after successful persistence with
write rejection propagated. See the repository Core contract freeze candidate.

Cooperative cancellation cannot stop blocking/never-settling or detached work;
capacity follows observed returned promises. V1 aliases and trusted-host/plugin
assumptions remain. Persistence can commit then reject, events are best effort,
and no rollback/replay/retry/outbox guarantee is added. No broader platform or
Node qualification is claimed beyond Linux x64 / Node 24.18.1.

Exact remaining release blockers:

1. Real maintainer decisions for each G1–G7 at its current anchor/source/context,
   retaining G7's reasoning-only rationale. Every new human field is unsigned.
2. Individual acceptance/rejection of all thirteen incoming controls at their
   exact hashes, plus authorization of the four proposed governance-control edits.
3. Explicit acceptance of support scope and the documented compatibility deltas.
4. Review the final signed adoption diff and authorize its normal trusted-branch
   adoption together with the matching implementation. Candidate approvals cannot
   authorize themselves; never substitute a base to make this report green.
5. After authorization/adoption, rerun the full functional/package and complete
   governance tests on the exact adopted artifact and archive its provenance.
   The original-base quality report must still retain review-required status;
   later trust requires a legitimately adopted base, not a changed comparison
   for this task.

No confirmed runtime defect remains open from this investigation. The historical
machine-level delay is not retrospectively observable, but the invalid fixture
timing assumption is reproduced and corrected with unchanged runtime semantics.
Engineering work stops here at the maintainer governance authorization boundary.
