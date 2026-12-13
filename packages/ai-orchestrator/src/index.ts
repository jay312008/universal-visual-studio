import {
  ExecutionPlan,
  ExecutionPlanSchema,
  ExportResult,
  Project,
  UniversalScene,
  ValidationResult,
} from '@studio/shared-types';
import { nowIso } from '@studio/core';
import { addNode, createScene, validateScene } from '@studio/scene-engine';
import { addKeyframe } from '@studio/animation-engine';
import { createWaterWaveScene } from '@studio/vector-engine';
import {
  CharacterAction,
  CharacterStyle,
  createCharacterScene,
  setCharacterExpression,
} from '@studio/character-engine';
import { createWebMotionScene } from '@studio/web-motion-engine';
import { create3DScene } from '@studio/three-dimensional-engine';
import { exportScene } from '@studio/export-engine';

export interface AIProviderAdapter {
  readonly id: string;
  isConfigured(): boolean;
  plan(prompt: string, project?: Project): Promise<ExecutionPlan>;
}

/**
 * Deterministic local rule-based planner. Works 100% offline with zero API keys.
 */
export class LocalDeterministicProvider implements AIProviderAdapter {
  readonly id = 'local-deterministic';

  isConfigured(): boolean {
    return true;
  }

  async plan(prompt: string): Promise<ExecutionPlan> {
    const p = prompt.toLowerCase();

    // 1. 3D scene detection
    if (/\b3d\b|three\.?js|blender|glb|gltf|turntable/.test(p)) {
      const preset = /character|dance|cartoon/.test(p)
        ? 'cartoon-character-dance'
        : /turntable|product/.test(p)
          ? 'product-turntable'
          : 'floating-primitives';
      return ExecutionPlanSchema.parse({
        intent: prompt,
        selectedEngine: 'three-d',
        reasoning: 'Prompt requests 3D graphics/animation; selected Three.js + Blender 3D engine.',
        providerUsed: this.id,
        operations: [
          { op: 'create_3d_scene', name: '3D Animated Scene', preset, durationMs: 4000 },
        ],
      });
    }

    // 2. Water-wave SVG animation detection (Test A)
    if (/water[\s-]?wave|ocean[\s-]?wave|wave animation/.test(p) && !/landing page|hero/.test(p)) {
      return ExecutionPlanSchema.parse({
        intent: prompt,
        selectedEngine: 'vector',
        reasoning: 'Prompt requests a looping water-wave visual animation; selected Vector SVG engine with seamless multi-layer wave paths.',
        providerUsed: this.id,
        operations: [
          { op: 'create_water_wave', name: 'Looping Water Wave Animation', width: 800, height: 400, layers: 3, durationMs: 4000 },
        ],
      });
    }

    // 3. Website / Hero / Landing page / Floating / Confetti animation detection (Test C)
    if (/hero|landing page|website|floating|parallax|confetti|button|scroll/.test(p)) {
      const preset = /ocean|wave/.test(p)
        ? 'ocean-wave'
        : /confetti|celebration/.test(p)
          ? 'confetti'
          : /parallax/.test(p)
            ? 'parallax-cards'
            : /button/.test(p)
              ? 'interactive-button'
              : /text/.test(p)
                ? 'text-reveal'
                : 'floating-hero';
      return ExecutionPlanSchema.parse({
        intent: prompt,
        selectedEngine: 'web-motion',
        reasoning: `Prompt targets a web UI / hero animation; selected Web Motion engine (${preset}).`,
        providerUsed: this.id,
        operations: [
          { op: 'create_web_animation', name: 'Hero Floating Animation', preset, framework: 'react-tsx' },
        ],
      });
    }

    // 4. 2D Character & Skeletal Animation detection (Test B)
    if (/character|robot|walk|run|jump|wave|dance|mascot|rig|molly|smile|surprised/.test(p)) {
      const style: CharacterStyle = /robot/.test(p) ? 'robot' : /mascot/.test(p) ? 'mascot' : 'cartoon';
      const anims: CharacterAction[] = [];
      if (/idle/.test(p)) anims.push('idle');
      if (/walk/.test(p)) anims.push('walk');
      if (/run/.test(p)) anims.push('run');
      if (/jump/.test(p)) anims.push('jump');
      if (/wav/.test(p)) anims.push('wave');
      if (/danc/.test(p)) anims.push('dance');
      if (anims.length === 0) anims.push('idle', 'walk');

      const expr = /surprised/.test(p)
        ? 'surprised'
        : /frown|sad/.test(p)
          ? 'frown'
          : /smile|happy/.test(p)
            ? 'smile'
            : 'smile';

      const nameMatch = prompt.match(/\b(Molly|Bot|Robo|Hero|Buddy)\b/i);
      const charName = nameMatch ? nameMatch[1] : style === 'robot' ? 'Cute Robot' : 'Cartoon Character';

      return ExecutionPlanSchema.parse({
        intent: prompt,
        selectedEngine: 'character-2d',
        reasoning: `Prompt requests a 2D animated character (${anims.join(', ')}); selected 2D Character & Skeletal Rig engine.`,
        providerUsed: this.id,
        operations: [
          {
            op: 'create_character',
            name: charName,
            style,
            animations: anims,
            expression: expr,
          },
        ],
      });
    }

    // 5. Default fallback: editable vector animation
    return ExecutionPlanSchema.parse({
      intent: prompt,
      selectedEngine: 'vector',
      reasoning: 'Selected Vector SVG engine for general visual/logo animation.',
      providerUsed: this.id,
      operations: [
        { op: 'create_scene', name: prompt.slice(0, 48) || 'Vector Animation', engine: 'vector', width: 800, height: 500, durationMs: 3000, backgroundColor: '#0f172a' },
        {
          op: 'add_node',
          node: {
            name: 'Animated Emblem',
            type: 'shape',
            shapeKind: 'circle',
            radius: 72,
            transform: { x: 400, y: 250, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
            style: { fill: '#38bdf8', stroke: '#e0f2fe', strokeWidth: 4 },
          },
        },
      ],
    });
  }
}

/**
 * Optional OpenAI-compatible provider (supports OpenAI, Groq, OpenRouter, Ollama).
 * Never executes arbitrary code — strictly validates JSON output with ExecutionPlanSchema.
 */
export class OpenAICompatibleProvider implements AIProviderAdapter {
  readonly id: string;
  private baseUrl: string;
  private apiKey: string;
  private model: string;

