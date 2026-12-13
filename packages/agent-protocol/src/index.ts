import {
  EngineCategory,
  ExportFormat,
  Project,
  UniversalScene,
} from '@studio/shared-types';
import {
  AssetStorage,
  StudioDatabase,
  StudioJobQueue,
} from '@studio/core';
import { discoverEngines } from '@studio/engine-adapters';
import {
  addNode,
  createProject,
  createScene,
  updateNode,
  validateScene,
} from '@studio/scene-engine';
import {
  addKeyframe,
  inspectAnimation,
  modifyKeyframe,
} from '@studio/animation-engine';
import { createWaterWaveScene, renderSceneToSvg } from '@studio/vector-engine';
import {
  buildCharacterAnimationState,
  CharacterAction,
  CharacterStyle,
  createCharacterScene,
  createHumanoidRig,
  renderCharacterSvgFrame,
  setCharacterExpression,
} from '@studio/character-engine';
import { createWebMotionScene, WebMotionPreset } from '@studio/web-motion-engine';
import { create3DScene } from '@studio/three-dimensional-engine';
import { importAssetFromFile, inspectAsset } from '@studio/asset-pipeline';
import { exportScene, integrateExportIntoProject } from '@studio/export-engine';
import { StudioAIOrchestrator } from '@studio/ai-orchestrator';

export interface ToolResult {
  ok: boolean;
  tool: string;
  data?: unknown;
  error?: string;
}

const SECRET_KEYS = /api[_-]?key|token|secret|password|authorization/i;

export function sanitizeOutput<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((v) => sanitizeOutput(v)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = SECRET_KEYS.test(k) ? '[REDACTED]' : sanitizeOutput(v);
  }
  return out as T;
}

export class StudioToolRunner {
  private orchestrator = new StudioAIOrchestrator();

  constructor(
    private db: StudioDatabase,
    private storage: AssetStorage,
    private jobQueue: StudioJobQueue
  ) {}

  private async ensureProject(projectId?: string): Promise<Project> {
    if (projectId) {
      const existing = await this.db.getProject(projectId);
      if (existing) return existing;
      throw new Error(`Project not found: ${projectId}`);
    }
    const list = await this.db.listProjects();
    if (list.length > 0) return list[0];
    const created = createProject({ name: 'Default Studio Project' });
    return this.db.saveProject(created);
  }

  private getScene(project: Project, sceneId?: string): UniversalScene {
    const scene = sceneId
      ? project.scenes.find((s) => s.id === sceneId)
      : project.scenes[project.scenes.length - 1];
    if (!scene) {
      throw new Error(sceneId ? `Scene not found: ${sceneId}` : 'Project has no scenes yet.');
    }
    return scene;
  }

  private async saveScene(project: Project, scene: UniversalScene): Promise<Project> {
    const idx = project.scenes.findIndex((s) => s.id === scene.id);
    const scenes = [...project.scenes];
    if (idx === -1) scenes.push(scene);
    else scenes[idx] = scene;
    return this.db.saveProject({ ...project, scenes });
  }

