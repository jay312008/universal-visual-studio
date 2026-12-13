import path from 'node:path';
import { defineConfig } from 'vitest/config';

const root = __dirname;

export default defineConfig({
  resolve: {
    alias: {
      '@studio/shared-types': path.join(root, 'packages/shared-types/dist/index.js'),
      '@studio/core': path.join(root, 'packages/core/dist/index.js'),
      '@studio/scene-engine': path.join(root, 'packages/scene-engine/dist/index.js'),
      '@studio/animation-engine': path.join(root, 'packages/animation-engine/dist/index.js'),
      '@studio/vector-engine': path.join(root, 'packages/vector-engine/dist/index.js'),
      '@studio/raster-engine': path.join(root, 'packages/raster-engine/dist/index.js'),
      '@studio/character-engine': path.join(root, 'packages/character-engine/dist/index.js'),
      '@studio/three-dimensional-engine': path.join(root, 'packages/three-dimensional-engine/dist/index.js'),
      '@studio/web-motion-engine': path.join(root, 'packages/web-motion-engine/dist/index.js'),
      '@studio/motion-graphics-engine': path.join(root, 'packages/motion-graphics-engine/dist/index.js'),
      '@studio/asset-pipeline': path.join(root, 'packages/asset-pipeline/dist/index.js'),
      '@studio/export-engine': path.join(root, 'packages/export-engine/dist/index.js'),
      '@studio/engine-adapters': path.join(root, 'packages/engine-adapters/dist/index.js'),
      '@studio/ai-orchestrator': path.join(root, 'packages/ai-orchestrator/dist/index.js'),
      '@studio/agent-protocol': path.join(root, 'packages/agent-protocol/dist/index.js'),
      '@studio/local-runtime': path.join(root, 'apps/local-runtime/dist/index.js'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    testTimeout: 20000,
  },
});
