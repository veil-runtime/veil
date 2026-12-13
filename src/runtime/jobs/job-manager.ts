import { AdmissionOwner, issuePlanAdmissionError } from '../execution/plan-admission-error.js';
import { randomUUID } from 'node:crypto';

import { capabilityRegistry, type CapabilityRegistry } from '../registry/registry.js';
import type { Capability } from '../registry/capability.js';
import {
  defaultExecutionAuthorizer,
  ExecutionAuthorizer,
} from '../permissions/execution-authorizer.js';
import { ExecutionPlan, ExecutionStep } from '../planner/planner.js';
import { validatePlan, validateStepInput } from '../execution/plan-validator.js';
import { ExecutionCaller } from '../execution/execution-context.js';
import { resolveResultReferences } from '../execution/result-reference.js';
import {
  captureGovernedValue,
  copyGovernedValue,
} from '../execution/governed-value.js';
import { runtimeEventBus } from '../events/memory-event-bus.js';
import type { EventBus } from '../events/event-bus.js';

import { Job, JobOutcome } from './job.js';
import { JobEvent, JobEventType } from './job-event.js';
import { JobStatus } from './job-status.js';
import { JobListFilter, jobStore, type JobStore } from './job-store.js';

import { ConsoleExecutionLogger } from '../execution/console-execution-logger.js';
import { ConsoleLogSink } from '../logging/console-log-sink.js';
import { CompositeLogSink } from '../logging/composite-log-sink.js';
import { JobLogSink } from '../logging/job-log-sink.js';
import { reportLoggingFailure } from '../logging/logging-diagnostic.js';
import { ExecutionSupervision } from '../execution/execution-supervision.js';
import type { TrackExecutionWork } from '../execution/execution-supervision.js';
import type { CanonicalIssue } from '../registry/canonical-schema.js';
import type { DurableExecutionStore, EffectDeclaration } from './durable-execution-store.js';

class OutputSchemaValidationError extends Error {
  constructor(readonly schemaIssues: readonly CanonicalIssue[]) {
    super(`Output schema validation failed after capability execution; external effects may have occurred: ${schemaIssues.map(issue => `${issue.path || '/'} ${issue.keyword}: ${issue.message}`).join('; ')}`);
  }
}

