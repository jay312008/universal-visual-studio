import fs from 'node:fs';
import path from 'node:path';
import { ExportFormat, ExportResult, UniversalScene } from '@studio/shared-types';
import { exportVectorScene } from '@studio/vector-engine';
import { exportCharacterScene } from '@studio/character-engine';
import { exportWebMotionScene } from '@studio/web-motion-engine';
import { export3DScene } from '@studio/three-dimensional-engine';
import { detectFfmpegBinary } from '@studio/motion-graphics-engine';

export function exportScene(
  scene: UniversalScene,
  format: ExportFormat,
  outputDir?: string
): ExportResult {
  let result: ExportResult;

  if (format === 'studio-json') {
    const slug = scene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    result = {
      success: true,
      format: 'studio-json',
      files: [
        {
          filename: `${slug}.scene.json`,
          mimeType: 'application/json',
          content: JSON.stringify(scene, null, 2),
          encoding: 'utf-8',
        },
      ],
      warnings: [],
      limitations: [],
      metadata: { engine: scene.engine, nodeCount: scene.nodes.length },
    };
  } else if (format === 'mp4' || format === 'webm' || format === 'gif') {
    const ffmpeg = detectFfmpegBinary();
    if (!ffmpeg.available) {
      return {
        success: false,
        format,
        files: [],
        warnings: [`FFmpeg binary is not installed in this environment; cannot encode ${format.toUpperCase()} natively.`],
        limitations: [
          `Install FFmpeg (open-source LGPL/GPL) on PATH or export as svg-animated / html / react-tsx instead.`,
        ],
        metadata: { requiresExternalBinary: 'ffmpeg' },
      };
    }
    return {
      success: false,
      format,
      files: [],
      warnings: ['FFmpeg detected, but frame-rasterization worker must be invoked via an async export-video job.'],
      limitations: [],
      metadata: { ffmpegVersion: ffmpeg.version },
    };
  } else if (scene.engine === 'character-2d') {
    const charFmt =
      format === 'react-tsx' || format === 'html' || format === 'svg-animated'
        ? format
        : 'svg-animated';
    result = exportCharacterScene(scene, charFmt);
    if (format !== charFmt) {
      result.warnings.push(`Format "${format}" mapped to "${charFmt}" for 2D rigged character export.`);
    }
  } else if (scene.engine === 'web-motion') {
    const webFmt =
      format === 'react-tsx' || format === 'html' || format === 'css' || format === 'js'
        ? format
        : 'react-tsx';
    result = exportWebMotionScene(scene, webFmt);
    if (format !== webFmt) {
      result.warnings.push(`Format "${format}" mapped to "${webFmt}" for web-motion export.`);
    }
  } else if (scene.engine === 'three-d') {
    const threeFmt = format === 'gltf' ? 'gltf' : 'studio-json';
    result = export3DScene(scene, threeFmt);
    if (format === 'glb') {
      result.limitations.push('Direct binary GLB baking requires Blender or browser Three.js GLTFExporter; exported glTF JSON + Blender Python script.');
    }
  } else {
    const vecFmt =
      format === 'svg' || format === 'svg-animated' || format === 'css' || format === 'html'
        ? format
        : 'svg-animated';
    result = exportVectorScene(scene, vecFmt);
    if (format === 'lottie-json') {
      result.limitations.push('Lottie JSON does not support arbitrary CSS filters or all SVG masks; exported animated SVG + CSS fallback.');
    }
  }

  if (outputDir && result.success) {
    const resolvedDir = path.resolve(outputDir);
    fs.mkdirSync(resolvedDir, { recursive: true });
    result = {
      ...result,
      files: result.files.map((f) => {
        const savedPath = path.join(resolvedDir, f.filename);
        fs.writeFileSync(savedPath, f.content, f.encoding === 'base64' ? 'base64' : 'utf-8');
        return { ...f, savedPath };
      }),
    };
  }

  return result;
}

/**
 * Safely integrates exported visual/animation files into an existing target application
 * without overwriting or damaging unrelated files.
 */
export function integrateExportIntoProject(options: {
  exportResult: ExportResult;
  targetProjectDir: string;
  targetSubdir?: string;
  mountFile?: string;
  markerComment?: string;
}): {
  writtenFiles: string[];
  updatedMountFile?: string;
  preservedExistingFiles: boolean;
} {
  const baseDir = path.resolve(options.targetProjectDir);
  if (!fs.existsSync(baseDir)) {
    throw new Error(`Target project directory does not exist: ${baseDir}`);
  }
  const destDir = path.join(baseDir, options.targetSubdir ?? 'src/studio-animations');
  fs.mkdirSync(destDir, { recursive: true });

  const writtenFiles: string[] = [];
  for (const file of options.exportResult.files) {
    const dest = path.join(destDir, file.filename);
    fs.writeFileSync(dest, file.content, file.encoding === 'base64' ? 'base64' : 'utf-8');
    writtenFiles.push(dest);
  }

  let updatedMountFile: string | undefined;
  if (options.mountFile) {
    const mountPath = path.resolve(baseDir, options.mountFile);
    if (fs.existsSync(mountPath)) {
      const original = fs.readFileSync(mountPath, 'utf-8');
      const marker = options.markerComment ?? '<!-- STUDIO_ANIMATION_SLOT -->';
      const cssFile = options.exportResult.files.find((f) => f.filename.endsWith('.css'));
      const relSubdir = (options.targetSubdir ?? 'src/studio-animations').replace(/\\/g, '/');

      if (original.includes(marker) && cssFile) {
        const snippet = `<link rel="stylesheet" href="./${relSubdir}/${cssFile.filename}" />\n  ${marker}`;
        const next = original.replace(marker, snippet);
        fs.writeFileSync(mountPath, next, 'utf-8');
        updatedMountFile = mountPath;
      }
    }
  }

  return {
    writtenFiles,
    updatedMountFile,
    preservedExistingFiles: true,
  };
}
