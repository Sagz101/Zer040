/**
 * Input shaping for natural vehicle and camera control.
 * Dead zones, exponential response curves, and soft clamps —
 * standard practice in driving and third-person games.
 */

export interface StickAxes {
  x: number;
  y: number;
}

/** Radial deadzone then renormalize (gamepad sticks). */
export function applyRadialDeadzone(x: number, y: number, deadzone = 0.18): StickAxes {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return { x: 0, y: 0 };
  const mag = Math.hypot(x, y);
  if (mag <= deadzone) return { x: 0, y: 0 };
  const scaled = Math.min(1, (mag - deadzone) / (1 - deadzone));
  const inv = mag > 1e-6 ? scaled / mag : 0;
  return { x: x * inv, y: y * inv };
}

/**
 * Response curve: linear at low values, stronger toward extremes.
 * exponent 1 = linear; 1.5–2.2 feels more "real car" for steering.
 */
export function responseCurve(value: number, exponent = 1.6): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  const abs = Math.min(1, Math.abs(value));
  return sign * Math.pow(abs, Math.max(0.5, exponent));
}

/** Keyboard / digital input with optional ramp for less binary steering. */
export function rampDigitalInput(
  current: number,
  target: number,
  dt: number,
  riseRate = 6.5,
  fallRate = 9.0,
): number {
  if (!Number.isFinite(current) || !Number.isFinite(target) || !Number.isFinite(dt) || dt <= 0) {
    return Number.isFinite(target) ? target : 0;
  }
  const rate = Math.abs(target) > Math.abs(current) ? riseRate : fallRate;
  const step = rate * dt;
  if (current < target) return Math.min(target, current + step);
  if (current > target) return Math.max(target, current - step);
  return target;
}

/** Speed-sensitive steering scale: full authority low speed, reduced at highway. */
export function speedSensitiveSteerScale(
  speedMs: number,
  fullAuthorityBelowMs = 12,
  minScale = 0.38,
  highSpeedMs = 42,
): number {
  if (!Number.isFinite(speedMs)) return 1;
  const abs = Math.abs(speedMs);
  if (abs <= fullAuthorityBelowMs) return 1;
  const t = Math.min(1, (abs - fullAuthorityBelowMs) / Math.max(1, highSpeedMs - fullAuthorityBelowMs));
  return 1 - t * (1 - minScale);
}
