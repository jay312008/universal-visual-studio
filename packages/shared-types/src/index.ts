import { z } from 'zod';

// ============================================================================
// Engine Categories & Capabilities
// ============================================================================

export const EngineCategorySchema = z.enum([
  'vector',
  'raster',
  'character-2d',
  'three-d',
  'web-motion',
  'motion-graphics',
  'interactive',
]);
export type EngineCategory = z.infer<typeof EngineCategorySchema>;

export const ExportFormatSchema = z.enum([
  'svg',
  'svg-animated',
  'png',
  'jpeg',
  'webp',
  'gif',
  'lottie-json',
  'glb',
  'gltf',
  'html',
  'css',
  'js',
  'react-tsx',
  'mp4',
  'webm',
  'studio-json',
]);
export type ExportFormat = z.infer<typeof ExportFormatSchema>;

export const EngineStatusSchema = z.enum(['available', 'degraded', 'unavailable']);
export type EngineStatus = z.infer<typeof EngineStatusSchema>;

export const EngineDescriptorSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: EngineCategorySchema,
  status: EngineStatusSchema,
  reason: z.string().optional(),
  version: z.string(),
  capabilities: z.array(z.string()),
  exportFormats: z.array(ExportFormatSchema),
  requiresExternalBinary: z.string().optional(),
  localSupported: z.boolean(),
  cloudSupported: z.boolean(),
});
export type EngineDescriptor = z.infer<typeof EngineDescriptorSchema>;

// ============================================================================
// Universal Scene System
// ============================================================================

export const EasingTypeSchema = z.enum([
  'linear',
  'ease',
  'ease-in',
  'ease-out',
  'ease-in-out',
  'cubic-bezier',
  'spring',
  'step',
]);
export type EasingType = z.infer<typeof EasingTypeSchema>;

export const TransformSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  z: z.number().default(0),
  rotation: z.number().default(0),
  rotationX: z.number().default(0),
  rotationY: z.number().default(0),
  rotationZ: z.number().default(0),
  scaleX: z.number().default(1),
  scaleY: z.number().default(1),
  scaleZ: z.number().default(1),
  skewX: z.number().default(0),
  skewY: z.number().default(0),
  anchorX: z.number().default(0),
  anchorY: z.number().default(0),
});
export type Transform = z.infer<typeof TransformSchema>;

export const GradientStopSchema = z.object({
  offset: z.number().min(0).max(1),
  color: z.string(),
  opacity: z.number().min(0).max(1).default(1),
});

export const GradientSchema = z.object({
  id: z.string(),
  type: z.enum(['linear', 'radial']),
  angle: z.number().default(0),
  stops: z.array(GradientStopSchema),
});
export type Gradient = z.infer<typeof GradientSchema>;

export const NodeStyleSchema = z.object({
  fill: z.string().optional(),
  fillGradient: GradientSchema.optional(),
  stroke: z.string().optional(),
  strokeWidth: z.number().optional(),
  strokeLinecap: z.enum(['butt', 'round', 'square']).optional(),
  strokeLinejoin: z.enum(['miter', 'round', 'bevel']).optional(),
  strokeDasharray: z.string().optional(),
  clipPathId: z.string().optional(),
  maskId: z.string().optional(),
  filter: z.string().optional(),
  blendMode: z.string().optional(),
  borderRadius: z.number().optional(),
  fontFamily: z.string().optional(),
  fontSize: z.number().optional(),
  fontWeight: z.union([z.string(), z.number()]).optional(),
  textAnchor: z.enum(['start', 'middle', 'end']).optional(),
});
export type NodeStyle = z.infer<typeof NodeStyleSchema>;

export const BoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  parentId: z.string().nullable().default(null),
  x: z.number(),
  y: z.number(),
  length: z.number(),
  angle: z.number().default(0),
  minAngle: z.number().optional(),
  maxAngle: z.number().optional(),
  attachedNodeIds: z.array(z.string()).default([]),
});
export type Bone = z.infer<typeof BoneSchema>;

export const IKChainSchema = z.object({
  id: z.string(),
  name: z.string(),
  boneIds: z.array(z.string()),
  targetX: z.number(),
  targetY: z.number(),
  iterations: z.number().int().min(1).max(20).default(6),
});
export type IKChain = z.infer<typeof IKChainSchema>;

