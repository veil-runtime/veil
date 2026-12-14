---
layout: docs
title: Core execution graphs and MCP interoperability
---

# Core execution graphs and MCP interoperability

Status: implemented in the v1.1.0 release candidate. The adopted WP-08/WP-09
implementation is rooted at `838460ca7f55256cee43d2ad4950c51ad2436983` and is
carried by the complete WP-01–WP-11 adoption at
`28e779ecf80a259c05a8c7e946d739db2f632e82`. This page describes the shipped
contracts and their limits.

## WP-08: execution graphs and bounded parallelism

Authorized: backward compatible plan dependencies, DAG validation with cycle detection, bounded independent step execution, deterministic dependency/failure semantics, shared budget and capacity, durable concurrent outcomes, and the existing admission, authorization, idempotency and uncertain-effect rules. Excluded: cycles, unbounded or distributed scheduling, implicit retry/replay, exactly-once external guarantees and expanded authority.

Affected public contract: `src/runtime/planner/planner.ts` (`ExecutionStep` optional dependencies), with `src/runtime/execution/plan-admission-error.ts` for admission diagnostics. Preserve existing plan versions and sequential plans. The existing optional extension authorization is confined to declared dependencies; no other public Job/result/event or capability contract changes are intended.

Affected internals: `src/runtime/jobs/job-manager.ts` owns captured plan admission, step scheduling, authorization and durable checkpoints; `src/runtime/execution/plan-validator.ts` owns graph/reference validation; `src/runtime/operator-runtime.ts` owns host concurrency limits and shared submission budget; `src/runtime/execution/execution-supervision.ts` supplies cooperative cancellation. Inspect `src/runtime/jobs/durable-execution-store.ts` and `src/providers/storage/sqlite-job-store.ts` before concurrent writes; serialize all updates to a shared Job and preserve per-step invocation receipts. `src/runtime/execution/result-reference.ts` must continue resolving only completed predecessors. `src/runtime/jobs/job-step.ts` already has a skipped state. Smallest intended changes: capture immutable dependency lists during admission; reject missing, duplicate, self and cyclic edges before Job creation; schedule ready steps up to a host limit; await active work before terminal persistence; skip descendants after failure and stop new admission after cancellation. Keep every step's existing validation and authorization path.

Relevant tests: `test/plan-validation.test.ts`, `test/operator-runtime.test.ts`, `test/execution-supervision.test.ts`, `test/durable-execution.test.ts`, and any plan admission tests discovered by search. Add focused graph tests for ordering, bounded overlap, rejection, failure propagation, cancellation and durable concurrent receipts. Update plan and runtime reference docs for actual behavior.

## WP-09: extended MCP interoperability

Authorized: evaluate resources, resource templates and prompts where they map naturally to existing contracts, plus justified discovery and lifecycle support, canonical schema consistency, provenance and cancellation. Excluded: protocol authority, implicit capability exposure, unverified identity, agent/model abstractions and feature-completeness transports.

Affected adapters: `src/integrations/mcp/inbound/modern-mcp-adapter.ts` (v2) and `src/integrations/mcp/inbound/mcp-adapter.ts` (published compatibility adapter); outbound scope is `src/integrations/mcp/outbound/mcp-provider.ts` and `mcp-capability.ts`. Tests: `test/modern-mcp.test.ts`, `test/mcp-stdio.test.ts`, `test/outbound-mcp.test.ts`, and `test/introspection-mcp.test.ts`. Read `docs/adr/0006-public-mcp-adapter.md`, `docs/adr/ADR-001-mcp-interoperability.md`, and canonical schema code before edits. Smallest intended change: add only resource/prompt projections backed by an existing Veil contract and route any execution through `OperatorRuntime`; preserve current tools and transport provenance. If no natural contract exists, document the evaluation and do not invent a second authority or expose capabilities implicitly.

Combined governance renewal is deferred to a coherent implementation boundary. The fixed trusted comparison base remains `dac4e0e`; no candidate approval is treated as adoption.

## Runtime behavior

The dependency validator rejects malformed, missing, duplicate, self and cyclic
edges during admission. `JobManager` captures the admitted graph, and
`OperatorRuntime` schedules ready steps under the host's bounded concurrency
limit. Independent steps may overlap; dependants wait for their prerequisites.
Failures skip dependants and stop new admission, while cancellation and late
external work retain the existing supervision and uncertain-effect semantics.
Durable per-step receipts and terminal settlement remain owned by the runtime.

MCP interoperability remains a projection of existing Veil contracts. Opt-in
descriptor resources and safe error projection support modern and compatibility
adapters without granting protocol authority or exposing provider internals.
Capability discovery is descriptive only; execution still routes through the
existing runtime boundary. There is no implicit capability exposure, identity
verification, retry, rollback, exactly-once external-effect or distributed
scheduling guarantee.

