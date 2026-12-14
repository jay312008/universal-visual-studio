---
name: pro-svg-and-2d-animation
description: Master guide for creating studio-grade SVG and 2D/3D animations — covering the planned modular parts-sheet puppet method (with every engineering decision and pitfall explained), all 7 professional SVG animation archetypes, and when to choose Canvas 2D, Three.js 3D, or CSS/JS Web Motion instead.
---
# Professional SVG & Multi-Engine Animation Skill

Use this skill whenever the user asks for high-craft SVG animations, animated mascots/characters, logo reveals, interactive UI animations, or multi-engine motion graphics.

---

## PART 1 — Choosing the Right Engine (Decision Matrix)

Before writing a single line of code or generating an image, pick the right rendering method for the job:

| Goal / Use Case | Best Method | Why Professionals Choose It |
| --- | --- | --- |
| **Logos, icons, line-art, water waves, loaders, diagrams, micro-interactions** | **Pure Vector SVG + CSS / SMIL** | Ultra-lightweight (<15 KB), infinitely sharp at any zoom, zero JS needed for loops, easy React/HTML drop-in. |
| **Illustrated Duolingo / Spine2D-style character (Walk, Run, Fly, Happy, Wave)** | **Planned Modular Parts-Sheet Puppet Rig** (PNG layers or `<image>` inside `<svg>` `<g>` bones) | Keeps rich hand-illustrated shading/texture while allowing true multi-limb articulation with zero cut seams. |
| **Interactive mascot with cursor eye-tracking, spring physics (scarf/cape/hair), smooth state cross-fades, or 50+ physics particles** | **Pure HTML5 `<canvas>` 2D Procedural Skeletal Engine** (zero images, zero SVG) | Smooth Rive-style bone `lerp` blending between states, real damped spring simulation every frame, high-count confetti/dust at 60fps. |
| **360° rotatable 3D character, product turntable, lighting/shadows** | **Three.js WebGL 3D** | True 3D camera orbit, PBR materials, 3-point lighting, hierarchical `THREE.Group` joints. *(Always pause `renderer.render()` when tab/panel is hidden!)* |
| **SaaS hero sections, 3D-tilting cards, aurora orbs, scroll/cursor parallax** | **Pure CSS / JS Web Motion** | GPU-composited `transform` & `opacity`, native responsive layout, easy `prefers-reduced-motion` support. |

---

## PART 2 — The Planned Modular Parts-Sheet Method (And WHY Every Decision Matters)

When animating an illustrated character, animal, robot, or articulated object from generated artwork, **NEVER** generate a single merged front-facing pose and try to cut limbs out afterward. That causes wrong facing direction, visible hard scissor seams, and holes in the torso when limbs lift.

Instead, follow these exact engineering steps — they apply to **any** subject (humanoid, bird, quadruped, robot, vehicle, plant):

### Decision 1: Plan Facing Direction & World Motion FIRST
- Pick a consistent **3/4 side profile facing RIGHT (`+X`)** for characters that walk, run, or fly.
- **Why**: Eyes, mouth/beak, torso, and feet must face the exact direction of travel. Everything in the environment (scrolling road dashes, drifting clouds, wind speed lines, running dust puffs) MUST move **LEFT (`-X`)** to match rightward motion.

### Decision 2: Generate a Purpose-Built Modular Sprite Parts Sheet
- Call `generate_image` (4:3 aspect ratio) on a **pure solid `#FFFFFF` white background** with **wide empty gaps between every piece**, NO text, NO labels, NO grid lines, NO ground shadows.
- Request **completely separated, non-overlapping modular pieces with smooth rounded ball-joint caps**:
  - *Humanoid / Bird / Mascot*: (1) Head facing right, (2) Plump Torso with collar/neck peg and NO limbs attached, (3) Complete Wing/Arm with rounded shoulder cap, (4) Complete Leg + Shoe/Foot pointing right with rounded hip cap, (5) Tail/Cape/Accessory with rounded base.
  - *Quadruped / Creature*: Head, Torso, Front Leg, Back Leg, Tail, Ear/Wing.
  - *Machine / Vehicle / Object*: Chassis/Body, Wheel/Propeller/Arm, Turret/Lid/Attachment.
- **Why**: Every part gets 100% artist-drawn ink outlines and rounded joint ends. Rotating a limb 60° never exposes a flat cut or leaves a gap in the torso.

### Decision 3: Border BFS Flood-Fill Alpha Cutout (Never Global White Removal!)
- Extract parts with Python (`PIL`) using a **border BFS flood-fill** from the image edges (`min(r,g,b) >= 234` and `max-min <= 16`).
- **Why**: Global white thresholding punches transparent holes through white eye sclera, catchlights, teeth, and white sneaker soles! Border flood-fill removes ONLY the exterior background.
- **Edge Fringe Cleanup**: On pixels directly adjacent to background with luminance > 220, softly attenuate alpha so zero white halo appears on dark backgrounds.

### Decision 4: Depth-Shaded Back Limbs & Proper Z-Order
- Duplicate the wing/arm and leg parts and darken them to **~78% brightness** (`ImageEnhance.Brightness`) for the far-side limbs.
- Layer order (back → front):
  `Tail (z:1)` → `Back Wing/Arm (z:2)` → `Back Leg (z:2)` → `Front Leg (z:3)` → `Torso (z:4)` → `Head + Eyes Overlay (z:5)` → `Front Wing/Arm (z:6)`.
- **Why**: Instant 2.5D silhouette readability; tucking hip ball-joints slightly behind the torso curve hides joint seams completely.
- Always composite a static `assembled_check.png` and inspect it with `view_file` **before** writing animation CSS/JS.

