export interface PlanarCollisionImpulseInput {
  velocityX: number;
  velocityZ: number;
  normalX: number;
  normalZ: number;
  restitution?: number;
  friction?: number;
}

export interface PlanarCollisionImpulseResult {
  velocityX: number;
  velocityZ: number;
  normalSpeedBefore: number;
  normalSpeedAfter: number;
  impulseMagnitude: number;
  collided: boolean;
}

/**
 * Resolves a planar vehicle velocity against a static contact normal.
 * The normal must point out of the obstacle toward the vehicle.
 * Uses a low-restitution normal impulse and Coulomb-limited tangential friction.
 */
export function resolvePlanarVehicleCollision(
  input: PlanarCollisionImpulseInput,
): PlanarCollisionImpulseResult {
  const normalLength = Math.hypot(input.normalX, input.normalZ);
  if (!Number.isFinite(normalLength) || normalLength <= 1e-8) {
    return {
      velocityX: input.velocityX,
      velocityZ: input.velocityZ,
      normalSpeedBefore: 0,
      normalSpeedAfter: 0,
      impulseMagnitude: 0,
      collided: false,
    };
  }

  const nx = input.normalX / normalLength;
  const nz = input.normalZ / normalLength;
  const vx = Number.isFinite(input.velocityX) ? input.velocityX : 0;
  const vz = Number.isFinite(input.velocityZ) ? input.velocityZ : 0;
  const normalSpeed = vx * nx + vz * nz;
  if (normalSpeed >= 0) {
    return {
      velocityX: vx,
      velocityZ: vz,
      normalSpeedBefore: normalSpeed,
      normalSpeedAfter: normalSpeed,
      impulseMagnitude: 0,
      collided: false,
    };
  }

  const restitution = Math.max(0, Math.min(0.35, Number.isFinite(input.restitution) ? input.restitution ?? 0 : 0));
  const friction = Math.max(0, Math.min(1, Number.isFinite(input.friction) ? input.friction ?? 0 : 0));
  const normalAfter = -normalSpeed * restitution;
  const tangentX = vx - normalSpeed * nx;
  const tangentZ = vz - normalSpeed * nz;
  const tangentSpeed = Math.hypot(tangentX, tangentZ);
  const maxFrictionDelta = friction * (1 + restitution) * -normalSpeed;
  const tangentScale = tangentSpeed > 1e-8
    ? Math.max(0, 1 - maxFrictionDelta / tangentSpeed)
    : 0;

  return {
    velocityX: tangentX * tangentScale + nx * normalAfter,
    velocityZ: tangentZ * tangentScale + nz * normalAfter,
    normalSpeedBefore: normalSpeed,
    normalSpeedAfter: normalAfter,
    impulseMagnitude: (1 + restitution) * -normalSpeed,
    collided: true,
  };
}