export class JobManager {
  constructor(
    private readonly registry: CapabilityRegistry = capabilityRegistry,
    private readonly store: JobStore = jobStore,
    private readonly events: EventBus = runtimeEventBus,
    private readonly durability?: DurableExecutionStore,
    private readonly effects: ReadonlyMap<string, EffectDeclaration> = new Map()
  ) {}
  async executePlan(
    plan: ExecutionPlan,
    caller?: ExecutionCaller,
    authorizer: ExecutionAuthorizer =
      defaultExecutionAuthorizer,
    admissionOwner: AdmissionOwner = {},
    enabledVersions: ReadonlySet<string> = new Set(['1.0']),
    supervision?: ExecutionSupervision,
    maxPlanSteps?: number,
    trackWork?: TrackExecutionWork,
    reservationKey?: string
  ): Promise<Job> {
    if (reservationKey !== undefined &&
      (typeof reservationKey !== 'string' || reservationKey.length === 0 || reservationKey.length > 256)) {
      throw new Error('idempotencyKey must be a nonempty string of at most 256 characters');
    }
    const version = plan?.version;
    if ((version !== '1.0' && version !== '2.0') || !enabledVersions.has(version)) {
      throw issuePlanAdmissionError(
        admissionOwner,
        "Execution plan version is not supported; expected '1.0'.",
        [{ code: 'UNSUPPORTED_PLAN_VERSION' }]
      );
    }

    // Capture bounded structure once; preserve legacy capture order otherwise.
    const boundedSteps = maxPlanSteps === undefined ? undefined : plan.steps;
    const boundedStepCount = boundedSteps?.length;
    if (maxPlanSteps !== undefined) {
      if (!Array.isArray(boundedSteps) || typeof boundedStepCount !== 'number' ||
          !Number.isInteger(boundedStepCount) || boundedStepCount < 0 || boundedStepCount > 4_294_967_295) {
        throw new Error('Invalid bounded execution plan steps');
      }
      if (boundedStepCount > maxPlanSteps) {
        throw new Error('Execution plan step limit exceeded');
      }
    }
    // Own the structural envelope before admission; nested input remains shared.
    const capturedGoal = plan.goal;
    const idempotencyKey = plan.idempotencyKey;
    const submittedSteps = maxPlanSteps === undefined ? plan.steps : boundedSteps!;
    if (!Array.isArray(submittedSteps)) {
      throw new TypeError('Invalid execution plan steps');
    }
    const stepCount = maxPlanSteps === undefined ? submittedSteps.length : boundedStepCount!;
    if (!Number.isInteger(stepCount) || stepCount < 0 || stepCount > 4_294_967_295) {
      throw new TypeError('Invalid execution plan steps');
    }
    const steps = new Array<ExecutionStep>(stepCount);
    for (let index = 0; index < steps.length; index += 1) {
      if (!(index in submittedSteps) || !Object.hasOwn(submittedSteps, index)) {
        throw new TypeError(`Execution plan step at index ${index} is missing`);
      }
      const step = submittedSteps[index];
      if (typeof step !== 'object' || step === null || Array.isArray(step)) {
        throw new TypeError(`Execution plan step at index ${index} must be an object`);
      }
      const id = step.id;
      if (typeof id !== 'string' || id.length === 0) {
        throw new TypeError(`Execution plan step at index ${index} must have a nonempty string id`);
      }
      const capability = step.capability;
      if (typeof capability !== 'string' || capability.length === 0) {
        throw new TypeError(`Execution plan step at index ${index} must have a nonempty string capability`);
      }
      steps[index] = {
        id,
        capability,
        capabilityVersion: step.capabilityVersion,
        input: step.input,
        reason: step.reason,
        idempotencyKey: step.idempotencyKey,
      };
    }

    if (!steps.length) {
      throw issuePlanAdmissionError(
        admissionOwner,
        'Execution plan contains no steps',
        [{ code: 'EMPTY_PLAN' }]
      );
    }

    const validation = validatePlan(steps, this.registry);
    if (!validation.valid) {
      throw issuePlanAdmissionError(
        admissionOwner,
        `Execution plan failed validation: ${validation.errors
          .map((error) => error.message)
          .join('; ')}`,
        validation.errors
      );
    }

    const goal =
      capturedGoal?.trim() ||
      'External execution plan';

    const job = this.durability ? this.newJob(goal) : await this.create(goal);
    const createdEvent = this.durability ? this.addEvent(job, 'job.created', { goal }, false) : undefined;

    job.idempotencyKey = reservationKey ?? idempotencyKey;
    job.steps = steps.map((step) => ({
      ...step,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }));
    job.updatedAt =
      new Date().toISOString();

    if (this.durability) {
      await this.durability.admit(job, reservationKey);
      this.publishEvent(createdEvent!);
    } else {
      await this.store.update(job);
    }

    return this.execute(
      job.id,
      caller,
      authorizer,
      version,
      supervision,
      trackWork,
      this.durability ? job : undefined
    );
  }

  async create(
    goal: string,
    planner?: string
  ): Promise<Job>{
    if (!goal?.trim()) {
      throw new Error('Job goal is required');
    }

    const job = this.newJob(goal, planner);

    this.addEvent(job, 'job.created', {
      goal: job.goal,
    });

    await this.store.create(job);

    return job;
  }

  private newJob(goal: string, planner?: string): Job {
    const now = new Date().toISOString();
    return { id: randomUUID(), goal: goal.trim(), planner, status: 'created',
      createdAt: now, updatedAt: now, steps: [], events: [] };
  }

  async get(id: string): Promise<Job | undefined> {
    return this.store.get(id);
  }

  async list(
    filter?: JobListFilter
  ): Promise<Job[]> {
    return this.store.list(filter);
  }

  async setStatus(
    id: string,
    status: JobStatus
  ): Promise<Job> {
    const job = await this.store.get(id);

    if (!job) {
      throw new Error(`Job not found: ${id}`);
    }

    job.status = status;
    job.updatedAt = new Date().toISOString();

    await this.store.update(job);

    return job;
  }

