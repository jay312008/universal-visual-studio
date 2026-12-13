# Universal AI Visual & Animation Studio — Architecture

## 1. System Overview

Universal AI Visual & Animation Studio is a standalone, modular, open-source visual creation and animation platform operable both visually (desktop & mobile web/PWA) and programmatically by AI coding agents (Google Antigravity via MCP & CLI).

### Core Design Principles
- **Zero mandatory paid dependencies**: Works 100% locally without any AI API key or paid software.
- **CPU-first efficiency**: Designed for 16 GB RAM Windows 11 machines with no dedicated GPU. Heavy engines (Three.js, Blender, FFmpeg) are lazy-loaded or discovered dynamically.
- **Universal Scene System**: A single validated JSON schema (`@studio/shared-types`) represents scenes, layers, hierarchical nodes, transforms, keyframes, animation states, rigs, materials, cameras, lights, and interactive events.
- **Non-destructive adapters**: Engine adapters translate between the Universal Scene representation and native outputs (SVG, CSS/React, Character Rig JSON/SVG, glTF/Three.js/Blender Python, FFmpeg video) while preserving native source references.
- **Dual Execution (Local + Cloud)**:
  - **Local mode**: `apps/local-runtime` + SQLite (`node:sqlite`) + local filesystem + local async worker + stdio MCP server.
  - **Cloud mode**: `apps/cloud-api` + DB abstraction (SQLite / PostgreSQL) + Storage abstraction (Local / S3-compatible) + persistent async job queue + token auth + remote MCP over HTTP/SSE.

## 2. Monorepo Structure

```text
apps/
  studio-web/             React + TypeScript + Vite + PWA (Desktop & Mobile UI)
  studio-desktop/         Windows desktop launcher & local service bootstrapper
  local-runtime/          Local HTTP API, SQLite persistence, local rendering worker
  cloud-api/              Cloud HTTP API, auth, DB/Storage abstractions, async job worker, remote MCP
packages/
  shared-types/           Zod schemas for Universal Scene, Projects, Assets, Jobs, AI Plans
  core/                   ID generation, DB abstraction (SQLite/Postgres), Storage abstraction (Local/S3), Job Queue
  scene-engine/           Universal Scene CRUD, layer/node hierarchy, validation
  animation-engine/       Keyframe interpolation, easing curves, timeline evaluator, state machine runner
  vector-engine/          SVG generation, path/shape editing, gradients, masks, animated SVG/CSS export
  raster-engine/          PNG/JPEG/WebP inspection, layered compositions, SVG-to-raster helpers, optional AI hook
  character-engine/       2D cartoon character builder, skeletal rig, 2-bone IK solver, walk/run/jump/wave/idle cycles, facial expressions
  three-dimensional-engine/ Three.js scene descriptors, glTF/GLB JSON generator, Blender headless Python script generator & discovery
  web-motion-engine/      CSS/SVG/React/HTML motion presets (floating hero, ocean waves, parallax, text reveal, confetti)
  motion-graphics-engine/ Timeline sequencing, animated typography, FFmpeg export adapter with discovery
  asset-pipeline/         Asset registry, metadata, versioning, project-relative paths, dependency tracking
  export-engine/          Unified multi-format export router with format limitation reporting & project integration
  ai-orchestrator/        Structured prompt-to-plan engine (deterministic local engine + optional OpenAI/Anthropic/Gemini/Ollama adapters)
  agent-protocol/         MCP tool definitions, Zod parameter schemas, structured response envelope
  engine-adapters/        Engine discovery registry and unified adapter facade
integrations/
  antigravity/
    mcp-server/           MCP server supporting stdio (local) and HTTP/SSE (cloud)
    cli/                  Documented CLI (`studio-cli`) for scripting and automation
    skill/                Distributable copy of `universal-visual-studio` skill
.agents/skills/universal-visual-studio/
  SKILL.md                Repository-scoped Antigravity Agent Skill
```

## 3. Verified Dependency Licenses
- `zod`: MIT
- `express`, `cors`: MIT
- `@modelcontextprotocol/sdk`: MIT
- `react`, `react-dom`, `vite`, `lucide-react`, `three`: MIT
- `typescript`: Apache-2.0
- `vitest`, `tsx`: MIT
- `node:sqlite`: Built into Node.js 22+ (MIT)

## 4. Risks & Mitigations
1. **External binaries (Blender, FFmpeg) absent on user machine**: Engine discovery probes PATH at startup and marks external-binary engines as `degraded` or `unavailable` with clear remediation instructions rather than crashing.
2. **LLM code-injection risk**: The AI Orchestrator never executes arbitrary LLM-generated JS. All AI output is validated against `ExecutionPlanSchema` (Zod discriminated union) before execution.
3. **Mobile usability**: `studio-web` switches to a dedicated mobile layout (bottom navigation bar, prompt-first sheet, touch-friendly playback & export drawer) below `768px` instead of shrinking desktop panels.
