export type VehicleSignalAspect = 'green' | 'amber' | 'red';

export interface SignalisedCrossingState {
  x: number;
  /** The pavement side the pedestrian currently occupies. */
  sideX: number;
  /** True after completing this red-phase crossing; prevents immediate reversal. */
  crossedThisPhase: boolean;
}

export interface SignalisedCrossingStep {
  x: number;
  sideX: number;
  crossedThisPhase: boolean;
}

/**
 * Move a waiting pedestrian across the carriageway only while the vehicle signal
 * is red. If the phase changes before they reach the far kerb, they retreat to
 * their original side. A completed crossing is held until the next phase change.
 */
export function stepSignalisedCrossing(
  state: SignalisedCrossingState,
  aspect: VehicleSignalAspect,
  dt: number,
  halfSpan = 8.5,
  crossingSpeed = 2.8,
): SignalisedCrossingStep {
  const step = Math.max(0, Math.min(0.1, dt)) * crossingSpeed;
  if (aspect !== 'red') {
    const delta = state.sideX - state.x;
    const x = Math.abs(delta) <= step ? state.sideX : state.x + Math.sign(delta) * step;
    return { x, sideX: state.sideX, crossedThisPhase: false };
  }

  if (state.crossedThisPhase) {
    return { x: state.x, sideX: state.sideX, crossedThisPhase: true };
  }

  const targetX = state.sideX >= 0 ? -halfSpan : halfSpan;
  const delta = targetX - state.x;
  if (Math.abs(delta) <= step) {
    return { x: targetX, sideX: targetX, crossedThisPhase: true };
  }
  return {
    x: state.x + Math.sign(delta) * step,
    sideX: state.sideX,
    crossedThisPhase: false,
  };
}

export interface SignalisedCrosswalkJunction {
  id: string;
  x: number;
  z: number;
}

export interface SignalisedCrosswalkSpawn {
  x: number;
  z: number;
  junctionId: string;
}

/** Two opposing kerb-side waiting positions for each configured signal junction. */
export function buildSignalisedCrosswalkSpawns(
  junctions: readonly SignalisedCrosswalkJunction[],
  lateralOffset = 7.5,
  longitudinalOffset = 11,
): SignalisedCrosswalkSpawn[] {
  return junctions.flatMap((junction) => [
    { x: junction.x - lateralOffset, z: junction.z + longitudinalOffset, junctionId: junction.id },
    { x: junction.x + lateralOffset, z: junction.z - longitudinalOffset, junctionId: junction.id },
  ]);
}