Verification at `eeff31f`: `npm run typecheck` passed. `npm run check` in the restricted sandbox failed with six generic child-process test-file failures; the identical command outside that sandbox passed 563/563 tests, typecheck, package and installed-consumer checks, repeat-pack integrity, and production audit with zero vulnerabilities. `npm run quality -- --base dac4e0e` exited 2, review required: the new graph test is a verification control requiring review, and pre-adoption WP-06/WP-07 governance context remains invalidated against the fixed trusted base. No approval or trusted baseline was changed.

The next source boundary is intentionally paused until the concurrent Job mutation and durable checkpoint order have a deterministic design. The current JobManager mutates one Job and persists one snapshot per step; parallel branches would otherwise race in memory and SQLite, potentially overwriting receipts or selecting a terminal state while another external effect is unsettled. The internal graph validator is not an accepted plan feature yet.

## Maintainer architecture decision — concurrent state ownership

A single Job transition owner serializes all step state changes, durable receipt writes, and terminal selection. Capability invocations may run concurrently within a trusted host limit, but report outcomes to that owner; they never mutate or persist a shared Job independently. Full graph validation precedes Job creation. Dependencies become ready only after successful settlement and recorded transitions. Cancellation, deadlines and failure stop new dispatch. Unsettled external work retains capacity and is reported with uncertainty; no automatic replay is permitted. Preserve legacy sequential plans and their ordering. The optional plan dependency extension is expressly authorized, without changing capability authority or the public Job/result/event contracts.

## Maintainer architecture decision — MCP mapping

Resource exposure may project only existing explicitly exposed, bounded capability metadata or canonical schemas, with the same visibility and no execution authority. Resource templates and prompts remain deferred if no Veil-owned source maps naturally. Improve only applicable discovery and lifecycle behavior within the current transport and caller provenance boundary.

## WP-09 descriptor resource implementation

The v2 inbound adapter optionally accepts `resourceCapabilities`, an explicit list of at most 32 names from its construction-time capability inventory. Each selected name registers one static `veil://capabilities/` JSON resource containing the same detached `CapabilityDescriptor` returned by runtime discovery. The descriptor is limited to 65536 JSON characters. Reads neither invoke nor authorize a capability and cannot claim a caller identity. Without the option the resource inventory is empty. Existing tool inventory, v1 adapter, transports and execution governance are unchanged. Templates and prompts have no natural Veil contract source and remain deferred.

## WP-08 scheduler development checkpoint (superseded by integrated boundary)

A bounded internal graph scheduler now overlaps independent callbacks, waits for declared prerequisites, and stops new callback admission after failure or a failed supervision checkpoint. It returns completed, failed and skipped indices in declared order. It is not yet connected to `JobManager`: doing so requires moving each callback's validation/authorization, durable invocation and settlement receipts, event publication and terminal selection behind the authorized single transition owner. Until that integration is complete, existing plans retain their sequential behavior and no graph capability is exposed.

Verification at `b090b75`: `npm run check` passed outside the restricted sandbox, including 566/566 tests, typecheck and installed package checks. `npm run quality -- --base dac4e0e` exited 2, review required. Compared with that fixed trusted base, source is net +382 physical lines, tests net +264, harness net 0; the graph and modern MCP tests require review, alongside pre-adoption WP-06/WP-07 governance findings. This does not renew governance or qualify integration.

## Integrated development boundary

Graph plans now extend `ExecutionStep` with optional `dependsOn` and use the
existing `JobManager` step body. Legacy plans retain its sequential loop. The
bounded scheduler invokes the same step body for ready graph nodes, while one
serialized transition queue owns Job mutation, event insertion, invocation and
settlement checkpoint writes. Dependants wait for recorded successful
settlement. Cancellation, deadline and failure stop new scheduling; tracked
external work retains host capacity after logical termination. A missing
settlement receipt or unsettled capability yields an inconclusive failure, and
recovery never replays effects. `maxConcurrentSteps` is a trusted host limit.

For MCP, [the TypeScript SDK resource guide](https://ts.sdk.modelcontextprotocol.io/v2/servers/resources)
identifies fixed-URI registration and URI-echoing read contents; the adapter
uses that path for bounded descriptor snapshots. The 2026-07-28 response cache
hints default to private/immediately stale in the SDK, consistent with the
conservative disclosure boundary. Both 2025 and 2026 protocol tests read the
opt-in descriptor. The descriptor is an existing discovery projection, not a
new identity claim or execution grant. No resource template or prompt has a
Veil-owned source, so neither is registered.

## Local qualification of integrated candidate

`npm run check` passed on the integrated candidate: 575/575 tests, typecheck,
package and installed-consumer verification, byte-identical repeat pack and
production audit with zero vulnerabilities. `npm run quality -- --base dac4e0e`
exited 2, review required. Source is net +455 physical lines, tests net +453,
harness net 0 against the unchanged trusted base. The new graph runtime test
and changed graph, MCP and structural tests require verification-control review.
Pre-adoption WP-06/WP-07 governance context remains invalidated. No approval
renewal, hosted adoption or integration qualification is claimed.
