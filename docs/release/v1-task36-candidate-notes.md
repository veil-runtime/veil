---
title: Veil Core v1.0.0 release candidate
description: Unpublished Core v1 candidate contracts, hardening, compatibility changes, migration guidance and qualification limits.
---
# Veil Core v1.0.0 release candidate

Status: **merged, unpublished v1.0.0 candidate; publication on hold**. Renewed
Core governance approval is recorded and adopted in main at
`5d14cd5b2d2168454d56d27a98c95d66695bd608`. Final release authorization
remains outstanding. The npm `latest` dist-tag is v0.6.0; no v1 tag, npm
publication or GitHub Release is implied.

Veil Core v1 freezes the reviewed public runtime boundary. The only supported
package entry remains `@veil-runtime/core`; its seven runtime exports and public
declarations are unchanged. Package version `1.0.0` is independent of capability
versions such as `1.0.0` and ExecutionPlan formats `1.0` and `2.0`. V1 remains
the default. V2 requires explicit trusted-host opt-in.

## Stable contracts and governance

Planning produces an `ExecutionPlan`; it cannot invoke capabilities. The
`OperatorRuntime` admits the plan, resolves inputs, validates each receiving
capability input and asks the runtime-scoped authorizer. Only an explicit,
well-formed allow reaches capability execution. Denial, malformed policy output
and policy failure fail closed. Registration, plan metadata, risk labels and
caller fields do not independently grant authority.

The package retains the public runtime, capability, plan, Job, result, event,
middleware, authorization and inbound MCP adapter contracts documented in the
[Core v1 contract](../reference/core-v1-contract.html). Registries, stores,
providers, validators, strategies and admission issuers remain private. Deep
imports remain unsupported.

## Reliability and security improvements since v0.6.0

- Structural admission rejects sparse or malformed step arrays and invalid
  required identifiers before Job creation, authorization or capability entry.
- Capability-module registration validates the complete batch and global
  collisions before committing, preventing partial registration.
- Governed-value capture enforces exact string and aggregate-edge budgets with
  bounded array validation while retaining V1 compatibility and V2 isolation.
- Cancellation, deadlines and per-runtime active-execution capacity track
  unsettled authorization and capability work. Late settlement cannot revive a
  failed Job or release capacity early.
- A selected terminal outcome is persisted once before publication. A rejected
  terminal write propagates without retrying capability effects, fabricating a
  replacement outcome or publishing contradictory terminal state.
- SQLite initialization and failure containment, package consumer coverage,
  ESM/CommonJS declarations, repeatable packing and actual MCP stdio protocol
  integrity receive focused regression coverage.

These changes preserve the execution-authority boundary. They tighten admission,
resource accounting and observation of already governed work.

## Observable compatibility changes

Hosts that relied on malformed structural plans reaching Job creation must fix
those plans. A failed multi-capability registration now leaves none of that batch
registered. Stricter structural admission and validation can reject previously
accepted inputs, including malformed step arrays and invalid required identifiers.
Corrected governed-value accounting charges nested string leaves once instead of
twice, so some previously rejected nested-string inputs now fit the same budget.
After an external effect, a terminal storage rejection now rejects the call;
hosts must investigate storage state and must not blindly resubmit.

Cancellation remains cooperative and is represented as a failed Job for direct
plan execution. Completed effects are not rolled back. Capacity can remain held
while noncooperative work is unsettled. These behaviors are documented contracts,
not recovery guarantees.

## Migration from v0.6.0

1. Keep imports at `@veil-runtime/core`; no new import path is required.
2. Run existing plans against strict structural admission. Supply dense,
   nonempty step arrays with exact nonempty string IDs and capability names.
3. Treat module registration as all-or-none and keep capability names stable.
4. Review configured value and plan limits, especially large UTF-16 strings,
   arrays and shared graphs.
5. Handle execution rejection after terminal persistence failure as an ambiguous
   external-effect state. Reconcile provider and storage records before retrying.
6. Continue to opt into ExecutionPlan V2 explicitly if its detached value
   semantics are required. Do not infer plan format from package semver.
7. Rebuild and audit the consumer lockfile. Native `better-sqlite3` must install
   and load even when memory Job storage is selected.

## Limits and qualification scope

Core does not authenticate caller assertions, isolate tenants or hostile
same-process plugins, sandbox provider code, force noncooperative work to stop,
roll back external effects, enforce idempotency, retry work, recover or resume
Jobs, provide a durable event outbox, or guarantee exactly-once execution.
Memory storage is process-local and aliases live Job objects. SQLite stores JSON
snapshots and cannot preserve every V2 value or object identity. A storage error
can occur after an external effect or after a database implementation committed.

The candidate is qualified on Linux x64 with Node 24.18.1. The manifest permits
Node >=24, but other Node releases are not fully qualified. Windows and macOS
filesystem-security CI is narrower evidence; other architectures and operating
systems are not fully qualified. The npm artifact contains the
inbound MCP adapter, not the source-tree stdio server, HTTP host, built-in
capabilities, UI or experimental planners.

Use the published v0.6.0 package until v1.0.0 publication is verified. Candidate
builders should follow [release preparation](../contributing/releases.html) and
retain the exact governance and artifact evidence before seeking authorization.
