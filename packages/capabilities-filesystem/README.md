# @veil-runtime/capabilities-filesystem

Confined Linux file operations for Veil Core `>=1.1.0 <2`, including the 1.2.0 candidate. The host supplies an absolute,
existing, real directory; the configured root and its ancestors are trusted.
Linux procfs must be mounted. This package is trusted in-process code, not a
hostile-code sandbox. It rejects traversal, symbolic links and hard-linked files,
and bounds each file to 200000 bytes. Concurrent edits by another process and
host mount changes are outside its guarantee.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createFilesystemModule } = require('@veil-runtime/capabilities-filesystem');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createFilesystemModule({ root: '/host/approved-directory' }));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'read', capability: 'file.readText', input: { path: 'report.txt' } },
] });
```

The host must authorize reads and writes. `directory.list` returns at most 1000
sorted entry names and kinds from a confined real directory; it may report a
link's name but does not follow it. Path `.` lists the configured root. Other
operations still reject `.`, `..`, absolute paths and directory symlinks. `file.copy` reads a bounded regular source
and creates a new destination with mode 0600. `file.createText` also creates a
new file and never overwrites an existing path. A write can have occurred
if the operation reports a late failure; no automatic retry is safe. Cancellation
is checked before I/O and between bounded reads. Catalogue metadata is passive;
it does not grant execution permission.

Move and archive operations are deferred. The current path model cannot safely
promise atomic source identity for a concurrent rename, and archive extraction
needs separate traversal, link and decompression limits.
