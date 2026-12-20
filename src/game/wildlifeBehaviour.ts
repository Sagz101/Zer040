export type WildlifeMotionSpecies = 'kudu' | 'impala' | 'bushbuck' | 'guineafowl';

export interface WildlifeMotionState {
  x: number;
  z: number;
  heading: number;
  velocityX: number;
  velocityZ: number;
  alert: number;
  flightTimer: number;
}

export interface WildlifeMotionInput {
  species: WildlifeMotionSpecies;
  homeX: number;
  homeZ: number;
  playerX: number;
  playerZ: number;
  playerVelocityX: number;
  playerVelocityZ: number;
  dt: number;
  phase: number;
  elapsed: number;
  /** Seconds remaining in the post-impact movement recovery window. */
  impactRecoveryTimer?: number;
}


/** Species-scaled escape impulse; higher-speed impacts produce a stronger displacement. */
export function getWildlifeImpactImpulse(
  species: WildlifeMotionSpecies,
  impactSpeedMs: number,
): number {
  const speed = Number.isFinite(impactSpeedMs) ? Math.max(0, impactSpeedMs) : 0;
  const speedScale = Math.max(0.35, Math.min(2.4, speed / 8));
  const speciesImpulse = species === 'guineafowl' ? 1.1 : 1.8;
  return speciesImpulse * speedScale;
}

/** Deterministic, planar wildlife threat response and return-to-home steering. */
export function stepWildlifeMotion(state: WildlifeMotionState, input: WildlifeMotionInput): WildlifeMotionState {
  const dt = Math.max(0, Math.min(0.1, input.dt));
  if (dt <= 0) return { ...state };
  const dx = state.x - input.playerX;
  const dz = state.z - input.playerZ;
  const distance = Math.hypot(dx, dz);
  const invDistance = 1 / Math.max(0.001, distance);
  const awayX = dx * invDistance;
  const awayZ = dz * invDistance;
  const playerClosing = input.playerVelocityX * awayX + input.playerVelocityZ * awayZ > 1.0;
  const threatRadius = input.species === 'guineafowl' ? 19 : 29;
  const threatened = distance < threatRadius && (playerClosing || distance < 13);
  const alertTarget = threatened || state.flightTimer > 0 ? 1 : 0;
  const alert = state.alert + (alertTarget - state.alert) * (1 - Math.exp(-5.5 * dt));
  const flightTimer = threatened ? Math.max(state.flightTimer, 1.8) : Math.max(0, state.flightTimer - dt);

  let desiredX = 0;
  let desiredZ = 0;
  let desiredSpeed = 0;
  if (flightTimer > 0) {
    desiredX = awayX;
    desiredZ = awayZ;
    // A small lateral bias avoids every animal choosing the same straight line.
    const side = Math.sin(input.phase * 1.7) * 0.22;
    const fx = desiredX - desiredZ * side;
    const fz = desiredZ + desiredX * side;
    const norm = Math.hypot(fx, fz) || 1;
    desiredX = fx / norm;
    desiredZ = fz / norm;
    desiredSpeed = input.species === 'guineafowl' ? 3.2 : input.species === 'kudu' ? 7.2 : 6.4;
  } else {
    const homeX = input.homeX - state.x;
    const homeZ = input.homeZ - state.z;
    const homeDistance = Math.hypot(homeX, homeZ);
    if (homeDistance > 9) {
      desiredX = homeX / homeDistance;
      desiredZ = homeZ / homeDistance;
      desiredSpeed = Math.min(2.4, (homeDistance - 7) * 0.28);
    }
  }

  // A recent impact leaves the animal briefly disoriented: preserve momentum and
  // let steering recover progressively instead of snapping to a new flight vector.
  const recoveringFromImpact = (input.impactRecoveryTimer ?? 0) > 0;
  const steeringRate = flightTimer > 0 ? (recoveringFromImpact ? 2.1 : 4.2) : 1.6;
  const velocityBlend = 1 - Math.exp(-steeringRate * dt);
  const velocityX = state.velocityX + (desiredX * desiredSpeed - state.velocityX) * velocityBlend;
  const velocityZ = state.velocityZ + (desiredZ * desiredSpeed - state.velocityZ) * velocityBlend;
  const speed = Math.hypot(velocityX, velocityZ);
  const heading = speed > 0.12 ? Math.atan2(-velocityX, -velocityZ) : state.heading;
  return {
    x: state.x + velocityX * dt,
    z: state.z + velocityZ * dt,
    heading,
    velocityX,
    velocityZ,
    alert,
    flightTimer,
  };
}
