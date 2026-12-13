#!/usr/bin/env node
import path from 'node:path';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { LocalFileStorage, SqliteStudioDatabase, StudioJobQueue } from '@studio/core';
import { StudioToolRunner } from '@studio/agent-protocol';
import { createStudioMcpServer } from './index.js';

async function main() {
  const dataDir = process.env.STUDIO_DATA_DIR ?? path.resolve(process.cwd(), '.studio-data');
  const db = new SqliteStudioDatabase(path.join(dataDir, 'studio.db'));
  const storage = new LocalFileStorage(path.join(dataDir, 'storage'));
  const queue = new StudioJobQueue(db, 'local');
  const runner = new StudioToolRunner(db, storage, queue);

  const server = createStudioMcpServer(runner);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  process.stderr.write(`MCP server error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
