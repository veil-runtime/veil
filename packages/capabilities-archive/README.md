# @veil-runtime/capabilities-archive

`archive.zip.createText` creates a ZIP archive from at most 100 in-memory
UTF-8 text entries. `archive.zip.extractText` reads a strict ZIP subset into
in-memory UTF-8 text entries. Both reject absolute paths, traversal, Windows
separators, duplicate names and names containing colons. Input ZIP bytes and
total uncompressed output are capped at 750000 bytes; text entries are capped
at 100000 characters. The extractor validates the footer, central and local
headers, entry layout, sizes, CRC-32 and UTF-8. DEFLATE uses Node's hard
`maxOutputLength` limit even when a ZIP lies about its uncompressed size.
DEFLATE entries also have a 1000:1 maximum declared expansion ratio.
`archive.zip.inspectText` reports entry paths, UTF-8 byte lengths and JavaScript
string lengths after the same bounded decompression and validation. It does not
inspect arbitrary binary entries or skip decompression.

Extraction accepts stored and DEFLATE entries with contiguous local records.
It rejects encryption, data descriptors, ZIP64, extra fields, symbolic links
and other non-regular Unix entries. It does not write to a filesystem. These
operations are registered explicitly through `createArchiveModule()`.

```js
const { OperatorRuntime } = require('@veil-runtime/core');
const { createArchiveModule } = require('@veil-runtime/capabilities-archive');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createArchiveModule());
```
# Filesystem extraction

`archive.zip.extractFiles` extracts bounded binary ZIP entries under a
host-configured, existing Linux root. Register it with
`createArchiveModule({ root: '/host/approved-directory' })` and pass an
existing relative `destination` directory (or `.` for the root). It accepts
at most 2 MB compressed input, 100 entries, 8 MB expanded data and 1 MB per
file. It rejects traversal, links, duplicate names, case collisions, CRC
mismatches and expansion ratios above 1000:1. New files use mode 0600 and
new directories use mode 0700; existing files are never overwritten.

The result reports created files and directories. A collision after an
earlier write returns `status: "partial"` with those paths and an error.
Preflight errors fail before any write. Cancellation or process termination
can leave effects even when Core reports an inconclusive job. The configured
root and its ancestors must be trusted; concurrent hostile renames or mount
changes are outside the Linux procfs path-containment guarantee. The host
must inspect partial results and avoid automatic retries.
