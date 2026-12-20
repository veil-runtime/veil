# Capability ecosystem execution record

Updated: 2026-12-20. Branch: `feature/capability-ecosystem`.
Fixed comparison base: `4e642996c910f97a0a30fb4c5e61d602c44736de` (the clean `develop` head at initiative start). Do not move this base to improve quality results.

Milestone commits: `3eeb1e2c63fd5a896579f82d30dfdaa042823147` (data/filesystem/HTTP), `31b51eff65cadd5e09204182c4f7f145e0712877` (database/communication/document/developer), `00a05fa1c70652bcb434e7c8fcaa648612767348` (cloud/security/intelligence/MCP), `28129b8` (qualification/contributor artifacts), `109e370` (XML/ZIP creation), `b7b1ebe` (developer-service operations), and `94a867d` (qualification extension).

## Approved scope and architecture

The maintainer approved WP-01 through WP-20 and independent, explicitly registered capability packages with Core peer dependencies. Core `v0.1.0-arch-lock` execution contracts remain locked. Packages use the public `CapabilityModule` shape; no Core contract or root export has changed. Package code is trusted in-process. Catalogue metadata is passive and never grants execution authority. No central registry or new schema validator is introduced.

## Work package status

| WP | Status | Current result / next executable work |
| --- | --- | --- |
| 01 Contract baseline | Implemented locally | Public Core 1.1.0 API, schema subset, registration and existing tests inspected; packed consumer verification recorded. |
| 02 Authoring foundation | Implemented locally | Explicit factories, peer ranges, package metadata and catalogue generation in sixteen packages; third-party example qualified. |
| 03 Pure pilot | Implemented locally | Fifteen deterministic data operations and focused tests; broader expansion underway. |
| 04 Local pilot | Implemented locally | Six Linux confined file operations and focused tests; broader cancellation/race qualification pending. |
| 05 HTTP pilot | Implemented locally | Eight HTTP operations and real local server tests; external compatibility unverified. |
| 06 Composition/qualification | Implemented locally | Seventeen-package packed consumer and five governed cross-package workflows pass; per-operation failure matrices pending. |
| 07 Catalogue/contribution | Implemented locally | Per-package and aggregate generated catalogue, contributor guide, example and qualification status conventions; publication review pending. |
| 08 Data expansion | In progress | Fifteen record/JSON/CSV/text operations and three bounded XML operations; structured validation and broader conversions pending. |
| 09 Filesystem/archive expansion | In progress | Read, metadata, hash, create only write, copy, directory list and bounded ZIP creation; move, ZIP extraction and temp management pending. |
| 10 HTTP/web expansion | In progress | GET/JSON/pagination, JSON mutations, DELETE and GraphQL POST; webhooks and wider validation pending. |
| 11 Databases | In progress | Seven SQLite and three PostgreSQL operations, with real local tests. MySQL local service blocked; Oracle and SQL Server pending. |
| 12 Communication | In progress | Local SMTP and host-supplied Slack, Teams, SMS adapters; external verification pending. |
| 13 Documents/spreadsheets | In progress | Markdown, HTML, text template, bounded ASCII PDF and XLSX generation; extraction, Word and workbook reading pending. |
| 14 Developer tooling | In progress | Git metadata, GitHub/GitLab/Jira reads, GitHub PR/workflow inspection, issue creation and workflow dispatch; other service mutations pending. |
| 15 Cloud/storage | In progress | Object storage and queue foundations with local providers; cloud vendor compatibility pending. |
| 16 Security/operations | In progress | Redaction, integrity, HTML escape, path validation, health and diagnostics. |
| 17 Intelligence/MCP | In progress | Five host-injected intelligence operations plus one dynamic, host-fixed MCP adapter. |
| 18 Cross-package composition | Implemented locally | Five governed workflows cover HTTP/data/filesystem/SQLite/document/communication/XML/storage and developer issue/CI operations. |
| 19 External contributor | Implemented locally | Third-party namespace example built, tested, packed, consumed and registered without Core modification; publication review pending. |
| 20 Final qualification | In progress | Consolidated Core/package/catalogue/governance gates pass locally; individual failure matrices, external evidence and release review remain. |

## Capability inventory

