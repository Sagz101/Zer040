# ZERO40 Core Systems Hardening

This change set hardens the existing engine and multiplayer boundaries without replacing the game's current simulation model or changing save version 2.

## Implemented

### Vehicle and aircraft simulation
- Ground vehicle and aircraft integration ignore non-finite or non-positive frame deltas.
- Ground control axes are clamped before integration.
- Flight control axes and throttle/collective commands are clamped to their supported ranges.
- Aircraft state recovery resets a corrupted rigid-body state to a stationary grounded state rather than propagating NaN values through rendering and mission logic.
- Invalid altitude and wind inputs use safe defaults.
- Existing vehicle/aircraft profiles, force coefficients, handling tuning, and mission-specific physics remain unchanged.
- Multiplayer sync and outcome callbacks are isolated from transient callback/socket exceptions so a failed network send does not abort the local simulation frame.

### Save and progression integrity
- Save version remains **2**; no persistent schema migration is required.
- Loaded saves are normalized against known cars, cosmetics, collectibles, achievements, medal tiers, story choices, challenge records, ghost samples, leaderboard records, and checkpoint bounds.
- Currency, stats, upgrade tiers, notoriety, checkpoint coordinates, and other numeric values are bounded.
- Save writes pass through the same normalizer.
- Non-finite achievement progress is ignored, and achievement progress is clamped to its configured target.

### Multiplayer protocol
- The server now issues opaque player IDs and 256-bit random session tokens when a player joins or creates a room.
- Session tokens are stored in session storage, required for reconnect, and rotated after successful reconnect.
- Active sockets are bound to their server-issued player identity; client-supplied player IDs and room codes are not used to authorize subsequent actions.
- Superseded sockets cannot continue sending actions after a reconnect.
- WebSocket messages have a 32 KiB payload limit and a 45-message-per-second per-connection limit.
- Vehicle, aircraft, getaway-car, and player state values are bounded; booleans and action enums are validated.
- Invite codes use cryptographic randomness; concurrent room creation is capped.
- Outcome reports are role-checked in Online Pursuit, limited to the active pilot in Co-op Escape, and sanitized before finalization. Co-op Escape victory additionally requires the completed stage and an active getaway vehicle. Convoy arrival is accepted only when the reported player coordinates and speed meet the Chisamba Airstrip arrival envelope; victory is derived from both validated arrival flags.

## Important remaining trust boundary

ZERO40 still uses **client-relayed simulation state** for multiplayer. The server validates and bounds the values it receives, but it does not yet independently simulate vehicle/aircraft movement from player inputs. A modified client can still attempt plausible-looking teleports or falsify some gameplay state within the accepted bounds.

Likewise, local browser saves are sanitized but are not cryptographically signed or authoritative. They must not be treated as a trusted source for competitive rankings, cross-device profiles, or real-money transactions. Multiplayer outcomes are first-write-wins and role-gated, but a fully authoritative mission state machine is still future work.

The next architectural step for competitive-grade multiplayer is to send validated control inputs to a server-side deterministic simulation, replicate server-owned state to clients, and derive mission completion/rewards from that server-owned state.

## Validation

- npm test — campaign/progression/save checks and deterministic ground/flight regression checks.
- npm run test:all — the wider existing verification scripts.
- A GitHub Actions workflow runs TypeScript checking, core regression tests, and a production build on pull requests to main.

The changes have not been executed in a local build environment in this session. The pull request's CI result should be treated as the build/test authority before merge.

## Compatibility note

The client and server protocol changes must be deployed together. Existing room sessions created by older client versions do not have server-issued session tokens; those sessions may need to be rejoined through a fresh room invitation after the new server is deployed. Save files remain version 2 and are normalized in place on load/write.