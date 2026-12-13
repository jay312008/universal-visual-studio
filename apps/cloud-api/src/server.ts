import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { createStudioRuntimeApp } from '@studio/local-runtime';

export function createCloudServer(options?: {
  dataDir?: string;
  authToken?: string;
  staticWebDir?: string;
}) {
  const dataDir = options?.dataDir ?? process.env.STUDIO_CLOUD_DATA_DIR ?? path.resolve(process.cwd(), '.studio-cloud-data');
  const authToken = options?.authToken ?? process.env.STUDIO_CLOUD_TOKEN;

  const runtime = createStudioRuntimeApp({
    environment: 'cloud',
    dataDir,
    authToken,
    seedDemos: true,
  });

  // Optionally serve the built Studio Web PWA from the same cloud container
  const webDist = options?.staticWebDir ?? process.env.STUDIO_WEB_DIST;
  if (webDist && fs.existsSync(webDist)) {
    runtime.app.use(express.static(webDist));
    runtime.app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      res.sendFile(path.join(webDist, 'index.html'));
    });
  }

  return runtime;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT ?? 4200);
  const { app } = createCloudServer();
  app.listen(port, '0.0.0.0', () => {
    console.log(`[studio-cloud-api] listening on http://0.0.0.0:${port}`);
  });
}
