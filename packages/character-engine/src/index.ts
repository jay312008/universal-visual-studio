import {
  AnimationState,
  AnimationTrack,
  Bone,
  ExportResult,
  FacialExpression,
  Rig,
  UniversalScene,
} from '@studio/shared-types';
import { createId, nowIso } from '@studio/core';
import { addNode, createScene } from '@studio/scene-engine';
import { evaluateSceneAt } from '@studio/animation-engine';

export type CharacterStyle = 'cartoon' | 'robot' | 'minimal' | 'mascot';
export type CharacterAction = 'idle' | 'walk' | 'run' | 'jump' | 'wave' | 'dance';

/**
 * Analytic 2-bone Inverse Kinematics solver (law of cosines).
 */
export function solveTwoBoneIK(
  rootX: number,
  rootY: number,
  targetX: number,
  targetY: number,
  len1: number,
  len2: number,
  bendDirection: 1 | -1 = 1
): { angle1Deg: number; angle2Deg: number; reachable: boolean } {
  const dx = targetX - rootX;
  const dy = targetY - rootY;
  const dist = Math.sqrt(dx * dx + dy * dy);
  const maxReach = Math.max(0.001, len1 + len2 - 0.001);
  const minReach = Math.abs(len1 - len2) + 0.001;
  const clampedDist = Math.min(maxReach, Math.max(minReach, dist));

  const baseAngle = Math.atan2(dy, dx);
  const cosA = (len1 * len1 + clampedDist * clampedDist - len2 * len2) / (2 * len1 * clampedDist);
  const cosB = (len1 * len1 + len2 * len2 - clampedDist * clampedDist) / (2 * len1 * len2);
  const angleA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const angleB = Math.acos(Math.max(-1, Math.min(1, cosB)));

  const shoulderRad = baseAngle - bendDirection * angleA;
  const elbowRad = bendDirection * (Math.PI - angleB);

  return {
    angle1Deg: (shoulderRad * 180) / Math.PI,
    angle2Deg: (elbowRad * 180) / Math.PI,
    reachable: dist <= len1 + len2 && dist >= Math.abs(len1 - len2),
  };
}

export function createDefaultExpressions(): FacialExpression[] {
  return [
    { id: 'neutral', name: 'Neutral', eyeOpenLeft: 1, eyeOpenRight: 1, pupilOffsetX: 0, pupilOffsetY: 0, browAngleLeft: 0, browAngleRight: 0, mouthShape: 'neutral', mouthScale: 1 },
    { id: 'smile', name: 'Smile', eyeOpenLeft: 1, eyeOpenRight: 1, pupilOffsetX: 1, pupilOffsetY: 0, browAngleLeft: -5, browAngleRight: 5, mouthShape: 'smile', mouthScale: 1.05 },
    { id: 'surprised', name: 'Surprised', eyeOpenLeft: 1.35, eyeOpenRight: 1.35, pupilOffsetX: 0, pupilOffsetY: 0, browAngleLeft: -14, browAngleRight: 14, mouthShape: 'surprised', mouthScale: 1.15 },
    { id: 'frown', name: 'Frown', eyeOpenLeft: 0.78, eyeOpenRight: 0.78, pupilOffsetX: 0, pupilOffsetY: 1, browAngleLeft: 12, browAngleRight: -12, mouthShape: 'frown', mouthScale: 0.95 },
    { id: 'open', name: 'Excited', eyeOpenLeft: 1.15, eyeOpenRight: 1.15, pupilOffsetX: 1, pupilOffsetY: -1, browAngleLeft: -10, browAngleRight: 10, mouthShape: 'open', mouthScale: 1.15 },
  ];
}

export function createHumanoidRig(): Rig {
  const bones: Bone[] = [
    { id: 'hips', name: 'Hips', parentId: null, x: 0, y: 0, length: 20, angle: 0, attachedNodeIds: [] },
    { id: 'torso', name: 'Torso', parentId: 'hips', x: 0, y: -4, length: 62, angle: 6, attachedNodeIds: [] },
    { id: 'head', name: 'Head', parentId: 'torso', x: 0, y: -62, length: 48, angle: -4, attachedNodeIds: [] },
    { id: 'leftUpperArm', name: 'Back Upper Arm', parentId: 'torso', x: -2, y: -50, length: 30, angle: 16, attachedNodeIds: [] },
    { id: 'leftForearm', name: 'Back Forearm', parentId: 'leftUpperArm', x: 0, y: 30, length: 28, angle: -24, attachedNodeIds: [] },
    { id: 'rightUpperArm', name: 'Front Upper Arm', parentId: 'torso', x: 2, y: -50, length: 30, angle: -18, attachedNodeIds: [] },
    { id: 'rightForearm', name: 'Front Forearm', parentId: 'rightUpperArm', x: 0, y: 30, length: 28, angle: -30, attachedNodeIds: [] },
    { id: 'leftThigh', name: 'Back Thigh', parentId: 'hips', x: -3, y: 4, length: 38, angle: 20, attachedNodeIds: [] },
    { id: 'leftShin', name: 'Back Shin', parentId: 'leftThigh', x: 0, y: 38, length: 38, angle: 18, attachedNodeIds: [] },
    { id: 'rightThigh', name: 'Front Thigh', parentId: 'hips', x: 3, y: 4, length: 38, angle: -26, attachedNodeIds: [] },
    { id: 'rightShin', name: 'Front Shin', parentId: 'rightThigh', x: 0, y: 38, length: 38, angle: 8, attachedNodeIds: [] },
  ];

  return {
    id: createId('rig'),
    bones,
    ikChains: [
      { id: 'ik_left_leg', name: 'Back Leg IK', boneIds: ['leftThigh', 'leftShin'], targetX: -20, targetY: 76, iterations: 6 },
      { id: 'ik_right_leg', name: 'Front Leg IK', boneIds: ['rightThigh', 'rightShin'], targetX: 20, targetY: 76, iterations: 6 },
    ],
    expressions: createDefaultExpressions(),
    activeExpression: 'smile',
  };
}

