# @veil-runtime/capabilities-queue

Four bounded queue operations for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. The host injects a trusted
provider, controls credentials and queue selection, and registers the module
explicitly. The package carries no cloud SDK or credentials.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createQueueModule } = require('@veil-runtime/capabilities-queue');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createQueueModule({ provider: hostQueueProvider,
  allowedQueues: ['approved-notifications'] }));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'send', capability: 'queue.message.send',
    input: { queue: 'approved-notifications', body: 'Synthetic message' } },
] });
```

`send` is `write`, `receive` is `write` because it may change message visibility,
`acknowledge` is `destructive`, and `inspect` is `read` only if the provider
honors that contract. The host must authorize all operations. The provider
manages any service receipt token internally; only a nonsecret message ID may
enter plans and results. Credentials stay in the provider closure. Providers
must honor `AbortSignal` where possible. Cancellation, timeouts and failures do
not undo a remote send, receive or acknowledgment. No automatic retries,
exactly-once delivery or rollback are promised. Queue names and payloads are
bounded by schemas; the host supplies approved queue names at construction.

Every operation checks the required host `allowedQueues` list before provider
invocation. This protects only this module's provider calls; the host must
still govern authorization and keep provider credentials private.

Only a controlled in-memory provider is qualified here. AWS, Azure, Google
Cloud and other external queue compatibility remains unverified.
