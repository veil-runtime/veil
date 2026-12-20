# Capability ecosystem execution record

Updated: 2026-12-20. Branch: `feature/capability-ecosystem`.
Fixed comparison base: `4e642996c910f97a0a30fb4c5e61d602c44736de` (the clean `develop` head at initiative start). Do not move this base to improve quality results.

Milestone commits: `3eeb1e2c63fd5a896579f82d30dfdaa042823147` (data/filesystem/HTTP), `31b51eff65cadd5e09204182c4f7f145e0712877` (database/communication/document/developer), and `00a05fa1c70652bcb434e7c8fcaa648612767348` (cloud/security/intelligence/MCP). Qualification and contributor artifacts are the next scoped commit.

## Approved scope and architecture

The maintainer approved WP-01 through WP-20 and independent, explicitly registered capability packages with Core peer dependencies. Core `v0.1.0-arch-lock` execution contracts remain locked. Packages use the public `CapabilityModule` shape; no Core contract or root export has changed. Package code is trusted in-process. Catalogue metadata is passive and never grants execution authority. No central registry or new schema validator is introduced.

## Work package status

| WP | Status | Current result / next executable work |
| --- | --- | --- |
| 01 Contract baseline | In progress | Public Core 1.1.0 API, schema subset, registration and existing tests inspected; record package consumer evidence. |
| 02 Authoring foundation | In progress | Explicit factories, peer ranges, package metadata and catalogue generators in three packages; add reusable third-party fixture. |
| 03 Pure pilot | Implemented locally | Thirteen deterministic data operations and focused tests; broader expansion underway. |
| 04 Local pilot | Implemented locally | Six Linux confined file operations and focused tests; broader cancellation/race qualification pending. |
| 05 HTTP pilot | Implemented locally | Six HTTP operations and real local server tests; external compatibility unverified. |
| 06 Composition/qualification | In progress | Three-package packed consumer and governed ingestion workflow pass; broader scenarios pending. |
| 07 Catalogue/contribution | In progress | Per-package and aggregate generated catalogue; contributor guidance added, review conventions pending. |
| 08 Data expansion | In progress | Fifteen records, JSON, CSV and text operations; XML, validation and broader conversions pending. |
| 09 Filesystem/archive expansion | In progress | Read, metadata, hash, create only write, copy and directory list; move, archive and temp management pending. |
| 10 HTTP/web expansion | In progress | GET/JSON/pagination, JSON mutations, DELETE and GraphQL POST; webhooks and wider validation pending. |
| 11 Databases | In progress | Seven SQLite and three PostgreSQL operations, with real local tests. MySQL local service blocked; Oracle and SQL Server pending. |
| 12 Communication | In progress | Local SMTP and host-supplied Slack, Teams, SMS adapters; external verification pending. |
| 13 Documents/spreadsheets | In progress | Markdown, HTML, text template, bounded ASCII PDF and XLSX generation; extraction, Word and workbook reading pending. |
| 14 Developer tooling | In progress | Git and service metadata reads; issue/PR/CI mutations pending. |
| 15 Cloud/storage | In progress | Object storage and queue foundations with local providers; cloud vendor compatibility pending. |
| 16 Security/operations | In progress | Redaction, integrity, HTML escape, path validation, health and diagnostics. |
| 17 Intelligence/MCP | In progress | Five host-injected intelligence operations plus one dynamic, host-fixed MCP adapter. |
| 18 Cross-package composition | In progress | HTTP CSV ingestion through data transforms into confined file passed; more domain workflows pending. |
| 19 External contributor | In progress | Third-party namespace example built, tested and packed; publication review pending. |
| 20 Final qualification | Not started | Consolidated gates, catalogue and release review pending. |

## Capability inventory

