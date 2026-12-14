---
name: pro-svg-and-2d-animation
description: Master guide for creating studio-grade SVG and 2D/3D animations — covering the planned modular parts-sheet puppet method (with every engineering decision and pitfall explained), all 7 professional SVG animation archetypes, and when to choose Canvas 2D, Three.js 3D, or CSS/JS Web Motion instead.
---
# Professional SVG & Multi-Engine Animation Skill

Use this skill whenever the user asks for high-craft SVG animations, animated mascots/characters, logo reveals, interactive UI animations, or multi-engine motion graphics.

---

## PART 1 — Character Facing Angle & Camera View Matrix (Plan This FIRST!)

Real animation studios never guess the facing angle. The angle of the generated artwork MUST match the animations you plan to run:

| Animation Type / Use Case | Required Facing Angle | Why Professionals Choose This Angle |
| --- | --- | --- |
| **All-purpose app mascot (Walk + Run + Fly + Happy + Wave)** | **3/4 Front-Right View (~45° facing `+X`)** | **The #1 Duolingo / Spine2D sweet spot**: shows BOTH eyes and full facial expression while preserving clear near/far limb separation for striding, running, and flapping. Mirror with `scaleX(-1)` for leftward travel. |
| **Precision side-scroller Walk / Run / Sprint / Jump / Parkour** | **Pure Side Profile (90° facing `+X`)** | Maximum silhouette clarity for knee bend, heel-strike, toe push-off, and contralateral arm swing. |
| **Talking / Lip-Sync, Video Call, Greeting, Lesson Complete, UI Reactions (Happy / Oops)** | **Front View (0°, facing camera)** or **Slight 3/4 Front** | Maximizes eye contact, eyebrow arcs, and 20+ viseme mouth shapes. **Never** use a flat front view for side-scrolling walks — it flattens the stride and looks unnatural. |
| **Climbing, Walking Away, Top-Down / RPG 4- or 8-Direction** | **Multi-Angle Rig Set (Front / 3/4 Front / Side / 3/4 Back / Back)** | Per Spine2D studio practice, a front walk requires completely different mechanics than a side walk; build separate angle attachment sets (S, SE, E, NE, N) and mirror West. |
| **2D-to-3D Modeling / Blender / Three.js Character** | **Orthographic Front + Side (+ Back) in Neutral A-Pose / T-Pose** | Limbs separated from torso with neutral pose prevents mesh welding and gives clean rigging topology. |

**Directional World Rule**: If the character faces **RIGHT (`+X`)**, all parallax environment motion (road dashes, clouds, wind speed lines, running dust puffs) MUST scroll **LEFT (`-X`)**.

---

## PART 2 — Verified Industry Proof: How Real Studios Do It

This workflow is directly grounded in documented production practices from leading 2D animation studios:

1. **Esoteric Software (Spine2D) — *"How to cut your assets for animation"* (2025, `esotericsoftware.com/blog/How-to-cut-your-assets-for-animation`)**:
   - **Draw the hidden parts of assets**: Always paint the full silhouette of the torso, shoulders, and hips hidden underneath overlapping limbs so rotating a limb never reveals a hole.
   - **Rounded ends on every joint**: Every limb (shoulder, elbow, hip, knee, tail base) must have a smooth circular/rounded cap so rotating 45°–70° never exposes sharp corners or hard scissor seams.
   - **Straight images bend better**: Draw modular limbs straight (vertical/aligned) rather than diagonally on the parts sheet so rotation pivots and mesh deformations stay clean.
   - **Front and back on separate layers**: Separate near and far limbs into distinct draw-order slots (and darken back limbs to ~78% brightness for instant 2.5D depth).
   - **Separate/sandwiched outlines for extreme bends**: Keep outlines clean around joint overlaps so lineart doesn't break during high-angle articulation.