  constructor(config?: { baseUrl?: string; apiKey?: string; model?: string; id?: string }) {
    this.id = config?.id ?? 'openai-compatible';
    this.baseUrl = config?.baseUrl ?? process.env.STUDIO_AI_BASE_URL ?? '';
    this.apiKey = config?.apiKey ?? process.env.STUDIO_AI_API_KEY ?? '';
    this.model = config?.model ?? process.env.STUDIO_AI_MODEL ?? 'gpt-4o-mini';
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && (this.apiKey || this.baseUrl.includes('localhost') || this.baseUrl.includes('127.0.0.1')));
  }

  async plan(prompt: string): Promise<ExecutionPlan> {
    if (!this.isConfigured()) {
      throw new Error('OpenAICompatibleProvider is not configured. Set STUDIO_AI_BASE_URL and STUDIO_AI_API_KEY.');
    }
    const systemPrompt = `You are the Universal AI Visual & Animation Studio planner. Return ONLY valid JSON matching ExecutionPlanSchema with fields: intent, selectedEngine, reasoning, providerUsed, operations. Never return JavaScript.`;
    const res = await fetch(`${this.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.apiKey ? { Authorization: `Bearer ${this.apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: this.model,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) {
      throw new Error(`AI provider HTTP ${res.status}`);
    }
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error('Empty response from AI provider');
    const parsed = JSON.parse(content);
    return ExecutionPlanSchema.parse({ ...parsed, providerUsed: this.id });
  }
}

export class StudioAIOrchestrator {
  private providers: AIProviderAdapter[];

  constructor(providers?: AIProviderAdapter[]) {
    this.providers = providers ?? [
      new OpenAICompatibleProvider(),
      new LocalDeterministicProvider(),
    ];
  }

  listProviders(): Array<{ id: string; configured: boolean }> {
    return this.providers.map((p) => ({ id: p.id, configured: p.isConfigured() }));
  }

