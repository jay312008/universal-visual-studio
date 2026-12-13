import {
  EngineCategory,
  Layer,
  Project,
  ProjectSchema,
  SceneNode,
  SceneNodeSchema,
  UniversalScene,
  UniversalSceneSchema,
  ValidationIssue,
  ValidationResult,
} from '@studio/shared-types';
import { createId, nowIso } from '@studio/core';

export function createProject(input: {
  name: string;
  description?: string;
  defaultEngine?: EngineCategory;
}): Project {
  const now = nowIso();
  return ProjectSchema.parse({
    id: createId('proj'),
    name: input.name,
    description: input.description ?? '',
    defaultEngine: input.defaultEngine ?? 'vector',
    scenes: [],
    assets: [],
    createdAt: now,
    updatedAt: now,
  });
}

export function createScene(input: {
  name: string;
  engine: EngineCategory;
  description?: string;
  width?: number;
  height?: number;
  fps?: number;
  durationMs?: number;
  loop?: boolean;
  backgroundColor?: string;
}): UniversalScene {
  const now = nowIso();
  const defaultLayer: Layer = {
    id: createId('layer'),
    name: 'Layer 1',
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    order: 0,
  };
  return UniversalSceneSchema.parse({
    id: createId('scene'),
    name: input.name,
    description: input.description ?? '',
    engine: input.engine,
    width: input.width ?? 800,
    height: input.height ?? 600,
    fps: input.fps ?? 30,
    durationMs: input.durationMs ?? 3000,
    loop: input.loop ?? true,
    backgroundColor: input.backgroundColor ?? 'transparent',
    layers: [defaultLayer],
    nodes: [],
    tracks: [],
    animationStates: [],
    metadata: {},
    createdAt: now,
    updatedAt: now,
  });
}

export function addLayer(scene: UniversalScene, name: string): { scene: UniversalScene; layer: Layer } {
  const layer: Layer = {
    id: createId('layer'),
    name,
    visible: true,
    locked: false,
    opacity: 1,
    blendMode: 'normal',
    order: scene.layers.length,
  };
  return {
    layer,
    scene: {
      ...scene,
      layers: [...scene.layers, layer],
      updatedAt: nowIso(),
    },
  };
}

export function addNode(
  scene: UniversalScene,
  nodeInput: Partial<SceneNode> & Pick<SceneNode, 'name' | 'type'>
): { scene: UniversalScene; node: SceneNode } {
  const defaultLayerId = scene.layers[0]?.id;
  const node = SceneNodeSchema.parse({
    ...nodeInput,
    id: nodeInput.id ?? createId('node'),
    layerId: nodeInput.layerId ?? defaultLayerId,
  });
  return {
    node,
    scene: {
      ...scene,
      nodes: [...scene.nodes, node],
      updatedAt: nowIso(),
    },
  };
}

export function updateNode(
  scene: UniversalScene,
  nodeId: string,
  patch: Partial<SceneNode>
): UniversalScene {
  const idx = scene.nodes.findIndex((n) => n.id === nodeId);
  if (idx === -1) {
    throw new Error(`Node not found: ${nodeId}`);
  }
  const existing = scene.nodes[idx];
  const merged = SceneNodeSchema.parse({
    ...existing,
    ...patch,
    id: existing.id,
    transform: patch.transform ? { ...existing.transform, ...patch.transform } : existing.transform,
    style: patch.style ? { ...existing.style, ...patch.style } : existing.style,
  });
  const nodes = [...scene.nodes];
  nodes[idx] = merged;
  return {
    ...scene,
    nodes,
    updatedAt: nowIso(),
  };
}

export function removeNode(scene: UniversalScene, nodeId: string): UniversalScene {
  const toRemove = new Set<string>([nodeId]);
  let expanded = true;
  while (expanded) {
    expanded = false;
    for (const node of scene.nodes) {
      if (node.parentId && toRemove.has(node.parentId) && !toRemove.has(node.id)) {
        toRemove.add(node.id);
        expanded = true;
      }
    }
  }
  return {
    ...scene,
    nodes: scene.nodes.filter((n) => !toRemove.has(n.id)),
    tracks: scene.tracks.filter((t) => !toRemove.has(t.targetNodeId)),
    updatedAt: nowIso(),
  };
}

