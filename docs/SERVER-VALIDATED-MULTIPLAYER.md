# Server-validated co-op and pursuit state

## Changes in this phase

- Shared car, aircraft and getaway-car snapshots are checked against the last accepted server snapshot. Invalid numeric values and implausible per-update displacement are rejected.
- Shared vehicle, aircraft and player health cannot be restored by sending a larger client value.
- Aircraft take-off state requires both altitude and forward speed; landing requires the aircraft to be near ground level.
- Vehicle-mode claims are constrained by the active multiplayer mode.
- Boarding and getaway-car entry require proximity to the relevant shared entity and low speed.
- Convoy arrival is derived from the server's accepted position and speed, not a client-supplied arrival flag.
- Online-pursuit objective updates are role-gated: Directorate can confirm plates and send handoffs; Police can request an on-foot capture. Capture progress is calculated on the server from accepted player positions, proximity and movement state.
- Online-pursuit vehicle disablement cannot be reversed by a client update. Other modes retain their existing repair-state behaviour.

## Remaining authority work

The world physics still run on clients. The server validates snapshots but does not yet integrate vehicle controls, collision impulses, traffic interactions, aircraft forces or damage. Online-pursuit escape and all campaign mission outcomes also need server-side objective state machines. This phase should therefore be described as server-validated client simulation, not a fully authoritative game server.

## Regression coverage

The multiplayer verification script covers plausible motion, teleport rejection, role-authorised objective updates, server-derived convoy arrival, outcome authority, reward calculation, rendering quality tiers and campaign continuity.
