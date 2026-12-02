# Core Task 9: unsigned governance adoption patch

Prepared 2026-12-02. **Awaiting maintainer decision; no adoption or approval has
occurred.** This preparation date is not an approval date. Task 8's recommended
dispositions are the decision basis supplied by the maintainer's task, not signed
approvals. No separate Task 8 evidence file was found in this working tree.

The [proposed diff](proposed.patch) is the complete draft against the current
hardening candidate. It is deliberately unsigned: seven new approval records
have null reviewer names/identities, decisions and approval dates. The unchanged
production parser rejects it. No placeholder is a maintainer signature.

## Exact proposed changes

| File | Smallest intended change |
| --- | --- |
| tools/quality-governance.mjs | Add only the scanner-owned core-v1 scope: src/ and test/ recursively, plus the nine explicitly required inputs. |
| tools/quality-governance-baseline.json | Delete exactly seven obsolete records; retain the other 24 records unchanged. No baseline regeneration. |
| tools/quality-governance-approvals.json | Append one 139-member Core context and seven individual unsigned records; retain all twelve UI approvals and their context unchanged. |
| tools/quality-governance.test.mjs | Replace obsolete inventory expectations with exact 43-tuple coverage, hashes/context validation, and G7 rationale assertion; add twelve Core regression tests using the existing synthetic fixture metadata. |
| docs/release/v1-task7-adoption-proposal.json | Correct only G7's proposed classification. |
| docs/release/v1-task7-release-review.md | Correct the blanket classification instruction to G1–G6 machinery and G7 reasoning-only. |
| docs/contributing/quality-harness.md | Document proposed Core scope, unsigned status, classification representation and unchanged trust semantics. |

[Patch input hashes](patch-inputs.json) bind each of these seven preimages and
draft outputs. These are candidate preimages, not seven files as they existed
at the comparison base: the incoming Task 7 files are still untracked. Apply
only on the matching hardening candidate, never on a bare historical checkout.

Only five new review artifacts were written in this task: this report,
proposed.patch, unsigned-proposal.json, patch-inputs.json and validation.json,
all in this directory. No existing working-tree file was edited. Temporary
draft files and test output are under /tmp. All incoming changes were preserved.

## Scope, identities and exact hashes

The [unsigned proposal](unsigned-proposal.json) records all seven full original
and replacement anchors, paths, kinds, locations and raw source SHA-256 hashes;
all eleven exact control paths/hashes; and all 139 Core context members/hashes.
Its G7 classification is corrected. Its site/control decisions remain pending.
The proposal is review data, not another authority channel.

The context covers every filesystem file under src/ and test/, including ignored
and untracked members, plus package.json, package-lock.json, tsconfig.json,
tsconfig.build.json, tsconfig.test.json, tools/verify-package.mjs, README.md,
LICENSE and NOTICE. The approval manifest is outside its own hash context.
Governance tools remain protected review controls, not self-hashed members.

Independent unchanged-scanner inspection verified all seven base anchors against
Git bytes at be9d158643209324137ec3ca8474edeb6af4db61 and all seven replacement
anchors against current bytes. All old identities are absent from the candidate
findings. G1–G6 remain governed machinery with unchanged execution authority;
G7 remains LEGITIMATE_NON_CAPABILITY_EXECUTE. Its strategy returns an
ExecutionPlan before public executePlan. The existing approval schema has no
classification field: G7's individual rationale and exact inventory regression
retain this distinction, without changing a locked contract or adding a schema.

The eleven reviewed controls comprise the six new hardening tests plus
tools/verify-package.mjs and the four package-consumer changes. They are not
eleven execution-site approvals. Their exact file hashes match the Task 7
proposal; no automatic control-acceptance mechanism is introduced. The quality
harness must continue to report those changes for review.

## Human records and authorization required

1. For **each G1–G7 record**, provide the actual reviewer's name, stable identity,
   actual approval date, explicit approve/reject decision and accepted individual
   rationale. These are null in the draft manifest. Rejection means the draft
   is not adoptable as proposed. Preserve G7's reasoning-only disposition.
2. Record explicit acceptance or rejection of **each of the eleven listed
   control paths at its exact hash**. The unsigned proposal includes a separate
   controlAuthorization envelope with null human fields; retain per-file
   decisions and evidence in the final review history. Do not place these
   control decisions into execution-site approval entries.
3. Authorize the **four protected governance control edits**: checker scope,
   obsolete-record retirement, approval manifest and governance tests. Review
   their exact final signed diff; acceptance of the eleven incoming controls
   does not automatically authorize these four additional controls.
4. Explicitly accept the proposed **Linux x64 baseline qualified on Node
   24.18.1** and the Task 1/2/3/5 compatibility deltas recorded in the Core v1
   freeze candidate. The support decision is pending in the unsigned proposal.
   This patch changes neither package engines nor the version, and makes no
   additional platform or Node-version qualification claim.
5. Record those real decisions in this review history (or the maintainer's
   normal durable review record) and authorize normal trusted-branch adoption
   of the matching implementation and signed governance patch together.

Historical UI names, identities and dates are retained solely on their existing
records. They were not copied into any new approval. Existing synthetic test
reviewer/date fields remain test fixtures only. No new human identity or
approval date was invented, and no Core trust was simulated using a signature.

## Validation and remaining limits

[Machine-readable results](validation.json) confirm exact membership:
**43 findings = 24 retained legacy + 7 Core replacements + 12 existing UI**.
All eleven control hashes, 139 Core member hashes and existing UI member hashes
match. The frozen 31-identity historical whitelist, all execution/route rules,
approval parser, raw-byte checks, filesystem discovery limits and trusted-base
comparison code are unchanged. Seven retired records are removed only from the
proposed active baseline; no replacement is added to the frozen whitelist.