export function groupNodes(
  scene: UniversalScene,
  nodeIds: string[],
  groupName = 'Group'
): { scene: UniversalScene; group: SceneNode } {
  const idSet = new Set(nodeIds);
  const { scene: withGroup, node: group } = addNode(scene, {
    name: groupName,
    type: 'group',
  });
  const nodes = withGroup.nodes.map((n) =>
    idSet.has(n.id) ? { ...n, parentId: group.id } : n
  );
  return {
    group,
    scene: { ...withGroup, nodes, updatedAt: nowIso() },
  };
}

export function ungroupNodes(scene: UniversalScene, groupId: string): UniversalScene {
  const group = scene.nodes.find((n) => n.id === groupId && n.type === 'group');
  if (!group) return scene;
  const nodes = scene.nodes
    .filter((n) => n.id !== groupId)
    .map((n) => (n.parentId === groupId ? { ...n, parentId: group.parentId } : n));
  return { ...scene, nodes, updatedAt: nowIso() };
}

export function validateScene(scene: UniversalScene): ValidationResult {
  const issues: ValidationIssue[] = [];
  const parsed = UniversalSceneSchema.safeParse(scene);
  if (!parsed.success) {
    issues.push({
      severity: 'error',
      code: 'SCHEMA_INVALID',
      message: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; '),
    });
    return {
      valid: false,
      issues,
      summary: `Scene schema validation failed with ${issues.length} error(s).`,
    };
  }

  const nodeIds = new Set(scene.nodes.map((n) => n.id));
  if (scene.nodes.length === 0) {
    issues.push({
      severity: 'warning',
      code: 'EMPTY_SCENE',
      message: 'Scene has no nodes.',
    });
  }

  for (const node of scene.nodes) {
    if (node.parentId && !nodeIds.has(node.parentId)) {
      issues.push({
        severity: 'error',
        code: 'ORPHAN_NODE',
        message: `Node "${node.name}" references missing parent "${node.parentId}".`,
        nodeId: node.id,
      });
    }
    if (node.type === 'path' && !node.pathData) {
      issues.push({
        severity: 'error',
        code: 'MISSING_PATH_DATA',
        message: `Path node "${node.name}" has no pathData.`,
        nodeId: node.id,
      });
    }
    if (node.type === 'character' && (!node.rig || node.rig.bones.length === 0)) {
      issues.push({
        severity: 'warning',
        code: 'CHARACTER_NO_RIG',
        message: `Character "${node.name}" has no skeletal rig bones.`,
        nodeId: node.id,
      });
    }
  }

  const allTracks = [
    ...scene.tracks,
    ...scene.animationStates.flatMap((s) => s.tracks),
  ];
  for (const track of allTracks) {
    if (!nodeIds.has(track.targetNodeId)) {
      issues.push({
        severity: 'error',
        code: 'MISSING_TRACK_TARGET',
        message: `Animation track "${track.property}" targets missing node "${track.targetNodeId}".`,
        trackId: track.id,
      });
    }
    for (const kf of track.keyframes) {
      if (kf.timeMs > scene.durationMs) {
        issues.push({
          severity: 'warning',
          code: 'KEYFRAME_OUT_OF_RANGE',
          message: `Keyframe at ${kf.timeMs}ms exceeds scene duration ${scene.durationMs}ms.`,
          trackId: track.id,
        });
      }
    }
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;
  return {
    valid: errorCount === 0,
    issues,
    summary:
      errorCount === 0
        ? `Scene "${scene.name}" is valid (${scene.nodes.length} nodes, ${allTracks.length} tracks, ${warningCount} warnings).`
        : `Scene "${scene.name}" failed validation with ${errorCount} error(s) and ${warningCount} warning(s).`,
  };
}
