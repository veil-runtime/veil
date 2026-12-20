import type { CapabilityModule } from '@veil-runtime/core';
export interface PostgresProvider {
  listTables(): Promise<string[]>;
  select(input: { table: string; key?: string; value?: string; limit: number }): Promise<Record<string, unknown>[]>;
  insert(input: { table: string; values: Record<string, string | number | boolean | null> }): Promise<{ changes: number }>;
  close(): Promise<void>;
}
export declare function createPostgresProvider(options: {
  host: string; port: number; database: string; user: string; password?: string;
  allowedTables: readonly string[]; ssl?: boolean; timeoutMs?: number;
}): PostgresProvider;
export declare function createPostgresModule(provider: PostgresProvider): CapabilityModule;
