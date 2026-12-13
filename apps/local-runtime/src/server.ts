import path from 'node:path';
import { createStudioRuntimeApp } from './index.js';

const port = Number(process.env.PORT ?? 4100);
const dataDir = process.env.STUDIO_DATA_DIR ?? path.resolve(process.cwd(), '.studio-data');

const { app } = createStudioRuntimeApp({
  environment: 'local',
  dataDir,
  seedDemos: true,
});

app.listen(port, '127.0.0.1', () => {
  console.log(`[studio-local-runtime] listening on http://127.0.0.1:${port}`);
});
