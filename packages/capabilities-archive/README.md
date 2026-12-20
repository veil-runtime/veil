# @veil-runtime/capabilities-archive

`archive.zip.createText` creates a ZIP archive from at most 100 in-memory
UTF-8 text entries. It rejects absolute paths, traversal, Windows separators,
duplicate names and names containing colons. Total uncompressed text and
compressed output are each bounded to 750000 bytes. The operation has no
filesystem or external effect and is registered explicitly through
`createArchiveModule()`.

Extraction is not implemented. The available ZIP library exposes declared
sizes and entry attributes before extraction, but that does not establish a
hard output limit during inflation if an archive lies about its sizes. Safe
extraction also needs verified link handling and filesystem confinement.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createArchiveModule } = require('@veil-runtime/capabilities-archive');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createArchiveModule());
```
