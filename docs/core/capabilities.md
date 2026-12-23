---
layout: core
title: Explore Core capabilities
description: Discover Veil Core execution, governance, durability and integration capabilities.
---
# Explore Core capabilities

A capability describes a named operation. An execution plan connects capabilities into work, and the runtime applies the host's boundaries before invoking them. The host owns identity, credentials, policy and external systems.

<div class="core-grid">
<a class="core-card" href="#define"><small>01 / DEFINE</small><strong>Capabilities & schemas</strong><span>Describe, discover and validate work.</span></a>
<a class="core-card" href="#orchestrate"><small>02 / ORCHESTRATE</small><strong>Plans & graphs</strong><span>Connect steps and bound concurrency.</span></a>
<a class="core-card" href="#govern"><small>03 / GOVERN</small><strong>Policy & supervision</strong><span>Control entry and execution budgets.</span></a>
<a class="core-card" href="#observe"><small>04 / OBSERVE</small><strong>Jobs & lifecycle</strong><span>Inspect outcomes and observations.</span></a>
<a class="core-card" href="#recover"><small>05 / RECOVER</small><strong>Durable state</strong><span>Classify interrupted work.</span></a>
<a class="core-card" href="#integrate"><small>06 / INTEGRATE</small><strong>MCP & SDK</strong><span>Connect systems and request sources.</span></a>
</div>

## Define

<div class="capability-detail"><div><small>SELF-DESCRIBING CONTRACT</small><strong>orders.read · v1</strong><p>Name + description + risk + declared schemas. Discovery exposes metadata without invoking the operation.</p></div><div><small>APPLICATION IMPLEMENTATION</small><strong>Capability → provider → API</strong><p>Your capability and provider own business logic, transport, credentials and integration behavior.</p></div></div>

Capabilities have names, versions, risk and optional input and output schemas. Discovery returns detached descriptors, not permission to invoke. Output validation happens after capability execution and cannot undo effects. [Capability API](../reference/capability-api.html) · [Discovery](../reference/operator-runtime.html#deterministic-capability-introspection-v020)

## Orchestrate

{% include core-dag.html %}

Plans run sequentially by default. Explicit `dependsOn` edges form a graph; independent ready steps can overlap when the host sets `maxConcurrentSteps` above one. Failure stops new dispatch and skips dependants. [Execution graphs](../architecture/core-execution-graphs-mcp-interop.html) · [Plan reference](../reference/execution-plan-v1.html)

## Govern

<ol class="phase-track"><li><strong>Admit plan</strong><span>Structure, versions and declared input</span></li><li><strong>Resolve & validate</strong><span>Use prerequisite results</span></li><li><strong>Authorize</strong><span>Host policy evaluates resolved input</span></li><li><strong>Invoke</strong><span>Only permitted work enters</span></li></ol>

Admission validates plans and inputs. An authorizer decides whether each resolved operation can proceed. The default permits read risk and denies write and destructive risk; the host must authenticate callers and assign risk correctly. Host deadlines and cancellation are cooperative; noncooperative work can remain unsettled. Capacity limits are per runtime instance. [Authorization](../concepts/authorization.html) · [Runtime limits](../reference/operator-runtime.html)

## Observe

Jobs contain outcomes and step results. Opt-in lifecycle observations cover planning, admission, execution, settlement and recovery; they are best effort and are not a durable event outbox. [Events](../reference/runtime-events.html)

## Recover

<ol class="phase-track"><li><strong>Checkpoint</strong><span>Persist state and invocation receipts</span></li><li><strong>Interruption</strong><span>External effects may be uncertain</span></li><li><strong>Reconcile</strong><span>Classify stored work; no replay</span></li></ol>

An isolated runtime can opt into SQLite persistence. Trusted host reservation keys reject duplicate dispatch within that database. Reconciliation classifies interrupted and uncertain work without replaying it. Neither feature guarantees exactly-once external effects. The host owns database access, exclusive ownership and reconciliation with providers. [Durability](../reference/operator-runtime.html#optional-durable-execution-state-wp-06wp-07-development)

## Integrate

Use the SDK to define capabilities around application-owned providers. Inbound and outbound MCP integrations can expose or consume tools within the governance boundary; descriptor resources require explicit configuration. Direct plans require no model. Local planning remains experimental. [Inbound MCP](../guides/inbound-mcp.html) · [Outbound MCP](../guides/outbound-mcp.html) · [Public exports](../reference/public-exports.html)


## Choose the configuration deliberately

| Feature | Configuration and boundary | Example value |
| --- | --- | --- |
| Runtime state isolation | `state: 'isolated'` owns capability, Job and event state. Default mode is shared; this is not a tenant security sandbox. | Independent application instances can register the same names. |
| Graph concurrency | `dependsOn` plus `maxConcurrentSteps`; default bound is one. | Overlap independent checks. |
| Supervision | Host `signal`, `timeoutMs`, `maxPlanSteps` and `maxActiveExecutions`. Run budgets cover planning through execution; no global queue is provided. | Bound admitted work while retaining capacity for unsettled operations. |
| Durable state and reservation | Isolated SQLite `persistence`; trusted execution-option `idempotencyKey`. Plan and step keys remain metadata. | Reject duplicate dispatch within one database. |
| Receiving values | ExecutionPlan 2.0 requires host `planVersions` opt-in. | Capture bounded receiving values before authorization. |
| Modules and middleware | SDK authoring helpers; module registration does not grant authority. | Reuse reviewed capabilities across workflows. |
| Planning and routing | Internal source-tree planners reason, strategies orchestrate and PlannerRouter selects strategies. External applications may submit plans directly. | Change reasoning sources without bypassing runtime governance. |

[Inspect release evidence](evidence.html) · [Review production responsibilities](../getting-started/production.html) · [Run the example](execution.html)

## Combined v1.2 release status

The [v1.2 capability matrix](../getting-started/v1.2-candidate.html) extends this
Core map with 19 independent capability packages and eight optional runtime
packages. It covers bounded document, spreadsheet, PDF and archive operations;
database and external-system integrations; deterministic policy and human
approval; durable persistence and recovery; signed evidence; and an authenticated
service interface. Each profile lists its limits. Core 1.2.0, the 19 capability
packages and the eight runtime packages are published on npm, completing the
28-package v1.2 release.
