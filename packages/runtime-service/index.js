'use strict';

const crypto = require('node:crypto');
const http = require('node:http');
const https = require('node:https');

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
  const evidence = options.evidence;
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

  function sameDeployment(left, right) {
    return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
  }
  function visible(caller, jobId) {
    const owner = ownership.get(jobId);
    return owner && owner.subject === caller.subject && sameDeployment(owner.deployment, caller.metadata?.deployment);
  }

  return Object.freeze({
    async submit(request) {
      boundedRequest(request);
      const requestKey = request.requestId;
      if (active.size >= maxActiveRequests) throw new ServiceError('SERVICE_CAPACITY_EXCEEDED', 429);
      if (active.has(requestKey)) throw new ServiceError('DUPLICATE_REQUEST', 409);
      const controller = new AbortController();
      const reservation = { caller: undefined, controller };
      active.set(requestKey, reservation);
      try {
        const caller = await authenticate(request);
        reservation.caller = caller;
        const now = Date.now();
        const times = (requestTimes.get(caller.subject) ?? []).filter(time => now - time < rateWindowMs);
        if (times.length >= maxRequestsPerWindow) throw new ServiceError('RATE_LIMIT_EXCEEDED', 429);
        times.push(now); requestTimes.set(caller.subject, times);
        const deployment = caller.metadata?.deployment;
        let policyResult;
        try {
          policyResult = await policy.evaluate({
            caller, job: { requestId: requestKey }, capability: { plan: request.plan },
            resource: { timeoutMs: request.timeoutMs },
            ...(request.approvalReference ? { approval: { reference: request.approvalReference } } : {}),
            ...(deployment ? { deployment } : {}),
          });
        } catch {
          throw new ServiceError('POLICY_UNAVAILABLE', 503);
        }
        if (!policyResult || policyResult.decision !== 'allow') throw new ServiceError('POLICY_DENIED', 403);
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
      if (!job || !visible(caller, job.id)) throw new ServiceError('NOT_FOUND', 404);
      return projectJob(job);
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
      if (!entry || !entry.caller || entry.caller.subject !== caller.subject ||
          !sameDeployment(entry.caller.metadata?.deployment, caller.metadata?.deployment)) {
        throw new ServiceError('NOT_FOUND', 404);
      }
      entry.controller.abort(new Error('Execution cancelled'));
      return { requestId: request.requestId, cancelled: true };
    },
    async readEvidence(request) {
      const caller = await authenticate(request);
      if (!evidence || typeof evidence.read !== 'function') throw new ServiceError('EVIDENCE_UNAVAILABLE', 503);
      if (!request || typeof request.id !== 'string' || !request.id) throw new ServiceError('INVALID_REQUEST', 400);
      if (!visible(caller, request.id)) throw new ServiceError('NOT_FOUND', 404);
      const after = request.after === undefined ? -1 : Number(request.after);
      const limit = request.limit === undefined ? 100 : Number(request.limit);
      if (!Number.isSafeInteger(after) || after < -1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000) throw new ServiceError('INVALID_REQUEST', 400);
      let records;
      try { records = await evidence.read(request.id, after, limit); }
      catch { throw new ServiceError('EVIDENCE_UNAVAILABLE', 503); }
      return { records, truncated: records.length === limit, nextAfter: records.length ? records.at(-1).sequence : after };
    },
    hashRequest(request) {
      return crypto.createHash('sha256').update(JSON.stringify(request)).digest('hex');
    },
  });
}

function createRuntimeHttpServer(options) {
  if (!options || !options.service || typeof options.service.submit !== 'function' ||
      typeof options.service.getJob !== 'function' || typeof options.service.listJobs !== 'function' ||
      typeof options.service.cancel !== 'function') throw new Error('A runtime service is required');
  const maxBodyBytes = options.maxBodyBytes ?? 1_048_576;
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1 || maxBodyBytes > 16 * 1024 * 1024) throw new Error('Invalid HTTP body limit');
  if (options.tls !== undefined && (!options.tls || typeof options.tls !== 'object' || options.tls.key === undefined || options.tls.cert === undefined)) {
    throw new Error('TLS key and certificate are required');
  }
  const service = options.service;
  const createServer = options.tls === undefined
    ? handler => http.createServer(handler)
    : handler => https.createServer(options.tls, handler);
  const server = createServer(async (request, response) => {
    const send = (status, body) => {
      const encoded = Buffer.from(JSON.stringify(body));
      response.writeHead(status, { 'content-type': 'application/json', 'content-length': encoded.length, 'cache-control': 'no-store' });
      response.end(encoded);
    };
    try {
      const url = new URL(request.url ?? '/', 'http://veil.local');
      const method = request.method ?? 'GET';
      const headers = Object.freeze({ authorization: request.headers.authorization, 'x-request-id': request.headers['x-request-id'] });
      const readBody = async () => {
        const declared = request.headers['content-length'];
        if (declared !== undefined && (!/^\d+$/.test(declared) || Number(declared) > maxBodyBytes)) throw new ServiceError('REQUEST_LIMIT_EXCEEDED', 413);
        const chunks = []; let size = 0;
        for await (const chunk of request) {
          size += chunk.length;
          if (size > maxBodyBytes) throw new ServiceError('REQUEST_LIMIT_EXCEEDED', 413);
          chunks.push(chunk);
        }
        if (size === 0) return {};
        try { const body = JSON.parse(Buffer.concat(chunks).toString('utf8')); return body && typeof body === 'object' && !Array.isArray(body) ? body : (() => { throw new ServiceError('INVALID_REQUEST', 400); })(); }
        catch (error) { if (error instanceof ServiceError) throw error; throw new ServiceError('INVALID_REQUEST', 400); }
      };
      if (method === 'POST' && url.pathname === '/v1/jobs') {
        const body = await readBody();
        return send(201, await service.submit({ ...body, headers }));
      }
      if (method === 'POST' && url.pathname === '/v1/cancel') {
        const body = await readBody();
        return send(200, await service.cancel({ ...body, headers }));
      }
      if (method === 'GET' && url.pathname === '/v1/jobs') {
        return send(200, { jobs: await service.listJobs({ filter: Object.fromEntries(url.searchParams), headers }) });
      }
      const evidenceMatch = /^\/v1\/jobs\/([^/]+)\/evidence$/.exec(url.pathname);
      if (method === 'GET' && evidenceMatch) return send(200, await service.readEvidence({ id: decodeURIComponent(evidenceMatch[1]), after: url.searchParams.get('after') ?? undefined, limit: url.searchParams.get('limit') ?? undefined, headers }));
      const match = /^\/v1\/jobs\/([^/]+)$/.exec(url.pathname);
      if (method === 'GET' && match) {
        const job = await service.getJob({ id: decodeURIComponent(match[1]), headers });
        if (!job) throw new ServiceError('NOT_FOUND', 404);
        return send(200, job);
      }
      return send(404, { error: 'NOT_FOUND' });
    } catch (error) {
      const status = error instanceof ServiceError ? error.status : 500;
      return send(status, { error: error instanceof ServiceError ? error.code : 'SERVICE_UNAVAILABLE' });
    }
  });
  return server;
}

module.exports = { createRuntimeService, createRuntimeHttpServer, ServiceError };
