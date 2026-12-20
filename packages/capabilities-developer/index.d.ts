import type { CapabilityModule } from '@veil-runtime/core';
export interface ServiceConfig { baseUrl: string; token?: string; }
export interface DeveloperOptions {
  repositoryPath?: string;
  github?: ServiceConfig;
  gitlab?: ServiceConfig;
  jira?: ServiceConfig;
  fetch?: typeof globalThis.fetch;
  /** Permit loopback HTTP for trusted local integration services. */
  allowLoopbackHttp?: boolean;
}
export declare function createDeveloperModule(options: DeveloperOptions): CapabilityModule;
