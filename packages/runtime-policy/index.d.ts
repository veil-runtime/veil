export interface PolicyInput {
  readonly caller?: Record<string, unknown>;
  readonly job?: Record<string, unknown>;
  readonly capability?: Record<string, unknown>;
  readonly resource?: Record<string, unknown>;
  readonly approval?: Record<string, unknown>;
  readonly deployment?: Record<string, unknown>;
  readonly [key: string]: unknown;
}
export interface PolicyResult {
  readonly decision: 'allow' | 'deny';
  readonly reason?: string;
  readonly policyVersion: string;
  readonly policyDigest: string;
  readonly decisions?: readonly { policy: string; decision: 'allow' | 'deny'; reason?: string }[];
}
export interface PolicyDefinition {
  readonly id: string;
  readonly order: number;
  evaluate(input: PolicyInput): PolicyResult | Promise<PolicyResult>;
}
export interface PolicyComposer {
  readonly version: string;
  readonly digest: string;
  evaluate(input: PolicyInput): Promise<PolicyResult>;
}
export declare function createPolicyComposer(policies: readonly PolicyDefinition[], options?: { version?: string }): PolicyComposer;
export declare function canonicalPolicyInput(value: unknown): string;
export declare function policyDigest(value: unknown): string;
