---
name: universal-visual-studio
description: Operate Universal AI Visual & Animation Studio via MCP or CLI to discover engines, create/edit/animate SVG, 2D rigged characters, web motion, and 3D scenes, validate previews, export standalone assets, and safely integrate animations into user applications.
---

# Universal AI Visual & Animation Studio — Agent Skill

Use this skill whenever the user asks to create, edit, animate, preview, validate, export, or integrate visual assets (SVG animations, 2D rigged characters, website hero/scroll/floating motion, 3D scenes, or motion graphics) using **Universal AI Visual & Animation Studio**.

## 1. Discover Availability & Connect (Never Assume Running)

Do **not** assume the studio server is already running or installed in the current session. Always discover the environment first:

1. **Check MCP tools**: If the `universal-visual-studio` MCP server is connected, call `list_engines`.
2. **Check Local Runtime** (local desktop sessions):
   - Probe `GET http://127.0.0.1:4100/api/health` or run `pnpm --filter @studio/cli start -- engines`.
3. **Check Cloud Endpoint** (cloud / remote / mobile-backed sessions):
   - Check `STUDIO_CLOUD_URL` and `STUDIO_CLOUD_TOKEN`.
   - Probe `GET $STUDIO_CLOUD_URL/api/health` (public) and `GET $STUDIO_CLOUD_URL/api/engines` with `Authorization: Bearer $STUDIO_CLOUD_TOKEN`.
   - Never treat a `127.0.0.1` local MCP server as cloud-accessible.
4. **If Unavailable**: Report clearly to the user that Universal Visual Studio is not reachable in this environment, specify whether local (`apps/local-runtime` / `mcp:stdio`) or cloud (`STUDIO_CLOUD_URL` + `STUDIO_CLOUD_TOKEN`) setup is needed, and do not fake tool outputs.

## 2. Inspect Project & Reuse Existing Assets

Before creating new assets:
- Call `inspect_project` to see existing studio projects and scenes.
- Call `list_assets` and `inspect_asset` to inspect existing SVG, PNG, JPEG, WebP, or GLB/glTF assets.
- Inspect the user's target application codebase (e.g., React/Vite/HTML structure) before integrating any exported files.
- Never overwrite or destroy original imported assets.

## 3. Choose the Appropriate Engine

Inspect `list_engines` output (including `status`: `available`, `degraded`, `unavailable`) and pick the right engine:
- **`vector` (`vector-svg`)**: Logos, icons, geometric illustrations, looping water waves, animated SVG/CSS.
- **`character-2d` (`character-2d-rig`)**: 2D cartoon/robot/mascot characters, skeletal rigs, bones, IK, walk/run/jump/wave/dance/idle cycles, facial expressions.
- **`web-motion`**: Website hero sections, floating illustrations, ocean-wave landing pages, parallax, confetti, interactive buttons, React/Vite/HTML+CSS+JS integration.
- **`three-d`**: Interactive 3D models, GLB/glTF inspection, Three.js scenes, headless Blender Python scripts (note: if Blender is absent, engine status is `degraded` — Three.js & glTF JSON remain available).
- **`raster`**: Inspecting PNG/JPEG/WebP/GIF images and preparing 2D layered compositions. Never claim a flat 2D image became a real 3D mesh.
- **`motion-graphics`**: Animated typography and video rendering (requires FFmpeg for MP4/WebM/GIF; falls back to HTML/SVG when FFmpeg is absent).

## 4. Structured Scene Creation & Editing Workflow

Always use structured studio tools — never inject arbitrary untrusted JavaScript into the renderer:

1. **Create or Orchestrate**:
   - Use `ai_orchestrate` with a clear natural-language prompt, OR call domain tools directly:
     - `create_vector` (e.g. `{ "preset": "water-wave", "layers": 3, "durationMs": 4000 }`)
     - `create_character` (e.g. `{ "name": "Molly", "style": "cartoon", "animations": ["idle", "walk", "wave"] }`)
     - `create_walk_cycle` / `create_facial_expression` / `create_rig`
     - `create_web_animation` (e.g. `{ "name": "Hero Floating Animation", "preset": "floating-hero" }`)
     - `create_3d_scene` (e.g. `{ "name": "3D Dance", "preset": "cartoon-character-dance" }`)
2. **Fine-Tune**:
   - Use `modify_scene`, `add_keyframe`, and `modify_keyframe` to adjust transforms, timing, easing, colors, or active animation state.
3. **Preview & Validate (Mandatory Before Export)**:
   - Call `validate_scene` and confirm `valid: true`.
   - Call `inspect_animation` to verify tracks, keyframe counts, duration, and loop settings.
   - Call `render_preview` to generate a real SVG preview artifact.

## 5. Export & Safe Application Integration

1. Call `export_animation` or `export_asset` with the appropriate format (`svg-animated`, `svg`, `react-tsx`, `html`, `css`, `js`, `gltf`, `studio-json`).
2. Read `warnings` and `limitations` in the export response and report any format limitations honestly to the user.
3. To integrate into an existing app without damaging unrelated files:
   - Call `integrate_into_project` targeting a dedicated subdirectory (e.g., `src/studio-animations`) and optional marker comment (e.g., `<!-- STUDIO_ANIMATION_SLOT -->`).
   - Verify existing unrelated components and stylesheets remain untouched.
   - Run the target app's build/test suite if applicable.

## 6. Cloud Background Jobs

For long-running cloud exports or renders:
- Enqueue via `POST $STUDIO_CLOUD_URL/api/jobs`.
- Poll status via `get_job_status` (or `GET $STUDIO_CLOUD_URL/api/jobs/:id`).
- Download completed artifacts from `GET $STUDIO_CLOUD_URL/api/jobs/:id/download/:filename`.

## 7. Security & Troubleshooting

- **Never log or echo API keys or tokens** (`STUDIO_CLOUD_TOKEN`, `STUDIO_AI_API_KEY`).
- If a tool returns `{ ok: false, error }`, inspect the error message, verify `projectId` / `sceneId` via `inspect_project`, check `list_engines` for missing optional binaries (`blender`, `ffmpeg`), and retry with a supported fallback format if appropriate.

## Example Prompts & Tool Sequences

### Example A — Looping Water-Wave SVG
1. `create_vector` `{ "preset": "water-wave", "name": "Water Wave", "layers": 3, "durationMs": 4000 }`
2. `validate_scene` `{ "projectId": "...", "sceneId": "..." }`
3. `render_preview` `{ "projectId": "...", "sceneId": "..." }`
4. `export_animation` `{ "projectId": "...", "sceneId": "...", "format": "svg-animated", "outputDir": "./exports" }`

### Example B — 2D Walking Character
1. `create_character` `{ "name": "Molly", "style": "cartoon", "animations": ["idle", "walk"], "expression": "smile" }`
2. `create_walk_cycle` `{ "projectId": "...", "sceneId": "..." }`
3. `validate_scene` & `inspect_animation`
4. `export_animation` `{ "projectId": "...", "sceneId": "...", "format": "svg-animated" }`

### Example C — Floating Hero Section Integration
1. `create_web_animation` `{ "name": "Hero Floating Animation", "preset": "floating-hero" }`
2. `validate_scene` & `render_preview`
3. `integrate_into_project` `{ "projectId": "...", "sceneId": "...", "format": "react-tsx", "targetProjectDir": "/path/to/website", "targetSubdir": "src/studio-animations" }`
