export interface EvidenceRecord {
  readonly profile: string; readonly jobId: string; readonly submissionId: string; readonly sequence: number;
  readonly kind: string; readonly eventTime: string; readonly producer: string; readonly operationDigest: string;
  readonly policyDigest: string; readonly predecessorHash: string | null; readonly payloadDigest: string;
  readonly payload: unknown; readonly terminal: boolean; readonly completeness: 'open' | 'complete'; readonly recordHash: string;
}
export interface EvidenceChain {
  append(event: { kind: string; eventTime: string; payload?: unknown; terminal?: boolean; completeness?: 'open' | 'complete' | 'truncated' }): EvidenceRecord;
  readonly head: string | null; readonly length: number;
}
export interface EvidenceVerification { valid: boolean; complete: boolean; errors: readonly string[]; head?: string; profile?: string; }
export declare function canonicalEvidence(value: unknown): string;
export declare function evidenceDigest(value: unknown): string;
export declare function createEvidenceChain(options: { profile?: string; jobId: string; submissionId: string; producer: string; operationDigest: string; policyDigest: string }): EvidenceChain;
export declare function verifyEvidence(records: readonly EvidenceRecord[], options?: { expectedHead?: string; expectedOutcome?: string }): EvidenceVerification;