function makeTrack(
  nodeId: string,
  property: string,
  frames: Array<[number, number]>
): AnimationTrack {
  return {
    id: createId('trk'),
    targetNodeId: nodeId,
    property,
    keyframes: frames.map(([timeMs, value]) => ({
      id: createId('kf'),
      timeMs,
      value,
      easing: 'ease-in-out',
    })),
  };
}

/**
 * Anatomically accurate side-profile animation cycles.
 * Coordinate convention (facing right +X, down +Y):
 * - Negative angle swings limb FORWARD (+X)
 * - Positive angle swings limb BACKWARD (-X)
 * - Knee bend is ALWAYS positive (shin bends backward)
 * - Elbow bend is ALWAYS negative (forearm bends forward)
 */
export function buildCharacterAnimationState(
  characterNodeId: string,
  action: CharacterAction,
  baseY = 250
): AnimationState {
  switch (action) {
    case 'walk': {
      // Mathematically grounded 8-pose Richard Williams walk cycle (920ms full 2-step stride)
      // Stance foot stays on groundY=334; hips drop on Contact/Down and rise cleanly on Passing/Up
      const d = 920;
      const t = (frac: number) => Math.round(d * frac);
      return {
        id: 'state_walk',
        name: 'walk',
        durationMs: d,
        loop: true,
        tracks: [
          // Ground-locked hip height: lowest on Down (+7px), highest on Passing/Up (+3px / +4px)
          makeTrack(characterNodeId, 'transform.y', [
            [t(0), baseY + 9],
            [t(0.125), baseY + 7],
            [t(0.25), baseY + 3],
            [t(0.375), baseY + 4],
            [t(0.5), baseY + 9],
            [t(0.625), baseY + 7],
            [t(0.75), baseY + 3],
            [t(0.875), baseY + 4],
            [t(1), baseY + 9],
          ]),
          // Subtle forward torso lean + bounce
          makeTrack(characterNodeId, 'bone.torso.angle', [
            [t(0), 6], [t(0.125), 9], [t(0.25), 5], [t(0.375), 4],
            [t(0.5), 6], [t(0.625), 9], [t(0.75), 5], [t(0.875), 4], [t(1), 6],
          ]),
          // Head counter-balances torso
          makeTrack(characterNodeId, 'bone.head.angle', [
            [t(0), -4], [t(0.125), -2], [t(0.375), -7], [t(0.5), -4], [t(0.625), -2], [t(0.875), -7], [t(1), -4],
          ]),
          // Front Leg (Right): Contact(-28/8) -> Down(-24/36) -> Passing(2/4) -> Push-off(24/10) -> Lift(14/58) -> SwingPass(-24/72) -> Reach(-34/16)
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [
            [t(0), -28], [t(0.125), -24], [t(0.25), 2], [t(0.375), 24],
            [t(0.5), 26], [t(0.625), 10], [t(0.75), -24], [t(0.875), -34], [t(1), -28],
          ]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [
            [t(0), 8], [t(0.125), 36], [t(0.25), 4], [t(0.375), 10],
            [t(0.5), 34], [t(0.625), 68], [t(0.75), 72], [t(0.875), 16], [t(1), 8],
          ]),
          // Back Leg (Left): exact 50% phase offset from Right Leg
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [
            [t(0), 26], [t(0.125), 10], [t(0.25), -24], [t(0.375), -34],
            [t(0.5), -28], [t(0.625), -24], [t(0.75), 2], [t(0.875), 24], [t(1), 26],
          ]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [
            [t(0), 34], [t(0.125), 68], [t(0.25), 72], [t(0.375), 16],
            [t(0.5), 8], [t(0.625), 36], [t(0.75), 4], [t(0.875), 10], [t(1), 34],
          ]),
          // Energetic contralateral arm swing so both arms read clearly in silhouette
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [
            [t(0), 34], [t(0.25), 4], [t(0.5), -34], [t(0.75), -4], [t(1), 34],
          ]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [
            [t(0), -14], [t(0.25), -28], [t(0.5), -52], [t(0.75), -24], [t(1), -14],
          ]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [
            [t(0), -34], [t(0.25), -4], [t(0.5), 34], [t(0.75), 4], [t(1), -34],
          ]),
          makeTrack(characterNodeId, 'bone.leftForearm.angle', [
            [t(0), -52], [t(0.25), -24], [t(0.5), -14], [t(0.75), -28], [t(1), -52],
          ]),
        ],
        transitions: [{ toStateId: 'state_idle', trigger: 'stop', blendMs: 180 }],
      };
    }
    case 'run': {
      const d = 600;
      const t = (frac: number) => Math.round(d * frac);
      return {
        id: 'state_run',
        name: 'run',
        durationMs: d,
        loop: true,
        tracks: [
          makeTrack(characterNodeId, 'transform.y', [
            [t(0), baseY + 6], [t(0.25), baseY - 14], [t(0.5), baseY + 6], [t(0.75), baseY - 14], [t(1), baseY + 6],
          ]),
          makeTrack(characterNodeId, 'bone.torso.angle', [[t(0), 16], [t(0.5), 18], [t(1), 16]]),
          makeTrack(characterNodeId, 'bone.head.angle', [[t(0), -12], [t(0.5), -14], [t(1), -12]]),
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [[t(0), -44], [t(0.25), 14], [t(0.5), 42], [t(0.75), -28], [t(1), -44]]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [[t(0), 22], [t(0.25), 28], [t(0.5), 68], [t(0.75), 78], [t(1), 22]]),
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [[t(0), 42], [t(0.25), -28], [t(0.5), -44], [t(0.75), 14], [t(1), 42]]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [[t(0), 68], [t(0.25), 78], [t(0.5), 22], [t(0.75), 28], [t(1), 68]]),
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [[t(0), 42], [t(0.5), -44], [t(1), 42]]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [[t(0), -65], [t(0.5), -85], [t(1), -65]]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [[t(0), -44], [t(0.5), 42], [t(1), -44]]),
          makeTrack(characterNodeId, 'bone.leftForearm.angle', [[t(0), -85], [t(0.5), -65], [t(1), -85]]),
        ],
        transitions: [{ toStateId: 'state_walk', trigger: 'slow', blendMs: 150 }],
      };
    }
    case 'jump': {
      const d = 960;
      return {
        id: 'state_jump',
        name: 'jump',
        durationMs: d,
        loop: true,
        tracks: [
          makeTrack(characterNodeId, 'transform.y', [[0, baseY], [200, baseY + 18], [480, baseY - 64], [780, baseY + 12], [960, baseY]]),
          makeTrack(characterNodeId, 'bone.torso.angle', [[0, 4], [200, 14], [480, -4], [780, 10], [960, 4]]),
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [[0, 10], [200, 35], [480, -135], [960, 10]]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [[0, -20], [480, -25], [960, -20]]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [[0, -10], [200, 28], [480, -125], [960, -10]]),
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [[0, -6], [200, -34], [480, -28], [960, -6]]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [[0, 10], [200, 56], [480, 48], [960, 10]]),
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [[0, 6], [200, -26], [480, -12], [960, 6]]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [[0, 10], [200, 52], [480, 44], [960, 10]]),
        ],
        transitions: [{ toStateId: 'state_idle', trigger: 'land', blendMs: 120 }],
      };
    }
    case 'wave': {
      const d = 1200;
      return {
        id: 'state_wave',
        name: 'wave',
        durationMs: d,
        loop: true,
        tracks: [
          makeTrack(characterNodeId, 'transform.y', [[0, baseY], [600, baseY - 3], [1200, baseY]]),
          makeTrack(characterNodeId, 'bone.torso.angle', [[0, 2], [600, -3], [1200, 2]]),
          makeTrack(characterNodeId, 'bone.head.angle', [[0, -4], [600, 4], [1200, -4]]),
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [[0, -125], [300, -142], [600, -118], [900, -142], [1200, -125]]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [[0, -30], [300, -12], [600, -42], [900, -12], [1200, -30]]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [[0, 8], [600, 12], [1200, 8]]),
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [[0, -6], [1200, -6]]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [[0, 8], [1200, 8]]),
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [[0, 6], [1200, 6]]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [[0, 6], [1200, 6]]),
        ],
        transitions: [{ toStateId: 'state_idle', trigger: 'finish', blendMs: 200 }],
      };
    }
    case 'dance': {
      const d = 1200;
      return {
        id: 'state_dance',
        name: 'dance',
        durationMs: d,
        loop: true,
        tracks: [
          makeTrack(characterNodeId, 'transform.y', [[0, baseY], [300, baseY - 12], [600, baseY + 6], [900, baseY - 12], [1200, baseY]]),
          makeTrack(characterNodeId, 'bone.torso.angle', [[0, -6], [300, 8], [600, -6], [900, 8], [1200, -6]]),
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [[0, -110], [600, -35], [1200, -110]]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [[0, -55], [600, -25], [1200, -55]]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [[0, -35], [600, -110], [1200, -35]]),
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [[0, -18], [600, 12], [1200, -18]]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [[0, 26], [600, 10], [1200, 26]]),
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [[0, 12], [600, -18], [1200, 12]]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [[0, 10], [600, 26], [1200, 10]]),
        ],
        transitions: [{ toStateId: 'state_idle', trigger: 'stop', blendMs: 200 }],
      };
    }
    case 'idle':
    default: {
      const d = 2200;
      return {
        id: 'state_idle',
        name: 'idle',
        durationMs: d,
        loop: true,
        tracks: [
          makeTrack(characterNodeId, 'transform.y', [[0, baseY], [1100, baseY - 4], [2200, baseY]]),
          makeTrack(characterNodeId, 'bone.torso.angle', [[0, 2], [1100, 4], [2200, 2]]),
          makeTrack(characterNodeId, 'bone.head.angle', [[0, -2], [1100, 2], [2200, -2]]),
          makeTrack(characterNodeId, 'bone.rightUpperArm.angle', [[0, 6], [1100, 11], [2200, 6]]),
          makeTrack(characterNodeId, 'bone.rightForearm.angle', [[0, -18], [1100, -22], [2200, -18]]),
          makeTrack(characterNodeId, 'bone.leftUpperArm.angle', [[0, -4], [1100, 2], [2200, -4]]),
          makeTrack(characterNodeId, 'bone.rightThigh.angle', [[0, -6], [2200, -6]]),
          makeTrack(characterNodeId, 'bone.rightShin.angle', [[0, 8], [2200, 8]]),
          makeTrack(characterNodeId, 'bone.leftThigh.angle', [[0, 6], [2200, 6]]),
          makeTrack(characterNodeId, 'bone.leftShin.angle', [[0, 6], [2200, 6]]),
        ],
        transitions: [{ toStateId: 'state_walk', trigger: 'move', blendMs: 150 }],
      };
    }
  }
}

