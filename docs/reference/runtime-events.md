---
title: Runtime events
---
# Runtime events

`OperatorRuntime.subscribe(type, handler)` observes the runtime's selected event
bus. `RuntimeEvent`, `RuntimeEventType`, `EventSubscriber`, `JobEvent` and
`JobEventType` are package-root types. The returned function unsubscribes; the
runtime also removes subscriptions it owns on `dispose()`. Isolated runtimes have
separate subscribers and events. Shared runtimes use the process-global bus.

## Opt-in lifecycle observations

`subscribeLifecycle(type, handler)` adds a versioned observation channel on the
same runtime-owned bus. It leaves legacy `subscribe('*')` delivery and the closed
`JobEventType`/`RuntimeEventType` unions unchanged for exhaustive consumers.
`LifecycleEvent.version` is `1.0`; each event has a fixed `type`, `scope`, event
ID and timestamp. `submissionId` correlates one `run` or `executePlan` call,
including phases before a Job exists. `jobId` appears only after admission or
for a recovered Job; `stepId` appears for step observations. Optional `code`
and `count` contain fixed machine labels or bounded counts, not submitted
values. The event contains no input, output, caller, authorization decision,
provider exception or internal path.

Run-level routing and planning emit started/completed/failed phases. Submission
admission emits started and then accepted or rejected; a rejected admission has
no Job ID. Accepted Jobs report scheduled, started, settled and skipped steps,
plus cancellation or deadline, unsettled work and terminal selection. A
`work.settled` event observes the capability promise itself and can arrive after
`execution.terminal` when the Job ended while work remained unsettled. It does
not assert that an external system committed or rolled back an effect. Durable
reconciliation emits a recovery start and one completed or uncertain observation
per returned record. Recovery events have no submission ID and never replay a
capability. These observations do not replace persisted Jobs or receipts.

```ts
const unsubscribe = runtime.subscribeLifecycle('*', event => {
  console.log(event.type, event.submissionId, event.jobId, event.stepId);
});
try { await runtime.executePlan(plan); } finally { unsubscribe(); }
```

An admitted Job has one `id`. Its retained `JobEvent.jobId`, live
`RuntimeEvent.jobId` and durable recovery `RecoveryRecord.jobId` refer to that
ID. Step events carry `data.stepId`; live events also expose `stepId`. A Job's
`steps[].id` and recovery `observedEffects[].stepId` identify the same declared
step. Durable invocation and settlement entries are step receipts, not event
deliveries. Event IDs identify individual Job events; they are not receipt IDs.
Hosts can correlate by Job and step IDs, then inspect persisted Job state or
recovery outcomes for stronger evidence than a notification.

Direct `executePlan` validates before Job creation. Rejected admission therefore
has no Job ID or legacy Job event; the opt-in channel reports rejection with a
submission ID. `run` can fail during routing or planning before it creates a Job.
The legacy event type includes planning, approval and cancelled literals for
compatibility, but the direct execution path currently emits
`job.created`, `execution.started`, capability events and one terminal
`job.completed` or `job.failed`; that channel does not emit separate scheduling, recovery
or unsettled-work events. In a graph, capability start/completion events show
actual step entry and settlement, not the full ready queue or dispatch order.
`Job.outcome === 'inconclusive'` can mark unsettled capability work or an
invocation without a durable settlement receipt. Recovery records distinguish
completed, failed, interrupted and uncertain persisted work.

Delivery on both channels is best effort. Each subscriber receives a delivery attempt even if
another throws or rejects; observer failures do not change a Job. Specific and
wildcard subscribers are called in that order, but asynchronous completion order
is unconstrained. The in-memory bus has no retry, timeout, durable outbox or
subscriber failure reporting. Event publication can outlive the call that
triggered it. A missing notification is not evidence that execution did not
occur. Use `getJob`, `listJobs` and, for exclusive durable owners,
`reconcileInterrupted()` to inspect recorded state.

Treat event data and Job error/result fields as host-controlled information.
Provider errors and authorizer denial reasons can contain sensitive text; keep
subscriptions inside a trusted boundary and redact before forwarding to users
or telemetry. Do not include credentials or authorization values in capability
names, goals, step IDs or observer payloads.
