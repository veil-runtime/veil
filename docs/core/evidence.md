---
layout: core
title: Engineering evidence
description: Inspect Veil Core qualification, reproducible examples and explicit execution limits.
---
# Inspect the evidence

Core's execution boundary is supported by implementation, tests and release qualification. Start with the [v1.1.0 release notes](../release/v1.1.0.html), then use the [public contract](../reference/core-v1-contract.html) to evaluate your application.

| Question | Evidence |
| --- | --- |
| What was qualified? | [WP-10/WP-11 release qualification](https://github.com/veil-runtime/veil/blob/v1.1.0/docs/release/wp10-wp11-release-qualification.md) records 586 passing tests for that candidate on Linux x64, Node 24.18.1. This is historical release evidence, not a live test counter. |
| Can I reproduce an execution? | [Recorded onboarding example](execution.html) with runnable source and lifecycle data. |
| Where is authority enforced? | [Trust boundaries](../architecture/trust-boundaries.html) and [authorization](../concepts/authorization.html). |
| What can I import? | [Public exports](../reference/public-exports.html). Internal registries and providers are not package-root extension APIs. |
| How is publication checked? | [Website build and deployment](../contributing/website.html) describes artifact and rendered-site checks. |

## Explicit limits

Full native runtime qualification covers Linux x64 on Node 24.18.1. Filesystem security CI on other platforms does not establish full runtime qualification. Events are best effort. Recovery does not replay interrupted actions. Duplicate reservation does not guarantee exactly-once external side effects. The runtime provides no hostile-code sandbox, distributed scheduler, automatic retry or rollback.

Core and UI are independently versioned. UI integration compatibility must be checked separately. Local planning is experimental; Emergence is research and Sandbox is proposed.

## Open source and review

[Browse the repository](https://github.com/veil-runtime/veil) and its Apache-2.0 license. Preserve the architecture boundary when extending your application: planners reason, strategies orchestrate, PlannerRouter selects strategies, ExecutionPlan separates reasoning from execution, and OperatorRuntime governs capability execution.
