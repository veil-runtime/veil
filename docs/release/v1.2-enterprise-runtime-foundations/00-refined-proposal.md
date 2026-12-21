# Enterprise Runtime Foundations — v1.2 refined proposal

Status: **implementation authorized; release qualification in progress**. The initiative is approved as a separate v1.2 workstream, including all eleven work packages below. The maintainer authorized implementation against the exact planning baseline recorded below. This does not authorize locked-contract changes, governance-control changes, package publication, version changes, merge or release.

## Boundary and prerequisites

The existing ecosystem initiative remains separate. Its engineering checkpoint is `4618b3a`; the governance proposal is `25ed412`; the trusted ecosystem transition is `ca254bd`; and the fixed comparison base is `0546abf8e5d6e54154dfc9dec796032f52e5ca1c`. ECO-1 through ECO-4 are approved for their exact reviewed hashes and memberships, with ECO-3 remaining test-only and subject to host disposability responsibilities. The v1.2 planning package is now reconciled and committed; implementation authorization remains separate. Candidate records cannot self-authorize sites.

The exact v1.2 implementation baseline is reconciled planning-package commit `c7eb1f36710e9fa9148c3824a706968a7e0ae855`, based on trusted ecosystem transition `ca254bd`, the `v0.1.0-arch-lock` architecture and the fixed comparison base above. Follow-up ledger commit `32a38179abe3b69cc639f1daf273213949fa87b8` records the baseline relationship without changing implementation scope. The maintainer authorized the exact work-package sequence; the fixed base remains preserved historical evidence and must not be changed to make a later quality result pass.

## Objective

Deliver a cohesive, extensible, language-independent governed execution infrastructure foundation for Veil v1.2. The foundation should make service-hosted execution, composed policy, durable instance-owned state, evidence, optional cryptographic verification, approval workflows and isolation independently consumable while preserving Core as the authoritative governed runtime. Initial deployments are single-tenant with authenticated caller identity, job ownership and explicit authorization; independent hosts establish organisational boundaries through their own configuration, credentials, persistence and infrastructure. Future multi-tenant hosting remains an extension point, not a v1.2 feature.

## Architectural laws and invariants

1. Planners reason; strategies orchestrate; `PlannerRouter` selects strategies; `ExecutionPlan` is the reasoning/execution boundary; `OperatorRuntime` governs execution; capabilities define work; providers interact with external systems.
2. Every capability invocation, including service-originated work, enters the existing Core admission and authorization path. A service endpoint, policy package, approval, evidence record or provider cannot dispatch a capability directly.
3. Approval can satisfy an approval requirement only. It never grants authority beyond the applicable runtime policy, authenticated caller identity, instance-owned job ownership, capability risk, budgets, cancellation rules or provider restrictions. Shared multi-tenant runtime support and mandatory tenant infrastructure are outside v1.2.
4. Persistence, evidence and signatures describe state and provenance; none is an execution grant. Recovery must not replay an invocation whose external effect is uncertain.
5. Isolation is a separately qualified boundary. A process boundary is not presumed to provide tenant isolation, credential isolation, network confinement or rollback without evidence for each claim.
6. Public Core contracts and package-root boundaries remain locked. Internal registries, stores, providers and validators are not exposed. Any locked-contract change requires an explicit maintainer architecture decision before implementation.
7. All security, acceptance, governance and independent-qualification requirements remain release gates. A delivery estimate cannot relax a gate.

## Eleven work packages

| WP | Work package and intended boundary | Required outcome | Release disposition |
| --- | --- | --- | --- |
| WP-01 | Core integration boundary | Define the narrow adapter seams that let external packages submit work to `OperatorRuntime` without changing locked contracts or duplicating admission. | Implemented in `21e911f`; no contract/root export change. |
| WP-02 | Runtime service hosting | An independently consumable, language-independent service host and protocol adapter for submission, status, cancellation, approval references and evidence retrieval. Service code calls Core; it never calls a capability or provider directly. | Required; host compatibility is independently qualified. |
| WP-03 | Policy composition package | Compose runtime, caller, optional host-defined organisational-boundary metadata, capability, resource, rate, cancellation and approval policies with deterministic precedence and fail-closed behavior. Policy metadata is not authority until evaluated by the runtime. Shared multi-tenant policy infrastructure is outside v1.2. | Required; policy semantics and conflict tests are independently qualified. |
| WP-04 | Identity, ownership and authorization | Bind caller, job, submission, approval actor and evidence reader identities; enforce instance ownership and cross-caller access checks. Optional host-defined organisational boundaries are deployment metadata, not mandatory tenant identifiers. | Required; service-security gate. |
| WP-05 | PostgreSQL persistence provider | Provide an optional independently consumable persistence provider for jobs, transitions, receipts, approvals, revocations and evidence indexes with transactions, migrations, bounded queries and recovery semantics. | Retained in scope; final release inclusion is conditional on independent qualification. |
| WP-06 | Canonical evidence and hash-linked ledger | Define complete, canonical, versioned evidence records and a hash-linked sequence with explicit sequence, predecessor, terminal and truncation semantics. | Required; verification is independent of the writer. |
| WP-07 | Optional evidence signing and verification | Add qualified optional signing, trust-anchor configuration, key lifecycle metadata and an independently consumable verifier. Unsigned operation remains explicit; signatures do not prove execution truth. | Required design; release inclusion requires independent qualification of the selected algorithm/profile and key operations. |
| WP-08 | Process isolation | Define and implement a separately consumable isolation provider for selected execution profiles, with explicit IPC, resource, credential, filesystem, network and termination boundaries. | Retained in scope; final release inclusion is conditional on independent qualification. |
| WP-09 | Human approval lifecycle | Add durable operation-bound approvals, expiry/revocation, replay prevention, policy-version checks and reauthorization rules. Approval is an input to policy, never a policy override. | Required; explicit architecture decision in the register is a release gate. |
| WP-10 | Runtime service security and operations | Qualify authentication failures, credential handling, rate/resource limits, cancellation and approval authority, evidence access, optional host-defined organisational boundaries and direct-execution prevention. Shared multi-tenant isolation is outside v1.2. | Required; cross-cutting security gate. |
| WP-11 | Integration, independent qualification and release evidence | Verify package boundaries, language-independent interoperability, failure/recovery behavior, governance inventory, artifacts, dependencies, performance/resource limits and release provenance. | Required; no v1.2 release claim until all applicable gates pass. |

