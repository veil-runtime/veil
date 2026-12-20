# Ecosystem completion execution record

Status: in progress. This record belongs to `feature/ecosystem-completion-qualification` and does not replace the historical [ecosystem adoption record](capability-ecosystem-execution.md).

## Immutable baseline and environment

- Comparison base: `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`, the clean, fetched `origin/develop` merge of PR #142. PR head: `477d06d24e70be4b9e38535709d4356d8f125e94`. GitHub reports PR #142 merged on 2026-12-20 at 18:19:54 UTC. Its four hosted checks passed. The earlier `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` qualification base remains historical evidence.
- Node 24.18.1, npm 11.16.0, Linux x64 under WSL 2. Docker CLI exists on the Windows mount, but Docker integration is unavailable in this distro. A local PostgreSQL 18 disposable cluster is exercised by its package suite. No MySQL, Oracle or SQL Server service has been qualified.
- Starting inventory, reconciled from the generated catalogue: 16 official packages, 84 static operations, one host-fixed dynamic MCP adapter, and one independent contributor example. Per-package operation counts: archive 2; communication 4; data 15; developer 10; document 5; filesystem 6; HTTP 8; intelligence 5; MCP 0 static; object storage 4; operations 4; PostgreSQL 3; queue 4; security 4; SQLite 7; XML 3. The exact operation identifiers are in [the catalogue](capability-ecosystem/catalogue.json).
- Baseline gates rerun on this branch before edits: `npm run check` passed 586/586 Core tests, typecheck, build and packed Core consumer with zero production audit findings. `npm run test:quality` passed 245/245. All official package and contributor suites passed 73/73. Five cross-package workflows passed. `node tools/qualify-capabilities.mjs` passed 17 packed consumers. Catalogue regeneration produced 16/84 with no drift. All 16 committed package release manifests matched fresh tarball integrity, packed bytes and file lists. All nine committed npm lockfiles returned zero production vulnerabilities. `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` passed with zero Core source, test or harness growth, no verification-control change and no unapproved execution references.

## Prioritized implementation inventory

| Priority | Gap | Decision and qualification prerequisite |
| --- | --- | --- |
| 1 | Bounded workbook, PDF and DOCX reading | Implement independent, bounded formats only when archive/parser ceilings, malformed-file corpus and governed workflows are present. Prefer a strict documented subset to unsafe broad support. Existing package generates only ASCII PDF and string XLSX. |
| 1 | MySQL, Oracle and SQL Server | Add independent driver-backed packages with bound parameters, explicit mutation risks, host-owned credentials and pool disposal. Do not claim live compatibility until named disposable servers and failure/transaction tests run. Oracle thin mode should be assessed before adding native-client requirements. |
| 1 | Secure ZIP extraction | Existing extraction is bounded, in-memory UTF-8 only. Filesystem extraction needs destination containment, link and race policy, partial-failure contract and adversarial fixtures. |
| 2 | Database consistency | SQLite and PostgreSQL use allowlisted tables and bound values; both avoid unrestricted SQL. Preserve their different ownership and cancellation semantics. Any arbitrary-SQL operation requires explicit risk and database read-only enforcement. |
| 2 | File move/delete, HTTP streaming/webhooks, storage and queue provider integration | Add only where effect, resource ownership and provider semantics can be qualified. Existing host-backed adapters require host-specific lifecycle tests. |
| 3 | Extra structured-data, developer, intelligence and operational operations | Existing foundations cover common workflows. Additions need distinct utility beyond standard language operations or existing contracts; do not add a quota of operations. |

## Core assessment checkpoint

Core's `v0.1.0-arch-lock` contracts, public root, planner/router/runtime separation, versioned plan boundary, capacity, cancellation, durable state, isolation and public package consumer remain intact in the adopted tree. `test/value-ownership.test.ts` demonstrates mutable aliases for legacy ExecutionPlan 1.0; these are characterized limitations, not a newly established defect in the opt-in 2.0 boundary. [ADR-0011](../adr/0011-governed-value-ownership.md) and [the implementation readiness record](../architecture/governed-value-implementation-readiness.md) already address the versioned boundary. No Core implementation or locked-contract change is authorized or justified by this checkpoint. Further security, performance and lifecycle assessment remains open.

