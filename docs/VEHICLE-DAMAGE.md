# ZERO40 vehicle damage and repair model

Ground-vehicle collision damage is tracked independently for six systems:

- **Bodywork:** visible condition and overall collision wear.
- **Engine:** reduces available acceleration and top speed as condition falls.
- **Tyres:** reduces available grip and steering response.
- **Brakes:** reduces deceleration and stopping authority.
- **Suspension:** reduces steering control and stability.
- **Lights:** records headlight damage for the debrief and future visibility tuning.

Impacts use deterministic zone-weighted damage (front, rear, side and undercarriage) so the same impact amount produces repeatable wear. The current engine collision entry point classifies generic impacts as front impacts; the zone-aware API is available for later collision-contact integration.

Repairs restore each component alongside the existing vehicle-condition value. Current in-run repair milestones remain the three-ring and eighteen-ring rewards; a dedicated garage repair workflow is not yet included.

Component condition is included in mission and successful air-escape summaries and shown in the operational debrief. Engine, tyre, brake and suspension condition affect driving performance. Aircraft continue to use their existing aircraft damage model rather than these ground-vehicle components.

This is a simulation model, not a claim of physically accurate crash deformation. Body mesh deformation, per-wheel punctures, light rendering changes, persistence across separate missions, and dedicated garage service actions remain future work.
