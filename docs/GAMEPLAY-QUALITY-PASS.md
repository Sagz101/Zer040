# ZERO40 gameplay quality pass

This pass borrows high-level design principles from established genres without copying proprietary code, art, branding or missions.

## Implemented

### Driving feel
- The deterministic handling step now filters steering before applying yaw. Previously the smoothed steering value was calculated but the raw input drove heading.
- Steering authority tapers at higher speeds, improving stability on fast roads while retaining low-speed manoeuvrability.
- Boost retains more steering authority than the previous overly severe reduction, while still calming the response.

### Traffic intelligence
- Junction approaches retain progressive braking.
- Traffic now checks whether another vehicle occupies the conflict zone before entering.
- Cross-traffic and vehicles already inside the junction receive priority; approaching vehicles stop and resume when the zone clears.
- This is a deterministic unsignalised-junction yielding layer, not a full traffic-light phase controller or roundabout circulation simulator.

### Browser verification
- Playwright now deploys a career session, checks that the WebGL canvas has non-zero dimensions, waits for initial rendering, captures an in-game screenshot and fails on uncaught page errors.
- The visual workflow uploads all PNG screenshots so the in-game capture is available for inspection, not just the title screen.

## Design direction for the next layers

| Area | Design principle | Planned gameplay outcome |
|---|---|---|
| Driving | Forza-style readable weight transfer and speed-sensitive control | Distinct vehicle classes, traction, braking distance, surface response and damage feedback |
| Traffic | Cities: Skylines-style network flow and GTA-style reactive road users | Signal phases, roundabout circulating priority, safe merging, pedestrian crossings and congestion |
| Police 990 | GTA-style role fantasy and mission integration | Unlock feedback, dedicated patrol handling, dispatch calls, pursuit escalation and evidence-based objectives |
| Roads | Open-world navigation with road hierarchy | Correct lane choice, junction connectors, ramps, signs, route continuity and drivable bridges |
| Buildings | Place-based environmental storytelling | District-specific silhouettes, materials, setbacks, landmarks and active ground floors |
| Aircraft | Flight-simulation approach and landing discipline | Aircraft-specific checklists, stable approaches, touchdown feedback and rotorcraft hover/landing challenges |
| Pedestrians | Systemic NPC behaviour | Sidewalk navigation, crossing intent, avoidance, reaction variety and safe-area rules |
| Lighting | Cinematic but readable time-of-day design | Consistent sun movement, shadow quality, headlamps, streetlight pools and weather visibility |
| Performance | Scalable open-world streaming | Frame-time budgets, adaptive LOD, asset lifecycle checks and device-specific quality profiles |

## Validation boundaries

Automated tests establish deterministic logic and browser startup, not visual quality or real-device frame rate. A successful build is not evidence that every mission, vehicle, aircraft, traffic light, pedestrian animation or district has been play-tested. The screenshot artifact must be inspected, and Windows playtesting is still needed for FPS, memory, load times and input feel.
