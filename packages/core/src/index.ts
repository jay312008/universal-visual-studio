import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  Project,
  ProjectSchema,
  Job,
  JobSchema,
  JobStatus,
} from '@studio/shared-types';

export function createId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

// ============================================================================
// Database Abstraction (SQLite local + PostgreSQL-compatible interface)
// ============================================================================

export interface StudioDatabase {
  listProjects(): Promise<Project[]>;
  getProject(id: string): Promise<Project | null>;
  saveProject(project: Project): Promise<Project>;
  deleteProject(id: string): Promise<boolean>;
  createJob(job: Job): Promise<Job>;
  getJob(id: string): Promise<Job | null>;
  listJobs(projectId?: string): Promise<Job[]>;
  updateJob(id: string, patch: Partial<Job>): Promise<Job | null>;
  close(): Promise<void>;
}

export class SqliteStudioDatabase implements StudioDatabase {
  private db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.init();
  }

  private init(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        status TEXT NOT NULL,
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }

  async listProjects(): Promise<Project[]> {
    const rows = this.db
      .prepare('SELECT data FROM projects ORDER BY updated_at DESC')
      .all() as Array<{ data: string }>;
    return rows.map((r) => ProjectSchema.parse(JSON.parse(r.data)));
  }

  async getProject(id: string): Promise<Project | null> {
    const row = this.db
      .prepare('SELECT data FROM projects WHERE id = ?')
      .get(id) as { data: string } | undefined;
    if (!row) return null;
    return ProjectSchema.parse(JSON.parse(row.data));
  }

  async saveProject(project: Project): Promise<Project> {
    const validated = ProjectSchema.parse({
      ...project,
      updatedAt: nowIso(),
    });
    this.db
      .prepare(
        `INSERT INTO projects (id, name, data, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name = excluded.name, data = excluded.data, updated_at = excluded.updated_at`
      )
      .run(validated.id, validated.name, JSON.stringify(validated), validated.updatedAt);
    return validated;
  }

  async deleteProject(id: string): Promise<boolean> {
    const res = this.db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    return Number(res.changes) > 0;
  }

  async createJob(job: Job): Promise<Job> {
    const validated = JobSchema.parse(job);
    this.db
      .prepare(
        `INSERT INTO jobs (id, project_id, status, data, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        validated.id,
        validated.projectId,
        validated.status,
        JSON.stringify(validated),
        validated.createdAt,
        validated.updatedAt
      );
    return validated;
  }

  async getJob(id: string): Promise<Job | null> {
    const row = this.db
      .prepare('SELECT data FROM jobs WHERE id = ?')
      .get(id) as { data: string } | undefined;
    if (!row) return null;
    return JobSchema.parse(JSON.parse(row.data));
  }

  async listJobs(projectId?: string): Promise<Job[]> {
    const rows = projectId
      ? (this.db
          .prepare('SELECT data FROM jobs WHERE project_id = ? ORDER BY created_at DESC')
          .all(projectId) as Array<{ data: string }>)
      : (this.db
          .prepare('SELECT data FROM jobs ORDER BY created_at DESC LIMIT 100')
          .all() as Array<{ data: string }>);
    return rows.map((r) => JobSchema.parse(JSON.parse(r.data)));
  }

  async updateJob(id: string, patch: Partial<Job>): Promise<Job | null> {
    const existing = await this.getJob(id);
    if (!existing) return null;
    const updated = JobSchema.parse({
      ...existing,
      ...patch,
      updatedAt: nowIso(),
    });
    this.db
      .prepare('UPDATE jobs SET status = ?, data = ?, updated_at = ? WHERE id = ?')
      .run(updated.status, JSON.stringify(updated), updated.updatedAt, id);
    return updated;
  }

  async close(): Promise<void> {
    this.db.close();
  }
}

// ============================================================================
// Storage Abstraction (Local FS + S3-compatible interface)
// ============================================================================

export interface AssetStorage {
  putObject(key: string, content: Buffer | string): Promise<{ key: string; sizeBytes: number; fullPath?: string }>;
  getObject(key: string): Promise<Buffer | null>;
  deleteObject(key: string): Promise<boolean>;
  exists(key: string): Promise<boolean>;
  getPublicLocation(key: string): string;
}

export class LocalFileStorage implements AssetStorage {
  private baseDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
    fs.mkdirSync(this.baseDir, { recursive: true });
  }

  private resolveSafePath(key: string): string {
    const normalized = path.normalize(key).replace(/^(\.\.(\/|\\|$))+/, '');
    const full = path.resolve(this.baseDir, normalized);
    if (!full.startsWith(this.baseDir)) {
      throw new Error(`Invalid storage key: ${key}`);
    }
    return full;
  }

  async putObject(key: string, content: Buffer | string): Promise<{ key: string; sizeBytes: number; fullPath: string }> {
    const fullPath = this.resolveSafePath(key);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    const buf = typeof content === 'string' ? Buffer.from(content, 'utf-8') : content;
    fs.writeFileSync(fullPath, buf);
    return { key, sizeBytes: buf.byteLength, fullPath };
  }

  async getObject(key: string): Promise<Buffer | null> {
    const fullPath = this.resolveSafePath(key);
    if (!fs.existsSync(fullPath)) return null;
    return fs.readFileSync(fullPath);
  }

  async deleteObject(key: string): Promise<boolean> {
    const fullPath = this.resolveSafePath(key);
    if (!fs.existsSync(fullPath)) return false;
    fs.unlinkSync(fullPath);
    return true;
  }

  async exists(key: string): Promise<boolean> {
    return fs.existsSync(this.resolveSafePath(key));
  }

  getPublicLocation(key: string): string {
    return this.resolveSafePath(key);
  }
}

// ============================================================================
// Async Job Queue (persistent via StudioDatabase)
// ============================================================================

export type JobHandler = (
  job: Job,
  reportProgress: (progress: number) => Promise<void>
) => Promise<Record<string, unknown>>;

export class StudioJobQueue {
  private handlers = new Map<Job['type'], JobHandler>();
  private running = false;
  private queue: string[] = [];

  constructor(
    private db: StudioDatabase,
    private environment: 'local' | 'cloud'
  ) {}

  registerHandler(type: Job['type'], handler: JobHandler): void {
    this.handlers.set(type, handler);
  }

  async enqueue(input: {
    projectId: string;
    sceneId?: string;
    type: Job['type'];
    payload?: Record<string, unknown>;
  }): Promise<Job> {
    const now = nowIso();
    const job: Job = {
      id: createId('job'),
      projectId: input.projectId,
      sceneId: input.sceneId,
      type: input.type,
      status: 'queued',
      progress: 0,
      environment: this.environment,
      payload: input.payload ?? {},
      createdAt: now,
      updatedAt: now,
    };
    await this.db.createJob(job);
    this.queue.push(job.id);
    this.scheduleDrain();
    return job;
  }

  private scheduleDrain(): void {
    if (this.running) return;
    setImmediate(() => {
      void this.drain();
    });
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length > 0) {
        const jobId = this.queue.shift()!;
        const job = await this.db.getJob(jobId);
        if (!job || job.status !== 'queued') continue;
        const handler = this.handlers.get(job.type);
        if (!handler) {
          await this.db.updateJob(jobId, {
            status: 'failed',
            error: `No worker handler registered for job type: ${job.type}`,
          });
          continue;
        }
        await this.db.updateJob(jobId, { status: 'running', progress: 5 });
        try {
          const result = await handler(job, async (progress) => {
            await this.db.updateJob(jobId, { progress: Math.min(99, Math.max(0, progress)) });
          });
          await this.db.updateJob(jobId, {
            status: 'completed',
            progress: 100,
            result,
            completedAt: nowIso(),
          });
        } catch (err) {
          await this.db.updateJob(jobId, {
            status: 'failed',
            error: err instanceof Error ? err.message : String(err),
          });
        }
      }
    } finally {
      this.running = false;
    }
  }

  async waitForJob(jobId: string, timeoutMs = 15000): Promise<Job | null> {
    const start = Date.now();
    const terminal: JobStatus[] = ['completed', 'failed', 'cancelled'];
    while (Date.now() - start < timeoutMs) {
      const job = await this.db.getJob(jobId);
      if (!job || terminal.includes(job.status)) return job;
      await new Promise((r) => setTimeout(r, 25));
    }
    return this.db.getJob(jobId);
  }
}
