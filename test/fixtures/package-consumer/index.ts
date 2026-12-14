import {
  createCapability,
  isPlanAdmissionError,
  type PlanAdmissionError,
  McpAdapter,
  OperatorRuntime,
  type CapabilityAuthorizationDecision,
  type CapabilityAuthorizationContext,
  type CapabilityModule,
  type CapabilityDescriptor,
  type ExecutionAuthorizer,
  type ExecutionPlan,
  type OperatorRuntimeOptions,
  type ExecutePlanOptions,
  type EffectDeclaration,
  type EventSubscriber,
  type JobEventType,
  type JobListFilter,
  type LifecycleEvent,
  type LifecycleEventType,
  type LifecycleSubscriber,
  type RecoveryRecord,
  type RunJobOptions,
  type RuntimeEventType,
} from '@veil-runtime/core';

const capability = createCapability<{ value: string }, string>({
  name: 'fixture.echo',
  version: '1.0.0',
  description: 'Echo fixture input',
  risk: 'read',
  async execute({ input }) {
    return input.value;
  },
});

const fixtureModule: CapabilityModule = {
  manifest: {
    name: 'fixture',
    version: '1.0.0',
    capabilities: [capability.name],
  },
  capabilities: [capability],
};

const plan: ExecutionPlan = {
  version: '1.0',
  steps: [{
    id: 'echo',
    capability: capability.name,
    capabilityVersion: capability.version,
    input: { value: 'ok' },
  }],
};

const authorizer: ExecutionAuthorizer = {
  async authorize(
    context: CapabilityAuthorizationContext,
  ): Promise<CapabilityAuthorizationDecision> {
    return context.capability.risk === 'read'
      ? { decision: 'allow' }
      : { decision: 'deny', reason: 'fixture only allows reads' };
  },
};

const runtimeOptions: OperatorRuntimeOptions = { authorizer, maxPlanSteps: 1, maxActiveExecutions: 1 };
const runtime = new OperatorRuntime(runtimeOptions);
const effect: EffectDeclaration = { sideEffects: 'none', replaySafety: 'safe' };
const recover: () => Promise<RecoveryRecord[]> = () => runtime.reconcileInterrupted();
void effect;
void recover;
runtime.use(fixtureModule);
export const mcpAdapter = new McpAdapter(runtime);

export async function validateConsumer(): Promise<void> {
  if (!mcpAdapter.server) {
    throw new Error('MCP adapter did not expose an MCP server.');
  }

  const inventory: CapabilityDescriptor[] = runtime.listCapabilities();
  const descriptor: CapabilityDescriptor | undefined = runtime.describeCapability(capability.name, capability.version);
  if (!descriptor || !inventory.some(item => item.name === descriptor.name)) {
    throw new Error('Public capability introspection failed.');
  }

  try {
    await runtime.executePlan({ version: '1.0', steps: [] });
    throw new Error('Expected admission rejection');
  } catch (error) {
    if (!isPlanAdmissionError(error)) throw error;
    const diagnostic: PlanAdmissionError = error;
    if (diagnostic.issues[0].code !== 'EMPTY_PLAN') throw new Error('Wrong issue');
  }
  const eventType: RuntimeEventType = 'job.completed';
  const lifecycleType: LifecycleEventType = 'execution.terminal';
  const lifecycle: LifecycleEvent[] = [];
  const lifecycleObserver: LifecycleSubscriber = event => { lifecycle.push(event); };
  const unsubscribeLifecycle = runtime.subscribeLifecycle(lifecycleType, lifecycleObserver);
  const correlations: string[] = [];
  const observer: EventSubscriber = event => {
    if (event.type === eventType && event.jobId) correlations.push(event.jobId);
  };
  const unsubscribe = runtime.subscribe(eventType, observer);
  const job = await runtime.executePlan(plan);
  unsubscribe();
  unsubscribeLifecycle();
  if (job.status !== 'completed') {
    throw new Error(`Unexpected status: ${job.status}: ${job.error ?? 'unknown error'}`);
  }
  const filter: JobListFilter = { status: 'completed', capability: capability.name };
  if (!(await runtime.listJobs(filter)).some(item => item.id === job.id)) {
    throw new Error('Public Job filtering failed');
  }
  const jobEvent: JobEventType = 'job.completed';
  if (eventType !== jobEvent || correlations.length !== 1 || correlations[0] !== job.id) {
    throw new Error('Public event correlation failed');
  }
  if (lifecycle.length !== 1 || lifecycle[0].jobId !== job.id || !lifecycle[0].submissionId) {
    throw new Error('Public lifecycle correlation failed');
  }
  const controller = new AbortController();
  controller.abort();
  const executionOptions: ExecutePlanOptions = { signal: controller.signal, timeoutMs: 1000 };
  const runOptions: RunJobOptions = executionOptions;
  const stopped = await runtime.executePlan(plan, runOptions);
  if (stopped.status !== 'failed' || stopped.error !== 'Execution cancelled') {
    throw new Error('Public cooperative cancellation failed');
  }
}
