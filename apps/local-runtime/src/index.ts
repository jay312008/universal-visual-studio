import path from 'node:path';
import express, { Express } from 'express';
import cors from 'cors';
import {
  ExportFormat,
  ProjectSchema,
  UniversalSceneSchema,
} from '@studio/shared-types';
import {
  AssetStorage,
  LocalFileStorage,
  SqliteStudioDatabase,
  StudioDatabase,
  StudioJobQueue,
} from '@studio/core';
import { discoverEngines } from '@studio/engine-adapters';
import { createProject, validateScene } from '@studio/scene-engine';
import { createWaterWaveScene, renderSceneToSvg } from '@studio/vector-engine';
import { createCharacterScene, renderCharacterSvgFrame } from '@studio/character-engine';
import { createWebMotionScene } from '@studio/web-motion-engine';
import { create3DScene } from '@studio/three-dimensional-engine';
import { exportScene } from '@studio/export-engine';
import { StudioAIOrchestrator } from '@studio/ai-orchestrator';
import { STUDIO_TOOL_CATALOG, StudioToolRunner } from '@studio/agent-protocol';

export interface StudioRuntimeContext {
  app: Express;
  db: StudioDatabase;
  storage: AssetStorage;
  jobQueue: StudioJobQueue;
  runner: StudioToolRunner;
}

export async function seedDemoProjectsIfEmpty(db: StudioDatabase): Promise<void> {
  const existing = await db.listProjects();
  if (existing.length > 0) return;

  const demo = createProject({
    name: 'Studio Showcase Pack',
    description: 'Editable starter scenes across Vector SVG, 2D Character Rigging, Web Motion, and 3D Three.js',
    defaultEngine: 'vector',
  });
  demo.scenes = [
    createWaterWaveScene({ name: 'Looping Water Wave', width: 800, height: 400, layers: 3, durationMs: 4000 }),
    createCharacterScene({ name: 'Molly', style: 'cartoon', animations: ['idle', 'walk', 'wave', 'jump'], activeAnimation: 'walk', expression: 'smile' }),
    createWebMotionScene({ name: 'Floating Hero Section', preset: 'floating-hero' }),
    create3DScene({ name: '3D Turntable Emblem', preset: 'floating-primitives' }),
  ];
  await db.saveProject(demo);
}