| Package | Operations | Qualification so far |
| --- | --- | --- |
| `@veil-runtime/capabilities-data` 0.1.0 | Record filter/select/sort/deduplicate/group/count/sum/rename/range/group sum/inner join, JSON canonicalize/pointer selection, CSV parse/generate, text replace (15) | Contract, governance and functional tests pass (4/4). No external effects. |
| `@veil-runtime/capabilities-xml` 0.1.0 | XML parse tree, direct-child text selection, element rename (3) | Bounded parser, DTD rejection and governance tests pass (4/4). No external effects. |
| `@veil-runtime/capabilities-archive` 0.1.0 | Bounded text ZIP creation (1) | Functional and governance tests pass (2/2); extraction deferred for output-limit safety. |
| `@veil-runtime/capabilities-filesystem` 0.1.0 | Text read/create, metadata, SHA-256, copy, directory list (6) | Contract, governance, functional and local filesystem tests pass (3/3). |
| `@veil-runtime/capabilities-http` 0.1.0 | GET, JSON GET, paginated GET, JSON POST/PUT/PATCH, DELETE, GraphQL POST (8) | Contract, governance, functional and real local HTTP tests pass (5/5). External service verification not claimed. |
| `@veil-runtime/capabilities-sqlite` 0.1.0 | Table/column list, row select/insert/transactional batch insert/update/delete (7) | Local SQLite and governance tests pass (4/4), including transaction rollback. Other database services unverified. |
| `@veil-runtime/capabilities-postgres` 0.1.0 | Approved table list, parameterized bounded select and insert (3) | Temporary PostgreSQL 18 cluster and governance tests pass (3/3). Managed service compatibility unverified. |
| `@veil-runtime/capabilities-communication` 0.1.0 | SMTP send, Slack/Teams post, SMS send (4) | Local SMTP and provider fixture tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-document` 0.1.0 | Markdown table, HTML report, text template, ASCII PDF, XLSX string workbook (5) | Functional tests pass (3/3). PDF/Excel viewer compatibility unverified; independent ZIP/XML parser accepted XLSX structure. |
| `@veil-runtime/capabilities-developer` 0.1.0 | Git branch/commit/status, GitHub repository/PR/workflow reads, GitLab project, Jira issue, GitHub issue creation/workflow dispatch (10) | Temporary Git and local HTTP tests pass (3/3), including denied mutation zero requests. External services unverified. |
| `@veil-runtime/capabilities-object-storage` 0.1.0 | Text get/put, delete, key list (4) | In-memory provider and governance tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-queue` 0.1.0 | Send/receive/acknowledge/inspect (4) | In-memory provider and governance tests pass (3/3). External services unverified. |
| `@veil-runtime/capabilities-security` 0.1.0 | Known-pattern redaction, SHA-256 verification, HTML text escape, relative-path validation (4) | Contract, governance and functional tests pass (3/3). |
| `@veil-runtime/capabilities-intelligence` 0.1.0 | Classify, extract, summarize, embed, retrieve (5) | Deterministic provider and governance tests pass (3/3). External providers unverified. All have `write` risk. |
| `@veil-runtime/capabilities-operations` 0.1.0 | Single/batch health checks, metadata read, named diagnostic (4) | Host fixture and governance tests pass (3/3). External systems unverified. |
| `@veil-runtime/capabilities-mcp` 0.1.0 | Dynamic host-fixed adapter, zero static catalogue operations | Factory-level local tests pass (3/3). Each configured tool requires its own qualification and generated catalogue entry. |

Total locally implemented: **83 meaningful static official operations**, one dynamic MCP adapter, plus one third-party contributor example. Each package owns its own manifest, metadata, catalogue and tests. Package versions and most capability versions are 0.1.0; Core peer range is `>=1.1.0 <2`.

## Verification and limitations