  async execute(
    id: string,
    caller?: ExecutionCaller,
    authorizer: ExecutionAuthorizer =
      defaultExecutionAuthorizer,
    semanticVersion: '1.0' | '2.0' = '1.0',
    supervision?: ExecutionSupervision,
    trackWork?: TrackExecutionWork,
    admittedJob?: Job
  ): Promise<Job> {
    // Durable JSON is a recovery snapshot, never the live authorization input.
    const job = admittedJob ?? await this.store.get(id);

    if (!job) {
      throw new Error(`Job not found: ${id}`);
    }

    if (job.steps.length === 0) {
      throw new Error('Job has no planned steps');
    }

    job.status = 'executing';
    job.startedAt = new Date().toISOString();
    job.updatedAt = job.startedAt;

    const startedEvent = this.addEvent(job, 'execution.started', undefined, !this.durability);
    if (this.durability) {
      await this.durability.checkpoint(job, undefined, 'executing');
      this.publishEvent(startedEvent);
    }

    const logSink = new JobLogSink();
    const sink = new CompositeLogSink([new ConsoleLogSink(), logSink]);
    let unsettledCapability: Promise<unknown> | undefined;
    const disposeLogs = () => {
      try {
        logSink[Symbol.dispose]();
      } catch {
        reportLoggingFailure();
      }
    };

    try {
      try {
        for (const step of job.steps) {
          supervision?.checkpoint();
          const capability = this.registry.get(step.capability);

          if (!capability) {
            throw new Error(
              `Capability not found: ${step.capability}`
            );
          }

          try {
            const completedSteps = job.steps.slice(
              0,
              job.steps.indexOf(step)
            );
            // ADR-0011 begins after the existing resolver. Reference traversal
            // may retain its legacy getter/Proxy behavior; capture governs only
            // the representation returned by that resolver.
            const resolvedInput = resolveResultReferences(
              step.input,
              completedSteps
            );
            const governedInput = semanticVersion === '2.0'
              ? captureGovernedValue(resolvedInput)
              : resolvedInput;
            const inputValidation = validateStepInput(
              step,
              governedInput,
              this.registry
            );

            if (!inputValidation.valid) {
              throw new Error(
                inputValidation.errors
                  .map((validationError) => validationError.message)
                  .join('; ')
              );
            }

            const requestAuthorization = () => semanticVersion === '2.0'
              ? authorizer.authorize(createGovernedAuthorizationContext(
                job.id,
                step.id,
                capability,
                copyGovernedValue(governedInput, true),
                caller
              ))
              : authorizer.authorize({
                  jobId: job.id,
                  stepId: step.id,
                  capability: {
                    name: capability.name,
                    version: capability.version,
                    risk: capability.risk,
                  },
                  input: resolvedInput,
                  caller,
                });
            const authorize = () => trackWork ? trackWork(requestAuthorization) : requestAuthorization();
            const authorization = supervision
              ? await supervision.wait(authorize)
              : await authorize();

            if (
              typeof authorization !== 'object' ||
              authorization === null ||
              Array.isArray(authorization) ||
              !Object.hasOwn(authorization, 'decision')
            ) {
              throw new Error('Invalid authorization decision');
            }

            const decision = authorization.decision;
            if (decision !== 'allow' && decision !== 'deny') {
              throw new Error('Invalid authorization decision');
            }

            if (decision === 'deny') {
              const reason = authorization.reason;
              if (reason !== undefined && typeof reason !== 'string') {
                throw new Error('Invalid authorization decision');
              }

              const message =
                reason ??
                `Capability not permitted: ${step.capability}`;

              step.status = 'failed';
              step.error = message;
              step.completedAt = new Date().toISOString();

              this.addEvent(job, 'capability.denied', {
                stepId: step.id,
                capability: capability.name,
                risk: capability.risk,
                reason,
              });

              throw new AuthorizationDeniedError(message);
            }

            // ADR-0011 requires the detached v2 entry value to exist before the
            // running/start transition. V1 retains its historical shared input.
            const capabilityInput = semanticVersion === '2.0'
              ? copyGovernedValue(governedInput)
              : resolvedInput;

            supervision?.checkpoint();

            step.status = 'running';
            step.startedAt = new Date().toISOString();

            const capabilityStarted = this.addEvent(job, 'capability.started', {
              stepId: step.id,
              capability: step.capability,
            }, !this.durability);

            if (this.durability) {
              await this.durability.checkpoint(job, step.id, 'invoking',
                this.effects.get(capability.name));
              this.publishEvent(capabilityStarted);
            }

            const logger = new ConsoleExecutionLogger(
              job.id,
              step.id,
              sink
            );

            const invokeCapability = () => capability.execute(
              capabilityInput,
              {
                jobId: job.id,
                stepId: step.id,
                logger,
                caller,
                ...(supervision ? { signal: supervision.signal } : {}),
              }
            );
            const execute = () => trackWork ? trackWork(invokeCapability) : invokeCapability();
            const result = supervision
              ? await supervision.wait(() => {
                  const work = Promise.resolve(execute());
                  unsettledCapability = work;
                  // Only release ownership here; late values never touch Job state.
                  void work.then(
                    () => { unsettledCapability = undefined; },
                    () => { unsettledCapability = undefined; }
                  );
                  return work;
                })
              : await execute();

            supervision?.checkpoint();

            const outputContract = this.registry.contract(step.capability)?.output;
            if (outputContract) {
              const issues = outputContract.validate(result);
              if (issues.length > 0) {
                throw new OutputSchemaValidationError(issues);
              }
            }

            step.result = result;
            step.status = 'completed';
            step.completedAt = new Date().toISOString();

            const capabilityCompleted = this.addEvent(job, 'capability.completed', {
              stepId: step.id,
              capability: step.capability,
            }, !this.durability);
            if (this.durability) {
              await this.durability.checkpoint(job, step.id, 'settled');
              this.publishEvent(capabilityCompleted);
            }
          } catch (error) {
            if (error instanceof AuthorizationDeniedError) {
              throw error;
            }

            const message =
              error instanceof Error
                ? error.message
                : 'Unknown capability execution error';

            step.status = 'failed';
            step.error = message;
            step.completedAt = new Date().toISOString();

            this.addEvent(job, 'capability.failed', {
              stepId: step.id,
              capability: step.capability,
              error: message,
              ...(error instanceof OutputSchemaValidationError
                ? { schemaIssues: error.schemaIssues } : {}),
            });

            throw error;
          }
        }

        supervision?.checkpoint();
        job.status = 'completed';
        job.outcome = 'success';
        job.completedAt = new Date().toISOString();
        job.updatedAt = job.completedAt;

        job.result =
          job.steps.length === 1
            ? job.steps[0].result
            : job.steps.map((step) => step.result);

      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Unknown job execution error';

        job.status = 'failed';
        job.outcome = 'failed';
        job.error = message;
        job.completedAt = new Date().toISOString();
        job.updatedAt = job.completedAt;
      }

      // Select the execution outcome once. Storage failure must not reclassify
      // completed effects or trigger a second terminal write/external execution.
      const terminal = this.addEvent(job,
        job.status === 'completed' ? 'job.completed' : 'job.failed',
        job.status === 'completed' ? { stepCount: job.steps.length } : { error: job.error },
        false
      );
      await this.store.update(job);
      this.publishEvent(terminal);
      return job;
    } finally {
      if (unsettledCapability) {
        void unsettledCapability.then(disposeLogs, disposeLogs);
      } else {
        disposeLogs();
      }
    }
  }

