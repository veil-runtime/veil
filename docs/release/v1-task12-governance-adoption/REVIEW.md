# Core Task 12: approved local governance adoption candidate

Prepared 2026-12-02. The exact reviewed governance patch is applied locally,
and all required candidate verification passes except the deliberately preserved
original-base quality gate, which still exits 2. Trusted-branch adoption and final
v1 release qualification remain pending. No commit, branch creation, push, PR
creation, merge, tag, publication or version bump occurred. The Git index is empty.

## Authorization and integrity

Mustapha Keraan, https://github.com/mustaphakeraan-OR, approved the sealed Task 10
bindings in this conversation. Read-only authenticated GitHub collaborator
permission requests confirmed repository admin authority in Tasks 11 and 12.
The [receipt](authorization-receipt.json) preserves the reviewer, approval date
2026-12-02, rationale, scope, source/control bindings and prior authority check.
It records conversation authorization, not a cryptographic signature or GitHub
APPROVED review. Pending fields within its sealedSites/sealedControls are copies
of the historical unsigned proposal, not current decisions. Current seventeen
control decisions and exact output hashes are in [results.json](results.json).

Before applying anything, Task 10's original verifier passed: 429 candidate files,
140 exact Core members, thirteen controls and 68 review artifacts. Receipt hash
was b895533872645b04c7e05ffd6b4a295ab715b660e45f670ba61591ab7bf4f530.
All receipt bindings matched. The complete sealed proposal and original quality
evidence remain byte-for-byte unchanged.

## Exact applied changes

The [authorized governance diff](authorized-governance.patch) changes five files:

1. `tools/quality-governance.mjs`: only the six-line `core-v1` scope definition.
2. `tools/quality-governance-baseline.json`: retire exactly seven obsolete records;
   retain the other 24 records, including order, classifications and rationales.
3. `tools/quality-governance-approvals.json`: append the exact 140-member context
   and seven reviewed records; retain all twelve UI records and their context.
   Fill only the seven new records' null reviewer, decision and approvedAt fields
   from the maintainer authorization. Reviewed individual rationales are unchanged.
4. `tools/quality-governance.test.mjs`: the exact reviewed inventory and twelve
   scope/trust/negative regressions, with no assertion weakening.
5. `docs/contributing/quality-harness.md`: the exact reviewed documentation addition.
   Its unsigned-candidate section describes the sealed Task 10 proposal; this Task
   12 record supplies the subsequent actual authorization and local status.

G1–G6 retain their governed-machinery rationales; G7 explicitly remains
LEGITIMATE_NON_CAPABILITY_EXECUTE, reasoning to an ExecutionPlan. The frozen
31-identity whitelist, parser, route/execution checks and trusted-base semantics
are unchanged. No existing source, incoming control, scope member, public contract
or package metadata was edited in this task. Additional files in this directory
are adoption evidence only and are outside both approval contexts.

The read-only [adoption verifier](verify.py) verifies the whole original seal,
allowing only the five reviewed outputs and new evidence in this directory.
Replacing the seven actual metadata fields with their original nulls reproduces
the sealed draft manifest hash exactly. Every other reviewed output matches its
sealed draft hash directly. It also verifies exact Core membership, incoming
control hashes, retained UI records/hashes, and retained legacy records.

```sh
python3 docs/release/v1-task12-governance-adoption/verify.py
```

The original Task 10 verifier intentionally checks the pre-adoption state and
will reject the five authorized changes now; it was neither regenerated nor
relaxed. Use the Task 12 verifier for this explicitly authorized transition.

## Verification

Environment: Linux x64, Node 24.18.1, npm 11.16.0. Results do not extend support
qualification to other platforms or Node versions.

| Command or validation | Result |
| --- | --- |
| `npm run check` | Exit 0; 530/530 tests, typecheck, build and packed-package consumers. [Log](evidence/check.log). |
| Packed package, included in check | 112 files; byte-identical repeat pack; installed ESM/CommonJS runtime and declarations, memory/SQLite reopen and installed production audit pass. Integrity remains `sha512-6QcuzFKOfaNSQkFMo6Aq5AgjJ4Ju9SPOiFw5N6rlBk89EoevPV0uveiMpHFjHRdwdi9aT7SFpfQUGkU/G6OsOQ==`. |
| `npm run test:quality` | Exit 0; 245/245, including full production inventory and all fail-closed regressions. [Log](evidence/quality-tests.log). |
| Independent full governance inventory | Exit 0; 202 files parsed, exact 43 tuples = 24 legacy + seven Core + twelve UI; no route allowance or legacy bypass. [Inventory](evidence/inventory.json). This validates inventory, not trusted-branch authority. |
| `npm audit --omit=dev --json` | Exit 0; zero reported vulnerabilities at every severity. [Report](evidence/audit.json). |
| Task 12 seal/diff verifier | Exit 0; exact authorized changes, 140 members, thirteen incoming controls, unchanged source and original evidence. |
| `git diff --check` | Exit 0 across the working tree. Added Task 12 text was separately checked for trailing whitespace. |
| `npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61` | **Exit 2; gate NOT passed.** Seven untrusted Core replacements, seven historical retirements and seventeen review-required controls remain visible. Twelve UI sites remain approved. [Full report](evidence/quality-original-base.log). |
| Committed-input preflight (`verify.py --committed-core`) | Exit 1: HEAD lacks the sealed bytes for 21 Core members, including new tests and consumer fixtures. [Exact paths](evidence/commit-preflight.log). This blocks a coherent governance-only commit now. |

