# SpanMaster: The Trig Bridge Builder

An interactive 3D educational engineering game built with React, Three.js (`@react-three/fiber`), `@react-three/rapier`, Zustand, KaTeX, Tailwind CSS, and ElevenLabs voice synthesis where trigonometry controls every bridge beam, arch equation, force vector, and physics collapse simulation.

## Setup & Scripts

```bash
npm install
npm run dev
```

To configure ElevenLabs AI Teacher Voice narration in **Trig Lab** and level feedback:
- Add `VITE_ELEVENLABS_API_KEY=your_key_here` in `.env` (see `.env.example`), or paste your key in **Studio Settings** inside the app.

Additional commands:
- `npm run typecheck` — run TypeScript type checks
- `npm test` — run Vitest unit tests (trigonometry helpers, snapping, equation parser, truss solver, terrain, and voice client)
- `npm run build` — build production bundle into `dist/`

## Curriculum Levels & Features

- **Tutorial (`How to Play`)**: Guided 4-step interactive walkthrough.
- **Basic (Levels 1–3)**: Right triangles ($P, B, H$), $\sin\theta$, $\cos\theta$, $\tan 45^\circ = 1$, and inverted sine arches.
- **Intermediate (Levels 4–7)**: Force splitting ($F_x = F\cos\theta$, $F_y = F\sin\theta$), $60^\circ$ steel trusses, wave frequency curves, and inclined mountain climbs ($W\sin\theta$).
- **Advance (Levels 8–10)**: 6-bay mountain ramps, radian mode ($\pi\text{ rad} = 180^\circ$), and the 26 m Konkan Sea Link finale.
- **Equation Bridge Box**: Enter any trigonometric formula (`y = A * sin(180 * t)`, `cos`, `tan`, `theta`, `DEG/RAD`), preview the curve live, and reveal the level's exact equation via the **Eye** button at the bottom.
- **Trig Lab with Voice Teacher**: Interactive **P·B·H Triangle**, **Unit Circle & Sine Wave** explorer, **Force Split**, **Cable Tension**, and **Quick Quiz** with ElevenLabs voice narration (`Explain Aloud` / `Auto-Voice`) and persistent progress mastery.
