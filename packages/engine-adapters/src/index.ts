import { EngineDescriptor } from '@studio/shared-types';
import { detectBlenderBinary } from '@studio/three-dimensional-engine';
import { detectFfmpegBinary } from '@studio/motion-graphics-engine';

export function discoverEngines(): EngineDescriptor[] {
  const blender = detectBlenderBinary();
  const ffmpeg = detectFfmpegBinary();

  return [
    {
      id: 'vector-svg',
      name: 'Vector SVG Engine',
      category: 'vector',
      status: 'available',
      version: '0.1.0',
      capabilities: ['shapes', 'paths', 'gradients', 'groups', 'svg-import', 'css-keyframe-animation', 'water-waves'],
      exportFormats: ['svg', 'svg-animated', 'css', 'html', 'studio-json'],
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'character-2d-rig',
      name: '2D Character & Skeletal Rig Engine',
      category: 'character-2d',
      status: 'available',
      version: '0.1.0',
      capabilities: ['humanoid-rig', 'bones', '2-bone-ik', 'facial-expressions', 'walk-cycle', 'run-cycle', 'jump', 'wave', 'dance', 'idle', 'state-machines'],
      exportFormats: ['svg-animated', 'react-tsx', 'html', 'studio-json'],
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'web-motion',
      name: 'Website Motion Engine',
      category: 'web-motion',
      status: 'available',
      version: '0.1.0',
      capabilities: ['floating-hero', 'ocean-wave', 'parallax-cards', 'text-reveal', 'confetti', 'interactive-button', 'liquid-blob', 'reduced-motion'],
      exportFormats: ['react-tsx', 'html', 'css', 'js', 'studio-json'],
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'three-d',
      name: '3D Graphics Engine (Three.js + Blender)',
      category: 'three-d',
      status: blender.available ? 'available' : 'degraded',
      reason: blender.available
        ? `Three.js browser rendering + ${blender.version}`
        : 'Three.js interactive viewport & glTF JSON export available; headless Blender binary not found on PATH.',
      version: '0.1.0',
      capabilities: ['threejs-viewport', 'gltf-inspect', 'glb-inspect', 'gltf-export', 'blender-python-script'],
      exportFormats: ['gltf', 'studio-json'],
      requiresExternalBinary: 'blender',
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'raster-2d',
      name: 'Raster Image & Layer Engine',
      category: 'raster',
      status: 'available',
      version: '0.1.0',
      capabilities: ['png-inspect', 'jpeg-inspect', 'webp-inspect', 'gif-inspect', 'layered-composition'],
      exportFormats: ['svg-animated', 'html', 'studio-json'],
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'motion-graphics',
      name: 'Motion Graphics & Video Engine',
      category: 'motion-graphics',
      status: ffmpeg.available ? 'available' : 'degraded',
      reason: ffmpeg.available
        ? `Typography & timeline sequencing + ${ffmpeg.version}`
        : 'Animated typography & HTML/SVG preview available; FFmpeg binary not found on PATH for MP4/WebM/GIF encoding.',
      version: '0.1.0',
      capabilities: ['animated-typography', 'scene-sequencing', 'timeline'],
      exportFormats: ffmpeg.available ? ['mp4', 'webm', 'gif', 'html', 'svg-animated', 'studio-json'] : ['html', 'svg-animated', 'studio-json'],
      requiresExternalBinary: 'ffmpeg',
      localSupported: true,
      cloudSupported: true,
    },
    {
      id: 'interactive-2d',
      name: 'Interactive Visual Engine',
      category: 'interactive',
      status: 'available',
      version: '0.1.0',
      capabilities: ['hover-triggers', 'click-triggers', 'state-transitions', 'responsive-scenes'],
      exportFormats: ['react-tsx', 'html', 'js', 'css', 'studio-json'],
      localSupported: true,
      cloudSupported: true,
    },
  ];
}
