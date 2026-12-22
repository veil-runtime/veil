# Enterprise Runtime Foundations v1.2 — dependency graph

This graph is a design constraint, not an implementation dependency lockfile. Exact package names, versions and protocol encodings remain unapproved.

```text
                         ┌─────────────────────────────┐
                         │ Core governed runtime        │
                         │ ExecutionPlan / OperatorRun │
                         └──────────────┬──────────────┘
                                        │ narrow public/approved seam
          ┌─────────────────────────────┼─────────────────────────────┐
          │                             │                             │
┌─────────▼─────────┐          ┌────────▼────────┐          ┌─────────▼─────────┐
│ Service host       │          │ Policy compose   │          │ Isolation provider │
│ transport/auth     │          │ policy inputs    │          │ IPC/supervision    │
└─────────┬─────────┘          └────────┬────────┘          └─────────┬─────────┘
          │                             │                             │
          └──────────────┬──────────────┴──────────────┬──────────────┘
                         │                             │
                ┌────────▼────────┐           ┌────────▼────────┐
                │ Identity/approval│           │ Persistence      │
                │ lifecycle        │           │ provider SPI     │
                └────────┬────────┘           └────────┬────────┘
                         │                             │
                         └──────────────┬──────────────┘
                                        │ records/evidence references
                         ┌──────────────▼──────────────┐
                         │ Evidence model               │
                         │ canonical + hash-linked      │
                         └──────────────┬──────────────┘
                                        │ bytes only
                         ┌──────────────▼──────────────┐
                         │ Independent verifier         │
                         │ optional signer/trust config │
                         └──────────────────────────────┘
```

## Allowed dependency directions

| Component | May depend on | Must not depend on |
| --- | --- | --- |
| Core | Existing internal implementation and locked public contracts | Service host, policy DSL, PostgreSQL driver, signer, process supervisor, tenant database or external transport |
| Shared protocol/schema | Passive language-independent schema and canonicalization rules | Core internals, providers, credentials, service framework or policy execution |
| Service host | Shared protocol, approved Core seam, policy package, identity/auth adapter | Capability/provider imports, internal registries/stores/validators, direct provider execution |
| Policy composition | Passive policy model and runtime decision interface, including optional host-defined deployment-boundary metadata | Transport claims, persistence implementation, signer, provider implementation, shared multi-tenant infrastructure or direct capability entry |
| PostgreSQL provider | Persistence SPI, PostgreSQL driver, evidence/approval record schemas | Core internals, service transport, capability/provider execution |
| Evidence verifier | Canonical evidence schema, hash/signature libraries and trust configuration | Runtime mutation, capability/provider execution, approval issuance |
| Signer/key adapter | Evidence bytes, key-management boundary and trust configuration | Caller-supplied authority, evidence completeness decisions, direct runtime execution |
| Isolation provider | Approved execution adapter, IPC/supervision primitives and resource policy | Unreviewed shell/provider paths, unbounded host access, alternate authorization |

## Data and authority flow

The permitted flow is:

```text
authenticated caller
  → service request normalization
  → ownership/optional host-defined boundary lookup
  → policy composition
  → optional approval validation
  → Core plan admission and authorization
  → selected execution profile (in-process or isolated)
  → persistence/evidence transition recording
  → independent evidence verification/retrieval authorization
```

The following flows are prohibited and must have negative tests:

```text
service → capability/provider
approval → capability/provider
evidence record → capability/provider
planner/model/MCP transport → capability/provider
persistence recovery → automatic replay of uncertain effects
```

PostgreSQL and process isolation are optional leaves. Their absence must not force Core to import or instantiate their implementations. The verifier must be usable against exported evidence bytes without starting a runtime or connecting to a provider.
