# Capability operation qualification matrix

Environment: Node 24.18.1 on Linux x64 and local disposable fixtures. The original 84 rows were adopted with fixed quality base `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18`; archive inspection, MySQL, Oracle, SQL Server and document reading use immutable develop base `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`. This matrix records evidence, not publication approval. The dynamic MCP adapter is listed after the 115 static official operations.

Codes: **Y** direct local or live behavior verified; **K** installed packed-consumer contract verification for that operation; **M** shared Core isolation/capacity tests plus per-operation concurrent isolated authorization checks, without a separate concurrent provider mutation test for that operation; **H** cleanup belongs to the host-supplied provider, whose lifecycle is outside this package contract; **N** genuinely inapplicable; **B** synchronous operation cannot observe an in-flight signal while blocking the event loop; **U** unverified for the indicated dimension. `Y*` verifies that denied work does not enter the provider and an approved call reaches the provider; effects after entry may be uncertain. **Y-local** means a real disposable local service was tested, not a managed provider.

Columns: S successful execution; I invalid input; O invalid output; P provider/local failure; D authorization or policy denial; T deadline; C in-flight cancellation; R resource cleanup; L late settlement; X concurrency and runtime state isolation; E external side-effect boundary; V live provider compatibility. **K** for I is a rejected invalid root plus package-specific input cases; **K** for O is a synthetic invalid result rejected by Core, not exhaustive provider-output fuzzing. **K** for D includes explicit denial and an unavailable authorizer, concurrently checked per operation by the packed consumer. **B** includes pre-entry cancellation/deadline coverage through that consumer.

