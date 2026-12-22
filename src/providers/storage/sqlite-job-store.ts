import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';

import Database from 'better-sqlite3';

import { Job } from '../../runtime/jobs/job.js';
import { JobListFilter, JobStore } from '../../runtime/jobs/job-store.js';
import { DuplicateExecutionError } from '../../runtime/jobs/durable-execution-store.js';
import type { DurableExecutionStore, EffectDeclaration, RecoveryRecord } from '../../runtime/jobs/durable-execution-store.js';

export class SQLiteJobStore implements JobStore {
  private readonly db: Database.Database;

  constructor(path = './data/operator.db') {
    let database: Database.Database | undefined;
    try {
      // Preserve SQLite's in-memory and temporary-database path forms.
      if (path !== ':memory:' && path !== '') {
        mkdirSync(dirname(resolve(path)), { recursive: true });
      }
      database = new Database(path);

      database.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
      `);
      this.db = database;
    } catch (cause) {
      try {
        database?.close();
      } catch {
        // Preserve the initialization failure if cleanup also fails.
      }
      const detail = cause instanceof Error ? cause.message : String(cause);
      throw new Error(
        `Unable to initialize SQLite job store at ${JSON.stringify(path)}: ${detail}. Check the database path and directory/file permissions.`,
        { cause }
      );
    }
  }

  async create(job: Job): Promise<Job> {
    const statement = this.db.prepare(`
      INSERT INTO jobs (
        id,
        data,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?)
    `);

    statement.run(
      job.id,
      JSON.stringify(job),
      job.createdAt,
      job.updatedAt
    );

    return job;
  }

  async get(id: string): Promise<Job | undefined> {
    const row = this.db
      .prepare(`
        SELECT data
        FROM jobs
        WHERE id = ?
      `)
      .get(id) as { data: string } | undefined;

    if (!row) {
      return undefined;
    }

    return JSON.parse(row.data) as Job;
  }

  async list(
    filter?: JobListFilter
  ): Promise<Job[]> {
    const rows = this.db
      .prepare(`
        SELECT data
        FROM jobs
        ORDER BY created_at DESC
      `)
      .all() as Array<{ data: string }>;

    let jobs = rows.map(
      (row) => JSON.parse(row.data) as Job
    );

    if (filter?.status) {
      jobs = jobs.filter(
        (job) => job.status === filter.status
      );
    }

    if (filter?.planner) {
      jobs = jobs.filter(
        (job) => job.planner === filter.planner
      );
    }

    if (filter?.capability) {
      jobs = jobs.filter((job) =>
        job.steps.some(
          (step) =>
            step.capability === filter.capability
        )
      );
    }

    if (filter?.goal) {
      const goal = filter.goal.toLowerCase();

      jobs = jobs.filter((job) =>
        job.goal.toLowerCase().includes(goal)
      );
    }

    if (filter?.limit && filter.limit > 0) {
      jobs = jobs.slice(0, filter.limit);
    }

    return jobs;
  }

  async update(job: Job): Promise<Job> {
    const statement = this.db.prepare(`
      UPDATE jobs
      SET
        data = ?,
        updated_at = ?
      WHERE id = ?
    `);

    const result = statement.run(
      JSON.stringify(job),
      job.updatedAt,
      job.id
    );

    if (result.changes === 0) {
      throw new Error(`Job not found: ${job.id}`);
    }

    return job;
  }
}
const openPaths = new Set<string>();
type Receipt = { step_id: string; phase: 'invoking' | 'settled'; side_effects: 'none' | 'possible'; replay_safety: 'safe' | 'unsafe' };

/** One trusted host owns a path at a time. SQLite enforces atomic key reservation. */
export class DurableSQLiteJobStore implements DurableExecutionStore {
  private readonly db: Database.Database;
  private readonly ownedPath: string;
  private closed = false;

  constructor(path: string) {
    if (typeof path !== 'string' || !path.trim() || path === ':memory:') {
      throw new Error('Durable SQLite requires a nonempty filesystem path');
    }
    const ownedPath = resolve(path);
    if (openPaths.has(ownedPath)) throw new Error(`Durable SQLite path already owned: ${ownedPath}`);
    openPaths.add(ownedPath);
    let db: Database.Database | undefined;
    try {
      mkdirSync(dirname(ownedPath), { recursive: true });
      db = new Database(ownedPath);
      db.pragma('journal_mode = WAL');
      db.exec(`
        CREATE TABLE IF NOT EXISTS jobs (
          id TEXT PRIMARY KEY, data TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS idempotency_keys (
          key TEXT PRIMARY KEY, job_id TEXT NOT NULL UNIQUE REFERENCES jobs(id)
        );
        CREATE TABLE IF NOT EXISTS execution_receipts (
          job_id TEXT NOT NULL, step_id TEXT NOT NULL, phase TEXT NOT NULL,
          side_effects TEXT NOT NULL, replay_safety TEXT NOT NULL,
          PRIMARY KEY (job_id, step_id)
        );
        CREATE TABLE IF NOT EXISTS recovery_records (
          job_id TEXT PRIMARY KEY, data TEXT NOT NULL
        );
      `);
      this.db = db;
      this.ownedPath = ownedPath;
    } catch (error) {
      try { db?.close(); }
      catch { /* Preserve the initialization failure. */ }
      finally { openPaths.delete(ownedPath); }
      throw error;
    }
  }

  async admit(job: Job, key?: string): Promise<void> {
    const insert = this.db.transaction(() => {
      this.db.prepare('INSERT INTO jobs (id, data, created_at, updated_at) VALUES (?, ?, ?, ?)')
        .run(job.id, JSON.stringify(job), job.createdAt, job.updatedAt);
      if (key !== undefined) this.db.prepare('INSERT INTO idempotency_keys (key, job_id) VALUES (?, ?)')
        .run(key, job.id);
    });
    try { insert(); }
    catch (error) {
      if (key !== undefined) {
        const existing = this.db.prepare('SELECT job_id FROM idempotency_keys WHERE key = ?')
          .get(key) as { job_id: string } | undefined;
        if (existing) throw new DuplicateExecutionError(key, existing.job_id);
      }
      throw error;
    }
  }

  async create(job: Job): Promise<Job> {
    await this.admit(job);
    return job;
  }

  async get(id: string): Promise<Job | undefined> {
    const row = this.db.prepare('SELECT data FROM jobs WHERE id = ?').get(id) as { data: string } | undefined;
    return row ? JSON.parse(row.data) as Job : undefined;
  }

  async list(filter?: JobListFilter): Promise<Job[]> {
    let jobs = (this.db.prepare('SELECT data FROM jobs ORDER BY created_at DESC').all() as { data: string }[])
      .map(row => JSON.parse(row.data) as Job);
    if (filter?.status) jobs = jobs.filter(job => job.status === filter.status);
    if (filter?.planner) jobs = jobs.filter(job => job.planner === filter.planner);
    if (filter?.capability) jobs = jobs.filter(job => job.steps.some(step => step.capability === filter.capability));
    if (filter?.goal) jobs = jobs.filter(job => job.goal.toLowerCase().includes(filter.goal!.toLowerCase()));
    if (filter?.limit && filter.limit > 0) jobs = jobs.slice(0, filter.limit);
    return jobs;
  }

  async update(job: Job): Promise<Job> {
    this.writeJob(job);
    return job;
  }

  async checkpoint(job: Job, stepId: string | undefined,
    phase: 'executing' | 'invoking' | 'settled', effect?: EffectDeclaration): Promise<void> {
    this.db.transaction(() => {
      this.writeJob(job);
      if (stepId !== undefined) {
        const declaration = effect ?? { sideEffects: 'possible', replaySafety: 'unsafe' };
        this.db.prepare(`INSERT INTO execution_receipts
          (job_id, step_id, phase, side_effects, replay_safety) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(job_id, step_id) DO UPDATE SET phase = excluded.phase`)
          .run(job.id, stepId, phase, declaration.sideEffects, declaration.replaySafety);
      }
    })();
  }

  async reconcile(): Promise<RecoveryRecord[]> {
    return this.db.transaction(() => {
      const jobs = (this.db.prepare('SELECT data FROM jobs ORDER BY created_at, id').all() as { data: string }[])
        .map(row => JSON.parse(row.data) as Job);
      const reports: RecoveryRecord[] = [];
      for (const job of jobs) {
        const saved = this.db.prepare('SELECT data FROM recovery_records WHERE job_id = ?')
          .get(job.id) as { data: string } | undefined;
        if (saved) { reports.push(JSON.parse(saved.data) as RecoveryRecord); continue; }
        const receipts = this.db.prepare('SELECT step_id, phase, side_effects, replay_safety FROM execution_receipts WHERE job_id = ? ORDER BY rowid')
          .all(job.id) as Receipt[];
        const invoking = receipts.find(receipt => receipt.phase === 'invoking');
        const observedEffects = receipts.map(receipt => ({ stepId: receipt.step_id,
          phase: receipt.phase, sideEffects: receipt.side_effects,
          replaySafety: receipt.replay_safety }));
        const terminal = job.status === 'completed' || job.status === 'failed' || job.status === 'cancelled';
        const kind = invoking ? 'uncertain' : job.status === 'completed' ? 'completed'
          : job.status === 'failed' || job.status === 'cancelled' ? 'failed' : 'interrupted';
        const report: RecoveryRecord = {
          jobId: job.id, kind, observedEffects,
          ...(invoking ? { stepId: invoking.step_id, sideEffects: invoking.side_effects,
            replaySafety: invoking.replay_safety } : {}),
          reason: kind === 'uncertain' ? 'Capability entry was recorded without a settled result; external effects may have occurred'
            : kind === 'interrupted' ? 'Execution ended before a terminal Job outcome; earlier settled steps may have external effects'
              : kind === 'completed' ? 'Terminal completion was persisted' : 'Terminal failure was persisted',
        };
        // Recovery reports stay separate from an already selected terminal Job.
        if (!terminal && (kind === 'uncertain' || kind === 'interrupted')) {
          job.status = 'failed';
          job.outcome = 'inconclusive';
          job.error = report.reason;
          job.completedAt = new Date().toISOString();
          job.updatedAt = job.completedAt;
          for (const step of job.steps) if (step.status === 'running') {
            step.status = 'failed'; step.error = report.reason; step.completedAt = job.completedAt;
          }
          job.events.push({ id: randomUUID(), jobId: job.id, type: 'job.failed',
            timestamp: job.completedAt, data: { error: report.reason } });
          this.writeJob(job);
        }
        this.db.prepare('INSERT INTO recovery_records (job_id, data) VALUES (?, ?)')
          .run(job.id, JSON.stringify(report));
        reports.push(report);
      }
      return reports;
    })();
  }

  close(): void {
    if (this.closed) return;
    this.db.close();
    this.closed = true;
    openPaths.delete(this.ownedPath);
  }

  private writeJob(job: Job): void {
    const updated = this.db.prepare('UPDATE jobs SET data = ?, updated_at = ? WHERE id = ?')
      .run(JSON.stringify(job), job.updatedAt, job.id);
    if (updated.changes !== 1) throw new Error(`Job not found: ${job.id}`);
  }
}