## Work-package ledger

Every row starts from the adopted 16-package/84-operation tree. `Open` means this initiative has not yet met its acceptance criteria; historical results are evidence, not automatic completion. Packages and contracts listed identify ownership. No dependency has been introduced; the archive inspection operation is the sole added public capability contract. Security implications and outstanding qualification are summarized in each disposition and the priority table.

| WP | Objective / owner | Discovery, decision and evidence | Status / limitation |
| --- | --- | --- | --- |
| 01 | Verify adoption; repository | PR #142 merged at fixed SHA; all local baseline gates above pass. | Complete for local post-adoption verification; hosted checks belong to adopted commit. |
| 02 | Gap analysis; ecosystem | Inventory reconciled; prioritized gaps above. | Assessment in progress; proposed additions not all built. |
| 03 | MySQL; new independent package | No service, driver or live protocol evidence in tree. | Open; disposable MySQL environment needed for compatibility claim. |
| 04 | Oracle; new independent package | No Oracle service, driver or mode evidence in tree. | Open; licensing, server and thin-mode qualification needed. |
| 05 | SQL Server; new independent package | No SQL Server service or driver evidence in tree. | Open; representative server, authentication and encryption qualification needed. |
| 06 | Database consistency; SQLite/PostgreSQL/new packages | Existing operations use bound values and table allowlists; arbitrary SQL is absent. | Open; assess new engines and cancellation/ownership differences. |
| 07 | Bounded workbook reader; document | Existing package only generates one-sheet string XLSX. | Open; parser and adversarial ceiling evidence needed. |
| 08 | Bounded PDF reader; document | Existing package only emits bounded ASCII PDF. | Open; native text extraction and malformed/encrypted fixtures needed. |
| 09 | Bounded DOCX reader; document | No Word extraction exists. | Open; bounded ZIP/XML and active-content rejection needed. |
| 10 | Secure archive; archive/filesystem | Strict in-memory ZIP text creation/extraction exists; a 1000:1 DEFLATE ratio ceiling and governed `archive.zip.inspectText` were added. | Open; destination containment and partial-failure contract needed for disk extraction. |
| 11 | Structured data; data/XML/security | JSON, CSV, record operations, bounded XML and hashing exist. | Open; evaluate validation/mapping utility and parser limits. |
| 12 | Filesystem; filesystem | Six Linux local operations; existing tests cover traversal, links, limits and late settlement. | Open; move/delete and race-sensitive behaviour need assessment. |
| 13 | HTTP; HTTP | Eight methods/compositions; local server, redirect, size, timeout and cancellation tests pass. | Open; SSRF/DNS routing, streaming and credential-forwarding review. |
| 14 | Communication; communication | SMTP qualified on loopback; Slack, Teams and SMS are host fixtures. | Open; external compatibility and attachment scope unverified. |
| 15 | Storage/queues; object-storage/queue | Host-backed operations pass in-memory provider tests. | Open; provider-compatible semantics and cleanup unverified. |
| 16 | Developer services; developer | Git local, hosted public reads and loopback authenticated mutations recorded historically. | Open; live mutation compatibility unverified. |
| 17 | Intelligence/MCP; intelligence/MCP | Five host-injected operations and host-fixed MCP adapter pass local governance tests. | Open; concrete host/tool qualification needed. |
| 18 | Additional domains; ecosystem | Security and operations packages already cover bounded utilities and host probes. | Open; decide additions by utility and maintenance cost. |
| 19 | Core completeness; Core | Versioned plan ownership, public package, governance and prior ADRs inspected; no new Core change justified yet. | Open; architecture assessment must be completed without locked-contract edits. |
| 20 | Lifecycle/concurrency; Core | Baseline has deterministic capacity, cancellation and late-settlement tests. | Open; representative concurrency measurements and review. |
| 21 | Resource cleanup; Core and providers | HTTP body and filesystem handle tests pass; host adapters retain host-owned cleanup. | Open; package/host ownership matrix required. |
| 22 | Security/trust; all packages | Existing ZIP, path, database, HTTP and governance tests pass; audits zero. | Open; adversarial document/database review required. |
| 23 | Reliability/recovery; Core/providers | Durable, idempotency and cancellation tests pass baseline. | Open; external-effect uncertainty and provider-specific retries need review. |
| 24 | Performance; Core/packages | Initial local inert single-step measurement recorded below. | Open; validation, concurrency, persistence and large-input profiles remain. |
| 25 | Independent contribution; public SDK/example | Contributor suite and packed consumer pass. | Open; reassess after additions. |
| 26 | Compatibility; distribution | Node 24 Linux checked locally; PR #142 had macOS/Windows filesystem checks. | Open; new package/runtime compatibility needs evidence. |
| 27 | Operation matrix; all packages | Matrix now has 85 unique static rows plus dynamic MCP disposition. | Open; deepen live/provider cases. |
| 28 | External providers; providers | Local PostgreSQL and SMTP; loopback/host fixtures; no MySQL, Oracle or SQL Server. | Open; controlled external infrastructure/credentials needed. |
| 29 | Cross-package workflows; examples | Five adopted workflows pass locally. | Open; workbook, PDF, DOCX, archive disk and new database flows absent. |
| 30 | Distribution; packages/example | 17 packed consumers pass and 16 manifest digests/contents match. | Open; repeat after additions. |
| 31 | Dependencies/licenses; all packages | Nine production lockfile audits zero; existing direct package licenses need final review. | Open; reassess new dependencies and hash-bound contexts. |
| 32 | Catalogue/evidence; release records | Generated catalogue 16/85 matches and historical records remain preserved. | Open; repeat at final candidate. |
| 33 | Final qualification/PR; repository | Adopted baseline passes, but no final candidate or PR exists for this initiative. | Open; exact final candidate, hosted CI and maintainer review needed. |

