# @veil-runtime/capabilities-security

Four bounded pure utilities for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. Install with Core and register
`createSecurityModule()` through `OperatorRuntime.use`. The host still controls
authorization. All operations are `read` risk and have no external effects.

`security.text.redactKnownPatterns` matches common email addresses, bearer
tokens and AWS access key identifiers. The host may pass up to 32 exact
`redactLiterals` to `createSecurityModule`; those values stay in the factory
closure and do not enter descriptors or catalogue metadata. This is not a
general secret detector. Do not put secrets in execution plans, descriptors,
logs, or ordinary results; use trusted host controls to keep them out of those
surfaces. A plan containing raw sensitive text violates that requirement even
if this operation later redacts it. Redaction cannot undo prior disclosure.
`security.html.escapeText` is for HTML text nodes; it is not
sufficient for URLs, scripts, styles or other contexts. Path validation is lexical
only and does not establish filesystem confinement. Digest verification checks
UTF-8 text bytes and returns a boolean; it does not authenticate a source.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createSecurityModule } = require('@veil-runtime/capabilities-security');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createSecurityModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'escape', capability: 'security.html.escapeText', input: { text: '<title>' } },
] });
```
