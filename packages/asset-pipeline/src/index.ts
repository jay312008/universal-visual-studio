import fs from 'node:fs';
import path from 'node:path';
import { Asset, AssetSchema, ExportFormat, Project } from '@studio/shared-types';
import { AssetStorage, createId, nowIso } from '@studio/core';
import { inspectRasterBuffer } from '@studio/raster-engine';
import { inspectGltfOrGlb } from '@studio/three-dimensional-engine';

const EXT_TO_KIND: Record<string, { kind: ExportFormat; mimeType: string }> = {
  '.svg': { kind: 'svg', mimeType: 'image/svg+xml' },
  '.png': { kind: 'png', mimeType: 'image/png' },
  '.jpg': { kind: 'jpeg', mimeType: 'image/jpeg' },
  '.jpeg': { kind: 'jpeg', mimeType: 'image/jpeg' },
  '.webp': { kind: 'webp', mimeType: 'image/webp' },
  '.gif': { kind: 'gif', mimeType: 'image/gif' },
  '.glb': { kind: 'glb', mimeType: 'model/gltf-binary' },
  '.gltf': { kind: 'gltf', mimeType: 'model/gltf+json' },
  '.html': { kind: 'html', mimeType: 'text/html' },
  '.css': { kind: 'css', mimeType: 'text/css' },
  '.js': { kind: 'js', mimeType: 'application/javascript' },
  '.tsx': { kind: 'react-tsx', mimeType: 'text/typescript' },
  '.json': { kind: 'studio-json', mimeType: 'application/json' },
};

export async function importAssetFromFile(
  project: Project,
  filePath: string,
  storage: AssetStorage
): Promise<{ project: Project; asset: Asset }> {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    throw new Error(`Asset file not found: ${abs}`);
  }
  const buffer = fs.readFileSync(abs);
  const ext = path.extname(abs).toLowerCase();
  const baseName = path.basename(abs);
  const info = EXT_TO_KIND[ext] ?? { kind: 'studio-json' as ExportFormat, mimeType: 'application/octet-stream' };

  const existingVersions = project.assets.filter((a) => a.name === baseName);
  const version = existingVersions.length + 1;
  const assetId = createId('asset');
  const storageKey = `projects/${project.id}/assets/${assetId}_v${version}_${baseName}`;
  await storage.putObject(storageKey, buffer);

  const metadata: Record<string, unknown> = { originalPath: abs };
  let width: number | undefined;
  let height: number | undefined;

  if (['png', 'jpeg', 'webp', 'gif'].includes(info.kind)) {
    const inspected = inspectRasterBuffer(buffer);
    width = inspected.width;
    height = inspected.height;
    metadata.raster = inspected;
  } else if (info.kind === 'glb' || info.kind === 'gltf') {
    try {
      metadata.threeD = inspectGltfOrGlb(buffer);
    } catch (err) {
      metadata.parseWarning = err instanceof Error ? err.message : String(err);
    }
  } else if (info.kind === 'svg') {
    const text = buffer.toString('utf-8');
    metadata.hasSvgRoot = text.includes('<svg');
  }

  const asset = AssetSchema.parse({
    id: assetId,
    projectId: project.id,
    name: baseName,
    kind: info.kind,
    mimeType: info.mimeType,
    relativePath: `assets/${baseName}`,
    storageKey,
    sizeBytes: buffer.byteLength,
    width,
    height,
    version,
    dependencies: [],
    metadata,
    createdAt: nowIso(),
  });

  return {
    asset,
    project: {
      ...project,
      assets: [...project.assets, asset],
      updatedAt: nowIso(),
    },
  };
}

export async function inspectAsset(
  project: Project,
  assetId: string,
  storage: AssetStorage
): Promise<{ asset: Asset; existsInStorage: boolean; previewSnippet?: string }> {
  const asset = project.assets.find((a) => a.id === assetId);
  if (!asset) {
    throw new Error(`Asset not found: ${assetId}`);
  }
  const existsInStorage = asset.storageKey ? await storage.exists(asset.storageKey) : false;
  let previewSnippet: string | undefined;
  if (existsInStorage && asset.storageKey && ['svg', 'html', 'css', 'js', 'react-tsx', 'studio-json'].includes(asset.kind)) {
    const buf = await storage.getObject(asset.storageKey);
    if (buf) {
      previewSnippet = buf.toString('utf-8').slice(0, 600);
    }
  }
  return { asset, existsInStorage, previewSnippet };
}
