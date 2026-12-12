export type SignalPhaseId = 'north-south-through' | 'east-west-through' | 'north-south-turn' | 'east-west-turn' | 'all-red';
export type SignalAspect = 'red' | 'amber' | 'green';
export type Approach = 'north' | 'south' | 'east' | 'west';
export type Movement = 'through' | 'left' | 'right';
export interface SignalPhase {
  id: SignalPhaseId;
  durationSec: number;
  greenApproaches: readonly Approach[];
  greenMovements: readonly Movement[];
  amberApproaches: readonly Approach[];
}
export interface SignalControllerState {
  phaseIndex: number;
  elapsedSec: number;
  cycleCount: number;
}
export interface SignalAspectResult {
  north: SignalAspect;
  south: SignalAspect;
  east: SignalAspect;
  west: SignalAspect;
}

/** Fixed, deterministic phase plan. A clearance interval separates conflicting greens. */
export const STANDARD_SIGNAL_PLAN: readonly SignalPhase[] = [
  { id: 'north-south-through', durationSec: 24, greenApproaches: ['north', 'south'], greenMovements: ['through', 'right'], amberApproaches: [] },
  { id: 'all-red', durationSec: 2, greenApproaches: [], greenMovements: [], amberApproaches: [] },
  { id: 'east-west-through', durationSec: 24, greenApproaches: ['east', 'west'], greenMovements: ['through', 'right'], amberApproaches: [] },
  { id: 'all-red', durationSec: 2, greenApproaches: [], greenMovements: [], amberApproaches: [] },
  { id: 'north-south-turn', durationSec: 10, greenApproaches: ['north', 'south'], greenMovements: ['left'], amberApproaches: [] },
  { id: 'all-red', durationSec: 2, greenApproaches: [], greenMovements: [], amberApproaches: [] },
  { id: 'east-west-turn', durationSec: 10, greenApproaches: ['east', 'west'], greenMovements: ['left'], amberApproaches: [] },
  { id: 'all-red', durationSec: 2, greenApproaches: [], greenMovements: [], amberApproaches: [] },
] as const;

export function createSignalController(): SignalControllerState {
  return { phaseIndex: 0, elapsedSec: 0, cycleCount: 0 };
}

export function stepSignalController(
  state: SignalControllerState,
  deltaSec: number,
  plan: readonly SignalPhase[] = STANDARD_SIGNAL_PLAN,
): SignalControllerState {
  if (!Number.isFinite(deltaSec) || deltaSec <= 0 || plan.length === 0) return state;
  let phaseIndex = Math.max(0, Math.min(plan.length - 1, Math.floor(state.phaseIndex)));
  let elapsedSec = Math.max(0, Number.isFinite(state.elapsedSec) ? state.elapsedSec : 0);
  let cycleCount = Math.max(0, state.cycleCount);
  let remaining = Math.min(deltaSec, 3600);
  let transitions = 0;
  while (remaining > 0 && transitions < 1000) {
    const duration = Math.max(0.1, plan[phaseIndex].durationSec);
    const untilNext = duration - elapsedSec;
    if (remaining < untilNext) {
      elapsedSec += remaining;
      remaining = 0;
    } else {
      remaining -= untilNext;
      elapsedSec = 0;
      phaseIndex += 1;
      if (phaseIndex >= plan.length) {
        phaseIndex = 0;
        cycleCount += 1;
      }
      transitions += 1;
    }
  }
  return { phaseIndex, elapsedSec, cycleCount };
}

export function getSignalAspects(
  state: SignalControllerState,
  plan: readonly SignalPhase[] = STANDARD_SIGNAL_PLAN,
): SignalAspectResult {
  const phase = plan[Math.max(0, Math.min(plan.length - 1, state.phaseIndex))];
  const aspect: SignalAspect = phase.id === 'all-red'
    ? 'red'
    : phase.amberApproaches.includes('north')
      ? 'amber'
      : 'green';
  const result: SignalAspectResult = { north: 'red', south: 'red', east: 'red', west: 'red' };
  for (const approach of phase.greenApproaches) result[approach] = 'green';
  for (const approach of phase.amberApproaches) result[approach] = 'amber';
  return result;
}

export function canVehicleProceed(
  phase: SignalPhase,
  approach: Approach,
  movement: Movement,
): boolean {
  return phase.greenApproaches.includes(approach) && phase.greenMovements.includes(movement);
}

export interface RoundaboutApproach {
  circulatingVehicleCount: number;
  nearestCirculatingGapSec: number | null;
  entryConflictOccupied: boolean;
  emergencyVehicleApproaching?: boolean;
}
export interface RoundaboutDecision {
  mayEnter: boolean;
  mustYield: boolean;
  reason: 'clear' | 'circulating-traffic' | 'conflict-occupied' | 'emergency-priority';
}

/** Left-hand traffic: circulating traffic has priority over entering traffic. */
export function evaluateRoundaboutEntry(input: RoundaboutApproach): RoundaboutDecision {
  if (input.emergencyVehicleApproaching) {
    return { mayEnter: false, mustYield: true, reason: 'emergency-priority' };
  }
  if (input.entryConflictOccupied) {
    return { mayEnter: false, mustYield: true, reason: 'conflict-occupied' };
  }
  if (input.circulatingVehicleCount > 0 &&
      (input.nearestCirculatingGapSec === null || input.nearestCirculatingGapSec < 3.5)) {
    return { mayEnter: false, mustYield: true, reason: 'circulating-traffic' };
  }
  return { mayEnter: true, mustYield: false, reason: 'clear' };
}
