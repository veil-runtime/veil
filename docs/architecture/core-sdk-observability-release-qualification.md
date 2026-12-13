# WP-10 and WP-11 development scope and implementation inventory

Status: authorized local development from `9df8005`; WP-08/WP-09 is an implementation candidate pending final review and governance adoption. Trusted governance base remains `dac4e0e`. This inventory precedes source edits. Keep WP-06/WP-07, WP-08/WP-09 and WP-10/WP-11 separately identifiable.

## WP-10: SDK and observability

Review public package exports and types in `src/index.ts`, `src/sdk/index.ts`, `src/runtime/operator-runtime.ts`, `src/runtime/planner/planner.ts`, `src/runtime/registry/capability.ts`, `src/runtime/registry/canonical-schema.ts`, `src/runtime/jobs/{job,job-event,job-step,durable-execution-store}.ts`, `src/runtime/events/{runtime-event,memory-event-bus}.ts`, and `src/runtime/execution/plan-admission-error.ts`. Check these against package consumer, discovery, execution, recovery and event tests before edits. The smallest intended source changes are missing safe type exports, corrections to existing SDK surface behavior, and lifecycle diagnostics that fit existing contracts. Do not export registries, stores, providers or validators from the package root. Any proposed change to locked ExecutionPlan, OperatorRuntime, Capability or public Job/result/event contracts requires an explicit maintainer architecture decision before implementation.

Investigate correlation across Job events, runtime events and durable step receipts; concurrent scheduling, unsettled work and uncertain effects; subscription ownership and cleanup; structured admission diagnostics across SDK and MCP. Keep observability best-effort, avoid sensitive inputs, credentials and authorization values, and require no external telemetry service. Preserve instance isolation, compatibility and Core independence from UI, agents and models.

Candidate tests: `test/fixtures/package-consumer`, `test/capability-introspection.test.ts`, `test/runtime-state-ownership.test.ts`, `test/memory-event-bus.test.ts`, `test/plan-admission.test.ts`, `test/durable-execution.test.ts`, `test/execution-graph-runtime.test.ts`, and MCP tests. Update `README.md`, `docs/reference`, `docs/guides` and a runnable public example only where behavior is verified.

## WP-11: comprehensive release qualification

Review WP-01 through WP-10 against public API and package compatibility, governance authority, canonical schemas and security, budgets and cancellation, runtime isolation, persistence and recovery, graphs and concurrent settlement, MCP disclosure, SDK observability, dependencies and package integrity, documentation, examples, performance and resource bounds. Inspect existing qualification evidence in `docs/release`, `docs/architecture`, package verification in `tools/verify-package.mjs`, quality policy in `tools/quality.mjs`, and existing tests. Implement confirmed defects within the approved architecture, with focused tests. Do not claim hosted adoption or release readiness while governance verification is outstanding. Do not renew approvals, alter the trusted baseline, publish or release.

Run `npm run check` and `npm run quality -- --base dac4e0e`; record exact results and quality deltas in consolidated release documentation. Keep the existing governance controls and comparison base. Separate implemented guarantees, host responsibilities, limitations and deferred features.
