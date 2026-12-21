export interface RuntimePostgresPersistence {
  migrate(): Promise<{ schema: string }>;
  putJob(job: Record<string, unknown>): Promise<Record<string, unknown>>;
  getJob(id: string): Promise<Record<string, unknown> | undefined>;
  listJobs(limit?: number): Promise<Record<string, unknown>[]>;
  appendTransition(jobId: string, sequence: number, transition: unknown): Promise<void>;
  putApproval(approval: Record<string, unknown> & { approvalId: string; operationDigest: string; jobId: string; callerSubject: string; policyDigest: string; expiresAt: string; state: string }): Promise<void>;
  getApproval(id: string): Promise<Record<string, unknown> | undefined>;
  consumeApproval(approvalId: string, operationDigest: string, callerSubject: string, policyDigest: string): Promise<unknown>;
  appendEvidence(jobId: string, record: Record<string, unknown> & { sequence: number }): Promise<string>;
  readEvidence(jobId: string, after?: number, limit?: number): Promise<Record<string, unknown>[]>;
  recordRecovery(jobId: string, recovery: unknown): Promise<void>;
  close(): Promise<void>;
}
export declare function createPostgresPersistence(options: {
  host: string; port: number; database: string; user: string; password?: string; ssl?: boolean; timeoutMs?: number; maxConnections?: number;
  poolFactory?: new (options: Record<string, unknown>) => { query(text: string, values?: unknown[]): Promise<{ rows: any[] }>; connect(): Promise<{ query(text: string, values?: unknown[]): Promise<{ rows: any[] }>; release(): void }>; end(): Promise<void> };
}): RuntimePostgresPersistence;
export interface PostgresApprovalStore {
  create(record: Record<string, unknown>): Promise<Record<string, unknown>>;
  get(id: string): Promise<Record<string, unknown> | undefined>;
  update(record: Record<string, unknown>): Promise<Record<string, unknown>>;
  consume(input: { approvalId: string; operationDigest: string; callerSubject: string; policyDigest: string }): Promise<Record<string, unknown> | undefined>;
}
export declare function createPostgresApprovalStore(persistence: RuntimePostgresPersistence): PostgresApprovalStore;
export declare const POSTGRES_MIGRATION: string;
