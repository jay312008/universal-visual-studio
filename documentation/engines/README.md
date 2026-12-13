# Visual Creation Engines Reference

| Engine ID | Package | Status | Capabilities | Export Formats |
| --- | --- | --- | --- | --- |
| `vector-svg` | `@studio/vector-engine` | Always available | Shapes, paths, gradients, groups, SVG import, looping water waves, CSS keyframe animation | `svg`, `svg-animated`, `css`, `html`, `studio-json` |
| `character-2d-rig` | `@studio/character-engine` | Always available | Layered cartoon/robot/mascot characters, 11-bone humanoid rig, 2-bone IK solver, facial expressions, `idle`/`walk`/`run`/`jump`/`wave`/`dance` states | `svg-animated`, `react-tsx`, `html`, `studio-json` |
| `web-motion` | `@studio/web-motion-engine` | Always available | Floating hero, ocean wave, parallax cards, text reveal, confetti, interactive buttons, `prefers-reduced-motion` | `react-tsx`, `html`, `css`, `js`, `studio-json` |
| `three-d` | `@studio/three-dimensional-engine` | `available` (with Blender) / `degraded` (Three.js + glTF only) | Lazy Three.js viewport, GLB/glTF inspector, glTF JSON export, headless Blender Python script generation | `gltf`, `studio-json` |
| `raster-2d` | `@studio/raster-engine` | Always available | PNG/JPEG/WebP/GIF header inspection, non-destructive layered 2D compositions | `svg-animated`, `html`, `studio-json` |
| `motion-graphics` | `@studio/motion-graphics-engine` | `available` (with FFmpeg) / `degraded` (HTML/SVG only) | Animated typography sequences, timeline, FFmpeg discovery | `html`, `svg-animated`, `studio-json` (+ `mp4`/`webm`/`gif` when FFmpeg is installed) |
| `interactive-2d` | `@studio/web-motion-engine` | Always available | Hover/click triggers, state transitions, responsive scenes | `react-tsx`, `html`, `js`, `css`, `studio-json` |
