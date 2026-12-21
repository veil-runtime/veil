'use strict';

const crypto = require('node:crypto');

class ServiceError extends Error {
  constructor(code, status = 400) {
    super(code);
    this.code = code;
    this.status = status;
  }
}

function safeCaller(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      typeof value.subject !== 'string' || !value.subject || value.subject.length > 256) {
    throw new ServiceError('AUTHENTICATION_REQUIRED', 401);
  }
  const scopes = value.scopes;
  if (scopes !== undefined && (!Array.isArray(scopes) || scopes.some(item => typeof item !== 'string' || item.length > 256))) {
    throw new ServiceError('AUTHENTICATION_REQUIRED', 401);
  }
  return Object.freeze({
    subject: value.subject,
    ...(scopes ? { scopes: Object.freeze([...scopes]) } : {}),
    ...(value.metadata && typeof value.metadata === 'object' && !Array.isArray(value.metadata)
      ? { metadata: Object.freeze({ ...value.metadata }) } : {}),
  });
}
function projectJob(job) {
  if (!job || typeof job !== 'object') return job;
  return {
    id: job.id, goal: job.goal, planner: job.planner, idempotencyKey: job.idempotencyKey,
    status: job.status, outcome: job.outcome, createdAt: job.createdAt, updatedAt: job.updatedAt,
    startedAt: job.startedAt, completedAt: job.completedAt, result: job.result,
    error: job.error ? 'EXECUTION_FAILED' : undefined,
    steps: Array.isArray(job.steps) ? job.steps.map(step => ({
      id: step.id, capability: step.capability, capabilityVersion: step.capabilityVersion,
      status: step.status, createdAt: step.createdAt, startedAt: step.startedAt, completedAt: step.completedAt,
      result: step.result, error: step.error ? 'STEP_FAILED' : undefined,
    })) : [],
    events: Array.isArray(job.events) ? job.events.map(event => ({ type: event.type, timestamp: event.timestamp, jobId: event.jobId, stepId: event.stepId })) : [],
  };
}