| Command | Actual result |
| --- | --- |
| npm run check | Initial sandbox run exited 1 in child-process tests. Authorized rerun exited 0: typecheck, 507/507 tests, build, 112-file package, repeat pack, ESM/CJS and memory/SQLite consumers, production audit with zero vulnerabilities. |
| npm run test:quality | Initial sandbox run exited 1 at test-file level. Authorized rerun exited 1: 232/233 pass. Sole failure: tools/quality-governance.test.mjs:565:10, complete repository inventory; expected twelve UI extras, actual twelve UI plus seven Core replacements. |
| npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61 | Exit 2: exactly seven unresolved replacements, seven retired identities, eleven control files and twelve retained approved UI findings. |
| node --test --test-skip-pattern='complete relevant repository parses' /tmp/veil-task9-proposed/tools/quality.test.mjs /tmp/veil-task9-proposed/tools/quality-governance.test.mjs | Initial sandbox run exited 1. Authorized rerun exited 0: 244/244 selected tests. The unsigned production inventory test was deliberately excluded, not claimed as passing. |
| node --test --test-reporter=tap --test-isolation=none --test-name-pattern='Core ' /tmp/veil-task9-proposed/tools/quality-governance.test.mjs | Diagnostic sandbox run: 11/12 pass; ignored-file case failed with spawnSync git EPERM. The authorized full selected run above includes and passes this case. |
| node /tmp/veil-task9-validate.mjs | Initial sandbox run failed spawnSync git EPERM. Authorized run exited 0: independent source/hash/membership verification, preserved UI/legacy records, unchanged protected semantics, unsigned parser rejection. This read-only temporary verifier supplied validation.json. |
| git apply --check docs/release/v1-task9-adoption-review/proposed.patch | Exit 0; checks patch applicability without applying it. |
| git diff --check | Exit 0. Separate whitespace checks passed for the new Markdown/JSON review artifacts. |

The initial sandbox check failed at file level for external-model-reasoner,
external-reasoner, filesystem-confinement, local-planner and mcp-stdio tests;
package verification was not reached in that attempt. No assertions or
verification controls were relaxed. Authorized reruns resolved the environment
restriction. A diagnostic TAP run of the unchanged governance test file was
also attempted under the sandbox and exited 1. Raw temporary logs use the
/tmp/veil-task9- prefix; they are supplementary, not a durable approval record.

Fixed-base quality deltas for the **unchanged incoming candidate** are source
+281/-225 (net +56), tests +732/-0 (net +732), harness +0/-0. This task adds
review artifacts only and changes none of those deltas. After authorized
application, the draft adds 124 net harness LOC (six scope, 118 test) and four additional
control reviews (fifteen control files total against this base). Control
acceptance remains human review even if tests pass.

**Conditional inventory conclusion:** the proposed exact inventory membership
would satisfy the repaired inventory assertion after the human approval fields
are validly completed and the matching adoption is authorized. Its full
production validation cannot pass the unsigned draft today. The twelve new
regressions exercise trusted synthetic Core approval, candidate-only rejection,
source/test/required-file byte changes, removal, ignored/untracked/nested additions,
file/directory/required symlinks, metadata changes, stale anchors and malformed
records. Existing negative route, legacy-freeze, parser and trust tests remain.

The original-base quality comparison must still exit 2 after signed candidate
edits: new candidate approvals cannot authorize themselves. A later legitimate
comparison rooted in an authorized adopted commit may recognize nineteen
hash-bound approvals and 24 retained legacy records. Do not change this review's
base to obtain a pass. A passing inventory alone does not establish adoption,
approval, security completeness or release readiness.

## Risks and post-approval commands

The broad Core context intentionally makes any src/test member addition,
removal or byte change invalidate all seven Core approvals. Re-review and an
explicitly updated context are then required. Run against a stable tree because
filesystem discovery and byte reads can race concurrent edits. The fixed scope
does not replace review of files outside it. No code execution, provider
authority, route exception, planner privilege or legacy allowance is added.
Existing in-process/host-code limitations remain. Runtime contracts are untouched;
any separate locked-contract change still needs a maintainer architecture decision.

After explicit authorization, first verify the preimage hashes in
patch-inputs.json. In a review copy, complete the seven manifest records with
actual human data and record the eleven control decisions and the scope/support
authorization. Produce and inspect the resulting **signed adoption patch**;
the draft patch here must not be treated as ready-to-adopt approval data.

Execute on the matching candidate only after that authorization:

```sh
git apply --check /path/to/reviewed-signed-adoption.patch
git apply /path/to/reviewed-signed-adoption.patch
npm run check
npm run test:quality
npm run quality -- --base be9d158643209324137ec3ca8474edeb6af4db61
git diff --check
```

Expect check and the complete quality-test suite to pass; preserve the original
fixed-base exit-2 report and explicitly review all fifteen controls. Refresh no
baseline and loosen no check. Subsequent branch adoption is the maintainer's
decision. No commit, push, tag or publication command is part of this task.

## Review history

Task 4 identified the changed enclosing identities. Task 5 updated persistence
semantics and associated anchors. Task 6 bound eleven control files and package
qualification. Task 7 recorded an unsigned seven-site, 139-member proposal and
qualification evidence. Task 8's recommendations, supplied in this request,
preserve G7's original reasoning-only classification; Task 9 supersedes Task
6/7 blanket G1–G7 machinery wording with the explicit G1–G6/G7 distinction.

Task 9 prepared and structurally validated this unsigned patch; existing
governance files, approvals and baselines remain untouched. **Remaining work is
the human decision and authorized adoption described above.**
