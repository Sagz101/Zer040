export interface FixedWingLandingCheck {
  distanceM: number;
  altitudeAglM: number;
  speedKmh: number;
  descentRateMs: number;
  crossTrackM: number;
  runwayHalfWidthM: number;
  gearDown: boolean;
}

export interface HelicopterLandingCheck {
  distanceM: number;
  altitudeAglM: number;
  descentRateMs: number;
  hoverDriftMs: number;
}

/** Conservative, deterministic approach checks used by the live aircraft simulation. */
export function shouldGoAroundFixedWing(input: FixedWingLandingCheck): boolean {
  if (input.distanceM > 190 || input.altitudeAglM > 95) return false;
  const outsideRunway = Math.abs(input.crossTrackM) > Math.max(12, input.runwayHalfWidthM * 1.45);
  const unstableSpeed = input.speedKmh > 150;
  const excessiveSink = input.descentRateMs < -8;
  const lateGear = input.distanceM < 82 && !input.gearDown;
  return unstableSpeed || excessiveSink || outsideRunway || lateGear;
}

/** Helicopter final approach: abort a low approach if sink or lateral drift is unsafe. */
export function shouldAbortHelicopterLanding(input: HelicopterLandingCheck): boolean {
  return input.distanceM < 115 && input.altitudeAglM < 24 &&
    (input.descentRateMs < -3.6 || input.hoverDriftMs > 5.5);
}

export function getLandingProcedureCue(
  fixedWing: boolean,
  goAround: boolean,
  distanceM: number,
  altitudeAglM: number,
): string {
  if (goAround) return fixedWing
    ? 'GO AROUND — climb, stabilise and rejoin the approach.'
    : 'ABORT LANDING — add collective and stabilise the hover.';
  if (distanceM < 190 && altitudeAglM < 95) return fixedWing
    ? 'FINAL APPROACH — check runway alignment, speed and landing gear.'
    : 'LANDING APPROACH — reduce drift and control the descent rate.';
  return 'CRUISE — select a landing site and plan your approach.';
}
