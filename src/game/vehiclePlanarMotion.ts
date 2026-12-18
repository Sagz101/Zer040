export interface VehiclePlanarMotionInput {
  x: number;
  z: number;
  heading: number;
  speed: number;
  lateralSpeed?: number;
  dt: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function computeVehiclePlanarMotion(input: VehiclePlanarMotionInput) {
  const rawForwardX = -Math.sin(input.heading);
  // Canonicalise negative zero so deterministic checks and downstream state
  // comparisons do not distinguish a stationary lateral component from zero.
  const forwardX = Object.is(rawForwardX, -0) ? 0 : rawForwardX;
  const forwardZ = -Math.cos(input.heading);
  const rightX = Math.cos(input.heading);
  const rightZ = -Math.sin(input.heading);
  const lateralSpeed = Number.isFinite(input.lateralSpeed) ? input.lateralSpeed ?? 0 : 0;
  const velocityX = forwardX * input.speed + rightX * lateralSpeed;
  const velocityZ = forwardZ * input.speed + rightZ * lateralSpeed;
  return {
    forwardX,
    forwardZ,
    rightX,
    rightZ,
    velocityX,
    velocityZ,
    nextX: Math.max(input.minX, Math.min(input.maxX, input.x + velocityX * input.dt)),
    nextZ: Math.max(input.minZ, Math.min(input.maxZ, input.z + velocityZ * input.dt)),
  };
}
