# ZERO40 road-network experience pass

This pass adds a visible road-design layer to the existing Lilongwe-inspired network without changing its gameplay route graph, vehicle physics, mission coordinates or collision model.

## Added
- Three visually defined roundabouts at Capital Centre, Old Town and Northern Gateway, with central islands, kerbs, circulating-lane dashes and entry/yield markings.
- Directional motorway and district signs with readable sign-face textures.
- More complete bridge engineering details: parapet rails, rail posts and visible support piers on the configured river crossings.
- Lane guidance and edge markings along the northern motorway.
- A stepped civic-tower landmark and public forecourt to strengthen Capital Centre's skyline identity.

## Integration and constraints
- The detail pass is attached to the permanent infrastructure group in `cityBuilder.ts`.
- All additions are visual geometry; no new colliders or changes to road routing, road-surface queries, mission triggers or vehicle handling.
- Shared instanced geometry is used for repeated bridge components and markings.
- The existing procedural neighbourhood street grid remains the underlying network; this pass improves the visual legibility of its principal junctions and gateways.

## Review focus
Check that roundabout islands do not obstruct intended driving paths, signs face approaching traffic, bridge railings align with decks, and the civic landmark does not visually overlap existing Capital Centre buildings. This is a fidelity step, not a claim of GTA V-level asset density or simulation.
