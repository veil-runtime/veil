import { containForeignAdmissionError } from './execution/plan-admission-error.js';
import { isPlanAdmissionError } from './execution/plan-admission-error.js';
import { randomUUID } from 'node:crypto';
import { ExecutionSupervision } from './execution/execution-supervision.js';
import type { TrackExecutionWork } from './execution/execution-supervision.js';
import type { Capability, CapabilityDescriptor } from './registry/capability.js';
import { Job } from './jobs/job.js';
import { JobListFilter } from './jobs/job-store.js';
import { JobManager, jobManager } from './jobs/job-manager.js';
import { JobMemory, jobMemory } from './jobs/job-memory.js';
import { InMemoryJobStore } from './jobs/job-store.js';
import { DurableSQLiteJobStore } from '../providers/storage/sqlite-job-store.js';
import type { EffectDeclaration, RecoveryRecord } from './jobs/durable-execution-store.js';
import { MemoryEventBus, runtimeEventBus } from './events/memory-event-bus.js';
import type { RuntimeEventType } from './events/runtime-event.js';
import type { EventSubscriber } from './events/event-subscriber.js';
import type { LifecycleEventType, LifecycleReport, LifecycleSubscriber } from './events/lifecycle-event.js';
import { ExecutionCaller } from './execution/execution-context.js';
import {
  defaultExecutionAuthorizer,
  ExecutionAuthorizer,
} from './permissions/execution-authorizer.js';

import {
  CapabilityModule,
} from './modules/capability-module.js';

import {
  CapabilityRegistry, capabilityRegistry,
} from './registry/registry.js';

import {
  plannerRegistry,
} from './planner/planner-registry.js';

import {
  ExecutionPlan,
} from './planner/planner.js';

import {
  plannerRouterRegistry,
} from './planner/planner-router-registry.js';

import {
  plannerStrategyRegistry,
} from './planner/strategies/planner-strategy-registry.js';

export interface RunJobOptions {
  planner?: string;
  strategy?: string;
  caller?: ExecutionCaller;
  /** Cooperative cancellation from routing through execution; does not undo effects. */
  signal?: AbortSignal;
  /** End-to-end budget in milliseconds, beginning at run submission. */
  timeoutMs?: number;
  /** Trusted host reservation key; requires optional durable persistence. */
  idempotencyKey?: string;
}

export interface ExecutePlanOptions {
  caller?: ExecutionCaller;
  /** Cooperative cancellation; completed external effects are not undone. */
  signal?: AbortSignal;
  /** Integer execution budget from 0 through 2147483647 milliseconds. */
  timeoutMs?: number;
  /** Trusted host reservation key; requires optional durable persistence. */
  idempotencyKey?: string;
}

export interface OperatorRuntimeOptions {
  readonly authorizer?: ExecutionAuthorizer;
  readonly planVersions?: readonly string[];
  /** Trusted host limit on the submitted step-array length, including holes. */
  readonly maxPlanSteps?: number;
  /** Trusted host limit on active submissions owned by this runtime instance. */
  readonly maxActiveExecutions?: number;
  /** Trusted maximum simultaneous graph steps per Job. */
  readonly maxConcurrentSteps?: number;
  /** Opt in to instance-owned in-memory capabilities, jobs, and events. */
  readonly state?: 'shared' | 'isolated';
  /** Optional instance-owned durable Job and execution receipt database. */
  readonly persistence?: { readonly kind: 'sqlite'; readonly path: string };
  /** Trusted per-capability effect claims used only for recovery reports. */
  readonly effects?: Readonly<Record<string, EffectDeclaration>>;
}

function validateLimit(name: string, value: number | undefined): void {
  if (value !== undefined && (!Number.isSafeInteger(value) || value < 0)) {
    throw new Error(`${name} must be a nonnegative safe integer`);
  }
}

function immutableCaller(
  caller?: ExecutionCaller
): ExecutionCaller | undefined {
  if (!caller) return undefined;

  return Object.freeze({
    ...caller,
    scopes: caller.scopes
      ? Object.freeze([...caller.scopes])
      : undefined,
    metadata: caller.metadata
      ? Object.freeze({ ...caller.metadata })
      : undefined,
  });
}

