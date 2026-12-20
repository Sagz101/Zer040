import { sweptMovingCircleHit } from './sweptActorCollision';
export type RoadCrossingKind = 'person' | 'livestock';

export interface RoadCrossingState {
  kind: RoadCrossingKind;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  x: number;
  z: number;
  progress: number;
  durationSec: number;
  active: boolean;
}

/** Create an unsignalled crossing that starts just beyond the road shoulder. */
export function createRoadCrossing(
  centerX: number,
  centerZ: number,
  normalX: number,
  normalZ: number,
  roadWidth: number,
  kind: RoadCrossingKind,
  side: -1 | 1,
  durationSec = kind === 'person' ? 4.2 : 5.4,
): RoadCrossingState {
  const length = Math.hypot(normalX, normalZ) || 1;
  const nx = normalX / length;
  const nz = normalZ / length;
  const offset = Math.max(roadWidth * 0.5 + 2.2, 5.2);
  const startX = centerX + nx * offset * side;
  const startZ = centerZ + nz * offset * side;
  const endX = centerX - nx * offset * side;
  const endZ = centerZ - nz * offset * side;
  return {
    kind, startX, startZ, endX, endZ,
    x: startX, z: startZ, progress: 0,
    durationSec: Math.max(1.5, durationSec), active: true,
  };
}

/** Advance a crossing at a capped fixed-step rate; returns false when complete. */
export function stepRoadCrossing(state: RoadCrossingState, dt: number): boolean {
  if (!state.active || dt <= 0) return state.active;
  state.progress = Math.min(1, state.progress + Math.min(dt, 0.1) / state.durationSec);
  const t = state.progress;
  state.x = state.startX + (state.endX - state.startX) * t;
  state.z = state.startZ + (state.endZ - state.startZ) * t;
  if (state.progress >= 1) state.active = false;
  return state.active;
}

/** Swept player-path test avoids tunnelling through a crossing actor at speed. */
export function sweptRoadCrossingHit(
  prevX: number, prevZ: number, nextX: number, nextZ: number,
  actorX: number, actorZ: number, radius: number,
  actorPrevX = actorX, actorPrevZ = actorZ,
): boolean {
  return sweptMovingCircleHit(prevX, prevZ, nextX, nextZ,
    actorPrevX, actorPrevZ, actorX, actorZ, radius) !== null;
}

/** Witnesses in the vicinity can report a collision to Malawi Police 990. */
export function shouldDispatchWitnessReport(witnessCount: number, settlementNearby: boolean): boolean {
  return witnessCount > 0 || settlementNearby;
}

/** Only a temporary Level 1 witness report may stand down automatically. */
export function shouldStandDownWitnessSearch(pursuitLevel: 0 | 1 | 2 | 3): boolean {
  return pursuitLevel === 1;
}

/** Countdown for a temporary witness-led search; it never clears a higher pursuit tier. */
export function stepWitnessSearchTimer(remainingSec: number, dt: number): {
  remainingSec: number;
  shouldStandDown: boolean;
} {
  if (remainingSec <= 0) return { remainingSec: 0, shouldStandDown: false };
  const next = Math.max(0, remainingSec - Math.max(0, Math.min(dt, 0.25)));
  return { remainingSec: next, shouldStandDown: next === 0 };
}
