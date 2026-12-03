---
title: Core v1 contract freeze candidate
---
# Core v1 contract freeze candidate

Audited 2026-12-02 against the adopted v1 hardening and unchanged architecture
lock `v0.1.0-arch-lock`. This documents the implemented v1 surface. The package
metadata is merged as an unpublished 1.0.0 release candidate; renewed
hash-bound approval is adopted. Final release authorization remains a prerequisite. No
public API is added by the version change.

## Package and public inventory

The only supported import path is `@veil-runtime/core`. Its CommonJS build serves
both ESM named imports and CommonJS require; declarations use the same root.
The seven runtime exports are `OperatorRuntime`, `operatorRuntime`, `McpAdapter`,
`createCapability`, `LifecycleLoggingMiddleware`, `TimeoutMiddleware`, and
`isPlanAdmissionError`. The [public exports inventory](public-exports.html)
lists all exported types, including SDK definition/middleware types. The root
source and SDK barrels are the authoritative inventory; internal declaration
references do not authorize deep imports. Registries, stores, providers,
validators, strategies and admission issuers remain internal.

The manifest declares Node >=24. Actual Task 6 qualification is Node 24.18.1,
Linux x64 only. Other Node versions, architectures, Windows and macOS are not
fully qualified. Existing cross-platform filesystem CI is narrower evidence.
Native better-sqlite3 must install/load on the target; this dependency is present
even for memory mode. The package contains an inbound MCP adapter, not a stdio
CLI, HTTP host or built-in capability suite. Source-tree host commands have
separate configuration and trust requirements.

## Runtime and registration

`OperatorRuntime` owns per-instance authorizer, enabled plan versions and optional
step/capacity limits. `use(CapabilityModule)` validates all supplied names against
the manifest and global registry before committing the batch. A duplicate name
is rejected even with another version. No replace/unregister API is supported.
The manifest may declare more names than the supplied batch; it is not an
exhaustiveness check. Capability name is captured once during registration.
Trusted getters can have independent effects; atomicity covers this batch's
registry writes, not arbitrary host code. Capability objects and implementations
remain trusted host objects and should stay stable after registration.

A `Capability<TInput, TResult>` has name, version, description, risk, optional
limited field schema, and async execute(input, context?). Risk is read, write or
destructive. Metadata and schema descriptions are not authentication or a full
JSON Schema contract. `createCapability` adapts the SDK execution object and
optional middleware to this contract. Introspection returns detached metadata
in registration order without granting execution permission.

The runtime's methods are use, executePlan, run, getJob, listJobs,
listCapabilities, describeCapability and listPlanners. Planner/router/strategy
registration remains internal; exported planner types do not expose a registry.
`run` uses the configured internal router and strategy, then submits the resulting
ExecutionPlan through executePlan. Planning has no capability authority.

## ExecutionPlan semantics

Plan protocol version is independent of package semver. Exact strings 1.0 and
2.0 are implemented; only 1.0 is enabled by default. Host planVersions selects a
nonempty unique subset; plans cannot override it. Unknown/disabled versions
reject before structural capture or Job creation. No automatic fallback exists.

Plans execute nonempty dense step arrays sequentially with nonempty exact-string
IDs and capability names, unique IDs, exact optional capabilityVersion matching,
and references only to earlier steps. Capture owns the structural envelope;
getters/Proxy traps and nested input remain host-boundary concerns. Plan ID and
metadata do not grant authority. Idempotency keys are recorded, not enforced.

[V1](execution-plan-v1.html) retains shared resolved-input behavior.
[V2](execution-plan-v2.html) captures a bounded passive value domain after legacy
reference resolution, validates it, supplies a detached recursively frozen policy
view, and constructs a separate mutable capability input only after allow.
V2 does not make preceding reference traversal getter/Proxy safe or freeze results.
Its values include bigint and nonfinite numbers; SQLite JSON storage cannot
preserve the entire V2 domain. Jobs do not persist the plan semantic version;
replay/resume with V2 equivalence is unsupported.

## Authorization and failure channels

Each step resolves references and validates receiving input before authorization.
Only an explicit well-formed allow permits capability entry. Deny, malformed
policy response or policy throw fails closed. Default policy allows read risk
and denies write/destructive. Host-supplied caller subject/tenant/scopes/metadata
are copied shallowly and frozen at submission; Core does not authenticate them.
Input, risk labels and module registration cannot authenticate a caller.

