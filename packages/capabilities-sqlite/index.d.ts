import type { CapabilityModule } from '@veil-runtime/core';
export interface SqliteProvider {
  listTables(): string[];
  listColumns(input: { table: string }): { name: string; type: string; nullable: boolean }[];
  select(input: { table: string; key?: string; value?: string; limit: number }): Record<string, unknown>[];
  insert(input: { table: string; values: Record<string, string | number | boolean | null> }): { changes: number };
  batchInsert(input: { table: string; rows: Record<string, string | number | boolean | null>[] }): { changes: number };
  update(input: { table: string; key: string; value: string; values: Record<string, string | number | boolean | null> }): { changes: number };
  delete(input: { table: string; key: string; value: string }): { changes: number };
  close(): void;
}
/** Open a host-selected database and constrain accessible tables. */
export declare function createSqliteProvider(options: { path: string; allowedTables: readonly string[]; readonly?: boolean }): SqliteProvider;
/** Register capabilities explicitly with the host runtime. */
export declare function createSqliteModule(provider: SqliteProvider): CapabilityModule;
