export interface ApprovalStore {
  create(record: Record<string, unknown>): Promise<Record<string, unknown>>;
  get(id: string): Promise<Record<string, any> | undefined>;
  update(record: Record<string, unknown>): Promise<Record<string, unknown>>;
  consume?(input: { approvalId: string; operationDigest: string; callerSubject: string; policyDigest: string }): Promise<Record<string, unknown> | undefined>;
  list?(): Promise<Record<string, unknown>[]>;
}
export interface ApprovalManager {
  issue(input: Record<string, unknown>): Promise<Record<string, unknown>>;
  consume(input: Record<string, unknown>): Promise<Record<string, unknown>>;
  revoke(id: string, actor: Record<string, unknown>): Promise<Record<string, unknown>>;
  supersede(id: string, replacementId: string, actor: Record<string, unknown>): Promise<Record<string, unknown>>;
}
export declare function createMemoryApprovalStore(): ApprovalStore;
export declare function createApprovalManager(options: {
  store: ApprovalStore;
  authorizeApprover(input: Record<string, unknown>): Promise<{ decision: 'allow' | 'deny' }>;
  policy: { evaluate(input: Record<string, unknown>): Promise<{ decision: 'allow' | 'deny'; policyDigest?: string }> };
}): ApprovalManager;
