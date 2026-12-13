import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Cloud,
  Download,
  Eye,
  EyeOff,
  FolderOpen,
  Layers,
  Monitor,
  Moon,
  Pause,
  Play,
  Plus,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Sun,
} from 'lucide-react';
import type {
  EngineDescriptor,
  ExportFormat,
  ExportResult,
  Job,
  Project,
  SceneNode,
  UniversalScene,
} from '@studio/shared-types';
import {
  loadConnectionConfig,
  saveConnectionConfig,
  studioApi,
  StudioConnectionConfig,
} from './api';

const LazyViewport3D = React.lazy(() =>
  import('./components/Viewport3D').then((m) => ({ default: m.Viewport3D }))
);

export function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [conn, setConn] = useState<StudioConnectionConfig>(() => loadConnectionConfig());
  const [envMode, setEnvMode] = useState<'local' | 'cloud' | 'offline'>('local');
  const [engines, setEngines] = useState<EngineDescriptor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>('');
  const [activeSceneId, setActiveSceneId] = useState<string>('');
  const [selectedNodeId, setSelectedNodeId] = useState<string>('');

  // Playback & timeline state
  const [isPlaying, setIsPlaying] = useState(true);
  const [currentTimeMs, setCurrentTimeMs] = useState(0);
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  // Tabs & Modals
  const [leftTab, setLeftTab] = useState<'layers' | 'assets' | 'engines'>('layers');
  const [rightTab, setRightTab] = useState<'prompt' | 'inspector'>('prompt');
  const [mobileTab, setMobileTab] = useState<'stage' | 'prompt' | 'inspect' | 'projects' | 'export'>('stage');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showConnModal, setShowConnModal] = useState(false);

  // Prompt & Export state
  const [promptText, setPromptText] = useState('');
  const [promptBusy, setPromptBusy] = useState(false);
  const [promptFeedback, setPromptFeedback] = useState<string>('');
  const [exportFormat, setExportFormat] = useState<ExportFormat>('svg-animated');
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number>(0);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0] ?? null,
    [projects, activeProjectId]
  );

  const activeScene: UniversalScene | null = useMemo(() => {
    if (!activeProject) return null;
    return activeProject.scenes.find((s) => s.id === activeSceneId) ?? activeProject.scenes[0] ?? null;
  }, [activeProject, activeSceneId]);

  const selectedNode: SceneNode | null = useMemo(() => {
    if (!activeScene) return null;
    return activeScene.nodes.find((n) => n.id === selectedNodeId) ?? activeScene.nodes[0] ?? null;
  }, [activeScene, selectedNodeId]);

  const loadWorkspace = useCallback(async (cfg: StudioConnectionConfig) => {
    try {
      const [h, e, p, j] = await Promise.all([
        studioApi.health(cfg),
        studioApi.engines(cfg),
        studioApi.listProjects(cfg),
        studioApi.listJobs(cfg),
      ]);
      setEnvMode(h.environment);
      setEngines(e.engines);
      setProjects(p.projects);
      setJobs(j.jobs);
      if (p.projects.length > 0) {
        setActiveProjectId((prev) => prev || p.projects[0].id);
        const firstScene = p.projects[0].scenes[0];
        if (firstScene) setActiveSceneId((prev) => prev || firstScene.id);
      }
      setStatusMessage('');
    } catch (err) {
      setEnvMode('offline');
      setStatusMessage(err instanceof Error ? err.message : 'Unable to connect to Studio backend');
    }
  }, []);

  useEffect(() => {
    void loadWorkspace(conn);
  }, [conn, loadWorkspace]);

  // Real timeline playback loop
  useEffect(() => {
    if (!isPlaying || !activeScene) return;
    lastFrameRef.current = performance.now();
    const tick = (now: number) => {
      const dt = now - lastFrameRef.current;
      lastFrameRef.current = now;
      setCurrentTimeMs((prev) => {
        const next = prev + dt;
        return activeScene.durationMs > 0 ? next % activeScene.durationMs : 0;
      });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isPlaying, activeScene]);

  // Fetch SVG preview (live animated SVG for vector/web-motion; frame-accurate for character-2d)
  useEffect(() => {
    if (!activeProject || !activeScene || activeScene.engine === 'three-d') return;
    let cancelled = false;
    const isChar = activeScene.engine === 'character-2d';
    const sampleMs = isChar ? Math.round(currentTimeMs / 40) * 40 : 0;
    studioApi
      .previewSvg(conn, activeProject.id, activeScene.id, sampleMs, !isPlaying && !isChar)
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [conn, activeProject?.id, activeScene, isPlaying, activeScene?.engine === 'character-2d' ? Math.round(currentTimeMs / 40) : 0]);

  const handleSaveScene = async (updatedScene: UniversalScene) => {
    if (!activeProject) return;
    const res = await studioApi.saveScene(conn, activeProject.id, updatedScene);
    setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
  };

  const handleNodePatch = (patch: Partial<SceneNode>) => {
    if (!activeScene || !selectedNode) return;
    const updated: UniversalScene = {
      ...activeScene,
      nodes: activeScene.nodes.map((n) =>
        n.id === selectedNode.id
          ? {
              ...n,
              ...patch,
              transform: patch.transform ? { ...n.transform, ...patch.transform } : n.transform,
              style: patch.style ? { ...n.style, ...patch.style } : n.style,
            }
          : n
      ),
    };
    void handleSaveScene(updated);
  };

  const handleOrchestrate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!activeProject || !promptText.trim()) return;
    setPromptBusy(true);
    setPromptFeedback('');
    try {
      const res = await studioApi.orchestrate(conn, activeProject.id, promptText.trim());
      setProjects((prev) => prev.map((p) => (p.id === res.project.id ? res.project : p)));
      setActiveSceneId(res.scene.id);
      setPromptFeedback(`Created "${res.scene.name}" (${res.scene.engine}) — ${res.validation.summary}`);
      setPromptText('');
    } catch (err) {
      setPromptFeedback(err instanceof Error ? err.message : 'Orchestration failed');
    } finally {
      setPromptBusy(false);
    }
  };

  const handleExport = async () => {
    if (!activeProject || !activeScene) return;
    const res = await studioApi.exportScene(conn, activeProject.id, activeScene.id, exportFormat);
    setExportResult(res);
  };

  const handleQueueExportJob = async () => {
    if (!activeProject || !activeScene) return;
    const res = await studioApi.enqueueJob(conn, activeProject.id, activeScene.id, 'export-asset', {
      format: exportFormat,
    });
    setJobs((prev) => [res.job, ...prev]);
    setTimeout(() => {
      void studioApi.listJobs(conn, activeProject.id).then((r) => setJobs(r.jobs));
    }, 350);
  };

  const handleCreateProject = async () => {
    const name = window.prompt('New project name:', 'My Visual Project');
    if (!name?.trim()) return;
    const res = await studioApi.createProject(conn, name.trim());
    setProjects((prev) => [res.project, ...prev]);
    setActiveProjectId(res.project.id);
  };

  const downloadFile = (filename: string, content: string, mimeType: string) => {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeTracks = useMemo(() => {
    if (!activeScene) return [];
    const st = activeScene.animationStates.find((s) => s.id === activeScene.activeStateId);
    return st ? [...activeScene.tracks, ...st.tracks] : activeScene.tracks;
  }, [activeScene]);

  const renderViewport = () => {
    if (!activeScene) {
      return <div style={{ color: 'var(--text-muted)' }}>Create or prompt a scene to begin.</div>;
    }
    if (activeScene.engine === 'three-d') {
      return (
        <Suspense fallback={<div style={{ color: 'var(--text-muted)' }}>Loading Three.js 3D Engine...</div>}>
          <LazyViewport3D scene={activeScene} timeMs={currentTimeMs} />
        </Suspense>
      );
    }
    return (
      <div
        className="viewport-canvas-wrap"
        dangerouslySetInnerHTML={{ __html: svgMarkup }}
      />
    );
  };

  const renderPromptPanel = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <form onSubmit={handleOrchestrate}>
        <div className="field">
          <label>AI Visual &amp; Animation Prompt</label>
          <textarea
            className="textarea"
            placeholder='e.g. "Create a beautiful looping water-wave animation" or "Create a 2D cartoon character and make it walk"'
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
          />
        </div>
        <button className="btn btn-primary" type="submit" disabled={promptBusy} style={{ width: '100%', justifyContent: 'center' }}>
          <Send size={14} /> {promptBusy ? 'Orchestrating...' : 'Generate Scene'}
        </button>
      </form>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {[
          'Create a beautiful looping water-wave animation',
          'Create a simple 2D cartoon character and make it walk',
          'Create a floating animation for the hero section of my website',
          'Create a 3D cartoon character and make it dance',
        ].map((ex) => (
          <button
            key={ex}
            type="button"
            className="btn btn-sm"
            style={{ fontSize: 11, textAlign: 'left', whiteSpace: 'normal' }}
            onClick={() => setPromptText(ex)}
          >
            {ex}
          </button>
        ))}
      </div>
      {promptFeedback && (
        <div style={{ padding: 8, borderRadius: 6, background: 'var(--bg-app)', border: '1px solid var(--border)', fontSize: 12 }}>
          {promptFeedback}
        </div>
      )}
    </div>
  );

  const renderInspectorPanel = () => {
    if (!activeScene || !selectedNode) {
      return <div style={{ color: 'var(--text-muted)' }}>Select a node to inspect properties.</div>;
    }
    return (
      <div>
        <div style={{ fontWeight: 600, marginBottom: 8 }}>{selectedNode.name} <span className="badge">{selectedNode.type}</span></div>
        <div className="field-grid">
          <div className="field">
            <label>X</label>
            <input className="input" type="number" value={selectedNode.transform.x} onChange={(e) => handleNodePatch({ transform: { ...selectedNode.transform, x: Number(e.target.value) } })} />
          </div>
          <div className="field">
            <label>Y</label>
            <input className="input" type="number" value={selectedNode.transform.y} onChange={(e) => handleNodePatch({ transform: { ...selectedNode.transform, y: Number(e.target.value) } })} />
          </div>
          <div className="field">
            <label>Rotation (deg)</label>
            <input className="input" type="number" value={selectedNode.transform.rotation} onChange={(e) => handleNodePatch({ transform: { ...selectedNode.transform, rotation: Number(e.target.value) } })} />
          </div>
          <div className="field">
            <label>Opacity</label>
            <input className="input" type="number" step="0.05" min="0" max="1" value={selectedNode.opacity} onChange={(e) => handleNodePatch({ opacity: Number(e.target.value) })} />
          </div>
        </div>
        {selectedNode.style.fill && (
          <div className="field">
            <label>Fill Color</label>
            <input className="input" type="color" value={selectedNode.style.fill.startsWith('#') ? selectedNode.style.fill : '#6366f1'} onChange={(e) => handleNodePatch({ style: { ...selectedNode.style, fill: e.target.value } })} />
          </div>
        )}
        {selectedNode.type === 'character' && activeScene.animationStates.length > 0 && (
          <>
            <div className="field">
              <label>Animation State</label>
              <select
                className="select"
                value={activeScene.activeStateId ?? ''}
                onChange={(e) => void handleSaveScene({ ...activeScene, activeStateId: e.target.value })}
              >
                {activeScene.animationStates.map((st) => (
                  <option key={st.id} value={st.id}>{st.name} ({st.durationMs}ms)</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Facial Expression</label>
              <select
                className="select"
                value={selectedNode.rig?.activeExpression ?? 'smile'}
                onChange={(e) => {
                  if (!selectedNode.rig) return;
                  handleNodePatch({ rig: { ...selectedNode.rig, activeExpression: e.target.value } });
                }}
              >
                {['neutral', 'smile', 'surprised', 'frown', 'open'].map((exp) => (
                  <option key={exp} value={exp}>{exp}</option>
                ))}
              </select>
            </div>
          </>
        )}
      </div>
    );
  };

  const renderExportPanel = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="field">
        <label>Export Format</label>
        <select className="select" value={exportFormat} onChange={(e) => setExportFormat(e.target.value as ExportFormat)}>
          <option value="svg-animated">Animated SVG + CSS (.svg / .css)</option>
          <option value="svg">Static SVG (.svg)</option>
          <option value="react-tsx">React Component (.tsx + .css)</option>
          <option value="html">Standalone HTML Preview (.html)</option>
          <option value="css">CSS Keyframes (.css)</option>
          <option value="gltf">3D glTF + Blender Script (.gltf / .py)</option>
          <option value="studio-json">Portable Studio Scene JSON (.json)</option>
        </select>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <button className="btn btn-primary" onClick={() => void handleExport()}>
          <Download size={14} /> Export Now
        </button>
        <button className="btn" onClick={() => void handleQueueExportJob()}>
          <Cloud size={14} /> Run Async Worker Job
        </button>
      </div>
      {exportResult && (
        <div>
          {exportResult.limitations.length > 0 && (
            <div style={{ color: 'var(--warning)', marginBottom: 6, fontSize: 12 }}>
              Note: {exportResult.limitations.join(' ')}
            </div>
          )}
          {exportResult.files.map((f) => (
            <div key={f.filename} style={{ marginBottom: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                <strong>{f.filename}</strong>
                <button className="btn btn-sm" onClick={() => downloadFile(f.filename, f.content, f.mimeType)}>
                  Download
                </button>
              </div>
              <pre className="code-block">{f.content.slice(0, 1400)}</pre>
            </div>
          ))}
        </div>
      )}
      {jobs.length > 0 && (
        <div>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>Recent Background Jobs ({jobs.length})</div>
          {jobs.slice(0, 5).map((j) => (
            <div key={j.id} className="list-item" style={{ cursor: 'default' }}>
              <span>{j.type} ({j.environment})</span>
              <span className={`badge ${j.status === 'completed' ? 'badge-ok' : 'badge-warn'}`}>
                {j.status} {j.progress}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div className="studio-shell">
      {/* Top Studio Bar */}
      <header className="topbar">
        <div className="topbar-group">
          <span className="brand">Universal Visual Studio</span>
          <select
            className="select desktop-only"
            value={activeProject?.id ?? ''}
            onChange={(e) => {
              setActiveProjectId(e.target.value);
              const nextProj = projects.find((p) => p.id === e.target.value);
              if (nextProj?.scenes[0]) setActiveSceneId(nextProj.scenes[0].id);
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <button className="btn btn-sm desktop-only" onClick={() => void handleCreateProject()}>
            <Plus size={13} /> Project
          </button>
          {activeProject && activeProject.scenes.length > 0 && (
            <select
              className="select"
              value={activeScene?.id ?? ''}
              onChange={(e) => setActiveSceneId(e.target.value)}
            >
              {activeProject.scenes.map((s) => (
                <option key={s.id} value={s.id}>{s.name} [{s.engine}]</option>
              ))}
            </select>
          )}
        </div>
        <div className="topbar-group">
          <button className="btn btn-sm" onClick={() => setShowConnModal(true)}>
            {envMode === 'cloud' ? <Cloud size={13} /> : <Monitor size={13} />}
            <span className="desktop-only">{envMode === 'offline' ? 'Offline' : envMode === 'cloud' ? 'Cloud' : 'Local'}</span>
          </button>
          <button className="btn btn-sm" onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} title="Toggle theme">
            {theme === 'dark' ? <Sun size={13} /> : <Moon size={13} />}
          </button>
          <button className="btn btn-primary btn-sm desktop-only" onClick={() => setShowExportModal(true)}>
            <Download size={13} /> Export
          </button>
        </div>
      </header>

      {/* Desktop Creative Workspace */}
      <main className="workspace-desktop">
        <aside className="panel-left">
          <div className="panel-tabs">
            <button className={`panel-tab ${leftTab === 'layers' ? 'active' : ''}`} onClick={() => setLeftTab('layers')}>Layers</button>
            <button className={`panel-tab ${leftTab === 'assets' ? 'active' : ''}`} onClick={() => setLeftTab('assets')}>Assets</button>
            <button className={`panel-tab ${leftTab === 'engines' ? 'active' : ''}`} onClick={() => setLeftTab('engines')}>Engines</button>
          </div>
          <div className="panel-scroll">
            {leftTab === 'layers' && activeScene && activeScene.nodes.map((node) => (
              <div
                key={node.id}
                className={`list-item ${selectedNode?.id === node.id ? 'selected' : ''}`}
                onClick={() => setSelectedNodeId(node.id)}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {node.name}
                </span>
                <button
                  className="btn btn-sm"
                  style={{ padding: '2px 4px', border: 'none', background: 'transparent' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedNodeId(node.id);
                    void handleSaveScene({
                      ...activeScene,
                      nodes: activeScene.nodes.map((n) => (n.id === node.id ? { ...n, visible: !n.visible } : n)),
                    });
                  }}
                >
                  {node.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
              </div>
            ))}
            {leftTab === 'assets' && (
              <div>
                {activeProject?.assets.length ? (
                  activeProject.assets.map((a) => (
                    <div key={a.id} className="list-item">
                      <span>{a.name}</span>
                      <span className="badge">{a.kind}</span>
                    </div>
                  ))
                ) : (
                  <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                    No imported assets yet. Use MCP `import_asset` or CLI to import SVG, PNG, WebP, or GLB files.
                  </div>
                )}
              </div>
            )}
            {leftTab === 'engines' && engines.map((eng) => (
              <div key={eng.id} style={{ padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{eng.name}</strong>
                  <span className={`badge ${eng.status === 'available' ? 'badge-ok' : 'badge-warn'}`}>{eng.status}</span>
                </div>
                {eng.reason && <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{eng.reason}</div>}
              </div>
            ))}
          </div>
        </aside>

        <section className="panel-viewport">
          {statusMessage && (
            <div style={{ padding: '6px 12px', background: 'rgba(239,68,68,0.15)', color: 'var(--danger)', fontSize: 12 }}>
              {statusMessage}
            </div>
          )}
          <div className="viewport-stage">{renderViewport()}</div>
        </section>

        <section className="panel-timeline">
          <div className="timeline-bar">
            <button className="btn btn-sm" onClick={() => setIsPlaying((p) => !p)}>
              {isPlaying ? <Pause size={13} /> : <Play size={13} />} {isPlaying ? 'Pause' : 'Play'}
            </button>
            <input
              type="range"
              min={0}
              max={activeScene?.durationMs ?? 3000}
              value={Math.round(currentTimeMs)}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentTimeMs(Number(e.target.value));
              }}
              style={{ flex: 1 }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11 }}>
              {Math.round(currentTimeMs)}ms / {activeScene?.durationMs ?? 0}ms
            </span>
          </div>
          <div className="timeline-tracks">
            {activeTracks.length === 0 ? (
              <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>No animation tracks in current scene.</div>
            ) : (
              activeTracks.map((tr) => {
                const dur = activeScene?.durationMs || 1000;
                const playheadPct = Math.min(100, (currentTimeMs / dur) * 100);
                return (
                  <div key={tr.id} className="track-row">
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tr.property}</span>
                    <div className="track-lane">
                      <div className="playhead-line" style={{ left: `${playheadPct}%` }} />
                      {tr.keyframes.map((kf) => (
                        <div
                          key={kf.id}
                          className="kf-dot"
                          title={`${kf.timeMs}ms: ${String(kf.value)}`}
                          style={{ left: `${Math.min(100, (kf.timeMs / dur) * 100)}%` }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <aside className="panel-right">
          <div className="panel-tabs">
            <button className={`panel-tab ${rightTab === 'prompt' ? 'active' : ''}`} onClick={() => setRightTab('prompt')}>AI Prompt</button>
            <button className={`panel-tab ${rightTab === 'inspector' ? 'active' : ''}`} onClick={() => setRightTab('inspector')}>Inspector</button>
          </div>
          <div className="panel-scroll">
            {rightTab === 'prompt' ? renderPromptPanel() : renderInspectorPanel()}
          </div>
        </aside>
      </main>

      {/* Dedicated Mobile Creative Interface (< 768px) */}
      <main className="workspace-mobile">
        <div className="mobile-body">
          {mobileTab === 'stage' && (
            <>
              <div className="viewport-stage" style={{ minHeight: 280 }}>{renderViewport()}</div>
              <div className="timeline-bar">
                <button className="btn btn-sm" onClick={() => setIsPlaying((p) => !p)}>
                  {isPlaying ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={activeScene?.durationMs ?? 3000}
                  value={Math.round(currentTimeMs)}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setCurrentTimeMs(Number(e.target.value));
                  }}
                  style={{ flex: 1 }}
                />
              </div>
            </>
          )}
          {mobileTab === 'prompt' && <div className="panel-scroll">{renderPromptPanel()}</div>}
          {mobileTab === 'inspect' && <div className="panel-scroll">{renderInspectorPanel()}</div>}
          {mobileTab === 'projects' && (
            <div className="panel-scroll">
              <button className="btn btn-primary" style={{ width: '100%', marginBottom: 10 }} onClick={() => void handleCreateProject()}>
                <Plus size={14} /> New Project
              </button>
              {projects.map((p) => (
                <div
                  key={p.id}
                  className={`list-item ${activeProject?.id === p.id ? 'selected' : ''}`}
                  onClick={() => {
                    setActiveProjectId(p.id);
                    if (p.scenes[0]) setActiveSceneId(p.scenes[0].id);
                    setMobileTab('stage');
                  }}
                >
                  <span>{p.name}</span>
                  <span className="badge">{p.scenes.length} scenes</span>
                </div>
              ))}
            </div>
          )}
          {mobileTab === 'export' && <div className="panel-scroll">{renderExportPanel()}</div>}
        </div>
        <nav className="mobile-nav">
          <button className={mobileTab === 'stage' ? 'active' : ''} onClick={() => setMobileTab('stage')}><Layers size={16} />Stage</button>
          <button className={mobileTab === 'prompt' ? 'active' : ''} onClick={() => setMobileTab('prompt')}><Sparkles size={16} />Prompt</button>
          <button className={mobileTab === 'inspect' ? 'active' : ''} onClick={() => setMobileTab('inspect')}><Sliders size={16} />Edit</button>
          <button className={mobileTab === 'projects' ? 'active' : ''} onClick={() => setMobileTab('projects')}><FolderOpen size={16} />Projects</button>
          <button className={mobileTab === 'export' ? 'active' : ''} onClick={() => setMobileTab('export')}><Download size={16} />Export</button>
        </nav>
      </main>

      {/* Export Modal */}
      {showExportModal && (
        <div className="modal-backdrop" onClick={() => setShowExportModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong>Export &amp; Background Jobs — {activeScene?.name}</strong>
              <button className="btn btn-sm" onClick={() => setShowExportModal(false)}>Close</button>
            </div>
            {renderExportPanel()}
          </div>
        </div>
      )}

      {/* Local / Cloud Endpoint Modal */}
      {showConnModal && (
        <div className="modal-backdrop" onClick={() => setShowConnModal(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <strong><Settings size={14} style={{ verticalAlign: 'middle' }} /> Studio Connection (Local / Cloud)</strong>
              <button className="btn btn-sm" onClick={() => setShowConnModal(false)}>Close</button>
            </div>
            <div className="field">
              <label>API Endpoint URL (leave empty for local runtime proxy)</label>
              <input className="input" placeholder="https://your-cloud-studio.fly.dev" value={conn.baseUrl} onChange={(e) => setConn({ ...conn, baseUrl: e.target.value })} />
            </div>
            <div className="field">
              <label>Bearer Token (required for authenticated cloud API)</label>
              <input className="input" type="password" placeholder="STUDIO_CLOUD_TOKEN" value={conn.token} onChange={(e) => setConn({ ...conn, token: e.target.value })} />
            </div>
            <button
              className="btn btn-primary"
              onClick={() => {
                saveConnectionConfig(conn);
                setShowConnModal(false);
                void loadWorkspace(conn);
              }}
            >
              Save &amp; Reconnect
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
