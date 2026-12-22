import type { CapabilityModule } from '@veil-runtime/core';
export declare function createSqlServerProvider(options: { server: string; port: number; database: string; user: string; password: string; allowedTables: string[]; timeoutMs?: number; encrypt?: boolean; trustServerCertificate?: boolean }): {
  validate(): Promise<{ connected: true }>;
  listTables(): Promise<string[]>;
  listColumns(input: { table: string }): Promise<{ name: string; type: string; nullable: boolean }[]>;
  select(input: { table: string; key?: string; value?: string; limit: number }): Promise<Record<string, string | number | boolean | null>[]>;
  insert(input: { table: string; values: Record<string, string | number | boolean | null> }): Promise<{ changes: number }>;
  batchInsert(input: { table: string; rows: Record<string, string | number | boolean | null>[] }, signal?: AbortSignal): Promise<{ changes: number }>;
  update(input: { table: string; key: string; value: string; values: Record<string, string | number | boolean | null> }): Promise<{ changes: number }>;
  delete(input: { table: string; key: string; value: string }): Promise<{ changes: number }>;
  close(): Promise<void>;
};
export declare function createSqlServerModule(provider: ReturnType<typeof createSqlServerProvider>): CapabilityModule;
