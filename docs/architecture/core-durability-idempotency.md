# Coordinated WP-06/WP-07 durability and idempotency boundary

Status: implementation checkpoint, pending combined governance review.
Base: adopted `develop` at `dac4e0e72054722d72e91f35627ebcad02e25105`.

## Decision

Durability is an opt-in, instance-owned SQLite implementation selected only
with `state: 'isolated'`. The legacy shared singleton and isolated in-memory
path retain their existing behavior. `ExecutionPlan`, `Capability`, Job,
result and event contracts are unchanged. The runtime remains the only public
execution entrance; the durable store is internal provider machinery.

A trusted option key, distinct from plan and step metadata keys, reserves one
Job atomically with its initial durable record. Repeated keys reject with the
existing Job ID, including after reopen. Keys are scoped to a database path;
they are not released on failure or reconciliation. The trusted host owns the
path lifecycle and must exclude other processes during recovery. The runtime
prevents a second same-path owner in its process and closes the database only
after all submissions and tracked work settle. SQLite's unique constraint and
transaction provide atomic reservation within the database; they do not make
the external capability effect atomic with a database write.

The store persists an executing snapshot before step entry, an invoking receipt
before capability dispatch and a settled receipt after successful output
validation. A crash between receipt and dispatch can therefore be conservatively
classified uncertain. A crash after the external effect but before settlement
is also uncertain. A completed terminal Job is completed; a failed terminal Job
without an unsettled invocation is failed; a nonterminal Job without such a
receipt is interrupted. Every report lists earlier recorded step effects;
interrupted does not mean effect free. Reconciliation marks interrupted/uncertain Jobs
failed/inconclusive and records a separate structured recovery report. It never
replays capability work. Existing Job/event shapes remain unchanged.

Trusted per-capability declarations state `sideEffects: none | possible` and
`replaySafety: safe | unsafe`. Unknown declarations default to
`possible`/`unsafe`. Even a `safe` declaration cannot turn an unsettled
invocation into a completed effect, and no automatic retry is permitted. A
declaration neither downgrades static capability risk nor affects authorization.
The report supports host investigation and deliberate domain reconciliation;
it does not prove whether an external system applied the operation.

## Limits

- The current Job record lacks a durable replay plan version, authorization
  context and exact provider operation. Stored Jobs are therefore not resume
  instructions.
- SQLite JSON snapshots cannot round-trip arbitrary V1 values. A serialization
  failure after effects can leave an earlier invoking receipt and must be
  handled as uncertainty. The live admitted Job, rather than a JSON reload,
  supplies authorization and capability input within an uninterrupted run.
- Event publication is best effort after persistence; there is no durable
  outbox or exactly-once delivery.
- Same-process path exclusivity is enforced. Cross-process exclusivity is a
  trusted host responsibility before recovery; this checkpoint does not claim
  a distributed lock or multi-host orchestration.
- No automatic retries, graph execution or exactly-once external execution
  guarantee is added.
