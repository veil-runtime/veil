# @veil-runtime/capabilities-object-storage

Four operations use a host-supplied object store provider scoped to one
host-selected bucket. The module never receives credentials in a plan. The host
owns provider construction and authorization. The bucket name appears only in
factory configuration and is not an input field.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createObjectStorageModule } = require('@veil-runtime/capabilities-object-storage');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createObjectStorageModule({ bucket: 'reports', provider: hostScopedProvider }));
```

The provider implements `get`, `put`, `delete` and `list` for that bucket. Text
is bounded to 200000 UTF-16 code units and keys to 512 characters; a real
provider must also bound bytes and enforce bucket scope. Keys are normalized
relative slash paths. Reads return `{ found, content }`; missing objects return
`{ found: false, content: '' }`. Writes and deletes are uncertain after a
transport failure or cancellation. No retries or rollback are implied.

`npm test` qualifies an in-memory provider only. AWS, Azure and Google Cloud
compatibility, service authorization and network behavior remain unverified.
The provider runs as trusted in-process code; package separation is not a
sandbox. Catalogue entries describe behavior but do not grant authorization.
