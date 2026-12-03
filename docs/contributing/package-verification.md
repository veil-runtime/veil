---
title: Package verification
---
# Package verification

`npm run verify:package` cleans/builds the candidate at its current manifest
version, packs it twice, and requires byte-identical tarballs. It asserts the
sole root export and packaged contents/exclusions, then installs that tarball
into a fresh consumer directory. Installation permits native dependency scripts;
this is a real install, not an ignore-scripts approximation.

The consumer's newly resolved production dependency tree is audited with
`npm audit --omit=dev`. ESM and CommonJS TypeScript consumers compile under
NodeNext using the repository compiler; runtime consumers execute in fresh
processes with both JOB_STORE=memory and JOB_STORE=sqlite. Checks cover root
import/require, exact CommonJS runtime exports, blocked private paths, runtime
execution, cancellation, admission diagnostics, and SQLite retention after process
restart versus memory reset. SQLite starts with a fresh working directory and
creates data/operator.db. Temporary consumers and tarballs are removed afterward.
The verifier prints artifact integrity and the actual Node/platform/architecture.

`npm run check` includes these checks plus source typecheck and the full test
suite. Source tests qualify the actual development MCP stdio host's protocol
stdout and stderr diagnostics; that host is intentionally excluded from the
packed library. Public McpAdapter is exercised by the installed ESM fixture.
No installed stdio CLI is claimed.

Repeat-pack equality proves reproducibility for this built tree and toolchain,
not independent builds across machines. The temporary consumer lock captures the
installed resolution for its audit but is deleted afterward. Dependencies use
ranges; a future fresh install can resolve differently. Archive the exact release
tarball, npm pack JSON, installed consumer lock/audit, environment and source
revision after governance adoption for final release provenance. Requalify the
final artifact if package metadata or any shipped bytes change.

Task 6 evidence covers Node 24.18.1 on Linux x64 only. The manifest declares
Node >=24; other versions and native operating systems require their own full
checks before claiming qualification. Filesystem-only macOS/Windows CI does not
qualify package installation or SQLite there. No CI matrix expansion is needed
to state this limitation accurately. The Task 6 evidence is retained in the
repository at `docs/release/v1-hardening-task6-review.md`; release evidence is
excluded from the rendered documentation site.
