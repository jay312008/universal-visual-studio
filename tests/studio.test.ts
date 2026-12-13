import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { describe, it, expect, afterEach } from 'vitest';
import { LocalFileStorage, SqliteStudioDatabase, StudioJobQueue } from '@studio/core';
import { addNode, createProject, createScene, groupNodes, updateNode, validateScene } from '@studio/scene-engine';
import { addKeyframe, evaluateSceneAt, inspectAnimation, modifyKeyframe } from '@studio/animation-engine';
import { createWaterWaveScene, importSvgToScene, renderSceneToSvg } from '@studio/vector-engine';
import { createCharacterScene, renderCharacterSvgFrame, setCharacterExpression, solveTwoBoneIK } from '@studio/character-engine';
import { createWebMotionScene } from '@studio/web-motion-engine';
import { create3DScene, inspectGltfOrGlb } from '@studio/three-dimensional-engine';
import { inspectRasterBuffer } from '@studio/raster-engine';
import { exportScene } from '@studio/export-engine';
import { discoverEngines } from '@studio/engine-adapters';
import { StudioAIOrchestrator } from '@studio/ai-orchestrator';
import { sanitizeOutput, StudioToolRunner } from '@studio/agent-protocol';
import { createStudioRuntimeApp } from '@studio/local-runtime';

const tempDirs: string[] = [];
function mkTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Subsystem Tests — Core, Scene, Animation, Engines', () => {
  it('creates, edits, groups, validates scenes and evaluates timeline keyframes', () => {
    let scene = createScene({ name: 'Unit Scene', engine: 'vector', durationMs: 2000 });
    const a = addNode(scene, { name: 'Box A', type: 'shape', shapeKind: 'rect', width: 80, height: 80, style: { fill: '#38bdf8' } });
    scene = a.scene;
    const b = addNode(scene, { name: 'Circle B', type: 'shape', shapeKind: 'circle', radius: 30, style: { fill: '#f472b6' } });
    scene = b.scene;

    scene = updateNode(scene, a.node.id, { transform: { ...a.node.transform, x: 100 } });
    const grouped = groupNodes(scene, [a.node.id, b.node.id], 'Hero Group');
    scene = grouped.scene;

    const kf1 = addKeyframe(scene, { targetNodeId: a.node.id, property: 'transform.x', timeMs: 0, value: 0, easing: 'linear' });
    scene = kf1.scene;
    const kf2 = addKeyframe(scene, { targetNodeId: a.node.id, property: 'transform.x', timeMs: 2000, value: 200, easing: 'linear' });
    scene = kf2.scene;

    const mid = evaluateSceneAt(scene, 1000);
    expect(mid[a.node.id].transform.x).toBeCloseTo(100, 1);

    scene = modifyKeyframe(scene, kf2.keyframe.id, { value: 400 });
    expect(evaluateSceneAt(scene, 1000)[a.node.id].transform.x).toBeCloseTo(200, 1);

    const validation = validateScene(scene);
    expect(validation.valid).toBe(true);
  });

  it('imports SVG non-destructively, solves 2-bone IK, inspects PNG & glTF, and redacts secrets', () => {
    const imported = importSvgToScene('<svg viewBox="0 0 200 100"><rect x="10" y="10" width="50" height="40" fill="#ff0000"/><circle cx="120" cy="50" r="20" fill="#00ff00"/></svg>');
    expect(imported.nodes.length).toBe(2);
    expect(imported.metadata.nativeSvgSource).toContain('<svg');

    const ik = solveTwoBoneIK(0, 0, 50, 50, 40, 40, 1);
    expect(ik.reachable).toBe(true);
    expect(Number.isFinite(ik.angle1Deg)).toBe(true);

    // Minimal PNG header (1x1)
    const pngHeader = Buffer.alloc(26);
    pngHeader.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    pngHeader.writeUInt32BE(320, 16);
    pngHeader.writeUInt32BE(240, 20);
    pngHeader[25] = 6;
    const raster = inspectRasterBuffer(pngHeader);
    expect(raster.format).toBe('png');
    expect(raster.width).toBe(320);
    expect(raster.height).toBe(240);
    expect(raster.is3DModel).toBe(false);

    const scene3d = create3DScene({ name: '3D Test', preset: 'cartoon-character-dance' });
    const gltfExport = exportScene(scene3d, 'gltf');
    expect(gltfExport.success).toBe(true);
    const gltfInfo = inspectGltfOrGlb(Buffer.from(gltfExport.files[0].content, 'utf-8'));
    expect(gltfInfo.format).toBe('gltf');
    expect(gltfInfo.meshCount).toBeGreaterThanOrEqual(2);

    const engines = discoverEngines();
    expect(engines.some((e) => e.id === 'vector-svg' && e.status === 'available')).toBe(true);
    expect(engines.some((e) => e.id === 'character-2d-rig' && e.status === 'available')).toBe(true);

    const redacted = sanitizeOutput({ apiKey: 'sk-secret', nested: { token: 'abc', ok: true } });
    expect(redacted.apiKey).toBe('[REDACTED]');
    expect(redacted.nested.token).toBe('[REDACTED]');
    expect(redacted.nested.ok).toBe(true);
  });
});

