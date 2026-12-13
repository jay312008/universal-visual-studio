import { execFileSync } from 'node:child_process';
import { UniversalScene } from '@studio/shared-types';
import { addNode, createScene } from '@studio/scene-engine';
import { addKeyframe } from '@studio/animation-engine';

export function detectFfmpegBinary(): { available: boolean; version?: string } {
  try {
    const out = execFileSync('ffmpeg', ['-version'], { encoding: 'utf-8', timeout: 3000 });
    return { available: true, version: out.split('\n')[0]?.trim() };
  } catch {
    return { available: false };
  }
}

export function createTypographyMotionScene(options: {
  title: string;
  subtitle?: string;
  durationMs?: number;
}): UniversalScene {
  const durationMs = options.durationMs ?? 3000;
  let scene = createScene({
    name: options.title,
    engine: 'motion-graphics',
    description: 'Animated typography motion graphics sequence',
    width: 1280,
    height: 720,
    fps: 30,
    durationMs,
    loop: true,
    backgroundColor: '#090d16',
  });

  const headline = addNode(scene, {
    name: 'Title Text',
    type: 'text',
    text: options.title,
    transform: { x: 640, y: 340, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
    style: { fill: '#f8fafc', fontSize: 64, fontWeight: 800, textAnchor: 'middle' },
  });
  scene = headline.scene;

  scene = addKeyframe(scene, { targetNodeId: headline.node.id, property: 'transform.y', timeMs: 0, value: 400, easing: 'ease-out' }).scene;
  scene = addKeyframe(scene, { targetNodeId: headline.node.id, property: 'transform.y', timeMs: 800, value: 340, easing: 'ease-out' }).scene;
  scene = addKeyframe(scene, { targetNodeId: headline.node.id, property: 'opacity', timeMs: 0, value: 0, easing: 'ease-out' }).scene;
  scene = addKeyframe(scene, { targetNodeId: headline.node.id, property: 'opacity', timeMs: 700, value: 1, easing: 'ease-out' }).scene;

  if (options.subtitle) {
    const sub = addNode(scene, {
      name: 'Subtitle Text',
      type: 'text',
      text: options.subtitle,
      transform: { x: 640, y: 410, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      style: { fill: '#94a3b8', fontSize: 28, fontWeight: 500, textAnchor: 'middle' },
    });
    scene = sub.scene;
    scene = addKeyframe(scene, { targetNodeId: sub.node.id, property: 'opacity', timeMs: 0, value: 0, easing: 'ease-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: sub.node.id, property: 'opacity', timeMs: 1100, value: 1, easing: 'ease-out' }).scene;
  }

  return scene;
}
