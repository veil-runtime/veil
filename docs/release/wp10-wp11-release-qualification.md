# WP-01 through WP-10 expansion qualification for WP-11

Status: **local implementation candidate, not release readiness**. This record
reviews the expansion through WP-10 after reconciling the adopted WP-08/WP-09
baseline `838460ca7f55256cee43d2ad4950c51ad2436983` and the WP-10/WP-11
integration merge.
WP-06/WP-07, WP-08/WP-09 and WP-10/WP-11 remain distinct integration boundaries.
The trusted governance comparison base is `838460ca7f55256cee43d2ad4950c51ad2436983`.
WP-10/WP-11 governance adoption, hosted review and release authorization remain
outstanding. This record does not authorize publication or claim a release.

## Implemented and locally checked

| Area | Evidence and scope |
| --- | --- |
| Public API and package | Sole package-root export, ESM/CommonJS and declaration consumers, repeat-pack equality and installed SQLite reopen are checked by `tools/verify-package.mjs`. WP-10 adds type-only exports for existing Job filters, event types, effect claims and recovery records; it adds no store, registry, provider or validator value export. |
| Governance and authority | `ExecutionPlan` still enters `OperatorRuntime`; each capability passes admission, schema validation and authorization. Planners and MCP do not grant authority. Review `test/plan-admission.test.ts`, `test/plan-validator.test.ts`, `test/execution-contract.test.ts` and `test/modern-mcp.test.ts`. |
| Canonical schemas and security | Registration compiles the canonical input/output contract and rejects unsupported/unsafe schema structures; runtime and MCP discovery use its projection. `test/canonical-capability-schema.test.ts`, `test/governed-value-limits.test.ts` and `test/governed-value-v2.test.ts` cover the bounded V2 value domain. |
| Budgets and cancellation | Host signal, deadline, plan size, active submission and graph concurrency limits are covered by `test/execution-supervision.test.ts`, `test/execution-capacity.test.ts` and `test/execution-graph-runtime.test.ts`. Cancellation is cooperative and cannot undo effects. |
| Runtime isolation and lifecycle | Isolated registry, Job store and event bus, unsubscribe and dispose behavior are covered by `test/runtime-state-ownership.test.ts` and `test/memory-event-bus.test.ts`. Shared state remains process-global by option. |
| Durability, recovery and idempotency | Optional isolated SQLite checkpoints and host key reservation are covered by `test/durable-execution.test.ts` and `test/sqlite-job-store.test.ts`. Recovery reports observed invoking/settled receipts without replay. A key prevents duplicate dispatch in one database, not duplicate remote effects. |
| Graphs and concurrent settlement | Graph validation, bounded independent work, dependency skip/failure behavior, serialized Job transitions and uncertain outcomes are covered by `test/execution-graph.test.ts` and `test/execution-graph-runtime.test.ts`. |
| MCP and disclosure | Explicit inbound tool selection remains governed; WP-09 descriptor resources are opt-in, bounded, read-only snapshots. Both inbound revisions now use a shared safe error projection with machine codes; `test/mcp-error-safety.test.ts` covers secret-bearing provider, denial, validation and internal failures. `test/modern-mcp.test.ts`, `test/mcp-stdio.test.ts`, `test/outbound-mcp.test.ts` and `test/introspection-mcp.test.ts` cover compatibility. Resource templates/prompts remain deferred. |
| SDK and observability | The packed consumer compiles the WP-10 type exports and opt-in `subscribeLifecycle()` contract. `examples/sdk-observability.mjs` runs with the package root. The versioned lifecycle channel correlates run, submission, Job, step and recovery phases without widening the legacy closed event union. `test/lifecycle-observability.test.ts` covers correlation, isolation, graph skips, cancellation, actual work settlement and recovery; `docs/reference/runtime-events.md` states delivery limits. |
| Dependency and package integrity | The full package gate audits the installed production dependency tree and verifies repeated tarball bytes. Local `npm ci --offline` reported zero vulnerabilities. This is local dependency evidence, not an independent published-artifact check. |

## Host responsibilities and limits

- Hosts own caller authentication, authorization policy, credential handling,
  transport security, external service scope and redaction before forwarding
  events, Job fields, errors or logs. Goals, step IDs, provider errors and deny
  reasons can contain sensitive text. Legacy Job/event payloads are unchanged;
  the opt-in lifecycle channel carries no input, output, caller or policy data.
  There is no untrusted telemetry sink. The inbound MCP projection no longer
  forwards raw error text, but successful tool results are still intentionally
  capability output selected for client exposure by the host.
