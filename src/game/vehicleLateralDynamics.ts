export interface VehicleLateralSpeedInput {
  speed: number;
  dt: number;
  grip: number;
  airborne: boolean;
}

/** Exponentially damps tyre side-slip; airborne vehicles retain more lateral momentum. */
export function integrateVehicleLateralSpeed(input: VehicleLateralSpeedInput): number {
  const speed = Number.isFinite(input.speed) ? input.speed : 0;
  const dt = Math.max(0, Math.min(0.1, Number.isFinite(input.dt) ? input.dt : 0));
  const grip = Math.max(0.15, Math.min(1.5, Number.isFinite(input.grip) ? input.grip : 0.15));
  const dampingRate = input.airborne ? 0.32 : 1.8 + grip * 4.6;
  return speed * Math.exp(-dampingRate * dt);
}