## Implementation checkpoint: bounded ZIP inflation

`packages/capabilities-archive/index.js` now rejects DEFLATE entries whose declared expanded size exceeds 1000 times compressed size, before inflation. The existing 750000-byte aggregate output ceiling and `maxOutputLength` remain in force, so a dishonest size cannot bypass the inflation ceiling. `packages/capabilities-archive/test/archive.test.js` exercises a highly compressed 700000-byte entry through `OperatorRuntime` and checks the specific rejection. Package README and archive release-manifest integrity/bytes were updated. No dependency, operation, public API, Core file or governance control changed. This is a defense-in-depth limit; it does not turn ZIP extraction into filesystem extraction or a streaming parser.

Post-change gates: archive package suite 3/3; `npm run check` 586/586 plus packed Core verification; `npm run test:quality` 245/245; `node tools/qualify-capabilities.mjs` 17/17; all 16 release-manifest hashes, bytes and file lists matched fresh dry-run packs; generated catalogue and operation matrix still agree on 16 packages and 84 unique operations; `git diff --check` passed. Fixed-base `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` passed: Core source/test/harness net LOC deltas zero, root lockfile unchanged, no verification-control changes and no unapproved execution references. No product gate failed. The first ad-hoc manifest comparison used nonexistent `size` and object-shaped `files` fields on the committed manifest; rerunning against its actual `bytes` and string-path fields verified 16/16. The first PR-check command used unsupported `gh pr checks --json`; plain `gh pr checks 142` confirmed all four adopted-commit checks passed.

## Implementation checkpoint: archive entry inspection

`archive.zip.inspectText` uses the existing strict ZIP parser to return entry paths, UTF-8 byte lengths and JavaScript string lengths. It deliberately decompresses and validates each entry under the same aggregate, entry, compression-ratio, CRC and text limits as `extractText`; it does not inspect arbitrary binary ZIP files. A governed success and hostile compressed-entry failure are in the archive suite. The catalogue, operation matrix and release manifest now identify 16 packages and 85 static operations, with the new operation classified `read`, no external effect and safe to replay. This adds one public capability contract and no dependency or Core API change. Post-addition gates passed: archive suite 3/3, Core check 586/586, governance 245/245, 17 packed consumers, 16 package manifests, 85/85 operation-matrix reconciliation and fixed-base quality with zero Core growth or unapproved execution references. This does not qualify disk extraction, general ZIP support or document ingestion.