function createRuntimeService(options) {
  if (!options || !options.adapter || typeof options.adapter.submit !== 'function' ||
      typeof options.adapter.getJob !== 'function' || typeof options.adapter.listJobs !== 'function') {
    throw new Error('A runtime adapter is required');
  }
  if (typeof options.authenticate !== 'function') throw new Error('An authenticator is required');
  const maxSteps = options.maxSteps ?? 64;
  const maxActiveRequests = options.maxActiveRequests ?? 32;
  const maxRequestBytes = options.maxRequestBytes ?? 1_048_576;
  const rateWindowMs = options.rateWindowMs ?? 60_000;
  const maxRequestsPerWindow = options.maxRequestsPerWindow ?? 60;
  for (const value of [maxSteps, maxActiveRequests, maxRequestBytes]) {
    if (!Number.isSafeInteger(value) || value < 1) throw new Error('Invalid service limits');
  }
  if (!Number.isSafeInteger(rateWindowMs) || rateWindowMs < 1 || !Number.isSafeInteger(maxRequestsPerWindow) || maxRequestsPerWindow < 1) throw new Error('Invalid service rate limits');
  const policy = options.policy;
  if (!policy || typeof policy.evaluate !== 'function') throw new Error('A policy composer is required');
  const active = new Map();
  const ownership = new Map();
  const requestTimes = new Map();

  async function authenticate(request) {
    let caller;
    try { caller = safeCaller(await options.authenticate(request)); }
    catch (error) { if (error instanceof ServiceError) throw error; throw new ServiceError('AUTHENTICATION_REQUIRED', 401); }
    return caller;
  }

  function boundedRequest(request) {
    if (!request || typeof request !== 'object' || Array.isArray(request) ||
        typeof request.requestId !== 'string' || !request.requestId || request.requestId.length > 256 ||
        !request.plan || typeof request.plan !== 'object' || Array.isArray(request.plan)) {
      throw new ServiceError('INVALID_REQUEST', 400);
    }
    if (Object.hasOwn(request, 'caller') || Object.hasOwn(request.plan, 'caller') || Object.hasOwn(request.plan, 'approved')) {
      throw new ServiceError('UNTRUSTED_AUTHORITY_FIELD', 400);
    }
    if (!Array.isArray(request.plan.steps) || request.plan.steps.length < 1 || request.plan.steps.length > maxSteps) {
      throw new ServiceError('REQUEST_LIMIT_EXCEEDED', 413);
    }
    let bytes;
    try { bytes = Buffer.byteLength(JSON.stringify(request.plan)); } catch { throw new ServiceError('INVALID_REQUEST', 400); }
    if (bytes > maxRequestBytes) throw new ServiceError('REQUEST_LIMIT_EXCEEDED', 413);
    if (request.timeoutMs !== undefined && (!Number.isSafeInteger(request.timeoutMs) || request.timeoutMs < 0 || request.timeoutMs > 2_147_483_647)) {
      throw new ServiceError('INVALID_REQUEST', 400);
    }
    return request;
  }

  function visible(caller, jobId) {
    const owner = ownership.get(jobId);
    return owner && owner.subject === caller.subject &&
      JSON.stringify(owner.deployment ?? null) === JSON.stringify(caller.metadata?.deployment ?? null);
  }

  return Object.freeze({
    async submit(request) {
      boundedRequest(request);
      if (active.size >= maxActiveRequests) throw new ServiceError('SERVICE_CAPACITY_EXCEEDED', 429);
      const caller = await authenticate(request);
      const now = Date.now();
      const times = (requestTimes.get(caller.subject) ?? []).filter(time => now - time < rateWindowMs);
      if (times.length >= maxRequestsPerWindow) throw new ServiceError('RATE_LIMIT_EXCEEDED', 429);
      times.push(now); requestTimes.set(caller.subject, times);
      const deployment = caller.metadata?.deployment;
      const requestKey = request.requestId;
      if (active.has(requestKey)) throw new ServiceError('DUPLICATE_REQUEST', 409);
      let policyResult;
      try {
        policyResult = await policy.evaluate({
          caller, job: { requestId: requestKey }, capability: { plan: request.plan },
          resource: { timeoutMs: request.timeoutMs },
          ...(deployment ? { deployment } : {}),
        });
      } catch {
        throw new ServiceError('POLICY_UNAVAILABLE', 503);
      }
      if (!policyResult || policyResult.decision !== 'allow') throw new ServiceError('POLICY_DENIED', 403);
      const controller = new AbortController();
      active.set(requestKey, { caller, controller });
      try {
        const job = await options.adapter.submit(request.plan, {
          caller,
          signal: controller.signal,
          ...(request.timeoutMs === undefined ? {} : { timeoutMs: request.timeoutMs }),
          ...(request.idempotencyKey === undefined ? {} : { idempotencyKey: request.idempotencyKey }),
        });
        ownership.set(job.id, { subject: caller.subject, deployment });
        return projectJob(job);
      } catch (error) {
        if (error instanceof ServiceError) throw error;
        throw new ServiceError(controller.signal.aborted ? 'REQUEST_CANCELLED' : 'EXECUTION_REJECTED', controller.signal.aborted ? 409 : 400);
      } finally { active.delete(requestKey); }
    },
    async getJob(request) {
      const caller = await authenticate(request);
      if (!request || typeof request.id !== 'string' || !request.id) throw new ServiceError('INVALID_REQUEST', 400);
      if (!visible(caller, request.id)) throw new ServiceError('NOT_FOUND', 404);
      let job;
      try { job = await options.adapter.getJob(request.id); }
      catch { throw new ServiceError('STORAGE_UNAVAILABLE', 503); }
      return job && visible(caller, job.id) ? projectJob(job) : undefined;
    },
    async listJobs(request) {
      const caller = await authenticate(request);
      let jobs;
      try { jobs = await options.adapter.listJobs(request?.filter); }
      catch { throw new ServiceError('STORAGE_UNAVAILABLE', 503); }
      return jobs.filter(job => visible(caller, job.id)).map(projectJob);
    },
    async cancel(request) {
      const caller = await authenticate(request);
      if (!request || typeof request.requestId !== 'string' || !request.requestId) throw new ServiceError('INVALID_REQUEST', 400);
      const entry = active.get(request.requestId);
      if (!entry || entry.caller.subject !== caller.subject) throw new ServiceError('NOT_FOUND', 404);
      entry.controller.abort(new Error('Execution cancelled'));
      return { requestId: request.requestId, cancelled: true };
    },
    hashRequest(request) {
      return crypto.createHash('sha256').update(JSON.stringify(request)).digest('hex');
    },
  });
}

module.exports = { createRuntimeService, ServiceError };
