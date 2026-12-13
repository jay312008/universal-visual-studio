# API & Agent Protocol Reference

## HTTP Endpoints (`apps/local-runtime` & `apps/cloud-api`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Public health check (`environment`, `authRequired`). |
| `GET` | `/api/engines` | Live engine discovery (`available`, `degraded`, `unavailable`) and AI provider status. |
| `GET` | `/api/projects` | List all projects. |
| `POST` | `/api/projects` | Create a new project. |
| `GET` | `/api/projects/:id` | Fetch a project with all scenes and assets. |
| `PUT` | `/api/projects/:id/scenes/:sceneId` | Save & validate a Universal Scene. |
| `POST` | `/api/projects/:id/orchestrate` | Run AI Orchestrator on a natural-language prompt. |
| `GET` | `/api/projects/:id/scenes/:sceneId/preview` | Render SVG preview (`?timeMs=0&static=false`). |
| `POST` | `/api/projects/:id/scenes/:sceneId/export` | Export scene synchronously (`svg`, `svg-animated`, `react-tsx`, `html`, `css`, `js`, `gltf`, `studio-json`). |
| `POST` | `/api/jobs` | Enqueue an asynchronous background worker job (`export-asset`, `render-preview`, `ai-orchestrate`). |
| `GET` | `/api/jobs` / `GET /api/jobs/:id` | List or inspect background job progress and result. |
| `GET` | `/api/jobs/:id/download/:filename` | Download a completed job's exported artifact. |
| `POST` | `/api/sync/push` / `GET /api/sync/pull/:projectId` | Sync portable studio projects between local and cloud runtimes. |
| `GET` | `/api/mcp/tools` | List all 27 MCP agent tools. |
| `POST` | `/api/mcp/tool` | Execute any MCP tool remotely with `{ "tool": "...", "args": { ... } }`. |

## MCP Tools (`@studio/mcp-server` & `@studio/agent-protocol`)
`list_engines`, `inspect_project`, `create_project`, `list_assets`, `import_asset`, `inspect_asset`, `create_scene`, `create_vector`, `create_character`, `prepare_character`, `create_rig`, `create_animation`, `create_walk_cycle`, `create_facial_expression`, `add_keyframe`, `modify_keyframe`, `modify_scene`, `create_web_animation`, `create_3d_scene`, `render_preview`, `validate_scene`, `inspect_animation`, `export_asset`, `export_animation`, `integrate_into_project`, `get_job_status`, `ai_orchestrate`.
