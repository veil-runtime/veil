import { containForeignAdmissionError } from './execution/plan-admission-error.js';
import { ExecutionSupervision } from './execution/execution-supervision.js';
import type { TrackExecutionWork } from './execution/execution-supervision.js';
import type { Capability, CapabilityDescriptor } from './registry/capability.js';
import { Job } from './jobs/job.js';
import { JobListFilter } from './jobs/job-store.js';
import { jobManager } from './jobs/job-manager.js';
import { jobMemory } from './jobs/job-memory.js';
import { ExecutionCaller } from './execution/execution-context.js';
import {
  defaultExecutionAuthorizer,
  ExecutionAuthorizer,
} from './permissions/execution-authorizer.js';

import {
  CapabilityModule,
} from './modules/capability-module.js';

import {
  capabilityRegistry,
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
}

export interface ExecutePlanOptions {
  caller?: ExecutionCaller;
  /** Cooperative cancellation; completed external effects are not undone. */
  signal?: AbortSignal;
  /** Integer execution budget from 0 through 2147483647 milliseconds. */
  timeoutMs?: number;
}

export interface OperatorRuntimeOptions {
  readonly authorizer?: ExecutionAuthorizer;
  readonly planVersions?: readonly string[];
  /** Trusted host limit on the submitted step-array length, including holes. */
  readonly maxPlanSteps?: number;
  /** Trusted host limit on active submissions owned by this runtime instance. */
  readonly maxActiveExecutions?: number;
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
  private activeExecutions = 0;

  constructor(
    options: OperatorRuntimeOptions = {}
  ) {
    const maxPlanSteps = options.maxPlanSteps;
    const maxActiveExecutions = options.maxActiveExecutions;
    validateLimit('maxPlanSteps', maxPlanSteps);
    validateLimit('maxActiveExecutions', maxActiveExecutions);
    this.maxPlanSteps = maxPlanSteps;
    this.maxActiveExecutions = maxActiveExecutions;
    this.authorizer =
      options.authorizer ??
      defaultExecutionAuthorizer;
    const versions = options.planVersions ?? ['1.0'];
    if (
      !Array.isArray(versions) ||
      versions.length === 0 ||
      versions.findIndex((version) => version !== '1.0' && version !== '2.0') !== -1 ||
      new Set(versions).size !== versions.length
    ) {
      throw new Error('planVersions must contain unique supported semantic versions');
    }
    this.planVersions = new Set(versions);
  }

  use(
    module: CapabilityModule
  ): void {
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

      if (pending.has(name) || capabilityRegistry.get(name)) {
        throw new Error(`Capability already registered: ${name}`);
      }
      pending.set(name, capability);
    }
    capabilityRegistry.registerBatch(pending);
  }

  async executePlan(
    plan: ExecutionPlan,
    options: ExecutePlanOptions = {}
  ): Promise<Job> {
    return this.withSubmission(options, (supervision, trackWork, admissionOwner) =>
      jobManager.executePlan(plan, immutableCaller(options.caller), this.authorizer,
        admissionOwner, this.planVersions, supervision, this.maxPlanSteps, trackWork));
  }

  private async withSubmission<T>(
    options: ExecutePlanOptions,
    operation: (supervision: ExecutionSupervision | undefined,
      trackWork: TrackExecutionWork | undefined, admissionOwner: object) => Promise<T>
  ): Promise<T> {
    const admissionOwner = {};
    if (this.maxActiveExecutions !== undefined && this.activeExecutions >= this.maxActiveExecutions) {
      throw new Error('Active execution capacity exceeded');
    }
    let reservationHeld = this.maxActiveExecutions !== undefined;
    if (reservationHeld) this.activeExecutions++;
    let submissionSettled = false;
    let pendingWork = 0;
    const releaseIfSettled = () => {
      if (reservationHeld && submissionSettled && pendingWork === 0) {
        reservationHeld = false;
        this.activeExecutions--;
      }
    };
    const trackWork: TrackExecutionWork | undefined = reservationHeld ? operation => {
      pendingWork++;
      const settled = () => { pendingWork--; releaseIfSettled(); };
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
      return await operation(supervision, trackWork, admissionOwner);
    } catch (error) {
      throw containForeignAdmissionError(admissionOwner, error);
    } finally {
      try {
        supervision?.dispose();
      } finally {
        // Host listener cleanup must not strand our reservation. Actual pending
        // work still owns the slot until its tracked promise settles.
        submissionSettled = true;
        releaseIfSettled();
      }
    }
  }

  async run(
    goal: string,
    options: RunJobOptions = {}
  ): Promise<Job> {
    return this.withSubmission(options, async (supervision, trackWork, admissionOwner) => {
      const wait = <T>(operation: () => Promise<T>): Promise<T> => {
        const tracked = () => trackWork ? trackWork(operation) : operation();
        return supervision ? supervision.wait(tracked) : tracked();
      };
      supervision?.checkpoint();
      const router = plannerRouterRegistry.getDefault();
      if (!router) throw new Error('No default planner router registered');
      const selection = await wait(() => router.select({
        goal, strategy: options.strategy, planner: options.planner,
        ...(supervision ? { signal: supervision.signal } : {}),
      }));
      supervision?.checkpoint();
      const strategy = plannerStrategyRegistry.get(selection.strategy);
      if (!strategy) throw new Error(`Planner strategy not found: ${selection.strategy}`);
      const context = await wait(() => jobMemory.getPlannerContext(goal));
      const plan = await wait(() => strategy.execute({ goal, planner: options.planner, context,
        ...(supervision ? { signal: supervision.signal } : {}),
      }));
      supervision?.checkpoint();
      return jobManager.executePlan(plan, immutableCaller(options.caller), this.authorizer,
        admissionOwner, this.planVersions, supervision, this.maxPlanSteps, trackWork);
    });
  }

  async getJob(
    id: string
  ): Promise<Job | undefined> {
    return jobManager.get(id);
  }

  async listJobs(
    filter?: JobListFilter
  ): Promise<Job[]> {
    return jobManager.list(
      filter
    );
  }

  listCapabilities(): CapabilityDescriptor[] {
    return capabilityRegistry.list();
  }

  describeCapability(
    name: string,
    version?: string
  ): CapabilityDescriptor | undefined {
    return capabilityRegistry.describe(name, version);
  }

  listPlanners() {
    return plannerRegistry.list();
  }
}

export const operatorRuntime =
  new OperatorRuntime();
