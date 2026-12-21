# Ecosystem completion: 33-work-package reconciliation

This reconciles the candidate against the work-package ledger in [the execution record](ecosystem-completion-execution.md). The repository does not contain a verbatim copy of the original directive, so this matrix uses that 33-row ledger and its recorded acceptance prerequisites. Baseline `0546abf8e5d6e54154dfc9dec796032f52e5ca1c` and historical evidence remain unchanged. **Implemented** means locally implemented and qualified within the stated fixture; it does not mean governance approval or broad provider compatibility.

| WP | Objective | Disposition | Evidence and remaining acceptance work |
| --- | --- | --- | --- |
| 01 | Adopted baseline verification | Completed verification | PR #142 and baseline gates are recorded; base is fixed. |
| 02 | Ecosystem gap analysis | Completed assessment | Inventory and domain-by-domain utility, risk, ownership and qualification decisions are recorded. |
| 03 | MySQL | Implemented locally; governance blocked | Eight operations passed disposable MySQL 8.4.13, rollback, role and closure tests. Exact driver call awaits trusted review; managed MySQL/MariaDB are unverified. |
| 04 | Oracle | Implemented locally; governance blocked | Seven Thin-mode operations passed disposable Free Lite 23.26.4.0.0. Production and fixture execution sites require separate trusted reviews; other versions and Thick mode are unverified. |
| 05 | SQL Server | Implemented locally | Eight operations passed disposable 2022 Developer tests. Remote unencrypted configuration is rejected. Other versions, Azure/auth modes and procedure output binds remain unverified. |
| 06 | Database consistency | Completed assessment | Five providers use table allowlists and bound values. Provider-specific timeout, cancellation, transaction and host ownership differences are documented; live driver termination is unproven. |
| 07 | Bounded workbook reading | Partially implemented | Strict inline-string and ordinary bounded multi-sheet readers now cover shared strings, numbers and cached formula values in a Python ZIP fixture. Date-format fixtures, broader malformed corpus and office-suite compatibility remain outstanding. |
| 08 | PDF text extraction | Partially implemented | Exact one-page ASCII PDF reader verifies bytes against the package writer and rejects hostile local changes. General native-text extraction, isolated parser and independent fixtures remain. |
| 09 | Word/DOCX extraction | Partially implemented | A strict three-part DOCX reader extracts bounded paragraphs, headings and tables, rejects unsupported parts and active content, and passes a synthetic Python ZIP fixture and hostile local cases. General office-suite Word files, independent compatibility and broader malformed corpus remain outstanding. |
| 10 | Secure filesystem archive extraction | Partially implemented | In-memory ZIP text create/read/inspect and inflation-ratio ceiling pass. A governed Linux host workflow writes validated text entries under a trusted root and exposes partial effects after link collision. A general disk operation still needs destination race, overwrite, rollback/partial-failure and cross-OS contracts. |
| 11 | Structured data | Completed assessment | Existing data/XML/security coverage and reasons to defer generic YAML/schema work are documented. |
| 12 | Filesystem | Completed assessment | Six Linux scoped operations qualified; new mutation/race policy remains a separate future prerequisite. |
| 13 | HTTP/network | Completed assessment; fixture corrected | Eight operations and local transport tests exist. DNS-pinned egress and new protocols need host policy; the late-settlement fixture timer has been corrected without extending its limit and passed isolated and concurrent reruns. |
| 14 | Communication | Completed assessment | Local SMTP qualified; hosted Slack/Teams/SMS compatibility belongs to WP-28. |
| 15 | Storage/queues | Completed assessment | Host-backed contracts pass in-memory fixtures; real provider behavior belongs to WP-28. |
| 16 | Developer services | Completed assessment | Local Git and loopback service evidence exists; hosted mutation compatibility belongs to WP-28. |
| 17 | Intelligence/MCP | Completed assessment | Host-injected operations and fixed-tool adapter qualified; concrete host/tool compatibility belongs to WP-28. |
| 18 | Additional domains | Completed assessment | Operations/security cover current utility; enterprise/cloud additions lack named API and fixtures. |
| 19 | Core architectural completeness | Completed assessment | Public contracts, plan/router/runtime boundary, value-ownership ADRs, capacity and recovery were reviewed; no new locked-contract decision is justified. Legacy 1.0 aliases remain characterized. |
| 20 | Lifecycle/concurrency | Partial | Deterministic capacity, cancellation and late-settlement tests pass; one eight-wide inert profile completed. Real provider concurrency and longer-lived measurement remain. |
| 21 | Resource cleanup | Partial | Database pool/connection, HTTP body and filesystem handle paths reviewed; host-backed concrete-client cleanup matrix remains. |
| 22 | Security/trust | Partial | ZIP/path/database/HTTP/admission tests and audits exist; adversarial new-document parser and broader database review remain. |
| 23 | Reliability/recovery | Partial | Durable reconciliation/idempotency tests and external-effect uncertainty are documented; concrete provider retry and interruption semantics remain. |
| 24 | Performance | Partial | Short sequential, eight-wide, SQLite-backed and 256 KiB-input inert profiles completed; repeatable long-run and real-provider profiles remain. |
| 25 | Independent contribution | Completed local qualification | Contributor suite and fresh packed consumer pass with new packages present. |
| 26 | Compatibility | Partial | Node 24 Linux and disposable database versions are qualified. New-package macOS/Windows, managed providers and other Node/driver versions remain unverified. |
| 27 | Operation matrix | Partial | All 112 static names match catalogue; installed contract evidence exists. Deeper live/provider and document compatibility cases remain marked precisely in matrix. |
| 28 | External providers | Partial; environment dependent | Disposable PostgreSQL/MySQL/Oracle/SQL Server and loopback SMTP qualified. Hosted communication, storage, queues, developer APIs, managed databases and host tools require controlled accounts or compatible infrastructure. |
| 29 | Cross-package workflows | Partial | Five adopted workflows and one disposable MySQL-to-data V2 flow passed. Oracle/SQL Server-to-data fixtures, bounded workbook-to-storage and Linux archive-to-files workflows also pass. Live Oracle/SQL Server composition and broader document/disk archive flows remain. |
| 30 | Distribution | Completed local qualification | 20 packed consumers and 19/19 candidate release-manifest dry-run packs pass. Publication is a separate decision. |
| 31 | Dependencies/licences | Partial | Twelve production lockfile audits found zero advisories; licence metadata is present and Oracle install script inspected. Full transitive source/licence and install-policy review remains. |
| 32 | Catalogue/evidence | Completed local reconciliation | Generated catalogue has 19 official packages and 112 static operations; matrix matches exactly. |
| 33 | Final qualification/adoption | Blocked | Core check passes; governance inventory fails on three new sites and fixed-base quality cannot trust candidate-only approvals. Hosted CI and maintainer adoption have not occurred. |

