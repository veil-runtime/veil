import {
  RuntimeEvent,
  RuntimeEventType,
} from './runtime-event.js';

import {
  EventSubscriber,
} from './event-subscriber.js';

import {
  EventBus,
} from './event-bus.js';
import type { LifecycleEvent, LifecycleEventType, LifecycleSubscriber } from './lifecycle-event.js';

export class MemoryEventBus
  implements EventBus
{
  private readonly subscribers =
    new Map<
      RuntimeEventType | '*',
      Set<EventSubscriber>
    >();
  private readonly lifecycleSubscribers = new Map<LifecycleEventType | '*', Set<LifecycleSubscriber>>();

  subscribeLifecycle(type: LifecycleEventType | '*', handler: LifecycleSubscriber): () => void {
    const handlers = this.lifecycleSubscribers.get(type) ?? new Set<LifecycleSubscriber>();
    handlers.add(handler);
    this.lifecycleSubscribers.set(type, handlers);
    return () => {
      handlers.delete(handler);
      if (handlers.size === 0) this.lifecycleSubscribers.delete(type);
    };
  }

  async publishLifecycle(event: LifecycleEvent): Promise<void> {
    const handlers = [
      ...(this.lifecycleSubscribers.get(event.type) ?? []),
      ...(this.lifecycleSubscribers.get('*') ?? []),
    ];
    await Promise.all(handlers.map(async handler => {
      try { await handler(event); } catch { /* Observer failures never govern execution. */ }
    }));
  }

  subscribe(
    type: RuntimeEventType | '*',
    handler: EventSubscriber
  ): () => void {
    const handlers =
      this.subscribers.get(type) ??
      new Set<EventSubscriber>();

    handlers.add(handler);

    this.subscribers.set(
      type,
      handlers
    );

    return () => {
      handlers.delete(handler);

      if (handlers.size === 0) {
        this.subscribers.delete(type);
      }
    };
  }

  async publish(
    event: RuntimeEvent
  ): Promise<void> {
    const specific =
      this.subscribers.get(event.type) ??
      new Set<EventSubscriber>();

    const wildcard =
      this.subscribers.get('*') ??
      new Set<EventSubscriber>();

    const handlers = [
      ...specific,
      ...wildcard,
    ];

    await Promise.all(
      handlers.map(
        async (handler) => {
          try {
            await handler(event);
          } catch {
            // Subscriber failures are contained observer failures.
          }
        }
      )
    );
  }

  clear(): void {
    this.subscribers.clear();
    this.lifecycleSubscribers.clear();
  }
}

export const runtimeEventBus =
  new MemoryEventBus();