## Cryptographic evidence requirements

The evidence model has four separable layers: canonical serialization, hash-linked evidence, independent verification, and optional qualified signing. A verifier must be able to validate an unsigned chain; a signature is an additional authenticity and key-authorization check, not a replacement for completeness or semantic review.

Each evidence record must identify the schema/profile version, job and submission identifiers, sequence number, event kind, event time, producer identity, operation binding, policy decision reference, predecessor hash, canonical payload digest and terminal/completeness state. The canonical byte representation must be specified before implementation and must reject ambiguous numbers, strings, map ordering, omitted-vs-null fields and unsupported values.

Key ownership must name the organizational owner, operational custodian, permitted signing purpose, environment and algorithm profile. Rotation must produce a new key identifier and preserve verification of historical records through retained public material or an approved archival trust service. Revocation must record effective time, reason and scope; verification must distinguish a signature that was valid when issued from one that is currently trusted. Trust anchors are configured outside evidence payloads and are not accepted merely because a record names them.

Evidence is complete only when the verifier observes the declared start, every contiguous sequence number, matching predecessor hashes, a declared terminal record and a matching job outcome/settlement state. Missing records, sequence gaps, duplicate sequence numbers, predecessor mismatch, an open stream or an unexpected terminal state are failures. A truncation indicator must be explicit and must never be treated as complete evidence. A valid signature on the last available record does not hide a missing suffix.

Cryptographic verification can establish that bytes were signed by a key accepted under the configured trust and that the chain was not altered after signing. It cannot establish that the signer was honest, that the provider performed the requested external effect, that a capability was safe, that policy was correct, that a caller was entitled to act, that logs were never omitted before signing, or that a remote effect was rolled back. Those claims require runtime, provider and independent operational evidence.

## Human approval lifecycle decision to prepare

An approval is a durable, single-purpose authorization assertion evaluated by the runtime. It binds the approving principal, authentication context, operation/job/step identity, canonical operation digest, capability and risk, caller and optional host-defined organisational-boundary metadata, policy version or policy digest, permitted expiry, use state and revocation state. It cannot bind only to a human-readable description or create shared tenant authority.

At execution, the runtime verifies: the approval exists; its identity is authenticated and authorized to approve that risk; its operation digest, caller/job, optional host-defined boundary metadata and policy reference match; it is not expired, revoked, consumed or superseded; and the current policy still permits the action. A policy change between approval and execution invalidates the approval when the relevant policy digest/version differs. The runtime must require reauthorization, and where policy demands it a new human approval, rather than silently carrying the old decision forward.

Single-use or nonce-bound consumption must prevent replay across retries, duplicate submissions, recovery, concurrent workers and service instances. Cancellation, expiry, revocation and policy withdrawal must stop future admission where possible, but cannot claim rollback of an already dispatched provider effect. An approval record never bypasses authentication, caller ownership, optional host-defined deployment boundaries, budgets, capability risk, provider restrictions or the Core authorization decision. It does not claim shared multi-tenant isolation.

## Runtime service security qualification

The service must explicitly qualify caller identity and job ownership, cross-caller read/write prevention, optional host-defined boundary enforcement, cancellation authority, approval authority, evidence retrieval authorization, authentication failure handling, credential storage/redaction/rotation, rate limits, request/body/result bounds, concurrent-job/resource exhaustion, and rejection of direct capability/provider execution. Service and transport identity must not be inferred from a caller-supplied field, an evidence record, a plan, an approval token or an MCP/tool transport. Shared multi-tenant isolation is not v1.2 evidence.

Denial must fail closed before provider entry and must avoid secret-bearing error projection. Limits must be enforced before allocation where possible and measured through overload, cancellation and cleanup tests. The service host must expose only approved runtime operations; imports, callbacks, reflection and configuration must not create an alternate capability/provider entrance. Any future multi-tenant feature not independently qualified is absent, not “best effort,” and is outside this v1.2 baseline.

## Modularity and dependency policy

Core is authoritative and should have no dependency on service hosting, PostgreSQL, a signing library, a policy DSL, or a process supervisor solely to support v1.2. Preferred packages are independently consumable runtime hosting, policy composition, evidence verification, persistence providers and execution isolation. Shared wire/schema packages must be passive and dependency-light. Optional integrations depend on stable public Core seams; Core does not depend back on optional packages. Package versions and exact dependency choices remain unapproved until the adoption gate and implementation authorization.

## Authorization boundary and next decision

This decision approves the scope and further architectural refinement only. It does not approve a locked-contract change, implementation, merge, publication, package version or release. The exact planning baseline, authorized work-package sequence, contract boundaries, WP-05/WP-08 qualification plan and immutable comparison base must be named in the separate implementation authorization request. Until that request is approved, only the design and test specifications in this directory may advance.
