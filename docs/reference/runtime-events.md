---
title: Runtime events
---
# Runtime events

`OperatorRuntime.subscribe(type, handler)` observes the runtime's selected event
bus. `RuntimeEvent`, `RuntimeEventType`, `EventSubscriber`, `JobEvent` and
`JobEventType` are package-root types. The returned function unsubscribes; the
runtime also removes subscriptions it owns on `dispose()`. Isolated runtimes have
separate subscribers and events. Shared runtimes use the process-global bus.

An admitted Job has one `id`. Its retained `JobEvent.jobId`, live
`RuntimeEvent.jobId` and durable recovery `RecoveryRecord.jobId` refer to that
ID. Step events carry `data.stepId`; live events also expose `stepId`. A Job's
`steps[].id` and recovery `observedEffects[].stepId` identify the same declared
step. Durable invocation and settlement entries are step receipts, not event
deliveries. Event IDs identify individual Job events; they are not receipt IDs.
Hosts can correlate by Job and step IDs, then inspect persisted Job state or
recovery outcomes for stronger evidence than a notification.

Direct `executePlan` validates before Job creation. Rejected admission therefore
has no Job ID or lifecycle event. `run` can fail during routing or planning before
it creates a Job. The public event type includes planning, approval and cancelled
literals for compatibility, but the direct execution path currently emits
`job.created`, `execution.started`, capability events and one terminal
`job.completed` or `job.failed`; it does not emit separate scheduling, recovery
or unsettled-work events. In a graph, capability start/completion events show
actual step entry and settlement, not the full ready queue or dispatch order.
`Job.outcome === 'inconclusive'` can mark unsettled capability work or an
invocation without a durable settlement receipt. Recovery records distinguish
completed, failed, interrupted and uncertain persisted work.

Delivery is best effort. Each subscriber receives a delivery attempt even if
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
