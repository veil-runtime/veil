'use strict';

const { randomUUID } = require('node:crypto');

function text(value, name, max = 256) {
  if (typeof value !== 'string' || !value || value.length > max) throw new Error(`Invalid approval ${name}`);
  return value;
}
function expiry(value) {
  const parsed = Date.parse(text(value, 'expiry', 64));
  if (!Number.isFinite(parsed) || parsed <= Date.now()) throw new Error('Approval expiry must be in the future');
  return new Date(parsed).toISOString();
}
function caller(value, name) {
  if (!value || typeof value !== 'object' || typeof value.subject !== 'string' || !value.subject) throw new Error(`Authenticated ${name} is required`);
  return Object.freeze({ subject: text(value.subject, `${name} subject`), ...(value.metadata ? { metadata: Object.freeze({ ...value.metadata }) } : {}) });
}

function createMemoryApprovalStore() {
  const approvals = new Map();
  return Object.freeze({
    async create(record) { if (approvals.has(record.approvalId)) throw new Error('Approval already exists'); approvals.set(record.approvalId, { ...record }); return record; },
    async get(approvalId) { const item = approvals.get(approvalId); return item && { ...item }; },
    async update(record) {
      const current = approvals.get(record.approvalId);
      if (!current) throw new Error('Approval not found');
      if (current.state !== 'usable') throw new Error('Approval is not usable');
      approvals.set(record.approvalId, { ...record });
      return record;
    },
    async consume(input) {
      const item = approvals.get(input.approvalId);
      if (!item || item.state !== 'usable' || Date.parse(item.expiresAt) <= Date.now()) return undefined;
      if (item.operationDigest !== input.operationDigest || item.callerSubject !== input.callerSubject ||
          item.policyDigest !== input.policyDigest) return undefined;
      const consumed = { ...item, state: 'consumed', consumedAt: new Date().toISOString() };
      approvals.set(input.approvalId, consumed);
      return { ...consumed };
    },
    async list() { return [...approvals.values()].map(item => ({ ...item })); },
  });
}

