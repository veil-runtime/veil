---
title: Jobs and outcomes
---
# Jobs and outcomes

## What it is

A Job is the recorded unit of plan execution. It has ID, goal, optional planner/idempotency key, status, timestamps, steps, events, optional result/error, and optional outcome. Direct execution normally uses created, executing, completed and failed. The public JobStatus union also retains planning, awaiting_approval and cancelled literals; these do not imply an approval workflow or a separate cancellation terminal path. JobOutcome is success, inconclusive, or failed.

## Lifecycle

executePlan creates the job and job.created event, then moves it to executing and records execution.started. Steps begin pending, then become running, completed, or failed. For sequential plans, the first step failure stops later entry. Graph execution stops new dispatch on failure and can mark unentered steps skipped; already-started work may remain unsettled. On success the job outcome is success and result is a scalar for one step or ordered step-result array for many steps.

## Events and persistence

Job events include creation, execution start, capability start/completion/failure/denial, job completion/failure, and internal review. The job manager publishes corresponding runtime events and persists through its internal job store. Terminal job.completed/job.failed events publish only after the selected terminal snapshot is successfully updated. A rejected terminal write rejects submission, publishes no terminal event and triggers no second write or capability retry; completed effects are retained in the attempted snapshot. Memory storage is not durable, and a storage rejection can represent an ambiguous commit. Subscribers have no durable delivery guarantee. OperatorRuntime publicly exposes getJob and listJobs; optional isolated SQLite persistence is configured through runtime construction, and reconcileInterrupted reports recovery state. Custom store injection and review mutation APIs remain internal.

## Planner context

The internal job memory obtains planner context from historical jobs. PlannerContext currently offers previousJobs entries containing goal, status, and capability names. This is planning support, not a promise that every result or event is supplied to a planner.

## Limitations

A plan's idempotency key is stored but does not prevent repeated execution. With
optional durable persistence, a trusted host can provide an `idempotencyKey` in
runtime execution options to reserve a key and reject duplicate execution. This
does not guarantee exactly-once external effects. Core supports cooperative
cancellation and optional deadlines; neither guarantees external work has stopped
or rolled back. Retries and a durable event stream are not provided. See
[events](events-and-observability.html) and [OperatorRuntime](../reference/operator-runtime.html).