- `npm test` in all sixteen official packages and the contributor sample: 54/54 test cases passed on the final consolidated run.
- `npm pack --dry-run --json` and packed consumer for each package: intended distribution files with `LICENSE` and `NOTICE` only.
- `node tools/qualify-capabilities.mjs`: all sixteen official packages and the third-party sample passed repeatable pack, fresh install, CommonJS/ESM imports, public registration, catalogue/manifest identity, TypeScript declaration compilation and installed production audit. The packed consumer rejects invalid root input, denies valid schema input, proves pre-abort/zero-deadline no-entry behavior, and rejects a synthetic invalid output for each delivered operation. The dynamic MCP adapter is tested with one host-fixed local configuration and excluded from static catalogue counts. A first expanded run failed with `npm audit` `ENOLOCK` because the temporary consumer used `npm install --no-save`; the verifier now saves its temporary lockfile and passed on rerun.
- `node --test examples/capability-ecosystem/*.test.js`: 5/5 passed. Real local HTTP/filesystem/SQLite and local communication/storage fixtures establish denied mutations with zero provider effects.
- `npm run check`: passed, 586/586 Core tests and packaged Core verification, including ESM/CJS, memory/SQLite reopen and installed dependency audit with zero vulnerabilities.
- `npm run quality -- --base 4e642996c910f97a0a30fb4c5e61d602c44736de`: passed on the 83-operation tree including the developer-workflow example; 290 candidate files parsed. Fixed-base Core source, test and harness LOC deltas are zero; root dependencies and lockfile unchanged. The quality harness counts only Core `src/`, `test/` and its own files for LOC, while its governance scanner also covers package source. Earlier transient findings for the root script and dynamic provider extraction in intelligence/operations were resolved without changing base or controls.
- Filesystem package requires Linux procfs and a trusted configured root and ancestors. It rejects traversal, symbolic and hard links for files and caps file size at 200000 bytes. It does not claim hostile concurrent directory replacement resistance.
- HTTP origin allowlisting assumes trusted DNS and network routing. Redirects are rejected. Credentials are host supplied. Mutations may have uncertain remote effects, so automatic retries are absent. No real external compatibility has been tested.
- MySQL local verification is blocked: no server/client/driver is installed, Docker Desktop WSL integration is unavailable, and installing the available MariaDB system package requires unavailable sudo credentials. No mock-only MySQL implementation was created. Oracle and SQL Server remain unimplemented and unverified.
- XLSX generation uses package-owned `fflate@0.8.4` (MIT, zero direct dependencies). Its package audit found zero vulnerabilities. The generated ZIP/XML passed an independent Python standard-library parse, but Excel viewer compatibility remains unverified. PDF extraction, Word and workbook reading remain deferred pending bounded parser review.
- XML uses package-owned `saxes@6.0.0` (ISC); DTDs are rejected and byte/depth/node/text limits apply. Namespace processing and mixed-content transformation are not claimed. The local production audit found zero vulnerabilities.
- ZIP creation is bounded; extraction is blocked because the available decompressor does not establish a hard output cap during inflation for dishonest archives. No unsafe extraction was added.
- PostgreSQL local integration starts a temporary PostgreSQL 18 cluster and uses a host table allowlist and bound parameters. Early fixture attempts failed on an unwritable default socket directory and absent default database; the test now uses its own socket directory and the `postgres` database. Managed PostgreSQL service compatibility is unverified.
- `LICENSE` and `NOTICE` are included in every package artifact. No package has been published, merged or deployed.
- Per-package suites do not yet cover every requested failure, timeout, cancellation or cleanup path for every operation. No publication, merge or deployment has occurred.

## Dependency consolidation checkpoint, 2026-12-20

The remote `develop` head remains the original fixed base `4e642996c910f97a0a30fb4c5e61d602c44736de`. The capability milestone before this checkpoint is `72abdbf`. Three open Dependabot PRs target `develop`: #137 updates the pinned `actions/deploy-pages` 5.0.0 to 5.0.1; #138 updates both pinned `actions/setup-node` uses from 7.0.0 to 7.2.0; #139 updates only the root lockfile resolution of `tsx` 4.23.15 to 4.23.16. Each had successful CI and CodeQL, no submitted review, and no merge conflict when inspected. The Actions PR diffs also changed workflow modes from 100755 to 100644; the consolidated candidate retains the original modes. Previously closed dependency PRs #114–#116 were superseded by adopted WP-01 maintenance and are not open work.

The fresh root audit identified transitive, development-only `semver` 7.8.5 (GHSA-rfgr-cjwv-66j6, moderate); the candidate resolves it to 7.8.6. GitHub security alert #63 identifies the starter client's locked Vite 8.3.5 (GHSA-p4f5-76q4-ffq7, critical if its dev server is exposed to the network). The candidate pins Vite 8.3.7 and refreshes its Rolldown graph. This fixes the `develop` starter lockfile; the default `main` alert remains until a separately governed promotion. All committed npm lockfiles in the prospective integration tree audit with zero vulnerabilities. No other open security update PR or failed current CI check was found.

Consolidated candidate commit `1d807acbd1a571b76d3973342a78ff793c1b0c17` is on `chore/dependency-baseline-2026-12-20`, draft PR #140. Its five changed files are `.github/workflows/ci.yml`, `.github/workflows/pages.yml`, root `package-lock.json`, and the starter client `package.json` and `package-lock.json`. `npm run check` passes 586/586 Core tests and packed Core consumer; the starter client's `npm ci`, build and audit pass; documentation verifier tests pass 7/7. All four hosted PR #140 CI jobs pass. No Core contract, package source, root export, scanner or quality control changed. PRs #137–#139 are retained until #140 is adopted, then they are superseded by it.

