# Veil Core v1.0.0 final readiness provenance proposal

Date: 2026-12-03. Status: **prepared for maintainer review; publication on hold**.
This is additive evidence. Task 18 and Task 19 records remain historical and
unchanged. No tag, publication or release authorization is asserted here.

## Adopted source and governance

The locally available `origin/main` ref is
`5d14cd5b2d2168454d56d27a98c95d66695bd608`, tree
`005a59ac73dc70a0127c0ebd71bd86d53fde5e7d`. Its second parent,
`e5b532dcf55bcfc9b0b7b9b41ee9b743d6c70c80`, has tree
`4176637b2d38919651875694381ab03d7c172546`. The merge changes nine
documentation/showcase files relative to that second parent. The working
checkout is at that parent, not at main; it also contains the uncommitted
documentation corrections in this task.
All package inputs (`package.json`, `package-lock.json`, root `README.md`,
`LICENSE`, `NOTICE`, `src/`, and build configuration) match the main commit.

The committed governance manifest contains seven renewed Core approvals dated
2026-12-02 for the 140-member candidate context digest
`4cd8a2a577f5576c224a369873a9e074b1adaa70342fcb83b09cd17618764790`.
This approval was adopted before the main merge. The Task 18 unsigned
reconciliation and Task 19 renewal packet describe their earlier states; their
pending-approval wording is historical, not the current governance status.

## Fresh local verification

Environment: Node v24.18.1, npm 11.16.0, Linux x64 on WSL2.

| Check | Result |
| --- | --- |
| `npm run check` | Passed outside the sandbox: typecheck, 530/530 tests, clean build, package consumer verification (ESM, CommonJS, declarations, memory and SQLite reopen), installed production audit and repeat-pack equality. The sandboxed attempt failed five process-sensitive test files; the unchanged command passed outside the sandbox. |
| `npm pack --ignore-scripts --pack-destination /tmp --json` | `veil-runtime-core-1.0.0.tgz`, 32,373 bytes, 130,548 unpacked bytes, 112 files (108 `dist/` files plus `LICENSE`, `NOTICE`, `README.md`, `package.json`). |
| Tarball SHA-256 | `79c4149213a1907d81b36d0efc6b6768caf405086b87d34898fc879dc28c6ca2`, identical to Task 18. |
| npm integrity | `sha512-n0T/vpBSTzx2p5TIEiPw9vYZ49BNdnmkVwvQZ0c2utmGPp4hE4yFsnBfj7mEwY5CXtmwK8nsklzgMub1Ubb8AQ==`, identical to Task 18. |
| Inventory | All 112 tar paths equal the Task 18 `artifact-provenance.json` inventory. |
| Installed root production resolution | `@modelcontextprotocol/sdk@1.32.2`, `better-sqlite3@13.0.3`, `zod@4.6.7` at depth zero; package consumer check installed and audited 98 packages, zero vulnerabilities. A separate `npm audit --omit=dev --package-lock-only --json` reported zero vulnerabilities across 96 production dependencies. |
| `npm run quality -- --base 5d14cd5b2d2168454d56d27a98c95d66695bd608` | Exit 0; zero source, test and harness growth; root lockfile unchanged; no direct dependency or verification-control changes; seven Core sites and existing UI sites approved; no unapproved execution references. This comparison ran on the package-identical second-parent checkout with documentation changes, not on a detached exact-main checkout. |
| npm dist-tag | Read-only registry lookup: `latest` is `0.6.0`; Core v1.0.0 remains unpublished. |

Task 18's original repeat-pack and consumer results and Task 19's renewed
approval qualification are existing committed records. Task 27's post-merge
verification is reported by the task context, but no committed Task 27 log is
present here; this record does not relabel it as freshly verified on exact main.
The fresh package checks above are valid for main because every package input
matches main and the fresh artifact is byte-identical to the qualified artifact.
The local `origin/main` ref and registry were read on this date; no remote fetch
or tag/release verification was performed.

The root `README.md` is inside the qualified tarball and still calls v1 an
unpublished candidate based on the earlier trusted merge. Its unpublished
status remains accurate now, but it does not mention the later main merge or
adopted renewal. This task leaves those bytes untouched. If publication policy
requires package README text to describe the final merged or published state,
that change needs a new pack, hash, and qualification; it cannot be silently
folded into the artifact recorded above.

## Proposed v1 support statement

Veil Core v1.0.0 was tested and qualified on **Linux x64 with Node 24.18.1**,
including native `better-sqlite3` installation and load. Its npm manifest
allows **Node >=24**; that engine range is installation eligibility, not a
claim that every eligible Node version is qualified. Other Node 24 patch
releases, Node 25+, other architectures, and native Windows and macOS execution
have not received equivalent full qualification. Windows and macOS
filesystem-security CI is narrower evidence. Hosts on other targets should
qualify native dependencies and the runtime before making support claims.
Do not change `package.json` engines without a separate decision.

## Remaining release decision

Task 28 identified no missing Core v1 runtime requirement. For this unchanged
artifact, the remaining release gate is maintainer acceptance of the precise
support scope and provenance, followed by separate publication authorization.
The six starter-example advisories found during Task 29 are assessed in
`v1-task29-starter-security.md`. Task 30 remediates them in the starter lockfile
as a separate change; it does not change the qualified Core tarball.
Publication remains on hold.
