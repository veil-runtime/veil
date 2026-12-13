# WP-08 and WP-09 development scope and implementation inventory

Status: authorized local development from `682f8bc`; WP-06/WP-07 hosted adoption remains pending. Trusted governance base: `dac4e0e`. This document records the file inventory and smallest intended edits before source changes.

## WP-08: execution graphs and bounded parallelism

Authorized: backward compatible plan dependencies, DAG validation with cycle detection, bounded independent step execution, deterministic dependency/failure semantics, shared budget and capacity, durable concurrent outcomes, and the existing admission, authorization, idempotency and uncertain-effect rules. Excluded: cycles, unbounded or distributed scheduling, implicit retry/replay, exactly-once external guarantees and expanded authority.

Affected public contract: `src/runtime/planner/planner.ts` (`ExecutionStep` optional dependencies), with `src/runtime/execution/plan-admission-error.ts` for admission diagnostics. Preserve existing plan versions and sequential plans. The existing optional extension authorization is confined to declared dependencies; no other public Job/result/event or capability contract changes are intended.

Affected internals: `src/runtime/jobs/job-manager.ts` owns captured plan admission, step scheduling, authorization and durable checkpoints; `src/runtime/execution/plan-validator.ts` owns graph/reference validation; `src/runtime/operator-runtime.ts` owns host concurrency limits and shared submission budget; `src/runtime/execution/execution-supervision.ts` supplies cooperative cancellation. Inspect `src/runtime/jobs/durable-execution-store.ts` and `src/providers/storage/sqlite-job-store.ts` before concurrent writes; serialize all updates to a shared Job and preserve per-step invocation receipts. `src/runtime/execution/result-reference.ts` must continue resolving only completed predecessors. `src/runtime/jobs/job-step.ts` already has a skipped state. Smallest intended changes: capture immutable dependency lists during admission; reject missing, duplicate, self and cyclic edges before Job creation; schedule ready steps up to a host limit; await active work before terminal persistence; skip descendants after failure and stop new admission after cancellation. Keep every step's existing validation and authorization path.

Relevant tests: `test/plan-validation.test.ts`, `test/operator-runtime.test.ts`, `test/execution-supervision.test.ts`, `test/durable-execution.test.ts`, and any plan admission tests discovered by search. Add focused graph tests for ordering, bounded overlap, rejection, failure propagation, cancellation and durable concurrent receipts. Update plan and runtime reference docs for actual behavior.

## WP-09: extended MCP interoperability

Authorized: evaluate resources, resource templates and prompts where they map naturally to existing contracts, plus justified discovery and lifecycle support, canonical schema consistency, provenance and cancellation. Excluded: protocol authority, implicit capability exposure, unverified identity, agent/model abstractions and feature-completeness transports.

Affected adapters: `src/integrations/mcp/inbound/modern-mcp-adapter.ts` (v2) and `src/integrations/mcp/inbound/mcp-adapter.ts` (published compatibility adapter); outbound scope is `src/integrations/mcp/outbound/mcp-provider.ts` and `mcp-capability.ts`. Tests: `test/modern-mcp.test.ts`, `test/mcp-stdio.test.ts`, `test/outbound-mcp.test.ts`, and `test/introspection-mcp.test.ts`. Read `docs/adr/0006-public-mcp-adapter.md`, `docs/adr/ADR-001-mcp-interoperability.md`, and canonical schema code before edits. Smallest intended change: add only resource/prompt projections backed by an existing Veil contract and route any execution through `OperatorRuntime`; preserve current tools and transport provenance. If no natural contract exists, document the evaluation and do not invent a second authority or expose capabilities implicitly.

Combined governance renewal is deferred to a coherent implementation boundary. The fixed trusted comparison base remains `dac4e0e`; no candidate approval is treated as adoption.

## Local development checkpoint

An internal, side effect free dependency validator now detects malformed, missing, duplicate, self and cyclic dependencies, including forward declared edges. It is intentionally not wired into plan admission yet: the current sequential executor cannot safely execute arbitrary forward dependencies, and accepting them would create misleading behavior. No public plan shape or execution behavior changed at this checkpoint. Scheduling and concurrent durability remain the next WP-08 implementation boundary.

WP-09 inventory found no existing Veil resource or prompt contract to project. Capability discovery is a tool inventory, and planners are internal reasoning components; treating either as an MCP resource or prompt would implicitly expose authority or invent a protocol-specific abstraction. The existing v1 and v2 tool adapters and outbound provider remain the compatibility baseline. Any future resource/prompt implementation needs a concrete Veil-owned, non-executing source or a separately authorized contract decision.