Admission/capture/configuration/capacity failures reject before capability entry.
The ten structured admission issue codes and same-package direct-call predicate
are documented in [OperatorRuntime](operator-runtime.html); malformed structural
fields and unexpected capture failures remain ordinary exceptions. Planning can
reject before submission. Execution, authorization and resolution failures select
a failed Job. Returning any selected terminal Job requires persistence success;
storage errors can reject after external effects and are not admission evidence.

## Cancellation, deadlines and resources

Host signal and integer timeoutMs (0 through 2147483647) govern executePlan
scheduling and awaited authorization/capability results. The monotonic budget
begins at submission; run planning is excluded. A runtime-owned signal reaches
capability context when configured. Providers must cooperate. Zero/pre-abort
still admits a valid plan and creates a failed Job without capability entry.
Cancellation/deadline errors are Execution cancelled / Execution deadline exceeded;
they use failed status/outcome and job.failed, not the pre-existing cancelled
status literal. The first observed stop wins; later steps stay pending and late
settlements cannot revive the Job. Completed effects are never rolled back.

Storage is awaited outside interruptible waits. Abort during terminal update does
not reverse the selected outcome. Synchronous blocking and noncooperative work
prevent hard latency bounds. Optional maxPlanSteps bounds submitted array length;
maxActiveExecutions reserves per runtime through persistence and actual returned
authorizer/capability promise settlement. No queue or aggregate tenant/process
budget exists. Unsettled promises can retain capacity/logging indefinitely.
Middleware timeouts and detached provider work can hide work beyond this tracking.

## Job lifecycle and terminal persistence

The public unions retain their existing statuses/outcomes/events; not every
literal is emitted by direct plan execution. Normal execution creates a Job,
records execution.started, executes steps in order, and selects completed/success
or failed/failed. One step returns its result; multiple steps return ordered
results. Earlier completed steps retain their results on later failure.

Exactly one selected terminal event is appended without publication. One terminal
update is awaited; only success publishes that same event and returns the Job.
A rejected write propagates its original error without a second write, capability
retry, contradictory terminal publication or reclassification of completed work.
The attempted snapshot contains the selected result/execution error; it is not
attached to the public storage rejection. Prior capability events are observations
of execution, not evidence of committed terminal state. Hosts must not blindly
resubmit after rejection. A store may reject after committing; no rollback is
inferred. Crash between persistence and publication can lose notification.
Subscribers are best effort, with no outbox, retry, timeout or recovery guarantee.

## Storage and host trust

JOB_STORE is read at module initialization. Default memory mode (also the fallback
for unrecognized values) is process-local and aliases live Job objects; it is not
a durable snapshot or tenant boundary. JOB_STORE=sqlite selects the internal
SQLite store at cwd/data/operator.db. Missing parent directories are created;
initialization failure identifies the path and preserves the cause. SQLite stores
JSON snapshots: unsupported values can reject or transform and object identity is
not preserved across reload. No public store injection, close, custom database
path or migration API is promised. Hosts own working-directory permissions and
database backup/access policy. Source hosts may choose their own defaults.

Registry, Job services, event bus and storage are process-global; runtimes differ
in policy/capacity, not tenant isolation. Supported hosting assumes trusted
capability, middleware, authorizer and same-process code. Hosts own authentication,
caller provenance, transport security, redaction, filesystem/network scope and
provider credentials. Core does not sandbox hostile plugins or prevent alternate
provider I/O by trusted host code. The development HTTP host is unauthenticated.

## Compatibility risks requiring explicit review

Changing root exports/types, default version/policy, schema/reference interpretation,
shared V1 values, V2 domain/limits, emitted statuses/events, error channels,
cancellation timing, global registration/storage, or Node/native dependency support
can break hosts. Task 1 tightens malformed structural admission; Task 2 removes
partial registration on failure; Task 3 corrects string budgeting and bounds array
validation. Task 5 delays terminal publication until persistence and rejects a
transient failed completion write instead of returning a fabricated failed Job.
Hosts relying on those defects must adapt. These are explicit hardening deltas,
not new authority or an implicit approval of locked-contract changes.

Deferred: isolated runtimes, durable events/outbox, structured persistence errors,
retries/idempotency enforcement, hard cancellation, aggregate budgets, DAGs,
recovery/resume, hostile-code sandboxing and broader native platform qualification.
Any locked-contract change needs a maintainer architecture decision.
