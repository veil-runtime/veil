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

## Hardening and qualification checkpoint, 2026-12-20

Implementation remains on `feature/capability-ecosystem` against the immutable adopted comparison base `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18`. The earlier `4e642996c910f97a0a30fb4c5e61d602c44736de` comparison and G1–G14 approval history above remain historical evidence; neither base nor the governance controls was changed.

The queue, object-storage, communication, intelligence, operations and PostgreSQL package suites now exercise provider rejection and an in-flight cancellation or deadline for each of their **24 static operations**. The HTTP suite exercises transport rejection for all eight operations. The developer suite covers dependency failure for all ten operations and in-flight deadlines for its seven service operations. SQLite covers provider failure for seven synchronous operations, and filesystem covers local failures for six operations, including no partial destination or overwrite. The dynamic MCP adapter has both provider-rejection and late-cancellation tests. Each failure asserts that no step result is published; the in-flight tests also release the late provider promise and confirm the runtime can then be disposed. This gives explicit dependency-failure evidence for **55 of 83 static operations**, explicit in-flight evidence for **31 of 83 static operations**, and separate dynamic-adapter evidence. The other 28 static operations are pure data, XML, archive, document and security transformations without an external provider; their existing suites and the packed consumer exercise bounded and invalid input, denial, pre-abort, zero deadline and invalid output. These counts describe the new matrices, not full operation qualification.

Security review of package-owned external effects found that developer-service HTTP errors left a response body open. `packages/capabilities-developer/index.js` now cancels the body before rejecting an unsuccessful status, and its local transport test confirms one cancellation and no published result. The review also confirmed the existing fixed Git argv, destination/origin checks, no-redirect behavior, bounded response reads, PostgreSQL table allowlist and bound values, and host-owned provider boundaries in the inspected packages. This was a focused review, not a completed external-service security assessment.

Read-only live integration probes through `OperatorRuntime` completed on 2026-12-20: `developer.github.repository` returned `veil-runtime/veil` with default branch `main`; `developer.github.pullRequest` returned PR 141 as closed; `developer.github.workflow` returned the active `CI` workflow; `developer.gitlab.project` returned `gitlab-org/gitlab` with default branch `master`; and `http.getJson` returned HTTP 200 for the public GitHub repository endpoint. Each used its real HTTPS transport, explicit origin/service configuration and a 15-second governed deadline. These probes establish narrow current public-service compatibility, without qualifying authenticated or mutating requests, service availability guarantees, Jira, or managed providers.

Final local gates after these changes: `npm run check` passed 586/586 Core tests and packed Core consumer; `npm run test:quality` passed 245/245; all seventeen official/contributor package suites passed (**66/66 test cases**, up from 54/54); five cross-package workflows passed; `node tools/qualify-capabilities.mjs` verified all seventeen repeatable packed artifacts and installed consumers; catalogue regeneration had no tracked drift (16 packages, 83 static operations). Audits with `--omit=dev --audit-level=low` passed for the root and all seven additional committed lockfiles. `npm run quality -- --base 4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` passed: Core source/test/harness gross and net LOC deltas remain zero, root lockfile and verification controls are unchanged, and governance reports no unapproved execution references. The first new cancellation tests failed at `OperatorRuntime.dispose()` with `Runtime has active work` because late provider promises had not yet settled; the tests now wait for settlement before disposal and pass. `git diff --check` passes.

The separate main security promotion changed while this work was underway. GitHub reports PR #141 merged by `mustaphakeraan-OR` at `2026-12-20T15:57:57Z`, merge commit `bc72bc9ec7259994fbfbe905b72f638c8cad32a2`; `main` points to that commit and Dependabot alert #63 is `fixed` as of `15:58:03Z`. The visible PR review list contains a Copilot `COMMENTED` response and no approving review, while the PR API still reports `reviewDecision: REVIEW_REQUIRED`. This record does not infer an independent approval or certify how the main ruleset was satisfied. No action on PR #141 was taken by this capability work, and its merge does not move the adopted capability comparison base.

Release-readiness limits remain: 24 local/external static operations lack per-operation in-flight cases (eight HTTP, seven SQLite, three Git and six filesystem); synchronous transformations and SQLite/Git commands cannot be interrupted once they block the event loop. The 28 pure transformations are mapped below and do not await providers. Real external Slack, Teams, SMS, cloud, model, authenticated GitHub/GitLab, Jira, developer-service mutations and managed PostgreSQL compatibility is unverified. Local MySQL integration is still unavailable: no native MySQL/MariaDB client or server is installed and the Docker Desktop binary reports WSL integration disabled. Oracle and SQL Server adapters, bounded ZIP extraction, document extraction and workbook reading remain unimplemented. HTTP/DNS routing trust, filesystem concurrent directory replacement and remote mutation uncertainty retain the limits recorded above. Publication, merge of the capability branch and release approval remain pending final scope and maintainer review.