export function createCharacterScene(options: {
  name: string;
  style?: CharacterStyle;
  primaryColor?: string;
  accentColor?: string;
  animations?: CharacterAction[];
  activeAnimation?: CharacterAction;
  expression?: FacialExpression['mouthShape'];
}): UniversalScene {
  const style = options.style ?? 'cartoon';
  const primaryColor = options.primaryColor ?? (style === 'robot' ? '#38bdf8' : '#3b82f6');
  const accentColor = options.accentColor ?? (style === 'robot' ? '#fbbf24' : '#f97316');
  const actions: CharacterAction[] = options.animations?.length ? options.animations : ['idle', 'walk'];
  const activeAction = options.activeAnimation ?? (actions.includes('walk') ? 'walk' : actions[0]);

  let scene = createScene({
    name: `${options.name} — Character Animation`,
    engine: 'character-2d',
    description: `Editable side-profile rigged 2D ${style} character with anatomically locked skeletal animation states (${actions.join(', ')})`,
    width: 600,
    height: 400,
    fps: 60,
    durationMs: 960,
    loop: true,
    backgroundColor: '#0f172a',
  });

  const rig = createHumanoidRig();
  if (options.expression) {
    rig.activeExpression = options.expression;
  }

  const baseY = 248;
  const charRes = addNode(scene, {
    name: options.name,
    type: 'character',
    transform: {
      x: 300,
      y: baseY,
      z: 0,
      rotation: 0,
      rotationX: 0,
      rotationY: 0,
      rotationZ: 0,
      scaleX: 1,
      scaleY: 1,
      scaleZ: 1,
      skewX: 0,
      skewY: 0,
      anchorX: 0,
      anchorY: 0,
    },
    style: {
      fill: primaryColor,
      stroke: accentColor,
      strokeWidth: 3,
    },
    rig,
    metadata: {
      characterStyle: style,
      primaryColor,
      accentColor,
      skinColor: style === 'robot' ? '#cbd5e1' : '#fcd5b5',
      pantsColor: '#1e293b',
      hairColor: '#312e81',
    },
  });
  scene = charRes.scene;

  const states = actions.map((act) => buildCharacterAnimationState(charRes.node.id, act, baseY));
  const activeState = states.find((s) => s.name === activeAction) ?? states[0];

  scene = {
    ...scene,
    animationStates: states,
    activeStateId: activeState.id,
    durationMs: activeState.durationMs,
    updatedAt: nowIso(),
  };

  return scene;
}