export const FacialExpressionSchema = z.object({
  id: z.string(),
  name: z.string(),
  eyeOpenLeft: z.number().min(0).max(1.5).default(1),
  eyeOpenRight: z.number().min(0).max(1.5).default(1),
  pupilOffsetX: z.number().default(0),
  pupilOffsetY: z.number().default(0),
  browAngleLeft: z.number().default(0),
  browAngleRight: z.number().default(0),
  mouthShape: z.enum(['neutral', 'smile', 'open', 'surprised', 'frown', 'talk-a', 'talk-o']).default('neutral'),
  mouthScale: z.number().default(1),
});
export type FacialExpression = z.infer<typeof FacialExpressionSchema>;

export const RigSchema = z.object({
  id: z.string(),
  bones: z.array(BoneSchema).default([]),
  ikChains: z.array(IKChainSchema).default([]),
  expressions: z.array(FacialExpressionSchema).default([]),
  activeExpression: z.string().optional(),
});
export type Rig = z.infer<typeof RigSchema>;

export const MaterialSchema = z.object({
  kind: z.enum(['standard', 'basic', 'physical', 'toon']).default('standard'),
  color: z.string().default('#6366f1'),
  metalness: z.number().min(0).max(1).default(0.1),
  roughness: z.number().min(0).max(1).default(0.6),
  emissive: z.string().optional(),
  wireframe: z.boolean().default(false),
  textureAssetId: z.string().optional(),
});
export type Material = z.infer<typeof MaterialSchema>;

export const InteractiveEventSchema = z.object({
  trigger: z.enum(['hover', 'click', 'scroll', 'load', 'state-enter']),
  action: z.enum(['play-state', 'toggle-class', 'set-property', 'emit-event']),
  target: z.string().optional(),
  params: z.record(z.unknown()).default({}),
});
export type InteractiveEvent = z.infer<typeof InteractiveEventSchema>;

export const ConstraintSchema = z.object({
  type: z.enum(['look-at', 'follow-path', 'copy-transform', 'clamp-position']),
  targetNodeId: z.string().optional(),
  params: z.record(z.unknown()).default({}),
});
export type Constraint = z.infer<typeof ConstraintSchema>;

export const SceneNodeTypeSchema = z.enum([
  'group',
  'shape',
  'path',
  'text',
  'image',
  'character',
  'bone',
  'mesh',
  'camera',
  'light',
  'web-element',
]);
export type SceneNodeType = z.infer<typeof SceneNodeTypeSchema>;

export const SceneNodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: SceneNodeTypeSchema,
  parentId: z.string().nullable().default(null),
  layerId: z.string().optional(),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  transform: TransformSchema.default({}),
  style: NodeStyleSchema.default({}),
  // Geometry / content fields (typed by node kind)
  shapeKind: z.enum(['rect', 'circle', 'ellipse', 'polygon', 'line', 'star', 'wave']).optional(),
  width: z.number().optional(),
  height: z.number().optional(),
  radius: z.number().optional(),
  rx: z.number().optional(),
  ry: z.number().optional(),
  pathData: z.string().optional(),
  points: z.array(z.tuple([z.number(), z.number()])).optional(),
  text: z.string().optional(),
  imageAssetId: z.string().optional(),
  imageSrc: z.string().optional(),
  // 3D fields
  meshKind: z.enum(['box', 'sphere', 'cylinder', 'cone', 'torus', 'plane', 'gltf']).optional(),
  gltfAssetId: z.string().optional(),
  material: MaterialSchema.optional(),
  lightKind: z.enum(['ambient', 'directional', 'point', 'spot']).optional(),
  lightIntensity: z.number().optional(),
  lightColor: z.string().optional(),
  cameraFov: z.number().optional(),
  // Character / Rigging
  rig: RigSchema.optional(),
  // Web motion / interactive
  webMotion: z.record(z.unknown()).optional(),
  constraints: z.array(ConstraintSchema).default([]),
  events: z.array(InteractiveEventSchema).default([]),
  nativeSourceRef: z.string().optional(),
  metadata: z.record(z.unknown()).default({}),
});
export type SceneNode = z.infer<typeof SceneNodeSchema>;

