---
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

Capabilities have names, versions, risk and optional input and output schemas. Discovery returns detached descriptors, not permission to invoke. Output validation happens after capability execution and cannot undo effects. [Capability API](../reference/capability-api.html) · [Discovery](../reference/operator-runtime.html#deterministic-capability-introspection-v020)

## Orchestrate

Plans run sequentially by default. Explicit `dependsOn` edges form a graph; independent ready steps can overlap when the host sets `maxConcurrentSteps` above one. Failure stops new dispatch and skips dependants. [Execution graphs](../architecture/core-execution-graphs-mcp-interop.html) · [Plan reference](../reference/execution-plan-v1.html)

## Govern

Admission validates plans and inputs. An authorizer decides whether each resolved operation can proceed. The default permits read risk and denies write and destructive risk; the host must authenticate callers and assign risk correctly. Host deadlines and cancellation are cooperative; noncooperative work can remain unsettled. Capacity limits are per runtime instance. [Authorization](../concepts/authorization.html) · [Runtime limits](../reference/operator-runtime.html)

## Observe

Jobs contain outcomes and step results. Opt-in lifecycle observations cover planning, admission, execution, settlement and recovery; they are best effort and are not a durable event outbox. [Events](../reference/runtime-events.html)

## Recover

An isolated runtime can opt into SQLite persistence. Trusted host reservation keys reject duplicate dispatch within that database. Reconciliation classifies interrupted and uncertain work without replaying it. Neither feature guarantees exactly-once external effects. The host owns database access, exclusive ownership and reconciliation with providers. [Durability](../reference/operator-runtime.html#optional-durable-execution-state-wp-06wp-07-development)

## Integrate

Use the SDK to define capabilities around application-owned providers. Inbound and outbound MCP integrations can expose or consume tools within the governance boundary; descriptor resources require explicit configuration. Direct plans require no model. Local planning remains experimental. [Inbound MCP](../guides/inbound-mcp.html) · [Outbound MCP](../guides/outbound-mcp.html) · [Public exports](../reference/public-exports.html)
