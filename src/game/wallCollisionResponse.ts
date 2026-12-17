export interface WallCollisionResponseInput {
  impactSpeedKmh: number;
  intoWall: number;
}

export interface WallCollisionResponse {
  kind: 'direct' | 'glancing';
  stopVehicle: boolean;
  speedMultiplier: number;
  boostCooldownSec: number;
  shakeCap: number;
  shakeIncrease: number;
  sparks: number;
}

/** Behaviour-preserving response policy for a swept static-wall contact. */
export function computeWallCollisionResponse(input: WallCollisionResponseInput): WallCollisionResponse {
  const direct = input.intoWall > 0.6 && input.impactSpeedKmh > 14;
  if (direct) {
    return {
      kind: 'direct',
      stopVehicle: true,
      speedMultiplier: 0,
      boostCooldownSec: 2.2,
      shakeCap: 1.3,
      shakeIncrease: 0.42,
      sparks: input.impactSpeedKmh > 35 ? 10 : 5,
    };
  }
  return {
    kind: 'glancing',
    stopVehicle: false,
    speedMultiplier: 0.66,
    boostCooldownSec: 0,
    shakeCap: 1.0,
    shakeIncrease: 0.16,
    sparks: input.impactSpeedKmh > 32 ? 5 : 0,
  };
}
