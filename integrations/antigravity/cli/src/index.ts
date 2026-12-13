#!/usr/bin/env node
import path from 'node:path';
import { LocalFileStorage, SqliteStudioDatabase, StudioJobQueue } from '@studio/core';
import { StudioToolRunner } from '@studio/agent-protocol';

function parseArgs(argv: string[]) {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { positional, flags };
}

async function runRemote(endpoint: string, token: string | undefined, tool: string, args: Record<string, unknown>) {
  const res = await fetch(`${endpoint.replace(/\/$/, '')}/api/mcp/tool`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({ tool, args }),
  });
  return res.json();
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const [command, sub] = positional;

  if (!command || command === 'help' || flags.help) {
    console.log(`Universal AI Visual & Animation Studio CLI (studio-cli)

Usage:
  studio-cli engines [--endpoint URL --token TOKEN]
  studio-cli projects [--projectId ID]
  studio-cli prompt "<natural language request>" [--projectId ID]
  studio-cli export --sceneId ID --format <svg-animated|react-tsx|html|css|gltf|studio-json> [--outputDir DIR]
  studio-cli tool <toolName> --json '{"key":"value"}'
`);
    return;
  }

  const endpoint = typeof flags.endpoint === 'string' ? flags.endpoint : process.env.STUDIO_CLOUD_URL;
  const token = typeof flags.token === 'string' ? flags.token : process.env.STUDIO_CLOUD_TOKEN;

  let toolName = command;
  let toolArgs: Record<string, unknown> = {};

  if (command === 'engines') {
    toolName = 'list_engines';
  } else if (command === 'projects') {
    toolName = 'inspect_project';
    if (flags.projectId) toolArgs.projectId = flags.projectId;
  } else if (command === 'prompt') {
    toolName = 'ai_orchestrate';
    toolArgs.prompt = sub ?? String(flags.prompt ?? '');
    if (flags.projectId) toolArgs.projectId = flags.projectId;
  } else if (command === 'export') {
    toolName = 'export_animation';
    toolArgs = { ...flags };
  } else if (command === 'tool' && sub) {
    toolName = sub;
    if (typeof flags.json === 'string') {
      toolArgs = JSON.parse(flags.json);
    }
  }

  if (endpoint) {
    const out = await runRemote(endpoint, token, toolName, toolArgs);
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  const dataDir = typeof flags.dataDir === 'string'
    ? flags.dataDir
    : (process.env.STUDIO_DATA_DIR ?? path.resolve(process.cwd(), '.studio-data'));
  const db = new SqliteStudioDatabase(path.join(dataDir, 'studio.db'));
  const storage = new LocalFileStorage(path.join(dataDir, 'storage'));
  const queue = new StudioJobQueue(db, 'local');
  const runner = new StudioToolRunner(db, storage, queue);
  const res = await runner.run(toolName, toolArgs);
  await db.close();
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok) process.exit(1);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