export function createStudioRuntimeApp(options: {
  environment: 'local' | 'cloud';
  dataDir?: string;
  db?: StudioDatabase;
  storage?: AssetStorage;
  authToken?: string;
  seedDemos?: boolean;
}): StudioRuntimeContext {
  const dataDir = options.dataDir ?? path.resolve(process.cwd(), '.studio-data');
  const db = options.db ?? new SqliteStudioDatabase(path.join(dataDir, `${options.environment}.db`));
  const storage = options.storage ?? new LocalFileStorage(path.join(dataDir, `${options.environment}-storage`));
  const jobQueue = new StudioJobQueue(db, options.environment);
  const orchestrator = new StudioAIOrchestrator();
  const runner = new StudioToolRunner(db, storage, jobQueue);

  // Register real async rendering / export / orchestration workers
  jobQueue.registerHandler('export-asset', async (job, reportProgress) => {
    await reportProgress(20);
    const project = await db.getProject(job.projectId);
    if (!project) throw new Error(`Project not found: ${job.projectId}`);
    const scene = project.scenes.find((s) => s.id === job.sceneId) ?? project.scenes[0];
    if (!scene) throw new Error('Scene not found for export job');
    await reportProgress(55);
    const format = (job.payload.format as ExportFormat) ?? 'svg-animated';
    const result = exportScene(scene, format);
    const storedFiles: Array<{ filename: string; mimeType: string; storageKey: string; sizeBytes: number }> = [];
    for (const file of result.files) {
      const key = `jobs/${job.id}/${file.filename}`;
      const put = await storage.putObject(key, file.content);
      storedFiles.push({
        filename: file.filename,
        mimeType: file.mimeType,
        storageKey: put.key,
        sizeBytes: put.sizeBytes,
      });
    }
    await reportProgress(95);
    return {
      success: result.success,
      format: result.format,
      files: storedFiles,
      warnings: result.warnings,
      limitations: result.limitations,
    };
  });

  jobQueue.registerHandler('ai-orchestrate', async (job, reportProgress) => {
    await reportProgress(20);
    const project = await db.getProject(job.projectId);
    if (!project) throw new Error(`Project not found: ${job.projectId}`);
    const prompt = String(job.payload.prompt ?? '');
    const res = await orchestrator.orchestrate(project, prompt);
    await reportProgress(80);
    await db.saveProject(res.project);
    return {
      sceneId: res.scene.id,
      sceneName: res.scene.name,
      engine: res.scene.engine,
      plan: res.plan,
      validation: res.validation,
    };
  });

  jobQueue.registerHandler('render-preview', async (job, reportProgress) => {
    await reportProgress(25);
    const project = await db.getProject(job.projectId);
    if (!project) throw new Error(`Project not found: ${job.projectId}`);
    const scene = project.scenes.find((s) => s.id === job.sceneId) ?? project.scenes[0];
    if (!scene) throw new Error('Scene not found');
    const timeMs = Number(job.payload.timeMs ?? 0);
    const svg =
      scene.engine === 'character-2d'
        ? renderCharacterSvgFrame(scene, timeMs)
        : renderSceneToSvg(scene, { animated: true, timeMs }).svg;
    const key = `jobs/${job.id}/preview.svg`;
    const put = await storage.putObject(key, svg);
    await reportProgress(95);
    return { storageKey: put.key, sizeBytes: put.sizeBytes, mimeType: 'image/svg+xml' };
  });

  if (options.seedDemos !== false) {
    void seedDemoProjectsIfEmpty(db);
  }

  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '15mb' }));

  // Health (always public)
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      environment: options.environment,
      authRequired: Boolean(options.authToken),
      timestamp: new Date().toISOString(),
    });
  });

  // Optional Bearer token authentication for cloud mode
  if (options.authToken) {
    app.use('/api', (req, res, next) => {
      if (req.path === '/health') return next();
      const header = req.headers.authorization ?? '';
      const token = header.startsWith('Bearer ') ? header.slice(7) : String(req.query.token ?? '');
      if (token !== options.authToken) {
        res.status(401).json({ error: 'Unauthorized: valid Bearer token required.' });
        return;
      }
      next();
    });
  }

  // Engines & AI providers
  app.get('/api/engines', (_req, res) => {
    res.json({
      environment: options.environment,
      engines: discoverEngines(),
      aiProviders: orchestrator.listProviders(),
    });
  });

  // Projects CRUD
  app.get('/api/projects', async (_req, res) => {
    const projects = await db.listProjects();
    res.json({ projects });
  });

  app.post('/api/projects', async (req, res) => {
    const project = createProject({
      name: String(req.body?.name ?? 'Untitled Project'),
      description: req.body?.description ? String(req.body.description) : '',
      defaultEngine: req.body?.defaultEngine,
    });
    const saved = await db.saveProject(project);
    res.status(201).json({ project: saved });
  });

  app.get('/api/projects/:id', async (req, res) => {
    const project = await db.getProject(req.params.id);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project });
  });

  app.put('/api/projects/:id', async (req, res) => {
    try {
      const parsed = ProjectSchema.parse({ ...req.body, id: req.params.id });
      const saved = await db.saveProject(parsed);
      res.json({ project: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.delete('/api/projects/:id', async (req, res) => {
    const deleted = await db.deleteProject(req.params.id);
    res.json({ deleted });
  });

  // Scene update & validation
  app.put('/api/projects/:projectId/scenes/:sceneId', async (req, res) => {
    try {
      const project = await db.getProject(req.params.projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const scene = UniversalSceneSchema.parse({ ...req.body, id: req.params.sceneId });
      const idx = project.scenes.findIndex((s) => s.id === scene.id);
      const scenes = [...project.scenes];
      if (idx === -1) scenes.push(scene);
      else scenes[idx] = scene;
      const saved = await db.saveProject({ ...project, scenes });
      res.json({ project: saved, scene, validation: validateScene(scene) });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // AI Orchestration
  app.post('/api/projects/:projectId/orchestrate', async (req, res) => {
    try {
      const project = await db.getProject(req.params.projectId);
      if (!project) {
        res.status(404).json({ error: 'Project not found' });
        return;
      }
      const prompt = String(req.body?.prompt ?? '').trim();
      if (!prompt) {
        res.status(400).json({ error: 'Prompt is required' });
        return;
      }
      const result = await orchestrator.orchestrate(project, prompt);
      const saved = await db.saveProject(result.project);
      res.json({
        project: saved,
        scene: result.scene,
        plan: result.plan,
        validation: result.validation,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Preview SVG rendering
  app.get('/api/projects/:projectId/scenes/:sceneId/preview', async (req, res) => {
    const project = await db.getProject(req.params.projectId);
    const scene = project?.scenes.find((s) => s.id === req.params.sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }
    const timeMs = Number(req.query.timeMs ?? 0);
    const svg =
      scene.engine === 'character-2d'
        ? renderCharacterSvgFrame(scene, timeMs)
        : renderSceneToSvg(scene, { animated: req.query.static !== 'true', timeMs }).svg;
    res.setHeader('Content-Type', 'image/svg+xml');
    res.send(svg);
  });

  // Synchronous Export
  app.post('/api/projects/:projectId/scenes/:sceneId/export', async (req, res) => {
    const project = await db.getProject(req.params.projectId);
    const scene = project?.scenes.find((s) => s.id === req.params.sceneId);
    if (!scene) {
      res.status(404).json({ error: 'Scene not found' });
      return;
    }
    const format = (req.body?.format as ExportFormat) ?? 'svg-animated';
    const result = exportScene(scene, format);
    res.json(result);
  });

  // Async Jobs (works identically locally and in cloud workers)
  app.post('/api/jobs', async (req, res) => {
    try {
      const job = await jobQueue.enqueue({
        projectId: String(req.body.projectId),
        sceneId: req.body.sceneId ? String(req.body.sceneId) : undefined,
        type: req.body.type ?? 'export-asset',
        payload: req.body.payload ?? {},
      });
      res.status(202).json({ job });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/jobs', async (req, res) => {
    const jobs = await db.listJobs(req.query.projectId ? String(req.query.projectId) : undefined);
    res.json({ jobs });
  });

  app.get('/api/jobs/:id', async (req, res) => {
    const job = await db.getJob(req.params.id);
    if (!job) {
      res.status(404).json({ error: 'Job not found' });
      return;
    }
    res.json({ job });
  });

  app.get('/api/jobs/:id/download/:filename', async (req, res) => {
    const key = `jobs/${req.params.id}/${req.params.filename}`;
    const buf = await storage.getObject(key);
    if (!buf) {
      res.status(404).json({ error: 'Export artifact not found' });
      return;
    }
    res.setHeader('Content-Disposition', `attachment; filename="${req.params.filename}"`);
    res.send(buf);
  });

  // Project Sync (Local <-> Cloud portable JSON format)
  app.post('/api/sync/push', async (req, res) => {
    try {
      const incoming = ProjectSchema.parse(req.body);
      const existing = await db.getProject(incoming.id);
      const nextRev = Math.max(existing?.syncMetadata.revision ?? 0, incoming.syncMetadata.revision) + 1;
      const saved = await db.saveProject({
        ...incoming,
        syncMetadata: {
          ...incoming.syncMetadata,
          lastSyncedAt: new Date().toISOString(),
          revision: nextRev,
        },
      });
      res.json({ synced: true, project: saved });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.get('/api/sync/pull/:projectId', async (req, res) => {
    const project = await db.getProject(req.params.projectId);
    if (!project) {
      res.status(404).json({ error: 'Project not found' });
      return;
    }
    res.json({ project });
  });

  // Remote Agent / MCP Tool HTTP transport
  app.get('/api/mcp/tools', (_req, res) => {
    res.json({ tools: STUDIO_TOOL_CATALOG, environment: options.environment });
  });

  app.post('/api/mcp/tool', async (req, res) => {
    const tool = String(req.body?.tool ?? '');
    const args = (req.body?.args ?? {}) as Record<string, unknown>;
    const result = await runner.run(tool, args);
    res.status(result.ok ? 200 : 400).json(result);
  });

  return { app, db, storage, jobQueue, runner };
}
