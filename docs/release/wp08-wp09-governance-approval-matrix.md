# WP-08/WP-09 maintainer governance approval matrix

Comparison base: adopted commit
`f3e7ca95594b44b17850bbc56236d2bed524bd2e`. This is preparation only; no
approval is renewed by this document.

| Sites requiring individual disposition | Previous classification | Proposed classification | Authority change? | Recommended disposition |
| --- | --- | --- | --- | --- |
| `src/runtime/execution/governed-value.ts` (2 shifted anchors) | `GOVERNED_MACHINERY` | `GOVERNED_MACHINERY` | No | Retire invalidated context records; re-review the current bounded descriptor/array inspection sites and approve individually if unchanged. |
| `src/runtime/execution/plan-validator.ts` (1 shifted anchor) | `GOVERNED_MACHINERY` | `GOVERNED_MACHINERY` | No | Retire the shifted record; individually approve fixed field-map validation lookup after review. |
| `src/runtime/jobs/job-manager.ts` (1 shifted job-manager entrance, 1 shifted dynamic cleanup, 1 stale execute site) | `GOVERNED_MACHINERY` | `GOVERNED_MACHINERY` | No | Retire stale/invalidated records; review the current private admission, cleanup and governed invocation sites separately, then approve only the matching current anchors. Durable receipts and graph scheduling remain inside the existing runtime boundary. |
| `src/runtime/operator-runtime.ts` (1 stale execute site) | `LEGITIMATE_NON_CAPABILITY_EXECUTE` | `LEGITIMATE_NON_CAPABILITY_EXECUTE` | No | Retire the stale record; individually re-review planning/strategy execution and approve only if it still returns an `ExecutionPlan` without capability authority. |
| `src/runtime/registry/canonical-schema.ts` (5 shifted anchors) | `GOVERNED_MACHINERY` | `GOVERNED_MACHINERY` | No | Retire invalidated records; individually approve passive schema capture and bounded descriptor inspection after review. |
| `src/sdk/capability/create-capability.ts` (2 shifted execute sites) | `GOVERNED_MACHINERY` | `GOVERNED_MACHINERY` | No | Retire invalidated records; individually approve middleware/callback composition only where runtime admission remains the authority boundary. |

The quality report identifies no additional production governance site. The
four new or changed verification controls below require explicit review; they
are not approvals and do not establish trust.

| Verification control | Proposed decision | Justification |
| --- | --- | --- |
| `test/execution-graph-runtime.test.ts` | Approve as a verification control after maintainer review | Exercises bounded overlap, dependency ordering, cancellation/failure stop rules, settlement and uncertain external work. |
| `test/execution-graph.test.ts` | Approve as a verification control after maintainer review | Covers DAG validation, missing/duplicate/self/cyclic edges and deterministic graph outcomes before execution. |
| `test/modern-mcp.test.ts` | Approve as a verification control after maintainer review | Confirms opt-in descriptor resources, disclosure bounds, protocol compatibility and absence of implicit execution authority. |
| `test/structural-ownership.test.ts` | Approve as a verification control after maintainer review | Confirms detached ownership and result/reference boundaries remain intact with graph execution and durable settlement. |

## Safety and security disposition

No unresolved material safety or security concern was found in the accepted
functional, package, security or rendered-documentation qualification. The
remaining governance work is classification and verification-control review,
not a request to weaken controls. Operational limitations remain explicit:
external effects may be uncertain or unsettled, events remain best effort, and
there is no retry, rollback, exactly-once or distributed-scheduling guarantee.

Upon explicit maintainer approval of every row, the approvals will be renewed
individually, the four controls recorded, final qualification rerun, and only
then will a PR and hosted adoption be created. Candidate approvals will not be
used as trust.
