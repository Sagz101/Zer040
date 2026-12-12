# Police 990 career operations foundation

This change introduces a deterministic operation contract layer for the Police 990 career.

## Included operations
- Stolen Vehicle Intercept — plate verification before a controlled stop.
- M1 Collision Response — scene security and civilian protection.
- Wanted Vehicle Check — identity confirmation and safe intervention.
- Road Safety Checkpoint — safe checkpoint and emergency-corridor discipline.

## Operation lifecycle
`available → dispatched → en-route → on-scene → resolved`

An operation can fail through abandonment, excessive elapsed time, or a civilian-safety incident. Out-of-order actions are recorded as procedural errors. The debrief grades response time, procedure and civilian safety, and calculates a reward only for a successful operation.

## Validation
`scripts/verifyAll.ts` exercises successful completion of every operation, plate-before-stop sequencing, unsafe intervention penalties, timer clamping and terminal-state immutability.

## Integration boundary
This is the mission rules/state-machine layer, not a claim that all four operations are already wired to live world triggers, suspect AI, GPS routing, police light/siren controls or mission UI. Those runtime hooks are the next integration task. Existing Police 990 role unlock and pursuit systems remain unchanged.
