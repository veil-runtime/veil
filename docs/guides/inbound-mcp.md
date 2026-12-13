---
title: Inbound MCP
---
# Inbound MCP

`McpAdapter` is a root public export. Construct it with an `OperatorRuntime` after registering modules. At construction it exposes the runtime's then-current capabilities as MCP tools. Each tool call becomes a one-step `ExecutionPlan` and calls `runtime.executePlan`; MCP does not bypass validation, authorization, jobs, or capability execution.

`npm run mcp:stdio` starts the repository stdio server with built-in capabilities. The adapter does not pass MCP caller identity into `executePlan` in v0.2.0, so an authorizer cannot identify an MCP caller through `ExecutionCaller` without an application-owned wrapper.

### Explicit descriptor resources (development WP-09)

The modern MCP adapter can register static, read-only capability descriptor
resources for an explicit `resourceCapabilities` allowlist. It accepts at most
32 capability names from the construction-time inventory, and each serialized
descriptor is limited to 65536 characters. The default resource list is empty.
The standalone stdio host accepts the trusted JSON-array environment setting
`VEIL_MCP_RESOURCE_CAPABILITIES` for the same allowlist. Resource reads return
the existing detached descriptor; they never invoke or authorize a capability.
The published compatibility adapter still exposes tools only. Resource
templates and prompts have no Veil-owned contract to project and remain deferred.
