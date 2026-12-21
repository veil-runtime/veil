---
title: Inbound MCP
---
# Inbound MCP

`McpAdapter` is a root public export. Construct it with an `OperatorRuntime` after registering modules. At construction it exposes the runtime's then-current capabilities as MCP tools. Each tool call becomes a one-step `ExecutionPlan` and calls `runtime.executePlan`; MCP does not bypass validation, authorization, jobs, or capability execution.

`npm run mcp:stdio` starts the repository stdio server with built-in capabilities. The adapter does not pass MCP caller identity into `executePlan` in v0.2.0, so an authorizer cannot identify an MCP caller through `ExecutionCaller` without an application-owned wrapper.

<a id="explicit-descriptor-resources-development-wp-09"></a>
### Explicit descriptor resources (v1.1.0)

The modern MCP adapter can register static, read-only capability descriptor
resources for an explicit `resourceCapabilities` allowlist. It accepts at most
32 capability names from the construction-time inventory, and each serialized
descriptor is limited to 65536 characters. The default resource list is empty.
The standalone stdio host accepts the trusted JSON-array environment setting
`VEIL_MCP_RESOURCE_CAPABILITIES` for the same allowlist. Resource reads return
the existing detached descriptor; they never invoke or authorize a capability.
The published compatibility adapter still exposes tools only. Resource
templates and prompts have no Veil-owned contract to project and remain deferred.

### Tool failure disclosure

Both inbound adapters use the same safe error projection. A governed tool call
that fails returns an MCP tool result with `isError: true`, a fixed client-facing
message and machine-readable `structuredContent.code`. Locally branded admission
rejections include sanitized issue codes and fixed messages, without submitted
field names or raw plan text. Denial, cancellation, deadline and capability
failure use stable codes where the runtime can classify them; unknown internal
failures use `INTERNAL_ERROR`. Provider exceptions, authorizer reasons, Job error
text, stacks, credentials and internal paths are never copied to the tool result.
The host retains its own Job diagnostics for trusted investigation.

Malformed protocol requests and transport failures remain MCP protocol errors;
the tool projection does not turn those into successful tool calls. MCP transport
metadata still does not authenticate a caller. Clients should inspect the safe
code, then ask the trusted host to examine a Job before retrying an uncertain
effect. Success results remain the capability's declared output and should be
exposed only when the capability itself is deliberately offered to that client.