Fixed-base quality deltas: source +292/-231 (net +61), tests +939/-1 (net +938),
harness +155/-31 (net +124). Compared with Task 10, source/test deltas are unchanged;
only the reviewed governance scope and regression changes add harness lines.

Initial sandbox check failed five subprocess test files: external-model-reasoner,
external-reasoner, filesystem-confinement, local-planner and mcp-stdio, each with
file-level `test failed` output. Initial quality run failed both worker files
without assertion diagnostics. The initial inventory Node/Git subprocess failed
`spawnSync git EPERM`. Initial production audit failed
`getaddrinfo EAI_AGAIN registry.npmjs.org`. Authorized reruns outside the sandbox
passed with unchanged candidate files and controls. Initial check/quality/audit
outputs are retained in evidence alongside the passing reruns.

Original Task 10 exit-2 evidence remains at
`docs/release/v1-task10-stability-review/evidence/final-quality.log`, SHA-256
5014061535b380741cac47e8bd8641c9a27b537c207dff8456139bb2ec5fabca.
Neither original-base report is a passing gate. No alternate base was substituted.

## Commit and normal adoption procedure

No commit was created. Matching implementation, tests, package inputs and the
Task 10 review artifacts are still uncommitted incoming work. A governance-only
commit now would bind source/control bytes absent from its committed tree.
Committing that pre-existing work is a separate integration step; it was not
silently included in this task. Preserve all sealed inputs and review artifacts
when preparing that prerequisite commit, and keep unrelated work separate.

Read-only GitHub observations on 2026-12-02: default branch is `main`; the existing
integration/adoption target is `develop`, still at
be9d158643209324137ec3ca8474edeb6af4db61. GitHub reports `protected: false` and an
empty active branch-rules list for develop. Merge, squash and rebase are enabled.
These observations do not authorize a direct update. Use a scoped PR into develop,
and recheck protections/rules before any later remote action.

After the matching sealed implementation and Task 10 evidence have been committed
through the authorized integration procedure, the next local commands are:

```sh
python3 docs/release/v1-task12-governance-adoption/verify.py --committed-core
git switch -c governance/core-v1-task12
git add -- tools/quality-governance.mjs tools/quality-governance-baseline.json tools/quality-governance-approvals.json tools/quality-governance.test.mjs docs/contributing/quality-harness.md docs/release/v1-task12-governance-adoption
git diff --cached --check
git diff --cached --stat
git commit -m "governance: adopt approved Core v1 bindings"
```

Stop if preflight fails, the named branch already exists, or staged content differs
from the reviewed patch and adoption evidence. Do not stage all incoming work with
`git add .`. Recheck the committed candidate's functional/package, quality, audit,
inventory and original-base comparisons before sending it for review.

Only after separate push/PR authorization, these are the proposed remote steps:

```sh
git push -u origin governance/core-v1-task12
gh pr create --base develop --head governance/core-v1-task12 --title "governance: adopt approved Core v1 bindings" --body-file docs/release/v1-task12-governance-adoption/PR.md
```

No remote step above was executed. Maintainer review must compare the full final
diff with the sealed proposal, verify actual reviewer metadata and all seventeen
control decisions, confirm matching implementation bytes and the 43-site inventory,
and review the preserved non-green original-base reports. The committed workflow
requires PR CI jobs `build` and `filesystem-security` (Ubuntu/macOS/Windows);
quality/audit/inventory evidence must also be reviewed explicitly because they
are not separate jobs in that workflow. Resolve all required reviews and checks
under the rules in force at merge time. An approval from the PR author is not an
independent GitHub approval; do not fabricate one or use an admin bypass.

Merge only through the normal reviewed branch process after separate authorization.
Only a subsequent legitimate comparison against the verified adopted merge's
immutable SHA can obtain Core authority from those records. A locally manufactured
base or the candidate manifest cannot provide that authority. Preserve both
original-base exit-2 reports after merge.

## Release blockers

1. Commit/integrate the exact sealed implementation and evidence, then commit the
   scoped governance adoption candidate.
2. Obtain separately authorized push/PR, normal review/CI and trusted-branch merge.
3. Verify the exact adopted artifact and legitimate immutable trusted-base status.
4. Complete final v1 release qualification. No publication authorization exists.
