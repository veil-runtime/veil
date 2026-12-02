# Core v1 stability and adversarial qualification

Date: 2026-12-02. Recommendation: **BLOCKED**.

This assessment covers the incoming Tasks 1–9 working tree plus the corrections
below. Comparison base remains `be9d158643209324137ec3ca8474edeb6af4db61`.
The package is still 0.6.0. The architecture lock remains unchanged. No release,
version change, approval, baseline update, governance-control edit, commit, push,
merge, tag or publication was performed. Existing working-tree work was preserved.

The final functional/package gate passes. No unresolved critical or high-severity
product defect was confirmed within the inspected supported boundaries. That is
bounded evidence, not proof of absence. Mandatory governance gates do not pass,
support and compatibility decisions remain pending, and this dirty-tree candidate
is not an immutable approved v1 release artifact.

## Assessment method and trust boundary

Direct inspection covered the public root/SDK exports, runtime options and entry
points, registry batch commit, JobManager admission/execution/terminal selection,
validator/reference/governed-value implementations, authorization, supervision,
capacity tracking, event bus, storage/logging ownership, MCP adapter/stdio host,
package verifier and consumer fixtures. Contracts were checked against the Core
freeze candidate, architecture/trust/lifecycle documents, ADRs and related tests.
One read-only discovery worker summarized contract and existing review evidence;
defect analysis, corrections and release judgment remained with the primary agent.

Trusted host code owns capabilities, policies, middleware, caller identity,
providers, process globals and database permissions. Getters/Proxies before V2
capture and V1 mutable values are not sandbox boundaries. Fault injection into
trusted services tests containment, not defense against a hostile plugin with
arbitrary process authority. Serialized malformed plans remain subject to
admission, and plans/MCP arguments cannot grant policy authority.

## Verified invariants by subsystem

| Subsystem | Enforced invariant and evidence | Limits / documentation gaps |
| --- | --- | --- |
| Registration | `use` captures names, validates the full batch and rechecks global collisions before writes. Duplicate versions/names, late undeclared entries, throwing getters and reentrant collisions leave this batch uncommitted. `atomic-registration.test.ts` passes. | Registry is process-global; registered implementations must remain stable. Manifest membership is checked, not exhaustiveness. Arbitrary getter effects are outside batch atomicity. |
| Plan admission/versioning | V1 default, V2 explicit opt-in; unknown/disabled versions reject before other capture/Job creation. Dense nonempty arrays, nonempty string IDs/names, exact unique IDs, capability versions and backward references are checked. Admission/structure/version/ownership tests pass; new hostile-root probes recover capacity. | Capture/reference traversal is not a passive-JavaScript sandbox. Without host limits, no bound on pre-capture work is promised. Sparse host version configuration gap D3 corrected below. |
| Authorization | Resolution and receiving validation precede policy. Only a valid own allow decision permits entry; rejection, malformed responses, deny and policy exceptions fail closed. Default read allow/write-destructive deny remains. V2 frozen policy view and detached capability entry are preserved. | Caller provenance/risk labels are host responsibilities. V1 shared input and pre-capture getters remain explicit limits. No hostile-policy isolation. |
| Ordering/results | Steps execute sequentially; result references target completed earlier steps with own-property traversal. One result or ordered result array propagates; later failure retains earlier completed effects/results. Contract/reference/integration tests pass. | No DAG, rollback, reference escaping or stable result identity across stores; parser edge cases are documented. |
| Cancellation/deadlines | Pre-abort/zero deadline create a failed Job without entry; first observed stop wins; late settlements cannot advance Job state. Supervision and new nonsettling-authorizer/capability probes pass. | Cooperative scheduling only; synchronous blocking and external work cannot be forcibly stopped. Planning and awaited persistence are outside interruptible execution waits. |
| Concurrency/resources | Per-runtime reservation precedes reentrant admission and remains through terminal persistence and actual tracked policy/capability settlement. Existing capacity/integration/logging tests plus D1 regressions pass. | No process/tenant aggregate budget or queue. Nonsettling promises retain capacity; detached work/middleware timeouts can hide work beyond the returned promise. Cleanup exception accounting gap D1 corrected. |
| Persistence/events | Exactly one selected terminal update precedes terminal publication/return. A rejected write cannot retry effects or fabricate a failed completion. Terminal-persistence tests and new pre-effect/commit-then-reject probes pass. | Memory aliases are not durable snapshots. Earlier events are execution observations; ambiguous commit and crash between commit/publication remain possible. No outbox/retry/recovery promise. |
| Memory/SQLite/restart | Memory jobs remain process-local; SQLite creates parents, preserves existing schema/data on reopen, rejects corrupt files and propagates missing-row/initialization errors. SQLite regressions and fresh-process package consumers pass. | JSON is lossy for parts of V2 (e.g. bigint can reject); no automatic corruption repair, replay/resume, migration or public store injection/close API. Host owns backup/access. |
| MCP | Tool calls use `executePlan`; construction-time inventory and default denial remain. Actual stdio subprocess exchanges initialize/list/read/failure/ping with only protocol frames on stdout; logging stays on stderr. D2 now propagates failed Jobs even with a pending first step. | No caller authentication propagation or packaged stdio CLI. Adapter constructs V1; a V2-only runtime rejects that version rather than silently changing policy/version. Host console/transport discipline is required. |
| Package boundary | Seven runtime root exports, ESM/CJS runtime/declarations, blocked private subpaths, contents exclusions, fresh production install and memory/SQLite process reopen pass for the exact packed bytes below. | Root-only exports are API encapsulation, not a filesystem sandbox. Native dependency/platform and dependency-range resolution remain hosting/release constraints. |

