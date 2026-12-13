# Universal AI Visual & Animation Studio

A standalone, extensible, open-source visual creation and animation studio operable both visually (desktop & mobile PWA) and programmatically by AI coding agents such as Google Antigravity via MCP and CLI.

## Highlights
- **100% Free Local Operation**: No mandatory paid software, no mandatory AI API keys, and no dedicated GPU required (optimized for 16 GB RAM CPU-only Windows 11 machines).
- **Universal Scene System**: Unified Zod-validated scene schema (`@studio/shared-types`) supporting scenes, layers, hierarchical nodes, transforms, keyframes, animation states, skeletal rigs, materials, cameras, lights, and interactive events.
- **Multi-Engine Architecture**:
  - **Vector SVG Engine** (`@studio/vector-engine`): Editable shapes, paths, gradients, SVG import, looping water waves, standalone animated SVG/CSS/HTML export.
  - **2D Character & Rig Engine** (`@studio/character-engine`): Layered cartoon/robot/mascot characters, 11-bone humanoid rig, analytic 2-bone IK solver, facial expressions, procedural `idle`/`walk`/`run`/`jump`/`wave`/`dance` state machines, SVG/React/JSON export.
  - **Website Motion Engine** (`@studio/web-motion-engine`): Responsive floating hero, ocean wave, parallax, text reveal, confetti, and interactive button animations with React TSX, HTML, CSS, and JS export.
  - **3D Engine** (`@studio/three-dimensional-engine`): Lazy-loaded Three.js WebGL viewport, GLB/glTF inspection, glTF JSON export, and headless Blender Python script generation with automatic binary discovery.
  - **Raster Engine** (`@studio/raster-engine`): PNG/JPEG/WebP/GIF header inspection and layered 2D cutout compositions.
  - **Motion Graphics Engine** (`@studio/motion-graphics-engine`): Animated typography sequences and FFmpeg discovery.
- **AI Orchestrator** (`@studio/ai-orchestrator`): Converts natural-language prompts into Zod-validated execution plans (never executes arbitrary LLM JS). Includes a zero-API-key local deterministic planner plus an optional OpenAI-compatible provider adapter.
- **Dual Execution (Local + Cloud)**:
  - Local mode: `apps/local-runtime` (SQLite + local file storage + async worker) + `integrations/antigravity/mcp-server` (stdio).
  - Cloud mode: `apps/cloud-api` (Bearer auth + persistent async worker + remote MCP HTTP transport + Local ↔ Cloud project sync + PWA hosting) packaged in a single `Dockerfile`.
- **Antigravity Agent Skill**: `.agents/skills/universal-visual-studio/SKILL.md` (and `integrations/antigravity/skill/universal-visual-studio/SKILL.md`).

## Quick Start
```bash
pnpm install
pnpm build
pnpm test
pnpm dev:local   # http://127.0.0.1:4100
pnpm dev:web     # http://127.0.0.1:5173
```

See [documentation/deployment/README.md](documentation/deployment/README.md) for Windows 11, Docker/Cloud, and Antigravity MCP setup.
