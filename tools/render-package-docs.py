#!/usr/bin/env python3
"""Render capability/runtime package READMEs and website guides from catalogues and verified contracts."""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CATALOGUE = {
    item["package"]: item
    for item in json.loads((ROOT / "docs/release/capability-ecosystem/catalogue.json").read_text())["packages"]
}


def schema_fields(schema: dict | None) -> str:
    if not schema:
        return "—"
    props = schema.get("properties") or {}
    required = set(schema.get("required") or [])
    if not props:
        return "(no fields)"
    parts = []
    for name, spec in props.items():
        kind = spec.get("type", "value")
        if kind == "array":
            item = (spec.get("items") or {}).get("type", "value")
            kind = f"{item}[]"
        mark = "" if name in required else "?"
        parts.append(f"`{name}{mark}`:{kind}")
    return ", ".join(parts)


def operation_table(capabilities: list[dict]) -> str:
    lines = [
        "| Operation | Risk | Inputs | Outputs |",
        "| --- | --- | --- | --- |",
    ]
    for cap in capabilities:
        lines.append(
            f"| `{cap['name']}` | {cap['risk']} | {schema_fields(cap.get('inputJsonSchema'))} | {schema_fields(cap.get('outputJsonSchema'))} |"
        )
    return "\n".join(lines)


