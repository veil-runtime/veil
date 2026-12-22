import type { CapabilityModule } from '@veil-runtime/core';
export interface QueueProvider {
  send(queue: string, body: string, options: { signal?: AbortSignal }): Promise<{ messageId: string }>;
  receive(queue: string, maxMessages: number, options: { signal?: AbortSignal }): Promise<Array<{ messageId: string; body: string }>>;
  acknowledge(queue: string, messageId: string, options: { signal?: AbortSignal }): Promise<void>;
  inspect(queue: string, options: { signal?: AbortSignal }): Promise<{ available: number }>;
}
export declare function createQueueModule(config: { provider: QueueProvider; allowedQueues: readonly string[] }): CapabilityModule;
