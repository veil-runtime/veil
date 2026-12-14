---
title: Core expansion WP-02 and WP-03
---
# Core expansion: MCP and capability contracts

Status: implementation in `feature/core-capability-expansion`; no trusted-branch adoption or package release is claimed.

The WP-03 boundary discussion and development checkpoint below record the
pre-decision state. The maintainer decision in ADR-0012 governs the implemented
canonical schema contract; the combined qualification review records its current
verification and governance disposition.

## Verified protocol and migration basis

The [MCP 2026-07-28 tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) requires discoverable tool schemas and per-request metadata. The [versioning specification](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning) replaces the modern handshake with per-request version metadata and `server/discover`; legacy 2025 revisions retain `initialize`. The stable TypeScript SDK v2 line supplies `@modelcontextprotocol/server` and `@modelcontextprotocol/client`. Its [v1 to v2 guide](https://ts.sdk.modelcontextprotocol.io/v2/migration/upgrade-to-v2) calls for package and transport import migration, Standard Schema objects for tool input, and explicit protocol negotiation when a client needs the modern revision. `serveStdio` supports the modern and legacy eras on one endpoint.

## WP-02 implementation boundary

The standalone stdio host uses stable SDK v2 `serveStdio`. The internal outbound provider uses the v2 client with automatic version negotiation. The published `McpAdapter` keeps its v1 SDK type and behavior so current package consumers remain compatible. Both inbound adapters register tools from the construction-time `OperatorRuntime.listCapabilities()` snapshot and submit calls through `OperatorRuntime.executePlan()`. The local author still supplies outbound `CapabilityRisk`; remote MCP metadata grants no execution authority.

The modern tool input schema is a Zod object projected by the existing `createMcpInputSchema()` from the native `CapabilityInputField` map. There is one field contract for native, SDK-created, legacy MCP and modern MCP capabilities. Modern and legacy protocol tests cover discovery, governed invocation and stdio compatibility. The v2 package remains additional while the public v1 adapter depends on the v1 package.

## WP-03 contract decision

The current canonical public field contract is deliberately limited to `type`, `required` and `description`. `CapabilityDescriptor` advertises that limited contract; it is not full JSON Schema. `OperatorRuntime.listCapabilities()` and `describeCapability()` provide detached discovery without authorization or execution effects. The modern MCP projection retains those boundaries. Runtime plan admission remains the final validation gate, including its existing required empty-string rule; MCP input validation may reject malformed requests earlier, and its error text is not a Veil admission diagnostic.

Nested fields, value constraints, output schemas or a new public schema representation would change the locked `Capability` and descriptor contracts and would require a maintainer architecture decision before implementation. Such a decision must specify one canonical schema and validation semantics for native runtime, SDK and MCP consumers, including compatibility with existing field maps and plan admission errors. No second independent validator or provider authority is proposed.

## Governance follow-up

WP-01B remains a tracked architectural improvement to strengthen the maintainer-controlled adoption mechanism. It is not a prerequisite for WP-02 or WP-03 work. This branch must retain the original fixed-base quality findings for review and use the adopted immutable `develop` commit as its comparison base. No candidate approval may self-authorize.

## Development checkpoint — 2026-12-12

Branch `feature/core-capability-expansion` is a development checkpoint based on
`6522c44`, not an integration-ready candidate. Preserve the separate commits
`57b2e4d` (starter `cross-spawn` lockfile remediation), `6ff2aae` (MCP v2
stdio host and outbound client), and `8d09c11` (this architecture record).
WP-02 changes are confined to MCP integration, dependencies and focused tests;
the published v1 `McpAdapter`, runtime authority boundary, capability field
contract and public job/result/event contracts remain unchanged.

Verification on this branch: the restricted-sandbox `npm run check` stopped at
28/34 test files with six generic child-process `test failed` reports, without
assertion details. The same command with normal process permissions passed:
533/533 tests, typecheck, build, package/ESM/CommonJS/declaration and
memory/SQLite consumer checks, byte-identical repeat pack, and installed
production audit with zero vulnerabilities. `npm run quality -- --base 6522c44`
exited **2**. It reports source +41 net LOC, tests +65 LOC and harness 0 LOC;
`test/modern-mcp.test.ts` is a **review-required verification control**.
The seven G1–G7 Core approvals are **invalidated** because the dependency and
lockfile changes alter their approved 140-member context. Their source sites
are unchanged, but prior approval does not apply to this branch. The original
fixed-base findings must remain visible for individual maintainer review;
neither this checkpoint nor a passing functional gate renews them.

Before WP-03 implementation, obtain explicit maintainer architecture decisions
on: (1) whether to extend the locked public `Capability`/descriptor contracts;
(2) the single canonical schema representation, including nested fields, value
constraints and any output schema; (3) compatibility and migration of existing
`CapabilityInputField` maps and published SDK/MCP consumers; and (4) shared
validation semantics, error precedence and diagnostics across native plan
admission, SDK and both MCP protocol eras. Preserve `ExecutionPlan` admission
and `OperatorRuntime` governance; no independent provider authority or second
validator may be introduced by a protocol projection.

Continue WP-02 by completing negative and compatibility coverage for both MCP
eras, outbound failure and cleanup, schema/admission edge cases, and the
published v1 adapter. Qualify the exact candidate with `npm run check`, the
quality comparison against the same adopted `develop` base, governance tests,
package/consumer verification and dependency audit. Review the new test control
and each G1–G7 finding with current context and evidence before any trusted
adoption. WP-01B's maintainer-controlled governance enforcement remains
deferred as a separate work package; do not alter approval records, comparison
bases or verification controls to make this checkpoint green.
