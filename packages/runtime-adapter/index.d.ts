import type {
  ExecutePlanOptions,
  ExecutionPlan,
  Job,
  JobListFilter,
  OperatorRuntime,
  RunJobOptions,
} from '@veil-runtime/core';

export interface RuntimeAdapter {
  submit(plan: ExecutionPlan, options?: ExecutePlanOptions): Promise<Job>;
  run(goal: string, options?: RunJobOptions): Promise<Job>;
  getJob(id: string): Promise<Job | undefined>;
  listJobs(filter?: JobListFilter): Promise<Job[]>;
  listCapabilities(): ReturnType<OperatorRuntime['listCapabilities']>;
  listPlanners(): ReturnType<OperatorRuntime['listPlanners']>;
}

export declare function createRuntimeAdapter(runtime: OperatorRuntime): RuntimeAdapter;
