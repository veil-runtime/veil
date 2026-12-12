# WP-02 and WP-03 combined qualification and governance review

Status: candidate review, not trusted adoption. No approval renewal, merge, publication or release is recorded here.

## Trusted baseline and complete delta

The immutable trusted integration base is `6522c44941a878b9b9428dd6076a2fd2df6e2d8b`, the adopted WP-01 `develop` merge. Local `develop`, `origin/develop`, the branch merge base, and the remote `refs/heads/develop` all resolve to this commit. The six feature commits before this review are `57b2e4d`, `6ff2aae`, `8d09c11`, `1d94c5b`, `1c594e5`, and `c60f4ef`. No feature commit is treated as the trust base.

The delta covers starter `cross-spawn` 7.1.0 to 7.1.2 lockfile remediation; MCP v2 stdio host and outbound client while retaining the v1 adapter; canonical schemas, registration, admission, post-execution output validation and MCP projection; the root `CapabilityJsonSchema` type export; three affected test files; ADR-0012, the architecture checkpoint and API reference. The review fix closes active-schema registration, rejects schema declarations MCP cannot represent, adds schema budgets and unsafe-name checks, and propagates MCP cancellation and a transport-origin marker through runtime options.

The existing field-map path, its required empty-string rule, and descriptor field-map shape remain. If both contracts are declared, canonical validation takes precedence while the legacy map remains discoverable. The registered canonical snapshot controls runtime validation and MCP discovery; author mutation cannot change it. Registration is atomic. The root adds only the public schema type, not registries, validators or provider implementations. MCP remains a transport into `OperatorRuntime.executePlan`; its plan metadata does not grant authority. The transport marker is host-minted metadata and asserts no authenticated subject. Caller identity for a future authenticated HTTP transport still requires an explicit trusted binding.

Input validation occurs at plan admission and again on resolved input before authorization and capability execution. Output validation occurs after execution and before result/completion publication; a mismatch fails the job, and external effects may already have occurred. This boundary does not roll back effects. Canonical schemas reject unknown keywords, active schema objects, Proxies, cycles, unsafe names, excessive depth, node counts and text size at registration. Ordinary runtime values can still be expensive to validate within the declared constraints; resource policy for large values remains a separate runtime concern.

## Individual G1–G7 dispositions

The approved `core-v1-hardening` context had 140 members. The candidate has 144: `modern-mcp-adapter.ts`, `canonical-schema.ts`, and their two new test files. Fifteen existing context members changed hashes: root package and lockfile, `src/index.ts`, four MCP files, two execution admission files, `job-manager.ts`, two registry files, two SDK files, and the v1 MCP test. This invalidates **every** G1–G7 approval regardless of whether its own source changed. The approval manifest was not edited.

| Finding | Source SHA-256, trusted → candidate | Execution site and authority review | Disposition |
| --- | --- | --- | --- |
| G1 | `governed-value.ts` `d1351e52…` → same | `:84` own array-length descriptor; no dispatch authority; anchor unchanged | Governed machinery; invalidated by context |
| G2 | `governed-value.ts` `d1351e52…` → same | `:103` own data descriptor; no dispatch authority; anchor unchanged | Governed machinery; invalidated by context |
| G3 | `job-manager.ts` `482f04ee…` → `ac08f4f3…` | `:149` private JobManager entrance reached from OperatorRuntime after plan/job creation; anchor changed | Governed machinery; invalidated and new anchor unresolved |
| G4 | `job-manager.ts` `482f04ee…` → `ac08f4f3…` | `:247` fixed invocation-owned disposal in catch; anchor changed; no capability authority | Governed machinery; invalidated and new anchor unresolved |
| G5 | `job-manager.ts` `482f04ee…` → `ac08f4f3…` | `:377` capability invocation follows input validation, authorization and supervision; output check now precedes completion; anchor changed | Governed machinery; invalidated and new anchor unresolved |
| G6 | `operator-runtime.ts` `95ab89ef…` → same | `:187` JobManager delegation; anchor unchanged; runtime retains authority | Governed machinery; invalidated by context |
| G7 | `operator-runtime.ts` `95ab89ef…` → same | `:245` strategy planning returns to `executePlan` at `:253`; anchor unchanged | Legitimate non-capability execute; invalidated by context |