describe('ACCEPTANCE TEST A — SVG Water-Wave Animation', () => {
  it('generates editable water-wave SVG, previews animated movement, and exports standalone SVG/CSS', async () => {
    const orchestrator = new StudioAIOrchestrator();
    const project = createProject({ name: 'Test A Project' });
    const res = await orchestrator.orchestrate(project, 'Create a beautiful looping water-wave animation.');

    expect(res.plan.selectedEngine).toBe('vector');
    expect(res.validation.valid).toBe(true);
    expect(res.scene.nodes.filter((n) => n.type === 'path').length).toBeGreaterThanOrEqual(3);

    // Verify actual animated movement across timeline frames
    const waveNode = res.scene.nodes.find((n) => n.name.startsWith('Wave Layer'))!;
    const t0 = evaluateSceneAt(res.scene, 0)[waveNode.id].transform.x;
    const tMid = evaluateSceneAt(res.scene, res.scene.durationMs / 2)[waveNode.id].transform.x;
    expect(t0).not.toBe(tMid);

    // Preview & standalone export
    const preview = renderSceneToSvg(res.scene, { animated: true });
    expect(preview.svg).toContain('<svg');
    expect(preview.svg).toContain('@keyframes');

    const outDir = mkTmp('studio-test-a-');
    const exported = exportScene(res.scene, 'svg-animated', outDir);
    expect(exported.success).toBe(true);
    expect(exported.files.some((f) => f.filename.endsWith('.svg') && f.savedPath && fs.existsSync(f.savedPath))).toBe(true);
    expect(exported.files.some((f) => f.filename.endsWith('.css') && f.savedPath && fs.existsSync(f.savedPath))).toBe(true);
  });
});

describe('ACCEPTANCE TEST B — 2D Cartoon Character Walking Animation', () => {
  it('constructs an editable rigged character, generates looping walk cycle, previews motion, and exports reusable asset', async () => {
    const orchestrator = new StudioAIOrchestrator();
    const project = createProject({ name: 'Test B Project' });
    const res = await orchestrator.orchestrate(project, 'Create a simple 2D cartoon character and make it walk.');

    expect(res.plan.selectedEngine).toBe('character-2d');
    expect(res.validation.valid).toBe(true);

    const charNode = res.scene.nodes.find((n) => n.type === 'character')!;
    expect(charNode.rig).toBeDefined();
    expect(charNode.rig!.bones.length).toBeGreaterThanOrEqual(10);

    // Verify looping walk cycle alters bone angles across time
    const frame0 = evaluateSceneAt(res.scene, 0)[charNode.id];
    const frame250 = evaluateSceneAt(res.scene, 250)[charNode.id];
    const frame500 = evaluateSceneAt(res.scene, 500)[charNode.id];
    expect(frame0.boneAngles.leftThigh).not.toBe(frame500.boneAngles.leftThigh);
    expect(frame0.transform.y).not.toBe(frame250.transform.y);

    // Verify facial expression update works
    const surprisedScene = setCharacterExpression(res.scene, charNode.id, 'surprised');
    const previewSvg = renderCharacterSvgFrame(surprisedScene, 250);
    expect(previewSvg).toContain('<svg');

    // Export reusable animated SVG + Character JSON
    const outDir = mkTmp('studio-test-b-');
    const exported = exportScene(surprisedScene, 'svg-animated', outDir);
    expect(exported.success).toBe(true);
    expect(exported.files.some((f) => f.filename.endsWith('.svg'))).toBe(true);
    expect(exported.files.some((f) => f.filename.endsWith('.character.json'))).toBe(true);
  });
});