  async review(
    id: string,
    outcome: JobOutcome,
    notes?: string
  ): Promise<Job> {
    const job = await this.store.get(id);

    if (!job) {
      throw new Error(`Job not found: ${id}`);
    }

    job.outcome = outcome;
    job.updatedAt = new Date().toISOString();

    this.addEvent(job, 'job.reviewed', {
      outcome,
      notes,
    });

    await this.store.update(job);

    return job;
  }

  private addEvent(
    job: Job,
    type: JobEventType,
    data?: Record<string, unknown>,
    publish = true
  ): JobEvent {
    const event: JobEvent = {
      id: randomUUID(),
      jobId: job.id,
      type,
      timestamp: new Date().toISOString(),
      data,
    };

    job.events.push(event);

    if (publish) this.publishEvent(event);

    return event;
  }

  private publishEvent(event: JobEvent): void {
    void this.events.publish({
      id: event.id,
      type: event.type,
      timestamp: event.timestamp,
      jobId: event.jobId,
      stepId:
        typeof event.data?.stepId === 'string'
          ? event.data.stepId
          : undefined,
      data: event.data,
    });
  }
}

function createGovernedAuthorizationContext(
  jobId: string,
  stepId: string,
  capability: Capability,
  input: unknown,
  caller?: ExecutionCaller
) {
  const context = {
    jobId,
    stepId,
    capability: {
      name: capability.name,
      version: capability.version,
      risk: capability.risk,
    },
    caller,
  } as {
    jobId: string;
    stepId: string;
    capability: {
      name: string;
      version: string;
      risk: Capability['risk'];
    };
    input: unknown;
    caller?: ExecutionCaller;
  };
  Object.defineProperty(context, 'input', {
    value: input,
    enumerable: true,
    configurable: false,
    writable: false,
  });
  return context;
}

class AuthorizationDeniedError extends Error {}

export const jobManager = new JobManager();
