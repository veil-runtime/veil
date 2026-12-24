---
title: Runtime approvals package
description: Install, configure and use @veil-runtime/runtime-approvals.
---
# @veil-runtime/runtime-approvals

Manage operation-bound human approval lifecycles. An approval binds approver
and caller identities, job/step, operation digest, capability/risk, policy
digest and expiry. Issuance requires authenticated approver authorization and
current policy. Consumption rechecks every binding and current policy, then
atomically marks the record consumed.

An approval is a policy input, never a Core execution grant. Runtime
approvals do not replace Core authorization.

Published version: `0.1.0`. Requires Node.js 24 or newer.
The published npm README may lag this source tree until a later package
version is published.

## Install

```bash
npm install @veil-runtime/runtime-approvals@0.1.0
```

This package declares no runtime or peer dependencies. Durable deployments
typically also install `@veil-runtime/runtime-postgres@0.1.0`.

## Public exports

- `createMemoryApprovalStore()`
- `createApprovalManager({ store, authorizeApprover, policy })`
- `ApprovalStore`, `ApprovalManager`

## Issue and consume

```js
const { createApprovalManager, createMemoryApprovalStore } = require('@veil-runtime/runtime-approvals');

const manager = createApprovalManager({
  store: createMemoryApprovalStore(),
  policy: { policyDigest: 'policy-1', async evaluate() {
    return { decision: 'allow', policyDigest: 'policy-1' };
  } },
  async authorizeApprover() { return { decision: 'allow' }; },
});

const approval = await manager.issue({
  approver: { subject: 'approver' },
  caller: { subject: 'caller' },
  jobId: 'job',
  stepId: 'step',
  operationDigest: 'operation',
  capability: 'file.createText',
  risk: 'write',
  policyDigest: 'policy-1',
  expiresAt: new Date(Date.now() + 60_000).toISOString(),
});

await manager.consume({
  approvalId: approval.approvalId,
  caller: { subject: 'caller' },
  jobId: 'job',
  stepId: 'step',
  operationDigest: 'operation',
  policyDigest: 'policy-1',
});
```

`revoke(id, actor)` and `supersede(id, replacementId, actor)` require the same
trusted `authorizeApprover` host policy. Expiry, revocation, supersession and
duplicate use fail closed. Consumption rechecks expiry after policy
evaluation and again at the atomic consume boundary.

## How this fits with other runtime packages

The included memory store is a deterministic test fixture. Release profiles
need a durable store. `createPostgresApprovalStore` from
`@veil-runtime/runtime-postgres` adapts PostgreSQL persistence to this
manager. Policy composition remains a separate host input. After an approval
is consumed, Core still authorizes the capability.

## Security boundaries and limitations

The memory store does not make a durability or cross-instance claim. The host
owns reviewer identity, the approval interface and persistence. Approvals do
not authenticate callers or execute plans.
