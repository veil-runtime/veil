---
title: ExecutionPlan v1
---
# ExecutionPlan v1

## Type shape

~~~ts
interface ExecutionPlan {
  readonly version: string;
  readonly id?: string;
  readonly goal?: string;
  readonly steps: readonly ExecutionStep[];
  readonly metadata?: Readonly<Record<string, unknown>>;
  readonly idempotencyKey?: string;
}
interface ExecutionStep {
  readonly id: string;
  readonly capability: string;
  readonly capabilityVersion?: string;
  readonly input?: unknown;
  readonly reason?: string;
  readonly idempotencyKey?: string;
  readonly dependsOn?: readonly string[];
}
~~~

ExecutionPlan V1 is the default, legacy plan protocol. Supply exactly the string
`'1.0'`. Admission rejects missing, malformed, unsupported or host-disabled
versions with `UNSUPPORTED_PLAN_VERSION` before structural capture, Job creation,
authorization or invocation. No coercion or fallback is performed. The
TypeScript field remains `string`; runtime admission enforces support.

ExecutionPlan [V2](execution-plan-v2.html) is also implemented, but only through
explicit trusted-host `planVersions` opt-in. Omitting that option remains V1-only.
A host may deliberately admit both versions; the plan version then selects
semantics for that submission. See [version admission](../architecture/execution-plan-version-admission.html).

## Properties

steps is required and must be nonempty at execution. id is accepted but not stored in the current Job model. goal is trimmed for the Job; blank/missing becomes External execution plan. metadata is accepted but not used by the job manager. idempotencyKey is recorded on the job; the step key is copied to the JobStep. Neither key currently deduplicates execution. reason is copied with the step but does not alter runtime policy.

capability must resolve to a registered capability. capabilityVersion, when present, must equal that capability's registered version exactly. input may be any value, but declared input schema fields are checked. An omitted input is treated as an empty record for input-schema validation.

In **v0.2.0**, step IDs MUST be unique within a single plan, using exact-string equality. Each ID identifies exactly one execution step in that plan. IDs may be reused across different plans. Case and whitespace differences remain distinct; validation performs no trimming, case folding, or Unicode normalization. Every occurrence after the first produces `Duplicate step ID: <id>` and rejects admission before job creation.

## Structural ownership at submission (v0.2.0)

JobManager.executePlan first reads version once and requires an enabled implemented version. For supported
plans, synchronously before the empty-plan
check, validation, job creation, or any await, Veil captures goal, the plan
idempotency key, and an independent dense steps array preserving membership and order. Missing or inherited
array entries, non-object steps, and empty/non-string IDs or capability names
reject before Job creation. Each valid step becomes a runtime-owned shallow record of id,
capability, capabilityVersion, input root binding, reason and idempotencyKey.
Admission and job materialization consume the same captured envelope. Replacing
caller steps, changing their structural fields, or assigning a different
step.input after capture cannot change submitted execution. Plan id and metadata
are not consumed by this capture; version is consumed by the preceding admission gate.

This does not make plans or inputs generally immutable. Nested input contents
remain shared: changing input.value, an array element, or a reference object's
$ref can remain visible until resolution. Exact input values validated at
admission are not guaranteed stable. Result identity and mutability are unchanged;
stored-job execution and replay are outside this boundary.

Capture reads named fields, including inherited/non-enumerable fields, and may
invoke getters or proxy traps. It does not mutate or freeze caller objects.
Null-prototype, frozen and sealed objects work with these reads. Sparse arrays
fail structural capture before Job creation; they are not compacted.
Throwing capture accessors reject before job creation. Getter/trap side effects
during capture are not isolated or atomic: this is not a hostile-JavaScript
sandbox. Each consumed field is read once, and no caller structural fields are
reread after capture. Unlike the previous step spread, named capture retains
inherited/non-enumerable consumed step fields and does not retain extra fields.
Optional captured fields may be present with undefined values.

## References and ordering

A reference object is exactly { $ref: 'steps.<earlier-step-id>.result' } with optional dot-separated result path. At the JavaScript boundary it must have exactly one own key across enumerable, nonenumerable and symbol keys: an enumerable own `$ref` data property containing a primitive string. Descriptor writability/configurability and prototype identity are irrelevant; arrays, accessors, inherited `$ref` and additional own keys do not qualify. Proxies are not rejected and their reflection traps may run. All references in objects and arrays are discovered during validation and must name an earlier declared step. Steps execute in literal list order. At execution, only prior completed job steps are eligible.

## Valid example

~~~ts
{
  version: '1.0',
  goal: 'Create then inspect',
  idempotencyKey: 'request-42',
  steps: [
    { id: 'create', capability: 'orders.create',
      capabilityVersion: '1.0.0', input: { sku: 'book', quantity: 1 } },
    { id: 'inspect', capability: 'orders.read',
      input: { id: { $ref: 'steps.create.result.id' } } },
  ],
}
~~~

## Invalid examples

A missing registered capability or mismatched capabilityVersion rejects plan admission. A reference to steps.inspect.result before inspect appears rejects because it is not earlier. { $ref: 'create.result.id' } is malformed because steps. is absent. A required string field with literal number input rejects at plan validation; a reference resolving to number rejects just before that step and never reaches authorization.

## Failure semantics and limits

Admission failure throws before job creation. After creation, a missing path, failed source, invalid resolved input, denial, authorizer error, or capability error selects a failed Job and stops following steps. Returning that Job requires terminal persistence to succeed; storage failure can reject after effects. Core supports cooperative cancellation and execution deadlines through host options. Plans without explicit dependencies remain sequential. Conditional execution, retries and plan-level idempotency enforcement are not provided. See the [v1 contract](core-v1-contract.html).

V1 does not provide ADR-0011's detached/frozen authorization view or detached
capability-entry value. Authorization and outer entry use the legacy resolved
input, so references and mutations may remain shared. Choose V2 when that
receiving-value ownership guarantee is required; see the [migration
guide](../guides/migrate-to-execution-plan-v2.html).

## Explicit execution graphs (development WP-08)

An optional `ExecutionStep.dependsOn?: readonly string[]` declares exact step-ID
prerequisites. A plan with no `dependsOn` fields keeps the historical sequential
execution path. A plan with any `dependsOn` field enters graph admission: all
IDs must exist and be unique, self and cyclic edges reject before Job creation,
and result references require an explicit dependency on their source. Forward
references are permitted when that dependency is declared. A trusted host sets
`maxConcurrentSteps` (positive safe integer, default 1) to bound simultaneously
admitted graph steps. Independent ready steps may overlap; dependants enter only
after successful recorded settlement. Failure or cancellation stops new entry;
unadmitted steps are skipped. No automatic retry or replay is introduced.

A single Job transition owner serializes step state, durable invocation and
settlement receipts, and terminal persistence. A cancelled or failed Job may
still have unsettled external capability work; its outcome is inconclusive
when effects remain uncertain. Existing host submission capacity stays held
until tracked work actually settles.