- Hosts must provide cross-process exclusive ownership for a durable database
  before reconciliation, choose accurate effect declarations, and inspect
  uncertain receipts before any manual retry. No rollback, remote transaction,
  exactly-once effect or automatic replay is claimed.
- Subscriber delivery is best effort and asynchronous. The opt-in channel reports
  scheduling and recovery observations, but has no durable outbox or delivery
  guarantee. Use persisted Job and recovery records after interruption. Active
  promises can retain capacity indefinitely; detached middleware/provider work
  may exceed tracking. Hosts must bound subscriber count and callback cost;
  synchronous observer work can delay the JavaScript event loop.
- `maxConcurrentSteps` bounds a graph within one Job. There is no aggregate
  process/tenant budget, distributed scheduler or hard cancellation of
  noncooperative work. SQLite JSON snapshots do not round-trip every V2 value.
- Runtime isolation separates trusted instance state; it is not hostile tenant
  isolation. Capability/proxy/getter behavior and external providers remain
  trusted host concerns. MCP callers do not gain an authenticated identity from
  transport metadata alone.

## Qualification and outstanding gates

The reconciled candidate passed `npm run check` on Node 24.18.1/Linux x64 after
installing locked dependencies: 586/586 tests, typecheck, packed ESM/CommonJS consumer,
memory and SQLite reopen, byte-identical repeat pack, and installed production
audit with zero vulnerabilities. `node examples/sdk-observability.mjs` passed;
`python3 tools/verify-documentation.py` passed 412 source links/routes/fragments,
and its seven regression tests passed. Rendered Jekyll output passed with 98
pages and 15,066 local links/assets/fragments. Hosted CI for WP-08/WP-09 passed
all required jobs; WP-10/WP-11 hosted adoption remains pending.
An initial sandbox run failed six process-sensitive test files; the unchanged
command outside the restricted sandbox passed all tests. Its first elevated run
then failed package verification because this new worktree lacked a local
`node_modules/typescript/bin/tsc`; `npm ci --offline` in the restricted sandbox
failed with esbuild `spawnSync ... EPERM`, and the same install outside the
sandbox succeeded. No verification control was relaxed.

`npm run quality -- --base 838460ca7f55256cee43d2ad4950c51ad2436983` exits 2,
**review required**. The report identifies the additive SDK, lifecycle and MCP
verification controls and governance-context changes; no functional failure is
reported. Against the prior implementation base it reports source 7242→7888 physical lines (net +646), tests
7146→7952 (net +806), harness 2131→2131 (net 0), no direct dependency or
lockfile delta. Verification-control review includes the package-root barrel,
the new durable/graph/lifecycle/MCP safety tests, the package consumer, MCP/structural tests and
quality governance files from prior unadopted boundaries. Previously approved
governance contexts remain invalidated at this candidate. Findings are not
treated as approval; the manifest and comparison base are unchanged.

`npm run test:quality` outside the sandbox reports 244/245 passing. Its one
failure, `complete relevant repository parses and current individual sites
classify correctly`, expects the old exact scanner anchors for JobManager and
OperatorRuntime while the candidate yields new anchors after WP-06–WP-09.
This is a governance verification failure, not a reason to rewrite expected
anchors or approve the candidate locally. The elevated rerun on committed
`e66aa9f` confirmed the exact assertion above. Maintainer governance
review and the authorized renewal process must resolve it.

The historical Task 37 local artifact SHA in
`docs/release/v1-task37-launch-experience.md` differs from the SHA embedded in
`tools/verify-core-release.py` and the website publication runbook. Those
records refer to earlier Core v1 launch work and are not evidence for this
expansion's artifact. Before any future release claim, maintainers must
reconcile artifact provenance against the exact adopted commit and independently
verify hosted registry bytes. Current website release labels are also historical
product state, not WP-01–WP-10 hosted adoption evidence.

Remaining gates are recorded in `wp10-wp11-governance-approval-matrix.md`:
individual review of the additive SDK/lifecycle/MCP verification controls,
renewal of the changed governance context without authority expansion, hosted
WP-10/WP-11 adoption, exact artifact provenance and published-byte checks, and
target-platform performance/resource measurement. No release readiness is
asserted.
