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
