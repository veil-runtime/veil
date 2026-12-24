---
title: Capability operation reference
description: Catalogue-backed reference for Veil v1.2 capability operations.
---
# Capability operation reference

This reference is generated from `docs/release/capability-ecosystem/catalogue.json`.
The published v1.2 ecosystem contains **19 capability packages**, **115 static operations** and **1 dynamic MCP adapter**.

Catalogue metadata describes contracts. It does not register or authorize a capability.
Install the package, configure the host provider, register the module with `OperatorRuntime`,
and supply an authorizer before write or destructive operations.

Optional fields are marked with `?`. Input and output names come from the package catalogue.
See each package guide for configuration, provider requirements and limitations.

Regenerate with `python3 tools/render-capability-reference.py`.
Validate with `python3 tools/verify-capability-docs.py`.

## @veil-runtime/capabilities-archive

Package guide: [capabilities-archive](../packages/capabilities-archive.html) · npm: [@veil-runtime/capabilities-archive](https://www.npmjs.com/package/@veil-runtime/capabilities-archive/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=in-memory ZIP creation and extraction; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `archive.zip.createText` | read | `entries`:object[] | `zipBase64`:string | none | safe |
| `archive.zip.extractText` | read | `zipBase64`:string | `entries`:object[] | none | safe |
| `archive.zip.inspectText` | read | `zipBase64`:string | `entries`:object[] | none | safe |
| `archive.zip.extractFiles` | write | `zipBase64`:string, `destination`:string | `status`:string, `createdFiles`:string[], `createdDirectories`:string[], `error`:string | creates files and directories | unsafe |

### `archive.zip.createText`

Create a bounded ZIP from plain text entries.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `entries`:object[]
- Outputs: `zipBase64`:string
- Effects: none
- Replay safety: safe

### `archive.zip.extractText`

Extract bounded UTF-8 text entries from a strict ZIP subset.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `zipBase64`:string
- Outputs: `entries`:object[]
- Effects: none
- Replay safety: safe

### `archive.zip.inspectText`

List validated UTF-8 text entries and their decoded sizes from a strict ZIP subset.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `zipBase64`:string
- Outputs: `entries`:object[]
- Effects: none
- Replay safety: safe

### `archive.zip.extractFiles`

Extract bounded ZIP files into a configured Linux root without overwriting.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `zipBase64`:string, `destination`:string
- Outputs: `status`:string, `createdFiles`:string[], `createdDirectories`:string[], `error`:string
- Effects: creates files and directories
- Replay safety: unsafe

## @veil-runtime/capabilities-communication

Package guide: [capabilities-communication](../packages/capabilities-communication.html) · npm: [@veil-runtime/capabilities-communication](https://www.npmjs.com/package/@veil-runtime/capabilities-communication/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=SMTP local server only; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `communication.smtp.sendText` | write | `to`:string, `subject`:string, `text`:string | `accepted`:boolean | possible remote message | unsafe |
| `communication.slack.postText` | write | `destination`:string, `text`:string | `accepted`:boolean | possible remote message | unsafe |
| `communication.teams.postText` | write | `destination`:string, `text`:string | `accepted`:boolean | possible remote message | unsafe |
| `communication.sms.sendText` | write | `destination`:string, `text`:string | `accepted`:boolean | possible remote message | unsafe |

### `communication.smtp.sendText`

Send bounded plain text through host SMTP transport.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `to`:string, `subject`:string, `text`:string
- Outputs: `accepted`:boolean
- Effects: possible remote message
- Replay safety: unsafe

### `communication.slack.postText`

Post bounded text through a host Slack provider.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `destination`:string, `text`:string
- Outputs: `accepted`:boolean
- Effects: possible remote message
- Replay safety: unsafe

### `communication.teams.postText`

Post bounded text through a host Teams provider.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `destination`:string, `text`:string
- Outputs: `accepted`:boolean
- Effects: possible remote message
- Replay safety: unsafe

### `communication.sms.sendText`

Send bounded text through a host SMS provider.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `destination`:string, `text`:string
- Outputs: `accepted`:boolean
- Effects: possible remote message
- Replay safety: unsafe

## @veil-runtime/capabilities-data

Package guide: [capabilities-data](../packages/capabilities-data.html) · npm: [@veil-runtime/capabilities-data](https://www.npmjs.com/package/@veil-runtime/capabilities-data/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=not applicable; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `data.records.filterEquals` | read | `records`:object[], `field`:string, `value`:string | `records`:object[] | none | safe |
| `data.records.select` | read | `records`:object[], `fields`:string[] | `records`:object[] | none | safe |
| `data.records.sort` | read | `records`:object[], `field`:string, `direction`:string | `records`:object[] | none | safe |
| `data.records.deduplicate` | read | `records`:object[], `field`:string | `records`:object[] | none | safe |
| `data.records.groupCount` | read | `records`:object[], `field`:string | `groups`:object[] | none | safe |
| `data.json.canonicalize` | read | `json`:string | `json`:string | none | safe |
| `data.csv.parse` | read | `csv`:string | `records`:object[] | none | safe |
| `data.csv.generate` | read | `records`:object[], `fields`:string[] | `csv`:string | none | safe |
| `data.records.sum` | read | `records`:object[], `field`:string | `sum`:number, `count`:integer | none | safe |
| `data.records.renameField` | read | `records`:object[], `from`:string, `to`:string | `records`:object[] | none | safe |
| `data.records.filterNumberRange` | read | `records`:object[], `field`:string, `minimum`:number, `maximum`:number | `records`:object[] | none | safe |
| `data.records.groupSum` | read | `records`:object[], `groupField`:string, `numberField`:string | `groups`:object[] | none | safe |
| `data.text.replace` | read | `text`:string, `search`:string, `replacement`:string | `text`:string | none | safe |
| `data.json.selectPointer` | read | `json`:string, `pointer`:string | `json`:string | none | safe |
| `data.records.innerJoin` | read | `left`:object[], `right`:object[], `leftKey`:string, `rightKey`:string, `rightPrefix`:string | `records`:object[] | none | safe |

### `data.records.filterEquals`

Keep records whose own field equals a string value.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string, `value`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.select`

Project named own fields from records.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `fields`:string[]
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.sort`

Stably sort records by one string or finite numeric field.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string, `direction`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.deduplicate`

Keep the first record for each scalar field value.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.groupCount`

Count records by a string field in first-seen order.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string
- Outputs: `groups`:object[]
- Effects: none
- Replay safety: safe

### `data.json.canonicalize`

Parse JSON and emit deterministically ordered object keys.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `json`:string
- Outputs: `json`:string
- Effects: none
- Replay safety: safe

### `data.csv.parse`

Parse header-based RFC 4180 style CSV into string records.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `csv`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.csv.generate`

Generate CSV with explicit ordered columns from string records.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `fields`:string[]
- Outputs: `csv`:string
- Effects: none
- Replay safety: safe

### `data.records.sum`

Sum a finite numeric field across records.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string
- Outputs: `sum`:number, `count`:integer
- Effects: none
- Replay safety: safe

### `data.records.renameField`

Rename one own field without overwriting a target field.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `from`:string, `to`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.filterNumberRange`

Keep records whose finite numeric field lies in an inclusive range.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `field`:string, `minimum`:number, `maximum`:number
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

### `data.records.groupSum`

Sum a numeric field for each string group in first-seen order.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `records`:object[], `groupField`:string, `numberField`:string
- Outputs: `groups`:object[]
- Effects: none
- Replay safety: safe

### `data.text.replace`

Replace all literal occurrences of a string.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `text`:string, `search`:string, `replacement`:string
- Outputs: `text`:string
- Effects: none
- Replay safety: safe

### `data.json.selectPointer`

Select a JSON value using an RFC 6901 pointer and return JSON text.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `json`:string, `pointer`:string
- Outputs: `json`:string
- Effects: none
- Replay safety: safe

### `data.records.innerJoin`

Join records on equal scalar keys with prefixed right fields.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `left`:object[], `right`:object[], `leftKey`:string, `rightKey`:string, `rightPrefix`:string
- Outputs: `records`:object[]
- Effects: none
- Replay safety: safe

## @veil-runtime/capabilities-developer

Package guide: [capabilities-developer](../packages/capabilities-developer.html) · npm: [@veil-runtime/capabilities-developer](https://www.npmjs.com/package/@veil-runtime/capabilities-developer/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=temporary Git repository and local HTTP server; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `developer.git.branch` | read | (no fields) | `branch`:string | none | safe |
| `developer.git.commit` | read | (no fields) | `hash`:string, `subject`:string, `author`:string, `authoredAt`:string | none | safe |
| `developer.git.status` | read | (no fields) | `entries`:string[] | none | safe |
| `developer.github.repository` | read | `owner`:string, `repository`:string | `name`:string, `fullName`:string, `defaultBranch`:string | remote read | safe |
| `developer.gitlab.project` | read | `project`:string | `name`:string, `path`:string, `defaultBranch`:string | remote read | safe |
| `developer.jira.issue` | read | `key`:string | `key`:string, `summary`:string, `status`:string | remote read | safe |
| `developer.github.pullRequest` | read | `owner`:string, `repository`:string, `number`:integer | `number`:integer, `title`:string, `state`:string, `url`:string | remote read | safe |
| `developer.github.workflow` | read | `owner`:string, `repository`:string, `workflow`:string | `id`:integer, `name`:string, `state`:string | remote read | safe |
| `developer.github.issueCreate` | write | `owner`:string, `repository`:string, `title`:string, `body`:string | `number`:integer, `url`:string | possible remote mutation | unsafe |
| `developer.github.workflowDispatch` | write | `owner`:string, `repository`:string, `workflow`:string, `ref`:string | `accepted`:boolean | possible remote mutation | unsafe |

### `developer.git.branch`

Read current branch from a host-selected repository.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `branch`:string
- Effects: none
- Replay safety: safe

### `developer.git.commit`

Read current commit metadata from a host-selected repository.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `hash`:string, `subject`:string, `author`:string, `authoredAt`:string
- Effects: none
- Replay safety: safe

### `developer.git.status`

Read bounded worktree status from a host-selected repository.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `entries`:string[]
- Effects: none
- Replay safety: safe

### `developer.github.repository`

Read GitHub repository metadata.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `owner`:string, `repository`:string
- Outputs: `name`:string, `fullName`:string, `defaultBranch`:string
- Effects: remote read
- Replay safety: safe

### `developer.gitlab.project`

Read GitLab project metadata.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `project`:string
- Outputs: `name`:string, `path`:string, `defaultBranch`:string
- Effects: remote read
- Replay safety: safe

### `developer.jira.issue`

Read Jira issue summary and status.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `key`:string
- Outputs: `key`:string, `summary`:string, `status`:string
- Effects: remote read
- Replay safety: safe

### `developer.github.pullRequest`

Read one GitHub pull request.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `owner`:string, `repository`:string, `number`:integer
- Outputs: `number`:integer, `title`:string, `state`:string, `url`:string
- Effects: remote read
- Replay safety: safe

### `developer.github.workflow`

Read one GitHub Actions workflow.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `owner`:string, `repository`:string, `workflow`:string
- Outputs: `id`:integer, `name`:string, `state`:string
- Effects: remote read
- Replay safety: safe

### `developer.github.issueCreate`

Create a GitHub issue in a host authorized repository.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `owner`:string, `repository`:string, `title`:string, `body`:string
- Outputs: `number`:integer, `url`:string
- Effects: possible remote mutation
- Replay safety: unsafe

### `developer.github.workflowDispatch`

Dispatch one host authorized GitHub Actions workflow.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `owner`:string, `repository`:string, `workflow`:string, `ref`:string
- Outputs: `accepted`:boolean
- Effects: possible remote mutation
- Replay safety: unsafe

## @veil-runtime/capabilities-document

Package guide: [capabilities-document](../packages/capabilities-document.html) · npm: [@veil-runtime/capabilities-document](https://www.npmjs.com/package/@veil-runtime/capabilities-document/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=not applicable; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `document.markdown.table` | read | `headers`:string[], `rows`:array[] | `markdown`:string | none | safe |
| `document.html.report` | read | `title`:string, `sections`:object[] | `html`:string | none | safe |
| `document.template.render` | read | `template`:string, `variables`:object | `text`:string | none | safe |
| `document.pdf.asciiText` | read | `lines`:string[] | `pdfBase64`:string | none | safe |
| `document.pdf.readAsciiText` | read | `pdfBase64`:string | `lines`:string[] | none | safe |
| `document.pdf.readText` | read | `pdfBase64`:string | `pages`:string[] | none | safe |
| `document.xlsx.generateStrings` | read | `headers`:string[], `rows`:array[] | `xlsxBase64`:string | none | safe |
| `document.xlsx.readInlineStrings` | read | `xlsxBase64`:string | `sheetName`:string, `headers`:string[], `rows`:array[] | none | safe |
| `document.xlsx.readWorkbook` | read | `xlsxBase64`:string | `sheets`:object[] | none | safe |
| `document.docx.readText` | read | `docxBase64`:string | `blocks`:object[] | none | safe |
| `document.docx.extractText` | read | `docxBase64`:string | `text`:string | none | safe |

### `document.markdown.table`

Render a bounded Markdown table with escaped cells.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `headers`:string[], `rows`:array[]
- Outputs: `markdown`:string
- Effects: none
- Replay safety: safe

### `document.html.report`

Render a standalone HTML report from plain text sections.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `title`:string, `sections`:object[]
- Outputs: `html`:string
- Effects: none
- Replay safety: safe

### `document.template.render`

Replace named literal placeholders with escaped-free plain text values.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `template`:string, `variables`:object
- Outputs: `text`:string
- Effects: none
- Replay safety: safe

### `document.pdf.asciiText`

Generate one-page PDF from bounded printable ASCII lines.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `lines`:string[]
- Outputs: `pdfBase64`:string
- Effects: none
- Replay safety: safe

### `document.pdf.readAsciiText`

Read text only from the exact bounded one-page ASCII PDF subset.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `pdfBase64`:string
- Outputs: `lines`:string[]
- Effects: none
- Replay safety: safe

### `document.pdf.readText`

Extract bounded native text from PDF pages in an isolated parser worker.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `pdfBase64`:string
- Outputs: `pages`:string[]
- Effects: none
- Replay safety: safe

### `document.xlsx.generateStrings`

Generate a one-sheet XLSX workbook of bounded string cells.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `headers`:string[], `rows`:array[]
- Outputs: `xlsxBase64`:string
- Effects: none
- Replay safety: safe

### `document.xlsx.readInlineStrings`

Read a bounded one-sheet XLSX subset with dense inline-string cells only.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `xlsxBase64`:string
- Outputs: `sheetName`:string, `headers`:string[], `rows`:array[]
- Effects: none
- Replay safety: safe

### `document.xlsx.readWorkbook`

Read bounded XLSX worksheets with ordinary cell values.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `xlsxBase64`:string
- Outputs: `sheets`:object[]
- Effects: none
- Replay safety: safe

### `document.docx.readText`

Read plain paragraphs, headings and tables from a strict bounded DOCX subset.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `docxBase64`:string
- Outputs: `blocks`:object[]
- Effects: none
- Replay safety: safe

### `document.docx.extractText`

Extract bounded plain text from an ordinary DOCX in an isolated parser worker.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `docxBase64`:string
- Outputs: `text`:string
- Effects: none
- Replay safety: safe

## @veil-runtime/capabilities-filesystem

Package guide: [capabilities-filesystem](../packages/capabilities-filesystem.html) · npm: [@veil-runtime/capabilities-filesystem](https://www.npmjs.com/package/@veil-runtime/capabilities-filesystem/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=Linux temporary filesystem; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `file.readText` | read | `path`:string | `content`:string | none | safe |
| `file.metadata` | read | `path`:string | `size`:integer, `modifiedMs`:number | none | safe |
| `file.hashSha256` | read | `path`:string | `sha256`:string | none | safe |
| `file.createText` | write | `path`:string, `content`:string | `bytesWritten`:integer | creates file | unsafe |
| `file.copy` | write | `source`:string, `destination`:string | `bytesCopied`:integer | creates file | unsafe |
| `directory.list` | read | `path`:string | `entries`:object[] | none | safe |

### `file.readText`

Read a confined UTF-8 file up to 200000 bytes.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `path`:string
- Outputs: `content`:string
- Effects: none
- Replay safety: safe

### `file.metadata`

Read confined file size and modification time.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `path`:string
- Outputs: `size`:integer, `modifiedMs`:number
- Effects: none
- Replay safety: safe

### `file.hashSha256`

Hash a confined file with SHA-256.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `path`:string
- Outputs: `sha256`:string
- Effects: none
- Replay safety: safe

### `file.createText`

Create a new confined UTF-8 file without replacing an existing path.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `path`:string, `content`:string
- Outputs: `bytesWritten`:integer
- Effects: creates file
- Replay safety: unsafe

### `file.copy`

Copy a confined regular file to a new confined path.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `source`:string, `destination`:string
- Outputs: `bytesCopied`:integer
- Effects: creates file
- Replay safety: unsafe

### `directory.list`

List at most 1000 entries in a confined directory. Use path "." for the configured root.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `path`:string
- Outputs: `entries`:object[]
- Effects: none
- Replay safety: safe

## @veil-runtime/capabilities-http

Package guide: [capabilities-http](../packages/capabilities-http.html) · npm: [@veil-runtime/capabilities-http](https://www.npmjs.com/package/@veil-runtime/capabilities-http/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=local HTTP server; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `http.get` | read | `url`:string | `status`:integer, `body`:string | remote read | safe |
| `http.getJson` | read | `url`:string | `status`:integer, `body`:string | remote read | safe |
| `http.getPages` | read | `url`:string, `startPage`:integer, `maxPages`:integer | `pages`:string[] | bounded remote reads | safe |
| `http.postJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string | possible remote mutation | unsafe |
| `http.putJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string | possible remote mutation | unsafe |
| `http.patchJson` | write | `url`:string, `json`:string | `status`:integer, `body`:string | possible remote mutation | unsafe |
| `http.delete` | destructive | `url`:string | `status`:integer, `body`:string | possible remote mutation | unsafe |
| `http.graphqlQuery` | write | `url`:string, `query`:string | `status`:integer, `body`:string | possible remote mutation | unsafe |

### `http.get`

Read an approved HTTP URL.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `url`:string
- Outputs: `status`:integer, `body`:string
- Effects: remote read
- Replay safety: safe

### `http.getJson`

Read and validate a JSON response from an approved URL.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `url`:string
- Outputs: `status`:integer, `body`:string
- Effects: remote read
- Replay safety: safe

### `http.getPages`

Read bounded array pages using a page query parameter.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `url`:string, `startPage`:integer, `maxPages`:integer
- Outputs: `pages`:string[]
- Effects: bounded remote reads
- Replay safety: safe

### `http.postJson`

POST JSON to an approved HTTP URL.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `url`:string, `json`:string
- Outputs: `status`:integer, `body`:string
- Effects: possible remote mutation
- Replay safety: unsafe

### `http.putJson`

PUT JSON to an approved HTTP URL.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `url`:string, `json`:string
- Outputs: `status`:integer, `body`:string
- Effects: possible remote mutation
- Replay safety: unsafe

### `http.patchJson`

PATCH JSON at an approved HTTP URL.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `url`:string, `json`:string
- Outputs: `status`:integer, `body`:string
- Effects: possible remote mutation
- Replay safety: unsafe

### `http.delete`

DELETE an approved HTTP URL.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `url`:string
- Outputs: `status`:integer, `body`:string
- Effects: possible remote mutation
- Replay safety: unsafe

### `http.graphqlQuery`

Submit a GraphQL document to an approved endpoint; POST may have effects.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `url`:string, `query`:string
- Outputs: `status`:integer, `body`:string
- Effects: possible remote mutation
- Replay safety: unsafe

## @veil-runtime/capabilities-intelligence

Package guide: [capabilities-intelligence](../packages/capabilities-intelligence.html) · npm: [@veil-runtime/capabilities-intelligence](https://www.npmjs.com/package/@veil-runtime/capabilities-intelligence/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=deterministic provider fixtures; localIntegration=not applicable; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `intelligence.classify` | write | `text`:string, `labels`:string[] | `label`:string, `confidence`:number | provider-dependent model invocation | unsafe |
| `intelligence.extract` | write | `text`:string, `fields`:string[] | `values`:object | provider-dependent model invocation | unsafe |
| `intelligence.summarize` | write | `text`:string, `maxLength`:integer | `summary`:string | provider-dependent model invocation | unsafe |
| `intelligence.embed` | write | `text`:string | `vector`:number[] | provider-dependent model invocation | unsafe |
| `intelligence.retrieve` | write | `query`:string, `limit`:integer | `matches`:object[] | provider-dependent retrieval | unsafe |

### `intelligence.classify`

Classify text among host supplied labels.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `text`:string, `labels`:string[]
- Outputs: `label`:string, `confidence`:number
- Effects: provider-dependent model invocation
- Replay safety: unsafe

### `intelligence.extract`

Extract named string fields from text.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `text`:string, `fields`:string[]
- Outputs: `values`:object
- Effects: provider-dependent model invocation
- Replay safety: unsafe

### `intelligence.summarize`

Summarize bounded text.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `text`:string, `maxLength`:integer
- Outputs: `summary`:string
- Effects: provider-dependent model invocation
- Replay safety: unsafe

### `intelligence.embed`

Generate a bounded numeric embedding.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `text`:string
- Outputs: `vector`:number[]
- Effects: provider-dependent model invocation
- Replay safety: unsafe

### `intelligence.retrieve`

Retrieve bounded semantic matches.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `query`:string, `limit`:integer
- Outputs: `matches`:object[]
- Effects: provider-dependent retrieval
- Replay safety: unsafe

## @veil-runtime/capabilities-mcp

Package guide: [capabilities-mcp](../packages/capabilities-mcp.html) · npm: [@veil-runtime/capabilities-mcp](https://www.npmjs.com/package/@veil-runtime/capabilities-mcp/v/0.1.0)

Qualification: contract=factory-level local automated; governance=factory-level local automated; functional=controlled client only; localIntegration=unverified; externalService=unverified

This package is a **dynamic adapter**. It publishes no static operations. The host fixes one MCP tool, capability name, version, risk and schemas before registration. Plan input cannot select another tool. See the [MCP package guide](../packages/capabilities-mcp.html).

## @veil-runtime/capabilities-mysql

Package guide: [capabilities-mysql](../packages/capabilities-mysql.html) · npm: [@veil-runtime/capabilities-mysql](https://www.npmjs.com/package/@veil-runtime/capabilities-mysql/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=disposable MySQL 8.4 container; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `mysql.connection.validate` | read | (no fields) | `connected`:boolean | connection attempt | safe |
| `mysql.tables.list` | read | (no fields) | `tables`:string[] | none | safe |
| `mysql.columns.list` | read | `table`:string | `columns`:object[] | none | safe |
| `mysql.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] | none | safe |
| `mysql.rows.insert` | write | `table`:string, `values`:object | `changes`:integer | database mutation | unsafe |
| `mysql.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer | database mutation | unsafe |
| `mysql.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer | database mutation | unsafe |
| `mysql.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer | database deletion | unsafe |

### `mysql.connection.validate`

Validate the host-selected MySQL connection.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `connected`:boolean
- Effects: connection attempt
- Replay safety: safe

### `mysql.tables.list`

List approved base tables.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `tables`:string[]
- Effects: none
- Replay safety: safe

### `mysql.columns.list`

List columns of an approved table.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string
- Outputs: `columns`:object[]
- Effects: none
- Replay safety: safe

### `mysql.rows.select`

Select rows from an approved base table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string, `key?`:string, `value?`:string, `limit`:integer
- Outputs: `rows`:object[]
- Effects: none
- Replay safety: safe

### `mysql.rows.insert`

Insert one row with bound scalar values.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `values`:object
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `mysql.rows.batchInsert`

Insert up to 100 rows in one transaction.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `rows`:object[]
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `mysql.rows.updateByKey`

Update rows matched by one bound key.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `key`:string, `value`:string, `values`:object
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `mysql.rows.deleteByKey`

Delete rows matched by one bound key.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `table`:string, `key`:string, `value`:string
- Outputs: `changes`:integer
- Effects: database deletion
- Replay safety: unsafe

## @veil-runtime/capabilities-object-storage

Package guide: [capabilities-object-storage](../packages/capabilities-object-storage.html) · npm: [@veil-runtime/capabilities-object-storage](https://www.npmjs.com/package/@veil-runtime/capabilities-object-storage/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=in-memory provider; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `object.text.get` | read | `key`:string | `found`:boolean, `content`:string | none | safe |
| `object.text.put` | write | `key`:string, `content`:string | `stored`:boolean | possible | unsafe |
| `object.delete` | destructive | `key`:string | `deleted`:boolean | possible | unsafe |
| `object.keys.list` | read | `prefix`:string, `limit`:integer | `keys`:string[] | none | safe |

### `object.text.get`

Read bounded UTF-8 text from the configured bucket.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `key`:string
- Outputs: `found`:boolean, `content`:string
- Effects: none
- Replay safety: safe

### `object.text.put`

Write bounded UTF-8 text to the configured bucket.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `key`:string, `content`:string
- Outputs: `stored`:boolean
- Effects: possible
- Replay safety: unsafe

### `object.delete`

Delete one key from the configured bucket.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `key`:string
- Outputs: `deleted`:boolean
- Effects: possible
- Replay safety: unsafe

### `object.keys.list`

List bounded keys by a normalized prefix.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `prefix`:string, `limit`:integer
- Outputs: `keys`:string[]
- Effects: none
- Replay safety: safe

## @veil-runtime/capabilities-operations

Package guide: [capabilities-operations](../packages/capabilities-operations.html) · npm: [@veil-runtime/capabilities-operations](https://www.npmjs.com/package/@veil-runtime/capabilities-operations/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local deterministic providers; localIntegration=host fixture; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `operations.health.check` | write | `name`:string | `healthy`:boolean, `detail`:string | host-defined probe | provider-dependent |
| `operations.health.batch` | write | `names`:string[] | `results`:object[] | host-defined probes | provider-dependent |
| `operations.metadata.read` | read | (no fields) | `entries`:object[] | host-defined metadata read | provider-dependent |
| `operations.diagnostic.run` | write | `name`:string | `status`:string, `detail`:string | host-defined diagnostic effects | unsafe |

### `operations.health.check`

Run one host configured health probe.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `name`:string
- Outputs: `healthy`:boolean, `detail`:string
- Effects: host-defined probe
- Replay safety: provider-dependent

### `operations.health.batch`

Run up to twenty named health probes.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `names`:string[]
- Outputs: `results`:object[]
- Effects: host-defined probes
- Replay safety: provider-dependent

### `operations.metadata.read`

Read host supplied bounded operational metadata.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `entries`:object[]
- Effects: host-defined metadata read
- Replay safety: provider-dependent

### `operations.diagnostic.run`

Run one named host approved diagnostic.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `name`:string
- Outputs: `status`:string, `detail`:string
- Effects: host-defined diagnostic effects
- Replay safety: unsafe

## @veil-runtime/capabilities-oracle

Package guide: [capabilities-oracle](../packages/capabilities-oracle.html) · npm: [@veil-runtime/capabilities-oracle](https://www.npmjs.com/package/@veil-runtime/capabilities-oracle/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=disposable Oracle AI Database 26ai Free Lite 23.26.4.0.0; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `oracle.connection.validate` | read | (no fields) | `connected`:boolean | connection attempt | safe |
| `oracle.tables.list` | read | (no fields) | `tables`:string[] | none | safe |
| `oracle.columns.list` | read | `table`:string | `columns`:object[] | none | safe |
| `oracle.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] | database read with possible function effects | host-dependent |
| `oracle.rows.insert` | write | `table`:string, `values`:object | `changes`:integer | database mutation | unsafe |
| `oracle.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer | database mutation | unsafe |
| `oracle.procedures.call` | destructive | `procedure`:string, `args`:string[] | `outputs`:object | unbounded database procedure effects | unsafe |

### `oracle.connection.validate`

Validate a host-selected Oracle connection.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `connected`:boolean
- Effects: connection attempt
- Replay safety: safe

### `oracle.tables.list`

List approved tables.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `tables`:string[]
- Effects: none
- Replay safety: safe

### `oracle.columns.list`

List columns of an approved table.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string
- Outputs: `columns`:object[]
- Effects: none
- Replay safety: safe

### `oracle.rows.select`

Select rows in a read-only transaction; provider permissions remain authoritative. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string, `key?`:string, `value?`:string, `limit`:integer
- Outputs: `rows`:object[]
- Effects: database read with possible function effects
- Replay safety: host-dependent

### `oracle.rows.insert`

Insert one row using named binds.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `values`:object
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `oracle.rows.batchInsert`

Insert up to 100 rows in one transaction.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `rows`:object[]
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `oracle.procedures.call`

Call a host-approved procedure using positional IN, OUT and IN OUT binds; treat effects as destructive.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `procedure`:string, `args`:string[]
- Outputs: `outputs`:object
- Effects: unbounded database procedure effects
- Replay safety: unsafe

## @veil-runtime/capabilities-postgres

Package guide: [capabilities-postgres](../packages/capabilities-postgres.html) · npm: [@veil-runtime/capabilities-postgres](https://www.npmjs.com/package/@veil-runtime/capabilities-postgres/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=temporary PostgreSQL 18 cluster; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `postgres.tables.list` | read | (no fields) | `tables`:string[] | none | safe |
| `postgres.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] | none | safe |
| `postgres.rows.insert` | write | `table`:string, `values`:object | `changes`:integer | local or remote mutation | unsafe |

### `postgres.tables.list`

List approved public base tables.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `tables`:string[]
- Effects: none
- Replay safety: safe

### `postgres.rows.select`

Select rows from an approved public table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string, `key?`:string, `value?`:string, `limit`:integer
- Outputs: `rows`:object[]
- Effects: none
- Replay safety: safe

### `postgres.rows.insert`

Insert one row into an approved public table.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `values`:object
- Outputs: `changes`:integer
- Effects: local or remote mutation
- Replay safety: unsafe

## @veil-runtime/capabilities-queue

Package guide: [capabilities-queue](../packages/capabilities-queue.html) · npm: [@veil-runtime/capabilities-queue](https://www.npmjs.com/package/@veil-runtime/capabilities-queue/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=controlled in-memory provider; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `queue.message.send` | write | `queue`:string, `body`:string | `messageId`:string | possible remote send | unsafe |
| `queue.message.receive` | write | `queue`:string, `maxMessages`:integer | `messages`:object[] | possible visibility change | unsafe |
| `queue.message.acknowledge` | destructive | `queue`:string, `messageId`:string | `acknowledged`:boolean | possible message removal | unsafe |
| `queue.inspect` | read | `queue`:string | `available`:integer | none if provider contract is honored | safe |

### `queue.message.send`

Send one bounded message to a host-configured queue.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `queue`:string, `body`:string
- Outputs: `messageId`:string
- Effects: possible remote send
- Replay safety: unsafe

### `queue.message.receive`

Receive up to ten messages; provider visibility may change.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `queue`:string, `maxMessages`:integer
- Outputs: `messages`:object[]
- Effects: possible visibility change
- Replay safety: unsafe

### `queue.message.acknowledge`

Acknowledge one received message by host-managed message identifier.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `queue`:string, `messageId`:string
- Outputs: `acknowledged`:boolean
- Effects: possible message removal
- Replay safety: unsafe

### `queue.inspect`

Inspect available message count without consuming messages.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `queue`:string
- Outputs: `available`:integer
- Effects: none if provider contract is honored
- Replay safety: safe

## @veil-runtime/capabilities-security

Package guide: [capabilities-security](../packages/capabilities-security.html) · npm: [@veil-runtime/capabilities-security](https://www.npmjs.com/package/@veil-runtime/capabilities-security/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=not applicable; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `security.text.redactKnownPatterns` | read | `text`:string | `text`:string | none | safe |
| `security.digest.verifySha256` | read | `text`:string, `expectedSha256`:string | `matches`:boolean | none | safe |
| `security.html.escapeText` | read | `text`:string | `text`:string | none | safe |
| `security.path.validateRelative` | read | `path`:string | `path`:string | none | safe |

### `security.text.redactKnownPatterns`

Replace common email addresses, bearer tokens and AWS access key identifiers with markers.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `text`:string
- Outputs: `text`:string
- Effects: none
- Replay safety: safe

### `security.digest.verifySha256`

Compare a supplied SHA-256 digest with the digest of bounded UTF-8 text.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `text`:string, `expectedSha256`:string
- Outputs: `matches`:boolean
- Effects: none
- Replay safety: safe

### `security.html.escapeText`

Escape text for an HTML text node.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `text`:string
- Outputs: `text`:string
- Effects: none
- Replay safety: safe

### `security.path.validateRelative`

Validate a normalized slash-separated relative path without traversal.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `path`:string
- Outputs: `path`:string
- Effects: none
- Replay safety: safe

## @veil-runtime/capabilities-sqlite

Package guide: [capabilities-sqlite](../packages/capabilities-sqlite.html) · npm: [@veil-runtime/capabilities-sqlite](https://www.npmjs.com/package/@veil-runtime/capabilities-sqlite/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=temporary SQLite database; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `sqlite.tables.list` | read | (no fields) | `tables`:string[] | none | safe |
| `sqlite.columns.list` | read | `table`:string | `columns`:object[] | none | safe |
| `sqlite.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] | none | safe |
| `sqlite.rows.insert` | write | `table`:string, `values`:object | `changes`:integer | local mutation | unsafe |
| `sqlite.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer | local mutation | unsafe |
| `sqlite.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer | local mutation | unsafe |
| `sqlite.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer | local mutation | unsafe |

### `sqlite.tables.list`

List approved SQLite tables.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `tables`:string[]
- Effects: none
- Replay safety: safe

### `sqlite.columns.list`

List bounded metadata for columns in an approved table.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string
- Outputs: `columns`:object[]
- Effects: none
- Replay safety: safe

### `sqlite.rows.select`

Select rows from an approved table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string, `key?`:string, `value?`:string, `limit`:integer
- Outputs: `rows`:object[]
- Effects: none
- Replay safety: safe

### `sqlite.rows.insert`

Insert one row using bound scalar values.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `values`:object
- Outputs: `changes`:integer
- Effects: local mutation
- Replay safety: unsafe

### `sqlite.rows.batchInsert`

Insert up to 100 rows in one SQLite transaction.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `rows`:object[]
- Outputs: `changes`:integer
- Effects: local mutation
- Replay safety: unsafe

### `sqlite.rows.updateByKey`

Update rows matched by one bound key.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `key`:string, `value`:string, `values`:object
- Outputs: `changes`:integer
- Effects: local mutation
- Replay safety: unsafe

### `sqlite.rows.deleteByKey`

Delete rows matched by one bound key.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `table`:string, `key`:string, `value`:string
- Outputs: `changes`:integer
- Effects: local mutation
- Replay safety: unsafe

## @veil-runtime/capabilities-sqlserver

Package guide: [capabilities-sqlserver](../packages/capabilities-sqlserver.html) · npm: [@veil-runtime/capabilities-sqlserver](https://www.npmjs.com/package/@veil-runtime/capabilities-sqlserver/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=disposable SQL Server 2022 Developer container; externalService=unverified

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `sqlserver.connection.validate` | read | (no fields) | `connected`:boolean | connection attempt | safe |
| `sqlserver.tables.list` | read | (no fields) | `tables`:string[] | none | safe |
| `sqlserver.columns.list` | read | `table`:string | `columns`:object[] | none | safe |
| `sqlserver.rows.select` | read | `table`:string, `key?`:string, `value?`:string, `limit`:integer | `rows`:object[] | none | safe |
| `sqlserver.rows.insert` | write | `table`:string, `values`:object | `changes`:integer | database mutation | unsafe |
| `sqlserver.rows.batchInsert` | write | `table`:string, `rows`:object[] | `changes`:integer | database mutation | unsafe |
| `sqlserver.rows.updateByKey` | write | `table`:string, `key`:string, `value`:string, `values`:object | `changes`:integer | database mutation | unsafe |
| `sqlserver.rows.deleteByKey` | destructive | `table`:string, `key`:string, `value`:string | `changes`:integer | database deletion | unsafe |

### `sqlserver.connection.validate`

Validate the host-selected SQL Server connection.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `connected`:boolean
- Effects: connection attempt
- Replay safety: safe

### `sqlserver.tables.list`

List approved base tables.

- Version: `0.1.0`
- Risk: `read`
- Inputs: (no fields)
- Outputs: `tables`:string[]
- Effects: none
- Replay safety: safe

### `sqlserver.columns.list`

List columns of an approved table.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string
- Outputs: `columns`:object[]
- Effects: none
- Replay safety: safe

### `sqlserver.rows.select`

Select rows from an approved base table. At most 1000 rows may be requested. The returned set must also fit Core value-node, text and serialized-size budgets; oversized results fail closed and are not truncated.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `table`:string, `key?`:string, `value?`:string, `limit`:integer
- Outputs: `rows`:object[]
- Effects: none
- Replay safety: safe

### `sqlserver.rows.insert`

Insert one row with bound scalar values.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `values`:object
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `sqlserver.rows.batchInsert`

Insert up to 100 rows in one transaction.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `rows`:object[]
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `sqlserver.rows.updateByKey`

Update rows matched by one bound key.

- Version: `0.1.0`
- Risk: `write`
- Inputs: `table`:string, `key`:string, `value`:string, `values`:object
- Outputs: `changes`:integer
- Effects: database mutation
- Replay safety: unsafe

### `sqlserver.rows.deleteByKey`

Delete rows matched by one bound key.

- Version: `0.1.0`
- Risk: `destructive`
- Inputs: `table`:string, `key`:string, `value`:string
- Outputs: `changes`:integer
- Effects: database deletion
- Replay safety: unsafe

## @veil-runtime/capabilities-xml

Package guide: [capabilities-xml](../packages/capabilities-xml.html) · npm: [@veil-runtime/capabilities-xml](https://www.npmjs.com/package/@veil-runtime/capabilities-xml/v/0.1.0)

Qualification: contract=local automated; governance=local automated; functional=local automated; localIntegration=not applicable; externalService=not applicable

| Operation | Risk | Required inputs | Outputs | Effects | Replay |
| --- | --- | --- | --- | --- | --- |
| `data.xml.parseTree` | read | `xml`:string | `json`:string | none | safe |
| `data.xml.selectText` | read | `xml`:string, `path`:string | `values`:string[] | none | safe |
| `data.xml.renameElement` | read | `xml`:string, `from`:string, `to`:string | `xml`:string | none | safe |

### `data.xml.parseTree`

Parse bounded XML into a JSON tree encoded as text.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `xml`:string
- Outputs: `json`:string
- Effects: none
- Replay safety: safe

### `data.xml.selectText`

Select direct-child element paths and return text values.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `xml`:string, `path`:string
- Outputs: `values`:string[]
- Effects: none
- Replay safety: safe

### `data.xml.renameElement`

Rename matching elements and serialize bounded XML.

- Version: `0.1.0`
- Risk: `read`
- Inputs: `xml`:string, `from`:string, `to`:string
- Outputs: `xml`:string
- Effects: none
- Replay safety: safe