The verified checkpoint was pushed to `origin/feature/capability-ecosystem` at `a548391` and opened as [draft PR #142](https://github.com/veil-runtime/veil/pull/142) against `develop`. The remote `develop` commit was still exactly `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` before the push. PR #142 is a reviewable checkpoint; hosted checks were queued or in progress when inspected, and it remains draft pending the qualification and review limits above.

### Pure-operation qualification inventory

All 28 operations below have a direct successful execution in their package suite, plus packed-consumer invalid-input, denial, pre-abort, zero-deadline and invalid-output checks. The semantic-failure column names the additional valid-schema failure tested locally; “schema only” means the operation has no separate semantic-failure fixture. These transformations do not await an external provider, so an in-flight provider cancellation case does not apply.

| Operation | Semantic failure evidence |
| --- | --- |
| `data.records.filterEquals` | Schema only |
| `data.records.select` | Schema only |
| `data.records.sort` | Mixed field types |
| `data.records.deduplicate` | Missing key field |
| `data.records.groupCount` | Non-string group |
| `data.json.canonicalize` | Malformed JSON |
| `data.csv.parse` | Malformed quoting |
| `data.csv.generate` | Missing string field |
| `data.records.sum` | Non-numeric field |
| `data.records.renameField` | Existing target field |
| `data.records.filterNumberRange` | Non-numeric field |
| `data.records.groupSum` | Non-numeric value |
| `data.text.replace` | Expanded output over limit |
| `data.json.selectPointer` | Missing field, invalid index and escape |
| `data.records.innerJoin` | Duplicate right key |
| `data.xml.parseTree` | DTD, malformed or over-depth XML |
| `data.xml.selectText` | Invalid element path |
| `data.xml.renameElement` | Mixed content transformation |
| `archive.zip.createText` | Unsafe or duplicate ZIP path |
| `document.markdown.table` | Row width mismatch |
| `document.html.report` | Schema only |
| `document.template.render` | Missing variable |
| `document.pdf.asciiText` | Non-ASCII line |
| `document.xlsx.generateStrings` | Row width mismatch or invalid XML character |
| `security.text.redactKnownPatterns` | Schema only |
| `security.digest.verifySha256` | Non-hex digest |
| `security.html.escapeText` | Schema only |
| `security.path.validateRelative` | Traversal and malformed path |

The inventory closes the pure-operation mapping task for local Linux qualification. It does not add external parser, viewer or platform compatibility evidence and does not change the release-readiness limits above.

## Final local qualification and release candidate, 2026-12-20

The preceding checkpoints remain historical evidence. The current candidate has **16 independent official packages, 84 static operations, one host-configured MCP adapter, and one third-party example**. The added operation is `archive.zip.extractText`, a strict bounded in-memory ZIP text reader. [The operation matrix](capability-operation-qualification.md) gives an explicit disposition for each static operation and the dynamic adapter. Its `B`, `H`, `M` and `U` codes identify limits or environment-specific work, rather than treating inventory membership as behavioral qualification. The [release manifest](capability-release-manifest.json) records package versions, public exports, peer dependencies, dependencies, license, packed contents and artifact digests. Both are candidate evidence; publication remains a separate maintainer action.

Cancellation and lifecycle review used `OperatorRuntime`, `JobManager` and the Core lifecycle/state-isolation tests. A cancelled or timed-out provider promise that has not settled leaves active work in the runtime. The job is terminal with an inconclusive outcome; `execution.unsettled` records the transition, capacity and disposal remain blocked, and `work.settled` records eventual settlement. The earlier `Runtime has active work` test failures were therefore accurate lifecycle enforcement, not evidence of a Core defect. The revised tests release the held provider and wait for settlement before disposal. All eight HTTP and six filesystem operations now have per-operation **in-flight cancellation and deadline** cases. They check no late result/event mutation, active-work accounting, eventual settlement, and resource cleanup; the HTTP suite also checks late response body cancellation and a real streaming connection close. Filesystem tests cover handles and create/copy rollback. Other asynchronous provider suites cover both termination modes for each operation. Cancellation does not imply reversal or prevention of an external effect already initiated.

The locally controlled environments are disposable loopback HTTP servers, a loopback SMTP server, isolated filesystem roots, an isolated SQLite database, temporary Git repositories, host-supplied fixture providers, and a host-fixed MCP tool. Authenticated GitHub-format issue creation and workflow dispatch were exercised only against a local loopback service, including rejected credentials, denied permission, accepted mutations and malformed responses. Those fixtures establish request/response and governance behavior, not live GitHub compatibility. Earlier public-service read-only GitHub and GitLab probes remain the only live hosted compatibility evidence. Managed provider compatibility is shown as `U` in the operation matrix where absent. No production mutation was performed.

Security review resolved two actionable response-resource issues: HTTP and developer service adapters now cancel response bodies for late or unusable responses. The ZIP reader imposes compressed and expanded byte limits, entry count and text limits, a decompression output ceiling, UTF-8/CRC validation, path containment, duplicate rejection, and rejection of links, ZIP64, data descriptors and unsupported entries. It writes no files. Existing filesystem path/link controls and database allowlisted identifiers/bound values were reviewed. CSV output preserves formula-leading data; spreadsheet consumers must apply their own formula policy. Operations diagnostics can expose host-supplied secrets and must be authorized as sensitive. Remaining environment-specific risks are DNS/redirect routing trust, filesystem directory replacement races, host provider resource handling, and uncertainty of already-issued external mutations; the matrix and package documentation scope these limits. No Core contract or governance control changed.

Outstanding implementations were assessed as follows:

| Item | Disposition and technical basis |
| --- | --- |
| MySQL | Deferred. No controlled MySQL/MariaDB server, client or Docker-enabled environment is available here. An adapter claiming compatibility from a mock alone would be misleading; live protocol, credentials, transaction and cleanup tests are prerequisite. |
| Oracle Database | Deferred. No controlled Oracle service or credentials are available. Driver selection and thin/thick capability, bind behavior, timeouts and disposal require a representative database. |
| SQL Server | Deferred. No controlled SQL Server service or credentials are available. Driver and database-version compatibility, connection disposal and transaction failure behavior need a representative service. |
| Bounded ZIP extraction | Implemented as `archive.zip.extractText` for a strict stored/DEFLATE UTF-8 in-memory subset. Filesystem extraction, links and exotic ZIP formats are deliberately outside its contract. |
| Workbook reading | Deferred. Existing XLSX generation is bounded, but a reader must bound each ZIP/XML part, shared-string expansion, cell counts and total memory. A safe reader cannot be claimed from the current `fflate` whole-archive unzip API without an independently enforced inflation ceiling and malformed workbook corpus. |
| PDF/Word extraction | Deferred. Existing PDF support emits only bounded ASCII text. General extraction needs parser-specific malformed-file and resource limits and viewer compatibility evidence. |
| Filesystem move/temp management, additional HTTP webhook/developer actions, cloud-vendor adapters and broad data validation | Deferred. These are not required to qualify the existing 84-operation surface; each needs a defined effect/replay contract and relevant provider environment or parser bounds before entering the static catalogue. |

PR #141 was inspected read-only. GitHub reports merge commit `bc72bc9ec7259994fbfbe905b72f638c8cad32a2` at `2026-12-20T15:57:57Z` and fixed alert #63. The visible reviews contain only a Copilot `COMMENTED` review, and the PR API reports `REVIEW_REQUIRED`; no approving review is visible. Main ruleset `protect-main` (id 20888435) required one approving review and resolved threads. Its history shows an `always` bypass actor with user id 291511377, matching the merging maintainer, configured before this merge. That establishes bypass eligibility, **not** that this merge used it. The available organization audit-log endpoint returned 404, so the specific merge authorization path remains unproven. No branch rule or history was changed, and this observation does not affect the immutable `4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` quality base.

Final local gates: `npm run check` passes 586/586 Core tests, build and packed Core consumer; `npm run test:quality` passes 245/245; all sixteen official package suites plus the contributor suite pass **73/73** tests; five cross-package workflow tests pass; `node tools/qualify-capabilities.mjs` verifies all 17 fresh packed consumers; catalogue regeneration yields exactly 16 packages and 84 static operations with no unintended drift. The operation matrix has exactly 84 unique rows matching the catalogue, plus its separate dynamic MCP row. All nine committed npm lockfiles audit with zero findings under `--omit=dev --audit-level=low`. All 16 release-manifest integrity hashes, packed byte sizes and file lists match fresh `npm pack --dry-run --json` output. `npm run quality -- --base 4dbef752bec8c5f442d7ba045e8fb9ccf75d6a18` passes with zero Core source/test/harness LOC change, no changed root lockfile or verification control and no unapproved execution reference. An initial governance rerun found a direct capability `execute` call in the new ZIP test; that assertion was removed in favor of its governed-plan assertion, and 245/245 passed on rerun. The archive suite passes after the correction. `git diff --check` passes. Hosted PR #142 results are tracked by its GitHub checks.

Release preparation is complete for local package and governance review; live provider qualification, host-specific resource cleanup, synchronous cancellation limits and maintainer release approval remain explicit gates before claims of universal compatibility or publication.
