---
layout: core
title: Customer onboarding across systems
description: Explore a concrete multi-system automation architecture with Veil Core.
---
# One workflow. Several systems.

A customer request often crosses identity, eligibility, account and notification systems. Veil supplies the execution boundary: declared operations, input validation, dependency scheduling, policy decisions and recorded job outcomes. Your application supplies the integrations and business rules.

{% include core-dag.html %}

<div class="capability-detail"><div><small>APPLICATION DECISION</small><strong>Collect approval</strong><p>Your host authenticates the decision maker and protects the approval record.</p></div><div><small>SEPARATE GOVERNED ACTION</small><strong>Request account creation</strong><p>A new plan requests the write. Your authorizer checks the trusted approval before allowing the account capability.</p></div></div>

The two checks can overlap under a host concurrency bound. The summary depends on both. Account creation is a separate application decision: approval collection, identity verification and the account API remain application-owned. This is an illustrative pattern, not a customer deployment or shipped connector.

## Watch a real Core trace

The [execution demonstration](execution.html) records two simulated business checks and a dependent summary running through Core 1.1.0. It creates no real account and contacts no external service.

## Adapt the pattern

| Application | Capability composition | Application responsibilities |
| --- | --- | --- |
| Administrative processing | Read records, validate inputs, prepare a permitted update | Accounting rules, credentials, reconciliation |
| Operational tooling | Inspect environments, request a scoped action | Environment identity, network confinement, incident response |
| AI-assisted operations | Convert a proposal into a plan, validate and authorize each step | Model evaluation, trusted identity, approvals |
| Multi-agent experiments | Multiple proposers submit plans through the same runtime contract | Coordination, model selection, isolation of hostile code |

## Define the failure path

A failed graph step stops new dispatch and skips dependants. Already-started external work may remain unsettled. A host deadline is cooperative and does not roll back completed effects. Optional SQLite recovery reports interruption and uncertainty without replaying actions.

[Review production responsibilities](../getting-started/production.html) · [Build a capability](../guides/build-a-capability.html) · [Explore the full capability map](capabilities.html)
