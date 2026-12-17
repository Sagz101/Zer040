export type VehicleLongitudinalMode = 'brake' | 'accelerate' | 'engine-brake' | 'reverse' | 'coast';

export interface VehicleLongitudinalInput {
  speed: number;
  dt: number;
  braking: boolean;
  accelInput: number;
  maxSpeed: number;
  accelRate: number;
  gradeDrag: number;
  brakeRate: number;
  reverseLimit: number;
  reverseAccel: number;
  engineBrakeRate: number;
  coastDamping: number;
}

function damp(value: number, target: number, rate: number, dt: number): number {
  return value + (target - value) * (1 - Math.exp(-rate * dt));
}

/** Integrates the existing arcade vehicle's longitudinal speed response for one fixed step. */
export function integrateVehicleLongitudinalSpeed(input: VehicleLongitudinalInput): {
  speed: number;
  mode: VehicleLongitudinalMode;
} {
  if (input.braking) {
    return { speed: damp(input.speed, 0, input.brakeRate, input.dt), mode: 'brake' };
  }
  if (input.accelInput > 0) {
    return {
      speed: Math.min(input.maxSpeed, input.speed + Math.max(1.5, input.accelRate - input.gradeDrag) * input.dt),
      mode: 'accelerate',
    };
  }
  if (input.accelInput < 0) {
    if (input.speed > 1) {
      return {
        speed: Math.max(0, input.speed - input.engineBrakeRate * input.dt),
        mode: 'engine-brake',
      };
    }
    return {
      speed: Math.max(input.reverseLimit, input.speed - input.reverseAccel * input.dt),
      mode: 'reverse',
    };
  }
  return { speed: damp(input.speed, 0, input.coastDamping, input.dt), mode: 'coast' };
}
