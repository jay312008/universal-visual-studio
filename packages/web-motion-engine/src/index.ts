import { ExportResult, UniversalScene } from '@studio/shared-types';
import { addNode, createScene } from '@studio/scene-engine';
import { addKeyframe } from '@studio/animation-engine';

export type WebMotionPreset =
  | 'floating-hero'
  | 'ocean-wave'
  | 'parallax-cards'
  | 'text-reveal'
  | 'confetti'
  | 'interactive-button'
  | 'liquid-blob';

export function createWebMotionScene(options: {
  name: string;
  preset: WebMotionPreset;
  colors?: string[];
  durationMs?: number;
}): UniversalScene {
  const colors = options.colors?.length ? options.colors : ['#38bdf8', '#818cf8', '#f472b6'];
  const durationMs = options.durationMs ?? 3600;

  let scene = createScene({
    name: options.name,
    engine: 'web-motion',
    description: `Web motion animation (${options.preset}) with production React/HTML/CSS export`,
    width: 960,
    height: 540,
    fps: 60,
    durationMs,
    loop: true,
    backgroundColor: '#0b1120',
  });

  scene.metadata = {
    preset: options.preset,
    colors,
    responsive: true,
  };

  if (options.preset === 'floating-hero') {
    const shapes: Array<{ name: string; x: number; y: number; r: number; color: string; dy: number; rot: number }> = [
      { name: 'Floating Orb Primary', x: 200, y: 170, r: 58, color: colors[0], dy: -22, rot: 12 },
      { name: 'Floating Card Badge', x: 480, y: 270, r: 74, color: colors[1] ?? colors[0], dy: -16, rot: -8 },
      { name: 'Floating Accent Ring', x: 750, y: 190, r: 44, color: colors[2] ?? colors[0], dy: -26, rot: 18 },
    ];

    for (const s of shapes) {
      const added = addNode(scene, {
        name: s.name,
        type: 'shape',
        shapeKind: 'circle',
        radius: s.r,
        transform: {
          x: s.x,
          y: s.y,
          z: 0,
          rotation: 0,
          rotationX: 0,
          rotationY: 0,
          rotationZ: 0,
          scaleX: 1,
          scaleY: 1,
          scaleZ: 1,
          skewX: 0,
          skewY: 0,
          anchorX: 0,
          anchorY: 0,
        },
        opacity: 0.88,
        style: { fill: s.color, stroke: '#ffffff', strokeWidth: 1.5 },
        webMotion: { floatAmplitude: Math.abs(s.dy), durationMs, hoverScale: 1.08 },
        events: [{ trigger: 'hover', action: 'toggle-class', target: 'is-hovered', params: { scale: 1.08 } }],
      });
      scene = added.scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.y', timeMs: 0, value: s.y, easing: 'ease-in-out' }).scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.y', timeMs: durationMs / 2, value: s.y + s.dy, easing: 'ease-in-out' }).scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.y', timeMs: durationMs, value: s.y, easing: 'ease-in-out' }).scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.rotation', timeMs: 0, value: 0, easing: 'ease-in-out' }).scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.rotation', timeMs: durationMs / 2, value: s.rot, easing: 'ease-in-out' }).scene;
      scene = addKeyframe(scene, { targetNodeId: added.node.id, property: 'transform.rotation', timeMs: durationMs, value: 0, easing: 'ease-in-out' }).scene;
    }

    const headline = addNode(scene, {
      name: 'Hero Headline',
      type: 'text',
      text: options.name,
      transform: { x: 480, y: 420, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      style: { fill: '#f8fafc', fontSize: 34, fontWeight: 700, textAnchor: 'middle' },
    });
    scene = headline.scene;
  } else {
    // Generic structured web-motion elements for other presets
    const node = addNode(scene, {
      name: `${options.preset} Stage`,
      type: 'web-element',
      width: 640,
      height: 320,
      transform: { x: 160, y: 110, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      style: { fill: colors[0], borderRadius: 16 },
      webMotion: { preset: options.preset, colors, durationMs },
    });
    scene = node.scene;
    scene = addKeyframe(scene, { targetNodeId: node.node.id, property: 'transform.y', timeMs: 0, value: 110, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: node.node.id, property: 'transform.y', timeMs: durationMs / 2, value: 94, easing: 'ease-in-out' }).scene;
    scene = addKeyframe(scene, { targetNodeId: node.node.id, property: 'transform.y', timeMs: durationMs, value: 110, easing: 'ease-in-out' }).scene;
  }

  return scene;
}

