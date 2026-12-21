---
title: Core production considerations
---
# Core production considerations

Read the [Core v1 contract](../reference/core-v1-contract.html) before hosting
work with external effects. The qualified target is Linux x64, Node 24.18.1.
Node >=24 is the engine requirement; other Node versions, architectures,
Windows and macOS remain unqualified for full native runtime operation.

## Admission and authorization

Submit an [ExecutionPlan](../concepts/execution-plans.html) through
[OperatorRuntime](../reference/operator-runtime.html). Structural admission rejects
invalid plans before Job creation. Registration validates a complete module batch;
registration alone grants no authority. Default authorization allows read risk
and denies write/destructive operations. Configure a host authorizer before writes.
The host must authenticate callers and supply trustworthy identity and scopes.
Capabilities, middleware, authorizers and same-process code must be trusted.

## Jobs, persistence and error handling

Inspect status, outcome, step results/errors and lifecycle events; use getJob and
listJobs through the public runtime. Execution failures return failed Jobs when
terminal persistence succeeds. Admission failures reject before execution; storage
failures may reject after effects. Reconcile provider state before any retry.
Events are best-effort observations, not a durable outbox or proof of persistence.

Memory storage is process-local and aliases live objects. An isolated runtime can
opt into SQLite persistence with `persistence: { kind: 'sqlite', path }`. The host
owns directory permissions, backups, access control and exclusive ownership across
processes. `reconcileInterrupted()` classifies interrupted work and uncertain effects;
it does not replay or resume actions. SQLite JSON snapshots do not guarantee round
trips for arbitrary V1 values. There is no public custom store injection.
Native better-sqlite3 must install and load even for memory mode. See the
[durability contract](../reference/operator-runtime.html#optional-durable-execution-state-wp-06wp-07-development).

## Cancellation, deadlines and capacity

Host signal and timeoutMs govern cooperative execution. Pass the runtime signal
through providers that can cooperate. Direct execution cancellation/deadline outcomes
are failed Jobs; earlier effects are not rolled back. Synchronous blocking and
noncooperative work prevent hard latency guarantees. maxPlanSteps and
maxActiveExecutions bound work per runtime; unsettled work may retain capacity.
There is no global tenant budget or execution queue.

## Security and advanced features

The default runtime mode shares the capability registry, Job store and event bus.
An opt-in isolated runtime owns separate in-memory services but is not a tenant
security boundary. Hosts own transport security,
redaction, filesystem/network restrictions and provider credentials. Core does not
sandbox hostile code. Do not deploy the unauthenticated development HTTP host or
the laboratory Express server as production infrastructure.

ExecutionPlan 1.0 is the default; [2.0](../reference/execution-plan-v2.html) is a
trusted-host opt-in with bounded captured receiving values. Plans may opt into
dependency-aware graphs and bounded independent work with `maxConcurrentSteps`.
There are no automatic retries, distributed scheduling or exactly-once external
effect guarantees.
Local planning remains experimental. Core's inbound MCP adapter is exported;
source-tree hosts, built-in capabilities and internal planners are not the package.

[Veil UI](../ui.html) is independently versioned. Static demos use UI 0.4.2 and
simulate work without executing Core. They do not qualify integration with Core v1.
