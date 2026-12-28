# Pushpa 2: The Rule — Mitsubishi Pajero V46 (3D Rigged Model)

Complete procedural Three.js / React source code for the Pushpa 2 Mitsubishi Pajero 3D model, including full PBR materials, custom decals, detailed RHD tan leather interior, engine bay, suspension, animations, and studio environment.

## Quick Setup

1. Install dependencies:
   ```bash
   npm install three @types/three lucide-react jszip
   ```
2. Copy the `src/` folder into a Vite + React + TypeScript project with Tailwind CSS v4.
3. Optional: place your original red handprint texture at:
   `public/assets/aistudio/cf5b1f90a748baae43977ce040a43195_1dc90833.jpg`
   (A procedural red handprint fallback is built directly into `textures.ts` if the image is absent.)
4. Run `npm run dev`.

## Rig Hierarchy & Interactive Nodes

- `pushpa2_pajero_root` — Grounded vehicle root (`y = 0`)
  - `wheels_and_suspension` — 4 steerable/spinning wheels, brake discs, calipers, coil springs, shocks, solid rear axle & differential
  - `pajero_body_sprung` — Upper chassis & body (heave, pitch, roll, engine idle tremor)
    - `interior` — RHD dashboard, gauges, inclinometer pod, rigged steering wheel, levers, bucket/bench/jump seats, headliner
    - `engine_bay` — Engine block, red valve cover, top-mount intercooler, silicone couplers, battery, spinning cooling fan
    - `hood_bonnet` — Hinged hood with scoop & flaming sun decal
    - `front_left_door`, `front_right_door`, `rear_left_door`, `rear_right_door` — Hinged outward-swinging doors with inner door cards & roll-down windows
    - `rear_tailgate` — Side-swing tailgate with red window frame, red handprint, AP 07 19 6665 plate, spare tire cover
    - `roof_rack_with_spotlights` — Matte-black expedition rack with 4 chrome rally spotlights
    - `chrome_bull_bar` — Front brush guard with 2 rally fog lamps