  async createPlan(prompt: string, project?: Project, preferredProviderId?: string): Promise<ExecutionPlan> {
    const ordered = preferredProviderId
      ? this.providers.filter((p) => p.id === preferredProviderId)
      : this.providers;

    for (const provider of ordered) {
      if (!provider.isConfigured()) continue;
      try {
        return await provider.plan(prompt, project);
      } catch {
        // Fall through to deterministic local provider
      }
    }
    return new LocalDeterministicProvider().plan(prompt);
  }

  async orchestrate(
    project: Project,
    prompt: string,
    options?: { preferredProviderId?: string }
  ): Promise<{
    project: Project;
    plan: ExecutionPlan;
    scene: UniversalScene;
    validation: ValidationResult;
    exports: ExportResult[];
  }> {
    const plan = await this.createPlan(prompt, project, options?.preferredProviderId);
    let currentScene: UniversalScene | undefined;
    const exports: ExportResult[] = [];
    let updatedProject = { ...project, scenes: [...project.scenes] };

    for (const op of plan.operations) {
      switch (op.op) {
        case 'create_scene':
          currentScene = createScene({
            name: op.name,
            engine: op.engine,
            width: op.width,
            height: op.height,
            durationMs: op.durationMs,
            backgroundColor: op.backgroundColor,
          });
          break;
        case 'create_water_wave':
          currentScene = createWaterWaveScene({
            name: op.name,
            width: op.width,
            height: op.height,
            layers: op.layers,
            palette: op.palette,
            durationMs: op.durationMs,
          });
          break;
        case 'create_character':
          currentScene = createCharacterScene({
            name: op.name,
            style: op.style,
            primaryColor: op.primaryColor,
            accentColor: op.accentColor,
            animations: op.animations,
            expression: op.expression,
          });
          if (op.expression && currentScene.nodes[0]) {
            currentScene = setCharacterExpression(currentScene, currentScene.nodes[0].id, op.expression);
          }
          break;
        case 'create_web_animation':
          currentScene = createWebMotionScene({
            name: op.name,
            preset: op.preset,
            colors: op.colors,
          });
          break;
        case 'create_3d_scene':
          currentScene = create3DScene({
            name: op.name,
            preset: op.preset,
            durationMs: op.durationMs,
          });
          break;
        case 'add_node': {
          if (!currentScene) {
            currentScene = createScene({ name: 'Untitled Scene', engine: plan.selectedEngine });
          }
          const added = addNode(currentScene, op.node);
          currentScene = added.scene;
          // Add gentle default breathing animation so fallback scenes visibly animate
          currentScene = addKeyframe(currentScene, {
            targetNodeId: added.node.id,
            property: 'transform.scaleX',
            timeMs: 0,
            value: 1,
            easing: 'ease-in-out',
          }).scene;
          currentScene = addKeyframe(currentScene, {
            targetNodeId: added.node.id,
            property: 'transform.scaleX',
            timeMs: currentScene.durationMs / 2,
            value: 1.12,
            easing: 'ease-in-out',
          }).scene;
          currentScene = addKeyframe(currentScene, {
            targetNodeId: added.node.id,
            property: 'transform.scaleX',
            timeMs: currentScene.durationMs,
            value: 1,
            easing: 'ease-in-out',
          }).scene;
          break;
        }
        case 'add_keyframe':
          if (currentScene) {
            currentScene = addKeyframe(currentScene, {
              targetNodeId: op.targetNodeId,
              property: op.property,
              timeMs: op.timeMs,
              value: op.value,
              easing: op.easing,
            }).scene;
          }
          break;
        case 'export':
          if (currentScene) {
            exports.push(exportScene(currentScene, op.format, op.outputDir));
          }
          break;
      }
    }

    if (!currentScene) {
      currentScene = createScene({ name: 'Generated Scene', engine: plan.selectedEngine });
    }

    const validation = validateScene(currentScene);
    updatedProject = {
      ...updatedProject,
      scenes: [...updatedProject.scenes, currentScene],
      updatedAt: nowIso(),
    };

    return {
      project: updatedProject,
      plan,
      scene: currentScene,
      validation,
      exports,
    };
  }
}
