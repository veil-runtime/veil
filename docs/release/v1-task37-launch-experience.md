# Task 37 — Core v1 launch experience

Prepared 2026-12-06 for maintainer review. Baseline:
`af8b14a8e5ef75a44e81ac21eaba618246089920` (maintenance-integrated main).
No commit, push, merge, npm publication, tag, GitHub Release or website deployment
was performed. The release switch remains **0.6.0**.

## Outcome and information architecture

The existing homepage visual design, developer portal, Task 36 v1 onboarding
example, first-runtime boundary clarification and website procedures were retained
and extended. No existing uncommitted work was discarded. Existing routes remain;
the old supervision/capacity heading fragments have explicit compatibility anchors.
Historical v0.x documentation and existing release evidence remain intact. The
original v1 candidate notes are preserved in `v1-task36-candidate-notes.md`.

The public structure is homepage → developer documentation → installation →
Core v1 onboarding (capability registration → ExecutionPlan → successful and failed
Job inspection) → production considerations. The split TypeScript capability,
plan and runtime guides remain available. Concepts, architecture and API reference
explain authorization, admission, lifecycle, persistence, cancellation/deadlines,
security boundaries, platform qualification and opt-in ExecutionPlan 2.0.

Core and UI are independently versioned. UI 0.5.0 remains Developer Preview;
static demos remain pinned to UI 0.4.2 with simulation disclosures and no Core v1
compatibility claim. No UI bundle, host module or Express laboratory server changed.

## Switch and deployment gates

`docs/_data/core.json` contains one version field. Current-version labels, shared
layout banners/footer, installation commands and current source/release links read
it. `core-status.md` centralizes Core availability wording. Only the v1 guide's
installation section switches between local qualified-artifact evaluation and
`npm install @veil-runtime/core@1.0.0`. There are no duplicate production pages.

With 0.6.0 selected, the rendered site remains truthful about unpublished v1.
With 1.0.0 selected, the final learning path presents v1 as current and uses pinned
npm installation. Both states were built and validated locally; the review-only
1.0.0 copy is under `/tmp/veil-task37-launch`, outside the deployment source.

Pages now checks source documentation and verifier regressions; verifies v1 npm
metadata and the actual tarball SHA-256 when enabled; builds Jekyll; and validates
rendered routes, fragments, assets and release state before artifact upload.
Build failure blocks deployment through the existing job dependency. The source
check retains its historical v0.3.1 comparison and therefore checkout fetches full
history. Existing Pages permissions, concurrency and environment remain unchanged.

Post-deployment smoke checks use the deployment's page_url for homepage, developer,
installation, onboarding and production pages plus the documentation stylesheet.
They check HTTP 200, expected titles, commands and shared release labels, with three
attempts, 15-second request timeouts and a six-minute workflow bound. Failure marks
the run failed after deployment; it cannot prevent or roll back an already completed
deployment. Actual GitHub-hosted execution and public delivery remain untested here
because deployment is expressly prohibited.

## Verification evidence

Environment: Linux x64, Node 24.18.1; local Jekyll renderer. Commands and outcomes:

| Command / check | Result |
| --- | --- |
| `npm run check` | PASS outside sandbox: typecheck, 530/530 tests, clean build, package verification, ESM/CommonJS consumers, declarations, memory/SQLite reopen, repeat-pack equality and installed production audit (zero vulnerabilities). |
| `npm run quality -- --base af8b14a` | PASS, exit 0. Source 6699→6699 LOC; test 6568→6568; harness 2089→2089. No root dependency/lockfile delta, no detected verification-control changes, no unapproved execution references. Existing approved Core/UI sites retained. The harness does not inventory these Python website verifier edits; review their diff separately. |
| `python3 tools/verify-documentation.py` | PASS: 398 links/routes/fragments in 94 changed Markdown documents at the existing historical comparison, plus navigation/templates, before this evidence report was added. |
| `python3 tools/verify-documentation.test.py` | PASS: 7 regressions, including Liquid version-link expansion. |
| `python3 tools/verify-core-release.test.py` | PASS: 8 regressions. Held mode avoids v1 claims; missing publication, wrong identity, wrong bytes, stale install/layout fail; matching fixture bytes pass; smoke retries stop after three attempts. Registry success in these tests is mocked, not a publication claim. |
| `python3 tools/verify-core-release.py publication` | PASS in held state; no claim that v1 exists on npm. |
| Jekyll builds with `--baseurl /veil --strict_front_matter` | PASS for held source and isolated launch source. |
| `python3 tools/verify-rendered-documentation.py SITE /veil` | PASS in each state: 97 HTML pages and 14908 local links/assets/fragments. |
| `python3 tools/verify-core-release.py rendered SITE` | PASS for each matching release state, including shared layout labels. |
| `python3 /tmp/veil-task37-launch/tools/verify-core-release.py smoke http://127.0.0.1:4177/veil` | PASS against local static review server; no deployment. |
| Packed consumer onboarding | PASS: extracted unchanged JS code blocks from core-v1 and five-minutes, executed with Node; success/result/outcome and failure/error assertions passed. getJob returned the expected status. |
| Split TypeScript onboarding | PASS: extracted first-capability, first-plan and first-runtime blocks; compiled with repository TypeScript using strict ES2022/NodeNext; ran compiled runtime successfully. All imports resolve through the installed package root. |
| `npm test --prefix tools/showcase` | PASS: 9 tests, including pinned UI artifact provenance and lab descriptor transitions. |
| Chromium local browser review | PASS: eight routes at 1440px and 390px, no horizontal page overflow or JavaScript page errors. Homepage/onboarding screenshots captured; mobile onboarding inspected visually. |
| `git diff --check` | PASS. |

