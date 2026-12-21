# Ecosystem governance-control candidate for independent review

Status: **trusted ecosystem transition adopted at `ca254bd`; no Enterprise Runtime Foundations implementation authorization**.
This record was prepared under the maintainer's 2026-12-21 authorization to prepare a
narrow trust-transition candidate. Commit `ca254bd` edits only the scanner scopes,
approval manifest, exact inventory assertions and the approved test-only guard; it
does not edit the baseline, comparison base or release metadata.

The candidate is scoped to the three exact findings recorded at ecosystem checkpoint
`4618b3a` and proposal `25ed412`. The authorized transition commit is `ca254bd`,
which has now been independently verified and explicitly adopted as the trusted
ecosystem transition. This does not authorize Enterprise Runtime Foundations
implementation, package changes, merge or publication.
The immutable historical comparison base remains
`0546abf8e5d6e54154dfc9dec796032f52e5ca1c`.

## Exact findings and evidence

| Candidate identity | File SHA-256 | Security boundary and qualification evidence | Unresolved limit |
| --- | --- | --- | --- |
| `packages/capabilities-mysql/index.js:e34bb75d4a39faf90c341b5e23cfa17ed60c2e68727b8f3bf0761cc872d6faef:execute` | `4270b1ce147ae35df9de915400da1fd8d786d39c101c6b35fbc9c8bacdad967f` | `runPrepared` is the sole `connection.execute` site. Validated/quoted identifiers and the host table allowlist construct SQL; values are bound parameters. Core admission authorizes the registered capabilities. Disposable MySQL 8.4.13 evidence covered all eight operations, rollback, a read-only role, bad credentials, denied deletion and pool closure. | Host credentials, TLS, roles, triggers and cancellation semantics remain authoritative. Driver termination and post-commit state are uncertain. Managed MySQL/MariaDB and other versions are unqualified. |
| `packages/capabilities-oracle/index.js:35364dcfdfa3c5dbce7c0281326fd379d702b56fb32c0d12143b0ae1df1d7bf6:execute` | `6118365cabf078360b33a5b8beb2c4e0bd78e4f0b7e8e61446b412af5c431816` | `run` is the sole production `c.execute` site. Thin mode, bounded `callTimeout`, validated uppercase identifiers, table/procedure allowlists, named row binds, positional procedure IN/OUT binds, read-only selection, cursor/connection `finally` cleanup, rollback and destructive procedure risk are explicit. Disposable Oracle Free Lite 23.26.4.0.0 evidence covered seven operations, binds, rollback, denied procedure entry, bad credentials and pool closure. | Roles, connection routing, procedure bodies and triggers remain host/provider authority. Driver termination and commit state after cancellation are uncertain. Other Oracle versions and Thick mode are unqualified. |
| `packages/capabilities-oracle/test/oracle.test.js:beb04788a6c97b467c31fdb9e743ab6026dbc6ca956ee4d64685727e0ae0c6b0:execute` | `edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317` | `runSetup` is test-owned setup/teardown/inspection only. It executes literal disposable DDL and inspection SQL, does not accept plan-generated SQL, and closes its connection during teardown. Live destructive cases require a valid forwarded loopback port and explicit `VEIL_ORACLE_DISPOSABLE=1`; the fixture fails closed when a port is configured without the marker and skips when no port is configured. | This remains a separate direct test-only execution site; provider approval cannot cover it. ECO-3 is approved only for this exact test-only hash and remains independently revocable. The safeguards do not prove database disposability; dedicated credentials and disposable infrastructure remain host responsibilities. It grants no production authority. |

The full review packet remains the authoritative evidence narrative:
[ecosystem-governance-review-packets.md](ecosystem-governance-review-packets.md).
The package/workflow sweep currently reports the six live database cases as skipped
when those disposable services are unavailable; the previously recorded disposable
MySQL and Oracle runs above remain bounded environment evidence, not a hosted-provider
or universal driver claim.

## Proposed scanner scope additions

The candidate adds three explicit, non-wildcard scope names to `scopes` in
`tools/quality-governance.mjs`. Each scope traverses only the package's test
directory and names the package root files individually, so local `node_modules`
cannot enter a trusted context:

```text
ecosystem-mysql-v1
  prefixes: packages/capabilities-mysql/test/
  required: packages/capabilities-mysql/{LICENSE,NOTICE,README.md,catalogue.json,
    generate-catalogue.js,index.d.ts,index.js,metadata.json,package-lock.json,package.json}

ecosystem-oracle-provider-v1
  prefixes: packages/capabilities-oracle/test/
  required: packages/capabilities-oracle/{LICENSE,NOTICE,README.md,catalogue.json,
    generate-catalogue.js,index.d.ts,index.js,metadata.json,package-lock.json,package.json}

ecosystem-oracle-fixture-v1
  prefixes: packages/capabilities-oracle/test/
  required: packages/capabilities-oracle/{LICENSE,NOTICE,README.md,catalogue.json,
    generate-catalogue.js,index.d.ts,index.js,metadata.json,package-lock.json,package.json}
```

The two Oracle contexts intentionally use separate scope names even though their
membership is currently identical. That keeps the production provider approval and
the fixture approval independently revocable and prevents one rationale from silently
covering the other site.

## Hash-bound context contents

The following exact files and hashes must be copied into each proposed approval
context. The MySQL context uses the MySQL paths; both Oracle contexts use the Oracle
paths. No other package, shared release file, scanner file, baseline file or inventory
file is in scope.

