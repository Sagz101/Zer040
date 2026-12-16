# Server-authoritative multiplayer outcomes

## Online pursuit

- Client-reported online-pursuit outcomes are ignored.
- The server awards a driver escape when the accepted driver position reaches the Chisamba escape boundary.
- The server awards a law-enforcement victory only when server-calculated on-foot capture progress reaches 100%.
- Capture progress is derived from the accepted positions of the Police and driver players, their on-foot modes, and the verified capture radius. The capture window matches the local gameplay capture duration.

## Co-op escape

- A victory report must be submitted by the active pilot and must indicate the completed stage.
- The server checks that the aircraft is landed, the getaway car is active, and the accepted getaway-car position has crossed the selected landing site's exit checkpoint.
- The server also verifies that each connected partner is in the getaway car or has reached the exit area.
- The checkpoint check allows a small swept-crossing margin so a legitimate high-speed pass is not rejected between network snapshots.

## Remaining limitations

The server now owns the final outcome decision for online pursuit and validates the co-op escape finish. Client-side world simulation, collision physics, traffic simulation, and several co-op mission metrics are still not server-integrated. This remains a hybrid client-simulated architecture, not a full authoritative physics server.
