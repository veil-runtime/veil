# WP-04 and WP-05 combined governance adoption

The maintainer explicitly approved all five Core site dispositions and all
four changed test controls on 2026-12-13. The immutable comparison base is the
adopted PR #126 merge `6027a1cc419aaadcf143067f0e566f94dd4328c8`.
This record covers governance renewal for the combined WP-04/WP-05 candidate;
it does not authorize a package publication or release.

## Individual site dispositions

The exact 145-member Core context and fourteen hash-bound approvals are in
`tools/quality-governance-approvals.json`. The five changed scanner sites were
renewed individually:

| Site | Reviewed classification and authority |
| --- | --- |
| `plan-validator.ts` fixed type predicate | Governed validation; no capability dispatch or authorization authority. |
| `job-manager.ts` private execution entrance | Governed machinery reached through runtime plan admission and host authorization. |
| `job-manager.ts` fixed log-sink disposal | Governed cleanup of an invocation-owned resource; no execution authority. |
| `job-manager.ts` capability dispatch reference | Governed dispatch after input validation, authorization and supervision; completed effects cannot be undone. |
| `operator-runtime.ts` strategy execution reference | Legitimate non-capability planning; the result enters the owning runtime admission boundary. |

Nine other Core sites retain their prior individual classifications, unchanged
anchors and authority limits in the renewed context. One former
`operator-runtime.ts` JobManager reference is absent from the current scanner
inventory and its stale approval was retired. The UI approvals and historical
legacy inventory were not expanded. No scanner, allowance or enforcement rule
was relaxed.

## Verification controls and qualification

The maintainer accepted the changes to `execution-capacity.test.ts`,
`execution-supervision.test.ts`, `local-planner.test.ts` and
`runtime-state-ownership.test.ts` individually. The first two verify budget
ownership across planning and unsettled work. The latter two verify transport
cancellation, runtime-owned state, subscription disposal and shared-mode
compatibility. The approval manifest and exact-inventory governance test changed
only to record the authorized site renewal and remove the absent site.

Final local `npm run check` passed on Node 24.18.1/Linux x64: 554/554 tests,
typecheck, package and installed-consumer verification, repeat-pack integrity
and production audit with zero vulnerabilities. `npm run test:quality` passed
245/245. `npm run quality -- --base 6027a1c` exited 2 before adoption as
expected: candidate approvals cannot authorize themselves against the fixed
trusted base. The report retained five unresolved sites and review-required
control changes. Source growth was +102 net physical lines, tests +196 and
harness -6 (the exact-inventory assertion). The comparison base was not moved
to make the gate pass.

PR and post-adoption evidence will be recorded after hosted qualification.