export class OperatorRuntime {
  private readonly authorizer: ExecutionAuthorizer;
  private readonly planVersions: ReadonlySet<string>;
  private readonly maxPlanSteps?: number;
  private readonly maxActiveExecutions?: number;
  private readonly maxConcurrentSteps: number;
  private activeExecutions = 0;
  private readonly registry: CapabilityRegistry;
  private readonly manager: JobManager;
  private readonly memory: JobMemory;
  private readonly events: MemoryEventBus;
  private readonly ownedStore?: InMemoryJobStore;
  private readonly durable?: DurableSQLiteJobStore;
  private readonly ownsState: boolean;
  private disposed = false;
  private submissions = 0;
  private pendingWork = 0;
  private readonly subscriptions = new Set<() => void>();

  constructor(
    options: OperatorRuntimeOptions = {}
  ) {
    if (options.state !== undefined && options.state !== 'shared' && options.state !== 'isolated') {
      throw new Error('state must be shared or isolated');
    }
    if (options.persistence && (options.state !== 'isolated' || options.persistence.kind !== 'sqlite')) {
      throw new Error('Durable persistence requires isolated state and sqlite kind');
    }
    validateLimit('maxPlanSteps', options.maxPlanSteps);
    validateLimit('maxActiveExecutions', options.maxActiveExecutions);
    if (options.maxConcurrentSteps !== undefined && (!Number.isSafeInteger(options.maxConcurrentSteps) || options.maxConcurrentSteps < 1)) {
      throw new Error('maxConcurrentSteps must be a positive safe integer');
    }
    const versions = options.planVersions ?? ['1.0'];
    if (!Array.isArray(versions) || versions.length === 0 ||
      versions.findIndex(version => version !== '1.0' && version !== '2.0') !== -1 ||
      new Set(versions).size !== versions.length) {
      throw new Error('planVersions must contain unique supported semantic versions');
    }
    const effects = new Map<string, EffectDeclaration>();
    for (const [name, effect] of Object.entries(options.effects ?? {})) {
      if (!name || !effect || !['none', 'possible'].includes(effect.sideEffects) ||
        !['safe', 'unsafe'].includes(effect.replaySafety) ||
        (effect.sideEffects === 'none' && effect.replaySafety !== 'safe')) {
        throw new Error('Invalid capability effect declaration');
      }
      effects.set(name, Object.freeze({ sideEffects: effect.sideEffects, replaySafety: effect.replaySafety }));
    }
    this.ownsState = options.state === 'isolated';
    if (options.state === 'isolated') {
      this.registry = new CapabilityRegistry();
      if (options.persistence) this.durable = new DurableSQLiteJobStore(options.persistence.path);
      else this.ownedStore = new InMemoryJobStore();
      const store = this.durable ?? this.ownedStore!;
      this.events = new MemoryEventBus();
      this.manager = new JobManager(this.registry, store, this.events, this.durable, effects);
      this.memory = new JobMemory(store);
    } else {
      this.registry = capabilityRegistry;
      this.manager = jobManager;
      this.memory = jobMemory;
      this.events = runtimeEventBus;
    }
    const maxPlanSteps = options.maxPlanSteps;
    const maxActiveExecutions = options.maxActiveExecutions;
    this.maxPlanSteps = maxPlanSteps;
    this.maxActiveExecutions = maxActiveExecutions;
    this.maxConcurrentSteps = options.maxConcurrentSteps ?? 1;
    this.authorizer =
      options.authorizer ??
      defaultExecutionAuthorizer;
    this.planVersions = new Set(versions);
  }

  use(
    module: CapabilityModule
  ): void {
    this.assertOpen();
    const declared =
      new Set(
        module.manifest.capabilities
      );
    const pending = new Map<string, Capability>();

    for (
      const capability
      of module.capabilities
    ) {
      const name = capability.name;
      if (
        !declared.has(
          name
        )
      ) {
        throw new Error(
          `Capability ${name} is not declared in module manifest ${module.manifest.name}`
        );
      }

      if (pending.has(name) || this.registry.get(name)) {
        throw new Error(`Capability already registered: ${name}`);
      }
      pending.set(name, capability);
    }
    this.registry.registerBatch(pending);
  }

  async executePlan(
    plan: ExecutionPlan,
    options: ExecutePlanOptions = {}
  ): Promise<Job> {
    return this.withSubmission(options, (supervision, trackWork, admissionOwner, submissionId) =>
      this.submitPlan(plan, options, supervision, trackWork, admissionOwner, submissionId));
  }

