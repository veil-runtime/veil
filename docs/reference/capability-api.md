---
title: Capability API
---
# Capability API

A Capability has name, version, description, risk, optional inputSchema, and async execute(input, context). Use createCapability from the root SDK. See [capabilities](../concepts/capabilities.html).

`CapabilityDescriptor` (v0.2.0) is the public metadata projection:
`name: string`, `version: string`, `description: string`, `risk: CapabilityRisk`,
and `inputSchema: Record<string, CapabilityInputField>`. Runtime introspection
returns detached mutable copies, with `{}` for missing schemas; it never returns
capability implementations. See [OperatorRuntime](operator-runtime.html) for list,
exact lookup, global inventory scope and ownership semantics.

Each input field has `type: string`, `required: boolean`, and `description: string`.
Current validation supports string, number, boolean, object and array fields.
This is a limited Veil field contract, not full JSON Schema and not necessarily
the complete requirements imposed by capability code. Metadata is passive and
author-supplied. **Introspection is not authorization.** Provider readiness is not
implied by a descriptor.

# Canonical schemas (WP-03)

Capabilities may declare `inputJsonSchema` and optional `outputJsonSchema` using
the Draft 2020-12 subset in [ADR-0012](https://github.com/veil-runtime/veil/blob/dac4e0e72054722d72e91f35627ebcad02e25105/docs/adr/0012-canonical-capability-schemas.md).
The input root must be an object. For example:

```ts
inputJsonSchema: {
  type: 'object', required: ['query'], additionalProperties: false,
  properties: { query: { type: 'string', minLength: 1 } },
}
```

`inputSchema` remains the legacy field map. If both are declared, the JSON
Schema controls validation and MCP discovery. `listCapabilities()` and
`describeCapability()` include detached canonical schemas when declared.
Invalid input is rejected before authorization. Invalid output fails the job
after execution; external effects may already have occurred.
