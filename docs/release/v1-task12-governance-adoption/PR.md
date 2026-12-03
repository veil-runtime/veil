## Summary

The approved Core v1 hardening changes seven execution identities, leaving the
previous legacy anchors stale. Adopt the reviewed 140-member Core context and
seven individual maintainer approvals, retire only those seven stale records,
and retain all twelve UI approvals and 24 other legacy records. Add the reviewed
scope and exact inventory/trust regressions. Mustapha Keraan's supplied approval,
verified repository admin identity, rationale and 2026-12-02 date are recorded in
the adoption evidence. This is conversation authorization, not a GitHub signature.

The matching sealed implementation must accompany or precede this governance
commit. Review the full final diff against Task 10's sealed proposal and Task 12's
authorized diff. Scope includes thirteen incoming controls plus four governance
controls, documented compatibility decisions, and Linux x64 / Node 24.18.1 support.

## Architecture impact

- [x] No core abstraction changed by this governance adoption.
- [x] Existing contracts were reused.
- [x] No implementation-specific internals leaked into Core public exports.
- [x] ExecutionPlan / OperatorRuntime authority remains intact; G7 remains reasoning-only.

## Validation

- [x] Typecheck and functional tests: `npm run check`, 530/530 plus packed consumers.
- [x] `npm run test:quality`: 245/245.
- [x] Full inventory: 43 sites, 140 Core members, retained UI/frozen protections.
- [x] Production audit: zero reported vulnerabilities.
- [x] `git diff --check` and exact sealed-diff verification.
- [x] Reviewed documentation addition and adoption evidence included.

The fixed-original-base quality comparison still exits **2**, with seven unresolved
Core replacements and seventeen control reviews. It is not a passing gate. Do not
substitute a base or suppress these findings; normal trusted-branch adoption is
required before any subsequent comparison can trust the new Core records.

Require normal reviewer/CI approval under current branch rules, review all control
decisions and exact bindings, and revalidate the committed PR head. This draft
does not claim that CI has run on a committed or pushed artifact. No version bump,
tag, publication or release qualification is included.
