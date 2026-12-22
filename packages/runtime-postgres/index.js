'use strict';

function requiredText(value, name, max = 256) {
  if (typeof value !== 'string' || !value || value.length > max) throw new Error(`Invalid PostgreSQL ${name}`);
  return value;
}
function json(value, name, max = 1_048_576) {
  let text;
  try { text = JSON.stringify(value); } catch { throw new Error(`Invalid ${name}`); }
  if (typeof text !== 'string' || Buffer.byteLength(text) > max) throw new Error(`${name} exceeds byte limit`);
  return text;
}
function id(value, name = 'identifier') { return requiredText(value, name, 256); }
function expiry(value) {
  const text = requiredText(value, 'approval expiry');
  if (!Number.isFinite(Date.parse(text))) throw new Error('Invalid approval expiry');
  return text;
}

const MIGRATION = `
CREATE TABLE IF NOT EXISTS veil_runtime_jobs (
  job_id TEXT PRIMARY KEY, data JSONB NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS veil_runtime_transitions (
  job_id TEXT NOT NULL, sequence BIGINT NOT NULL, data JSONB NOT NULL,
  PRIMARY KEY (job_id, sequence), FOREIGN KEY (job_id) REFERENCES veil_runtime_jobs(job_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS veil_runtime_approvals (
  approval_id TEXT PRIMARY KEY, operation_digest TEXT NOT NULL, job_id TEXT NOT NULL,
  caller_subject TEXT NOT NULL, policy_digest TEXT NOT NULL, expires_at TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('usable', 'consumed', 'expired', 'revoked', 'superseded', 'invalidated')),
  data JSONB NOT NULL
);
CREATE TABLE IF NOT EXISTS veil_runtime_evidence (
  job_id TEXT NOT NULL, sequence BIGINT NOT NULL, record_digest TEXT NOT NULL, predecessor_digest TEXT,
  data JSONB NOT NULL, PRIMARY KEY (job_id, sequence), FOREIGN KEY (job_id) REFERENCES veil_runtime_jobs(job_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS veil_runtime_recovery (
  job_id TEXT PRIMARY KEY, data JSONB NOT NULL, recorded_at TEXT NOT NULL
);`;