describe('ACCEPTANCE TEST C — Antigravity MCP Integration into Website', () => {
  it('discovers tools, creates floating hero animation, validates, exports, and integrates without damaging existing files', async () => {
    const dataDir = mkTmp('studio-test-c-data-');
    const websiteDir = mkTmp('studio-test-c-site-');

    // Create a mock existing website with unrelated files
    fs.mkdirSync(path.join(websiteDir, 'src'), { recursive: true });
    const unrelatedFile = path.join(websiteDir, 'src', 'Footer.tsx');
    const unrelatedOriginal = 'export const Footer = () => <footer>Untouched Footer</footer>;\n';
    fs.writeFileSync(unrelatedFile, unrelatedOriginal, 'utf-8');
    const indexHtml = path.join(websiteDir, 'index.html');
    fs.writeFileSync(indexHtml, '<html><head>\n  <!-- STUDIO_ANIMATION_SLOT -->\n</head><body><h1>My Site</h1></body></html>', 'utf-8');

    const db = new SqliteStudioDatabase(path.join(dataDir, 'studio.db'));
    const storage = new LocalFileStorage(path.join(dataDir, 'storage'));
    const queue = new StudioJobQueue(db, 'local');
    const runner = new StudioToolRunner(db, storage, queue);

    const eng = await runner.run('list_engines');
    expect(eng.ok).toBe(true);

    const created = await runner.run('ai_orchestrate', {
      prompt: 'Create a floating animation for the hero section of my website.',
    });
    expect(created.ok).toBe(true);
    const { projectId, sceneId } = created.data as { projectId: string; sceneId: string };

    const validated = await runner.run('validate_scene', { projectId, sceneId });
    expect(validated.ok).toBe(true);
    expect((validated.data as { valid: boolean }).valid).toBe(true);

    const preview = await runner.run('render_preview', { projectId, sceneId });
    expect(preview.ok).toBe(true);

    const integrated = await runner.run('integrate_into_project', {
      projectId,
      sceneId,
      format: 'react-tsx',
      targetProjectDir: websiteDir,
      targetSubdir: 'src/studio-animations',
      mountFile: 'index.html',
    });
    expect(integrated.ok).toBe(true);
    const integData = integrated.data as { writtenFiles: string[]; updatedMountFile?: string };
    expect(integData.writtenFiles.length).toBeGreaterThanOrEqual(2);
    expect(integData.writtenFiles.every((f) => fs.existsSync(f))).toBe(true);
    expect(fs.readFileSync(indexHtml, 'utf-8')).toContain('.css');

    // Confirm unrelated component was NOT damaged
    expect(fs.readFileSync(unrelatedFile, 'utf-8')).toBe(unrelatedOriginal);
    await db.close();
  });
});

describe('Cloud API, Auth, Persistent Async Worker & Local-to-Cloud Project Sync', () => {
  it('enforces Bearer auth, executes async export job independently, and syncs projects', async () => {
    const cloudDir = mkTmp('studio-cloud-test-');
    const token = 'test-cloud-secret-token';
    const runtime = createStudioRuntimeApp({
      environment: 'cloud',
      dataDir: cloudDir,
      authToken: token,
      seedDemos: true,
    });

    const server = http.createServer(runtime.app);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address() as { port: number };
    const base = `http://127.0.0.1:${addr.port}`;

    try {
      // Public health works without token
      const health = await fetch(`${base}/api/health`).then((r) => r.json() as Promise<{ environment: string }>);
      expect(health.environment).toBe('cloud');

      // Protected route rejects unauthenticated request
      const unauth = await fetch(`${base}/api/projects`);
      expect(unauth.status).toBe(401);

      // Push a local project via /api/sync/push
      const localProj = createProject({ name: 'Synced Mobile Project' });
      localProj.scenes = [createWaterWaveScene({ name: 'Cloud Wave' })];
      const syncRes = await fetch(`${base}/api/sync/push`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(localProj),
      }).then((r) => r.json() as Promise<{ synced: boolean; project: { id: string; syncMetadata: { revision: number } } }>);
      expect(syncRes.synced).toBe(true);
      expect(syncRes.project.syncMetadata.revision).toBe(2);

      // Enqueue an async cloud export job
      const jobRes = await fetch(`${base}/api/jobs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          projectId: localProj.id,
          sceneId: localProj.scenes[0].id,
          type: 'export-asset',
          payload: { format: 'svg-animated' },
        }),
      }).then((r) => r.json() as Promise<{ job: { id: string } }>);

      const completed = await runtime.jobQueue.waitForJob(jobRes.job.id);
      expect(completed?.status).toBe('completed');
      const files = (completed?.result?.files as Array<{ filename: string }>) ?? [];
      expect(files.length).toBeGreaterThanOrEqual(2);

      // Download artifact as a mobile client would
      const dl = await fetch(`${base}/api/jobs/${jobRes.job.id}/download/${files[0].filename}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(dl.status).toBe(200);
      const body = await dl.text();
      expect(body).toContain('<svg');
    } finally {
      server.close();
      await runtime.db.close();
    }
  });
});
