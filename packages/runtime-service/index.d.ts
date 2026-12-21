import type { ExecutePlanOptions, ExecutionPlan, Job, JobListFilter } from '@veil-runtime/core';
import type { PolicyComposer } from '@veil-runtime/runtime-policy';
export interface RuntimeAdapterLike {
  submit(plan: ExecutionPlan, options?: ExecutePlanOptions): Promise<Job>;
  getJob(id: string): Promise<Job | undefined>;
  listJobs(filter?: JobListFilter): Promise<Job[]>;
}
export interface ServiceRequest { requestId: string; plan: ExecutionPlan; timeoutMs?: number; idempotencyKey?: string; }
export interface ServiceCaller { subject: string; scopes?: readonly string[]; metadata?: Readonly<Record<string, unknown>>; }
export interface RuntimeService {
  submit(request: ServiceRequest): Promise<Job>;
  getJob(request: { id: string }): Promise<Job | undefined>;
  listJobs(request?: { filter?: JobListFilter }): Promise<Job[]>;
  cancel(request: { requestId: string }): Promise<{ requestId: string; cancelled: true }>;
  hashRequest(request: unknown): string;
}
export declare class ServiceError extends Error { readonly code: string; readonly status: number; }
export declare function createRuntimeService(options: {
  adapter: RuntimeAdapterLike;
  authenticate(request: unknown): ServiceCaller | Promise<ServiceCaller>;
  policy: PolicyComposer;
  maxSteps?: number;
  maxActiveRequests?: number;
  maxRequestBytes?: number;
  rateWindowMs?: number;
  maxRequestsPerWindow?: number;
}): RuntimeService;