export function setCharacterExpression(
  scene: UniversalScene,
  characterNodeId: string,
  expressionId: string
): UniversalScene {
  return {
    ...scene,
    nodes: scene.nodes.map((node) => {
      if (node.id !== characterNodeId || !node.rig) return node;
      return {
        ...node,
        rig: {
          ...node.rig,
          activeExpression: expressionId,
        },
      };
    }),
    updatedAt: nowIso(),
  };
}

/**
 * Renders a crisp side-profile 3/4 character frame at timestamp `timeMs`.
 * Every joint is anchored via nested SVG `<g transform="translate(px,py)">` + `<g transform="rotate(deg)">`
 * so limbs stay 100% locked at hips, knees, shoulders, elbows, and neck.
 */
export function renderCharacterSvgFrame(
  scene: UniversalScene,
  timeMs = 0
): string {
  const evaluated = evaluateSceneAt(scene, timeMs);
  const charNode = scene.nodes.find((n) => n.type === 'character');
  if (!charNode) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}"></svg>`;
  }

  const state = evaluated[charNode.id];
  const tr = state?.transform ?? charNode.transform;
  const angles = state?.boneAngles ?? {};
  const style = (charNode.metadata.characterStyle as CharacterStyle) ?? 'cartoon';
  const primary = (charNode.metadata.primaryColor as string) ?? '#3b82f6';
  const accent = (charNode.metadata.accentColor as string) ?? '#f97316';
  const skin = (charNode.metadata.skinColor as string) ?? '#fcd5b5';
  const hair = (charNode.metadata.hairColor as string) ?? '#312e81';
  const exprId = charNode.rig?.activeExpression ?? 'smile';
  const expr =
    charNode.rig?.expressions.find((e) => e.id === exprId || e.mouthShape === exprId) ??
    createDefaultExpressions()[1];

  const a = (boneId: string) => (angles[boneId] ?? 0).toFixed(2);
  const phase = scene.durationMs > 0 ? ((timeMs % scene.durationMs) / scene.durationMs) : 0;
  const groundOffset = (phase * 80).toFixed(1);
  const shadowScale = (1 - Math.max(0, (charNode.transform.y - tr.y) * 0.012)).toFixed(2);

  const eyeRy = (5.2 * expr.eyeOpenRight).toFixed(2);
  const mouthMarkup =
    expr.mouthShape === 'smile'
      ? `<path d="M 10 -14 Q 17 -8 24 -13" fill="none" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round" />`
      : expr.mouthShape === 'surprised'
        ? `<ellipse cx="18" cy="-12" rx="4.5" ry="6" fill="#1e293b" />`
        : expr.mouthShape === 'frown'
          ? `<path d="M 11 -10 Q 17 -16 23 -11" fill="none" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round" />`
          : expr.mouthShape === 'open'
            ? `<path d="M 10 -14 Q 18 -4 25 -14 Z" fill="#1e293b" />`
            : `<line x1="12" y1="-12" x2="23" y2="-12" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round" />`;

  const headSvg =
    style === 'robot'
      ? `<rect x="-22" y="-54" width="48" height="48" rx="12" fill="${skin}" stroke="#0f172a" stroke-width="3" />
         <line x1="0" y1="-54" x2="0" y2="-68" stroke="#0f172a" stroke-width="3" />
         <circle cx="0" cy="-71" r="5.5" fill="${accent}" stroke="#0f172a" stroke-width="2" />
         <rect x="4" y="-40" width="22" height="14" rx="5" fill="#0f172a" />
         <circle cx="17" cy="-33" r="3.5" fill="#38bdf8" />`
      : `<!-- Neck -->
         <rect x="-6" y="-8" width="12" height="14" rx="5" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
         <!-- Head base (3/4 profile facing right) -->
         <circle cx="2" cy="-29" r="27" fill="${skin}" stroke="#0f172a" stroke-width="3" />
         <!-- Hair cap + front tuft -->
         <path d="M -25 -32 C -26 -58, 12 -64, 26 -44 C 14 -48, 0 -46, -12 -38 C -14 -28, -16 -22, -22 -20 Z" fill="${hair}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round" />
         <!-- Ear -->
         <circle cx="-13" cy="-26" r="6" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
         <!-- Cheek blush -->
         <ellipse cx="14" cy="-20" rx="5" ry="3" fill="#fb7185" opacity="0.45" />
         <!-- Eye -->
         <ellipse cx="16" cy="-31" rx="4.2" ry="${eyeRy}" fill="#0f172a" />
         <circle cx="17.5" cy="-32.5" r="1.6" fill="#ffffff" />
         <!-- Eyebrow -->
         <path d="M 10 -41 Q 16 -44 22 -41" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" />
         ${mouthMarkup}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" role="img" aria-label="${charNode.name}">
  <defs>
    <linearGradient id="bgSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
  </defs>
  <rect width="${scene.width}" height="${scene.height}" fill="url(#bgSky)" />
  <!-- Ground plane -->
  <rect x="0" y="330" width="${scene.width}" height="70" fill="#111827" />
  <line x1="0" y1="330" x2="${scene.width}" y2="330" stroke="#334155" stroke-width="2.5" />
  <line x1="0" y1="348" x2="${scene.width}" y2="348" stroke="#1e293b" stroke-width="3" stroke-dasharray="28 24" stroke-dashoffset="${groundOffset}" />
  <!-- Grounded shadow -->
  <ellipse cx="${tr.x.toFixed(1)}" cy="332" rx="${(44 * Number(shadowScale)).toFixed(1)}" ry="9" fill="rgba(0,0,0,0.45)" />

  <!-- Character Root (Hip Pivot) -->
  <g transform="translate(${tr.x.toFixed(2)}, ${tr.y.toFixed(2)}) scale(${tr.scaleX}, ${tr.scaleY})">

    <!-- BACK ARM (behind torso, slightly darker) -->
    <g transform="translate(0, -4) rotate(${a('torso')})">
      <g transform="translate(-3, -50) rotate(${a('leftUpperArm')})">
        <rect x="-7" y="-4" width="14" height="34" rx="7" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.5" />
        <g transform="translate(0, 28) rotate(${a('leftForearm')})">
          <rect x="-6" y="-4" width="12" height="30" rx="6" fill="#eab694" stroke="#0f172a" stroke-width="2.5" />
          <circle cx="1" cy="25" r="6.5" fill="#eab694" stroke="#0f172a" stroke-width="2.5" />
        </g>
      </g>
    </g>

    <!-- BACK LEG (Left) -->
    <g transform="translate(-3, 4) rotate(${a('leftThigh')})">
      <rect x="-9" y="-5" width="18" height="44" rx="9" fill="#1e293b" stroke="#0f172a" stroke-width="2.5" />
      <g transform="translate(0, 36) rotate(${a('leftShin')})">
        <rect x="-7.5" y="-5" width="15" height="42" rx="7.5" fill="#0f172a" stroke="#020617" stroke-width="2.5" />
        <!-- Back Sneaker -->
        <path d="M -8 33 L 16 33 C 22 33 24 38 22 42 L -9 42 C -11 42 -11 33 -8 33 Z" fill="#c2410c" stroke="#0f172a" stroke-width="2.5" />
        <line x1="-9" y1="40" x2="22" y2="40" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round" />
      </g>
    </g>

    <!-- TORSO & HEAD -->
    <g transform="translate(0, -4) rotate(${a('torso')})">
      <!-- Backpack -->
      <rect x="-26" y="-54" width="16" height="38" rx="7" fill="${accent}" stroke="#0f172a" stroke-width="2.5" />
      <!-- Jacket / Torso -->
      <rect x="-17" y="-62" width="36" height="66" rx="16" fill="${primary}" stroke="#0f172a" stroke-width="3" />
      <!-- Jacket stripe & collar -->
      <path d="M -14 -14 L 16 -14" stroke="#93c5fd" stroke-width="3" stroke-linecap="round" />
      <!-- Head (locked to neck pivot) -->
      <g transform="translate(1, -62) rotate(${a('head')})">
        ${headSvg}
      </g>
    </g>

    <!-- FRONT LEG (Right) -->
    <g transform="translate(3, 4) rotate(${a('rightThigh')})">
      <rect x="-9" y="-5" width="18" height="44" rx="9" fill="#334155" stroke="#0f172a" stroke-width="2.5" />
      <g transform="translate(0, 36) rotate(${a('rightShin')})">
        <rect x="-7.5" y="-5" width="15" height="42" rx="7.5" fill="#1e293b" stroke="#0f172a" stroke-width="2.5" />
        <!-- Front Sneaker -->
        <path d="M -8 33 L 17 33 C 23 33 25 38 23 42 L -9 42 C -11 42 -11 33 -8 33 Z" fill="${accent}" stroke="#0f172a" stroke-width="2.5" />
        <line x1="-9" y1="40" x2="23" y2="40" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />
      </g>
    </g>

    <!-- FRONT ARM (Right, in front of torso) -->
    <g transform="translate(0, -4) rotate(${a('torso')})">
      <g transform="translate(3, -50) rotate(${a('rightUpperArm')})">
        <rect x="-7" y="-4" width="14" height="34" rx="7" fill="#60a5fa" stroke="#0f172a" stroke-width="2.5" />
        <g transform="translate(0, 28) rotate(${a('rightForearm')})">
          <rect x="-6" y="-4" width="12" height="30" rx="6" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
          <circle cx="1" cy="25" r="6.5" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
        </g>
      </g>
    </g>

  </g>
</svg>`;
}

