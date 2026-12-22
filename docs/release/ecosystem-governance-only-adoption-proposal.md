# Governance-only adoption proposal for three database execution sites

Status: **historical proposal superseded by trusted ecosystem transition `ca254bd`; Enterprise Runtime Foundations implementation remains unauthorized**. The immutable comparison base remains `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`.

## Site-by-site review evidence

The three findings are exactly those in [the existing review packets](ecosystem-governance-review-packets.md). Current file SHA-256 values equal the packet values, and the fixed-base scanner reports the same anchors and locations. The MySQL and Oracle production provider files have not changed since that review; the Oracle test fixture now has the separately reviewed disposable-target guard and a new exact identity.

| Site | Anchor | File SHA-256 | Verified execution boundary | Residual risk for reviewer |
| --- | --- | --- | --- | --- |
| `packages/capabilities-mysql/index.js:38:12` | `e34bb75d4a39faf90c341b5e23cfa17ed60c2e68727b8f3bf0761cc872d6faef` | `4270b1ce147ae35df9de915400da1fd8d786d39c101c6b35fbc9c8bacdad967f` | `runPrepared` is the sole `connection.execute` site. Callers build SQL from validated/quoted identifiers and an approved table set; values use MySQL2 bound parameters. `createMysqlModule` registers fixed capability names with risk metadata; Core authorizes before entry. Batch insert owns transaction commit/rollback and releases its connection in `finally`. | Host credentials, TLS and database role policy remain authoritative. Triggers can create effects beyond the named table. Cancellation does not prove driver-side query termination or undo a completed commit. |
| `packages/capabilities-oracle/index.js:45:61` | `35364dcfdfa3c5dbce7c0281326fd379d702b56fb32c0d12143b0ae1df1d7bf6` | `6118365cabf078360b33a5b8beb2c4e0bd78e4f0b7e8e61446b412af5c431816` | `run` is the sole production `c.execute` site. Callers construct statements from validated uppercase identifiers, table/procedure allowlists and bound row/procedure values. Thin mode is required, connection `callTimeout` is bounded, read selection uses a read-only transaction, cursors and connections close in `finally`, and procedure calls have destructive risk. Core authorizes registered capability entry. | Host connection string/roles and approved procedure bodies remain authoritative. Triggers and procedures can cause wider effects. Driver termination and commit state after cancellation remain uncertain; other Oracle modes/versions are unverified. |
| `packages/capabilities-oracle/test/oracle.test.js:77:33` | `beb04788a6c97b467c31fdb9e743ab6026dbc6ca956ee4d64685727e0ae0c6b0` | `edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317` | `runSetup` invokes test-owned `setup.execute` only for literal disposable schema setup, teardown and inspection statements in the local integration fixture. A valid forwarded loopback port and explicit `VEIL_ORACLE_DISPOSABLE=1` are required before live destructive cases; otherwise the fixture fails closed or skips. It does not accept plan-generated SQL or dispatch production capability work. | This direct call is outside Core by design and remains a **separate test-only approval**. It grants no production authority. |

The three contexts must be reviewed and decided **individually**. A production provider approval cannot cover the fixture. The code review supports those boundaries for this candidate only; it is not a general database security proof or a managed-service compatibility claim. The package suites, independent consumers, disposable-service results and current skip limitations are recorded in [the execution ledger](ecosystem-completion-execution.md).

## Recorded maintainer disposition, 2026-12-21

Mustapha Keraan — Veil Core Maintainer and Creator — answered the three exact-site approval requests separately:

| Exact site and unchanged file SHA-256 | Decision | Consequence |
| --- | --- | --- |
| MySQL production `packages/capabilities-mysql/index.js:38:12`; `4270b1ce147ae35df9de915400da1fd8d786d39c101c6b35fbc9c8bacdad967f` | Approved | Exact reviewed prepared-statement boundary only; host/provider limitations accepted. Recorded in `ca254bd`; trusted-baseline adoption remains separate. |
| Oracle production `packages/capabilities-oracle/index.js:45:61`; `6118365cabf078360b33a5b8beb2c4e0bd78e4f0b7e8e61446b412af5c431816` | Approved | Exact reviewed Thin-mode boundary only; host/provider limitations accepted. Recorded in `ca254bd`; trusted-baseline adoption remains separate. |
| Oracle test-only `packages/capabilities-oracle/test/oracle.test.js:77:33`; `edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317` | Approved | Exact guarded test-only hash. Safeguards do not independently prove disposability; dedicated credentials and disposable infrastructure remain host responsibilities. No production authority. |

The maintainer authorized implementation of the narrow governance-control candidate after ECO-1 through ECO-4 were resolved. Commit `ca254bd` applies only the approved scopes, contexts, site approvals, inventory assertions and ECO-3 guard. It does not advance the trusted baseline, merge or publish.

The resulting exact transition record is [the governance-control candidate](ecosystem-governance-control-candidate.md). It records the applied scanner scopes, package/test context membership, current hashes, exact inventory delta and adoption evidence.

## Trust-order obstruction under the fixed base

`tools/quality-governance.mjs` reads trusted approvals from the comparison commit through `before(approvalsPath)`, and a trusted approval is valid only for a site that exists in that commit. The fixed base predates all three findings and has no package approval scope. Candidate-only entries in `tools/quality-governance-approvals.json`, edits to the frozen legacy baseline, or edits to the expected-site inventory cannot make the fixed-base gate pass. None has been made. `npm run test:quality` passes 244/245 and fails the exact-site inventory on these three additions. `npm run quality -- --base 0546abf8e5d6e54154dfc9dec796032f52e5ca1c` exits 1 for these three unresolved VEIL-GOV-001 references, with Core source/test/harness LOC deltas 0/0/0, unchanged root lockfile and no verification-control change. Preserve this original result as historical evidence.

## Proposed separate adoption sequence

1. ECO-1 through ECO-4 are recorded for the exact reviewed sites, hashes and memberships; ECO-3 remains test-only and does not prove disposability.
2. Commit `ca254bd` applies the exact scope templates, hash-bound approval records and inventory assertions. No blanket package allowance, legacy-baseline addition, parser relaxation or fixed-base change was made.
3. Review and explicitly adopt `ca254bd` as the trusted transition. The fixed-base comparison must continue to report the three historical unresolved findings because `0546abf8` predates the sites.
4. After trusted adoption, present the exact v1.2 implementation baseline and request separate implementation authorization. No merge or publication is included here.

This proposal is retained as historical context; trusted ecosystem adoption is recorded at `ca254bd`. The transition does not authorize Enterprise Runtime Foundations implementation readiness. That remains a separate v1.2 decision.