| Package | Operations | Qualification so far |
| --- | --- | --- |
| `@veil-runtime/capabilities-data` 0.1.0 | Record filter/select/sort/deduplicate/group/count/sum/rename/range/group sum/inner join, JSON canonicalize/pointer selection, CSV parse/generate, text replace (15) | Contract, governance and functional tests pass (4/4). No external effects. |
| `@veil-runtime/capabilities-filesystem` 0.1.0 | Text read/create, metadata, SHA-256, copy, directory list (6) | Contract, governance, functional and local filesystem tests pass (3/3). |
| `@veil-runtime/capabilities-http` 0.1.0 | GET, JSON GET, paginated GET, JSON POST/PUT/PATCH, DELETE, GraphQL POST (8) | Contract, governance, functional and real local HTTP tests pass (5/5). External service verification not claimed. |
| `@veil-runtime/capabilities-sqlite` 0.1.0 | Table/column list, row select/insert/transactional batch insert/update/delete (7) | Local SQLite and governance tests pass (4/4), including transaction rollback. Other database services unverified. |
| `@veil-runtime/capabilities-postgres` 0.1.0 | Approved table list, parameterized bounded select and insert (3) | Temporary PostgreSQL 18 cluster and governance tests pass (3/3). Managed service compatibility unverified. |
| `@veil-runtime/capabilities-communication` 0.1.0 | SMTP send, Slack/Teams post, SMS send (4) | Local SMTP and provider fixture tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-document` 0.1.0 | Markdown table, HTML report, text template, ASCII PDF, XLSX string workbook (5) | Functional tests pass (3/3). PDF/Excel viewer compatibility unverified; independent ZIP/XML parser accepted XLSX structure. |
| `@veil-runtime/capabilities-developer` 0.1.0 | Git branch/commit/status, GitHub repository, GitLab project, Jira issue reads (6) | Temporary Git and local HTTP tests pass (2/2). External services unverified. |
| `@veil-runtime/capabilities-object-storage` 0.1.0 | Text get/put, delete, key list (4) | In-memory provider and governance tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-queue` 0.1.0 | Send/receive/acknowledge/inspect (4) | In-memory provider and governance tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-security` 0.1.0 | Known-pattern redaction, SHA-256 verification, HTML text escape, relative-path validation (4) | Contract, governance and functional tests pass (3/3). |
| `@veil-runtime/capabilities-intelligence` 0.1.0 | Classify, extract, summarize, embed, retrieve (5) | Deterministic provider and governance tests pass (3/3). External providers unverified. All have `write` risk. |
| `@veil-runtime/capabilities-operations` 0.1.0 | Single/batch health checks, metadata read, named diagnostic (4) | Host fixture and governance tests pass (3/3). External systems unverified. |
| `@veil-runtime/capabilities-mcp` 0.1.0 | Dynamic host-fixed adapter, zero static catalogue operations | Factory-level local tests pass (3/3). Each configured tool requires its own qualification and generated catalogue entry. |

Total locally implemented: **75 meaningful static official operations**, one dynamic MCP adapter, plus one third-party contributor example. Each package owns its own manifest, metadata, catalogue and tests. Package versions and most capability versions are 0.1.0; Core peer range is `>=1.1.0 <2`.

## Verification and limitations

- `npm test` in all fourteen official packages and the contributor sample: 47/47 package test cases passed on the last consolidated run.
- `npm pack --dry-run --json` and packed consumer for each package: intended distribution files with `LICENSE` and `NOTICE` only.
- `node tools/qualify-capabilities.mjs`: all fourteen official packages and the third-party sample passed repeatable pack, fresh install, CommonJS/ESM imports, public registration, catalogue/manifest identity, TypeScript declaration compilation and installed production audit. The packed consumer rejects invalid root input and denies valid schema input without a `capability.started` event for every delivered operation. The dynamic MCP adapter is tested with one host-fixed local configuration and excluded from static catalogue counts. A first expanded run failed with `npm audit` `ENOLOCK` because the temporary consumer used `npm install --no-save`; the verifier now saves its temporary lockfile and passed on rerun.
- `node --test examples/capability-ecosystem/*.test.js`: 3/3 passed using real local HTTP/filesystem/SQLite and local communication fixtures. Denied writes/sends had zero provider effects.
- `npm run check`: passed, 586/586 Core tests and packaged Core verification, including ESM/CJS, memory/SQLite reopen and installed dependency audit with zero vulnerabilities.
- `npm run quality -- --base 4e642996c910f97a0a30fb4c5e61d602c44736de`: passed on the final 75-operation and ESM-verifier tree; 281 candidate files parsed. Fixed-base Core source, test and harness LOC deltas are zero; root dependencies and lockfile unchanged. The quality harness counts only Core `src/`, `test/` and its own files for LOC, while its governance scanner also covers package source. Earlier transient findings for the root script and dynamic provider extraction in intelligence/operations were resolved without changing base or controls.
- Filesystem package requires Linux procfs and a trusted configured root and ancestors. It rejects traversal, symbolic and hard links for files and caps file size at 200000 bytes. It does not claim hostile concurrent directory replacement resistance.
- HTTP origin allowlisting assumes trusted DNS and network routing. Redirects are rejected. Credentials are host supplied. Mutations may have uncertain remote effects, so automatic retries are absent. No real external compatibility has been tested.
- MySQL local verification is blocked: no server/client/driver is installed, Docker Desktop WSL integration is unavailable, and installing the available MariaDB system package requires unavailable sudo credentials. No mock-only MySQL implementation was created. Oracle and SQL Server remain unimplemented and unverified.
- XLSX generation uses package-owned `fflate@0.8.4` (MIT, zero direct dependencies). Its package audit found zero vulnerabilities. The generated ZIP/XML passed an independent Python standard-library parse, but Excel viewer compatibility remains unverified. PDF extraction, Word and workbook reading remain deferred pending bounded parser review.
- PostgreSQL local integration starts a temporary PostgreSQL 18 cluster and uses a host table allowlist and bound parameters. Early fixture attempts failed on an unwritable default socket directory and absent default database; the test now uses its own socket directory and the `postgres` database. Managed PostgreSQL service compatibility is unverified.
- `LICENSE` and `NOTICE` are included in every package artifact. No package has been published, merged or deployed.
- Per-package suites do not yet cover every requested failure, timeout, cancellation or cleanup path for every operation. No publication, merge or deployment has occurred.

## Next executable tasks

1. Commit qualification, contributor example and execution record as a scoped milestone.
2. Finish per-operation failure, timeout, cancellation and cleanup evidence beyond the shared qualification suite.
3. Continue external integration, document parsing, database adapters and remaining domain work without treating the static inventory target as permission to add placeholder operations.
4. Complete final review and adoption qualification; the milestone is not a release approval.
