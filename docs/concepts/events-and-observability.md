---
title: Events and observability
---
# Events and observability

Jobs retain events including `job.created`, `execution.started`, `capability.started`, `capability.completed`, `capability.failed`, `capability.denied`, `job.completed`, `job.failed`, and `job.reviewed` (for internal review flow).

The runtime also publishes corresponding runtime events through its internal event bus. Use the public runtime subscribe method for legacy events and subscribeLifecycle for opt-in lifecycle observations. The internal event bus and log sinks are not root public APIs. Capabilities receive an execution logger; `createCapability` adds lifecycle logging by default and can apply a timeout middleware.

## Subscriber failures

The internal event bus contains synchronous subscriber throws and asynchronous
rejections, continues delivery to other subscribers, and preserves execution
outcomes. It still awaits subscribers: this does not add timeouts or isolate
mutations to shared values. The underlying event bus remains internal. Lifecycle observations cover routing, planning, admission, scheduling, execution, settlement and recovery. Delivery is best effort, not a durable outbox; use persisted Jobs and recovery records for stronger evidence. See the [runtime event reference](../reference/runtime-events.html).