2. **Duolingo Engineering Blog — *"How Duolingo Animates Its World Characters"* (`blog.duolingo.com/world-character-visemes/`) & Rive Case Study (`rive.app/blog/duolingo-s-ai-powered-video-call-brings-lily-to-life`)**:
   - **Layered State Machines**: Duolingo runs **multiple animation layers simultaneously** inside a state machine — a body-pose layer (`Idle`, `Walk`, `Celebrate`, `Oops`), an independent **eye-blink / eyebrow / head-nod idle layer**, and a separate **mouth / viseme layer** (20+ mouth shapes synced to audio/state).
   - **Smooth State Blending**: Transitions cross-fade (`lerp`) bone transforms smoothly between states instead of snapping abruptly.
   - **Compact Real-Time Runtimes over Heavy Video**: Interactive vector/canvas/rig runtimes react instantaneously to user clicks, hover, and cursor movement at a fraction of MP4/GIF file size.

---

## PART 3 — Choosing the Right Engine (Decision Matrix)

| Goal / Use Case | Best Method | Why Professionals Choose It |
| --- | --- | --- |
| **Logos, icons, line-art, water waves, loaders, diagrams, micro-interactions** | **Pure Vector SVG + CSS / SMIL** | Ultra-lightweight (<15 KB), infinitely sharp at any zoom, zero JS needed for loops, easy React/HTML drop-in. |
| **Illustrated Duolingo / Spine2D-style character (Walk, Run, Fly, Happy, Wave)** | **Planned Modular Parts-Sheet Puppet Rig** (PNG layers or `<image>` inside `<svg>` `<g>` bones) | Keeps rich hand-illustrated shading/texture while allowing true multi-limb articulation with zero cut seams. |
| **Interactive mascot with cursor eye-tracking, spring physics (scarf/cape/hair), smooth state cross-fades, or 50+ physics particles** | **Pure HTML5 `<canvas>` 2D Procedural Skeletal Engine** (zero images, zero SVG) | Smooth Rive-style bone `lerp` blending between states, real damped spring simulation every frame, high-count confetti/dust at 60fps. |
| **360° rotatable 3D character, product turntable, lighting/shadows** | **Three.js WebGL 3D** | True 3D camera orbit, PBR materials, 3-point lighting, hierarchical `THREE.Group` joints. *(Always pause `renderer.render()` when tab/panel is hidden!)* |
| **SaaS hero sections, 3D-tilting cards, aurora orbs, scroll/cursor parallax** | **Pure CSS / JS Web Motion** | GPU-composited `transform` & `opacity`, native responsive layout, easy `prefers-reduced-motion` support. |

---

## PART 4 — The Planned Modular Parts-Sheet Method (Step-by-Step + Why)

**NEVER** generate a single merged character pose and try to slice overlapping limbs afterward. Follow these exact steps for **any** subject (humanoid, bird, quadruped, robot, vehicle, plant):