| Package | Operation | Risk | Profile | S | I | O | P | D | T | C | R | L | X | E | V |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `capabilities-archive` | `archive.zip.createText` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-archive` | `archive.zip.extractText` | read | archive_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-archive` | `archive.zip.inspectText` | read | archive_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-archive` | `archive.zip.extractFiles` | write | filesystem | Y | K | K | Y | K | U | U | U | U | M | Y* | Y-local |
| `capabilities-communication` | `communication.smtp.sendText` | write | smtp | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y-local |
| `capabilities-communication` | `communication.slack.postText` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-communication` | `communication.teams.postText` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-communication` | `communication.sms.sendText` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-data` | `data.records.filterEquals` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.select` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.sort` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.deduplicate` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.groupCount` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.json.canonicalize` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.csv.parse` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.csv.generate` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.sum` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.renameField` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.filterNumberRange` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.groupSum` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.text.replace` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.json.selectPointer` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-data` | `data.records.innerJoin` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-developer` | `developer.git.branch` | read | git | Y | K | K | Y | K | B | B | Y | N | M | N | Y |
| `capabilities-developer` | `developer.git.commit` | read | git | Y | K | K | Y | K | B | B | Y | N | M | N | Y |
| `capabilities-developer` | `developer.git.status` | read | git | Y | K | K | Y | K | B | B | Y | N | M | N | Y |
| `capabilities-developer` | `developer.github.repository` | read | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-developer` | `developer.gitlab.project` | read | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-developer` | `developer.jira.issue` | read | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-developer` | `developer.github.pullRequest` | read | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-developer` | `developer.github.workflow` | read | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-developer` | `developer.github.issueCreate` | write | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-developer` | `developer.github.workflowDispatch` | write | developer | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-document` | `document.markdown.table` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.html.report` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.template.render` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.pdf.asciiText` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.pdf.readAsciiText` | read | document_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.pdf.readText` | read | document_read | Y | K | K | Y | K | U | U | U | U | M | N | N |
| `capabilities-document` | `document.xlsx.generateStrings` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.xlsx.readInlineStrings` | read | document_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.xlsx.readWorkbook` | read | document_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.docx.readText` | read | document_read | Y | K | K | Y | K | B | B | N | N | M | N | N |
| `capabilities-document` | `document.docx.extractText` | read | document_read | Y | K | K | Y | K | U | U | U | U | M | N | N |
| `capabilities-filesystem` | `file.readText` | read | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-filesystem` | `file.metadata` | read | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-filesystem` | `file.hashSha256` | read | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-filesystem` | `file.createText` | write | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-filesystem` | `file.copy` | write | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-filesystem` | `directory.list` | read | filesystem | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-http` | `http.get` | read | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.getJson` | read | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y |
| `capabilities-http` | `http.getPages` | read | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.postJson` | write | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.putJson` | write | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.patchJson` | write | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.delete` | destructive | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-http` | `http.graphqlQuery` | write | http | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | U |
| `capabilities-intelligence` | `intelligence.classify` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-intelligence` | `intelligence.extract` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-intelligence` | `intelligence.summarize` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-intelligence` | `intelligence.embed` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-intelligence` | `intelligence.retrieve` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-mysql` | `mysql.connection.validate` | read | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.tables.list` | read | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.columns.list` | read | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.rows.select` | read | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.rows.insert` | write | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.rows.batchInsert` | write | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.rows.updateByKey` | write | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-mysql` | `mysql.rows.deleteByKey` | destructive | mysql84 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-object-storage` | `object.text.get` | read | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-object-storage` | `object.text.put` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-object-storage` | `object.delete` | destructive | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-object-storage` | `object.keys.list` | read | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-oracle` | `oracle.connection.validate` | read | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.tables.list` | read | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.columns.list` | read | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.rows.select` | read | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.rows.insert` | write | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.rows.batchInsert` | write | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-oracle` | `oracle.procedures.call` | destructive | oracle-free-lite | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-operations` | `operations.health.check` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-operations` | `operations.health.batch` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-operations` | `operations.metadata.read` | read | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-operations` | `operations.diagnostic.run` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-postgres` | `postgres.tables.list` | read | postgres | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y-local |
| `capabilities-postgres` | `postgres.rows.select` | read | postgres | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y-local |
| `capabilities-postgres` | `postgres.rows.insert` | write | postgres | Y | K | K | Y | K | Y | Y | Y | Y | M | Y* | Y-local |
| `capabilities-queue` | `queue.message.send` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-queue` | `queue.message.receive` | write | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-queue` | `queue.message.acknowledge` | destructive | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-queue` | `queue.inspect` | read | host | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |
| `capabilities-security` | `security.text.redactKnownPatterns` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-security` | `security.digest.verifySha256` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-security` | `security.html.escapeText` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-security` | `security.path.validateRelative` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-sqlite` | `sqlite.tables.list` | read | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.columns.list` | read | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.rows.select` | read | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.rows.insert` | write | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.rows.batchInsert` | write | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.rows.updateByKey` | write | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlite` | `sqlite.rows.deleteByKey` | destructive | sqlite | Y | K | K | Y | K | B | B | H | N | M | Y* | Y |
| `capabilities-sqlserver` | `sqlserver.connection.validate` | read | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.tables.list` | read | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.columns.list` | read | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.rows.select` | read | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.rows.insert` | write | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.rows.batchInsert` | write | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.rows.updateByKey` | write | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-sqlserver` | `sqlserver.rows.deleteByKey` | destructive | sqlserver2022 | Y-local | K | K | Y | K | Y | Y | Y-local | Y | M | Y* | Y-local |
| `capabilities-xml` | `data.xml.parseTree` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-xml` | `data.xml.selectText` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |
| `capabilities-xml` | `data.xml.renameElement` | read | pure | Y | K | K | N | K | B | B | N | N | M | N | N |

| Package | Dynamic adapter | Risk | Profile | S | I | O | P | D | T | C | R | L | X | E | V |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `capabilities-mcp` | Host-fixed configured tool (one local fixture) | Host-declared | mcp | Y | K | K | Y | K | Y | Y | H | Y | M | Y* | U |

Qualification sources: package `test/*.test.js` suites, `tools/qualify-capabilities.mjs`, six `examples/capability-ecosystem/*.test.js` workflows, Core lifecycle and isolation tests, and the execution record. Package tests directly execute every named static operation at least once. MySQL success, metadata, mutation, rollback, denied mutation, bad-credential and pool-close cases use a disposable MySQL 8.4.13 server. SQL Server equivalents use a disposable 2022 Developer Edition 16.0.4335.5 server. Both packages' per-operation T, C and L cases use delayed host-injected providers; real driver query timeout and cancellation termination are not established. The MCP adapter is host-configured and each future tool configuration needs its own schema, risk and service qualification.

Open dispositions: **B** is a real cancellation limitation for CPU-bound, synchronous SQLite and Git work. **H** requires a host to qualify its concrete provider cleanup. **U** requires credentials or a controlled provider environment before making a live compatibility claim. **M** is shared-runtime evidence and package code review; package-specific concurrent mutations still need environment-specific verification where providers can race. The ZIP extractor accepts only the strict documented subset and has no filesystem extraction path.
