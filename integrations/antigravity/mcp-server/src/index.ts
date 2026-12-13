import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { STUDIO_TOOL_CATALOG, StudioToolRunner } from '@studio/agent-protocol';

const TOOL_DESCRIPTIONS: Record<string, string> = {
  list_engines: 'Discover available visual & animation engines and AI providers.',
  inspect_project: 'Inspect all studio projects or a specific project by projectId.',
  create_project: 'Create a new studio project.',
  list_assets: 'List assets stored in a studio project.',
  import_asset: 'Import a local file (SVG, PNG, JPEG, WebP, GLB, glTF, etc.) into a project.',
  inspect_asset: 'Inspect metadata and preview snippet of a stored asset.',
  create_scene: 'Create a new Universal Scene in a project.',
  create_vector: 'Create an editable vector animation scene (e.g. looping water-wave SVG).',
  create_character: 'Create a rigged 2D cartoon/robot/mascot character with animation states.',
  prepare_character: 'Prepare an existing scene node as a 2D layered character with a rig.',
  create_rig: 'Attach a humanoid skeletal rig with bones and IK chains to a character node.',
  create_animation: 'Generate a character animation state (idle, walk, run, jump, wave, dance).',
  create_walk_cycle: 'Generate and activate a looping walking animation cycle for a rigged character.',
  create_facial_expression: 'Set a character facial expression (neutral, smile, surprised, open, frown).',
  add_keyframe: 'Add a keyframe to a scene node property on the timeline.',
  modify_keyframe: 'Modify an existing keyframe timestamp or value.',
  modify_scene: 'Modify scene settings, active state, or patch/add nodes.',
  create_web_animation: 'Create a responsive website animation (floating-hero, ocean-wave, parallax-cards, text-reveal, confetti, etc.).',
  create_3d_scene: 'Create an interactive 3D scene for Three.js viewport, glTF export, and Blender automation.',
  render_preview: 'Render an SVG visual preview of a scene at timeMs.',
  validate_scene: 'Validate scene structure, hierarchy, rigs, and animation tracks.',
  inspect_animation: 'Inspect timeline tracks, keyframes, fps, duration, and animation states.',
  export_asset: 'Export a scene or asset to SVG, animated SVG, CSS, HTML, React TSX, glTF, or Studio JSON.',
  export_animation: 'Export an animated scene to standalone files with format limitation reporting.',
  integrate_into_project: 'Safely integrate exported animation files into an existing target project without damaging unrelated files.',
  get_job_status: 'Check the status and progress of an asynchronous local or cloud rendering job.',
  ai_orchestrate: 'Translate a natural-language visual/animation prompt into a validated execution plan and execute it.',
};

export function createStudioMcpServer(runner: StudioToolRunner): Server {
  const server = new Server(
    {
      name: 'universal-visual-studio',
      version: '0.1.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: STUDIO_TOOL_CATALOG.map((name) => ({
      name,
      description: TOOL_DESCRIPTIONS[name] ?? `Execute studio operation: ${name}`,
      inputSchema: {
        type: 'object' as const,
        additionalProperties: true,
        properties: {
          projectId: { type: 'string', description: 'Optional studio project ID' },
          sceneId: { type: 'string', description: 'Optional scene ID' },
        },
      },
    })),
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const toolName = request.params.name;
    const args = (request.params.arguments ?? {}) as Record<string, unknown>;
    const result = await runner.run(toolName, args);
    return {
      isError: !result.ok,
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  });

  return server;
}
