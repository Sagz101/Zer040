/**
 * Pursuit-tuned arcade-readable driving constants and helpers for ZERO40.
 *
 * Feel targets:
 * - 0–40 km/h: precise alleys / U-turns (full steering lock)
 * - 40–90 km/h: confident flow, light weight transfer
 * - 90–140+ km/h: commitment — longer brakes, ~32% steering lock, readable slides
 * - Boost: faster but still steerable (0.88x lock scale, not twitchy or locked out)
 * - Wet/gravel: longer stops and earlier slide, still recoverable
 * - Police slightly stickier than the player (pressure, not rails)
 */

const clamp = (v: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

export type PursuitRole = 'driver' | 'police' | 'directorate' | 'truck';
export type PursuitSurface = 'tarmac' | 'gravel';

export const PURSUIT_TUNE = {
  steer: {
    /** Speed (m/s) below which full low-speed steering lock is available (~14 km/h). */
    fullLockUntilMs: 4.0,
    /** Speed span (m/s) over which lock ramps from 1.0 down to highwaySteerLockMinScale. */
    falloffSpanMs: 38.0,
    /** Exponent shaping steering lock falloff (slightly softer mid-speed, firmer highway). */
    falloffExp: 0.92,
    /** Minimum lock scale at motorway speed (~32% of low-speed lock). */
    highwaySteerLockMinScale: 0.32,
    /** Boost steering lock multiplier (steerable escape fantasy; softer than 0.78). */
    boostSteerLockScale: 0.88,
  },
  lateral: {
    /** Slip angle (rad) where tarmac lateral grip peaks (~8.0 deg). */
    peakSlipRad: 0.14,
    /** Slip angle (rad) where gravel lateral grip peaks (~12.6 deg). */
    gravelPeakSlipRad: 0.22,
    /** Post-peak residual grip floor so slides break away visibly yet stay recoverable. */
    postPeakMinFactor: 0.55,
    /** Rate of post-peak grip drop-off per peak-slip ratio past 1.0. */
    postPeakDropSlope: 0.18,
  },
  longitudinal: {
    ground: {
      baseAccelMs2: 9.2,
      launchTractionCapMs2: 12.5,
      brakeDecelMs2: 14.2,
      brakeTractionCapMs2: 12.8,
      brakeBiteMult: 1.14,
      engineBrakeMs2: 3.2,
      boostAccelMult: 1.48,
      boostLaunchCapMult: 1.32,
    },
    truck: {
      baseAccelMs2: 7.2,
      launchTractionCapMs2: 10.2,
      brakeDecelMs2: 10.0,
      brakeTractionCapMs2: 10.5,
      brakeBiteMult: 1.08,
      engineBrakeMs2: 2.6,
      boostAccelMult: 1.32,
      boostLaunchCapMult: 1.2,
    },
    hover: {
      baseAccelMs2: 20.0,
      launchTractionCapMs2: 28.0,
      brakeDecelMs2: 16.5,
      brakeTractionCapMs2: 20.0,
      brakeBiteMult: 1.04,
      engineBrakeMs2: 0.65,
      boostAccelMult: 1.48,
      boostLaunchCapMult: 1.38,
    },
  },
  surfaces: {
    tarmac: 1.0,
    tarmacWet: 0.78,
    gravel: 0.72,
    gravelWet: 0.6,
  },
  roles: {
    driver: {
      baseGripG: 1.05,
      corneringStiffness: 1.14,
      yawInertiaFactor: 0.96,
      frontWeightBias: 0.51,
      maxSteerLockRad: 0.57,
    },
    police: {
      baseGripG: 1.12,
      corneringStiffness: 1.08,
      yawInertiaFactor: 1.12,
      frontWeightBias: 0.53,
      maxSteerLockRad: 0.54,
    },
    directorate: {
      baseGripG: 1.08,
      corneringStiffness: 1.05,
      yawInertiaFactor: 1.02,
      frontWeightBias: 0.53,
      maxSteerLockRad: 0.55,
    },
    truck: {
      baseGripG: 0.84,
      corneringStiffness: 0.82,
      yawInertiaFactor: 1.75,
      frontWeightBias: 0.46,
      maxSteerLockRad: 0.5,
    },
  },
  fov: {
    /** Speed (m/s) where FOV ramp begins (~25 km/h). */
    startMs: 7.0,
    /** Speed (m/s) where max speed FOV addition is reached (~162 km/h). */
    fullMs: 45.0,
    /** Maximum FOV degrees added purely from vehicle speed. */
    maxAddDeg: 10.5,
  },
} as const;

/**
 * Progressive speed-sensitive front-wheel lock angle (radians).
 * Retains full lock in alleys/U-turns and narrows smoothly to ~32% at highway speed.
 * Boosting keeps 0.88x lock so high-speed escapes remain steerable.
 */
export function pursuitMaxSteerAngleRad(
  speedAbsMs: number,
  lowSpeedLockRad: number,
  boosting = false,
): number {
  const v = Math.max(0, Number.isFinite(speedAbsMs) ? speedAbsMs : 0);
  const lock = Math.max(0, Number.isFinite(lowSpeedLockRad) ? lowSpeedLockRad : 0);
  const ratio = clamp(
    (v - PURSUIT_TUNE.steer.fullLockUntilMs) / PURSUIT_TUNE.steer.falloffSpanMs,
    0,
    1,
  );
  const minScale = PURSUIT_TUNE.steer.highwaySteerLockMinScale;
  const lockScale = 1 - (1 - minScale) * Math.pow(ratio, PURSUIT_TUNE.steer.falloffExp);
  const boostScale = boosting ? PURSUIT_TUNE.steer.boostSteerLockScale : 1.0;
  return lock * Math.max(minScale * 0.85, lockScale) * boostScale;
}

/**
 * Unsigned lateral tyre grip factor [0..1] vs slip angle (radians).
 * Rises smoothly to peak 1.0 near ~0.14 rad on tarmac, then tapers toward ~0.55 past peak
 * so over-driving a corner produces a readable, recoverable slide rather than snap grip loss.
 */
export function pursuitLateralGripFactor(
  slipAngleRad: number,
  peakSlipRad: number = PURSUIT_TUNE.lateral.peakSlipRad,
): number {
  const absSlip = Math.abs(Number.isFinite(slipAngleRad) ? slipAngleRad : 0);
  if (absSlip < 1e-6) return 0;
  const peak = Math.max(0.05, Number.isFinite(peakSlipRad) ? peakSlipRad : PURSUIT_TUNE.lateral.peakSlipRad);
  const ratio = absSlip / peak;
  if (ratio <= 1.0) {
    // Smooth sine rise: crisp initial bite, rounds softly into peak grip at ratio = 1.0
    return Math.sin(ratio * (Math.PI * 0.5));
  }
  const drop = (ratio - 1.0) * PURSUIT_TUNE.lateral.postPeakDropSlope;
  return Math.max(PURSUIT_TUNE.lateral.postPeakMinFactor, 1.0 - drop);
}

export interface PursuitLongitudinalRates {
  baseAccelMs2: number;
  launchTractionCapMs2: number;
  brakeDecelMs2: number;
  brakeTractionCapMs2: number;
  brakeBiteMult: number;
  engineBrakeMs2: number;
  boostAccelMult: number;
  boostLaunchCapMult: number;
}

/**
 * Pursuit longitudinal acceleration, braking, and engine-brake rates for vehicle class.
 * When `boosting` is true, returns boost-adjusted traction launch cap and accel multiplier
 * while keeping `baseAccelMs2` unscaled so callers never double-apply boost.
 */
export function pursuitLongitudinalRates(opts: {
  isTruck?: boolean;
  isHover?: boolean;
  boosting?: boolean;
}): PursuitLongitudinalRates {
  const profile = opts.isHover
    ? PURSUIT_TUNE.longitudinal.hover
    : opts.isTruck
      ? PURSUIT_TUNE.longitudinal.truck
      : PURSUIT_TUNE.longitudinal.ground;
  return {
    baseAccelMs2: profile.baseAccelMs2,
    launchTractionCapMs2:
      profile.launchTractionCapMs2 * (opts.boosting ? profile.boostLaunchCapMult : 1.0),
    brakeDecelMs2: profile.brakeDecelMs2,
    brakeTractionCapMs2: profile.brakeTractionCapMs2,
    brakeBiteMult: profile.brakeBiteMult,
    engineBrakeMs2: profile.engineBrakeMs2,
    boostAccelMult: opts.boosting ? profile.boostAccelMult : 1.0,
    boostLaunchCapMult: profile.boostLaunchCapMult,
  };
}

export interface PursuitRoleTurningSpec {
  baseGripG: number;
  corneringStiffness: number;
  yawInertiaFactor: number;
  frontWeightBias: number;
  maxSteerLockRad: number;
}

/**
 * Role-tuned turning envelope. Police sit slightly stickier than the player
 * (~1.12 g vs ~1.05 g) to keep pursuit pressure believable without rails.
 */
export function pursuitTurningSpecForRole(role: PursuitRole): PursuitRoleTurningSpec {
  return { ...PURSUIT_TUNE.roles[role] };
}

/**
 * Surface lateral & braking grip multiplier.
 * Pass `wet = false` when rain grip is already applied separately.
 */
export function pursuitSurfaceGrip(surface: PursuitSurface, wet = false): number {
  if (surface === 'gravel') {
    return wet ? PURSUIT_TUNE.surfaces.gravelWet : PURSUIT_TUNE.surfaces.gravel;
  }
  return wet ? PURSUIT_TUNE.surfaces.tarmacWet : PURSUIT_TUNE.surfaces.tarmac;
}

/**
 * Subtle speed-linked camera FOV widening (degrees) to convey motorway commitment
 * without distorting low-speed alley framing. Callers should guard with reducedMotion.
 */
export function pursuitSpeedFovAddDeg(speedMs: number): number {
  const v = Math.abs(Number.isFinite(speedMs) ? speedMs : 0);
  if (v <= PURSUIT_TUNE.fov.startMs) return 0;
  const t = clamp(
    (v - PURSUIT_TUNE.fov.startMs) / (PURSUIT_TUNE.fov.fullMs - PURSUIT_TUNE.fov.startMs),
    0,
    1,
  );
  // Gentle quadratic ease-in so city driving stays calm and 100+ km/h feels fast
  return PURSUIT_TUNE.fov.maxAddDeg * t * (0.45 + 0.55 * t);
}