CAPABILITY_GUIDES = {
    "capabilities-archive": {
        "title": "Archive",
        "purpose": "Create, inspect and extract bounded ZIP archives. Text operations stay in memory. Filesystem extraction writes under a host-configured Linux root.",
        "factory": "createArchiveModule",
        "config": "`createArchiveModule()` registers the in-memory text operations. `createArchiveModule({ root })` is required for `archive.zip.extractFiles`. The root must be an existing absolute Linux directory. Published types currently declare `createArchiveModule()` with no argument; the runtime accepts the optional `root` used by package tests.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createArchiveModule } = require('@veil-runtime/capabilities-archive');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createArchiveModule());
const job = await runtime.executePlan({
  version: '1.0',
  steps: [{ id: 'zip', capability: 'archive.zip.createText', input: {
    entries: [{ path: 'readme.txt', text: 'Hello from Veil' }],
  } }],
});""",
        "notes": "`archive.zip.createText` accepts at most 100 UTF-8 text entries. Text ZIP input and total uncompressed output are capped at 750000 bytes; text entries are capped at 100000 characters. Paths reject absolute names, traversal, Windows separators, duplicate names and colon-containing names. `archive.zip.extractText` and `archive.zip.inspectText` accept a strict stored/DEFLATE subset, validate headers, sizes, CRC-32 and UTF-8, and do not write files. They reject encryption, data descriptors, ZIP64, extra fields, symbolic links and other non-regular entries. DEFLATE uses a 1000:1 expansion ceiling. `archive.zip.extractFiles` requires `{ root }`, writes under an existing relative destination, accepts at most 2 MB compressed input, 100 entries, 8 MB expanded data and 1 MB per file, never overwrites, and can return `status: \"partial\"` after a late collision. Cancellation can leave effects. Published types currently omit the optional `root` argument.",
    },
    "capabilities-communication": {
        "title": "Communication",
        "purpose": "Send host-configured plain-text email, Slack, Teams or SMS messages. Only configured providers are registered.",
        "factory": "createCommunicationModule",
        "config": "`createSmtpProvider({ host, port, secure, from, allowedRecipients, auth?, timeoutMs? })` uses Nodemailer. Slack, Teams and SMS require a host `TextMessageProvider` with `send({ destination, text }, signal)`. Credentials stay in the factory closure.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createSmtpProvider, createCommunicationModule } = require('@veil-runtime/capabilities-communication');
const smtp = createSmtpProvider({
  host: 'smtp.example.com', port: 465, secure: true,
  from: 'sender@example.com', allowedRecipients: ['approved@example.com'],
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});
const runtime = new OperatorRuntime({
  state: 'isolated',
  authorizer: { async authorize({ capability }) {
    return { decision: capability.risk === 'read' ? 'allow' : 'deny' };
  } },
});
runtime.use(createCommunicationModule({ smtp }));""",
        "notes": "The factory registers only configured providers. All four operations are write risk, so the default Core authorizer denies them. SMTP credentials require implicit TLS and an exact recipient allowlist. Slack, Teams and SMS adapters are host-injected and not externally verified. SMTP tests cover a local protocol fixture only. Sends can have uncertain remote effects after timeout, cancellation or provider error. The package never retries and cannot claim exactly-once delivery. Never put credentials into plans, results or catalogue metadata.",
    },
    "capabilities-data": {
        "title": "Data",
        "purpose": "Transform, filter, join and summarize in-memory records, JSON, CSV and text. All operations are deterministic reads with no credentials.",
        "factory": "createDataModule",
        "config": "`createDataModule()` takes no host configuration.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createDataModule } = require('@veil-runtime/capabilities-data');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDataModule());
const job = await runtime.executePlan({
  version: '1.0',
  steps: [{ id: 'filter', capability: 'data.records.filterEquals',
    input: { records: [{ kind: 'book' }, { kind: 'pen' }], field: 'kind', value: 'book' } }],
});""",
        "notes": "All fifteen operations are deterministic reads with no credentials. Invalid field values in sort, group or deduplication fail the step. JSON Pointer selection returns JSON text. Inner joins require unique scalar keys on the right, prefix every right-side field and reject key or output-field collisions. `data.text.replace` replaces every literal occurrence, including `$&` and related replacement tokens. CSV generation preserves cell text literally; hosts exporting untrusted CSV to spreadsheet software must apply their own formula-cell policy. `npm test` and `npm run catalogue` are repository maintenance commands, not consumer install steps.",
    },
    "capabilities-developer": {
        "title": "Developer tools",
        "purpose": "Read host-selected Git repository metadata and specific GitHub, GitLab and Jira records. Two write operations create a GitHub issue or dispatch a selected workflow.",
        "factory": "createDeveloperModule",
        "config": "`createDeveloperModule({ repositoryPath?, github?, gitlab?, jira?, fetch?, lookup?, allowLoopbackHttp? })`. Service configs are `{ baseUrl, token? }`. Tokens stay in the factory closure. Loopback HTTP is available only when `allowLoopbackHttp` is true.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createDeveloperModule } = require('@veil-runtime/capabilities-developer');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createDeveloperModule({
  repositoryPath: '/host/approved/repository',
  github: { baseUrl: 'https://api.github.com/', token: process.env.GITHUB_TOKEN },
}));""",
        "notes": "Git operations run fixed read-only argument lists through `execFileSync`. Plan input cannot supply commands. Git repository configuration and installed Git are trusted. Service operations read specific GitHub, GitLab and Jira records. Issue creation and workflow dispatch are write risk. Tokens stay in the factory closure. Redirects are rejected. Loopback HTTP is available only when `allowLoopbackHttp` is true; approved hosts are `127.0.0.1`, `[::1]` and `localhost`. Remote mutations are not retried. External service compatibility is unverified beyond recorded narrow public read probes.",
    },
    "capabilities-document": {
        "title": "Documents",
        "purpose": "Generate bounded Markdown, HTML, templates, ASCII PDF and inline-string XLSX, and read supported PDF, XLSX and DOCX subsets.",
        "factory": "createDocumentModule",
        "config": "`createDocumentModule()` takes no host configuration. All operations are deterministic and have no credentials.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createDocumentModule } = require('@veil-runtime/capabilities-document');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createDocumentModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'table', capability: 'document.markdown.table',
    input: { headers: ['Name'], rows: [['Alice']] } },
] });""",
        "notes": "Markdown tables escape pipes and line breaks. HTML reports escape supplied text. Template replacement is literal plain text and is not HTML, SQL or shell escaped. PDF generation is one page of at most 40 printable ASCII lines of 100 characters. `document.pdf.readAsciiText` reads only that package format. `document.pdf.readText` extracts native text from at most 20 pages and does not OCR. `document.xlsx.generateStrings` writes one inline-string sheet. `document.xlsx.readInlineStrings` accepts only the strict one-sheet inline-string subset. `document.xlsx.readWorkbook` accepts ordinary worksheets with shared strings, numbers, booleans, dates and cached formula values, and never evaluates formulae. DOCX readers enforce ZIP/XML bounds and reject macros, DTDs and external relationships. Office-suite compatibility remains unverified.",
    },
    "capabilities-filesystem": {
        "title": "Filesystem",
        "purpose": "Perform confined Linux file reads, metadata, hashing, copies, text creation and directory listing under a host-selected root.",
        "factory": "createFilesystemModule",
        "config": "`createFilesystemModule({ root })` requires an absolute, existing, real directory. Linux procfs must be mounted. The package is trusted in-process code, not a sandbox.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createFilesystemModule } = require('@veil-runtime/capabilities-filesystem');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createFilesystemModule({ root: '/host/approved-directory' }));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'read', capability: 'file.readText', input: { path: 'report.txt' } },
] });""",
        "notes": "The package rejects traversal, symbolic links and hard-linked files, and bounds each file to 200000 bytes. `directory.list` returns at most 1000 sorted names and may report a link without following it. Path `.` lists the configured root. `file.createText` and `file.copy` create new files with mode 0600 and never overwrite. Writes can succeed even if a late failure is reported. Concurrent edits and mount changes are outside the guarantee. Move operations are deferred. Archive extraction lives in `@veil-runtime/capabilities-archive`.",
    },
    "capabilities-http": {
        "title": "HTTP APIs",
        "purpose": "Make host-allowlisted HTTP and GraphQL requests. Credentials stay in factory headers and never enter plan input.",
        "factory": "createHttpModule",
        "config": "`createHttpModule({ allowedOrigins, headers?, fetch?, timeoutMs?, maxResponseBytes? })`. Origin matching is exact. Redirects are rejected.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createHttpModule } = require('@veil-runtime/capabilities-http');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createHttpModule({
  allowedOrigins: ['https://api.example.com'],
  headers: { authorization: `Bearer ${process.env.API_TOKEN}` },
}));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'get', capability: 'http.getJson', input: { url: 'https://api.example.com/status' } },
] });""",
        "notes": "Origin matching is exact. Redirects are rejected, including same-origin redirects. `http.getJson` requires a successful status and parseable JSON. `http.getPages` reads at most ten pages and stops at an empty JSON array. `http.postJson`, `http.putJson` and `http.patchJson` require `json` as a string, not an object. `http.get` is read risk; POST/PUT/PATCH/GraphQL are write risk; DELETE is destructive. GraphQL cannot prove a document is read-only. Responses are bounded to 1 MiB by default. The package does not retry uncertain remote mutations. Allowlisting assumes trusted DNS and does not by itself stop DNS rebinding.",
    },
    "capabilities-intelligence": {
        "title": "Intelligence",
        "purpose": "Adapt host-provided classify, extract, summarize, embed and retrieve functions into governed capabilities.",
        "factory": "createIntelligenceModule",
        "config": "`createIntelligenceModule({ classify?, extract?, summarize?, embed?, retrieve? })`. Each provider receives the catalogue input and an optional `AbortSignal` and must return the catalogue output shape as plain JSON.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createIntelligenceModule } = require('@veil-runtime/capabilities-intelligence');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createIntelligenceModule({
  classify: async ({ text, labels }) => ({ label: labels[0], confidence: 1 }),
}));""",
        "notes": "All five operations are write risk because provider calls may bill or log, and they are not replay safe by default. Provider responses are untrusted. Core enforces canonical output schemas; the package also checks declared labels, extraction fields and requested result limits. Host adapters must return passive plain JSON. Cancellation cannot undo an already sent provider request. External model and retrieval services are unverified.",
    },
    "capabilities-mcp": {
        "title": "MCP",
        "purpose": "Adapt one host-fixed MCP tool into one Veil capability. Plan input cannot choose another tool.",
        "factory": "createMcpModule",
        "config": "`createMcpModule({ capabilityName, capabilityVersion, description, risk, toolName, inputJsonSchema, outputJsonSchema, client })`. The client must implement `callTool({ name, arguments }, signal)` and return `{ isError?, structuredContent? }`. `createMcpCatalogueEntry(options)` produces metadata for that host configuration.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createMcpModule } = require('@veil-runtime/capabilities-mcp');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createMcpModule({
  capabilityName: 'example.inventory.read', capabilityVersion: '1.0.0',
  description: 'Read approved inventory', risk: 'read', toolName: 'inventory_read',
  inputJsonSchema: { type: 'object', required: ['sku'], additionalProperties: false,
    properties: { sku: { type: 'string' } } },
  outputJsonSchema: { type: 'object', required: ['count'], additionalProperties: false,
    properties: { count: { type: 'integer', minimum: 0 } } },
  client: hostClient,
}));""",
        "notes": "The package catalogue lists no static operations. Each configured tool must be qualified separately. MCP structured content is untrusted and Core validates it against the host-supplied output schema. Tool errors and missing structured content fail the Job. Use write or destructive risk whenever a tool may mutate state. The adapter does not retry and cannot undo a remote effect.",
    },
    "capabilities-mysql": {
        "title": "MySQL",
        "purpose": "Run governed operations on host-allowlisted MySQL base tables. Plans contain no arbitrary SQL.",
        "factory": "createMysqlModule",
        "config": "`createMysqlProvider({ host, port, database, user, password, allowedTables, timeoutMs?, ssl?, allowPublicKeyRetrieval? })` then `createMysqlModule(provider)`. Close the provider after work settles.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createMysqlProvider, createMysqlModule } = require('@veil-runtime/capabilities-mysql');
const provider = createMysqlProvider({
  host: '127.0.0.1', port: 3306, database: 'app',
  user: process.env.MYSQL_USER, password: process.env.MYSQL_PASSWORD,
  allowedTables: ['orders'], ssl: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createMysqlModule(provider));""",
        "notes": "Plans contain no arbitrary SQL. Identifiers are allowlisted or discovered and validated; values use prepared parameters. Select may request at most 1000 rows and must also fit Core value budgets. Insert, batch and update are write risk; delete is destructive. A read label does not prove database functions or virtual tables are side-effect free. Dates and large numeric values are returned as strings; BLOBs fail. Live qualification covers disposable MySQL 8.4. Managed MySQL and MariaDB are unverified. `allowPublicKeyRetrieval` is rejected for non-loopback hosts. Close the provider after active work settles.",
    },
    "capabilities-object-storage": {
        "title": "Object storage",
        "purpose": "Read, write, delete and list text objects in one host-selected bucket through a host-supplied provider.",
        "factory": "createObjectStorageModule",
        "config": "`createObjectStorageModule({ bucket, provider })`. The provider implements `get(key, signal)`, `put(key, content, signal)`, `delete(key, signal)` and `list(prefix, limit, signal)`.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createObjectStorageModule } = require('@veil-runtime/capabilities-object-storage');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createObjectStorageModule({ bucket: 'reports', provider: hostScopedProvider }));""",
        "notes": "The bucket name appears only in factory configuration. Text is bounded to 200000 UTF-16 code units and keys to 512 characters. Keys are normalized relative slash paths. Missing objects return `{ found: false, content: '' }`. Writes and deletes are uncertain after a transport failure or cancellation. Package tests qualify an in-memory provider only. AWS, Azure and Google Cloud compatibility is unverified.",
    },
    "capabilities-operations": {
        "title": "Operations",
        "purpose": "Run host-controlled health checks, metadata reads and diagnostics. Plan input only selects configured names.",
        "factory": "createOperationsModule",
        "config": "`createOperationsModule({ checks?, diagnostics?, metadata? })`. Checks return `{ healthy, detail }`. Diagnostics return `{ status, detail }`. Metadata returns a string map.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createOperationsModule } = require('@veil-runtime/capabilities-operations');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createOperationsModule({
  checks: { database: async () => ({ healthy: true, detail: 'database' }) },
  metadata: async () => ({ region: 'local' }),
  diagnostics: { cache: async () => ({ status: 'ok', detail: 'cache' }) },
}));""",
        "notes": "Plan input only selects configured names. No arbitrary shell, environment, file or credential access is exposed. Metadata reads are read risk. Health probes and diagnostics are write risk because host procedures may have effects. Results are not redacted. Batch checks run sequentially and stop on the first failure. Cancellation does not undo earlier probes.",
    },
    "capabilities-oracle": {
        "title": "Oracle Database",
        "purpose": "Run governed Thin-mode operations on host-allowlisted Oracle tables and approved stored procedures. Plans contain no SQL text or credentials.",
        "factory": "createOracleModule",
        "config": "`createOracleProvider({ connectString, user, password, allowedTables, timeoutMs?, allowedProcedures })` then `createOracleModule(provider)`. Procedure allowlist entries declare `{ name, direction, type, maxSize? }`.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createOracleProvider, createOracleModule } = require('@veil-runtime/capabilities-oracle');
const provider = createOracleProvider({
  connectString: '127.0.0.1:1521/FREEPDB1',
  user: process.env.ORACLE_USER, password: process.env.ORACLE_PASSWORD,
  allowedTables: ['ORDERS'],
  allowedProcedures: {},
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createOracleModule(provider));""",
        "notes": "Table and column names are unquoted uppercase identifiers. Only string, finite number and null cells are returned. Select may request at most 1000 rows and must fit Core value budgets. Select runs in a read-only transaction, but functions and autonomous work may still have effects. Procedure number arguments must be finite decimal numbers. Procedure calls are destructive and may have effects even if the call fails or is cancelled. Live qualification covers Oracle AI Database 26ai Free Lite with node-oracledb Thin mode. Thick mode and managed Oracle services are unverified. Close the provider after active work settles.",
    },
    "capabilities-postgres": {
        "title": "PostgreSQL",
        "purpose": "List approved PostgreSQL public base tables, select bounded rows and insert one parameterized row.",
        "factory": "createPostgresModule",
        "config": "`createPostgresProvider({ host, port, database, user, password, allowedTables, ssl?, timeoutMs? })` then `createPostgresModule(provider)`. `password` is required and may be an empty string only for deliberate trust or peer authentication.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createPostgresProvider, createPostgresModule } = require('@veil-runtime/capabilities-postgres');
const provider = createPostgresProvider({
  host: '127.0.0.1', port: 5432, database: 'app',
  user: process.env.PGUSER, password: process.env.PGPASSWORD_EXPLICIT,
  allowedTables: ['orders'], ssl: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createPostgresModule(provider));""",
        "notes": "The provider never reads `PGPASSWORD`, `pgpass` or other ambient libpq credentials. Plans contain no SQL. Select may request at most 1000 rows and must fit Core value budgets. Insert is write risk. BLOBs, dates and other non-JSON values fail. Cancellation is checked before dispatch; an in-flight query may still complete. Local integration uses PostgreSQL 18. Managed-service compatibility is unverified. Close the provider during shutdown.",
    },
    "capabilities-queue": {
        "title": "Queue",
        "purpose": "Send, receive, acknowledge and inspect messages through a host-provided queue provider.",
        "factory": "createQueueModule",
        "config": "`createQueueModule({ provider, allowedQueues })`. The provider implements `send`, `receive`, `acknowledge` and `inspect` as declared in the package types.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createQueueModule } = require('@veil-runtime/capabilities-queue');
const runtime = new OperatorRuntime({ state: 'isolated', authorizer });
runtime.use(createQueueModule({
  provider: hostQueueProvider,
  allowedQueues: ['approved-notifications'],
}));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'send', capability: 'queue.message.send',
    input: { queue: 'approved-notifications', body: 'Synthetic message' } },
] });""",
        "notes": "Every operation checks `allowedQueues` before provider invocation. Send and receive are write risk, acknowledge is destructive, and inspect is read only if the provider honors that contract. Only a nonsecret message ID may enter plans and results. Cancellation does not undo a remote send, receive or acknowledgment. Only a controlled in-memory provider is qualified. Cloud queue compatibility is unverified.",
    },
    "capabilities-security": {
        "title": "Security utilities",
        "purpose": "Redact known secret-like patterns, verify SHA-256 digests, escape HTML text and validate relative paths.",
        "factory": "createSecurityModule",
        "config": "`createSecurityModule({ redactLiterals? })` accepts up to 32 exact literals that stay in the factory closure.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createSecurityModule } = require('@veil-runtime/capabilities-security');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createSecurityModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'escape', capability: 'security.html.escapeText', input: { text: '<title>' } },
] });""",
        "notes": "`security.text.redactKnownPatterns` matches common email addresses, bearer tokens and AWS access key identifiers. Redaction is not a general secret detector and cannot undo prior disclosure. HTML escaping is for text nodes only. Path validation is lexical and does not confine a filesystem. Digest verification checks UTF-8 text bytes and does not authenticate a source.",
    },
    "capabilities-sqlite": {
        "title": "SQLite",
        "purpose": "Run governed table operations against a host-selected SQLite database. Plans contain no SQL.",
        "factory": "createSqliteModule",
        "config": "`createSqliteProvider({ path, allowedTables, readonly? })` then `createSqliteModule(provider)`. Close the provider after runtime work completes. `better-sqlite3` is a native dependency.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqliteProvider, createSqliteModule } = require('@veil-runtime/capabilities-sqlite');
const provider = createSqliteProvider({ path: './app.db', allowedTables: ['orders'] });
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqliteModule(provider));
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'select', capability: 'sqlite.rows.select', input: { table: 'orders', limit: 10 } },
] });""",
        "notes": "Plans contain no SQL. Select requires `table` and `limit`, may request at most 1000 rows, and must fit Core value budgets. Boolean binds are stored as integers 1 and 0. Key matches currently accept string values only. Column discovery returns at most 128 columns. Batch insert accepts at most 100 rows in one transaction. Insert and update are write risk; delete is destructive. BLOB and bigint results fail. Close the provider after runtime work completes. `better-sqlite3` is a native dependency.",
    },
    "capabilities-sqlserver": {
        "title": "SQL Server",
        "purpose": "Run governed operations on host-allowlisted SQL Server `dbo` base tables. Plans contain no arbitrary SQL.",
        "factory": "createSqlServerModule",
        "config": "`createSqlServerProvider({ server, port, database, user, password, allowedTables, timeoutMs?, encrypt?, trustServerCertificate? })` then `createSqlServerModule(provider)`.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createSqlServerProvider, createSqlServerModule } = require('@veil-runtime/capabilities-sqlserver');
const provider = createSqlServerProvider({
  server: '127.0.0.1', port: 1433, database: 'app',
  user: process.env.SQLSERVER_USER, password: process.env.SQLSERVER_PASSWORD,
  allowedTables: ['orders'], encrypt: true,
});
const runtime = new OperatorRuntime({ state: 'isolated', authorizer: hostAuthorizer });
runtime.use(createSqlServerModule(provider));""",
        "notes": "Plans contain no arbitrary SQL. Select may request at most 1000 rows and must fit Core value budgets. Package tests can exercise a disposable SQL Server when `VEIL_SQLSERVER_PORT` is set. The published v1.2.0 release notes state that SQL Server has no named live qualification. Azure SQL, Windows authentication and other versions are unverified. Stored procedures are deferred. `trustServerCertificate` and disabled encryption are loopback-only. Close the provider after active work settles.",
    },
    "capabilities-xml": {
        "title": "XML",
        "purpose": "Parse bounded XML into JSON text, select direct-child text and rename elements.",
        "factory": "createXmlModule",
        "config": "`createXmlModule()` takes no host configuration. All operations are deterministic reads.",
        "example": """const { OperatorRuntime } = require('@veil-runtime/core');
const { createXmlModule } = require('@veil-runtime/capabilities-xml');
const runtime = new OperatorRuntime({ state: 'isolated' });
runtime.use(createXmlModule());
const job = await runtime.executePlan({ version: '1.0', steps: [
  { id: 'names', capability: 'data.xml.selectText',
    input: { xml: '<items><item>Ada</item></items>', path: 'items/item' } },
] });""",
        "notes": "Input is limited to 200000 UTF-8 bytes, 2000 elements, depth 32, 20 attributes per element and 100000 decoded text characters. DTDs are rejected. The tree operation returns JSON text. `selectText` follows direct-child element names. `renameElement` rejects mixed content with non-whitespace parent text. Namespaces, schema validation and general XSLT are not claimed.",
    },
}


def capability_readme(short: str, guide: dict) -> str:
    package = CATALOGUE[f"@veil-runtime/{short}"]
    manifest = json.loads((ROOT / "packages" / short / "package.json").read_text())
    deps = manifest.get("dependencies") or {}
    peers = manifest.get("peerDependencies") or {}
    install = f"npm install @veil-runtime/core@1.2.0 {manifest['name']}@0.1.0"
    dep_lines = []
    if peers:
        dep_lines.append("Peer dependencies: " + ", ".join(f"`{k}` `{v}`" for k, v in peers.items()) + ".")
    if deps:
        dep_lines.append("Package dependencies: " + ", ".join(f"`{k}` `{v}`" for k, v in deps.items()) + ".")
    else:
        dep_lines.append("This package declares no additional runtime dependencies beyond its peer on Core.")
    ops = (
        "This package publishes no static operations. It is a dynamic MCP adapter."
        if package.get("dynamicAdapter")
        else operation_table(package["capabilities"])
    )
    return f"""# {manifest['name']}

{guide['purpose']}

Published version: `0.1.0`. Requires Node.js 24 or newer and `@veil-runtime/core` `{peers.get('@veil-runtime/core', '>=1.1.0 <2')}`.
The published npm README may lag this source tree until a later package version is published.

## Install

```bash
{install}
```

{chr(10).join(dep_lines)}

Native or vendor drivers, when present, may need local build tools.

## Register and execute

```js
{guide['example']}
```

Register the module with `runtime.use(...)` before submitting a plan. Registration grants no authority.
The default Core authorizer allows `read` risk and denies `write` and `destructive` risk.

## Configuration

{guide['config']}

Factory: `{guide['factory']}`.

## Operations

{ops}

The authoritative schemas are in [`catalogue.json`](./catalogue.json) and the
[capability operation reference](https://veil-runtime.github.io/veil/reference/capability-operations.html).

## Security boundaries and limitations

{guide['notes']}

Host applications own credentials, allowlists, authorization, provider lifetime and external-service qualification.
A successful job does not prove exactly-once external effects.
"""


def capability_guide(short: str, guide: dict) -> str:
    body = capability_readme(short, guide)
    # Website pages should not use package-relative catalogue links.
    body = body.replace("[`catalogue.json`](./catalogue.json)", "the package `catalogue.json`")
    body = body.replace(
        "[capability operation reference](https://veil-runtime.github.io/veil/reference/capability-operations.html)",
        "[capability operation reference](../reference/capability-operations.html)",
    )
    return f"""---
title: {guide['title']} package
description: Install, configure and execute {CATALOGUE[f'@veil-runtime/{short}']['package']}.
---
{body}
"""


def main() -> None:
    (ROOT / "docs/packages").mkdir(parents=True, exist_ok=True)
    for short, guide in CAPABILITY_GUIDES.items():
        readme = capability_readme(short, guide)
        (ROOT / "packages" / short / "README.md").write_text(readme)
        (ROOT / "docs/packages" / f"{short}.md").write_text(capability_guide(short, guide))
        print(f"wrote {short}")


if __name__ == "__main__":
    main()
