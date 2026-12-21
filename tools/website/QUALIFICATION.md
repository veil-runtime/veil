# Website transformation qualification

Review date: 2026-12-16. Fixed base:
`cb5b6dd0a1a2627602f4b2f12dfbf85f3423cfe0`.

## Delivered experience

Core-first homepage; product layout and Understand → Explore → Build navigation;
Core overview, visual capability explorer, onboarding architecture pattern,
recorded execution player and engineering evidence page. The full technical docs
remain available. Shared SVG architecture has a readable native mobile equivalent;
the dependency graph is native HTML/CSS with text states and decorative connectors.
Policy and recovery tracks expose limits beside the explanation.

UI remains a separate product. Its protected showcase/playground assets are
unchanged. No unofficial logo was introduced; the existing brand mark is retained.
No runtime, public export, package version, dependency, workflow, scanner, approval
manifest or historical release evidence was changed.

## Verification

- `npm run check`: PASS on Linux x64, Node 24.18.1 outside the sandbox. 586 tests
  passed, typecheck and package verification passed, ESM/CommonJS consumers,
  memory/SQLite reopen, installed production audit and repeat-pack equality passed.
  Log: `/tmp/veil-website-check.log`. Subsequent edits are documentation, styling,
  browser qualification and reports; the gate's runtime/package inputs are unchanged.
- `npm run quality -- --base cb5b6dd0a1a2627602f4b2f12dfbf85f3423cfe0`:
  PASS. Source 7888→7888, tests 7952→7952, harness 2135→2135 physical lines.
  No dependency/lockfile or verification-control delta. No unapproved execution
  references or invalidated approvals. Final log: `/tmp/veil-website-quality.log`.
- `python3 tools/verify-documentation.py`: PASS: 467 source links/routes/fragments across 130 changed Markdown documents,
  navigation and current HTML templates. This is not external-link verification.
- `jekyll build --source docs --destination /tmp/veil-transform/veil --baseurl /veil --strict_front_matter`:
  PASS. `python3 tools/verify-rendered-documentation.py /tmp/veil-transform/veil /veil`:
  PASS: 107 HTML pages and 17,180 local links/assets/fragments.
- `python3 tools/verify-core-release.py rendered /tmp/veil-transform/veil`: PASS,
  release state 1.1.0. Publication/network verification was not rerun; no publication
  or deployment occurred.
- `node tools/website-review.mjs http://127.0.0.1:4176/veil /tmp/veil-website-review`:
  PASS for 8 routes at 1440, 390 and 320 px. One h1, no horizontal page overflow,
  no page errors/failed asset requests, skip-link keyboard entry, trace next-event
  controls, simultaneous running checks, completion, reset, keyboard range and
  no-JavaScript JSON fallback. Desktop/mobile screenshots were inspected and the
  navigation and diagram layout refined. Browser artifacts are in the output folder.
- `node examples/website/onboarding.mjs /tmp/veil-onboarding-final.json` and both
  trace/source `cmp` commands: PASS. Recorded fixture reproduced byte for byte.
- `git diff --check`: PASS.

Initial restricted Chrome launch failed with SIGTRAP / socket Operation not
permitted. Authorized outside-sandbox browser execution passed. The first browser
script used a multi-click batch that failed on mobile after layout changed;
individual awaited clicks resolved the test failure. No test assertions or gates
were weakened. Earlier baseline runtime checks similarly required execution
outside the sandbox for local sockets/subprocesses.

## Trace provenance

Source: `examples/website/onboarding.mjs`, copied exactly to the static source
link `docs/assets/core/onboarding.mjs`. Core 1.1.0 via the public package root.
The sample business providers use in-memory data, not real customer systems.
A barrier proves both checks entered before either returned. Assertions require
two check entries and a completed Job. The browser projects recorded events; it
cannot execute a plan or call providers. IDs/timestamps are omitted, with observed
order explicitly distinguished from a scheduling guarantee.

- Source SHA-256: `68d4733f6cad726099b653e6ecba8c13067ec7c041d3545ecf78c9257d9fa75f`.
- Trace SHA-256: `4a7bc868cebf05f36fe77e1226e779d0e898463992c4658e5cf5fa7bb18fc208`.

## Claim review evidence

| Corrected claim | Implementation/test evidence |
| --- | --- |
| Explicit graphs and bounded independent steps | src/runtime/execution/execution-graph.ts; test/execution-graph-runtime.test.ts |
| Canonical input/output schemas | src/runtime/registry/canonical-schema.ts; test/canonical-capability-schema.test.ts |
| Isolated state vs shared default | OperatorRuntime constructor; test/runtime-state-ownership.test.ts |
| Durable configuration, reservation, recovery without replay | OperatorRuntime persistence/reconcileInterrupted; test/durable-execution.test.ts |
| Run budget covers routing through execution | OperatorRuntime.run; test/execution-supervision.test.ts; test/execution-capacity.test.ts |
| Public subscriptions and best-effort lifecycle | OperatorRuntime.subscribe/subscribeLifecycle; test/lifecycle-observability.test.ts |
| Graph failure/skips and uncertain external work | JobManager; test/execution-graph-runtime.test.ts |
| Package and model independence | src/index.ts; public executePlan; package verification and runnable website example |

Historical version notes and release records remain intact. Current architecture
and contract pages were corrected to describe implemented v1.1.0 behavior; no
runtime contract was changed. Existing reference fragments were preserved as aliases.

## Accessibility and performance boundary

Native links/buttons/details and labelled range control; visible focus, skip
links, SVG title/description, textual mobile architecture, named graph states and
live event status. No autoplay or motion-dependent information. Reduced-motion
preference is respected. Core pages work without JavaScript; the demo retains
its trace download. Manual screenshot review and browser checks are not a full
assistive-technology certification or WCAG conformance claim.

Measured local rendered assets: homepage 11,679 bytes; shared Core CSS 12,424 bytes;
player script 3,878 bytes; trace 2,053 bytes at the recorded measurement. The
homepage uses no JS, remote fonts or large raster artwork. These are local asset
sizes, not network speed or Core Web Vitals claims. No new dependency was added.

## Adoption

Ready for maintainer review after final local commit. No blocking governance
finding remains. Additional demo scenarios are deferred under the maintainer's
quality-over-breadth direction. Full macOS/Windows runtime qualification, actual
assistive-technology review and deployed/network performance are not claimed.
Merge/push/publication/deployment remain separate maintainer actions; merging docs
changes to main triggers the existing Pages deployment workflow.
