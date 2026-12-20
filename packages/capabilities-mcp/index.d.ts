import type { CapabilityJsonSchema, CapabilityModule, CapabilityRisk } from '@veil-runtime/core';
export interface FixedMcpClient {
  callTool(request: { name: string; arguments: Record<string, unknown> }, signal?: AbortSignal): Promise<{
    isError?: boolean; structuredContent?: unknown;
  }>;
}
export interface FixedMcpOptions {
  capabilityName: string; capabilityVersion: string; description: string; risk: CapabilityRisk;
  toolName: string; inputJsonSchema: CapabilityJsonSchema; outputJsonSchema: CapabilityJsonSchema;
  client: FixedMcpClient;
}
export declare function createMcpModule(options: FixedMcpOptions): CapabilityModule;
export declare function createMcpCatalogueEntry(options: FixedMcpOptions): object;
