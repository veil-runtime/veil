import type { CapabilityModule } from '@veil-runtime/core';
export interface IntelligenceProviders {
  classify?(input: { text: string; labels: string[] }, signal?: AbortSignal): Promise<{ label: string; confidence: number }>;
  extract?(input: { text: string; fields: string[] }, signal?: AbortSignal): Promise<{ values: Record<string, string> }>;
  summarize?(input: { text: string; maxLength: number }, signal?: AbortSignal): Promise<{ summary: string }>;
  embed?(input: { text: string }, signal?: AbortSignal): Promise<{ vector: number[] }>;
  retrieve?(input: { query: string; limit: number }, signal?: AbortSignal): Promise<{ matches: { id: string; score: number; text: string }[] }>;
}
export declare function createIntelligenceModule(providers: IntelligenceProviders): CapabilityModule;
