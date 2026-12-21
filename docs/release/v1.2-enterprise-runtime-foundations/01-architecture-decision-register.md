# Enterprise Runtime Foundations v1.2 — architecture decision register

Status: **implementation authorized and bounded qualification recorded; release promotion remains separately unauthorized**. Decisions below preserve the `v0.1.0-arch-lock` architecture and do not amend locked contracts. Exact package boundaries, supported profiles and external-review limitations remain explicit.

Current qualification evidence and limitations are consolidated in
[07-final-qualification-report.md](./07-final-qualification-report.md). No
entry below authorizes trust advancement, merge, publication, version change
or release promotion.

| ID | Decision | State | Rationale and required evidence |
| --- | --- | --- | --- |
| ADR-V12-01 | Core remains the authoritative governed execution runtime. All service-originated work enters `ExecutionPlan`/`OperatorRuntime` admission. | Approved in principle | Prevents service, policy, approval, persistence or isolation packages from becoming alternate execution authorities. Verify direct-capability/provider negative tests and package-boundary checks. |
| ADR-V12-02 | Runtime service hosting is an optional package over a narrow Core adapter seam. | Implemented; HTTP/HTTPS profile qualified | Keeps transport, authentication and deployment dependencies out of Core. Real Core-backed Python HTTP and TLS requests passed; C# remains unavailable and certificate/trust/deployment ownership remains with the host. |
| ADR-V12-03 | Policy composition is a separate package with deterministic, deny-overrides and fail-closed composition. | Implemented; independently differentially qualified | 200 generated ordering/deny-overrides cases and unavailable/invalid-policy cases passed. Policy remains a decision input, not a second execution authority. |
| ADR-V12-04 | Initial service deployments are single-tenant with authenticated caller identity, instance-owned runtime state, job ownership and explicit cross-caller authorization. Shared multi-tenant runtime support is outside v1.2. | Approved in principle; tenant isolation not claimed | Do not add mandatory tenant identifiers, tenant-aware persistence, tenant provisioning or shared multi-tenant infrastructure to Core. Independent deployments may establish organisational boundaries through host configuration, credentials, persistence and infrastructure; future multi-tenant hosting remains an extension point. |
| ADR-V12-05 | PostgreSQL is an optional persistence provider, not a Core storage dependency. | Implemented; PostgreSQL 18 profile qualified for bounded inclusion | Enables independent provider qualification while preserving existing Core state choices. Real provider migration, transaction, restart, concurrency and cross-instance approval evidence passed; managed-provider, TLS and least-privilege profiles remain unclaimed. |
| ADR-V12-06 | Evidence uses RFC 8785 canonical JSON within a constrained, versioned schema, SHA-256 hash-linked records and an independent verifier. | Implemented; applicable RFC vectors qualified | Python/OpenSSL reproduced constrained hashes and checkpoint signatures; all 24 Appendix B number vectors, non-finite rejection and the section sample passed. A hash chain alone does not prove completeness or detect arbitrary suffix truncation without a trusted expected head or equivalent external commitment. |
| ADR-V12-07 | Evidence signing is optional, using Ed25519 signed checkpoints layered over unsigned verification. | Implemented; host-owned Ed25519 profile qualified | Signatures authenticate bytes under configured trust; they do not prove semantic truth, completeness, provider effect or policy correctness. HSM and certified custody are excluded. |
| ADR-V12-08 | Trust anchors and key lifecycle are host-owned external configuration with explicit ownership, rotation, revocation and archival verification. | Implemented; bounded profile qualified | Evidence cannot self-declare trust. Historical validation, revoked-key handling, rotation, effective-time semantics and unavailable-anchor failure passed; HSM/certified custody remains unclaimed. |
| ADR-V12-09 | Human approval is durable, operation-bound, expiring, revocable, atomically consumed and policy-constrained. | Implemented; PostgreSQL 18 profile qualified | The PostgreSQL approval-store adapter supports two managers sharing an atomic database consume boundary; race, persisted state and reopen replay rejection passed. Managed-provider and deployment profiles remain unclaimed. |
| ADR-V12-10 | Process isolation is an optional Linux-first, OS-enforced provider with an explicit threat model and fail-closed setup. | Implemented; conditional bounded profile | Linux credential, resource/output and termination vectors pass. `network:none` fails closed without namespace permission; filesystem remains cwd-only. No successful network confinement, general hostile-code, tenant or filesystem escape claim is made. |
| ADR-V12-11 | No evidence, approval, persisted job, transport or planner output grants execution authority. | Prepared invariant | Preserves the trust boundary and blocks replay/forged-authority shortcuts. Verify forged-record, replay, stale-policy, alternate-entry and direct-provider negative tests. |
| ADR-V12-12 | No delivery estimate may reduce security, acceptance, governance or independent qualification gates. | Prepared invariant | WP-05 and WP-08 remain in scope until independently accepted or explicitly rejected by maintainer decision. A conditional release disposition is not premature deferral. |
| ADR-V12-13 | The existing ecosystem adoption gate is a prerequisite, not a dependency to be bypassed. | Completed prerequisite | Trusted ecosystem transition `ca254bd` is adopted for ECO-1 through ECO-4. The v1.2 planning baseline is established separately and implementation is authorized against it. |

## Remaining qualification and release limitations

1. C# interoperability remains deferred because the required runtime is unavailable.
2. Managed-provider compatibility, production TLS and least-privilege database profiles remain unclaimed.
3. HSM/certified signing custody, successful network confinement and general hostile-code isolation remain unclaimed.
4. External security review/certification was unavailable; local evidence is not external certification.
5. The bounded PostgreSQL, signing and process-isolation inclusion decisions remain subject to their recorded profile limitations and separate release authorization.

None of these entries changes a locked contract. If implementation requires changing `ExecutionPlan`, `OperatorRuntime`, `Capability`, public job/result/event contracts or package-root exports beyond existing additive authority, stop and request a new maintainer architecture decision.
