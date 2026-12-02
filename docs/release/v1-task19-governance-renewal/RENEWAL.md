# Veil Core v1.0.0 governance-context renewal

Status: **unsigned; maintainer authorization required**. This packet does not
approve, amend, or supersede any governance record.

## Exact context comparison

Trusted base: `87725a73bf2f1c7b575dd812b44c9e2410f7a415`.

| Property | Approved | Proposed |
| --- | --- | --- |
| Context | `core-v1-hardening` / `core-v1` | same |
| Members | 140 | 140 |
| Digest | `53693355b6f698fa07dad4ec26884bb39e6151a3575c776bc46e831d617f3c3a` | `4cd8a2a577f5576c224a369873a9e074b1adaa70342fcb83b09cd17618764790` |

The only member hashes that differ are:

| Path | Approved SHA-256 | Proposed SHA-256 |
| --- | --- | --- |
| `README.md` | `2ed1239da8c78492b4401426c21376f40f6f6d0766877a28e25bbb872a8cc9d2` | `6063c04aae932df943103328d28efe2327f9dc6a651dc008d8cc7d011c1399f7` |
| `package-lock.json` | `9316e12d30a0cc842887418d35cabc97dc5b4afc60ab3bbcfe13ec5ac1116f95` | `e2fa08011d12b04827491cbed528240733e0d781b2c84f6d6dfb0ce3743af905` |
| `package.json` | `d3bfc2aa4e8053853ce6d01321f9f34944af8db0e4baa3bdbb70375ffff48ce2` | `03633ceb024c6e125ab4bfd689555e02b66755678736d94614c6cb5a165e88d3` |

The release-candidate version and documentation are the reason for this drift.
The other 137 member hashes are identical. All `src/` and `test/` members are
identical, so there is no new execution authority, capability, runtime path,
public export, scanner rule, baseline allowance, or test change.

## Requested decision and protected-file scope

The maintainer must approve or reject the exact proposed 140-member context
and the seven unchanged findings in `renewal-request.json`. An approval must
update only `tools/quality-governance-approvals.json`:

1. replace the three Core-context member hashes above;
2. renew each of the seven listed Core approvals with the maintainer's genuine
   `reviewer.name`, `reviewer.identity`, `decision: "approve"`, `approvedAt`
   (ISO `YYYY-MM-DD`), and an explicit renewal rationale; and
3. retain every other context, approval field, and all 24 legacy baseline sites
   byte-for-byte.

The placeholders in `renewal-request.json` are deliberately not an approval
manifest and must never be copied into the protected file. They prevent this
packet from silently self-authorizing. The previous Task 12 approval evidence
and all original rationales remain historical evidence; the 12 UI approvals,
29-member UI context, seven Core site identities, and 24 legacy protections
remain unchanged.

## Qualification boundary

`python3 docs/release/v1-task18-release-candidate/reconcile.py` verifies the
unsigned candidate exactly: 140 members, three changed member hashes, and the
seven unchanged Core site bindings. It passes without modifying any protected
record. The established quality mechanism intentionally returns exit 2 against
the trusted base until genuine renewal is adopted; that is the expected
fail-closed result, not a control failure. After adoption on a trusted branch,
run `npm run check`, `npm run test:quality`, and
`npm run quality -- --base <adoption-commit>` against the exact committed
source. Expected results are check and quality tests passing, and quality
reporting no invalidated Core approvals or new execution authority.

No tag, publication, push, merge, or release authorization is included.