```text
LICENSE             c71d239df91726fc519c6eb72d318ec65820627232b2f796219e87dcf35d0ab4
NOTICE              a6e99ce4e6d70fee34b23d8601c65d7b13d1f3b4e540db34e9236318f9502dc4
README.md           mysql bcff763bdbe26329def67ab6c465be43ca4714618728440397875c7e61ba87dd
                    oracle b49692dbe3c50ca5b2184e41e039da531926a0527b22999d8a1919bd3baf7cb6
catalogue.json      mysql 87504615a02dd11f5810fa093118e078db68a6251633f256b33a9e6e56f1ae7e
                    oracle 64fbe42f580da931c26be599bc6b04365875e8ae2062e55838b8dc6f5d68c699
generate-catalogue.js mysql b2adfe9b205a769102f5ac293a8c2d77ab9761aa74be5c2d7926af326d1d169d
                    oracle 1f1442c3907e4ad9d9e2f528d7fe014e9dc28f9dae7cc6ee094cfc83de1cb948
index.d.ts          mysql 284717da868556e1d838ab55d1c75c18fe727b4c6ad2049bd4717c265326a4bd
                    oracle 76b17ad16d4efce1d160ba9ae401e3603bbdaca4b755ca189ece88b5328b7ed3
index.js            mysql 4270b1ce147ae35df9de915400da1fd8d786d39c101c6b35fbc9c8bacdad967f
                    oracle 6118365cabf078360b33a5b8beb2c4e0bd78e4f0b7e8e61446b412af5c431816
metadata.json       mysql a64a1b72d359668a604a118b40a5ac794120ee726c7a886973e86799a230f4fa
                    oracle ce8c69950e28a234fbf09e55d1aaddf04fabb5c303aa3a70d1421dad19019517
package-lock.json   mysql c24c311cb1290b97af2235a086269d808aa0d918e1513f71aeda703003ffdcf4
                    oracle 089b66d523215eda427fca19bcdcfd1eb747941fe77bd5db6e55ea2b5581cc22
package.json        mysql dfc100282b410ffac27f3ba92c9e00032caaf9336b9a4fb1c8baff506a12d070
                    oracle 92dc0d6d1641fbadb6a595842566aedbe9eaf6dd342628eb58de8585cec4c2ea
test/mysql.test.js  d294ef5c73122677d9604d520d4786ef5be13140eb7cf9ae27eff2eabc945e45
test/oracle.test.js edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317
```

## Proposed approval and inventory delta

After individual site decisions, add one approval record per row using the exact
identity, current file hash and one of the three context names above. Reviewer name,
reviewer identity, approval date and rationale must be supplied by the maintainer;
this document supplies none and is not an approval record.

The trusted transition made only these inventory changes:

1. Add the three exact `path:anchor:kind` identities above to the expected repository
   findings in `tools/quality-governance.test.mjs`.
2. Raise the trusted approval count from 26 to 29 and assert the three new contexts
   independently; do not add a legacy baseline allowance.
3. Keep the existing scanner logic, frozen legacy baseline, all existing contexts and
   all existing governance tests unchanged except for the explicitly reviewed scope,
   approval-manifest and exact-inventory additions.

Candidate-only approval records must remain non-authoritative under the existing
checker. The fixed-base comparison was rerun unchanged and retains its three
historical unresolved findings. Commit `ca254bd` is the independently reviewable
transition candidate; it is not trusted-adopted by this commit alone. Changing
`--base` merely to obtain a pass is not an acceptable transition.

## Exact transition candidate and adoption record

Candidate label: `ecosystem-governance-transition-2026-12-21`.
Candidate parent: `25ed412`; commit `ca254bd` includes the test-only ECO-3 guard
and the exact governance-control changes below. It is the adopted trusted ecosystem
transition; the fixed comparison base remains historical and unchanged.

The complete control diff is exactly:

```text
tools/quality-governance.mjs
  add scopes ecosystem-mysql-v1, ecosystem-oracle-provider-v1 and
  ecosystem-oracle-fixture-v1 with the exact prefixes and required root files above

tools/quality-governance-approvals.json
  add the three exact contexts above
  add an approve record for MySQL using the current MySQL site identity/hash
  add an approve record for Oracle production using the current Oracle site identity/hash
  add the approved record for the Oracle fixture using site identity
    packages/capabilities-oracle/test/oracle.test.js:
    beb04788a6c97b467c31fdb9e743ab6026dbc6ca956ee4d64685727e0ae0c6b0:execute
    and file hash edf63f999e4d0e13c36293add24b3e7b9df873ca0dbbe3ea465cf770919e2317

tools/quality-governance.test.mjs
  add exactly the three site identities to the expected individual-site inventory
  and change the trusted approval count assertion from 26 to 29

tools/quality-governance-baseline.json
  unchanged
0546abf8 fixed comparison base
  unchanged
```

The MySQL, Oracle production and Oracle fixture approval records use reviewer `Mustapha Keraan —
Veil Core Maintainer and Creator`, identity
`https://github.com/mustaphakeraan-OR`, date `2026-12-21`, and rationales restricted
to their respective reviewed boundaries. ECO-3 records the accepted loopback and
marker safeguards while retaining the host disposability limitation. The full
three-site transition was applied and adopted in `ca254bd` after exact commit,
manifest, context, hash and regression verification.

## Independent review checklist and decisions requested

- Review all three source/test paths, surrounding tests, hashes, package manifests and
  the full review packet independently.
- ECO-1, ECO-2 and ECO-3 are approved for their exact hashes and boundaries. ECO-3
  remains test-only and does not prove disposability.
- ECO-4 exact membership is approved and recorded in the three hash-bound contexts.
- Adoption of `ca254bd` is recorded. Preserve the exact fixed-base history and
  qualification limitations. Do not merge, publish or advance the release from this
  document.

Ecosystem adoption is complete within the reviewed scope at `ca254bd`. The exact
Enterprise Runtime Foundations planning baseline and implementation authorization
remain separate decisions.