The prospective local merge `28abfa8` combines `72abdbf` and `1d807ac` without conflicts. This is **integration evidence, not upstream adoption**. On that tree, `npm run check` passes 586/586; all sixteen official package suites plus the contributor suite pass 54/54; five governed cross-package workflows pass; the packed consumer qualifies all seventeen packages; catalogue regeneration has no diff (16 packages, 83 static operations); all sixteen Core peer ranges remain `>=1.1.0 <2`. The initial parallel package/cross-workflow attempt ran before local build and dependency installation and failed with missing `dist/index.js` and `fflate`; the sequenced reruns pass with no code change. No operation-level hardening was begun.

Fixed-base `npm run quality -- --base 4e642996c910f97a0a30fb4c5e61d602c44736de` exits 2 on both the maintenance candidate and prospective merge. Core source, test and harness LOC deltas remain zero and no verification control changed. The root lockfile hash change invalidates fourteen existing Core VEIL-GOV-001 approvals in six source files; `npm run test:quality` passes 244/245 with one corresponding inventory failure. These findings require exact-context maintainer approval renewal under the existing hash-bound governance mechanism. Moving the comparison base or editing controls would conceal the finding and is not an accepted resolution. Therefore #140 remains draft and `develop` and the capability branch have not been synchronized to a newly adopted baseline. After maintainer renewal and normal PR review/adoption, record the immutable `develop` merge SHA as the updated qualification base, rerun fixed-original and updated-base comparisons, synchronize the capability branch, and close superseded PRs. The original fixed-base evidence remains preserved above.

## Adopted dependency baseline, 2026-12-20

The preceding checkpoint is historical. Mustapha Keraan, Veil maintainer, explicitly approved G1–G14 individually and collectively on 2026-12-20 for PR #140 candidate `28a0a25` and the exact 153-file Core context with only root `package-lock.json` SHA-256 changed. The [renewal request](dependency-baseline-2026-12-20-renewal.md) lists all fourteen site anchors and old/new context hashes. Commit `5482703` changes one approved context-member hash and fourteen dated rationales; it changes no scanner, baseline, Core source or test. Post-renewal `npm run test:quality` passes 245/245. The original `4e64299` comparison remains exit 2 because that immutable base cannot trust the later approved manifest; its review-required control finding and fourteen invalidated sites remain visible.

PR #140 passed hosted build and Ubuntu/macOS/Windows filesystem-security jobs, was marked ready for review and merged through the normal `develop` PR path. **Adopted immutable dependency baseline:** `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18`. Remote `origin/develop` was fetched and confirmed at that exact commit, with `5482703` in its ancestry. Dependabot PRs #137, #138 and #139 were closed as superseded after adoption. No direct branch update or main ruleset bypass was used.

The capability branch merged `origin/develop` at `5f7af94` without conflicts. Core public source, root package manifest and governance controls match the adopted baseline; all sixteen package Core peers still require `>=1.1.0 <2`. `npm ci` preceded `npm run check` (586/586), `npm run test:quality` (245/245), local package installs and seventeen package/contributor suites (54/54). Five cross-package workflow tests pass. All committed npm lockfiles audit with zero vulnerabilities. Every package catalogue and the aggregate catalogue regenerated without tracked drift (16 official packages, 83 static operations). The 17-package packed-consumer verification passes. `npm run quality -- --base 4e642996c910f97a0a30fb4c5e61d602c44736de` remains exit 2 with the approved manifest review finding and historical invalidations; `npm run quality -- --base 4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` passes with zero Core source, test or harness LOC delta and no control change. The original comparison evidence is preserved, and `4dbef75` is the immutable comparison base for subsequent capability hardening.

Default-branch security promotion is separate: PR #141, head `223c598`, applies only the starter client's Vite 8.3.7 manifest and lockfile to `main`, with no capability package or website/workflow change. Candidate Core check passes 586/586; client build and audit pass with zero vulnerabilities; quality against `ded180f` passes; documentation and release verifier tests pass (7/7 and 9/9); local Jekyll render passes 107 pages and 17,180 local links/assets/fragments; current deployed website smoke passes. All hosted PR #141 CI and CodeQL checks pass. The active main ruleset requires one independent approving review and resolved threads, so PR #141 remains unmerged and the default-branch Vite alert remains open. The PR changes no Pages-trigger path; its merge should not deploy Pages. Main promotion, alert clearance and post-merge website checks remain pending that normal review.

## Next executable tasks

1. Finish per-operation dependency-failure, in-flight timeout/cancellation and cleanup evidence beyond the shared qualification suite.
2. Continue external integration and database adapters where real local or controlled service verification is available, without adding placeholder operations.
3. Complete final review and adoption qualification; the milestone is not a release approval.