  private async submitPlan(plan: ExecutionPlan, options: ExecutePlanOptions,
    supervision: ExecutionSupervision | undefined, trackWork: TrackExecutionWork | undefined,
    admissionOwner: object, submissionId: string): Promise<Job> {
    let admitted = false;
    const report = (event: LifecycleReport) => {
      if (event.type === 'admission.accepted') admitted = true;
      this.publishLifecycle(event, submissionId);
    };
    report({ type: 'admission.started', scope: 'submission' });
    try {
      return await this.manager.executePlan(plan, immutableCaller(options.caller), this.authorizer,
        admissionOwner, this.planVersions, supervision, this.maxPlanSteps, trackWork,
        options.idempotencyKey, this.maxConcurrentSteps, report);
    } catch (error) {
      if (!admitted) report({ type: 'admission.rejected', scope: 'submission',
        code: isPlanAdmissionError(error) ? error.issues[0]?.code ?? 'PLAN_ADMISSION_REJECTED'
          : 'ADMISSION_FAILED' });
      throw error;
    }
  }

  private publishLifecycle(event: LifecycleReport, submissionId?: string): void {
    void this.events.publishLifecycle({ version: '1.0', id: randomUUID(),
      timestamp: new Date().toISOString(), ...(submissionId ? { submissionId } : {}), ...event });
  }

  private async withSubmission<T>(
    options: ExecutePlanOptions,
    operation: (supervision: ExecutionSupervision | undefined,
      trackWork: TrackExecutionWork | undefined, admissionOwner: object, submissionId: string) => Promise<T>
  ): Promise<T> {
    this.assertOpen();
    if (options.idempotencyKey !== undefined && !this.durable) {
      throw new Error('Idempotency reservation requires durable persistence');
    }
    const admissionOwner = {};
    const submissionId = randomUUID();
    if (this.maxActiveExecutions !== undefined && this.activeExecutions >= this.maxActiveExecutions) {
      throw new Error('Active execution capacity exceeded');
    }
    let reservationHeld = this.maxActiveExecutions !== undefined;
    this.submissions++;
    if (reservationHeld) this.activeExecutions++;
    let submissionSettled = false;
    let pendingWork = 0;
    const releaseIfSettled = () => {
      if (reservationHeld && submissionSettled && pendingWork === 0) {
        reservationHeld = false;
        this.activeExecutions--;
      }
    };
    const trackWork: TrackExecutionWork | undefined = reservationHeld || this.ownsState ? operation => {
      pendingWork++;
      this.pendingWork++;
      const settled = () => { pendingWork--; this.pendingWork--; releaseIfSettled(); };
      try {
        const work = Promise.resolve(operation());
        // Observe both outcomes even if supervision has already returned a failed Job.
        void work.then(settled, settled);
        return work;
      } catch (error) {
        settled();
        throw error;
      }
    } : undefined;
    let supervision: ExecutionSupervision | undefined;
    try {
      supervision = options.signal !== undefined || options.timeoutMs !== undefined
        ? new ExecutionSupervision(options.signal, options.timeoutMs)
        : undefined;
      return await operation(supervision, trackWork, admissionOwner, submissionId);
    } catch (error) {
      if (supervision?.signal.aborted && error === supervision.signal.reason) {
        this.publishLifecycle({ type: supervision.signal.reason?.message === 'Execution deadline exceeded'
          ? 'execution.deadline' : 'execution.cancelled', scope: 'submission' }, submissionId);
      }
      throw containForeignAdmissionError(admissionOwner, error);
    } finally {
      try {
        supervision?.dispose();
      } finally {
        // Host listener cleanup must not strand our reservation. Actual pending
        // work still owns the slot until its tracked promise settles.
        submissionSettled = true;
        releaseIfSettled();
        this.submissions--;
      }
    }
  }