/**
 * Generates a standalone 60fps CSS-animated SVG where every joint uses a static
 * `<g transform="translate(px, py)">` parent and a `transform-origin: 0 0` rotating child
 * so joints NEVER detach.
 */
export function renderCharacterAnimatedCssSvg(scene: UniversalScene): string {
  const charNode = scene.nodes.find((n) => n.type === 'character');
  if (!charNode) return renderCharacterSvgFrame(scene, 0);

  const activeState = scene.animationStates.find((s) => s.id === scene.activeStateId) ?? scene.animationStates[0];
  const durationMs = activeState?.durationMs ?? scene.durationMs;
  const tracks = activeState?.tracks ?? scene.tracks;

  const cssRules: string[] = [];
  const makeBoneKeyframes = (prop: string, cls: string) => {
    const tr = tracks.find((x) => x.property === prop);
    if (!tr || tr.keyframes.length === 0) return;
    const frames = tr.keyframes
      .map((kf) => {
        const pct = ((kf.timeMs / durationMs) * 100).toFixed(2);
        if (prop === 'transform.y') {
          const dy = Number(kf.value) - charNode.transform.y;
          return `  ${pct}% { transform: translateY(${dy.toFixed(2)}px); }`;
        }
        return `  ${pct}% { transform: rotate(${Number(kf.value).toFixed(2)}deg); }`;
      })
      .join('\n');
    cssRules.push(`@keyframes kf_${cls} {\n${frames}\n}`);
    cssRules.push(`.${cls} { transform-origin: 0px 0px; animation: kf_${cls} ${durationMs}ms linear infinite; }`);
  };

  makeBoneKeyframes('transform.y', 'anim-root-bob');
  makeBoneKeyframes('bone.torso.angle', 'anim-torso');
  makeBoneKeyframes('bone.head.angle', 'anim-head');
  makeBoneKeyframes('bone.leftThigh.angle', 'anim-l-thigh');
  makeBoneKeyframes('bone.leftShin.angle', 'anim-l-shin');
  makeBoneKeyframes('bone.rightThigh.angle', 'anim-r-thigh');
  makeBoneKeyframes('bone.rightShin.angle', 'anim-r-shin');
  makeBoneKeyframes('bone.leftUpperArm.angle', 'anim-l-arm');
  makeBoneKeyframes('bone.leftForearm.angle', 'anim-l-forearm');
  makeBoneKeyframes('bone.rightUpperArm.angle', 'anim-r-arm');
  makeBoneKeyframes('bone.rightForearm.angle', 'anim-r-forearm');

  const primary = (charNode.metadata.primaryColor as string) ?? '#3b82f6';
  const accent = (charNode.metadata.accentColor as string) ?? '#f97316';
  const skin = (charNode.metadata.skinColor as string) ?? '#fcd5b5';
  const hair = (charNode.metadata.hairColor as string) ?? '#312e81';
  const cx = charNode.transform.x;
  const cy = charNode.transform.y;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${scene.width} ${scene.height}" width="${scene.width}" height="${scene.height}" role="img" aria-label="${charNode.name} (${activeState?.name ?? 'walk'})">
  <defs>
    <linearGradient id="bgSky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="100%" stop-color="#1e293b" />
    </linearGradient>
  </defs>
  <style>
    ${cssRules.join('\n    ')}
    @keyframes kf_ground { 0% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 104; } }
    .anim-ground { animation: kf_ground ${durationMs}ms linear infinite; }
    @keyframes kf_blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(0.1); } }
    .anim-eye { transform-origin: 16px -31px; animation: kf_blink 3.6s ease-in-out infinite; }
  </style>
  <rect width="${scene.width}" height="${scene.height}" fill="url(#bgSky)" />
  <rect x="0" y="330" width="${scene.width}" height="70" fill="#111827" />
  <line x1="0" y1="330" x2="${scene.width}" y2="330" stroke="#334155" stroke-width="2.5" />
  <line class="anim-ground" x1="0" y1="348" x2="${scene.width}" y2="348" stroke="#334155" stroke-width="3" stroke-dasharray="28 24" />
  <ellipse cx="${cx}" cy="332" rx="44" ry="9" fill="rgba(0,0,0,0.45)" />

  <!-- Static Root Position -->
  <g transform="translate(${cx}, ${cy})">
    <!-- Animated Vertical Hip Bounce -->
    <g class="anim-root-bob">

      <!-- BACK ARM -->
      <g transform="translate(0, -4)">
        <g class="anim-torso">
          <g transform="translate(-3, -50)">
            <g class="anim-l-arm">
              <rect x="-7" y="-4" width="14" height="34" rx="7" fill="#1d4ed8" stroke="#0f172a" stroke-width="2.5" />
              <g transform="translate(0, 28)">
                <g class="anim-l-forearm">
                  <rect x="-6" y="-4" width="12" height="30" rx="6" fill="#eab694" stroke="#0f172a" stroke-width="2.5" />
                  <circle cx="1" cy="25" r="6.5" fill="#eab694" stroke="#0f172a" stroke-width="2.5" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

      <!-- BACK LEG -->
      <g transform="translate(-3, 4)">
        <g class="anim-l-thigh">
          <rect x="-9" y="-5" width="18" height="44" rx="9" fill="#1e293b" stroke="#0f172a" stroke-width="2.5" />
          <g transform="translate(0, 36)">
            <g class="anim-l-shin">
              <rect x="-7.5" y="-5" width="15" height="42" rx="7.5" fill="#0f172a" stroke="#020617" stroke-width="2.5" />
              <path d="M -8 33 L 16 33 C 22 33 24 38 22 42 L -9 42 C -11 42 -11 33 -8 33 Z" fill="#c2410c" stroke="#0f172a" stroke-width="2.5" />
              <line x1="-9" y1="40" x2="22" y2="40" stroke="#f8fafc" stroke-width="2.5" stroke-linecap="round" />
            </g>
          </g>
        </g>
      </g>

      <!-- TORSO & HEAD -->
      <g transform="translate(0, -4)">
        <g class="anim-torso">
          <rect x="-26" y="-54" width="16" height="38" rx="7" fill="${accent}" stroke="#0f172a" stroke-width="2.5" />
          <rect x="-17" y="-62" width="36" height="66" rx="16" fill="${primary}" stroke="#0f172a" stroke-width="3" />
          <path d="M -14 -14 L 16 -14" stroke="#93c5fd" stroke-width="3" stroke-linecap="round" />
          <g transform="translate(1, -62)">
            <g class="anim-head">
              <rect x="-6" y="-8" width="12" height="14" rx="5" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
              <circle cx="2" cy="-29" r="27" fill="${skin}" stroke="#0f172a" stroke-width="3" />
              <path d="M -25 -32 C -26 -58, 12 -64, 26 -44 C 14 -48, 0 -46, -12 -38 C -14 -28, -16 -22, -22 -20 Z" fill="${hair}" stroke="#0f172a" stroke-width="2.5" stroke-linejoin="round" />
              <circle cx="-13" cy="-26" r="6" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
              <ellipse cx="14" cy="-20" rx="5" ry="3" fill="#fb7185" opacity="0.45" />
              <g class="anim-eye">
                <ellipse cx="16" cy="-31" rx="4.2" ry="5.2" fill="#0f172a" />
                <circle cx="17.5" cy="-32.5" r="1.6" fill="#ffffff" />
              </g>
              <path d="M 10 -41 Q 16 -44 22 -41" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round" />
              <path d="M 10 -14 Q 17 -8 24 -13" fill="none" stroke="#1e293b" stroke-width="2.5" stroke-linecap="round" />
            </g>
          </g>
        </g>
      </g>

      <!-- FRONT LEG -->
      <g transform="translate(3, 4)">
        <g class="anim-r-thigh">
          <rect x="-9" y="-5" width="18" height="44" rx="9" fill="#334155" stroke="#0f172a" stroke-width="2.5" />
          <g transform="translate(0, 36)">
            <g class="anim-r-shin">
              <rect x="-7.5" y="-5" width="15" height="42" rx="7.5" fill="#1e293b" stroke="#0f172a" stroke-width="2.5" />
              <path d="M -8 33 L 17 33 C 23 33 25 38 23 42 L -9 42 C -11 42 -11 33 -8 33 Z" fill="${accent}" stroke="#0f172a" stroke-width="2.5" />
              <line x1="-9" y1="40" x2="23" y2="40" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" />
            </g>
          </g>
        </g>
      </g>

      <!-- FRONT ARM -->
      <g transform="translate(0, -4)">
        <g class="anim-torso">
          <g transform="translate(3, -50)">
            <g class="anim-r-arm">
              <rect x="-7" y="-4" width="14" height="34" rx="7" fill="#60a5fa" stroke="#0f172a" stroke-width="2.5" />
              <g transform="translate(0, 28)">
                <g class="anim-r-forearm">
                  <rect x="-6" y="-4" width="12" height="30" rx="6" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
                  <circle cx="1" cy="25" r="6.5" fill="${skin}" stroke="#0f172a" stroke-width="2.5" />
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

    </g>
  </g>
