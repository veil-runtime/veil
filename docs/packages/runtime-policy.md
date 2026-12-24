---
title: Runtime policy package
description: Install, configure and use @veil-runtime/runtime-policy.
---
# @veil-runtime/runtime-policy

Compose deterministic, fail-closed policy results for hosted Veil
deployments. Policies are explicitly ordered and combined with deny
overrides. The result carries a version and digest for later authorization
and evidence binding.

A policy result is never an execution grant. This package has no Core,
capability, provider, persistence or transport dependency. Runtime policy
does not replace Core authorization.

Published version: `0.1.0`. Requires Node.js 24 or newer.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-policy@0.1.0
```

This package declares no runtime or peer dependencies.

## Public exports

- `createPolicyComposer(policies, options?)`
- `canonicalPolicyInput(value)`
- `policyDigest(value)`
- `PolicyInput`, `PolicyResult`, `PolicyDefinition`, `PolicyComposer`

## Compose and evaluate

```js
const { createPolicyComposer } = require('@veil-runtime/runtime-policy');

const policy = createPolicyComposer([
  { id: 'deny-writes', order: 10, async evaluate(input) {
    return input.capability?.risk === 'read'
      ? { decision: 'allow' }
      : { decision: 'deny', reason: 'write requires host authorization' };
  } },
  { id: 'allow-local', order: 20, async evaluate() {
    return { decision: 'allow' };
  } },
], { version: 'local-v1' });

const result = await policy.evaluate({
  caller: { subject: 'local-developer' },
  capability: { name: 'file.createText', risk: 'write' },
});
```

Unavailable or throwing policies fail closed with `decision: 'deny'`.
`deployment` metadata is an optional host-defined boundary input. The package
does not require or provision tenants and does not claim tenant isolation.

## How this fits with other runtime packages

`runtime-service` requires a policy composer and evaluates it before
submission. `runtime-approvals` can recheck current policy when issuing or
consuming an approval. Core still authorizes each registered capability.
A host may use the policy result as an input to its Core authorizer; the
policy package itself never calls `OperatorRuntime`.

## Security boundaries and limitations

Policy evaluation is passive. It does not execute plans, persist decisions or
authenticate callers. Invalid or unavailable policy fails closed. A later
allow from another policy does not override an earlier deny.
