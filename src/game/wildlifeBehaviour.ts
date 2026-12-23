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



export interface WildlifeGaitPose {
  legSwing: number;
  bodyBob: number;
  headCounterPitch: number;
  wingFlap: number;
}

/** Deterministic gait and secondary-motion pose shared by the wildlife rigs. */
export function getWildlifeGaitPose(
  species: WildlifeMotionSpecies,
  speed: number,
  elapsed: number,
  phase: number,
  alert: number,
  flightTimer: number,
): WildlifeGaitPose {
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
  const safePhase = Number.isFinite(phase) ? phase : 0;
  const alertBlend = Number.isFinite(alert) ? Math.max(0, Math.min(1, alert)) : 0;
  const speedBlend = Math.min(1, safeSpeed / (species === 'guineafowl' ? 3.2 : 7));
  const frequency = species === 'guineafowl' ? 5.2 + speedBlend * 2.6 : 3.2 + speedBlend * 3.8;
  const amplitude = species === 'guineafowl'
    ? (safeSpeed > 0.2 ? 0.16 + speedBlend * 0.22 : 0.035)
    : (safeSpeed > 0.35 ? 0.12 + speedBlend * 0.48 : 0.025);
  const stride = safeElapsed * frequency + safePhase;
  const legSwing = Math.sin(stride) * amplitude * (alertBlend > 0.2 ? 1.15 : 1);
  const bodyBob = species === 'guineafowl'
    ? Math.abs(Math.sin(stride * 2)) * (0.008 + speedBlend * 0.018)
    : Math.sin(stride * 2) * (0.006 + speedBlend * 0.045);
  const headCounterPitch = -bodyBob * (species === 'guineafowl' ? 1.8 : 2.4);
  const wingFlap = species === 'guineafowl' && flightTimer > 0
    ? Math.sin(safeElapsed * 17 + safePhase)
    : species === 'guineafowl'
      ? Math.sin(safeElapsed * 5 + safePhase) * alertBlend * 0.25
      : 0;
  return { legSwing, bodyBob, headCounterPitch, wingFlap };
}

export interface WildlifeLegPose {
  swing: number;
  footLift: number;
}

/** Alternating stance/swing cycle keeps each articulated foot from hovering continuously. */
export function getWildlifeLegPose(
  species: WildlifeMotionSpecies,
  speed: number,
  elapsed: number,
  phase: number,
  legIndex: number,
): WildlifeLegPose {
  const safeSpeed = Number.isFinite(speed) ? Math.max(0, speed) : 0;
  const safeElapsed = Number.isFinite(elapsed) ? elapsed : 0;
  const safePhase = Number.isFinite(phase) ? phase : 0;
  const bird = species === 'guineafowl';
  const speedBlend = Math.min(1, safeSpeed / (bird ? 3.2 : 7));
  const frequency = bird ? 5.2 + speedBlend * 2.6 : 3.2 + speedBlend * 3.8;
  const amplitude = bird ? 0.16 + speedBlend * 0.22 : 0.12 + speedBlend * 0.48;
  const moving = safeSpeed > (bird ? 0.2 : 0.35);
  const diagonalOffset = bird
    ? (legIndex % 2 === 0 ? 0 : Math.PI)
    : ([0, 3].includes(legIndex) ? 0 : Math.PI);
  const stride = safeElapsed * frequency + safePhase + diagonalOffset;
  const swingWave = Math.sin(stride);
  const liftScale = bird ? 0.055 + speedBlend * 0.075 : 0.07 + speedBlend * 0.16;
  return {
    swing: moving ? swingWave * amplitude : 0,
    footLift: moving ? Math.max(0, swingWave) * liftScale : 0,
  };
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

export interface WildlifeHabitatResolution {
  x: number;
  z: number;
  velocityX: number;
  velocityZ: number;
  blocked: boolean;
}

/**
 * Keeps kinematic wildlife inside its valid roadside habitat. If a proposed
 * movement crosses a road, runway, water or another excluded surface, binary
 * search finds the last valid point and damps outward momentum.
 */
export function resolveWildlifeHabitatMovement(
  currentX: number,
  currentZ: number,
  nextX: number,
  nextZ: number,
  velocityX: number,
  velocityZ: number,
  isValid: (x: number, z: number) => boolean,
): WildlifeHabitatResolution {
  if (isValid(nextX, nextZ)) {
    return { x: nextX, z: nextZ, velocityX, velocityZ, blocked: false };
  }
  if (!isValid(currentX, currentZ)) {
    return { x: currentX, z: currentZ, velocityX: 0, velocityZ: 0, blocked: true };
  }

  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i++) {
    const mid = (low + high) * 0.5;
    const x = currentX + (nextX - currentX) * mid;
    const z = currentZ + (nextZ - currentZ) * mid;
    if (isValid(x, z)) low = mid;
    else high = mid;
  }

  const safeFraction = Math.max(0, low - 0.002);
  return {
    x: currentX + (nextX - currentX) * safeFraction,
    z: currentZ + (nextZ - currentZ) * safeFraction,
    velocityX: velocityX * 0.2,
    velocityZ: velocityZ * 0.2,
    blocked: true,
  };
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