</svg>`;
}

export function exportCharacterScene(
  scene: UniversalScene,
  format: 'svg-animated' | 'react-tsx' | 'studio-json' | 'html'
): ExportResult {
  const charNode = scene.nodes.find((n) => n.type === 'character');
  const slug = (charNode?.name ?? scene.name).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const activeState = scene.animationStates.find((s) => s.id === scene.activeStateId) ?? scene.animationStates[0];

  if (format === 'studio-json') {
    return {
      success: true,
      format: 'studio-json',
      files: [
        {
          filename: `${slug}.character.json`,
          mimeType: 'application/json',
          content: JSON.stringify({ scene, rig: charNode?.rig, animationStates: scene.animationStates }, null, 2),
          encoding: 'utf-8',
        },
      ],
      warnings: [],
      limitations: [],
      metadata: { stateCount: scene.animationStates.length, boneCount: charNode?.rig?.bones.length ?? 0 },
    };
  }

  const animatedSvg = renderCharacterAnimatedCssSvg(scene);

  if (format === 'react-tsx') {
    const compName = (charNode?.name ?? 'AnimatedCharacter').replace(/[^a-zA-Z0-9]/g, '') || 'AnimatedCharacter';
    const tsx = `import React from 'react';

export interface ${compName}Props {
  className?: string;
  width?: number;
  height?: number;
}

