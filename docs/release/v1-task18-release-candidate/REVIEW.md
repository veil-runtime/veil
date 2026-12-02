# Veil Core v1.0.0 release-candidate review

Date: 2026-12-02. Status: **candidate prepared; maintainer approval required**.
Nothing was pushed, tagged, published or released.

## Baseline and bounded change

HTTPS fetch of `develop` resolved to the trusted merge
`87725a73bf2f1c7b575dd812b44c9e2410f7a415`; local `HEAD` and
`origin/develop` matched, and the working tree was clean before preparation.
The trusted tree is `28994028c161f571ff7d401b6c08c38152d1eaf4`.

The candidate changes package and root-lock versions from 0.6.0 to 1.0.0 and
the starter lock's linked-root version to 1.0.0. It adds candidate changelog,
release, contract, readiness and navigation text. The current published-version
instructions remain v0.6.0. No dependency version, runtime source, test,
ExecutionPlan format, capability version, public export or protected governance
record changed.

## Governance reconciliation

`candidate-context.json` enumerates both exact 140-member contexts. The approved
context digest is
`53693355b6f698fa07dad4ec26884bb39e6151a3575c776bc46e831d617f3c3a`;
the proposed candidate digest is
`4cd8a2a577f5576c224a369873a9e074b1adaa70342fcb83b09cd17618764790`.
Exactly `package.json`, `package-lock.json` and `README.md` have new context
hashes. All 137 other members, every `src/` and `test/` byte, and all seven
approved execution-site path/anchor/kind/file bindings are unchanged.

Execution authority therefore did not change, but the context is fail-closed:
the seven approvals do not apply to this candidate until a maintainer reviews
and authorizes the exact proposed digest and unchanged site bindings. The
quality command exits 2 and the quality test that expects an already adopted
current repository reports the same `package.json` mismatch. This is the
intended approval boundary, not a functional defect. Task 10/12 seals, receipts,
original-base findings, approval manifest and governance baseline remain intact.

## Qualification

- `npm run check`: pass; 530 tests, typecheck, clean build, packed consumers and
  installed production audit. ESM, CommonJS, declarations, memory and SQLite
  reopen passed.
- `npm run test:quality`: 244/245 pass. The sole failure is the expected current
  context mismatch described above; no test or control was changed to hide it.
- `npm run quality -- --base 87725a7...`: expected exit 2; zero source/test/
  harness growth, no verification-control changes, and exactly seven invalidated
  unchanged Core approvals. Other approved UI and legacy entries remain visible.
- Focused capacity, cancellation, terminal persistence and MCP stdio tests:
  109/109 pass.
- Production audit: zero vulnerabilities across 96 production dependencies.
- Documentation verifier tests: 6/6 pass; source validation checked 366 links,
  routes and fragments. Rendered Jekyll validation checked 95 pages and 14,206
  local links/assets/fragments under `/veil`.
- `git diff --check`: pass.
- Unsigned reconciliation verifier: pass. Its initial provenance-recorder run
  hit sandbox `spawnSync git EPERM`; the unchanged recorder passed in the
  authorized environment, consistent with earlier subprocess-sensitive checks.

Qualification used Node 24.18.1, npm 11.16.0, Linux x64 on
`6.18.58.1-microsoft-standard-WSL2`. Logs and the two candidate tarballs are in
`/tmp/veil-task18`; the committed summaries are `qualification-results.json`,
`candidate-context.json` and `artifact-provenance.json`.

## Artifact and release boundary

`veil-runtime-core-1.0.0.tgz` is 32,373 bytes (130,548 unpacked), with 112 files:
108 under `dist/` plus `LICENSE`, `NOTICE`, `README.md` and `package.json`.
Two clean builds and packs were byte-identical. SHA-256:
`79c4149213a1907d81b36d0efc6b6768caf405086b87d34898fc879dc28c6ca2`.
The complete package inventory and npm SHA-512 integrity are in
`artifact-provenance.json`. This is local provenance, not registry attestation.

Remaining blockers are renewed maintainer governance approval, adoption of that
approval on the trusted branch, requalification of the resulting exact source,
and final release authorization. Do not tag, publish or create a GitHub release
until those steps are complete.
