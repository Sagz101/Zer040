# Pursuit Driving Tune (`ZERO40: Malawi Pursuit`)

Arcade-readable pursuit physics tuned in `src/game/pursuitHandlingTune.ts` and wired into `vehicleTurningPhysics.ts`, `vehiclePowertrainPhysics.ts`, and `MalawiEngine.ts`.

## Tuning Targets

| Parameter | Value | Purpose |
| --- | --- | --- |
| Highway steer lock floor | `0.32` | Calm, committed highway tracking (~32% of alley lock) |
| Boost steer lock scale | `0.88` | Fast escape fantasy without killing cornering |
| Tarmac peak slip / floor | `0.14 rad` / `0.55` | Readable breakaway and recoverable slides past peak |
| Gravel peak slip | `0.22 rad` | Wider, progressive loose-surface slip |
| Ground base accel / launch cap | `9.2` / `12.5 m/s²` | Punchy launch without instant snap |
| Ground brake decel / traction cap / bite | `14.2` / `12.8 m/s²` / `1.14×` | Crisp pedal bite, honest high-speed stops |
| Engine brake | `3.2 m/s²` | Tapered deceleration on coast (no crawl jitter) |
| Role base grip (`driver` / `directorate` / `police` / `truck`) | `1.05` / `1.08` / `1.12` / `0.84 g` | Police apply slightly stickier pressure, never rails |
| Surface grip (`tarmac` / wet / `gravel` / wet) | `1.00` / `0.78` / `0.72` / `0.60` | Clear wet/gravel trade-offs |
| Speed FOV addition | `0°` ≤ 25 km/h → `10.5°` @ ~162 km/h | Guarded by `reducedMotion` |

## Playtest Checklist

- [ ] **Alley U-turn (~20 km/h):** Full steering lock completes tight turn cleanly without sluggishness or bouncing.
- [ ] **Hard brake 100 → 0 (dry):** Strong initial caliper bite followed by a committed, believable stopping distance (no instant brick-wall stop).
- [ ] **Hot corner entry (~90 km/h):** Staying on throttle nudges the nose slightly wide (mild understeer) rather than snapping straight into spin.
- [ ] **Lift mid-corner:** Releasing throttle mid-turn rotates the rear mildly into a readable, recoverable step-out.
- [ ] **Boost then turn:** Boosting widens speed FOV and narrows lock subtly (`0.88×`), yet the car still makes the exit cleanly.
- [ ] **Wet / gravel:** Noticeably longer braking with ABS chatter and earlier lateral slide, still controllable with counter-steer.
