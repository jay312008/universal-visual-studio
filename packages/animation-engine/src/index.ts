import {
  AnimationTrack,
  EasingType,
  Keyframe,
  SceneNode,
  UniversalScene,
} from '@studio/shared-types';
import { createId, nowIso } from '@studio/core';

export function applyEasing(t: number, easing: EasingType): number {
  const x = Math.max(0, Math.min(1, t));
  switch (easing) {
    case 'linear':
      return x;
    case 'ease-in':
      return x * x * x;
    case 'ease-out':
      return 1 - Math.pow(1 - x, 3);
    case 'ease-in-out':
    case 'ease':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'spring':
      return 1 - Math.exp(-6 * x) * Math.cos(10 * x);
    case 'step':
      return x >= 1 ? 1 : 0;
    case 'cubic-bezier':
    default:
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  }
}

export function addKeyframe(
  scene: UniversalScene,
  input: {
    targetNodeId: string;
    property: string;
    timeMs: number;
    value: Keyframe['value'];
    easing?: EasingType;
    stateId?: string;
  }
): { scene: UniversalScene; keyframe: Keyframe; trackId: string } {
  const keyframe: Keyframe = {
    id: createId('kf'),
    timeMs: Math.max(0, input.timeMs),
    value: input.value,
    easing: input.easing ?? 'ease-in-out',
  };

  const upsertIntoTracks = (tracks: AnimationTrack[]): { tracks: AnimationTrack[]; trackId: string } => {
    const idx = tracks.findIndex(
      (t) => t.targetNodeId === input.targetNodeId && t.property === input.property
    );
    if (idx === -1) {
      const track: AnimationTrack = {
        id: createId('trk'),
        targetNodeId: input.targetNodeId,
        property: input.property,
        keyframes: [keyframe],
      };
      return { tracks: [...tracks, track], trackId: track.id };
    }
    const existing = tracks[idx];
    const filtered = existing.keyframes.filter((k) => k.timeMs !== keyframe.timeMs);
    const sorted = [...filtered, keyframe].sort((a, b) => a.timeMs - b.timeMs);
    const updatedTracks = [...tracks];
    updatedTracks[idx] = { ...existing, keyframes: sorted };
    return { tracks: updatedTracks, trackId: existing.id };
  };

  if (input.stateId) {
    let trackId = '';
    const states = scene.animationStates.map((st) => {
      if (st.id !== input.stateId) return st;
      const res = upsertIntoTracks(st.tracks);
      trackId = res.trackId;
      return { ...st, tracks: res.tracks };
    });
    return {
      keyframe,
      trackId,
      scene: { ...scene, animationStates: states, updatedAt: nowIso() },
    };
  }

  const res = upsertIntoTracks(scene.tracks);
  return {
    keyframe,
    trackId: res.trackId,
    scene: { ...scene, tracks: res.tracks, updatedAt: nowIso() },
  };
}

export function modifyKeyframe(
  scene: UniversalScene,
  keyframeId: string,
  patch: Partial<Pick<Keyframe, 'timeMs' | 'value' | 'easing'>>
): UniversalScene {
  const updateTracks = (tracks: AnimationTrack[]) =>
    tracks.map((track) => ({
      ...track,
      keyframes: track.keyframes
        .map((kf) => (kf.id === keyframeId ? { ...kf, ...patch } : kf))
        .sort((a, b) => a.timeMs - b.timeMs),
    }));

  return {
    ...scene,
    tracks: updateTracks(scene.tracks),
    animationStates: scene.animationStates.map((st) => ({
      ...st,
      tracks: updateTracks(st.tracks),
    })),
    updatedAt: nowIso(),
  };
}