Local command logs: `/tmp/veil-task37-check-full.log`,
`/tmp/veil-task37-quality-final.log`, `/tmp/veil-task37-pack.log`,
`/tmp/veil-task37-onboarding.log`, `/tmp/veil-task37-showcase.log`,
`/tmp/veil-task37-jekyll.log`, `/tmp/veil-task37-launch-jekyll.log`.
Browser driver: `/tmp/veil-task37-browser.cjs`; screenshots:
`/tmp/veil-task37-{1440,390}-{home,onboarding}.png`.

Failures encountered and resolved:

- Initial sandboxed `npm run check` failed five process-sensitive test files:
  external-model-reasoner, external-reasoner, filesystem-confinement, local-planner,
  mcp-stdio. A direct local-planner run exposed `spawnSync node EPERM`. The unchanged
  required check passed outside the sandbox; no test or runtime control was relaxed.
- Local HTTP server/client attempts failed with `PermissionError: [Errno 1]
  Operation not permitted`; Chrome failed with `setsockopt: Operation not permitted`
  and SIGTRAP. Authorized outside-sandbox reruns passed.
- Initial doc validation found missing fragment
  `cooperative-execution-supervision-v060-development`; compatibility anchors fixed it.
- Initial release verifier did not account for syntax-highlighting HTML spans;
  text normalization fixed command matching. Visual review found stale shared-layout
  v0.6.0 labels; wiring the layout to the switch and a new regression fixed them.

## Core artifact integrity

Fresh `npm pack --pack-destination /tmp/veil-task37-artifact --cache .tmp/npm-cache`
produced `veil-runtime-core-1.0.0.tgz`, 112 files. SHA-256:

`79c4149213a1907d81b36d0efc6b6768caf405086b87d34898fc879dc28c6ca2`

This exactly matches the required qualified artifact and the pre-existing tarball.
Repeat packing also passed byte equality. Root package inputs, README, dependencies,
lockfile, runtime source and build configuration were not modified. Consumer install:
`npm install --prefix /tmp/veil-task37-consumer /tmp/veil-task37-artifact/veil-runtime-core-1.0.0.tgz --cache /home/mustapha/dev/ai/playwright-lab/.tmp/npm-cache --prefer-offline`.

## Publication-day sequence and remaining blockers

The exact ordered runbook is in `docs/contributing/website.md`, section
“Publication-day order”: maintainer review/authorization → required checks and hash
verification → authorized publication of the exact tarball → independent registry
fetch/hash/install verification → approved source tag and GitHub Release verification
→ switch to 1.0.0 and repeat website gates → authorized merge/deployment → HTTP and
visual verification. A push to main can deploy automatically; keep this work uncommitted
and the switch held until maintainer review.

Remaining launch blockers are final maintainer authorization, npm publication and
independent registry verification, approved tag/release creation and verification,
and an authorized real Pages deployment with public smoke evidence. Broader native
platform support and UI/Core v1 compatibility remain explicit limitations.

The immutable qualified package README still describes an unpublished candidate.
The website learning path is corrected independently. If launch policy requires
rewriting the packaged README, that conflicts with byte-identical artifact retention
and requires a separate maintainer decision, new artifact and requalification.

## Complete changed-file inventory

- `.github/workflows/pages.yml`
- `docs/_data/core.json`
- `docs/_data/navigation.yml`
- `docs/_includes/core-status.md`
- `docs/_layouts/docs.html`
- `docs/concepts/execution-context.md`
- `docs/concepts/jobs-and-outcomes.md`
- `docs/contributing/releases.md`
- `docs/contributing/website.md`
- `docs/developer.md`
- `docs/ecosystem.md`
- `docs/getting-started/core-v1.md`
- `docs/getting-started/evaluate.md`
- `docs/getting-started/first-runtime.md`
- `docs/getting-started/five-minutes.md`
- `docs/getting-started/installation.md`
- `docs/getting-started/next-steps.md`
- `docs/getting-started/production.md`
- `docs/getting-started/v1.0.0.md`
- `docs/index.html`
- `docs/reference/core-v1-contract.md`
- `docs/reference/execution-plan-v1.md`
- `docs/reference/operator-runtime.md`
- `docs/reference/public-exports.md`
- `docs/release/v1-task36-candidate-notes.md`
- `docs/release/v1-task37-launch-experience.md`
- `docs/ui.md`
- `tools/verify-core-release.py`
- `tools/verify-core-release.test.py`
- `tools/verify-documentation.py`
- `tools/verify-documentation.test.py`

Pre-existing untracked `tools/__pycache__/` remains outside the deliverable; Python verification may refresh interpreter cache files.