## Initial performance observation

On Node 24.18.1, Linux x64 under WSL 2, one process registered an inert local `read` capability through the public `OperatorRuntime` API and executed 300 sequential one-step version 1.0 plans, verifying each result and then disposing the runtime. Registration took 49.747 ms; per-plan median was 0.061 ms and p95 was 0.220 ms; final heap used was 22.79 MiB. These are one-run observations, include process/JIT and local schema work, exclude any external provider, and do not establish throughput, memory growth, concurrency or distribution compatibility. The run used the built Core at the adopted baseline plus this archive-only change.

## Resource ownership and trust review checkpoint

| Resource | Owner and observed release path | Residual qualification |
| --- | --- | --- |
| SQLite handle | `createSqliteProvider` creates a `better-sqlite3` handle and exposes `close()`; the host owns invoking it after governed work settles. | Synchronous work cannot observe an in-flight abort; host shutdown ordering and concrete file permissions are host duties. |
| PostgreSQL pool | `createPostgresProvider` creates a `pg.Pool` and exposes async `close()` using `pool.end()`. | Host owns close and database role; statement/query timeout and late settlement do not prove remote effect reversal. |
| SMTP transport | `createSmtpProvider` creates an unpooled Nodemailer transport and exposes `close()`. | Host owns close; a sent message may survive cancellation. Local loopback SMTP is the only direct service evidence. |
| HTTP and developer responses | Each adapter uses `redirect: 'manual'`, an abort signal and bounded body reading with `reader.cancel()` in `finally`; late or malformed response paths cancel bodies. | Origin allowlists do not pin DNS or network route. Host transport and credentials remain trusted. |
| Filesystem handles | Package uses `finally` close paths around opened handles and tests late cancellation and partial create/copy cleanup. | Trusted root/ancestors and directory replacement races are documented limits, not a general filesystem sandbox. |
| MCP, intelligence, object storage, queue | Host supplies clients/providers; capabilities pass signals and validate outputs but expose no client disposal. | Host must close the concrete client after all active work settles and qualify it under failure and timeout. |

The existing SQLite/PostgreSQL operations use table allowlists, validated identifiers and bound scalar values. They do not expose arbitrary SQL. A `read` risk label is descriptive; database permissions and any functions, triggers, policies or virtual-table behavior remain part of the host's effect boundary. No automatic retry or exactly-once claim is supported by this review. No source change follows from this checkpoint; concrete host/provider cleanup tests remain open.

Driver research for the deferred engines: [MySQL2](https://github.com/sidorares/node-mysql2) is MIT-licensed, supports prepared statements and pools, and has no native binding requirement; [node-oracledb Thin mode](https://node-oracledb.readthedocs.io/en/v6.4.0/user_guide/appendix_a.html) avoids Oracle Client libraries for its documented version range; [Microsoft's Tedious guidance](https://learn.microsoft.com/en-us/sql/connect/node-js/tedious/connection-configuration?view=sql-server-ver17) requires explicit pooling, request sequencing and connection cleanup. These are candidate drivers, not installed dependencies or compatibility evidence. The six existing direct capability dependencies report MIT, MIT-0 or ISC licenses in their installed package manifests; all nine production lockfile audits found zero vulnerabilities. Current maintenance, transitive-license and new-driver review remains open.

## Current blockers and approval boundary

Docker integration is unavailable. MySQL, Oracle and SQL Server live compatibility cannot be asserted from the current environment. Provider-specific mutation and cleanup qualification also needs controlled accounts or local services. Any proposed change to locked Core contracts requires an explicit maintainer architecture decision under `AGENTS.md`; none has been requested or made. Package publication, merging and release promotion remain separate decisions.
