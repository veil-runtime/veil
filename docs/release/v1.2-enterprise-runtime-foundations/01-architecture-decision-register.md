# Enterprise Runtime Foundations v1.2 — architecture decision register

Status: **implementation authorized against the recorded planning baseline; release qualification remains outstanding**. Decisions below preserve the `v0.1.0-arch-lock` architecture and do not amend locked contracts. Qualification, exact package boundaries and conditional release inclusion remain separate gates.

Current qualification evidence and limitations are consolidated in
[07-final-qualification-report.md](./07-final-qualification-report.md). No
entry below authorizes trust advancement or release inclusion.

| ID | Decision | State | Rationale and required evidence |
| --- | --- | --- | --- |
| ADR-V12-01 | Core remains the authoritative governed execution runtime. All service-originated work enters `ExecutionPlan`/`OperatorRuntime` admission. | Approved in principle | Prevents service, policy, approval, persistence or isolation packages from becoming alternate execution authorities. Verify direct-capability/provider negative tests and package-boundary checks. |
| ADR-V12-02 | Runtime service hosting is an optional package over a narrow Core adapter seam. | Implemented; Python HTTP profile qualified | Keeps transport, authentication and deployment dependencies out of Core. Real Core-backed Python submit/status/authentication passed; C# and production deployment review remain unavailable/open. |
| ADR-V12-03 | Policy composition is a separate package with deterministic, deny-overrides and fail-closed composition. | Approved in principle | Policy composition must not become a second authorizer or silently override Core. Exact precedence, conflict, version and unavailable-policy behavior remain qualification gates. |
| ADR-V12-04 | Initial service deployments are single-tenant with authenticated caller identity, instance-owned runtime state, job ownership and explicit cross-caller authorization. Shared multi-tenant runtime support is outside v1.2. | Approved in principle; tenant isolation not claimed | Do not add mandatory tenant identifiers, tenant-aware persistence, tenant provisioning or shared multi-tenant infrastructure to Core. Independent deployments may establish organisational boundaries through host configuration, credentials, persistence and infrastructure; future multi-tenant hosting remains an extension point. |
| ADR-V12-05 | PostgreSQL is an optional persistence provider, not a Core storage dependency. | Approved in principle; WP-05 conditional | Enables independent provider qualification while preserving existing Core state choices. Require migration, transaction, restart, concurrency, credential, failure and cleanup evidence before release inclusion. |
| ADR-V12-06 | Evidence uses RFC 8785 canonical JSON within a constrained, versioned schema, SHA-256 hash-linked records and an independent verifier. | Implemented; recorded vectors independently qualified | Python/OpenSSL reproduced the constrained hashes and checkpoint signature; full RFC 8785 conformance corpus remains open. A hash chain alone does not prove completeness or detect arbitrary suffix truncation without a trusted expected head or equivalent external commitment. |
| ADR-V12-07 | Evidence signing is optional, using Ed25519 signed checkpoints layered over unsigned verification. | Approved in principle; qualification required | Signatures authenticate bytes under configured trust; they do not prove semantic truth, completeness, provider effect or policy correctness. |
| ADR-V12-08 | Trust anchors and key lifecycle are host-owned external configuration with explicit ownership, rotation, revocation and archival verification. | Approved in principle; qualification required | Evidence cannot self-declare trust. Verify historical validation, revoked-key handling, rotation overlap, effective-time semantics and unavailable-anchor failure. |
| ADR-V12-09 | Human approval is durable, operation-bound, expiring, revocable, atomically consumed and policy-constrained. | Approved in principle; qualification required | Bind approval to authenticated approver, caller/job/step, optional host-defined organisational boundary, canonical operation digest, risk and policy version/digest. Reauthorize against current policy. |
| ADR-V12-10 | Process isolation is an optional Linux-first, OS-enforced provider with an explicit threat model and fail-closed setup. | Implemented; conditional qualification | Linux credential, resource/output and termination vectors pass. `network:none` fails closed without namespace permission; filesystem remains cwd-only. No tenant, network or filesystem escape claim is made. |
| ADR-V12-11 | No evidence, approval, persisted job, transport or planner output grants execution authority. | Prepared invariant | Preserves the trust boundary and blocks replay/forged-authority shortcuts. Verify forged-record, replay, stale-policy, alternate-entry and direct-provider negative tests. |
| ADR-V12-12 | No delivery estimate may reduce security, acceptance, governance or independent qualification gates. | Prepared invariant | WP-05 and WP-08 remain in scope until independently accepted or explicitly rejected by maintainer decision. A conditional release disposition is not premature deferral. |
| ADR-V12-13 | The existing ecosystem adoption gate is a prerequisite, not a dependency to be bypassed. | Completed prerequisite | Trusted ecosystem transition `ca254bd` is adopted for ECO-1 through ECO-4. The v1.2 planning baseline is established separately and implementation is authorized against it. |

## Qualification and release decisions remaining after implementation authorization

1. Qualify the approved-in-principle human approval lifecycle, including atomic consumption and reauthorization after policy changes.
2. Qualify RFC 8785 constrained canonical JSON, SHA-256 chains, Ed25519 checkpoints and host-owned key lifecycle.
3. Implement service identity, caller authentication, instance-owned job ownership and cross-caller authorization without mandatory tenant identifiers or shared multi-tenant Core infrastructure.
4. Define and qualify the Linux-first OS-enforced process-isolation threat model.
5. Decide final inclusion of conditional PostgreSQL, signing and process-isolation profiles after independent qualification.

None of these entries changes a locked contract. If implementation requires changing `ExecutionPlan`, `OperatorRuntime`, `Capability`, public job/result/event contracts or package-root exports beyond existing additive authority, stop and request a new maintainer architecture decision.
