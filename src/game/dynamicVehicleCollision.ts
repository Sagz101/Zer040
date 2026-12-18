export interface VehicleVelocity2D { x: number; z: number; }
export interface DynamicVehicleImpulseInput {
  velocityA: VehicleVelocity2D;
  velocityB: VehicleVelocity2D;
  normalX: number;
  normalZ: number;
  massA: number;
  massB: number;
  restitution?: number;
  friction?: number;
}
export interface DynamicVehicleImpulseResult {
  velocityA: VehicleVelocity2D;
  velocityB: VehicleVelocity2D;
  normalClosingSpeed: number;
  normalImpulse: number;
  tangentImpulse: number;
  collided: boolean;
}

/** Resolves a two-body planar contact. Normal points from A toward B. */
export function resolveDynamicVehicleImpulse(input: DynamicVehicleImpulseInput): DynamicVehicleImpulseResult {
  const length = Math.hypot(input.normalX, input.normalZ);
  const safeA = { x: Number.isFinite(input.velocityA.x) ? input.velocityA.x : 0, z: Number.isFinite(input.velocityA.z) ? input.velocityA.z : 0 };
  const safeB = { x: Number.isFinite(input.velocityB.x) ? input.velocityB.x : 0, z: Number.isFinite(input.velocityB.z) ? input.velocityB.z : 0 };
  if (!Number.isFinite(length) || length < 1e-8) return { velocityA: safeA, velocityB: safeB, normalClosingSpeed: 0, normalImpulse: 0, tangentImpulse: 0, collided: false };
  const nx = input.normalX / length, nz = input.normalZ / length;
  const invA = Number.isFinite(input.massA) && input.massA > 0 ? 1 / input.massA : 0;
  const invB = Number.isFinite(input.massB) && input.massB > 0 ? 1 / input.massB : 0;
  const invSum = invA + invB;
  if (invSum <= 0) return { velocityA: safeA, velocityB: safeB, normalClosingSpeed: 0, normalImpulse: 0, tangentImpulse: 0, collided: false };
  const relativeX = safeB.x - safeA.x, relativeZ = safeB.z - safeA.z;
  const normalVelocity = relativeX * nx + relativeZ * nz;
  const closing = -normalVelocity;
  if (closing <= 0) return { velocityA: safeA, velocityB: safeB, normalClosingSpeed: Math.max(0, closing), normalImpulse: 0, tangentImpulse: 0, collided: false };
  const restitution = Math.max(0, Math.min(0.3, Number.isFinite(input.restitution) ? input.restitution ?? 0 : 0));
  const friction = Math.max(0, Math.min(1, Number.isFinite(input.friction) ? input.friction ?? 0 : 0));
  const normalImpulse = (1 + restitution) * closing / invSum;
  const tangentX = relativeX - normalVelocity * nx, tangentZ = relativeZ - normalVelocity * nz;
  const tangentLength = Math.hypot(tangentX, tangentZ);
  const tangentImpulse = tangentLength > 1e-8
    ? Math.min(tangentLength / invSum, friction * normalImpulse)
    : 0;
  const tx = tangentLength > 1e-8 ? tangentX / tangentLength : 0;
  const tz = tangentLength > 1e-8 ? tangentZ / tangentLength : 0;
  const impulseX = nx * normalImpulse + tx * tangentImpulse;
  const impulseZ = nz * normalImpulse + tz * tangentImpulse;
  return {
    velocityA: { x: safeA.x - impulseX * invA, z: safeA.z - impulseZ * invA },
    velocityB: { x: safeB.x + impulseX * invB, z: safeB.z + impulseZ * invB },
    normalClosingSpeed: closing,
    normalImpulse,
    tangentImpulse,
    collided: true,
  };
}