export function evaluateTrack(track: AnimationTrack, timeMs: number): Keyframe['value'] | undefined {
  if (track.keyframes.length === 0) return undefined;
  const kfs = [...track.keyframes].sort((a, b) => a.timeMs - b.timeMs);
  if (timeMs <= kfs[0].timeMs) return kfs[0].value;
  if (timeMs >= kfs[kfs.length - 1].timeMs) return kfs[kfs.length - 1].value;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (timeMs >= a.timeMs && timeMs <= b.timeMs) {
      const span = b.timeMs - a.timeMs;
      const rawT = span > 0 ? (timeMs - a.timeMs) / span : 1;
      const easedT = applyEasing(rawT, b.easing ?? 'ease-in-out');
      if (typeof a.value === 'number' && typeof b.value === 'number') {
        return a.value + (b.value - a.value) * easedT;
      }
      return rawT < 0.5 ? a.value : b.value;
    }
  }
  return kfs[kfs.length - 1].value;
}

export interface EvaluatedNodeState {
  nodeId: string;
  transform: SceneNode['transform'];
  opacity: number;
  visible: boolean;
  boneAngles: Record<string, number>;
  overrides: Record<string, Keyframe['value']>;
}

export function getActiveTracks(scene: UniversalScene): { tracks: AnimationTrack[]; durationMs: number; loop: boolean } {
  if (scene.activeStateId) {
    const st = scene.animationStates.find((s) => s.id === scene.activeStateId);
    if (st) {
      return { tracks: [...scene.tracks, ...st.tracks], durationMs: st.durationMs, loop: st.loop };
    }
  }
  return { tracks: scene.tracks, durationMs: scene.durationMs, loop: scene.loop };
}

export function evaluateSceneAt(
  scene: UniversalScene,
  rawTimeMs: number
): Record<string, EvaluatedNodeState> {
  const { tracks, durationMs, loop } = getActiveTracks(scene);
  const timeMs = loop && durationMs > 0 ? ((rawTimeMs % durationMs) + durationMs) % durationMs : Math.min(rawTimeMs, durationMs);

  const states: Record<string, EvaluatedNodeState> = {};
  for (const node of scene.nodes) {
    const boneAngles: Record<string, number> = {};
    if (node.rig) {
      for (const bone of node.rig.bones) {
        boneAngles[bone.id] = bone.angle;
      }
    }
    states[node.id] = {
      nodeId: node.id,
      transform: { ...node.transform },
      opacity: node.opacity,
      visible: node.visible,
      boneAngles,
      overrides: {},
    };
  }

  for (const track of tracks) {
    const target = states[track.targetNodeId];
    if (!target) continue;
    const val = evaluateTrack(track, timeMs);
    if (val === undefined) continue;
    target.overrides[track.property] = val;

    if (track.property.startsWith('transform.') && typeof val === 'number') {
      const key = track.property.slice('transform.'.length) as keyof SceneNode['transform'];
      if (key in target.transform) {
        target.transform[key] = val;
      }
    } else if (track.property === 'opacity' && typeof val === 'number') {
      target.opacity = val;
    } else if (track.property === 'visible' && typeof val === 'boolean') {
      target.visible = val;
    } else if (track.property.startsWith('bone.') && track.property.endsWith('.angle') && typeof val === 'number') {
      const boneId = track.property.slice('bone.'.length, -'.angle'.length);
      target.boneAngles[boneId] = val;
    }
  }

  return states;
}

export function inspectAnimation(scene: UniversalScene) {
  const { tracks, durationMs, loop } = getActiveTracks(scene);
  return {
    sceneId: scene.id,
    sceneName: scene.name,
    engine: scene.engine,
    fps: scene.fps,
    durationMs,
    loop,
    activeStateId: scene.activeStateId ?? null,
    availableStates: scene.animationStates.map((s) => ({
      id: s.id,
      name: s.name,
      durationMs: s.durationMs,
      loop: s.loop,
      trackCount: s.tracks.length,
    })),
    trackCount: tracks.length,
    totalKeyframes: tracks.reduce((sum, t) => sum + t.keyframes.length, 0),
    animatedProperties: tracks.map((t) => ({
      trackId: t.id,
      targetNodeId: t.targetNodeId,
      property: t.property,
      keyframeCount: t.keyframes.length,
    })),
  };
}
