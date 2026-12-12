---
title: Core expansion WP-02 and WP-03
---
# Core expansion: MCP and capability contracts

Status: implementation in `feature/core-capability-expansion`; no trusted-branch adoption or package release is claimed.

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
