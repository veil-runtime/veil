# ADR-0012: Canonical capability schemas

**Status:** Accepted by maintainer for WP-03 (2026-12-12)

## Decision

Capability authors may declare `inputJsonSchema` and `outputJsonSchema`. These are
[JSON Schema Draft 2020-12](https://json-schema.org/draft/2020-12/schema)
documents using this explicitly supported subset:
`type` (one of object, array, string, number, integer, boolean, null),
`description`, `properties`, `required`, boolean `additionalProperties`,
`items`, `minItems`, `maxItems`, `minLength`, `maxLength`, `minimum`, `maximum`,
`enum`, and `const`. Every node has one type. The input root is an object.
`enum` and `const` accept only scalar values matching that type and cannot be
combined with numeric or string bounds.
Required names must appear in `properties`. Schema objects and arrays must be
passive JSON data: accessors, Proxies, symbols, shared objects and cycles are rejected
before compilation. Registration rejects `__proto__`, `constructor` and
`prototype` property names, nesting beyond 32 schema nodes, and schemas with
more than 512 schema nodes, 2048 total values or 65536 text characters.
Remote references, combinators, format assertions, regular expressions,
defaults, coercion, and arbitrary extension keywords are unsupported and
rejected during registration. Schemas are compiled with Ajv 8 under Draft
2020-12; registration is atomic if compilation fails. Ajv's
[Draft 2020-12 support](https://ajv.js.org/json-schema.html#draft-2020-12)
is selected explicitly rather than relying on its default draft.

The existing `inputSchema` field map remains supported with its historical
validation behavior. When both forms are present, `inputJsonSchema` controls
canonical validation and MCP discovery; the field map remains available to old
introspection consumers. Canonical schemas are detached at registration and
descriptors return fresh mutable copies. Legacy descriptors retain their exact
shape. The SDK forwards the same canonical definitions; it does not validate
independently. Both MCP adapters project the registered canonical input
document into their transport schema. Object output schemas are advertised
through MCP `outputSchema` and successful object results use
`structuredContent`; other output shapes remain available through SDK
introspection and runtime validation because MCP structured content requires
an object. Runtime validation is authoritative.

Plan admission reports a structured `INPUT_SCHEMA_MISMATCH` issue with a JSON
Pointer path. It checks non-reference portions of a plan containing result
references; the fully resolved input is checked again before authorization.
Reference syntax and ordering are also checked at admission. Invalid resolved
input never reaches authorization or a provider.

An optional output schema is checked after `execute` resolves but before the
result is recorded or a completion event is emitted. A mismatch fails the step
and job and emits `capability.failed`; the error explicitly states that external
effects may have occurred. The failure event carries `schemaIssues` with paths,
keywords and messages, never result values. The runtime does not retry or roll
back the effect.
The schema promises a JSON-compatible result; authors are responsible for
returning ordinary data because validation traverses the returned value.

Canonical input and output values are checked before Ajv traversal with fixed
limits: at most 10,000 visited values, 64 container levels, and 1,048,576 total
text characters including property names. Arrays may have at most 10,000 items.
The check rejects cycles, Proxies, accessors, non-finite numbers and executable
or otherwise non-JSON values; `undefined` remains permitted for optional
object fields to preserve existing JavaScript caller behavior. Shared
noncyclic objects remain valid and are counted at each occurrence. A limit
returns one structured schema issue with a JSON Pointer path, a specific
`maxValueNodes`, `maxValueDepth` or `maxValueText` keyword, and the bound in
the message. Input issues prevent authorization and execution; output issues
follow the existing after-effects failure semantics.

The architecture lock otherwise remains in force: planners reason, strategies
orchestrate, `ExecutionPlan` remains the execution boundary, and
`OperatorRuntime` retains authorization and supervision. Introspection grants
no authority. No provider or internal registry is exported from the root.

## Compatibility and governance

Existing field-map declarations and their consumers require no migration.
Authors can add `inputJsonSchema` incrementally and keep `inputSchema` during a
consumer transition. Canonical schema snapshots are stable after registration;
legacy mutable field-map behavior is preserved. The new optional descriptor
properties appear only for capabilities that declare them.

WP-03 changes to contracts, admission diagnostics, validation, package
dependency, MCP projection and tests require individual verification-control
review at the WP-02/WP-03 boundary. G1–G7 renewal is deferred. This decision
does not approve any changed verification anchor or relax a check.
