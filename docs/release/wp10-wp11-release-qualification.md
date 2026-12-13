# WP-01 through WP-10 expansion qualification for WP-11

Status: **local implementation candidate, not expansion release readiness**. This
record reviews the expansion through WP-10 from WP-10/WP-11 branch base `9df8005`.
WP-06/WP-07, WP-08/WP-09 and WP-10/WP-11 remain distinct integration boundaries.
The trusted governance comparison base is `dac4e0e`; hosted adoption, final
independent review and governance verification remain outstanding. This record
does not renew approvals, authorize publication or claim a new release.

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
| MCP and disclosure | Explicit inbound tool selection remains governed; WP-09 descriptor resources are opt-in, bounded, read-only snapshots. `test/modern-mcp.test.ts`, `test/mcp-stdio.test.ts`, `test/outbound-mcp.test.ts` and `test/introspection-mcp.test.ts` exercise compatibility. Resource templates/prompts remain deferred. |
| SDK and observability | The packed consumer compiles the WP-10 type exports. `examples/sdk-observability.mjs` runs with the package root. Job ID and step ID correlate live events, retained Job events and recovery receipts; `docs/reference/runtime-events.md` states the delivery and lifecycle limits. |
| Dependency and package integrity | The full package gate audits the installed production dependency tree and verifies repeated tarball bytes. Local `npm ci --offline` reported zero vulnerabilities. This is local dependency evidence, not an independent published-artifact check. |

## Host responsibilities and limits

- Hosts own caller authentication, authorization policy, credential handling,
  transport security, external service scope and redaction before forwarding
  events, Job fields, errors or logs. Goals, step IDs, provider errors and deny
  reasons can contain sensitive text. The public event data shape has not been
  changed under the architecture lock; no untrusted telemetry sink is built in.
- Both inbound MCP adapters currently turn execution and admission errors into
  text from `Error.message` or `Job.error`. This loses structured admission issue
  codes and can disclose submitted identifiers or provider/authorizer text to an
  MCP caller. Changing that compatibility behavior and the locked public
  Job/event disclosure semantics needs an explicit maintainer architecture and
  security decision. Until then, hosts must expose only trusted capabilities to
  trusted MCP clients and keep returned error text inside that trust boundary.
- Hosts must provide cross-process exclusive ownership for a durable database
  before reconciliation, choose accurate effect declarations, and inspect
  uncertain receipts before any manual retry. No rollback, remote transaction,
  exactly-once effect or automatic replay is claimed.
- Subscriber delivery is best effort and asynchronous. There is no durable event
  outbox, delivery guarantee, scheduling event, recovery event or complete
  pre-Job planning event stream. Use persisted Job and recovery records for
  observations after interrupted execution. Active promises can retain runtime
  capacity indefinitely; detached middleware/provider work may exceed tracking.
- `maxConcurrentSteps` bounds a graph within one Job. There is no aggregate
  process/tenant budget, distributed scheduler or hard cancellation of
  noncooperative work. SQLite JSON snapshots do not round-trip every V2 value.
- Runtime isolation separates trusted instance state; it is not hostile tenant
  isolation. Capability/proxy/getter behavior and external providers remain
  trusted host concerns. MCP callers do not gain an authenticated identity from
  transport metadata alone.

## Qualification and outstanding gates

The branch passed `npm run check` on Node 24.18.1/Linux x64 after installing
locked dependencies: 575/575 tests, typecheck, packed ESM/CommonJS consumer,
memory and SQLite reopen, byte-identical repeat pack, and installed production
audit with zero vulnerabilities. `node examples/sdk-observability.mjs` passed.
An initial sandbox run failed six process-sensitive test files; the unchanged
command outside the restricted sandbox passed all tests. Its first elevated run
then failed package verification because this new worktree lacked a local
`node_modules/typescript/bin/tsc`; `npm ci --offline` in the restricted sandbox
failed with esbuild `spawnSync ... EPERM`, and the same install outside the
sandbox succeeded. No verification control was relaxed.

`npm run quality -- --base dac4e0e` exits 2, **review required**. Against that
unchanged base it reports source 7242→7700 physical lines (net +458), tests
7146→7624 (net +478), harness 2131→2131 (net 0), no direct dependency or
lockfile delta. Verification-control review includes the package-root barrel,
the new durable/graph tests, the package consumer, MCP/structural tests and
quality governance files from prior unadopted boundaries. Previously approved
governance contexts remain invalidated at this candidate. Findings are not
treated as approval; the manifest and comparison base are unchanged.

`npm run test:quality` outside the sandbox reports 244/245 passing. Its one
failure, `complete relevant repository parses and current individual sites
classify correctly`, expects the old exact scanner anchors for JobManager and
OperatorRuntime while the candidate yields new anchors after WP-06–WP-09.
This is a governance verification failure, not a reason to rewrite expected
anchors or approve the candidate locally. The first sandboxed quality test run
failed both process-spawning test files without useful individual results;
the elevated rerun isolated the exact assertion above. Maintainer governance
review and the authorized renewal process must resolve it.

The historical Task 37 local artifact SHA in
`docs/release/v1-task37-launch-experience.md` differs from the SHA embedded in
`tools/verify-core-release.py` and the website publication runbook. Those
records refer to earlier Core v1 launch work and are not evidence for this
expansion's artifact. Before any future release claim, maintainers must
reconcile artifact provenance against the exact adopted commit and independently
verify hosted registry bytes. Current website release labels are also historical
product state, not WP-01–WP-10 hosted adoption evidence.

Remaining gates: independent review of the WP-08/WP-09 and WP-10/WP-11
boundaries; governance disposition of fixed-base quality findings; hosted
adoption verification; exact artifact provenance and published-byte checks;
target-platform performance/resource measurement; and any separately authorized
decision to expand locked Job/event contracts for full planning, scheduling,
recovery and unsettled-work event coverage and to sanitize MCP error disclosure.
No release readiness is asserted.
