/** Opt-in lifecycle observation v1; independent of the legacy Job event union. */
import type { PlanAdmissionIssueCode } from '../execution/plan-admission-error.js';
import type { JobOutcome } from '../jobs/job.js';
import type { RecoveryKind } from '../jobs/durable-execution-store.js';

export type LifecycleEventType =
  | 'routing.started' | 'routing.completed' | 'routing.failed'
  | 'planning.started' | 'planning.completed' | 'planning.failed'
  | 'admission.started' | 'admission.accepted' | 'admission.rejected'
  | 'step.scheduled' | 'step.started' | 'step.settled' | 'step.failed' | 'step.skipped'
  | 'execution.cancelled' | 'execution.deadline' | 'execution.unsettled'
  | 'execution.terminal' | 'work.settled'
  | 'recovery.started' | 'recovery.completed' | 'recovery.uncertain';

export type LifecycleScope = 'run' | 'submission' | 'job' | 'step' | 'recovery';
export type LifecycleCode = PlanAdmissionIssueCode | JobOutcome | RecoveryKind |
  'PLAN_ADMISSION_REJECTED' | 'ADMISSION_FAILED';

export interface LifecycleEvent {
  readonly version: '1.0';
  readonly id: string;
  readonly type: LifecycleEventType;
  readonly scope: LifecycleScope;
  readonly timestamp: string;
  /** One host submission. Recovery has no submission ID. */
  readonly submissionId?: string;
  /** Present only after a Job is admitted, or for an existing recovered Job. */
  readonly jobId?: string;
  readonly stepId?: string;
  /** Fixed machine code only; never a provider, plan or authorization value. */
  readonly code?: LifecycleCode;
  readonly count?: number;
}

export type LifecycleSubscriber = (event: LifecycleEvent) => void | Promise<void>;

/** Internal publication input; the runtime supplies IDs and timestamp. */
export type LifecycleReport = Readonly<Pick<LifecycleEvent, 'type' | 'scope'> &
  Partial<Pick<LifecycleEvent, 'jobId' | 'stepId' | 'code' | 'count'>>>;