## Execution order and genuine blockers

WPs 07–10 retain outstanding foundational implementation beyond their strict subsets. XLSX, PDF and DOCX readers cover bounded formats; broader document semantics and disk extraction still need independent compatibility, hostile corpora and disk-effect contracts before claiming completion. WPs 20–24, 27, 29 and 31 contain independent local review or fixture work. WP-26 and the hosted portions of WP-28 require environments or accounts that are not established by local evidence.

The first bounded contracts and hostile fixture requirements are specified in [reader readiness](document-archive-reader-readiness.md). Strict XLSX, PDF and DOCX subsets have local tests, while broader readers and a general disk extractor remain unqualified.

The present governance checker reads trusted approvals from the **comparison-base** approval manifest (`tools/quality-governance.mjs`, `checkGovernance`). Base `0546abf8e5d6e54154dfc9dec796032f52e5ca1c` predates all three database sites. Adding approvals only in this candidate cannot authorize them. Normal review was authorized for each site, but a maintainer must decide a trusted approval source or adoption sequence that preserves the immutable comparison base and scanner controls. Until then, WP-33 remains blocked even if the remaining engineering work passes.

## Security, ownership and qualification limits

| Boundary | Confirmed local evidence | Remaining limit |
| --- | --- | --- |
| Core architecture | Public root/SDK, `ExecutionPlan`, router, `OperatorRuntime` admission, versioned value ownership, capacity, durability and recovery tests pass. | Legacy 1.0 value aliases are characterized; no new Core defect or locked-contract amendment is established. |
| Database access | All five packages validate table identifiers and bind values. MySQL, Oracle and SQL Server disposable tests cover mutations, rollback, denial and closure. | Database roles, triggers/functions/procedures, transport settings and effects after cancellation remain host/provider concerns. No remote termination or exactly-once claim. |
| Resource closure | SQLite handle, PostgreSQL/MySQL/Oracle/SQL Server pools, Oracle cursor/connection, filesystem handles and HTTP bodies have reviewed closure paths and local tests. | Host-injected storage, queue, communication, intelligence and MCP clients require concrete host closure tests after work settles. |
| Archive and filesystem | Strict in-memory ZIP text limits, inflation ratio, path/link rejection and Linux scoped file tests pass. A governed Linux text-entry workflow reports a visible partial effect. | No general disk extraction contract; hostile directory replacement, overwrite policy and cross-OS partial effects are unresolved. |
| HTTP/network | Origin checks, manual redirects, bounded bodies and cancellation fixtures pass; a fixture timer started too early and is now measured after release. | Origin allowlists do not pin DNS or routing; real hosted and long-run transport reliability are unverified. |
| Performance/compatibility | One Node 24 Linux/x64 sequential, eight-wide, SQLite and large-input inert profile completed; package distribution passed Linux packed consumers. | Samples are short and provider-free. New database package behavior on Windows/macOS, other Node versions and managed services is unverified. |
| External providers/workflows | Disposable PostgreSQL/MySQL/Oracle/SQL Server, loopback SMTP, five baseline workflows, live MySQL V2, Oracle/SQL Server fixture V2, bounded workbook and Linux archive-to-files flows are recorded. | Hosted providers and live Oracle/SQL Server composition need controlled environments; general document and disk extraction flows remain. |