## Confirmed defects and smallest corrections

Regressions are in `test/adversarial-qualification.test.ts`. Compile with
`./node_modules/.bin/tsc --project tsconfig.test.json`, then run
`node --test .tmp/test-build/test/adversarial-qualification.test.js`.
Use `--test-name-pattern` before the test path to isolate the named reproduction.

### D1 — capacity stranded after supervision cleanup throws (medium; fixed)

Reproduction: create a runtime with `maxActiveExecutions: 1`, register a read
capability, and submit with an AbortSignal whose `removeEventListener` removes
the listener and then throws. After the rejection, submit a valid plan without
that signal. Before correction it always rejects `Active execution capacity
exceeded`, even after all capability work has settled. The same leak follows
admission rejection, pre-cancellation, and late settlement after cancellation.
Eight V1/V2 regressions failed before correction with that exact capacity error.

Violated invariant: completed submission bookkeeping must release its reservation
once actual tracked work settles, regardless of another cleanup failure.
Impact: a trusted-host listener cleanup fault permanently exhausts a runtime's
configured capacity. This is not an authorization bypass or hostile-code boundary.

Correction: nested `try/finally` in `OperatorRuntime.executePlan` guarantees
`submissionSettled` and `releaseIfSettled` run. Cleanup rejection still propagates;
pending work still retains its slot. Tests cover both immediate release and
release only after late promise settlement. No public type, status or authority
change; cleanup-error precedence is intentionally preserved.

### D2 — MCP reports a failed unstarted Job as successful null (medium; fixed)

Reproduction: subclass `OperatorRuntime`, overriding `executePlan` to forward
`timeoutMs: 0` or a pre-aborted host signal to `super.executePlan`. Register a read
capability and construct `McpAdapter` with that runtime. Connect the real SDK
client over linked in-memory transports and call the tool. The runtime returns
`status: failed`, error `Execution deadline exceeded` or `Execution cancelled`,
and its first step remains pending. Before correction MCP returned text `null`
with no `isError: true`. Both tests reproduced this exact mismatch.

Violated invariant: governed execution failure must remain a tool execution
error; an unstarted pending step does not prove success. Impact: clients can
interpret an action that never ran as successful. No unauthorized effect occurs.

Correction: the adapter checks failed Job status as well as failed step status
and falls back to `job.error`. Existing tool error shape and runtime lifecycle
remain unchanged. No new cancellation status, retry, version negotiation or
authority is introduced.