export const ${compName}: React.FC<${compName}Props> = ({ className, width = ${scene.width}, height = ${scene.height} }) => (
  <div
    className={className}
    style={{ width, height, display: 'inline-block' }}
    dangerouslySetInnerHTML={{ __html: ${JSON.stringify(animatedSvg)} }}
  />
);

export default ${compName};
`;
    return {
      success: true,
      format: 'react-tsx',
      files: [
        { filename: `${compName}.tsx`, mimeType: 'text/typescript', content: tsx, encoding: 'utf-8' },
        { filename: `${slug}.character.json`, mimeType: 'application/json', content: JSON.stringify(scene, null, 2), encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { componentName: compName, activeState: activeState?.name },
    };
  }

  if (format === 'html') {
    const html = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8" /><title>${scene.name}</title></head>
<body style="margin:0;background:#0b1120;display:grid;place-items:center;min-height:100vh;">
${animatedSvg}
</body>
</html>`;
    return {
      success: true,
      format: 'html',
      files: [
        { filename: `${slug}.html`, mimeType: 'text/html', content: html, encoding: 'utf-8' },
        { filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: animatedSvg, encoding: 'utf-8' },
      ],
      warnings: [],
      limitations: [],
      metadata: { activeState: activeState?.name },
    };
  }

  return {
    success: true,
    format: 'svg-animated',
    files: [
      { filename: `${slug}.svg`, mimeType: 'image/svg+xml', content: animatedSvg, encoding: 'utf-8' },
      { filename: `${slug}.character.json`, mimeType: 'application/json', content: JSON.stringify(scene, null, 2), encoding: 'utf-8' },
    ],
    warnings: [],
    limitations: [],
    metadata: { activeState: activeState?.name, boneCount: charNode?.rig?.bones.length ?? 0 },
  };
}