  async run(
    goal: string,
    options: RunJobOptions = {}
  ): Promise<Job> {
    return this.withSubmission(options, async (supervision, trackWork, admissionOwner, submissionId) => {
      const report = (event: LifecycleReport) => this.publishLifecycle(event, submissionId);
      const wait = <T>(operation: () => Promise<T>): Promise<T> => {
        const tracked = () => trackWork ? trackWork(operation) : operation();
        return supervision ? supervision.wait(tracked) : tracked();
      };
      supervision?.checkpoint();
      report({ type: 'routing.started', scope: 'run' });
      const router = plannerRouterRegistry.getDefault();
      if (!router) {
        report({ type: 'routing.failed', scope: 'run' });
        throw new Error('No default planner router registered');
      }
      let selection;
      try {
        selection = await wait(() => router.select({
          goal, strategy: options.strategy, planner: options.planner,
          ...(supervision ? { signal: supervision.signal } : {}),
        }));
      } catch (error) {
        report({ type: 'routing.failed', scope: 'run' });
        throw error;
      }
      report({ type: 'routing.completed', scope: 'run' });
      supervision?.checkpoint();
      const strategy = plannerStrategyRegistry.get(selection.strategy);
      if (!strategy) {
        report({ type: 'planning.failed', scope: 'run' });
        throw new Error(`Planner strategy not found: ${selection.strategy}`);
      }
      report({ type: 'planning.started', scope: 'run' });
      let plan;
      try {
        const context = await wait(() => this.memory.getPlannerContext(goal));
        context.capabilities = this.registry.list();
        plan = await wait(() => strategy.execute({ goal, planner: options.planner, context,
          ...(supervision ? { signal: supervision.signal } : {}),
        }));
      } catch (error) {
        report({ type: 'planning.failed', scope: 'run' });
        throw error;
      }
      report({ type: 'planning.completed', scope: 'run' });
      supervision?.checkpoint();
      return this.submitPlan(plan, options, supervision, trackWork, admissionOwner, submissionId);
    });
  }

  async getJob(
    id: string
  ): Promise<Job | undefined> {
    this.assertOpen();
    return this.manager.get(id);
  }

  async listJobs(
    filter?: JobListFilter
  ): Promise<Job[]> {
    this.assertOpen();
    return this.manager.list(
      filter
    );
  }

  listCapabilities(): CapabilityDescriptor[] {
    this.assertOpen();
    return this.registry.list();
  }

  describeCapability(
    name: string,
    version?: string
  ): CapabilityDescriptor | undefined {
    this.assertOpen();
    return this.registry.describe(name, version);
  }

  listPlanners() {
    this.assertOpen();
    return plannerRegistry.list();
  }

  subscribe(type: RuntimeEventType | '*', handler: EventSubscriber): () => void {
    this.assertOpen();
    const unsubscribe = this.events.subscribe(type, handler);
    const owned = () => {
      if (!this.subscriptions.delete(owned)) return;
      unsubscribe();
    };
    this.subscriptions.add(owned);
    return owned;
  }

  /** Opt-in lifecycle v1 observations; legacy subscriptions keep their closed event union. */
  subscribeLifecycle(type: LifecycleEventType | '*', handler: LifecycleSubscriber): () => void {
    this.assertOpen();
    const unsubscribe = this.events.subscribeLifecycle(type, handler);
    const owned = () => {
      if (!this.subscriptions.delete(owned)) return;
      unsubscribe();
    };
    this.subscriptions.add(owned);
    return owned;
  }

  /** Reconcile persisted unfinished Jobs without replaying capability work. */
  async reconcileInterrupted(): Promise<RecoveryRecord[]> {
    this.assertOpen();
    if (!this.durable) throw new Error('Recovery requires durable persistence');
    if (this.submissions !== 0 || this.pendingWork !== 0) throw new Error('Runtime has active work');
    this.publishLifecycle({ type: 'recovery.started', scope: 'recovery' });
    const records = await this.durable.reconcile();
    for (const record of records) {
      this.publishLifecycle({ type: record.kind === 'uncertain' ? 'recovery.uncertain' : 'recovery.completed',
        scope: 'recovery', jobId: record.jobId, code: record.kind,
        ...(record.stepId ? { stepId: record.stepId } : {}) });
    }
    return records;
  }

  dispose(): void {
    if (this.disposed) return;
    if (this.submissions !== 0 || this.activeExecutions !== 0 || this.pendingWork !== 0) {
      throw new Error('Runtime has active work');
    }
    this.disposed = true;
    for (const unsubscribe of this.subscriptions) unsubscribe();
    if (this.ownsState) {
      this.events.clear();
      this.registry.clear();
      this.ownedStore?.clear();
      this.durable?.close();
    }
  }

  private assertOpen(): void {
    if (this.disposed) throw new Error('Runtime is disposed');
  }
}

export const operatorRuntime =
  new OperatorRuntime();
