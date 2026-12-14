# WP-08/WP-09 integration qualification

Status: locally qualified against the adopted WP-06/WP-07 baseline; hosted
adoption is not requested or claimed. This record is intentionally separate
from the WP-10/WP-11 candidate.

## Immutable comparison and workspace

- Trusted adopted baseline: `f3e7ca95594b44b17850bbc56236d2bed524bd2e`
  (hosted merge of `682f8bc6406f1a96eef8d6921337bfd8e496aa0`). Its tree is
  byte-identical to the adopted candidate tree.
- WP-08/WP-09 candidate: `9df80054017f1468618dca052c8c303596406160` on
  `feature/core-execution-graphs-mcp-interop`.
- The candidate remains preserved in
  `.tmp/worktrees/wp08-wp09`; it shares `682f8bc` as its common parent with
  the adopted merge and has not been rebased or rewritten.
- WP-10/WP-11 remains separate at
  `f22d9d9d0789e4b3350ddcf4234d202a2b49b4d5` in
  `.tmp/worktrees/wp10-wp11`.

## Qualification evidence

- `npm run check`: **575/575 tests passed**, typecheck, package and installed
  consumer checks, repeat-pack integrity, SQLite reopen and production audit;
  zero reported vulnerabilities. Full-check measurement: 19.05 seconds wall
  time and 417,692 kB maximum resident set.
- Focused schema, graph scheduling, durable execution and SQLite persistence:
  **4/4 test files passed** in 0.60 seconds wall time, 113,252 kB maximum
  resident set. These cover canonical schema rejection, bounded concurrent
  scheduling, cancellation/settlement, and durable concurrent receipts.
- `python3 tools/verify-documentation.py` and its seven tests passed. Jekyll
  rendered 98 pages; `verify-rendered-documentation.py` passed with 15,065
  local links/assets/fragments and complete document/navigation structure.
- `npm pack --dry-run` produced 118 files, 186,015 unpacked bytes and a
  deterministic integrity value (`sha512-kjHpKdQLGZb/skroAwhmoxvBOGRroEeNEpH0+ZNAxMb1Y6i/sUusHUsjpXpgvcW4IVfotiIv3uOjjPNplKqCaw==`).
  Offline production audit reported zero vulnerabilities. No package was
  published and no hosted provenance assertion is made.
- Public API and consumer checks passed. Graph dependencies are additive and
  optional; legacy sequential plans remain supported. MCP resources are
  explicit, bounded descriptor projections and do not add execution authority.
- Documentation states the actual limits: bounded host-local scheduling,
  cooperative cancellation, durable settlement checkpoints and uncertain
  external effects. It does not promise retries, rollback, exactly-once
  effects, guaranteed event delivery or distributed scheduling.

## Quality review and remaining decisions

`npm run quality -- --base f3e7ca95594b44b17850bbc56236d2bed524bd2e` exited 2
for review, not for a functional test failure. The only outstanding
verification-control reviews are:

- `test/execution-graph-runtime.test.ts`
- `test/execution-graph.test.ts`
- `test/modern-mcp.test.ts`
- `test/structural-ownership.test.ts`

The quality report also marks inherited `VEIL-GOV-001` contexts as invalidated
or stale after the fixed-base comparison. Individual dispositions are still
required for the findings in `governed-value.ts`, `plan-validator.ts`,
`canonical-schema.ts`, `create-capability.ts`, `job-manager.ts` and
`operator-runtime.ts`; this record does not renew or replace any approval.

Adoption remains blocked until maintainers review those four verification
controls and record the individual governance dispositions. Candidate quality
output is not treated as trust, and no release readiness is claimed.

## Migration and release notes

Consumers that do not use `dependsOn` or the opt-in MCP descriptor resource
allowlist require no migration. Consumers adopting graph plans must provide a
bounded host limit and handle skipped dependants, cancellation and uncertain
external settlement. Consumers adopting descriptor resources must explicitly
allowlist names and treat returned metadata as discovery only. Existing event,
Job and authorization semantics remain authoritative; event delivery remains
best effort.