export const LayerSchema = z.object({
  id: z.string(),
  name: z.string(),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  blendMode: z.string().default('normal'),
  order: z.number().int().default(0),
});
export type Layer = z.infer<typeof LayerSchema>;

export const KeyframeSchema = z.object({
  id: z.string(),
  timeMs: z.number().min(0),
  value: z.union([z.number(), z.string(), z.boolean(), z.record(z.number())]),
  easing: EasingTypeSchema.default('ease-in-out'),
  bezier: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
});
export type Keyframe = z.infer<typeof KeyframeSchema>;

export const AnimationTrackSchema = z.object({
  id: z.string(),
  targetNodeId: z.string(),
  property: z.string(), // e.g., "transform.x", "transform.y", "transform.rotation", "opacity", "pathData", "bone.leftLeg.angle"
  keyframes: z.array(KeyframeSchema).default([]),
});
export type AnimationTrack = z.infer<typeof AnimationTrackSchema>;

export const AnimationStateSchema = z.object({
  id: z.string(),
  name: z.string(),
  durationMs: z.number().positive(),
  loop: z.boolean().default(true),
  tracks: z.array(AnimationTrackSchema).default([]),
  transitions: z.array(z.object({
    toStateId: z.string(),
    trigger: z.string(),
    blendMs: z.number().default(150),
  })).default([]),
});
export type AnimationState = z.infer<typeof AnimationStateSchema>;

export const UniversalSceneSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(''),
  engine: EngineCategorySchema,
  width: z.number().positive().default(800),
  height: z.number().positive().default(600),
  fps: z.number().positive().default(30),
  durationMs: z.number().positive().default(3000),
  loop: z.boolean().default(true),
  backgroundColor: z.string().default('transparent'),
  layers: z.array(LayerSchema).default([]),
  nodes: z.array(SceneNodeSchema).default([]),
  tracks: z.array(AnimationTrackSchema).default([]),
  animationStates: z.array(AnimationStateSchema).default([]),
  activeStateId: z.string().optional(),
  metadata: z.record(z.unknown()).default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type UniversalScene = z.infer<typeof UniversalSceneSchema>;

// ============================================================================
// Project, Asset, Export, Job & Sync Schemas
// ============================================================================

export const AssetSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  name: z.string(),
  kind: ExportFormatSchema,
  mimeType: z.string(),
  relativePath: z.string(),
  storageKey: z.string().optional(),
  sizeBytes: z.number().int().nonnegative().default(0),
  width: z.number().optional(),
  height: z.number().optional(),
  thumbnailPath: z.string().optional(),
  version: z.number().int().positive().default(1),
  dependencies: z.array(z.string()).default([]),
  sourceAssetId: z.string().optional(),
  metadata: z.record(z.unknown()).default({}),
  createdAt: z.string(),
});
export type Asset = z.infer<typeof AssetSchema>;

export const ProjectSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(''),
  schemaVersion: z.string().default('1.0.0'),
  defaultEngine: EngineCategorySchema.default('vector'),
  scenes: z.array(UniversalSceneSchema).default([]),
  assets: z.array(AssetSchema).default([]),
  settings: z.object({
    theme: z.enum(['dark', 'light']).default('dark'),
    lowResourceMode: z.boolean().default(true),
    defaultFps: z.number().default(30),
    previewQuality: z.enum(['low', 'medium', 'high']).default('medium'),
  }).default({}),
  syncMetadata: z.object({
    lastSyncedAt: z.string().optional(),
    remoteProjectId: z.string().optional(),
    revision: z.number().int().default(1),
  }).default({}),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Project = z.infer<typeof ProjectSchema>;

export const JobStatusSchema = z.enum(['queued', 'running', 'completed', 'failed', 'cancelled']);
export type JobStatus = z.infer<typeof JobStatusSchema>;

export const JobSchema = z.object({
  id: z.string(),
  projectId: z.string(),
  sceneId: z.string().optional(),
  type: z.enum(['render-preview', 'export-asset', 'export-video', 'ai-orchestrate', 'blender-render', 'character-rig']),
  status: JobStatusSchema,
  progress: z.number().min(0).max(100).default(0),
  environment: z.enum(['local', 'cloud']),
  payload: z.record(z.unknown()).default({}),
  result: z.record(z.unknown()).optional(),
  error: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  completedAt: z.string().optional(),
});
export type Job = z.infer<typeof JobSchema>;