### D3 — sparse host version lists pass configuration validation (low; fixed)

Reproduction: `new OperatorRuntime({ planVersions: Array(1) })`, or a two-element
array containing `'1.0'` and a hole. Before correction both construct successfully
because `some` skips holes and Set iteration includes undefined. The first
configuration accepts no usable plan version. Regression failed with
`Missing expected exception` before correction.

Violated invariant: the configured allowlist must be a nonempty unique subset
of exact supported version strings. Impact: invalid trusted configuration is
silently accepted; it grants no unsupported-plan authority. Correction: replace
the skipping predicate with `findIndex`, which visits holes. Dense supported
configurations and the existing configuration error remain unchanged.

### D4 — broken rendered qualification evidence link (low; fixed)

Reproduction: build Jekyll and run the rendered verifier. It reports
`contributing/package-verification.html: missing target: ../release/v1-hardening-task6-review.html`.
The release evidence directory is deliberately excluded by `docs/_config.yml`.
Correction: `docs/contributing/package-verification.md` names the repository
source path and explains the exclusion. Publication configuration and historical
review content remain unchanged. Rendered verification now passes.

## Adversarial tests and limitations confirmed

The new 23-test file adds malformed/hostile roots (including revoked and throwing
Proxies), sparse version options, cleanup faults across success/rejection/abort,
late actual settlement, nonsettling policy/capability promises, create/initial
update rejection before effects, terminal commit followed by rejection, and
host-budgeted MCP cancellation/deadlines. Existing tests independently cover
reentrant/conflicting registration, malformed and duplicate steps, own-property
references, failed receiving validation, policy rejection/errors/malformed
responses, same-turn cancellation races, late success/rejection, capacity
ownership, failed logging cleanup, SQLite corruption/reopen and stdio integrity.

No rollback, hostile-plugin isolation, forced promise termination, exactly-once
external effects, durable notifications, replay/recovery, cross-store full V2
equivalence, authentication or tenant isolation was inferred or tested as a
claimed guarantee. The current implementation is reliable only within these
documented cooperative/trusted-host limits.

## Qualification results and exact failures

| Command / scope | Final result |
| --- | --- |
| `npm run check` | Exit 0: typecheck, 530/530 tests, clean build, packed consumer verification. |
| New adversarial file | 23/23 pass. Before fixes: eight D1 failures; then two D2 failures; isolated D3 test failed before its correction. |
| Focused failure/concurrency run | Exit 0, 183/183 across adversarial qualification, execution-capacity, execution-supervision, execution-integration, terminal-persistence, atomic-registration, plan-structure, sqlite-job-store, mcp-stdio and introspection-mcp compiled files. |
| `npm run test:quality` | Exit 1, 232/233. Sole failure: `complete relevant repository parses and current individual sites classify correctly`, assertion at `tools/quality-governance.test.mjs:565:10`; actual inventory has seven Core replacements beyond expected twelve UI additions. |
| `npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61` | Exit 2: seven unresolved Core sites, seven retired identities, twelve review-required controls; twelve existing UI approvals retained. 201 candidate code files parsed. |
| `npm audit --omit=dev --json` | Exit 0, zero reported production vulnerabilities. Fresh packed-consumer resolved-tree audit also passed. |
| Exact packed consumer gate | 112 files; byte-identical repeat packs; fresh ESM/CJS runtime and declarations; private exports blocked; memory and SQLite reopen pass. |
| `git diff --check` | Exit 0; no broad formatting, mode or line-ending cleanup. New report/test whitespace checked separately. |
| `python3 tools/verify-documentation.py` and verifier unit tests | Source links/routes/fragments pass; 6/6 verifier unit tests pass. |
| `jekyll build --source docs --destination /tmp/veil-v1-adversarial-site/veil --baseurl /veil --strict_front_matter` then rendered verifier | Exit 0; 94 HTML pages, 13,870 local links/assets/fragments under `/veil`. External URLs and browser accessibility were not qualified. Release evidence is excluded. |

