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
  speedMs: number;
  isMoving: boolean;
}

/**
 * Move a waiting pedestrian across the carriageway only while the vehicle signal
 * is red (and no imminent vehicle is blocking). If the phase changes before they reach
 * the far kerb, they retreat to their original side. A completed crossing is held until
 * the next phase change.
 */
export function stepSignalisedCrossing(
  state: SignalisedCrossingState,
  aspect: VehicleSignalAspect,
  dt: number,
  halfSpan = 11.4,
  crossingSpeed = 2.2,
  vehicleClear = true,
): SignalisedCrossingStep {
  const safeDt = Math.max(0.001, Math.min(0.1, dt));
  const step = safeDt * crossingSpeed;
  if (aspect !== 'red') {
    const delta = state.sideX - state.x;
    const moved = Math.abs(delta) > 0.01;
    const x = Math.abs(delta) <= step ? state.sideX : state.x + Math.sign(delta) * step;
    const actualSpeed = moved ? Math.min(Math.abs(delta), step) / safeDt : 0;
    return { x, sideX: state.sideX, crossedThisPhase: false, speedMs: actualSpeed, isMoving: moved };
  }

  if (state.crossedThisPhase) {
    return { x: state.x, sideX: state.sideX, crossedThisPhase: true, speedMs: 0, isMoving: false };
  }

  // Do not step off the kerb into oncoming traffic even if the signal just flipped red
  const atKerb = Math.abs(state.x - state.sideX) < 0.25;
  if (atKerb && !vehicleClear) {
    return { x: state.x, sideX: state.sideX, crossedThisPhase: false, speedMs: 0, isMoving: false };
  }

  const targetX = state.sideX >= 0 ? -halfSpan : halfSpan;
  const delta = targetX - state.x;
  if (Math.abs(delta) <= step) {
    return {
      x: targetX,
      sideX: targetX,
      crossedThisPhase: true,
      speedMs: Math.abs(delta) / safeDt,
      isMoving: Math.abs(delta) > 0.01,
    };
  }
  return {
    x: state.x + Math.sign(delta) * step,
    sideX: state.sideX,
    crossedThisPhase: false,
    speedMs: crossingSpeed,
    isMoving: true,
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
  lateralOffset = 11.4,
  longitudinalOffset = 11,
): SignalisedCrosswalkSpawn[] {
  return junctions.flatMap((junction) => [
    { x: junction.x - lateralOffset, z: junction.z + longitudinalOffset, junctionId: junction.id },
    { x: junction.x + lateralOffset, z: junction.z - longitudinalOffset, junctionId: junction.id },
  ]);
}
