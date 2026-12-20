import type { CapabilityModule } from '@veil-runtime/core';

export interface HttpModuleOptions {
  /** Exact URL origins approved by the trusted host, including scheme and port. */
  allowedOrigins: readonly string[];
  /** Host-owned credentials, never provided through a plan. */
  headers?: Readonly<Record<string, string>>;
  /** Host-owned transport. Defaults to global fetch. */
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxResponseBytes?: number;
}
export declare function createHttpModule(options: HttpModuleOptions): CapabilityModule;