function createPostgresPersistence(options) {
  if (!options || typeof options !== 'object') throw new Error('PostgreSQL persistence options are required');
  requiredText(options.host, 'host');
  if (!Number.isSafeInteger(options.port) || options.port < 1 || options.port > 65535) throw new Error('Invalid PostgreSQL port');
  requiredText(options.database, 'database'); requiredText(options.user, 'user');
  if (typeof options.password !== 'string') throw new Error('PostgreSQL password must be an explicit string');
  const password = () => options.password;
  const timeoutMs = options.timeoutMs ?? 10000;
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 120000) throw new Error('Invalid PostgreSQL timeout');
  const maxConnections = options.maxConnections ?? 8;
  if (!Number.isSafeInteger(maxConnections) || maxConnections < 1 || maxConnections > 64) throw new Error('Invalid PostgreSQL connection limit');
  const Pool = options.poolFactory ?? (() => {
    try { return require('pg').Pool; } catch { throw new Error('The PostgreSQL driver is not installed'); }
  })();
  const pool = new Pool({ host: options.host, port: options.port, database: options.database, user: options.user,
    password, ssl: options.ssl === true, application_name: 'veil-runtime-postgres', client_encoding: 'UTF8',
    max: maxConnections, connectionTimeoutMillis: timeoutMs, idleTimeoutMillis: timeoutMs,
    statement_timeout: timeoutMs, query_timeout: timeoutMs });
  const withClient = async operation => {
    const client = await pool.connect();
    try { return await operation(client); } finally { client.release(); }
  };
  const query = (text, values) => pool.query(text, values);
  return Object.freeze({
    async migrate() { await query(MIGRATION, []); return { schema: 'runtime-foundations-v1' }; },
    async putJob(job) {
      const jobId = id(job?.id, 'job id'); const data = json(job, 'job');
      const createdAt = requiredText(job.createdAt, 'created timestamp'); const updatedAt = requiredText(job.updatedAt, 'updated timestamp');
      await query(`INSERT INTO veil_runtime_jobs (job_id, data, created_at, updated_at) VALUES ($1, $2::jsonb, $3, $4)
        ON CONFLICT (job_id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`, [jobId, data, createdAt, updatedAt]);
      return job;
    },
    async getJob(jobId) {
      const result = await query('SELECT data FROM veil_runtime_jobs WHERE job_id = $1', [id(jobId, 'job id')]);
      return result.rows[0]?.data;
    },
    async listJobs(limit = 100) {
      if (!Number.isSafeInteger(limit) || limit < 1 || limit > 1000) throw new Error('Invalid PostgreSQL job limit');
      const result = await query('SELECT data FROM veil_runtime_jobs ORDER BY created_at DESC LIMIT $1', [limit]);
      return result.rows.map(row => row.data);
    },
    async appendTransition(jobId, sequence, transition) {
      if (!Number.isSafeInteger(sequence) || sequence < 0) throw new Error('Invalid transition sequence');
      const data = json(transition, 'transition');
      await query('INSERT INTO veil_runtime_transitions (job_id, sequence, data) VALUES ($1, $2, $3::jsonb)', [id(jobId, 'job id'), sequence, data]);
    },
    async putApproval(approval) {
      const approvalId = id(approval?.approvalId, 'approval id');
      const state = requiredText(approval.state, 'approval state');
      if (!['usable', 'consumed', 'expired', 'revoked', 'superseded', 'invalidated'].includes(state)) throw new Error('Invalid approval state');
      const values = [approvalId, requiredText(approval.operationDigest, 'operation digest'), id(approval.jobId, 'job id'),
        requiredText(approval.callerSubject, 'caller subject'), requiredText(approval.policyDigest, 'policy digest'),
        expiry(approval.expiresAt), state, json(approval, 'approval')];
      const written = await query(`INSERT INTO veil_runtime_approvals
        (approval_id, operation_digest, job_id, caller_subject, policy_digest, expires_at, state, data)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb)
        ON CONFLICT (approval_id) DO UPDATE SET data = EXCLUDED.data, state = EXCLUDED.state
        WHERE veil_runtime_approvals.state = 'usable'
        RETURNING approval_id`, values);
      if (written.rowCount !== 1) throw new Error('Approval is not usable');
    },
    async getApproval(approvalId) {
      const result = await query(`SELECT jsonb_set(data, '{state}', to_jsonb(state), true) AS data
        FROM veil_runtime_approvals WHERE approval_id = $1`, [id(approvalId, 'approval id')]);
      return result.rows[0]?.data;
    },
    async consumeApproval(approvalId, operationDigest, callerSubject, policyDigest) {
      const result = await withClient(async client => {
        await client.query('BEGIN');
        try {
          // Acquire the row lock before evaluating wall-clock expiry. A waiting
          // UPDATE can otherwise keep a timestamp sampled before the wait.
          await client.query('SELECT approval_id FROM veil_runtime_approvals WHERE approval_id = $1 FOR UPDATE',
            [id(approvalId, 'approval id')]);
          const consumed = await client.query(`UPDATE veil_runtime_approvals
            SET state = 'consumed',
                data = jsonb_set(jsonb_set(data, '{state}', '"consumed"'::jsonb, true),
                  '{consumedAt}', to_jsonb(clock_timestamp()::text), true)
            WHERE approval_id = $1 AND operation_digest = $2 AND caller_subject = $3 AND policy_digest = $4
              AND state = 'usable' AND expires_at::timestamptz > clock_timestamp()
            RETURNING data`, [id(approvalId, 'approval id'), requiredText(operationDigest, 'operation digest'),
              requiredText(callerSubject, 'caller subject'), requiredText(policyDigest, 'policy digest')]);
          await client.query('COMMIT');
          return consumed.rows[0]?.data;
        } catch (error) { await client.query('ROLLBACK'); throw error; }
      });
      return result;
    },
    async appendEvidence(jobId, record) {
      if (!record || typeof record !== 'object' || !Number.isSafeInteger(record.sequence) || record.sequence < 0) throw new Error('Invalid evidence sequence');
      if (typeof record.recordHash !== 'string' || !/^[0-9a-f]{64}$/.test(record.recordHash)) {
        throw new Error('Evidence recordHash must be the canonical chain hash');
      }
      if (!(record.predecessorHash === null || (typeof record.predecessorHash === 'string' && /^[0-9a-f]{64}$/.test(record.predecessorHash)))) {
        throw new Error('Evidence predecessorHash must be the canonical predecessor hash or null');
      }
      const recordData = json(record, 'evidence record');
      await query(`INSERT INTO veil_runtime_evidence
        (job_id, sequence, record_digest, predecessor_digest, data) VALUES ($1,$2,$3,$4,$5::jsonb)`,
        [id(jobId, 'job id'), record.sequence, record.recordHash, record.predecessorHash, recordData]);
      return record.recordHash;
    },
    async readEvidence(jobId, after = -1, limit = 100) {
      if (!Number.isSafeInteger(after) || after < -1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 1000) throw new Error('Invalid evidence page');
      const result = await query(`SELECT data FROM veil_runtime_evidence WHERE job_id = $1 AND sequence > $2
        ORDER BY sequence ASC LIMIT $3`, [id(jobId, 'job id'), after, limit]);
      return result.rows.map(row => row.data);
    },
    async recordRecovery(jobId, recovery) {
      const data = json(recovery, 'recovery record');
      await query(`INSERT INTO veil_runtime_recovery (job_id, data, recorded_at) VALUES ($1,$2::jsonb,CURRENT_TIMESTAMP::text)
        ON CONFLICT (job_id) DO UPDATE SET data = EXCLUDED.data, recorded_at = EXCLUDED.recorded_at`, [id(jobId, 'job id'), data]);
    },
    async close() { await pool.end(); },
  });
}

function createPostgresApprovalStore(persistence) {
  if (!persistence || typeof persistence.putApproval !== 'function' || typeof persistence.getApproval !== 'function' ||
      typeof persistence.consumeApproval !== 'function') throw new Error('PostgreSQL persistence approval operations are required');
  return Object.freeze({
    async create(record) { await persistence.putApproval(record); return record; },
    async get(approvalId) { return persistence.getApproval(approvalId); },
    async update(record) { await persistence.putApproval(record); return record; },
    async consume(input) {
      return persistence.consumeApproval(input.approvalId, input.operationDigest, input.callerSubject, input.policyDigest);
    },
  });
}

module.exports = { createPostgresPersistence, createPostgresApprovalStore, POSTGRES_MIGRATION: MIGRATION };
