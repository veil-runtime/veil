# WP-10/WP-11 final governance approval matrix

Comparison baseline: adopted WP-08/WP-09 merge
`838460ca7f55256cee43d2ad4950c51ad2436983`. This is a final review record;
WP-10/WP-11 approvals have not been renewed.

| Review surface | Proposed classification/disposition | Authority change? | Required decision |
| --- | --- | ---:| --- |
| `src/runtime/execution/governed-value.ts` and `plan-validator.ts` shifted sites inherited from WP-08/WP-09 | Retain `GOVERNED_MACHINERY`; renew only against the reconciled context | No | Individual context verification. |
| `src/runtime/jobs/job-manager.ts` and `src/runtime/operator-runtime.ts` current execution sites | Retain reviewed `GOVERNED_MACHINERY` / `LEGITIMATE_NON_CAPABILITY_EXECUTE` classifications; retire stale predecessors | No | Confirm admission, authorization, supervision, settlement and planning boundaries remain unchanged. |
| `src/runtime/registry/canonical-schema.ts` and `src/sdk/capability/create-capability.ts` shifted sites | Retain `GOVERNED_MACHINERY`; renew current anchors only | No | Confirm passive schema inspection and runtime-owned callback authority. |
| `src/index.ts` and SDK type-only barrel changes | `TEST_OR_FIXTURE`/public-contract verification surface; additive exports only | No | Review export compatibility and package-root allowlist. |
| `test/adversarial-qualification.test.ts` and `test/fixtures/package-consumer/index.ts` | Verification controls | No | Confirm adversarial and installed-consumer coverage remains bounded. |
| `test/introspection-mcp.test.ts`, `test/modern-mcp.test.ts`, `test/mcp-error-safety.test.ts` | Verification controls | No | Confirm both protocol revisions preserve disclosure boundaries and safe error projection. |
| `test/lifecycle-observability.test.ts` | Verification control | No | Confirm opt-in, best-effort lifecycle events do not become authoritative state or expose sensitive data. |

## Safety and security disposition

No material unresolved safety or security defect was identified in local
qualification. Remaining concerns are operational and bounded: event delivery
is best effort, external effects can remain uncertain, telemetry is not
mandatory, and no retry, rollback, exactly-once or distributed scheduling
guarantee is claimed. Hosts remain responsible for authentication,
authorization, credentials, redaction and durable-store exclusivity.

## Release blockers

- Maintainer review and individual renewal of the listed WP-10/WP-11 sites.
- Hosted WP-10/WP-11 PR, CI and immutable post-adoption verification.
- Exact artifact provenance and any hosted registry-byte comparison remain
  unavailable locally; no package was published.
- Target-platform performance/resource measurements beyond the qualified Linux
  x64 run remain operational responsibility.
- Historical Core v1 artifact SHA records still require reconciliation before
  any future release claim.

Recommended semantic version: **1.1.0**. The expansion is additive and
backward-compatible; release authorization remains deferred until the blockers
above are closed.
