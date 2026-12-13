import { UniversalScene } from '@studio/shared-types';
import { addNode, createScene } from '@studio/scene-engine';

export interface RasterInspectionResult {
  format: 'png' | 'jpeg' | 'webp' | 'gif' | 'unknown';
  width?: number;
  height?: number;
  sizeBytes: number;
  hasAlphaChannelLikely: boolean;
  is3DModel: false;
  note: string;
}

/**
 * Inspects PNG, JPEG, WebP, or GIF binary headers cleanly without requiring native C++ addons.
 */
export function inspectRasterBuffer(buffer: Buffer): RasterInspectionResult {
  const sizeBytes = buffer.byteLength;

  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  if (sizeBytes >= 24 && buffer[0] === 0x89 && buffer.toString('ascii', 1, 4) === 'PNG') {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    const colorType = buffer[25] ?? 6;
    return {
      format: 'png',
      width,
      height,
      sizeBytes,
      hasAlphaChannelLikely: colorType === 4 || colorType === 6,
      is3DModel: false,
      note: '2D raster PNG image. Can be layered for 2D cutout animation; flat images are not 3D geometry.',
    };
  }

  // GIF signature
  if (sizeBytes >= 10 && buffer.toString('ascii', 0, 3) === 'GIF') {
    return {
      format: 'gif',
      width: buffer.readUInt16LE(6),
      height: buffer.readUInt16LE(8),
      sizeBytes,
      hasAlphaChannelLikely: true,
      is3DModel: false,
      note: '2D raster GIF image.',
    };
  }

  // WebP RIFF....WEBP
  if (sizeBytes >= 16 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return {
      format: 'webp',
      sizeBytes,
      hasAlphaChannelLikely: true,
      is3DModel: false,
      note: '2D raster WebP image.',
    };
  }

  // JPEG SOI marker FF D8
  if (sizeBytes >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    return {
      format: 'jpeg',
      sizeBytes,
      hasAlphaChannelLikely: false,
      is3DModel: false,
      note: '2D raster JPEG image (opaque).',
    };
  }

  return {
    format: 'unknown',
    sizeBytes,
    hasAlphaChannelLikely: false,
    is3DModel: false,
    note: 'Unrecognized raster format.',
  };
}

export function createLayeredRasterScene(options: {
  name: string;
  imageSrc: string;
  width?: number;
  height?: number;
  imageAssetId?: string;
}): UniversalScene {
  const width = options.width ?? 800;
  const height = options.height ?? 600;
  let scene = createScene({
    name: options.name,
    engine: 'raster',
    description: 'Layered 2D raster composition ready for cutout animation',
    width,
    height,
  });

  scene = addNode(scene, {
    name: 'Source Image Layer',
    type: 'image',
    imageSrc: options.imageSrc,
    imageAssetId: options.imageAssetId,
    width,
    height,
    metadata: {
      preservesOriginalAsset: true,
      isFlat2DImage: true,
    },
  }).scene;

  return scene;
}
