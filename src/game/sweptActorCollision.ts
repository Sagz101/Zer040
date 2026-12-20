export interface SweptCircleHit {
  /** Closest point on the moving vehicle's path at first contact. */
  x: number;
  z: number;
  distanceSq: number;
  time: number;
  normalX: number;
  normalZ: number;
}

/** Continuous relative-motion test for two circles moving during the same fixed step. */
export function sweptMovingCircleHit(
  vehiclePrevX: number, vehiclePrevZ: number,
  vehicleNextX: number, vehicleNextZ: number,
  actorPrevX: number, actorPrevZ: number,
  actorNextX: number, actorNextZ: number,
  combinedRadius: number,
): SweptCircleHit | null {
  const values = [vehiclePrevX, vehiclePrevZ, vehicleNextX, vehicleNextZ,
    actorPrevX, actorPrevZ, actorNextX, actorNextZ, combinedRadius];
  if (!values.every(Number.isFinite) || combinedRadius < 0) return null;
  const rx = vehiclePrevX - actorPrevX;
  const rz = vehiclePrevZ - actorPrevZ;
  const dx = (vehicleNextX - vehiclePrevX) - (actorNextX - actorPrevX);
  const dz = (vehicleNextZ - vehiclePrevZ) - (actorNextZ - actorPrevZ);
  const a = dx * dx + dz * dz;
  const b = 2 * (rx * dx + rz * dz);
  const c = rx * rx + rz * rz - combinedRadius * combinedRadius;
  let time = 0;
  if (c > 0) {
    if (a < 1e-12) return null;
    const discriminant = b * b - 4 * a * c;
    if (discriminant < 0) return null;
    const root = Math.sqrt(discriminant);
    const entry = (-b - root) / (2 * a);
    const exit = (-b + root) / (2 * a);
    if (exit < 0 || entry > 1) return null;
    // Preserve the helper's historical closest-approach contact point while
    // using the quadratic roots only to establish continuous overlap.
    time = Math.max(0, Math.min(1, -(rx * dx + rz * dz) / a));
  }
  const vehicleX = vehiclePrevX + (vehicleNextX - vehiclePrevX) * time;
  const vehicleZ = vehiclePrevZ + (vehicleNextZ - vehiclePrevZ) * time;
  const actorX = actorPrevX + (actorNextX - actorPrevX) * time;
  const actorZ = actorPrevZ + (actorNextZ - actorPrevZ) * time;
  const nx = vehicleX - actorX;
  const nz = vehicleZ - actorZ;
  const distanceSq = nx * nx + nz * nz;
  const length = Math.sqrt(distanceSq);
  return { x: vehicleX, z: vehicleZ, distanceSq, time,
    normalX: length > 1e-8 ? nx / length : 0,
    normalZ: length > 1e-8 ? nz / length : 1 };
}
