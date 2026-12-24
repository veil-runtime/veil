---
title: Veil developer documentation
description: Install Veil Core, execute governed capabilities and inspect jobs; explore independently versioned Veil UI.
---
# Veil developer documentation

Start with the [visual Core overview](core/overview.html), explore the [capability map](core/capabilities.html), or step through a [recorded execution](core/execution.html). Then run the [five-minute example](getting-started/five-minutes.html). [Veil UI](ui.html) is a separate, independently versioned product.

Veil Core is a governed, capability-driven execution runtime. It separates deciding what should happen from performing it. A human, application, deterministic program, or planner can produce an ExecutionPlan; Core validates and executes that plan through registered capabilities. Veil UI independently composes bounded interfaces and emits host-controlled events.

The [v1.2 developer onboarding journey](getting-started/v1.2-onboarding.html)
installs Core and an official capability package, then executes a governed
read and an authorized write. The [package directory](packages/index.html)
and [capability operation reference](reference/capability-operations.html)
cover all 19 capability packages, 8 runtime packages and 115 static
operations. The [combined v1.2 release-status guide](getting-started/v1.2-candidate.html)
records qualified profiles and limits. Core 1.2.0, the 19 capability packages
and the eight runtime packages are published on npm.

## Published products

**Core {{ site.data.core.version }}** is on [npm](https://www.npmjs.com/package/@veil-runtime/core/v/{{ site.data.core.version }}), and the [coordinated v1.2 GitHub Release](https://github.com/veil-runtime/veil/releases/tag/v1.2.0) is published with all 28 packages available. **UI 0.5.0 (Developer Preview)** is on [npm](https://www.npmjs.com/package/@veil-runtime/ui/v/0.5.0). Read the [UI guide](ui.html) for its independent interface APIs. Core needs no model or UI;
[local planning](guides/local-planning.html) is optional source-server infrastructure.
Emergence and autonomous repository-task applications are separate components.
Linux is the qualified execution platform; Windows and macOS are unqualified.
Local Ollama/Qwen planning is experimental and opt-in.

## Core v1 onboarding

{% include core-status.md %}

Follow [Core v1 onboarding](getting-started/core-v1.html) from capability registration
through ExecutionPlan submission, successful execution and failure inspection.
Read the [execution and governance contract](reference/core-v1-contract.html) and
[production considerations](getting-started/production.html).
Qualification covers Linux x64 with Node 24.18.1; Node >=24 eligibility is not
qualification of every Node release or platform.

## Explore Veil UI

[Try the Agent Monitor showcase](showcase/) to follow a deterministic simulated investigation, inspect its actual interface definition and host code, and understand the integration boundary. This pinned example runs on UI 0.4.2 without Core; the current package is v0.5.0. Start smaller in the [editable playground](playground/).

## Your learning path

1. **What is Veil?** Read the [overview](getting-started/overview.html), or start
   with the [business evaluation guide](getting-started/evaluate.html).
2. **Mental model.** Understand [the boundary between a request and permission](#the-mental-model).
3. **Run in five minutes.** Install `@veil-runtime/core@{{ site.data.core.version }}` from npm and run
   [one complete example](getting-started/five-minutes.html), without a model.
4. **Install an official package.** Follow the
   [v1.2 onboarding journey](getting-started/v1.2-onboarding.html) to register a
   capability package, observe a denied write and authorize that write.
5. **Core concepts.** Learn [plans, capabilities and authorization](concepts/reasoning-and-execution.html).
6. **Build.** [Create a capability](guides/build-a-capability.html), compose a module
   and protect write operations.
7. **Architecture.** Review [the execution lifecycle and boundaries](architecture/overview.html).
8. **API reference.** Use [the supported public exports](reference/public-exports.html)
   and the [capability operation reference](reference/capability-operations.html).

## The mental model

~~~text
Reasoning / application
          |
     ExecutionPlan
          |
    OperatorRuntime
          |
validate plan -> create job -> for each ready step (sequential or graph):
resolve prior result -> validate resolved input -> authorize -> execute capability
          |
 capability -> provider -> external system
          |
 job result, job events, runtime events
~~~

The boundary matters. A plan requests work; it is not permission. A registered capability is executable work available to the process; it is not permission either. The runtime authorizer evaluates the actual resolved input before Veil starts the capability.

## New to Veil

Start with [overview](getting-started/overview.html) and
[run Core in five minutes](getting-started/five-minutes.html). For the same example
split into TypeScript files, build a [first capability](getting-started/first-capability.html),
[plan](getting-started/first-plan.html), and [runtime](getting-started/first-runtime.html).

## Using Veil

If your application already knows the work, submit an [ExecutionPlan](concepts/execution-plans.html) to [OperatorRuntime](reference/operator-runtime.html). V1 remains the default; use the [V2 reference](reference/execution-plan-v2.html) and [migration guide](guides/migrate-to-execution-plan-v2.html) for opt-in governed receiving values. For multiple dependent operations, read [result references](concepts/result-references.html). Before allowing writes, implement [runtime-scoped authorization](guides/protect-write-actions.html).

## Understanding Veil

Read [reasoning and execution](concepts/reasoning-and-execution.html), the canonical [execution lifecycle](architecture/execution-lifecycle.html), and [trust boundaries](architecture/trust-boundaries.html). Then learn the distinct roles of [capabilities](concepts/capabilities.html), [modules](concepts/capability-modules.html), and [providers](concepts/providers.html).

## Extending Veil

The Core consumer surface is documented in [public exports](reference/public-exports.html). Build capabilities and modules; use an authorizer; create plans directly. [MCP inbound](guides/inbound-mcp.html) exposes registered work through the same governed path. Planner implementation and outbound MCP integration APIs remain internal.

## Reference and contributing

Use [ExecutionPlan V1](reference/execution-plan-v1.html), [ExecutionPlan V2](reference/execution-plan-v2.html), [authorization API](reference/authorization-api.html), [job model](reference/job-model.html), and [planner API](reference/planner-api.html). Contributors should read [development setup](contributing/development-setup.html), [testing](contributing/testing.html), [package verification](contributing/package-verification.html), and [architecture rules](contributing/architecture-rules.html).

## Current limits

Core {{ site.data.core.version }} preserves sequential execution for plans without
dependencies and also supports opt-in dependency-aware ExecutionPlan graphs.
Trusted hosts bound independent graph work with `maxConcurrentSteps`; failed or
cancelled nodes stop new dispatch and skip dependants. There are no automatic
retries, distributed scheduling, rollback or exactly-once external effects.

### Explore complete UI integrations

The [interactive integration lab](showcase/lab.html) adds three browser-local examples alongside the [Agent Monitor](showcase/) and [Backend Lab](backend-lab/): authored simulated LLM output, an operations console, and a request workflow. Each offers the live Veil UI interface, its accepted descriptor and state, the actual bundled host source, and the runtime/host boundary. Choose a scenario before generating the LLM descriptor. The examples do not contact a model or operate real infrastructure.

For a first integration, run `npm install @veil-runtime/ui`, define a built-in descriptor, validate it with `validateInterfaceDefinition`, mount with `createMountedInterface`, declare and allowlist each action, and handle emitted events in your host. The [editable playground](playground/) is the smallest starting point. The [Backend Lab](backend-lab/) shows a separate local HTTP service; GitHub Pages runs its browser simulation without a backend.
