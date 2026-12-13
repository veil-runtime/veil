# WP-01 through WP-11 integration handover

Status: **local implementation handover only**. Hosted adoption, independent
governance verification and expansion release readiness remain outstanding.
This handover records exact implementation boundaries without changing the
trusted governance baseline or authorizing publication.

## Branches, commits and adoption order

| Order | Boundary | Branch/ref | Exact commit | Dependency |
| --- | --- | --- | --- | --- |
| 0 | Adopted WP-01–WP-05 trusted base | documented `develop` | `dac4e0e72054722d72e91f35627ebcad02e25105` | Architecture tag `v0.1.0-arch-lock` remains in force. |
| 1 | WP-06/WP-07 durability and idempotency | `origin/feature/core-durability-and-idempotency` | `682f8bc6406f1a96eef8d6921337bfd8e49685a0` | Review and adopt after the trusted base; hosted adoption is pending. |
| 2 | WP-08/WP-09 graphs and MCP descriptor projection | `feature/core-execution-graphs-mcp-interop` | `9df80054017f1468618dca052c8c303596406160` | Descends from WP-06/WP-07. Preserve this worktree and review as a separate boundary. |
| 3 | WP-10/WP-11 SDK, observability and qualification implementation | `feature/core-sdk-observability-release-qualification` | `e66aa9f181e3486019ad9923f7449c750ab545e9` (implementation commit; final documentation follows) | Descends from WP-08/WP-09; adopt only after prior boundaries. |

The WP-10/WP-11 branch also records scope at `58de769`, initial SDK type exports
at `e1fa238`, the authorized architecture decision at `b6902f4`, and the
earlier qualification checkpoint at `9fa2e44`. No integration boundary was
merged, rebased onto a different trusted base or published in this work.

## Evidence and outstanding governance dispositions

The implementation commit passed `npm run check`: 586/586 tests, typecheck,
packed ESM/CommonJS consumers, declaration compile, memory/SQLite reopen,
byte-identical repeat pack and installed production audit with zero reported
vulnerabilities on local Node 24.18.1/Linux x64. The public SDK example and
source documentation validator passed. See
`docs/release/wp10-wp11-release-qualification.md` for scope, commands, limits
and the sandbox setup failures encountered before the passing run.

`npm run quality -- --base dac4e0e` exits 2, review required: source net +646
physical lines, tests net +806 and harness net 0 against the unchanged trusted
base. New verification-control surfaces include the package-root type barrel,
package consumer and the lifecycle/MCP regression tests. Earlier unadopted
boundaries also changed graph/durable/MCP/structural tests and candidate
governance context. `tools/quality-governance-approvals.json` and
`tools/quality-governance.test.mjs` appear in the fixed-base review because of
prior branch work; WP-10/WP-11 did not edit, renew or relax them. Previously
approved scanner contexts remain invalidated. `npm run test:quality` passes
244/245; its exact-site assertion expects old JobManager/OperatorRuntime anchors.
The maintainer must review and dispose of each quality finding and authorize
any governance renewal separately. Passing functional tests do not adopt those
findings.

## Hosted verification before adoption

1. Run the three boundaries in dependency order through independent diff and
   governance review. Preserve `dac4e0e` as the fixed comparison base until
   actual hosted adoption, and record the adopted merge SHAs and approval
   provenance. Review the new opt-in lifecycle contract for legacy exhaustive
   consumers and both MCP protocol revisions for safe disclosure.
2. On the exact integration candidate in hosted CI, run `npm ci`,
   `npm run check`, `npm run test:quality`, and
   `npm run quality -- --base dac4e0e` under the supported Node/Linux platform.
   Resolve the existing quality-test exact-site failure through authorized
   governance review, without changing expected anchors merely to make it pass.
3. Validate source documentation links and rendered Jekyll routes/fragments,
   run the SDK example against the packed artifact, and compare hosted package
   file inventory, repeat-pack bytes, installed ESM/CommonJS and native SQLite
   behavior. Preserve full logs and artifact hashes tied to the exact commit.
4. Perform target-platform performance and resource testing for graph width,
   durable checkpoint volume, lifecycle subscriber load, long-running unsettled
   work and recovery of interrupted Jobs. Local tests establish behavior but do
   not establish production latency or resource ceilings.

## Operational responsibilities and deferred functionality

Hosts own caller authentication, policy, capability/provider scope, credentials,
transport security, redaction of legacy Job/event/log fields, database access
and cross-process path exclusivity. Hosts must inspect uncertain receipts before
manual retry. MCP tool failures expose fixed safe text/codes; success output is
the deliberately exposed capability result. Lifecycle v1 notifications are
opt-in, best effort and in-memory. They are observations, not authoritative
state or proof of remote effect settlement; subscriber code can consume event
loop time and memory. The runtime has no hard cancellation of external effects,
aggregate tenant/process capacity bound, remote exactly-once guarantee, durable
event outbox or automatic replay. Resource templates, prompts and distributed
graph scheduling remain deferred.

## Final release prerequisites

Complete hosted adoption and governance disposition first. Then select the
exact adopted commit, reconcile historical Core v1 artifact SHA records against
that commit, qualify the new package bytes and target platforms, independently
verify any published registry artifact, and obtain an explicit maintainer release
decision. This handover does not authorize a tag, package publish, GitHub Release,
website switch or deployment. No hosted evidence is asserted here.
