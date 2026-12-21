---
title: Execution lifecycle
---
# Execution lifecycle

This page describes the current execution path. A caller can begin with a direct
plan or ask the runtime to plan a goal. ExecutionPlan V1 is the default; V2
requires explicit trusted-host opt-in. See [V1](../reference/execution-plan-v1.html)
and [V2](../reference/execution-plan-v2.html).

## Entry points

~~~text
application ExecutionPlan -> executePlan(plan, { caller? })
goal -> run(goal, { planner?, strategy?, caller? })
     -> default PlannerRouter -> selected PlannerStrategy -> planner provider
     -> executePlan(plan, { caller? })
~~~

run fails before execution if no default router exists, a selected strategy is missing, or strategy/planner execution rejects. executePlan does not require a planner.

## Plan admission

`OperatorRuntime` passes the plan, a shallow-frozen caller snapshot and its copied
trusted-host version allowlist to the internal job manager. The manager reads the
plan version once and rejects unsupported or host-disabled versions before any
other plan field, structural capture, Job creation, authorization or invocation.

For an admitted version, before any await, the manager synchronously captures the
consumed goal/key and step structure into runtime-owned records, including each
input root binding. The captured array preserves membership, order and holes. An
empty captured step list throws. The plan validator then checks each captured
step: capability existence, supplied capability-version equality, declared
required/type fields, unique step IDs, and reference grammar/order. Invalid plans
throw before a Job is created.

## Job creation

The manager creates a Job with the trimmed captured goal or External execution plan, materializes the same captured steps as pending with creation timestamps, records the captured plan idempotency key, and stores the job. The plan's optional ID and metadata are not copied into the Job model. Job creation emits job.created; execution then changes status to executing and emits execution.started.

Caller structural mutation after capture cannot alter admission or materialization, including while job creation is pending. Nested input contents remain shared until existing resolution behavior copies/resolves them; admission does not guarantee stable exact input values. Results retain existing identity/mutability semantics. Stored-job execution and replay are outside this submission decision.

<a id="each-step-in-exact-order"></a>
## Each ready step

For sequential plans, each step enters in array order. Explicit graphs schedule
ready steps under maxConcurrentSteps and require successful declared dependencies.
The runtime finds the capability in its owning registry. A missing capability
fails the Job. It resolves completed prerequisite results recursively; graph
references can name forward dependencies. V1 then
validates the resolved input directly. V2 first performs governed capture of the
complete resolved value and validates that private captured representation. A
capture/domain or resolved-input validation error fails the step before
authorization.

The runtime next calls the configured `ExecutionAuthorizer` with Job/step IDs,
capability name/version/risk, input, and caller. V1 supplies the legacy resolved
input. V2 supplies a detached recursively frozen authorization copy derived from
the private capture. A deny marks the step failed, records `capability.denied`,
and fails the Job. An authorizer exception also fails the Job without a
capability-start event.

The authorization result must be a non-null, non-array object with a valid own
`decision` property. Malformed decisions fail closed. For V2, only after explicit
allow does Veil construct the detached mutable capability-entry copy. Copy failure
uses the existing failed-step/failed-Job path without marking the step running or
emitting `capability.started`. Veil then marks the step running, emits
`capability.started`, constructs execution context, and calls
`capability.execute`. V1 keeps its historical order and shared resolved input.
Declared output schemas are validated after invocation. Success records result, completion time and `capability.completed`. Any execution
error records `capability.failed` and ends the Job; later steps are not run.

The V2 receiving-value sequence is:

```text
resolution → governed capture → validation → immutable authorization copy
→ explicit allow → detached capability copy → running/start → capability entry
```

V2 guarantees stability of the authorization view and structural equivalence at
outer capability entry for the governed representation. V1 does not. Neither
version guarantees that middleware/provider operations or external effects remain
equivalent to the authorized value. See [trust boundaries](trust-boundaries.html).

## Completion

Host `signal` and `timeoutMs` options provide cooperative
supervision around authorization and capability waits. Admission is unchanged.
Scheduling and result-commit checkpoints reject observed cancellation/expiry;
late responses are observed without advancing lifecycle state. The runtime's
signal reaches capability context, while a logically terminated Job retains its
logging owner until the returned capability promise settles. See the
[transition/race table](https://github.com/veil-runtime/veil/blob/v0.6.0/docs/release/v0.6.0-phase2.md) and
[option contract](../reference/operator-runtime.html#cooperative-execution-supervision-v060-development).

On success the job outcome is success. Its result is the sole result for a one-step plan, or the ordered array of results for a multi-step plan. Execution failure selects failed outcome/status and records the error. The runtime appends exactly one selected job.completed or job.failed event, attempts terminal persistence once, then publishes that same event and returns. A rejected write propagates the storage error without publishing a terminal event, retrying execution or substituting a failed outcome for completed effects. Earlier capability observations remain valid execution observations, not proof of durable terminal state. Abort during terminal persistence cannot reverse the selected outcome. Storage can remain at its last successful snapshot; memory storage aliases live objects and is not durable. Crash between persistence and publication can lose notification.

## Boundaries and guarantees

The runtime is the public execution boundary; SDK types and helpers are listed in the [public exports](../reference/public-exports.html). Planning, job manager, registry, governed-value
machinery and event bus are internal. Tests verify version admission,
earlier-result resolution, invalid-resolved-input skipping authorization/execution,
default denial preventing starts, V2 copy-before-start ordering, and authorizer
exceptions failing closed. Sequential plans preserve array order. Explicit dependency graphs can overlap independent steps; failure stops new dispatch and skips unentered steps. See [graph execution](core-execution-graphs-mcp-interop.html).

Related: [trust boundaries](trust-boundaries.html), [plans](../reference/execution-plan-v1.html), [jobs](../concepts/jobs-and-outcomes.html).
