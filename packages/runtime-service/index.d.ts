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
  readEvidence(request: { id: string; after?: number; limit?: number }): Promise<{ records: readonly unknown[]; truncated: boolean; nextAfter: number }>;
  hashRequest(request: unknown): string;
}
export declare function createRuntimeHttpServer(options: {
  service: RuntimeService; maxBodyBytes?: number;
  tls?: { key: string | Buffer; cert: string | Buffer; [key: string]: unknown };
}): import('node:http').Server;
export declare class ServiceError extends Error { readonly code: string; readonly status: number; }
export declare function createRuntimeService(options: {
  adapter: RuntimeAdapterLike;
  authenticate(request: unknown): ServiceCaller | Promise<ServiceCaller>;
  policy: PolicyComposer;
  evidence?: { read(jobId: string, after: number, limit: number): Promise<readonly unknown[]> };
  maxSteps?: number;
  maxActiveRequests?: number;
  maxRequestBytes?: number;
  rateWindowMs?: number;
  maxRequestsPerWindow?: number;
}): RuntimeService;
