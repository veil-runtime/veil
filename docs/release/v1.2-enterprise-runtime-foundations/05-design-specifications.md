# Enterprise Runtime Foundations v1.2 — non-invasive design specifications

These specifications are planning artifacts only. They intentionally avoid choosing package names, versions, wire encodings or locked Core contract changes.

## Service request and execution envelope

A service request should normalize into an immutable envelope containing authenticated caller identity, request ID, requested operation/plan, idempotency/replay metadata, cancellation authority, approval reference, evidence visibility request and resource limits. A host may attach an organisational boundary as deployment metadata, but v1.2 does not require a tenant identifier or implement shared multi-tenant infrastructure. The service must not accept caller-supplied authorization decisions, job ownership, trust anchors or provider handles as authority.

The envelope is passed to the existing Core submission boundary. Core creates or owns the job identity and remains responsible for plan validation, authorization, capability entry, lifecycle and result semantics. The service maps only safe, stable outcomes and never returns raw provider, authorizer or internal error text.

## Policy composition

Policy inputs should be explicit and versioned: caller, job, capability, risk, resource, time, approval state and deployment profile. A host-defined organisational boundary may be an optional deployment input; it is not a mandatory tenant model. Composition must define a deterministic order, conflict behavior, unavailable-policy behavior and a policy digest/version. Any ambiguity or missing mandatory policy denies or requires explicit reauthorization. Policy output is a proposed decision input to Core, not an alternate execution mechanism.

## Approval state machine

```text
requested → issued → usable → consumed
                    ├→ expired
                    ├→ revoked
                    ├→ superseded
                    └→ invalidated-by-policy
```

`issued` is not `usable` until identity, operation digest, scope, expiry and current policy checks pass. Consumption is atomic with admission authorization where the supported persistence profile can provide that guarantee. If atomic consumption is unavailable, the profile must use a nonce/reservation protocol and document the residual race; it may not claim replay prevention by convention.

## Evidence record model

The candidate record shape should include:

```text
schema/profile version
job, submission and step identifiers
sequence number and event kind
producer identity and creation time
canonical operation/policy references
payload digest and predecessor hash
signature envelope (optional)
completeness/terminal state
```

Canonicalization must define field presence, ordering, encoding, Unicode, numbers, timestamps, binary values and rejection behavior. A chain verifier checks sequence continuity, predecessor hashes, digest consistency, terminal declaration and completeness before considering signatures. Truncation is an explicit incomplete state and cannot be converted into complete evidence by signing the visible prefix.

## Key and trust lifecycle

The selected profile must document key owner, custodian, algorithm, purpose, environment, activation/deactivation, rotation overlap, revocation source, effective time, trust-anchor distribution and archival retention. A verifier must report at least: valid under current trust, valid under historical trust, revoked-at-issue, revoked-after-issue, unknown key, malformed signature and incomplete chain. Evidence payloads cannot install or expand trust anchors.

## Persistence provider boundary

The persistence SPI should expose bounded operations for job transitions, approval state, revocation, evidence append/read and recovery inspection. It must not expose a generic SQL escape hatch or a capability/provider executor. PostgreSQL is one provider implementation and must retain transaction ownership, migration identity, connection limits, timeout behavior and failure semantics outside Core. Recovery reports uncertainty and never silently retries a provider effect.

## Process isolation boundary

The isolation provider must declare a profile before execution: executable/runtime identity, IPC schema, environment and credential projection, filesystem roots, network policy, CPU/memory/process/time limits, cancellation/termination behavior and retained evidence. A failed isolation setup must deny execution; it must not transparently fall back to in-process execution. The profile must state whether it protects against accidental faults, malicious capability code, optional host-defined organisational-boundary escape or only operational crashes; it must not claim shared multi-tenant isolation for v1.2.

## Evidence retrieval and service security

Evidence retrieval is an authorized read operation bound to authenticated caller and instance-owned job identity. A host-defined organisational boundary may further restrict the read, but shared tenant isolation is outside v1.2. It must support bounded pagination, explicit incomplete/truncated responses, rate limits and safe redaction. Cancellation authority is separate from read authority; approval authority is separate from both. Authentication failures are indistinguishable from other unauthorized access where disclosure would reveal job existence, and credentials never appear in evidence, logs or errors.
