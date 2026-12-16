import type { VehicleComponentHealth } from '../types/game';

export type VehicleDamageZone = 'front' | 'rear' | 'side' | 'undercarriage';

export const createVehicleDamageState = (): VehicleComponentHealth => ({
  body: 100,
  engine: 100,
  tyres: 100,
  brakes: 100,
  suspension: 100,
  lights: 100,
});

const clampPct = (value: number): number => Math.max(0, Math.min(100, Number.isFinite(value) ? value : 100));

/**
 * Applies repeatable component wear from a collision. Zone weights model the
 * likely systems affected without using random outcomes in the physics loop.
 */
export function applyVehicleComponentDamage(
  state: VehicleComponentHealth,
  impact: number,
  zone: VehicleDamageZone = 'front',
): VehicleComponentHealth {
  const amount = Math.max(0, Math.min(100, Number.isFinite(impact) ? impact : 0));
  const weights: Record<VehicleDamageZone, Partial<VehicleComponentHealth>> = {
    front: { body: 0.85, engine: 0.42, tyres: 0.2, brakes: 0.12, suspension: 0.3, lights: 0.55 },
    rear: { body: 0.9, engine: 0.18, tyres: 0.3, brakes: 0.2, suspension: 0.35, lights: 0.28 },
    side: { body: 0.95, engine: 0.12, tyres: 0.48, brakes: 0.1, suspension: 0.52, lights: 0.3 },
    undercarriage: { body: 0.35, engine: 0.3, tyres: 0.52, brakes: 0.35, suspension: 0.68, lights: 0.05 },
  };
  const zoneWeights = weights[zone];
  return {
    body: clampPct(state.body - amount * (zoneWeights.body ?? 0)),
    engine: clampPct(state.engine - amount * (zoneWeights.engine ?? 0)),
    tyres: clampPct(state.tyres - amount * (zoneWeights.tyres ?? 0)),
    brakes: clampPct(state.brakes - amount * (zoneWeights.brakes ?? 0)),
    suspension: clampPct(state.suspension - amount * (zoneWeights.suspension ?? 0)),
    lights: clampPct(state.lights - amount * (zoneWeights.lights ?? 0)),
  };
}

export function repairVehicleComponents(
  state: VehicleComponentHealth,
  repairPoints: number,
): VehicleComponentHealth {
  const amount = Math.max(0, Math.min(100, Number.isFinite(repairPoints) ? repairPoints : 0));
  return {
    body: clampPct(state.body + amount),
    engine: clampPct(state.engine + amount),
    tyres: clampPct(state.tyres + amount),
    brakes: clampPct(state.brakes + amount),
    suspension: clampPct(state.suspension + amount),
    lights: clampPct(state.lights + amount),
  };
}

export function getVehicleDamageModifiers(state: VehicleComponentHealth) {
  return {
    enginePower: 0.55 + 0.45 * clampPct(state.engine) / 100,
    tyreGrip: 0.55 + 0.45 * clampPct(state.tyres) / 100,
    brakePower: 0.4 + 0.6 * clampPct(state.brakes) / 100,
    steeringControl: 0.6 + 0.4 * clampPct(state.suspension) / 100,
    lighting: clampPct(state.lights) / 100,
    // Below 35% tyre health, grip loss becomes increasingly unstable rather than merely slower.
    tyreInstability: Math.pow(1 - clampPct(state.tyres) / 100, 1.7),
  };
}


export type WheelCorner = 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight';
export type WheelIntegrityState = Record<WheelCorner, number>;

export const WHEEL_CORNERS: WheelCorner[] = ['frontLeft', 'frontRight', 'rearLeft', 'rearRight'];

export function createWheelIntegrityState(): WheelIntegrityState {
  return { frontLeft: 100, frontRight: 100, rearLeft: 100, rearRight: 100 };
}

export function damageWheelIntegrity(
  state: WheelIntegrityState,
  impactSpeedMs: number,
  localImpactX: number,
  localImpactZ: number,
): WheelIntegrityState {
  const speed = Number.isFinite(impactSpeedMs) ? Math.max(0, impactSpeedMs) : 0;
  if (speed < 8) return { ...state };
  const severity = Math.min(100, Math.pow(speed - 8, 1.35) * 3.2);
  const x = Number.isFinite(localImpactX) ? localImpactX : 0;
  const z = Number.isFinite(localImpactZ) ? localImpactZ : 0;
  let affected: WheelCorner[];
  if (Math.abs(x) > Math.abs(z) * 1.15) {
    affected = x < 0 ? ['frontLeft', 'rearLeft'] : ['frontRight', 'rearRight'];
  } else if (Math.abs(z) > 0.25) {
    affected = z < 0 ? ['frontLeft', 'frontRight'] : ['rearLeft', 'rearRight'];
  } else {
    affected = WHEEL_CORNERS;
  }
  const next = { ...state };
  for (const corner of affected) next[corner] = clampPct(next[corner] - severity);
  return next;
}

export function repairWheelIntegrity(state: WheelIntegrityState, repairPoints: number): WheelIntegrityState {
  const amount = Math.max(0, Math.min(100, Number.isFinite(repairPoints) ? repairPoints : 0));
  return Object.fromEntries(WHEEL_CORNERS.map((corner) => [corner, clampPct(state[corner] + amount)])) as WheelIntegrityState;
}

export function getWheelIntegrityModifiers(state: WheelIntegrityState) {
  const left = (clampPct(state.frontLeft) + clampPct(state.rearLeft)) / 200;
  const right = (clampPct(state.frontRight) + clampPct(state.rearRight)) / 200;
  const front = (clampPct(state.frontLeft) + clampPct(state.frontRight)) / 200;
  const rear = (clampPct(state.rearLeft) + clampPct(state.rearRight)) / 200;
  const average = (left + right) / 2;
  return {
    grip: 0.35 + average * 0.65,
    steeringPull: (right - left) * 0.18,
    brakingStability: 0.45 + Math.min(front, rear) * 0.55,
    failedWheelCount: WHEEL_CORNERS.filter((corner) => state[corner] <= 5).length,
  };
}
