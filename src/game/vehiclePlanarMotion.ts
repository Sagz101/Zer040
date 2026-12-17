export interface VehiclePlanarMotionInput {
  x: number;
  z: number;
  heading: number;
  speed: number;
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
  const velocityX = forwardX * input.speed;
  const velocityZ = forwardZ * input.speed;
  return {
    forwardX,
    forwardZ,
    velocityX,
    velocityZ,
    nextX: Math.max(input.minX, Math.min(input.maxX, input.x + velocityX * input.dt)),
    nextZ: Math.max(input.minZ, Math.min(input.maxZ, input.z + velocityZ * input.dt)),
  };
}