Other unresolved candidate scanner sites are `plan-validator.ts` dynamic field-map check (a shifted pre-existing site), `create-capability.ts` middleware/definition invocation (two shifted pre-existing sites), and reflective schema capture/inspection in `canonical-schema.ts` (new sites). The field-map check selects only fixed type predicates; SDK calls compose the author-supplied capability implementation and do not replace runtime authorization. Schema reflection occurs only during registration, on rejected Proxy/accessor data or detached plain JSON snapshots; it does not invoke capabilities. These technical classifications require maintainer governance disposition and do not constitute renewed allowances. The existing UI, experiment, logging and fixture approvals outside the changed Core context retain their recorded status.

## Verification controls and results

The feature changes no `tools/`, CI or governance manifest files. Review-required controls are the new canonical and modern MCP tests, the modified v1 MCP test, and the changed root export. The tests exercise nested schemas, admission and output failure, registration rejection, both MCP eras, governance denial, stdio compatibility, outbound failure/reconnect, transport provenance and live MCP request cancellation. The added tests for active schema objects, unsafe names and undeclared required fields are targeted regressions.

`npm run check` passed with normal process permissions: 543/543 tests, typecheck, package build, ESM/CommonJS and memory/SQLite installed consumers, byte-identical repeat pack and installed production audit with zero vulnerabilities. The restricted sandbox run failed six child-process test files without assertion details. Starter `npm audit --package-lock-only --audit-level=high` reported zero vulnerabilities with normal network permissions.

`npm run quality -- --base 6522c44941a878b9b9428dd6076a2fd2df6e2d8b` exited 2. Source growth is +380 net physical lines, tests +339, harness 0; the earlier WP-02 checkpoint had source +41, tests +65, harness 0. The gate reports four review-required verification controls, seven invalidated G approvals, shifted sites and new unresolved schema sites. `npm run test:quality` passed 244/245 cases; its exact-repository scanner inventory assertion retains old site anchors and fails on the changed candidate. No comparison base, approval record, harness assertion or enforcement rule was changed to make these findings pass.

## Preauthorization disposition register

Review G1–G7 individually against this combined candidate; classify the new and shifted scanner sites; review the four verification controls and the exact-inventory test expectation; then make a single WP-02/WP-03 adoption decision. WP-01B maintainer-controlled approval enforcement remains a separate work package. WP-04 and WP-05 can follow the combined decision without treating this candidate review as approval renewal.

## Maintainer authorization and final candidate

On 2026-12-12 the maintainer approved one combined disposition: G1–G6 as
governed machinery, G7 as non-capability planning, the shifted predicate and
SDK sites, registration-only schema reflection, the changed verification
controls, and a bounded canonical value check. The check limits values to
10,000 visited nodes, 64 container levels, 1,048,576 text characters and
10,000 array items. A violation returns a JSON Pointer path and a specific
schema issue keyword before Ajv. Input rejection precedes authorization;
output rejection follows execution and retains the documented after-effects
failure semantics. The MCP marker still supplies no authenticated subject.

The exact 144-member Core context and fifteen individual hash-bound Core
approvals are recorded in `tools/quality-governance-approvals.json`. Three
shifted legacy baseline anchors were retired. The exact repository inventory
assertion was updated after those individual records, with the scanner and
quality enforcement unchanged. The five canonical-schema sites include three
registration checks and two runtime value checks; the latter are within the
maintainer-authorized bounded validation fix and grant no execution authority.

Final local qualification on this candidate: `npm run check` passed 544/544
tests and package verification; `npm run test:quality` passed 245/245. The
fixed-base `npm run quality -- --base 6522c44` still exits 2 before trusted
adoption because candidate approvals cannot self-authorize. This is the
expected pre-adoption finding, not a passing governance gate.
