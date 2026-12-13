import type {
  EngineDescriptor,
  ExportFormat,
  ExportResult,
  Job,
  Project,
  UniversalScene,
} from '@studio/shared-types';

export interface StudioConnectionConfig {
  baseUrl: string; // "" for same-origin / Vite proxy, or "https://cloud-studio.example.com"
  token: string;
}

export function loadConnectionConfig(): StudioConnectionConfig {
  return {
    baseUrl: localStorage.getItem('studio_api_url') ?? '',
    token: localStorage.getItem('studio_api_token') ?? '',
  };
}

export function saveConnectionConfig(cfg: StudioConnectionConfig): void {
  localStorage.setItem('studio_api_url', cfg.baseUrl);
  localStorage.setItem('studio_api_token', cfg.token);
}

async function apiFetch<T>(cfg: StudioConnectionConfig, path: string, init?: RequestInit): Promise<T> {
  const url = `${cfg.baseUrl.replace(/\/$/, '')}${path}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`HTTP ${res.status}: ${text}`);
  }
  return res.json() as Promise<T>;
}

export const studioApi = {
  health(cfg: StudioConnectionConfig) {
    return apiFetch<{ status: string; environment: 'local' | 'cloud'; authRequired: boolean }>(cfg, '/api/health');
  },
  engines(cfg: StudioConnectionConfig) {
    return apiFetch<{ engines: EngineDescriptor[]; aiProviders: Array<{ id: string; configured: boolean }> }>(cfg, '/api/engines');
  },
  listProjects(cfg: StudioConnectionConfig) {
    return apiFetch<{ projects: Project[] }>(cfg, '/api/projects');
  },
  createProject(cfg: StudioConnectionConfig, name: string, description = '') {
    return apiFetch<{ project: Project }>(cfg, '/api/projects', {
      method: 'POST',
      body: JSON.stringify({ name, description }),
    });
  },
  saveScene(cfg: StudioConnectionConfig, projectId: string, scene: UniversalScene) {
    return apiFetch<{ project: Project; scene: UniversalScene }>(
      cfg,
      `/api/projects/${projectId}/scenes/${scene.id}`,
      { method: 'PUT', body: JSON.stringify(scene) }
    );
  },
  orchestrate(cfg: StudioConnectionConfig, projectId: string, prompt: string) {
    return apiFetch<{ project: Project; scene: UniversalScene; plan: unknown; validation: { valid: boolean; summary: string } }>(
      cfg,
      `/api/projects/${projectId}/orchestrate`,
      { method: 'POST', body: JSON.stringify({ prompt }) }
    );
  },
  async previewSvg(cfg: StudioConnectionConfig, projectId: string, sceneId: string, timeMs: number, isStatic: boolean): Promise<string> {
    const url = `${cfg.baseUrl.replace(/\/$/, '')}/api/projects/${projectId}/scenes/${sceneId}/preview?timeMs=${Math.round(timeMs)}&static=${isStatic ? 'true' : 'false'}`;
    const res = await fetch(url, {
      headers: cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {},
    });
    if (!res.ok) throw new Error(`Preview HTTP ${res.status}`);
    return res.text();
  },
  exportScene(cfg: StudioConnectionConfig, projectId: string, sceneId: string, format: ExportFormat) {
    return apiFetch<ExportResult>(cfg, `/api/projects/${projectId}/scenes/${sceneId}/export`, {
      method: 'POST',
      body: JSON.stringify({ format }),
    });
  },
  enqueueJob(cfg: StudioConnectionConfig, projectId: string, sceneId: string, type: Job['type'], payload: Record<string, unknown>) {
    return apiFetch<{ job: Job }>(cfg, '/api/jobs', {
      method: 'POST',
      body: JSON.stringify({ projectId, sceneId, type, payload }),
    });
  },
  listJobs(cfg: StudioConnectionConfig, projectId?: string) {
    const qs = projectId ? `?projectId=${encodeURIComponent(projectId)}` : '';
    return apiFetch<{ jobs: Job[] }>(cfg, `/api/jobs${qs}`);
  },
};
