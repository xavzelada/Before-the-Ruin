# Before the Ruin

Prototype v0.8 — first-person incremental automation game inspired by Central America with fictional mechanical technology.

## Run locally

```sh
npm install
npm run dev
npm run build
```

WASD/mouse, E or click to gather, 1–3 tools, T workshop. Touch: joystick, drag to look, Gather and Workshop buttons.

Goal: build the 500-block monument. Gather resources, sell or refine, upgrade tools, research technologies, build a sled and hydraulic machinery, deliver stone and place blocks. Auxiliary automation shares power; choose refining, transport or placement. Saves are local to the browser. No offline production.

## Deployment

Vite preset, build command `npm run build`, output `dist`. No GitHub Actions. Browser and build validation pending.

## Known limitations

Fixed machine positions and transport route, simplified resource and power simulation, prototype visuals, no collision physics, balance not playtested. Full game target is 25,000 blocks and four hours; demo duration is not validated.