export function exportWebMotionScene(
  scene: UniversalScene,
  format: 'react-tsx' | 'html' | 'css' | 'js'
): ExportResult {
  const preset = (scene.metadata.preset as WebMotionPreset) ?? 'floating-hero';
  const colors = (scene.metadata.colors as string[]) ?? ['#38bdf8', '#818cf8', '#f472b6'];
  const slug = scene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'web-motion';
  const compName =
    scene.name
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .map((w) => w[0].toUpperCase() + w.slice(1))
      .join('') || 'HeroMotion';

  const css = `/* Generated by Universal AI Visual & Animation Studio (${preset}) */
.studio-motion-stage {
  position: relative;
  overflow: hidden;
  width: 100%;
  min-height: 360px;
  display: flex;
  align-items: center;
  justify-content: center;
  isolation: isolate;
}

.studio-float-item {
  position: absolute;
  border-radius: 9999px;
  will-change: transform;
  transition: transform 240ms ease;
  animation: studioFloat ${scene.durationMs}ms ease-in-out infinite;
}

.studio-float-item:hover {
  animation-play-state: paused;
  transform: scale(1.08);
}

.studio-float-1 { width: 116px; height: 116px; left: 12%; top: 18%; background: ${colors[0]}; opacity: 0.85; animation-delay: 0ms; }
.studio-float-2 { width: 148px; height: 148px; right: 16%; top: 24%; background: ${colors[1] ?? colors[0]}; opacity: 0.78; animation-delay: -900ms; }
.studio-float-3 { width: 88px; height: 88px; left: 46%; bottom: 14%; background: ${colors[2] ?? colors[0]}; opacity: 0.82; animation-delay: -1800ms; }

@keyframes studioFloat {
  0%, 100% { transform: translate3d(0, 0, 0) rotate(0deg); }
  50% { transform: translate3d(0, -18px, 0) rotate(6deg); }
}

@media (prefers-reduced-motion: reduce) {
  .studio-float-item { animation: none; }
}
`;

  const tsx = `import React from 'react';
import './${slug}.css';

export interface ${compName}Props {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Generated by Universal AI Visual & Animation Studio
 * Preset: ${preset}
 */
export const ${compName}: React.FC<${compName}Props> = ({ children, className = '' }) => {
  return (
    <div className={\`studio-motion-stage \${className}\`} data-studio-motion="${preset}">
      <div className="studio-float-item studio-float-1" aria-hidden="true" />
      <div className="studio-float-item studio-float-2" aria-hidden="true" />
      <div className="studio-float-item studio-float-3" aria-hidden="true" />
      <div style={{ position: 'relative', zIndex: 1 }}>{children}</div>
    </div>
  );
};

export default ${compName};
`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${scene.name}</title>
  <style>${css}</style>
</head>
<body style="margin:0;background:#0b1120;color:#f8fafc;font-family:system-ui,sans-serif;">
  <section class="studio-motion-stage" data-studio-motion="${preset}">
    <div class="studio-float-item studio-float-1" aria-hidden="true"></div>
    <div class="studio-float-item studio-float-2" aria-hidden="true"></div>
    <div class="studio-float-item studio-float-3" aria-hidden="true"></div>
    <div style="position:relative;z-index:1;text-align:center;">
      <h1>${scene.name}</h1>
    </div>
  </section>
</body>
</html>`;

  if (format === 'css') {
    return {
      success: true,
      format: 'css',
      files: [{ filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' }],
      warnings: [],
      limitations: [],
      metadata: { preset },
    };
  }

  if (format === 'html') {
    return {
      success: true,
      format: 'html',
      files: [
        { filename: `${slug}.html`, mimeType: 'text/html', content: html, encoding: 'utf-8' },
        { filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { preset, standalone: true },
    };
  }

  if (format === 'js') {
    const js = `export function mountStudioMotion(container) {
  if (!container) return;
  container.classList.add('studio-motion-stage');
  ['studio-float-1', 'studio-float-2', 'studio-float-3'].forEach((cls) => {
    const el = document.createElement('div');
    el.className = 'studio-float-item ' + cls;
    el.setAttribute('aria-hidden', 'true');
    container.prepend(el);
  });
}
`;
    return {
      success: true,
      format: 'js',
      files: [
        { filename: `${slug}.js`, mimeType: 'application/javascript', content: js, encoding: 'utf-8' },
        { filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { preset },
    };
  }

  return {
    success: true,
    format: 'react-tsx',
    files: [
      { filename: `${compName}.tsx`, mimeType: 'text/typescript', content: tsx, encoding: 'utf-8' },
      { filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' },
    ],
    warnings: [],
    limitations: [],
    metadata: { preset, componentName: compName },
  };
}