One full final-candidate run failed 529/530: V2 `cleanup failure preserves
execution failure and releases capacity` took 1559ms against its real 1000ms
deadline; actual error `Execution deadline exceeded`, expected `primary execution
failure`. The deadline behavior is consistent with the contract, but the test is
sensitive to host scheduling/I/O load. Focused 183/183 and the subsequent unchanged
full 530/530 run passed. The earlier failure is retained in
`/tmp/veil-v1-adversarial-check-deadline-failure.log`. No assertion, timeout,
concurrency setting or gate was relaxed. This remains a test-repeatability risk,
not proof of deterministic timing under arbitrary load; any test-control change
requires separate review.

Initial sandbox attempts failed five Core child-process test workers and both
quality workers; authorized outside-sandbox reruns resolved those restrictions.
The direct audit initially failed `EAI_AGAIN registry.npmjs.org`; the authorized
network rerun passed. These failures are not acceptance evidence. Initial test
authoring also hit TypeScript rest-argument typing errors; explicit parameter
tuple types corrected them before the red/green regressions. An intermediate
rendered build reproduced D4; a temporary front-matter attempt was removed after
confirming the intentional directory exclusion.

Fixed-base quality totals include incoming work: source +292/-231 (net +61),
tests +936/-0 (net +936), harness +0/-0. This task adds 204 test physical lines;
its source delta beyond incoming Tasks 1–9 is net +5. No dependency manifest or
lockfile change was made in this task. The twelve controls are the eleven incoming
controls plus `test/adversarial-qualification.test.ts`; review is still required.

## Artifact and platform evidence

Qualified environment: Node v24.18.1, Linux x64; Jekyll 4.4.1. No other Node
version, architecture, libc, macOS or Windows native/package qualification was
performed. The existing manifest's `>=24` eligibility is broader than this evidence.

Qualified candidate: `veil-runtime-core-0.6.0.tgz`, 112 files.

```text
sha512-6QcuzFKOfaNSQkFMo6Aq5AgjJ4Ju9SPOiFw5N6rlBk89EoevPV0uveiMpHFjHRdwdi9aT7SFpfQUGkU/G6OsOQ==
sha256 e288d88a004855920e46923315fdb0eba2c7bb0523d236264291675fadd90eff
```

A retained repack in `/tmp/veil-v1-adversarial-artifacts/` was independently hashed
and asserted to match the final consumer-qualified integrity. `pack.json` retains
the package inventory. Gate logs use `/tmp/veil-v1-adversarial-` prefixes. These
are local temporary evidence, not durable release archives. The normal verifier
deletes its temporary installed consumer lock; final release provenance must
retain that resolved dependency/audit context on the adopted immutable candidate.

## Files changed and decisions still required

This task changes `src/runtime/operator-runtime.ts` (D1/D3),
`src/integrations/mcp/inbound/mcp-adapter.ts` (D2),
`docs/contributing/package-verification.md` (D4), adds
`test/adversarial-qualification.test.ts`, and adds this report. All other
working-tree changes predate this task, including Tasks 5/6 report contents.

The four protected governance files remain byte-identical to HEAD. No approval
record, baseline, checker, quality test or historical proposal was modified.
The old Task 9 preimage/context proposal is now stale for the runtime bytes and
new test membership; it must not be applied or treated as current signed review.

Maintainer decisions required before release:

1. Accept/reject the candidate public freeze and pending Tasks 1/2/3/5 compatibility
   deltas. No new public type/status/authority decision was needed for D1–D4.
2. Review the current seven Core identities and twelve control-file changes at
   current hashes, preserving the G1–G6 governed-machinery/G7 reasoning-only
   distinction. Authorize any separate protected governance adoption work and
   review its final exact diff. Candidate records cannot authorize themselves.
3. Adopt a precise platform/Node support scope and complete its native CI gates.
4. Select immutable adopted source and final release metadata under separate
   authorization, requalify its exact artifact and dependency resolution, and
   archive provenance durably. This task does not authorize a version bump.

Work stops at those maintainer decisions. Mandatory governance failures alone
exclude READY or CONDITIONAL under the requested release standard; the passing
functional gate and corrected defects do not override them.