### Decision 5: Locked Joint Pivots (The #1 SVG/CSS Bug to Avoid!)
- **NEVER** mix `transform-origin: X Y` AND `transform: translate(X, Y) rotate(deg)` inside the same SVG CSS `@keyframes` — CSS applies the translate relative to the origin, causing limbs to detach and orbit off the body!
- **Correct Pattern**:
  - In **SVG**: Use a static outer `<g transform="translate(pivotX, pivotY)">` for position, and an inner `<g class="anim-bone" style="transform-origin: 0px 0px">` that ONLY animates `rotate(deg)`.
  - In **DOM/CSS**: Position each bone with static `left`/`top`, set `transform-origin` to the rounded ball-joint cap percentage (e.g. `78% 18%`), and animate `rotate(deg)` (plus small swing-phase foot lift `translateY`).

### Decision 6: Anatomically Grounded Kinematics
- **Joint limits**: Knees bend **backward only** (`+deg` when facing right); elbows bend **forward only** (`-deg` when facing right).
- **Ground contact**: Compute stance hip height mathematically from leg reach (`rootY + L1*cos(thigh) + L2*cos(thigh+shin) = groundY`) so feet stay planted on Contact, Down, Passing, and Push-off without sinking into the road or floating in mid-air.
- **Contralateral swing**: When the front leg swings forward, the front arm/wing swings backward.
- **Stage headroom**: Give the stage enough top padding (`>= 390px` height) so ears/hats never clip at jump or fly apex.

### Decision 7: Crisp Snapping Eye Blinks & Expressions
- Measure exact eye centers `(cx, cy, rx, ry)` directly from `head.png` via PIL white-sclera clustering.
- Mount the eye overlay **inside** the head container so blinks move locked to head nods/tilts.
- Use **snapping keyframes** (`0%,90%,96%,100% { opacity: 0 } 91%,95% { opacity: 1 }`) — never slow opacity fades, which cause ugly semi-transparent double-eye ghosting.

---

## PART 3 — All 7 Professional SVG Animation Archetypes (How Pros Handle Each)

### 1. Modular Puppet / Cutout SVG (Characters & Mascots)
- Embed clean modular parts via `<image href="data:image/png;base64,..." />` or vector `<g>` groups inside nested pivot `<g transform="translate(px,py)"><g class="rot">...</g></g>`.
- Add secondary follow-through (slightly delayed phase on head, tail, scarf, or ears) and dynamic ground shadow synced to vertical height.

### 2. Pure Vector Skeletal & Editorial Character SVG
- Build characters from clean geometric `<path>`, `<circle>`, `<rect rx>`, and `<defs>` gradients for ultra-small (<15 KB) standalone `.svg` files.
- Use classic 8-pose walk cycles (Contact → Down → Passing → Up × 2) with locked nested `<g>` pivots and CSS `@keyframes` inside `<style>`.

### 3. Seamless Looping Waves, Liquids & Ambient Backgrounds
- **Pro trick**: Draw a **double-width (`2 * viewBoxWidth`) periodic sine wave** (`M 0 ...` across `2W` with an integer number of wave cycles), then animate `transform: translateX(0)` → `translateX(-W)` with `linear infinite`.
- Layer 3–4 waves with different depths, opacities, stroke highlights, and alternating speeds/directions for rich parallax water.

### 4. Stroke Line-Draw Reveals (Logos, Signatures, Architecture, Technical Diagrams)
- Measure each `<path>`'s exact length (`path.getTotalLength()`, or set `pathLength="100"` in SVG 2!).
- Set `stroke-dasharray: 100; stroke-dashoffset: 100;` and animate `stroke-dashoffset: 0` with staggered `animation-delay` and `cubic-bezier(0.22, 1, 0.36, 1)` easing.
- Fade in fills (`fill-opacity: 0 → 1`) right after strokes complete for a signature studio logo reveal.

### 5. Shape Morphing (UI Icon Transitions, Loaders, Organic Blobs)
- Ensure start and end `<path d="...">` strings have the **exact same number and type of path commands** (e.g. all cubic Beziers `C` with identical anchor counts).
- Animate via SMIL `<animate attributeName="d" dur="0.6s" values="pathA;pathB;pathA" repeatCount="indefinite" />` or JS cubic-bezier interpolation.

### 6. Clip-Path & Mask Reveals (Liquid Progress, Spotlights, Curtain Wipes)
- Define `<clipPath id="reveal">` or `<mask id="fade">` inside `<defs>`, apply `clip-path="url(#reveal)"` to artwork, and animate the clip `<rect>` / `<circle>` / `<path>` inside `<defs>`.
- Ideal for filling bottles/badges with animated waves, circular progress rings, and crisp text wipes.

### 7. Interactive UI Micro-Interactions & Accessibility
- Use `cubic-bezier(0.34, 1.56, 0.64, 1)` for playful spring overshoot on hover/click toggles, checkmarks, hearts, and streak flames.
- Keep `transform-box: fill-box; transform-origin: center;` on standalone UI icons.
- **Always include** `@media (prefers-reduced-motion: reduce)` to gracefully pause or simplify motion for motion-sensitive users.

---

## PART 4 — Mandatory Browser Visual QA Checklist (Never Skip!)

Before delivering ANY animation to the user:
1. Render it live in the browser (`browser` subagent) and inspect **every state/mode**.
2. Capture screenshots and inspect them directly with `view_file`.
3. Verify:
   - Zero detached or orbiting limbs
   - Zero white halos / fringes / hard cut seams
   - Consistent facing direction vs. scrolling environment
   - Feet grounded cleanly (no sinking or unintended floating)
   - Zero ear/hat/text clipping at stage edges
   - Crisp eye blinks (no ghosting) and working interactive buttons
4. Fix any visual flaw immediately and re-verify before showing the final result.