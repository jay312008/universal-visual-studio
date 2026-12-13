---
name: modular-character-animation
description: Plan, generate, rig, animate, and visually verify Duolingo/Spine2D-class 2D modular character animations (Walk, Run, Fly, Happy, Wave) from purpose-built sprite parts sheets with zero visible cuts, locked rounded joints, blinking/happy eyes, and mandatory browser QA.
---
# Modular 2D Character Animation Skill (Duolingo / Spine2D Pipeline)

Follow this exact workflow whenever creating a high-craft animated 2D character from generated artwork. **Never** generate a single merged front-facing character first and try to slice overlapping limbs afterward.

## Step 1: Plan the Rig BEFORE Generating Any Images
Before calling `generate_image`, define:
1. **Facing Direction**: Choose a consistent 3/4 side profile facing **RIGHT (`+X`)** so eyes, beak/mouth, body, and feet naturally align with right-moving walks, runs, and flight.
2. **Target Animation States**: e.g., `Walk`, `Run`, `Fly`, `Happy / Celebrate`, `Wave / Idle`.
3. **Depth Order (Back → Front)**:
   `Tail (z:1)` → `Back Wing/Arm (z:2, 78% brightness)` → `Back Leg (z:2, 78% brightness)` → `Front Leg (z:3)` → `Torso (z:4)` → `Head + Eyes Overlay (z:5)` → `Front Wing/Arm (z:6)`.
4. **Joint Pivots**: Every limb rotates around a smooth, artist-drawn **rounded ball-joint cap** tucked naturally into the torso/collar.

## Step 2: Generate a Purpose-Built Modular Sprite Parts Sheet
Call `generate_image` (4:3 aspect ratio) requesting **5 completely separated, non-overlapping pieces** on a pure solid `#FFFFFF` white background with wide empty gaps, NO text, NO labels, NO grid lines, NO ground shadows:
1. **Head** (facing RIGHT in 3/4 profile, joyful eyes looking right, clean rounded neck base)
2. **Torso** (facing RIGHT, plump silhouette with NO arms, NO legs, NO tail, NO head attached)
3. **Wing / Arm** (one complete piece with a smooth rounded shoulder cap)
4. **Leg + Foot/Sneaker** (one complete piece pointing RIGHT with a smooth rounded hip cap)
5. **Tail** (one complete piece with a smooth rounded base)

Inspect the generated sheet immediately. If any two pieces touch or face the wrong way, regenerate before rigging.

## Step 3: Clean Alpha Cutout & Connected-Component Extraction (Python + PIL)
1. **Border BFS Flood-Fill ONLY** (never global white removal, which punches holes in white eye sclera and sneaker soles!).
2. **Edge Fringe Decontamination**: Softly attenuate luminance > 220 on pixels directly adjacent to background to eliminate white halos on dark stages.
3. **Depth-Shaded Back Limbs**: Create `back_wing.png` and `back_leg.png` at ~78% brightness (`ImageEnhance.Brightness`) for instant 2.5D silhouette readability.
4. **Assembly Pre-Check**: Composite all 7 layers in a test PNG (`assembled_check.png`) and inspect it with `view_file` to verify proportions, collar fit, and zero seams BEFORE writing animation CSS.

## Step 4: Eye Coordinate Measurement & Crisp Snapping Eyelids
1. Measure exact `(cx, cy, rx, ry)` of both eyes directly on `head.png` via PIL white-sclera pixel clustering.
2. Mount an `<svg viewBox="0 0 hw hh">` overlay **inside** the `.b-head` layer so blinking and happy `^ ^` squinting eyelids move 100% locked to the head.
3. Use **snapping keyframes** (`0%,90%,96%,100% { opacity: 0 } 91%,95% { opacity: 1 }`) so eyelids never show semi-transparent ghosting.

## Step 5: Choreograph Multi-Limb Animations & Matching World Motion
- **Consistent Direction**: Because the character faces **RIGHT (`+X`)**, scrolling road dashes, drifting clouds, wind speed lines, and running dust puffs MUST all move **LEFT (`-X`)**.
- **Locked Pivots**: Position each bone via static `left`/`top`, set `transform-origin` to its rounded ball-joint cap, and animate ONLY `rotate(...)` (plus small foot-lift `translateY` during swing phase). Never mix conflicting `transform-origin` + `translate` offsets on the same rotating element.
- **Stage Clearance**: Give the stage enough vertical headroom (`>= 390px`) so ear tips/hats never clip the top edge during `Happy` jumps or `Fly` hovers.
- **Contralateral Timing**: Front leg forward (`-28deg`) pairs with front wing back (`+26deg`) and back leg back (`+28deg`).

## Step 6: Mandatory Browser Visual QA Before Delivery
Never send an animation to the user without watching it first:
1. Serve the standalone HTML on the local preview server and inspect it with the `browser` subagent across **every mode** (`Walk`, `Run`, `Fly`, `Happy`, `Wave`).
2. Verify active limb bounding-box deltas across frames, right-facing consistency, zero white fringes, zero hard cut seams, zero clipping, and working controls.
3. View the captured screenshot directly with `view_file`. Fix any flaws found before presenting the final `<agent-embed>` to the user.