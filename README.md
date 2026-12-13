# ZERO40: Malawi Pursuit

A 3D arcade pursuit game set in a futuristic Lilongwe, Malawi. The player is framed for crimes committed using a cloned number plate and must evade Police 990 and Directorate 040, recover evidence, and clear their name.

## Technology

- React 19 and TypeScript
- Vite for development and production builds
- Three.js for 3D rendering, vehicles, aircraft, world simulation and effects
- Express and WebSockets for online co-op rooms
- Bun for dependency installation and script execution

## Requirements

- Bun (use the version available in the project environment)
- Blender 3.6+ for the higher-detail Police 990, Directorate 040, Gazelle helicopter and Lilongwe landmark assets (set `BLENDER_BIN` if Blender is not on PATH)
- A modern browser with WebGL support
- Node.js compatible with the installed Bun/TypeScript toolchain for server execution

## Getting started

```bash
bun install
bun run dev
```

Open the local URL printed by Vite/Express.

## Available scripts

| Command | Purpose |
| --- | --- |
| `bun run dev` | Start the Express + Vite development server |
| `bun run build` | Build the production web client; uses Blender-authored hero assets when Blender is installed |
| `bun run start` | Start the server in production mode |
| `bun run preview` | Preview the Vite production build |
| `bun run lint` | Run the TypeScript compiler without emitting files |
| `bun run test` | Run the campaign, progression, save migration and challenge verification suite |
| `bun run test:phase4-5` | Run the Phase 4/5 verification suite |

## Project layout

- `src/App.tsx` — application state and game orchestration
- `src/game/` — world data, simulation, physics, progression, save system and game rules
- `src/components/` — title screen, HUD, garage, settings, multiplayer and game overlays
- `src/audio/` — sound engine and audio behaviour
- `src/net/` — browser-side multiplayer client
- `server.ts` — Express API and WebSocket room server
- `public/models/`, `public/audio/`, `public/assets/` — game assets
- `scripts/` — deterministic and feature verification scripts

## Configuration

Copy `.env.example` to `.env` for local configuration. Keep real credentials out of source control. The Gemini API key is only needed by features that call the Gemini API; do not expose it in browser-side code.

## Quality checks

Before submitting a change, run:

```bash
bun run lint
bun run test
bun run test:phase4-5
bun run build
```

The GitHub Actions workflow installs Blender and requires the Blender-authored hero assets for production builds, in addition to running the typecheck and verification suite. On Windows, install Blender 3.6+ and ensure `blender.exe` is on PATH, or set `BLENDER_BIN` to its full path. Without Blender, local builds retain the lower-detail Three.js fallback assets and print a warning.

## Multiplayer deployment note

The co-op server uses in-memory room state. Rooms are lost when the server process restarts and are not shared across multiple server instances. Deploy a single server instance unless and until room state and coordination are moved to a shared service. Treat competitive outcomes and rewards as untrusted until server-side simulation and player authentication are authoritative.

## Credits and licensing

See [CREDITS.md](./CREDITS.md) for asset attributions. Verify the licence of each bundled third-party asset before redistributing the game.
