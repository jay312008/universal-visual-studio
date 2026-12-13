# Cloud & Local Deployment Guide

## 1. Local Execution (Windows 11 / Linux / macOS)

No cloud account, Docker, or AI API key is required for local execution.

```bash
pnpm install
pnpm build
# Terminal 1: local runtime (SQLite + local file storage + async worker)
pnpm dev:local
# Terminal 2: desktop/mobile Studio Web UI
pnpm dev:web
```

On Windows 11, you can also run `apps/studio-desktop/start-studio.ps1`.

### Connect Antigravity Locally (MCP stdio)
Add the local MCP server to your Antigravity MCP configuration (local sessions only — never advertise `stdio` as cloud-accessible):

```json
{
  "mcpServers": {
    "universal-visual-studio-local": {
      "command": "node",
      "args": ["/path/to/universal-visual-studio/integrations/antigravity/mcp-server/dist/stdio.js"],
      "env": {
        "STUDIO_DATA_DIR": "/path/to/universal-visual-studio/.studio-data"
      }
    }
  }
}
```

## 2. Cloud Execution (Provider-Neutral, Low-Cost)

The included `Dockerfile` packages both `apps/cloud-api` (authenticated API + persistent async job worker + remote MCP HTTP endpoint) and the built `apps/studio-web` PWA in a **single lightweight container** (~512 MB RAM).

### Option A — Docker Compose (Any \$4–\$6/mo VPS such as Hetzner, DigitalOcean, Oracle Always Free)
```bash
export STUDIO_CLOUD_TOKEN="replace-with-strong-random-token"
docker compose up -d --build
```
Access from desktop or mobile browser at `https://your-domain` (behind Caddy/Nginx TLS), enter your Bearer token in the Studio Connection modal, and install the PWA to your phone's home screen.

### Option B — Fly.io / Railway / Render
1. Deploy directly from the repository `Dockerfile`.
2. Mount a persistent volume at `/data` (`STUDIO_CLOUD_DATA_DIR=/data`).
3. Set `STUDIO_CLOUD_TOKEN` as a secret environment variable.
4. Jobs queued via `POST /api/jobs` execute asynchronously inside the cloud container even when your laptop is switched off.

### Connect Antigravity to Cloud Mode
Set `STUDIO_CLOUD_URL=https://your-cloud-studio.example.com` and `STUDIO_CLOUD_TOKEN=...`, then use `studio-cli` or call `POST $STUDIO_CLOUD_URL/api/mcp/tool` with `Authorization: Bearer $STUDIO_CLOUD_TOKEN`.

### Installing the Antigravity Skill in Cloud Remote Agents
Local `~/.gemini/config/skills/` files are **not** automatically installed in cloud Remote Agent sessions. Either:
1. Keep `.agents/skills/universal-visual-studio/SKILL.md` in your connected GitHub repository, OR
2. Upload the `integrations/antigravity/skill/universal-visual-studio/` folder via Antigravity's personal **Customizations → Skills** page.
