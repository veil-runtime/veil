# Governed cross-package ingestion

Run from the repository root after `npm run build`:

```sh
node --test examples/capability-ecosystem/*.test.js
```

The executable example starts a local HTTP server and temporary directory. A
V2 plan reads CSV over HTTP, parses and filters records, generates CSV, creates
a confined file, then hashes it. An authorizer first denies the write; the test
proves that the file provider is not entered and no file is created. A second
plan allows the write and checks the file and hash. The host explicitly
registers three independent modules, configures the HTTP origin and filesystem
root, and owns authorization.

The notification example composes document generation with a host-injected SMS
provider. Its first run denies the state-changing send and observes zero
provider calls. The second run permits exactly one local fixture call. It sends
no real message.

The database example composes HTTP, data and SQLite packages. It uses a local
HTTP server and a temporary SQLite database. A denied transactional insertion
leaves zero rows; the authorized run inserts two rows and reads them through
the governed plan.

The optional MySQL workflow uses `VEIL_MYSQL_PORT` to connect to a disposable
loopback MySQL 8.4 server with the package's test-only credentials. A V2 plan
selects database rows, filters them through the data package, and denies or
allows a later insert. The denied run leaves the server row count unchanged.
Without that environment variable, the live workflow is skipped.

Oracle and SQL Server also have local V2 composition fixtures. They select
host-injected rows into the data package and verify that authorization blocks a
later insert before provider entry. These fixtures qualify cross-package plan
references and denial, not live database compatibility.

A bounded workbook workflow generates and reads the strict one-sheet XLSX
subset, renders the returned rows as a Markdown table, and attempts to store
the report through a host-scoped object provider. Denial prevents the storage
provider call; authorization permits one local fixture write.

The Linux archive-to-files workflow validates a strict UTF-8 ZIP in memory,
then the host submits one governed `file.createText` step per validated entry
under its trusted root. Denial creates no files. A later link collision leaves
an earlier created file visible in the Job's per-step results, so the workflow
does not claim atomic extraction or support arbitrary binary ZIP content.

The XML report example composes XML selection, HTML report generation and
host-scoped object storage. A denied storage write makes zero provider calls;
the authorized run stores escaped HTML in an in-memory fixture.

The developer workflow renders an issue body and submits fixed GitHub issue
creation and Actions dispatch operations to a local HTTP server. Denied writes
produce zero outbound requests; the authorized run sends two local requests.
