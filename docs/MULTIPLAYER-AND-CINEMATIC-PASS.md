# Multiplayer integrity and cinematic presentation pass

## Included

- Public room HTTP discovery is limited to public lobby metadata. It no longer exposes live player coordinates, vehicle/aircraft state, map pings, or active-match telemetry.
- Player motion packets are checked by the existing motion validator before position, heading, speed, steering, and health are accepted. Non-finite values and implausible per-packet displacement are rejected.
- Outcome reports are checked against the reporting player's role and the claimed winner faction.
- The medium graphics preset now receives a reduced-cost SSAO contact-shading pass; High retains the denser SSAO kernel. The existing performance governor still controls post-processing and resolution under sustained GPU load.
- HUD, story panels, title presentation and interactive controls receive a restrained cinematic glass/depth treatment, with reduced-motion support.
- Added regression checks for movement rejection, role/outcome authority, server reward calculation and render-resolution ordering.

## Important limits

This is a hardening pass, not a claim that competitive multiplayer is production-authoritative. Vehicle and aircraft world simulation, collisions, capture progression, and mission completion still require server-side simulation. Some shared vehicle/aircraft state and mission telemetry remain client-originated and need a dedicated protocol migration. Room persistence, multi-instance coordination, account identity, matchmaking, and latency/packet-loss integration tests are also future work.

## Validation

Run:

- `npm test`
- `npm run lint`
- `npm run build`

The GitHub Actions results on the pull request are the authoritative CI record.