1. **Plan Facing Angle & Parts List First**: Pick the exact angle from Part 1 (usually **3/4 Front-Right** for mascots) and list every independent moving part.
2. **Generate a Non-Overlapping Modular Sprite Parts Sheet (`generate_image`, 4:3)**:
   - Pure solid `#FFFFFF` white background, wide empty gaps between every piece, NO text, NO labels, NO grid lines, NO ground shadows.
   - Every piece drawn **straight** with **smooth rounded ball-joint caps** (following Spine2D's official rules): e.g., (1) Head facing right, (2) Plump Torso with collar & NO limbs attached, (3) Complete Wing/Arm with rounded shoulder cap, (4) Complete Leg + Shoe pointing right with rounded hip cap, (5) Tail/Cape with rounded base.
3. **Border BFS Flood-Fill Alpha Cutout (Never Global White Removal!)**:
   - Flood-fill ONLY from the image borders (`min(r,g,b) >= 234`, `max-min <= 16`) so interior white eye sclera, catchlights, teeth, and sneaker soles stay 100% solid opaque.
   - Softly attenuate pixels adjacent to background with luminance > 220 to eliminate white halos on dark stages.
4. **Depth-Shaded Back Limbs & Assembly Check**:
   - Create `back_wing` / `back_leg` copies at ~78% brightness.
   - Depth order (back → front): `Tail (z:1)` → `Back Wing/Arm (z:2)` → `Back Leg (z:2)` → `Front Leg (z:3)` → `Torso (z:4)` → `Head + Eyes Overlay (z:5)` → `Front Wing/Arm (z:6)`.
   - Composite a static `assembled_check.png` and inspect it with `view_file` **before** animating.
5. **Locked Joint Pivots (Avoid the #1 SVG/CSS Detachment Bug!)**:
   - **NEVER** mix `transform-origin: X Y` and `transform: translate(X, Y) rotate(deg)` inside the same SVG CSS `@keyframes` — limbs will detach and orbit wildly!
   - **Correct SVG pattern**: Outer static `<g transform="translate(px, py)">` + inner `<g class="rot" style="transform-origin: 0px 0px">` that ONLY rotates.
   - **Correct DOM/CSS pattern**: Static `left`/`top` positioning + `transform-origin` on the rounded ball-joint cap + `rotate(deg)`.
6. **Grounded Kinematics & Crisp Snapping Expressions**:
   - Knees bend backward only (`+deg` facing right); elbows bend forward only (`-deg` facing right).
   - Compute hip height mathematically from stance leg geometry (`rootY + L1*cos(thigh) + L2*cos(thigh+shin) = groundY`) so feet stay planted across Contact, Down, Passing, and Push-off.
   - Give the stage `>= 390px` vertical headroom so ears/hats never clip at jump apex.
   - Measure exact eye centers `(cx, cy, rx, ry)` on `head.png`, mount eyelids **inside** the head container, and use **snapping keyframes** (`0%,90%,96%,100% { opacity:0 } 91%,95% { opacity:1 }`) to prevent semi-transparent double-eye ghosting.

---

## PART 5 — All 7 Professional SVG Animation Archetypes

1. **Modular Puppet / Cutout SVG**: `<image>` or `<g>` parts inside locked nested `<g>` bone pivots with secondary follow-through and synced ground shadow.
2. **Pure Vector Skeletal SVG**: Lightweight (<15 KB) geometric `<path>`/`<circle>`/`<rect>` rigs with 8-pose walk cycles and embedded `<style>` `@keyframes`.
3. **Seamless Looping Waves & Liquids**: Double-width (`2 * viewBoxWidth`) periodic sine `<path>` translated `0 → -W` (`linear infinite`) across 3–4 parallax layers.
4. **Stroke Line-Draw Reveals (Logos & Diagrams)**: `pathLength="100"` (or `getTotalLength()`), `stroke-dasharray: 100`, animate `stroke-dashoffset: 100 → 0` with staggered delays, then fade in fills.
5. **Shape Morphing (UI Icons & Blobs)**: Match exact path command counts/types between start and end `d` strings; animate with SMIL `<animate attributeName="d">` or JS interpolation.
6. **Clip-Path & Mask Reveals**: Animate `<rect>`/`<circle>`/`<path>` inside `<defs><clipPath>` or `<mask>` for liquid fills, spotlights, and progress rings.
7. **Interactive UI Micro-Interactions & Accessibility**: Spring overshoot `cubic-bezier(0.34, 1.56, 0.64, 1)`, `transform-box: fill-box; transform-origin: center;`, and mandatory `@media (prefers-reduced-motion: reduce)`.

---

## PART 6 — Mandatory Browser Visual QA Checklist

Before delivering ANY animation:
1. Render live in the browser (`browser` subagent) and test **every state/mode**.
2. Inspect captured screenshots directly with `view_file`.
3. Verify: zero detached limbs, zero white fringes/seams, consistent facing direction vs. scrolling world, grounded feet (no sinking or floating), zero top-edge clipping, crisp snapping eye blinks, and working controls. Fix flaws and re-verify before sending.