function createApprovalManager(options) {
  if (!options || !options.store || typeof options.store.create !== 'function' || typeof options.store.get !== 'function' ||
      typeof options.store.update !== 'function') throw new Error('A durable approval store is required');
  if (typeof options.authorizeApprover !== 'function') throw new Error('Approver authorization is required');
  if (!options.policy || typeof options.policy.evaluate !== 'function') throw new Error('Current policy evaluator is required');
  const locks = new Map();
  async function locked(approvalId, work) {
    const previous = locks.get(approvalId) ?? Promise.resolve();
    let release;
    const current = new Promise(resolve => { release = resolve; });
    locks.set(approvalId, current);
    await previous;
    try { return await work(); } finally { release(); if (locks.get(approvalId) === current) locks.delete(approvalId); }
  }
  async function lockedMany(ids, work) {
    const ordered = [...new Set(ids)].sort();
    const acquire = index => index === ordered.length ? work() : locked(ordered[index], () => acquire(index + 1));
    return acquire(0);
  }
  async function authorizeActor(actor, action, record) {
    const authenticated = caller(actor, `${action} actor`);
    let authorized;
    try {
      authorized = await options.authorizeApprover({
        approver: authenticated, actor: authenticated, action, risk: record.risk, operation: record,
      });
    } catch { throw new Error('Approver authorization failed'); }
    if (!authorized || authorized.decision !== 'allow') throw new Error('Approver is not authorized');
    return authenticated;
  }
  return Object.freeze({
    async issue(input) {
      if (!input || typeof input !== 'object') throw new Error('Approval request is required');
      const approver = caller(input.approver, 'approver');
      const targetCaller = caller(input.caller, 'caller');
      const approvalId = randomUUID();
      const record = {
        approvalId,
        state: 'issued',
        approverSubject: approver.subject,
        approverMetadata: approver.metadata,
        jobId: text(input.jobId, 'job id'), stepId: text(input.stepId, 'step id'),
        operationDigest: text(input.operationDigest, 'operation digest', 128),
        capability: text(input.capability, 'capability'), risk: text(input.risk, 'risk', 32),
        callerSubject: targetCaller.subject, callerMetadata: targetCaller.metadata,
        policyDigest: text(input.policyDigest, 'policy digest', 128), expiresAt: expiry(input.expiresAt),
      };
      let authorized;
      try { authorized = await options.authorizeApprover({ approver, risk: record.risk, operation: record }); }
      catch { throw new Error('Approver authorization failed'); }
      if (!authorized || authorized.decision !== 'allow') throw new Error('Approver is not authorized');
      let current;
      try { current = await options.policy.evaluate({ approval: record, caller: targetCaller, job: { id: record.jobId, stepId: record.stepId }, capability: { name: record.capability, risk: record.risk } }); }
      catch { throw new Error('Current policy unavailable'); }
      if (!current || current.decision !== 'allow' || current.policyDigest !== record.policyDigest) throw new Error('Approval policy is not current');
      record.state = 'usable';
      return options.store.create(record);
    },
    async consume(input) {
      if (!input || typeof input !== 'object') throw new Error('Approval consumption request is required');
      const approvalId = text(input.approvalId, 'approval id');
      return locked(approvalId, async () => {
        const record = await options.store.get(approvalId);
        if (!record || record.state !== 'usable' || Date.parse(record.expiresAt) <= Date.now()) throw new Error('Approval is not usable');
        const targetCaller = caller(input.caller, 'caller');
        if (record.jobId !== text(input.jobId, 'job id') || record.stepId !== text(input.stepId, 'step id') ||
            record.operationDigest !== text(input.operationDigest, 'operation digest', 128) || record.callerSubject !== targetCaller.subject ||
            record.policyDigest !== text(input.policyDigest, 'policy digest', 128)) throw new Error('Approval binding mismatch');
        let current;
        try { current = await options.policy.evaluate({ approval: record, caller: targetCaller, job: { id: record.jobId, stepId: record.stepId }, capability: { name: record.capability, risk: record.risk } }); }
        catch { throw new Error('Current policy unavailable'); }
        if (!current || current.decision !== 'allow' || current.policyDigest !== record.policyDigest) throw new Error('Approval is not authorized by current policy');
        const latest = await options.store.get(approvalId);
        if (!latest || latest.state !== 'usable' || Date.parse(latest.expiresAt) <= Date.now()) throw new Error('Approval is not usable');
        const consumed = typeof options.store.consume === 'function'
          ? await options.store.consume({ approvalId, operationDigest: latest.operationDigest, callerSubject: latest.callerSubject, policyDigest: latest.policyDigest })
          : await options.store.update({ ...latest, state: 'consumed', consumedAt: new Date().toISOString() });
        if (!consumed) throw new Error('Approval is not usable');
        return Object.freeze({ approvalId, jobId: record.jobId, stepId: record.stepId, operationDigest: record.operationDigest, policyDigest: record.policyDigest, consumedAt: consumed.consumedAt ?? new Date().toISOString() });
      });
    },
    async revoke(approvalId, actor) {
      const id = text(approvalId, 'approval id');
      return locked(id, async () => {
        const record = await options.store.get(id);
        if (!record || record.state !== 'usable') throw new Error('Approval is not usable');
        await authorizeActor(actor, 'revoke', record);
        const latest = await options.store.get(id);
        if (!latest || latest.state !== 'usable') throw new Error('Approval is not usable');
        return options.store.update({ ...latest, state: 'revoked', revokedAt: new Date().toISOString() });
      });
    },
    async supersede(approvalId, replacementId, actor) {
      const id = text(approvalId, 'approval id'); const replacement = text(replacementId, 'replacement approval id');
      if (id === replacement) throw new Error('Replacement approval must be distinct');
      return lockedMany([id, replacement], async () => {
        const record = await options.store.get(id);
        if (!record || record.state !== 'usable' || Date.parse(record.expiresAt) <= Date.now()) throw new Error('Approval is not usable');
        await authorizeActor(actor, 'supersede', record);
        const next = await options.store.get(replacement);
        if (!next || next.state !== 'usable' || Date.parse(next.expiresAt) <= Date.now()) throw new Error('Replacement approval is not usable');
        if (next.jobId !== record.jobId || next.stepId !== record.stepId || next.operationDigest !== record.operationDigest ||
            next.callerSubject !== record.callerSubject || next.policyDigest !== record.policyDigest ||
            next.capability !== record.capability) throw new Error('Replacement approval binding mismatch');
        const latest = await options.store.get(id);
        if (!latest || latest.state !== 'usable') throw new Error('Approval is not usable');
        return options.store.update({ ...latest, state: 'superseded', supersededBy: replacement });
      });
    },
  });
}

module.exports = { createApprovalManager, createMemoryApprovalStore };
