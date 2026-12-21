---
layout: core
title: Veil Core
description: Governed execution for connected automation.
---
# Build connected work with confidence

Veil Core is a model-independent runtime for executing application-defined work. It takes a structured plan, validates its steps, applies your policy and records the outcome. Use it to coordinate existing systems without giving every workflow its own execution machinery.

{% include core-architecture.html %}

Your application defines operations, supplies trusted identity and authorization policy, and owns credentials and external effects. Capabilities connect the runtime to work; registration alone grants no permission.

## Understand → Explore → Build

<div class="core-grid">
<a class="core-card" href="{{ '/getting-started/evaluate.html' | relative_url }}"><small>01 / UNDERSTAND</small><strong>Find the right boundary</strong><span>Evaluate a workflow with the system owner.</span></a>
<a class="core-card" href="{{ '/core/capabilities.html' | relative_url }}"><small>02 / EXPLORE</small><strong>Explore capabilities</strong><span>Discover orchestration, control and integration.</span></a>
<a class="core-card" href="{{ '/getting-started/five-minutes.html' | relative_url }}"><small>03 / BUILD</small><strong>Run your first plan</strong><span>Execute a capability without a model or backend.</span></a>
</div>

## Automation across systems

Consider onboarding a customer. Independent checks can run under a host-defined concurrency limit. A dependent account operation starts only after its declared prerequisites succeed, and only if policy permits it.

{% include core-dag.html %}

This is an illustrative integration, not a shipped connector. The application implements checks, authentication, approvals and system APIs. [Explore the onboarding pattern](onboarding.html) · [Step through a recorded execution](execution.html) · [Explore the architecture](../architecture/overview.html) or [evaluate a workflow](../getting-started/evaluate.html).

## Fit Core into the stack you already have

| Existing layer | How Core fits |
| --- | --- |
| Agent or reasoning framework | Produces a proposal or plan. Core governs capability execution; changing models does not change the plan boundary. |
| Application workflow | Submits known steps directly. Core supplies admission, dependency scheduling, authorization and outcomes. It does not provide a distributed scheduler, retries or a human approval inbox. |
| Direct tool integration | Becomes an application-owned capability/provider. Multiple workflows can reuse its declared contract through the same runtime path. |

## Choose your next step

Business stakeholders can [evaluate a bounded workflow](../getting-started/evaluate.html).
Architects can inspect [trust boundaries](../architecture/trust-boundaries.html).
Software engineers can [run the first example](../getting-started/five-minutes.html).
AI and automation engineers can explore [MCP integration](../guides/inbound-mcp.html)
and the [recorded graph](execution.html). Researchers can review
[experimental local planning](../guides/local-planning.html) while keeping the
released execution contract separate from research.
