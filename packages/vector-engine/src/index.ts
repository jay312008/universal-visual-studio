import {
  AnimationTrack,
  ExportResult,
  SceneNode,
  UniversalScene,
} from '@studio/shared-types';
import { createId } from '@studio/core';
import { addNode, createScene } from '@studio/scene-engine';
import { addKeyframe, evaluateSceneAt, getActiveTracks } from '@studio/animation-engine';

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Generates a seamless double-width sine wave SVG path so translating by -width
 * loops seamlessly with zero jump.
 */
export function buildSeamlessWavePath(
  width: number,
  height: number,
  baselineY: number,
  amplitude: number,
  cycles = 2
): string {
  const totalWidth = width * 2;
  const steps = 64;
  const parts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const x = (totalWidth * i) / steps;
    const theta = (x / width) * cycles * Math.PI * 2;
    const y = baselineY + Math.sin(theta) * amplitude;
    parts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  parts.push(`L ${totalWidth.toFixed(2)} ${height.toFixed(2)}`);
  parts.push(`L 0 ${height.toFixed(2)} Z`);
  return parts.join(' ');
}

/**
 * Creates a multi-layered, editable, looping SVG water-wave animation scene.
 */
export function createWaterWaveScene(options?: {
  name?: string;
  width?: number;
  height?: number;
  layers?: number;
  palette?: string[];
  durationMs?: number;
}): UniversalScene {
  const width = options?.width ?? 800;
  const height = options?.height ?? 400;
  const layerCount = Math.min(5, Math.max(1, options?.layers ?? 3));
  const durationMs = options?.durationMs ?? 4000;
  const palette = options?.palette ?? ['#0ea5e9', '#0284c7', '#0369a1', '#075985', '#0c4a6e'];

  let scene = createScene({
    name: options?.name ?? 'Looping Water Wave Animation',
    engine: 'vector',
    description: 'Editable multi-layer seamless looping SVG water wave animation',
    width,
    height,
    fps: 60,
    durationMs,
    loop: true,
    backgroundColor: '#0f172a',
  });

  // Sky / backdrop rect with gradient
  const sky = addNode(scene, {
    name: 'Sky Backdrop',
    type: 'shape',
    shapeKind: 'rect',
    width,
    height,
    style: {
      fillGradient: {
        id: 'grad_sky',
        type: 'linear',
        angle: 180,
        stops: [
          { offset: 0, color: '#0f172a', opacity: 1 },
          { offset: 0.65, color: '#1e3a5f', opacity: 1 },
          { offset: 1, color: '#0c4a6e', opacity: 1 },
        ],
      },
    },
  });
  scene = sky.scene;

  // Sun / moon glow circle
  const sun = addNode(scene, {
    name: 'Horizon Glow',
    type: 'shape',
    shapeKind: 'circle',
    radius: 44,
    transform: { x: width * 0.78, y: height * 0.24, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
    opacity: 0.9,
    style: { fill: '#fde68a' },
  });
  scene = sun.scene;

  // Subtle vertical pulse on glow
  scene = addKeyframe(scene, { targetNodeId: sun.node.id, property: 'transform.y', timeMs: 0, value: height * 0.24, easing: 'ease-in-out' }).scene;
  scene = addKeyframe(scene, { targetNodeId: sun.node.id, property: 'transform.y', timeMs: durationMs / 2, value: height * 0.22, easing: 'ease-in-out' }).scene;
  scene = addKeyframe(scene, { targetNodeId: sun.node.id, property: 'transform.y', timeMs: durationMs, value: height * 0.24, easing: 'ease-in-out' }).scene;

  // Layered seamless waves
  for (let i = 0; i < layerCount; i++) {
    const t = i / Math.max(1, layerCount - 1);
    const baselineY = height * (0.52 + t * 0.2);
    const amplitude = 18 - i * 3;
    const color = palette[i % palette.length];
    const pathData = buildSeamlessWavePath(width, height + 40, baselineY, amplitude, 2);

    const wave = addNode(scene, {
      name: `Wave Layer ${i + 1}`,
      type: 'path',
      pathData,
      opacity: 0.65 + t * 0.35,
      style: {
        fill: color,
        stroke: '#e0f2fe',
        strokeWidth: i === layerCount - 1 ? 1.5 : 0.75,
      },
      metadata: { waveIndex: i, amplitude, baselineY },
    });
    scene = wave.scene;

    // Seamless horizontal translation from 0 to -width (or opposite direction for alternating layers)
    const dir = i % 2 === 0 ? -1 : 1;
    const startX = dir === -1 ? 0 : -width;
    const endX = dir === -1 ? -width : 0;

    scene = addKeyframe(scene, {
      targetNodeId: wave.node.id,
      property: 'transform.x',
      timeMs: 0,
      value: startX,
      easing: 'linear',
    }).scene;
    scene = addKeyframe(scene, {
      targetNodeId: wave.node.id,
      property: 'transform.x',
      timeMs: durationMs,
      value: endX,
      easing: 'linear',
    }).scene;

    // Gentle vertical bobbing
    const bob = 4 + i * 2;
    scene = addKeyframe(scene, {
      targetNodeId: wave.node.id,
      property: 'transform.y',
      timeMs: 0,
      value: 0,
      easing: 'ease-in-out',
    }).scene;
    scene = addKeyframe(scene, {
      targetNodeId: wave.node.id,
      property: 'transform.y',
      timeMs: durationMs / 2,
      value: i % 2 === 0 ? bob : -bob,
      easing: 'ease-in-out',
    }).scene;
    scene = addKeyframe(scene, {
      targetNodeId: wave.node.id,
      property: 'transform.y',
      timeMs: durationMs,
      value: 0,
      easing: 'ease-in-out',
    }).scene;
  }

  return scene;
}

/**
 * Parses basic SVG elements into Universal Scene nodes while preserving native SVG source.
 */
export function importSvgToScene(svgContent: string, name = 'Imported SVG'): UniversalScene {
  const vbMatch = svgContent.match(/viewBox=["']([^"']+)["']/i);
  let width = 800;
  let height = 600;
  if (vbMatch) {
    const nums = vbMatch[1].trim().split(/[\s,]+/).map(Number);
    if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
      width = nums[2];
      height = nums[3];
    }
  }
  let scene = createScene({ name, engine: 'vector', width, height });
  scene.metadata = { ...scene.metadata, nativeSvgSource: svgContent };

  const pathRegex = /<path\b([^>]*)\/?>(?:<\/path>)?/gi;
  let match: RegExpExecArray | null;
  let idx = 1;
  while ((match = pathRegex.exec(svgContent)) !== null) {
    const attrs = match[1];
    const d = attrs.match(/\bd=["']([^"']+)["']/)?.[1];
    if (!d) continue;
    const fill = attrs.match(/\bfill=["']([^"']+)["']/)?.[1] ?? '#6366f1';
    const stroke = attrs.match(/\bstroke=["']([^"']+)["']/)?.[1];
    scene = addNode(scene, {
      name: `Path ${idx++}`,
      type: 'path',
      pathData: d,
      style: { fill, stroke },
      nativeSourceRef: 'nativeSvgSource',
    }).scene;
  }

  const circleRegex = /<circle\b([^>]*)\/?>(?:<\/circle>)?/gi;
  while ((match = circleRegex.exec(svgContent)) !== null) {
    const attrs = match[1];
    const cx = Number(attrs.match(/\bcx=["']([^"']+)["']/)?.[1] ?? 0);
    const cy = Number(attrs.match(/\bcy=["']([^"']+)["']/)?.[1] ?? 0);
    const r = Number(attrs.match(/\br=["']([^"']+)["']/)?.[1] ?? 20);
    const fill = attrs.match(/\bfill=["']([^"']+)["']/)?.[1] ?? '#38bdf8';
    scene = addNode(scene, {
      name: `Circle ${idx++}`,
      type: 'shape',
      shapeKind: 'circle',
      radius: r,
      transform: { x: cx, y: cy, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      style: { fill },
      nativeSourceRef: 'nativeSvgSource',
    }).scene;
  }

  const rectRegex = /<rect\b([^>]*)\/?>(?:<\/rect>)?/gi;
  while ((match = rectRegex.exec(svgContent)) !== null) {
    const attrs = match[1];
    const x = Number(attrs.match(/\bx=["']([^"']+)["']/)?.[1] ?? 0);
    const y = Number(attrs.match(/\by=["']([^"']+)["']/)?.[1] ?? 0);
    const w = Number(attrs.match(/\bwidth=["']([^"']+)["']/)?.[1] ?? 100);
    const h = Number(attrs.match(/\bheight=["']([^"']+)["']/)?.[1] ?? 100);
    const fill = attrs.match(/\bfill=["']([^"']+)["']/)?.[1] ?? '#22c55e';
    scene = addNode(scene, {
      name: `Rect ${idx++}`,
      type: 'shape',
      shapeKind: 'rect',
      width: w,
      height: h,
      transform: { x, y, z: 0, rotation: 0, rotationX: 0, rotationY: 0, rotationZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1, skewX: 0, skewY: 0, anchorX: 0, anchorY: 0 },
      style: { fill },
      nativeSourceRef: 'nativeSvgSource',
    }).scene;
  }

  return scene;
}

function buildCssKeyframesForScene(scene: UniversalScene): { css: string; animatedNodeClasses: Map<string, string> } {
  const { tracks, durationMs, loop } = getActiveTracks(scene);
  const byNode = new Map<string, AnimationTrack[]>();
  for (const track of tracks) {
    const list = byNode.get(track.targetNodeId) ?? [];
    list.push(track);
    byNode.set(track.targetNodeId, list);
  }

  const cssBlocks: string[] = [];
  const animatedNodeClasses = new Map<string, string>();
  const iter = loop ? 'infinite' : '1 forwards';

  for (const [nodeId, nodeTracks] of byNode.entries()) {
    const node = scene.nodes.find((n) => n.id === nodeId);
    if (!node) continue;
    const safeClass = `anim-${nodeId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    animatedNodeClasses.set(nodeId, safeClass);

    // Collect all unique keyframe timestamps
    const timeSet = new Set<number>([0, durationMs]);
    for (const tr of nodeTracks) {
      for (const kf of tr.keyframes) {
        timeSet.add(Math.min(durationMs, Math.max(0, kf.timeMs)));
      }
    }
    const times = [...timeSet].sort((a, b) => a - b);

    const frameLines: string[] = [];
    for (const t of times) {
      const pct = durationMs > 0 ? ((t / durationMs) * 100).toFixed(2) : '0';
      const evaluated = evaluateSceneAt(scene, t)[nodeId];
      if (!evaluated) continue;
      const tr = evaluated.transform;
      const transformStr = `translate(${tr.x.toFixed(2)}px, ${tr.y.toFixed(2)}px) rotate(${tr.rotation.toFixed(2)}deg) scale(${tr.scaleX.toFixed(3)}, ${tr.scaleY.toFixed(3)})`;
      frameLines.push(`  ${pct}% { transform: ${transformStr}; opacity: ${evaluated.opacity.toFixed(3)}; }`);
    }

    const primaryEasing = nodeTracks[0]?.keyframes[nodeTracks[0].keyframes.length - 1]?.easing ?? 'linear';
    const cssEasing =
      primaryEasing === 'linear'
        ? 'linear'
        : primaryEasing === 'ease-in'
          ? 'ease-in'
          : primaryEasing === 'ease-out'
            ? 'ease-out'
            : 'ease-in-out';

    cssBlocks.push(`@keyframes kf_${safeClass} {\n${frameLines.join('\n')}\n}`);
    cssBlocks.push(
      `.${safeClass} { animation: kf_${safeClass} ${durationMs}ms ${cssEasing} ${iter}; transform-box: fill-box; transform-origin: center; will-change: transform, opacity; }`
    );
  }

  return { css: cssBlocks.join('\n\n'), animatedNodeClasses };
}

function renderNodeSvg(
  node: SceneNode,
  allNodes: SceneNode[],
  animatedClasses: Map<string, string>,
  staticStates?: ReturnType<typeof evaluateSceneAt>
): string {
  if (!node.visible) return '';
  const state = staticStates?.[node.id];
  const tr = state ? state.transform : node.transform;
  const opacity = state ? state.opacity : node.opacity;
  const animClass = animatedClasses.get(node.id);
  const classAttr = animClass ? ` class="${animClass}"` : '';
  const transformAttr = !animClass
    ? ` transform="translate(${tr.x.toFixed(2)}, ${tr.y.toFixed(2)}) rotate(${tr.rotation.toFixed(2)}) scale(${tr.scaleX.toFixed(3)}, ${tr.scaleY.toFixed(3)})"`
    : '';
  const fill = node.style.fillGradient
    ? `url(#${node.style.fillGradient.id})`
    : (node.style.fill ?? 'none');
  const stroke = node.style.stroke ? ` stroke="${escapeXml(node.style.stroke)}"` : '';
  const strokeWidth = node.style.strokeWidth !== undefined ? ` stroke-width="${node.style.strokeWidth}"` : '';
  const clipAttr = node.style.clipPathId ? ` clip-path="url(#${escapeXml(node.style.clipPathId)})"` : '';
  const maskAttr = node.style.maskId ? ` mask="url(#${escapeXml(node.style.maskId)})"` : '';
  const common = `id="${escapeXml(node.id)}" data-name="${escapeXml(node.name)}" opacity="${opacity.toFixed(3)}"${classAttr}${transformAttr}${clipAttr}${maskAttr}`;

  if (node.type === 'group') {
    const children = allNodes
      .filter((n) => n.parentId === node.id)
      .map((child) => renderNodeSvg(child, allNodes, animatedClasses, staticStates))
      .join('\n');
    return `<g ${common}>\n${children}\n</g>`;
  }

  if (node.type === 'path' && node.pathData) {
    return `<path ${common} d="${escapeXml(node.pathData)}" fill="${escapeXml(fill)}"${stroke}${strokeWidth} />`;
  }

  if (node.type === 'text') {
    const fs = node.style.fontSize ?? 24;
    const ff = node.style.fontFamily ?? 'system-ui, sans-serif';
    const fw = node.style.fontWeight ?? 600;
    const anchor = node.style.textAnchor ?? 'start';
    return `<text ${common} fill="${escapeXml(fill)}" font-family="${escapeXml(ff)}" font-size="${fs}" font-weight="${fw}" text-anchor="${anchor}">${escapeXml(node.text ?? '')}</text>`;
  }

  if (node.type === 'image' && node.imageSrc) {
    return `<image ${common} href="${escapeXml(node.imageSrc)}" width="${node.width ?? 200}" height="${node.height ?? 200}" />`;
  }

  if (node.type === 'shape') {
    switch (node.shapeKind) {
      case 'circle':
        return `<circle ${common} cx="0" cy="0" r="${node.radius ?? 30}" fill="${escapeXml(fill)}"${stroke}${strokeWidth} />`;
      case 'ellipse':
        return `<ellipse ${common} cx="0" cy="0" rx="${node.rx ?? 40}" ry="${node.ry ?? 24}" fill="${escapeXml(fill)}"${stroke}${strokeWidth} />`;
      case 'line':
        return `<line ${common} x1="0" y1="0" x2="${node.width ?? 100}" y2="${node.height ?? 0}"${stroke || ' stroke="#ffffff"'}${strokeWidth || ' stroke-width="2"'} />`;
      case 'polygon': {
        const pts = (node.points ?? [[0, -30], [30, 30], [-30, 30]]).map(([x, y]) => `${x},${y}`).join(' ');
        return `<polygon ${common} points="${pts}" fill="${escapeXml(fill)}"${stroke}${strokeWidth} />`;
      }
      case 'rect':
      default: {
        const rx = node.style.borderRadius ? ` rx="${node.style.borderRadius}"` : '';
        return `<rect ${common} x="0" y="0" width="${node.width ?? 100}" height="${node.height ?? 100}"${rx} fill="${escapeXml(fill)}"${stroke}${strokeWidth} />`;
      }
    }
  }

  return '';
}

export function renderSceneToSvg(
  scene: UniversalScene,
  options?: { animated?: boolean; timeMs?: number }
): { svg: string; css: string } {
  const animated = options?.animated ?? true;
  const defs: string[] = [];

  for (const node of scene.nodes) {
    const grad = node.style.fillGradient;
    if (grad) {
      const stops = grad.stops
        .map((s) => `<stop offset="${(s.offset * 100).toFixed(1)}%" stop-color="${escapeXml(s.color)}" stop-opacity="${s.opacity}" />`)
        .join('');
      if (grad.type === 'radial') {
        defs.push(`<radialGradient id="${escapeXml(grad.id)}">${stops}</radialGradient>`);
      } else {
        const rad = ((grad.angle - 90) * Math.PI) / 180;
        const x2 = (50 + Math.cos(rad) * 50).toFixed(1);
        const y2 = (50 + Math.sin(rad) * 50).toFixed(1);
        defs.push(`<linearGradient id="${escapeXml(grad.id)}" x1="0%" y1="0%" x2="${x2}%" y2="${y2}%">${stops}</linearGradient>`);
      }
    }
  }

  const { css, animatedNodeClasses } = animated
    ? buildCssKeyframesForScene(scene)
    : { css: '', animatedNodeClasses: new Map<string, string>() };

  const staticStates = !animated ? evaluateSceneAt(scene, options?.timeMs ?? 0) : undefined;
  const rootNodes = scene.nodes.filter((n) => !n.parentId);
  const body = rootNodes
    .map((n) => renderNodeSvg(n, scene.nodes, animatedNodeClasses, staticStates))
    .filter(Boolean)
    .join('\n  ');

  const bgRect =
    scene.backgroundColor && scene.backgroundColor !== 'transparent'
      ? `  <rect width="${scene.width}" height="${scene.height}" fill="${escapeXml(scene.backgroundColor)}" />\n`
      : '';

  const defsBlock = defs.length > 0 ? `  <defs>\n    ${defs.join('\n    ')}\n  </defs>\n` : '';
  const styleBlock = animated && css ? `  <style>\n${css}\n  </style>\n` : '';

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" role="img" aria-label="${escapeXml(scene.name)}">\n${defsBlock}${styleBlock}${bgRect}  ${body}\n</svg>`;

  return { svg, css };
}

export function exportVectorScene(
  scene: UniversalScene,
  format: 'svg' | 'svg-animated' | 'css' | 'html'
): ExportResult {
  const slug = scene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || createId('vector');
  const { svg, css } = renderSceneToSvg(scene, { animated: format !== 'svg' });

  if (format === 'svg') {
    return {
      success: true,
      format: 'svg',
      files: [{ filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: svg, encoding: 'utf-8' }],
      warnings: [],
      limitations: scene.tracks.length > 0 ? ['Static SVG export omits timeline animations; use svg-animated for looping motion.'] : [],
      metadata: { width: scene.width, height: scene.height, nodeCount: scene.nodes.length },
    };
  }

  if (format === 'css') {
    return {
      success: true,
      format: 'css',
      files: [
        { filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' },
        { filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: svg, encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { durationMs: scene.durationMs, loop: scene.loop },
    };
  }

  if (format === 'html') {
    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeXml(scene.name)}</title>
  <style>
    html, body { margin: 0; padding: 0; background: #0b1120; display: grid; place-items: center; min-height: 100vh; }
    svg { max-width: 100%; height: auto; border-radius: 12px; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
  </style>
</head>
<body>
${svg}
</body>
</html>`;
    return {
      success: true,
      format: 'html',
      files: [
        { filename: `${slug}.html`, mimeType: 'text/html', content: html, encoding: 'utf-8' },
        { filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: svg, encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { standalone: true },
    };
  }

  return {
    success: true,
    format: 'svg-animated',
    files: [
      { filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: svg, encoding: 'utf-8' },
      { filename: `${slug}.css`, mimeType: 'text/css', content: css, encoding: 'utf-8' },
    ],
    warnings: [],
    limitations: [],
    metadata: { durationMs: scene.durationMs, loop: scene.loop, standalone: true },
  };
}
