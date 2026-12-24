---
title: Queue package
description: Install, configure and execute @veil-runtime/capabilities-queue.
---
# @veil-runtime/capabilities-queue

Send, receive, acknowledge and inspect messages through a host-provided queue provider.

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `>=1.1.0 <2`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
npm install @veil-runtime/core@1.2.0 @veil-runtime/capabilities-queue@0.1.0
```

Peer dependencies: `@veil-runtime/core` `>=1.1.0 <2`.
This package declares no additional runtime dependencies beyond its peer on Core.

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createQueueModule } = require('@veil-runtime/capabilities-queue');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createQueueModule({
  provider: hostQueueProvider,
  allowedQueues: ['approved-notifications'],
}));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'send', capability: 'queue.message.send',
    input: { queue: 'approved-notifications', body: 'Synthetic message' } },
] });
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

`createQueueModule({ provider, allowedQueues })`. The provider implements `send`, `receive`, `acknowledge` and `inspect` as declared in the package types.

Factory: `createQueueModule`.

## Operations

| Operation | Risk | Inputs | Outputs |
| --- | --- | --- | --- |
| `queue.message.send` | write | `queue`:string, `body`:string | `messageId`:string |
| `queue.message.receive` | write | `queue`:string, `maxMessages`:integer | `messages`:object[] |
| `queue.message.acknowledge` | destructive | `queue`:string, `messageId`:string | `acknowledged`:boolean |
| `queue.inspect` | read | `queue`:string | `available`:integer |

The authoritative schemas are in the package `catalogue.json` and the
[capability operation reference](../reference/capability-operations.html).

## Security boundaries and limitations

Every operation checks `allowedQueues` before provider invocation. Send and receive are write risk, acknowledge is destructive, and inspect is read only if the provider honors that contract. Only a nonsecret message ID may enter plans and results. Cancellation does not undo a remote send, receive or acknowledgment. Only a controlled in-memory provider is qualified. Cloud queue compatibility is unverified.

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.