export const ExportResultSchema = z.object({
  success: z.boolean(),
  format: ExportFormatSchema,
  files: z.array(z.object({
    filename: z.string(),
    mimeType: z.string(),
    content: z.string(),
    encoding: z.enum(['utf-8', 'base64']).default('utf-8'),
    savedPath: z.string().optional(),
  })),
  warnings: z.array(z.string()).default([]),
  limitations: z.array(z.string()).default([]),
  metadata: z.record(z.unknown()).default({}),
});
export type ExportResult = z.infer<typeof ExportResultSchema>;

export const ValidationIssueSchema = z.object({
  severity: z.enum(['error', 'warning', 'info']),
  code: z.string(),
  message: z.string(),
  nodeId: z.string().optional(),
  trackId: z.string().optional(),
});
export type ValidationIssue = z.infer<typeof ValidationIssueSchema>;

export const ValidationResultSchema = z.object({
  valid: z.boolean(),
  issues: z.array(ValidationIssueSchema),
  summary: z.string(),
});
export type ValidationResult = z.infer<typeof ValidationResultSchema>;

// ============================================================================
// Structured AI Orchestration Plan & Operation Schemas
// ============================================================================

export const StudioOperationSchema = z.discriminatedUnion('op', [
  z.object({
    op: z.literal('create_scene'),
    name: z.string(),
    engine: EngineCategorySchema,
    width: z.number().optional(),
    height: z.number().optional(),
    durationMs: z.number().optional(),
    backgroundColor: z.string().optional(),
  }),
  z.object({
    op: z.literal('add_node'),
    sceneId: z.string().optional(),
    node: SceneNodeSchema.partial().extend({
      name: z.string(),
      type: SceneNodeTypeSchema,
    }),
  }),
  z.object({
    op: z.literal('add_keyframe'),
    sceneId: z.string().optional(),
    targetNodeId: z.string(),
    property: z.string(),
    timeMs: z.number(),
    value: z.union([z.number(), z.string(), z.boolean(), z.record(z.number())]),
    easing: EasingTypeSchema.optional(),
  }),
  z.object({
    op: z.literal('create_water_wave'),
    name: z.string().default('Water Wave Animation'),
    width: z.number().default(800),
    height: z.number().default(400),
    layers: z.number().int().min(1).max(5).default(3),
    palette: z.array(z.string()).optional(),
    durationMs: z.number().default(4000),
  }),
  z.object({
    op: z.literal('create_character'),
    name: z.string(),
    style: z.enum(['cartoon', 'robot', 'minimal', 'mascot']).default('cartoon'),
    primaryColor: z.string().optional(),
    accentColor: z.string().optional(),
    animations: z.array(z.enum(['idle', 'walk', 'run', 'jump', 'wave', 'dance'])).default(['idle', 'walk']),
    expression: z.enum(['neutral', 'smile', 'surprised', 'open', 'frown']).optional(),
  }),
  z.object({
    op: z.literal('create_web_animation'),
    name: z.string(),
    preset: z.enum(['floating-hero', 'ocean-wave', 'parallax-cards', 'text-reveal', 'confetti', 'interactive-button', 'liquid-blob']),
    framework: z.enum(['react-tsx', 'html', 'css']).default('react-tsx'),
    colors: z.array(z.string()).optional(),
  }),
  z.object({
    op: z.literal('create_3d_scene'),
    name: z.string(),
    preset: z.enum(['cartoon-character-dance', 'product-turntable', 'floating-primitives', 'custom']).default('floating-primitives'),
    durationMs: z.number().default(4000),
  }),
  z.object({
    op: z.literal('export'),
    format: ExportFormatSchema,
    outputDir: z.string().optional(),
  }),
]);
export type StudioOperation = z.infer<typeof StudioOperationSchema>;

export const ExecutionPlanSchema = z.object({
  intent: z.string(),
  selectedEngine: EngineCategorySchema,
  reasoning: z.string(),
  providerUsed: z.string(),
  operations: z.array(StudioOperationSchema),
});
export type ExecutionPlan = z.infer<typeof ExecutionPlanSchema>;
