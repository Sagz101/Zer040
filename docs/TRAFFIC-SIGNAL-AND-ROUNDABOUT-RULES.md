# Traffic control simulation foundation

## Signal controller
The deterministic controller provides a coordinated four-approach signal plan with protected through/right movements, protected left-turn movements and all-red clearance intervals between conflicting groups. It supports fixed-step updates, bounded catch-up after large frame deltas and cycle tracking.

## Roundabout priority
The entry evaluator implements left-hand-traffic priority: circulating vehicles take precedence; entering traffic waits when the entry conflict zone is occupied or the circulating gap is below 3.5 seconds. An approaching emergency vehicle blocks ordinary entry.

## Validation
The campaign verification suite checks signal aspects, movement permissions, clearance intervals, cycle rollover, invalid timestep handling, circulating-traffic yielding, safe entry gaps, occupied conflicts and emergency priority.

## Integration boundary
This PR supplies deterministic traffic-control rules and tests. It does not yet connect phase state to the rendered signal heads or every live traffic agent. That runtime integration, including per-junction controllers, pedestrian crossing requests and emergency pre-emption, is required before claiming fully operational traffic lights in gameplay.
