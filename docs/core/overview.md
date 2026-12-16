---
title: Veil Core
description: Governed execution for connected automation.
---
# Build connected work with confidence

Veil Core is a model-independent runtime for executing application-defined work. It takes a structured plan, validates its steps, applies your policy and records the outcome. Use it to coordinate existing systems without giving every workflow its own execution machinery.

<div class="core-flow" aria-label="Application requests enter an execution plan, then the runtime governs capabilities that interact with systems">
<span>People · workflows · models</span><b aria-hidden="true">→</b><span>ExecutionPlan</span><b aria-hidden="true">→</b><span class="core-focus">OperatorRuntime<br><small>validate · authorize · execute</small></span><b aria-hidden="true">→</b><span>Capabilities</span><b aria-hidden="true">→</b><span>Your systems</span>
</div>

Your application defines operations, supplies trusted identity and authorization policy, and owns credentials and external effects. Capabilities connect the runtime to work; registration alone grants no permission.

## Understand → Explore → Build

<div class="core-grid">
<a class="core-card" href="{{ '/getting-started/evaluate.html' | relative_url }}"><small>01 / UNDERSTAND</small><strong>Find the right boundary</strong><span>Evaluate a workflow with the system owner.</span></a>
<a class="core-card" href="{{ '/core/capabilities.html' | relative_url }}"><small>02 / EXPLORE</small><strong>Explore capabilities</strong><span>Discover orchestration, control and integration.</span></a>
<a class="core-card" href="{{ '/getting-started/five-minutes.html' | relative_url }}"><small>03 / BUILD</small><strong>Run your first plan</strong><span>Execute a capability without a model or backend.</span></a>
</div>

## Automation across systems

Consider onboarding a customer. Independent checks can run under a host-defined concurrency limit. A dependent account operation starts only after its declared prerequisites succeed, and only if policy permits it.

<div class="core-graph" aria-label="Identity and eligibility checks lead to an authorized account operation">
<span>Identity check</span><span>Eligibility check</span><b aria-hidden="true">↓</b><strong>Authorize account action</strong><b aria-hidden="true">↓</b><span>Record outcome</span>
</div>

This is an illustrative integration, not a shipped connector. The application implements checks, authentication, approvals and system APIs. [Explore the onboarding pattern](onboarding.html) · [Step through a recorded execution](execution.html) · [Explore the architecture](../architecture/overview.html) or [evaluate a workflow](../getting-started/evaluate.html).
