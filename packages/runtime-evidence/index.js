'use strict';

const crypto = require('node:crypto');

function assertString(value, name, max = 256, allowEmpty = false) {
  if (typeof value !== 'string' || (!allowEmpty && value.length === 0) || value.length > max) throw new Error(`Invalid evidence ${name}`);
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(i + 1);
      if (!(next >= 0xdc00 && next <= 0xdfff)) throw new Error('Evidence contains ill-formed Unicode');
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) throw new Error('Evidence contains ill-formed Unicode');
  }
  return value;
}

function canonical(value) {
  if (value === null || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'string') return JSON.stringify(assertString(value, 'string', 1_048_576, true));
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new Error('Evidence contains a non-finite number');
    return Object.is(value, -0) ? '0' : JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(item => canonical(item)).join(',')}]`;
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map(key => `${JSON.stringify(assertString(key, 'key'))}:${canonical(value[key])}`).join(',')}}`;
  }
  throw new Error('Evidence contains an unsupported value');
}
function sha256(bytes) { return crypto.createHash('sha256').update(bytes).digest('hex'); }
function digest(value) { return sha256(Buffer.from(canonical(value), 'utf8')); }

function createEvidenceChain(options) {
  if (!options || typeof options !== 'object') throw new Error('Evidence chain options are required');
  const profile = assertString(options.profile ?? 'veil-evidence-v1', 'profile', 128);
  const jobId = assertString(options.jobId, 'job id');
  const submissionId = assertString(options.submissionId, 'submission id');
  const producer = assertString(options.producer, 'producer');
  const operationDigest = assertString(options.operationDigest, 'operation digest', 128);
  const policyDigest = assertString(options.policyDigest, 'policy digest', 128);
  let nextSequence = 0;
  let predecessorHash = null;
  let closed = false;
  return Object.freeze({
    append(event) {
      if (closed) throw new Error('Evidence chain is closed');
      if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error('Evidence event must be an object');
      const kind = assertString(event.kind, 'event kind', 128);
      const eventTime = assertString(event.eventTime, 'event time', 64);
      if (!Number.isFinite(Date.parse(eventTime))) throw new Error('Invalid evidence event time');
      const payload = event.payload === undefined ? null : event.payload;
      const payloadDigest = digest(payload);
      const terminal = event.terminal === true;
      const completeness = event.completeness ?? (terminal ? 'complete' : 'open');
      if (!['open', 'complete', 'truncated'].includes(completeness) || (terminal !== (completeness !== 'open'))) {
        throw new Error('Invalid evidence completeness state');
      }
      if (completeness === 'truncated') throw new Error('Truncated evidence cannot be appended as complete');
      const record = {
        profile, jobId, submissionId, sequence: nextSequence, kind, eventTime, producer,
        operationDigest, policyDigest, predecessorHash, payloadDigest, payload,
        terminal, completeness,
      };
      const recordHash = sha256(Buffer.from(canonical(record), 'utf8'));
      const output = Object.freeze({ ...record, recordHash });
      nextSequence++;
      predecessorHash = recordHash;
      if (terminal) closed = true;
      return output;
    },
    get head() { return predecessorHash; },
    get length() { return nextSequence; },
  });
}

function verifyEvidence(records, options = {}) {
  const errors = [];
  if (!Array.isArray(records) || records.length === 0) return { valid: false, complete: false, errors: ['Evidence stream is empty'] };
  let predecessor = null;
  let terminalIndex = -1;
  let expectedProfile;
  let expectedIdentity;
  let index = 0;
  for (const record of records) {
    try {
      if (!record || typeof record !== 'object' || Array.isArray(record)) throw new Error('Record is not an object');
      if (record.sequence !== index) throw new Error('Sequence is not contiguous');
      if (expectedProfile === undefined) expectedProfile = record.profile;
      if (record.profile !== expectedProfile) throw new Error('Profile changed');
      const identity = [record.jobId, record.submissionId, record.producer, record.operationDigest, record.policyDigest];
      if (identity.some(value => typeof value !== 'string' || value.length === 0)) throw new Error('Chain identity is incomplete');
      if (expectedIdentity === undefined) expectedIdentity = identity.join('\0');
      if (identity.join('\0') !== expectedIdentity) throw new Error('Chain identity changed');
      if (record.predecessorHash !== predecessor) throw new Error('Predecessor hash mismatch');
      if (typeof record.payloadDigest !== 'string' || digest(record.payload) !== record.payloadDigest) throw new Error('Payload digest mismatch');
      const { recordHash, ...unsigned } = record;
      if (typeof recordHash !== 'string' || sha256(Buffer.from(canonical(unsigned), 'utf8')) !== recordHash) throw new Error('Record hash mismatch');
      if (record.terminal === true) {
        if (record.completeness !== 'complete') throw new Error('Terminal record is not complete');
        if (terminalIndex !== -1) throw new Error('Duplicate terminal record');
        terminalIndex = index;
      } else if (record.completeness !== 'open') throw new Error('Non-terminal record has invalid completeness');
      predecessor = recordHash;
    } catch (error) { errors.push(`record ${index}: ${error instanceof Error ? error.message : 'invalid record'}`); }
    index++;
  }
  if (terminalIndex !== -1 && terminalIndex !== records.length - 1) errors.push('Terminal record is not the final record');
  if (terminalIndex === -1) errors.push('Missing terminal record');
  if (options.expectedHead !== undefined && options.expectedHead !== predecessor) errors.push('Unexpected chain head');
  if (options.expectedOutcome !== undefined && records.at(-1)?.payload?.outcome !== options.expectedOutcome) errors.push('Unexpected terminal outcome');
  const valid = errors.length === 0;
  return { valid, complete: valid && terminalIndex === records.length - 1, errors, head: predecessor, profile: expectedProfile };
}

module.exports = { canonicalEvidence: canonical, evidenceDigest: digest, createEvidenceChain, verifyEvidence };
