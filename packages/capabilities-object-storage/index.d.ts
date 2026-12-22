import type { CapabilityModule } from '@veil-runtime/core';

export interface ObjectStoreProvider {
  get(key: string, signal?: AbortSignal): Promise<string | null>;
  put(key: string, content: string, signal?: AbortSignal): Promise<void>;
  delete(key: string, signal?: AbortSignal): Promise<void>;
  list(prefix: string, limit: number, signal?: AbortSignal): Promise<string[]>;
}

/** The trusted host supplies one scoped bucket/provider and its credentials. */
export declare function createObjectStorageModule(config: {
  bucket: string;
  provider: ObjectStoreProvider;
}): CapabilityModule;
