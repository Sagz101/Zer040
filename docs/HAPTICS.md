# ZERO40 Haptic Feedback Patterns

Web Vibration API module tuned for Android/Chrome pursuit events. Unsupported platforms (including iOS Safari and server-side rendering) safely no-op.

## Event Catalog

| Event | Pattern (ms) | Cooldown (ms) | Essential (`reducedMotion`) | Use |
| --- | --- | --- | --- | --- |
| `ui_tap` | `[12]` | 45 | No | Soft button taps |
| `ui_confirm` | `[18, 28, 24]` | 90 | No | Confirm actions |
| `ui_cancel` | `[16, 20, 10]` | 90 | No | Back / dismiss |
| `ui_error` | `[32, 30, 32]` | 140 | No | Blocked / invalid action |
| `boost` | `[28, 20, 48]` | 280 | No | Nitrous boost engaged |
| `brake_abs` | `[14, 24, 14]` | 80 | No | ABS braking chatter |
| `near_miss` | `[22, 18, 16]` | 120 | No | High-speed close pass |
| `impact_light` | `[32]` | 140 | No | Minor collision |
| `impact_heavy` | `[75, 30, 95]` | 220 | Yes | Heavy collision |
| `rollover` | `[85, 45, 85, 45, 65]` | 750 | Yes | Vehicle tip-over |
| `wanted_up` | `[55, 35, 85]` | 450 | Yes | Pursuit heat escalated |
| `wanted_down` | `[30, 35, 18]` | 450 | No | Pursuit heat reduced |
| `anpr_scan` | `[15, 35, 15]` | 260 | No | ANPR camera scanning |
| `anpr_hit` | `[65, 25, 65, 25, 85]` | 500 | Yes | ANPR plate match |
| `plate_alert` | `[70, 30, 90]` | 600 | Yes | Cloned plate alert |
| `radio_blip` | `[14]` | 180 | No | Radio dispatch arrival |
| `checkpoint` | `[24, 25, 36]` | 250 | No | Checkpoint cleared |
| `objective` | `[30, 28, 50]` | 350 | No | Objective progress |
| `evidence` | `[22, 24, 42]` | 260 | No | Evidence collected |
| `damage_warn` | `[38, 30, 28]` | 600 | No | Low vehicle health |
| `engine_stall` | `[45, 35, 45]` | 700 | No | Engine stall |
| `landing` | `[52, 26, 30]` | 420 | No | Aircraft touchdown |
| `success` | `[35, 30, 45, 30, 75]` | 500 | Yes | Escape / mission complete |
| `fail` | `[90, 45, 120]` | 500 | Yes | Busted / wrecked |
| `heartbeat` | `[24, 90, 18]` | 1200 | No | Sparse low-heat pulse |

## Wiring

- **Module**: `src/game/hapticPatterns.ts`
- **Hook**: `src/hooks/useHaptics.ts`
- **Settings**: `hapticsEnabled` and `accessibility.hapticIntensity` (0–1), plus `reducedMotion` switching to essential-only cues.
- **Engine**: `MalawiEngine.ts` calls `haptic()` / `hapticFromGameSignal()` for impacts, boost start, near misses, wanted changes, ANPR scans/hits, plate alerts, and `stopHaptics()` on pause/dispose.

Note: Android Chrome requires an initial user gesture (e.g., tapping Start) before `navigator.vibrate` activates.
