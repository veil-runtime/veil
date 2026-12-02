import { OperatorRuntime, type OperatorRuntimeOptions, type ExecutionPlan, type Job } from '@veil-runtime/core';

const options: OperatorRuntimeOptions = { planVersions: ['1.0', '2.0'], maxActiveExecutions: 1 };
const runtime: OperatorRuntime = new OperatorRuntime(options);
const plan: ExecutionPlan = { version: '2.0', steps: [{ id: 'read', capability: 'fixture' }] };
const submit: Promise<Job> = runtime.executePlan(plan, { timeoutMs: 1000 });
void submit;
