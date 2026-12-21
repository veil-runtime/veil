'use strict';

const crypto = require('node:crypto');

function canonical(value) {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${canonical(value[key])}`).join(',')}}`;
  }
  throw new Error('Policy input contains unsupported value');
}

function digest(value) {
  return crypto.createHash('sha256').update(canonical(value)).digest('hex');
}

function createPolicyComposer(policies, options = {}) {
  if (!Array.isArray(policies) || policies.length === 0) throw new Error('At least one policy is required');
  const version = options.version ?? '1';
  if (typeof version !== 'string' || !version || version.length > 64) throw new Error('Invalid policy version');
  const ordered = policies.map((policy, index) => {
    if (!policy || typeof policy !== 'object' || typeof policy.id !== 'string' || !policy.id ||
        !Number.isSafeInteger(policy.order) || typeof policy.evaluate !== 'function') {
      throw new Error(`Invalid policy at index ${index}`);
    }
    return Object.freeze({ id: policy.id, order: policy.order, evaluate: policy.evaluate });
  }).sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i - 1].order === ordered[i].order && ordered[i - 1].id === ordered[i].id) throw new Error('Duplicate policy id and order');
  }
  const policyDigest = digest({ version, policies: ordered.map(policy => ({ id: policy.id, order: policy.order })) });

  return Object.freeze({
    version,
    digest: policyDigest,
    async evaluate(input) {
      if (!input || typeof input !== 'object' || Array.isArray(input)) return {
        decision: 'deny', reason: 'Invalid policy input', policyVersion: version, policyDigest,
      };
      const decisions = [];
      for (const policy of ordered) {
        let result;
        try { result = await policy.evaluate(input); }
        catch { result = { decision: 'deny', reason: `Policy unavailable: ${policy.id}` }; }
        if (!result || typeof result !== 'object' || (result.decision !== 'allow' && result.decision !== 'deny')) {
          result = { decision: 'deny', reason: `Policy returned an invalid decision: ${policy.id}` };
        }
        decisions.push({ policy: policy.id, decision: result.decision, ...(typeof result.reason === 'string' ? { reason: result.reason } : {}) });
      }
      const denied = decisions.filter(item => item.decision === 'deny');
      return {
        decision: denied.length ? 'deny' : 'allow',
        policyVersion: version,
        policyDigest,
        decisions,
        ...(denied.length ? { reason: denied.map(item => item.reason || `Denied by ${item.policy}`).join('; ') } : {}),
      };
    },
  });
}

module.exports = { createPolicyComposer, canonicalPolicyInput: canonical, policyDigest: digest };
