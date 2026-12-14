import type { Job } from './job.js';
import type { JobStore } from './job-store.js';

export type EffectDeclaration = Readonly<{
  sideEffects: 'none' | 'possible';
  replaySafety: 'safe' | 'unsafe';
}>;

export type RecoveryKind = 'completed' | 'failed' | 'interrupted' | 'uncertain';

export interface RecoveryRecord {
  readonly jobId: string;
  readonly kind: RecoveryKind;
  readonly stepId?: string;
  readonly sideEffects?: 'none' | 'possible';
  readonly replaySafety?: 'safe' | 'unsafe';
  /** Recorded entries are observations, not proof of remote effect certainty. */
  readonly observedEffects: readonly Readonly<{
    stepId: string;
    phase: 'invoking' | 'settled';
    sideEffects: 'none' | 'possible';
    replaySafety: 'safe' | 'unsafe';
  }>[];
  readonly reason: string;
}

export interface DurableExecutionStore extends JobStore {
  admit(job: Job, key?: string): Promise<void>;
  checkpoint(job: Job, stepId: string | undefined,
    phase: 'executing' | 'invoking' | 'settled', effect?: EffectDeclaration): Promise<void>;
  reconcile(): Promise<RecoveryRecord[]>;
  close(): void;
}

export class DuplicateExecutionError extends Error {
  readonly code = 'DUPLICATE_EXECUTION';
  constructor(readonly key: string, readonly jobId: string) {
    super(`Idempotency key already reserved by Job ${jobId}`);
  }
}
