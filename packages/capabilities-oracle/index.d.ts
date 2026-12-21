import type { CapabilityModule } from '@veil-runtime/core';
type Scalar = string | number | null;
export declare function createOracleProvider(options: {
  connectString: string; user: string; password: string; allowedTables: string[]; timeoutMs?: number;
  allowedProcedures: Record<string, { name: string; direction: 'in' | 'out' | 'inout'; type: 'string' | 'number'; maxSize?: number }[]>;
}): {
  validate(): Promise<{ connected: true }>;
  listTables(): Promise<string[]>;
  listColumns(input: { table: string }): Promise<{ name: string; type: string; nullable: boolean }[]>;
  select(input: { table: string; key?: string; value?: string; limit: number }): Promise<Record<string, Scalar>[]>;
  insert(input: { table: string; values: Record<string, Scalar> }): Promise<{ changes: number }>;
  batchInsert(input: { table: string; rows: Record<string, Scalar>[] }, signal?: AbortSignal): Promise<{ changes: number }>;
  callProcedure(input: { procedure: string; args: string[] }, signal?: AbortSignal): Promise<{ outputs: Record<string, Scalar> }>;
  close(): Promise<void>;
};
export declare function createOracleModule(provider: ReturnType<typeof createOracleProvider>): CapabilityModule;
