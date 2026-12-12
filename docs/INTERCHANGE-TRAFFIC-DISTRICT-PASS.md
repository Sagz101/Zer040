# Interchange, Traffic & District Density Pass

## What changed

- Added two cubic-Bezier interchange slip roads at the Northern Gateway. Each curve is sampled into 20 connected road segments, so the geometry is part of the procedural road network rather than a detached decorative spline.
- Added cautious approach-speed envelopes for traffic AI at the Old Town, Capital Centre, West Rail and Northern Gateway junctions. Vehicles reduce speed progressively as they approach conflict areas while retaining existing obstacle avoidance, lane selection and vehicle-pair collision handling.
- Increased the seeded building placement budgets and modestly tightened placement spacing across inner Lilongwe, West Metropolis, Southgate, East Capital and the northern town. The existing placement checks still reject roads, water, rail, runways, landmarks and overlapping footprints.
- Kept deterministic seed-based placement and the existing instanced/LOD building renderer.

## Design constraints

- The slip roads are at-grade connectors; they do not introduce unsupported elevated road physics or pretend that a visual bridge is drivable.
- No mission checkpoints, spawn positions, vehicle handling, road tier definitions or existing campaign progression are changed.
- Traffic junction controls are conservative speed caps, not a new traffic-light phase scheduler. Existing signal visuals remain in place.
- Building density is increased in bounded district budgets to limit draw-call and collision growth.

## Validation still required

Run the repository CI workflows (typecheck, gameplay/regression, determinism and production build), then inspect the Northern Gateway from ground level and from the helicopter. Confirm ramp connections, junction approach braking, and that denser blocks do not obscure landmarks or narrow the intended drivable corridors.