  async run(tool: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
    try {
      const data = await this.dispatch(tool, args);
      return { ok: true, tool, data: sanitizeOutput(data) };
    } catch (err) {
      return {
        ok: false,
        tool,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async dispatch(tool: string, args: Record<string, unknown>): Promise<unknown> {
    switch (tool) {
      case 'list_engines':
        return {
          engines: discoverEngines(),
          aiProviders: this.orchestrator.listProviders(),
        };

      case 'inspect_project': {
        if (!args.projectId) {
          const projects = await this.db.listProjects();
          return {
            projectCount: projects.length,
            projects: projects.map((p) => ({
              id: p.id,
              name: p.name,
              sceneCount: p.scenes.length,
              assetCount: p.assets.length,
              updatedAt: p.updatedAt,
            })),
          };
        }
        const project = await this.ensureProject(String(args.projectId));
        return {
          id: project.id,
          name: project.name,
          description: project.description,
          scenes: project.scenes.map((s) => ({
            id: s.id,
            name: s.name,
            engine: s.engine,
            nodeCount: s.nodes.length,
            trackCount: s.tracks.length,
            stateCount: s.animationStates.length,
          })),
          assets: project.assets,
        };
      }

      case 'create_project': {
        const project = createProject({
          name: String(args.name ?? 'Untitled Studio Project'),
          description: args.description ? String(args.description) : undefined,
          defaultEngine: args.defaultEngine as EngineCategory | undefined,
        });
        return this.db.saveProject(project);
      }

      case 'list_assets': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        return { projectId: project.id, assets: project.assets };
      }

      case 'import_asset': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const res = await importAssetFromFile(project, String(args.filePath), this.storage);
        await this.db.saveProject(res.project);
        return { projectId: res.project.id, asset: res.asset };
      }

      case 'inspect_asset': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        return inspectAsset(project, String(args.assetId), this.storage);
      }

      case 'create_scene': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = createScene({
          name: String(args.name ?? 'New Scene'),
          engine: (args.engine as EngineCategory) ?? 'vector',
          width: args.width ? Number(args.width) : undefined,
          height: args.height ? Number(args.height) : undefined,
          durationMs: args.durationMs ? Number(args.durationMs) : undefined,
          backgroundColor: args.backgroundColor ? String(args.backgroundColor) : undefined,
        });
        await this.saveScene(project, scene);
        return { projectId: project.id, scene };
      }

      case 'create_vector': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const preset = String(args.preset ?? 'water-wave');
        const scene =
          preset === 'water-wave'
            ? createWaterWaveScene({
                name: args.name ? String(args.name) : 'Looping Water Wave Animation',
                width: args.width ? Number(args.width) : 800,
                height: args.height ? Number(args.height) : 400,
                layers: args.layers ? Number(args.layers) : 3,
                durationMs: args.durationMs ? Number(args.durationMs) : 4000,
              })
            : createScene({ name: String(args.name ?? 'Vector Graphic'), engine: 'vector' });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, scene };
      }

      case 'create_character': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = createCharacterScene({
          name: String(args.name ?? 'Cartoon Character'),
          style: (args.style as CharacterStyle) ?? 'cartoon',
          primaryColor: args.primaryColor ? String(args.primaryColor) : undefined,
          accentColor: args.accentColor ? String(args.accentColor) : undefined,
          animations: Array.isArray(args.animations)
            ? (args.animations as CharacterAction[])
            : ['idle', 'walk'],
          expression: args.expression as 'neutral' | 'smile' | 'surprised' | 'open' | 'frown' | undefined,
        });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, scene };
      }

      case 'prepare_character':
      case 'create_rig': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        const charNode = scene.nodes.find((n) => n.type === 'character') ?? scene.nodes[0];
        if (!charNode) throw new Error('No node available in scene to rig.');
        const rig = createHumanoidRig();
        scene = updateNode(scene, charNode.id, { type: 'character', rig });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, nodeId: charNode.id, rig };
      }

      case 'create_animation':
      case 'create_walk_cycle': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        const charNode = scene.nodes.find((n) => n.type === 'character');
        if (!charNode) throw new Error('Scene does not contain a rigged character node.');
        const action: CharacterAction =
          tool === 'create_walk_cycle' ? 'walk' : ((args.action as CharacterAction) ?? 'walk');
        const state = buildCharacterAnimationState(charNode.id, action, charNode.transform.y);
        const existingIdx = scene.animationStates.findIndex((s) => s.name === state.name);
        const states = [...scene.animationStates];
        if (existingIdx === -1) states.push(state);
        else states[existingIdx] = state;
        scene = { ...scene, animationStates: states, activeStateId: state.id, durationMs: state.durationMs };
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, state };
      }

      case 'create_facial_expression': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        const charNode = scene.nodes.find((n) => n.type === 'character');
        if (!charNode) throw new Error('Scene does not contain a character node.');
        const expression = String(args.expression ?? 'smile');
        scene = setCharacterExpression(scene, charNode.id, expression);
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, activeExpression: expression };
      }

      case 'add_keyframe': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        const res = addKeyframe(scene, {
          targetNodeId: String(args.targetNodeId),
          property: String(args.property),
          timeMs: Number(args.timeMs),
          value: args.value as number | string | boolean,
          easing: args.easing as 'linear' | 'ease-in-out' | undefined,
        });
        scene = res.scene;
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, keyframe: res.keyframe, trackId: res.trackId };
      }

      case 'modify_keyframe': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        scene = modifyKeyframe(scene, String(args.keyframeId), {
          timeMs: args.timeMs !== undefined ? Number(args.timeMs) : undefined,
          value: args.value as number | string | boolean | undefined,
        });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, updated: true };
      }

      case 'modify_scene': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        let scene = this.getScene(project, args.sceneId as string | undefined);
        if (args.nodeId && args.nodePatch && typeof args.nodePatch === 'object') {
          scene = updateNode(scene, String(args.nodeId), args.nodePatch as Record<string, unknown>);
        } else if (args.addNode && typeof args.addNode === 'object') {
          scene = addNode(scene, args.addNode as { name: string; type: 'shape' }).scene;
        }
        if (args.durationMs) scene = { ...scene, durationMs: Number(args.durationMs) };
        if (args.backgroundColor) scene = { ...scene, backgroundColor: String(args.backgroundColor) };
        if (args.activeStateId) scene = { ...scene, activeStateId: String(args.activeStateId) };
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, scene };
      }

      case 'create_web_animation': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = createWebMotionScene({
          name: String(args.name ?? 'Hero Floating Animation'),
          preset: (args.preset as WebMotionPreset) ?? 'floating-hero',
          colors: Array.isArray(args.colors) ? (args.colors as string[]) : undefined,
          durationMs: args.durationMs ? Number(args.durationMs) : 3600,
        });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, scene };
      }

      case 'create_3d_scene': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = create3DScene({
          name: String(args.name ?? '3D Animated Scene'),
          preset: (args.preset as 'cartoon-character-dance' | 'product-turntable' | 'floating-primitives') ?? 'floating-primitives',
          durationMs: args.durationMs ? Number(args.durationMs) : 4000,
        });
        await this.saveScene(project, scene);
        return { projectId: project.id, sceneId: scene.id, scene };
      }

      case 'render_preview': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = this.getScene(project, args.sceneId as string | undefined);
        const timeMs = args.timeMs ? Number(args.timeMs) : 0;
        const svg =
          scene.engine === 'character-2d'
            ? renderCharacterSvgFrame(scene, timeMs)
            : renderSceneToSvg(scene, { animated: true, timeMs }).svg;
        const key = `projects/${project.id}/previews/${scene.id}_preview.svg`;
        const stored = await this.storage.putObject(key, svg);
        return {
          projectId: project.id,
          sceneId: scene.id,
          mimeType: 'image/svg+xml',
          storageKey: stored.key,
          sizeBytes: stored.sizeBytes,
          svgPreview: svg,
        };
      }

      case 'validate_scene': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = this.getScene(project, args.sceneId as string | undefined);
        return validateScene(scene);
      }

      case 'inspect_animation': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = this.getScene(project, args.sceneId as string | undefined);
        return inspectAnimation(scene);
      }

      case 'export_asset':
      case 'export_animation': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = this.getScene(project, args.sceneId as string | undefined);
        const format = (args.format as ExportFormat) ?? (scene.engine === 'web-motion' ? 'react-tsx' : 'svg-animated');
        const outputDir = args.outputDir ? String(args.outputDir) : undefined;
        const result = exportScene(scene, format, outputDir);
        for (const f of result.files) {
          await this.storage.putObject(`projects/${project.id}/exports/${scene.id}/${f.filename}`, f.content);
        }
        return result;
      }

      case 'integrate_into_project': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const scene = this.getScene(project, args.sceneId as string | undefined);
        const format = (args.format as ExportFormat) ?? 'react-tsx';
        const exportResult = exportScene(scene, format);
        return integrateExportIntoProject({
          exportResult,
          targetProjectDir: String(args.targetProjectDir),
          targetSubdir: args.targetSubdir ? String(args.targetSubdir) : undefined,
          mountFile: args.mountFile ? String(args.mountFile) : undefined,
          markerComment: args.markerComment ? String(args.markerComment) : undefined,
        });
      }

      case 'get_job_status': {
        const job = await this.db.getJob(String(args.jobId));
        if (!job) throw new Error(`Job not found: ${args.jobId}`);
        return job;
      }

      case 'ai_orchestrate': {
        const project = await this.ensureProject(args.projectId as string | undefined);
        const res = await this.orchestrator.orchestrate(project, String(args.prompt ?? ''));
        await this.db.saveProject(res.project);
        return {
          projectId: res.project.id,
          sceneId: res.scene.id,
          plan: res.plan,
          validation: res.validation,
        };
      }

      default:
        throw new Error(`Unknown studio tool: ${tool}`);
    }
  }
}

export const STUDIO_TOOL_CATALOG = [
  'list_engines',
  'inspect_project',
  'create_project',
  'list_assets',
  'import_asset',
  'inspect_asset',
  'create_scene',
  'create_vector',
  'create_character',
  'prepare_character',
  'create_rig',
  'create_animation',
  'create_walk_cycle',
  'create_facial_expression',
  'add_keyframe',
  'modify_keyframe',
  'modify_scene',
  'create_web_animation',
  'create_3d_scene',
  'render_preview',
  'validate_scene',
  'inspect_animation',
  'export_asset',
  'export_animation',
  'integrate_into_project',
  'get_job_status',
  'ai_orchestrate',
] as const;
