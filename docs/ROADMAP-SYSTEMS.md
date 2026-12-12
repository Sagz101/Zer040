# ZERO40 roadmap systems

This increment adds reusable systems for the next gameplay milestones.

## Police coordination
- Last-known-contact search sectors expand with elapsed time and lower sighting confidence.
- Assignments are deterministic and prioritize aerial spotters and interceptors before ground patrol sweeps.
- Dispatch messages cover visual loss, plate confirmation, roadblocks, air search and civilian hazards.

## Missions and career
- Adds a five-mission career sequence spanning evidence collection, pursuit, courier work, air operations and convoy escort.
- Rank and prerequisite checks return explicit locked reasons; callers should persist completion IDs in the career save.

## Aircraft procedures
- Adds departure, landing and shutdown checklist gates.
- Landing requires gear and flap configuration and an airborne aircraft; departure requires preflight, fuel, controls and runway checks.
- This is a procedure layer, not a replacement for the existing aerodynamic flight model.

## Dispatch and environmental audio
- Adds bilingual dispatch content and district/weather/night ambience cue selection.
- The existing Web Audio sound engine remains the playback backend; callers can route these cues through it.

## Multiplayer trust boundary
- Adds reusable packet validation with finite-number checks, world bounds, speed/steer/health bounds and displacement budgets.
- Adds role-based outcome authority rules and server-side fixed reward calculation.
- **Important:** this is hardening, not a complete server-authoritative simulation. The existing WebSocket protocol still accepts client motion updates in places. Full authoritative simulation requires moving vehicle physics, collision resolution, pursuit outcomes and progression persistence into the server tick before it can honestly be called authoritative.

## Browser testing
- The repository still needs a real browser automation runner and deterministic seeded gameplay fixtures. TypeScript and pure-system regression tests do not substitute for browser playtesting.
