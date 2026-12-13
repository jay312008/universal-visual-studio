import { execFileSync } from 'node:child_process';
import { ExportResult, UniversalScene } from '@studio/shared-types';
import { addNode, createScene } from '@studio/scene-engine';
import { addKeyframe } from '@studio/animation-engine';

export function detectBlenderBinary(): { available: boolean; version?: string; path?: string } {
  try {
    const out = execFileSync('blender', ['--version'], { encoding: 'utf-8', timeout: 3000 });
    const firstLine = out.split('\n')[0]?.trim();
    return { available: true, version: firstLine, path: 'blender' };
  } catch {
    return { available: false };
  }
}

export function create3DScene(options: {
  name: string;
  preset?: 'cartoon-character-dance' | 'product-turntable' | 'floating-primitives' | 'custom';
  durationMs?: number;
}): UniversalScene {
  const preset = options.preset ?? 'floating-primitives';
  const durationMs = options.durationMs ?? 4000;

  let scene = createScene({
    name: options.name,
    engine: 'three-d',
    description: `Interactive 3D scene (${preset}) for Three.js viewport, glTF export, and optional Blender headless rendering`,
    width: 960,
    height: 540,
    fps: 30,
    durationMs,
    loop: true,
    backgroundColor: '#090d16',
  });

  // Camera
  scene = addNode(scene, {
    name: 'Main Camera',
    type: 'camera',
    cameraFov: 45,
    transform: { x: 0, y: 2.2, z: 6, rotation: 0, rotationX: -12, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
  }).scene;

  // Lights
  scene = addNode(scene, {
    name: 'Key Light',
    type: 'light',
    lightKind: 'directional',
    lightIntensity: 1.4,
    lightColor: '#ffffff',
    transform: { x: 4, y: 6, z: 4, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
  }).scene;

  scene = addNode(scene, {
    name: 'Fill Light',
    type: 'light',
    lightKind: 'ambient',
    lightIntensity: 0.65,
    lightColor: '#93c5fd',
  }).scene;

  if (preset === 'cartoon-character-dance') {
    const body = addNode(scene, {
      name: '3D Character Torso',
      type: 'mesh',
      meshKind: 'cylinder',
      transform: { x: 0, y: 0.8, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 0.6, scaleY: 1.1, scaleZ: 0.5, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      material: { kind: 'toon', color: '#6366f1', metalness: 0.1, roughness: 0.5, wireframe: false },
    });
    scene = body.scene;
    const head = addNode(scene, {
      name: '3D Character Head',
      type: 'mesh',
      meshKind: 'sphere',
      parentId: body.node.id,
      transform: { x: 0, y: 1.0, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 0.65, scaleY: 0.65, scaleZ: 0.65, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      material: { kind: 'toon', color: '#fde68a', metalness: 0.05, roughness: 0.6, wireframe: false },
    });
    scene = head.scene;

    scene = addKeyframe(scene, { targetNodeId: body.node.id, property: 'transform.rotationY', timeMs: 0, value: 0, easing: 'linear' }).scene;
    scene = addKeyframe(scene, { targetNodeId: body.node.id, property: 'transform.rotationY', timeMs: durationMs, value: 360, easing: 'linear' }).scene;
    scene = addKeyframe(scene, { targetNodeId: body.node.id, property: 'transform.y', timeMs: 0, value: 0.8, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: body.node.id, property: 'transform.y', timeMs: durationMs / 2, value: 1.2, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: body.node.id, property: 'transform.y', timeMs: durationMs, value: 0.8, easing: 'ease-in-out' }).scene;
  } else {
    const heroMesh = addNode(scene, {
      name: 'Hero Torus',
      type: 'mesh',
      meshKind: 'torus',
      transform: { x: 0, y: 0.9, z: 0, rotation: 0, rotationX: 15, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      material: { kind: 'standard', color: '#38bdf8', metalness: 0.35, roughness: 0.25, wireframe: false },
    });
    scene = heroMesh.scene;

    const accentMesh = addNode(scene, {
      name: 'Orbiting Sphere',
      type: 'mesh',
      meshKind: 'sphere',
      transform: { x: 1.8, y: 1.1, z: 0.5, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 0.45, scaleY: 0.45, scaleZ: 0.45, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      material: { kind: 'standard', color: '#f472b6', metalness: 0.2, roughness: 0.3, wireframe: false },
    });
    scene = accentMesh.scene;

    scene = addKeyframe(scene, { targetNodeId: heroMesh.node.id, property: 'transform.rotationY', timeMs: 0, value: 0, easing: 'linear' }).scene;
    scene = addKeyframe(scene, { targetNodeId: heroMesh.node.id, property: 'transform.rotationY', timeMs: durationMs, value: 360, easing: 'linear' }).scene;
    scene = addKeyframe(scene, { targetNodeId: accentMesh.node.id, property: 'transform.y', timeMs: 0, value: 1.1, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: accentMesh.node.id, property: 'transform.y', timeMs: durationMs / 2, value: 1.55, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: accentMesh.node.id, property: 'transform.y', timeMs: durationMs, value: 1.1, easing: 'ease-in-out' }).scene;
  }

  return scene;
}

/**
 * Inspects a glTF JSON or GLB binary buffer and returns verified structural metadata.
 */
export function inspectGltfOrGlb(buffer: Buffer): {
  format: 'glb' | 'gltf';
  version: string;
  sceneCount: number;
  nodeCount: number;
  meshCount: number;
  animationCount: number;
  skinCount: number;
} {
  // Check GLB magic header "glTF" (0x46546C67)
  if (buffer.length >= 20 && buffer.toString('ascii', 0, 4) === 'glTF') {
    const version = buffer.readUInt32LE(4);
    const jsonChunkLength = buffer.readUInt32LE(12);
    const jsonChunkType = buffer.readUInt32LE(16);
    if (jsonChunkType === 0x4e4f534a) {
      const jsonStr = buffer.toString('utf-8', 20, 20 + jsonChunkLength);
      const doc = JSON.parse(jsonStr) as Record<string, unknown[]>;
      return {
        format: 'glb',
        version: `${version}.0`,
        sceneCount: Array.isArray(doc.scenes) ? doc.scenes.length : 0,
        nodeCount: Array.isArray(doc.nodes) ? doc.nodes.length : 0,
        meshCount: Array.isArray(doc.meshes) ? doc.meshes.length : 0,
        animationCount: Array.isArray(doc.animations) ? doc.animations.length : 0,
        skinCount: Array.isArray(doc.skins) ? doc.skins.length : 0,
      };
    }
  }

  const doc = JSON.parse(buffer.toString('utf-8')) as Record<string, unknown>;
  const asset = (doc.asset as { version?: string } | undefined) ?? {};
  return {
    format: 'gltf',
    version: asset.version ?? '2.0',
    sceneCount: Array.isArray(doc.scenes) ? doc.scenes.length : 0,
    nodeCount: Array.isArray(doc.nodes) ? doc.nodes.length : 0,
    meshCount: Array.isArray(doc.meshes) ? doc.meshes.length : 0,
    animationCount: Array.isArray(doc.animations) ? doc.animations.length : 0,
    skinCount: Array.isArray(doc.skins) ? doc.skins.length : 0,
  };
}

export function generateBlenderAutomationScript(scene: UniversalScene): string {
  const meshes = scene.nodes.filter((n) => n.type === 'mesh');
  const lines = [
    '# Auto-generated headless Blender script from Universal Visual Studio',
    'import bpy, math',
    'bpy.ops.wm.read_factory_settings(use_empty=True)',
    `scene = bpy.context.scene`,
    `scene.render.fps = ${Math.round(scene.fps)}`,
    `scene.frame_start = 1`,
    `scene.frame_end = ${Math.max(1, Math.round((scene.durationMs / 1000) * scene.fps))}`,
  ];
  for (const m of meshes) {
    const op =
      m.meshKind === 'sphere'
        ? 'bpy.ops.mesh.primitive_uv_sphere_add'
        : m.meshKind === 'cylinder'
          ? 'bpy.ops.mesh.primitive_cylinder_add'
          : m.meshKind === 'torus'
            ? 'bpy.ops.mesh.primitive_torus_add'
            : 'bpy.ops.mesh.primitive_cube_add';
    lines.push(`${op}(location=(${m.transform.x}, ${m.transform.z}, ${m.transform.y}))`);
    lines.push(`obj = bpy.context.active_object`);
    lines.push(`obj.name = ${JSON.stringify(m.name)}`);
  }
  lines.push(`bpy.ops.export_scene.gltf(filepath="output.glb", export_format="GLB")`);
  return lines.join('\n') + '\n';
}

export function export3DScene(scene: UniversalScene, format: 'gltf' | 'studio-json'): ExportResult {
  const slug = scene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const meshNodes = scene.nodes.filter((n) => n.type === 'mesh');
  const gltfDoc = {
    asset: { version: '2.0', generator: 'Universal AI Visual & Animation Studio' },
    scene: 0,
    scenes: [{ name: scene.name, nodes: meshNodes.map((_, i) => i) }],
    nodes: meshNodes.map((n) => ({
      name: n.name,
      translation: [n.transform.x, n.transform.y, n.transform.z],
      scale: [n.transform.scaleX, n.transform.scaleY, n.transform.scaleZ],
      extras: { meshKind: n.meshKind, material: n.material },
    })),
    meshes: meshNodes.map((n) => ({ name: `${n.name}_mesh`, primitives: [] })),
    extras: { universalSceneId: scene.id, tracks: scene.tracks },
  };

  if (format === 'studio-json') {
    return {
      success: true,
      format: 'studio-json',
      files: [
        { filename: `${slug}.3d.json`, mimeType: 'application/json', content: JSON.stringify(scene, null, 2), encoding: 'utf-8' },
        { filename: `${slug}.blender.py`, mimeType: 'text/x-python', content: generateBlenderAutomationScript(scene), encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { meshCount: meshNodes.length },
    };
  }

  return {
    success: true,
    format: 'gltf',
    files: [
      { filename: `${slug}.gltf`, mimeType: 'model/gltf+json', content: JSON.stringify(gltfDoc, null, 2), encoding: 'utf-8' },
      { filename: `${slug}.blender.py`, mimeType: 'text/x-python', content: generateBlenderAutomationScript(scene), encoding: 'utf-8' },
    ],
    warnings: [],
    limitations: [
      'Procedural primitives are exported as glTF scene graph metadata; run the accompanying Blender script or Three.js GLTFExporter to bake triangle buffers into binary GLB.',
    ],
    metadata: { meshCount: meshNodes.length },
  };
}
