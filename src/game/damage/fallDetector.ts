import { CRASH_DAMAGE_CONFIG } from './crashDamageConfig';
import {
  computeNormalImpactSpeed,
  type DamageableEntity,
  type ImpactEventPayload,
  type Vec3Like,
} from './damageable';

export interface FallTrackState {
  grounded: boolean;
  airborne: boolean;
  vy: number;
  leaveGroundY: number;
  peakY: number;
  airTimeSec: number;
  lastFallDropM: number;
  lastLandingImpactSpeedMs: number;
  killZoneTriggered: boolean;
}

export function createFallTrackState(initialY = 0): FallTrackState {
  return {
    grounded: true,
    airborne: false,
    vy: 0,
    leaveGroundY: initialY,
    peakY: initialY,
    airTimeSec: 0,
    lastFallDropM: 0,
    lastLandingImpactSpeedMs: 0,
    killZoneTriggered: false,
  };
}

export type SurfaceHeightSampler = (x: number, z: number, refY: number) => number;

/**
 * Computes approximate terrain surface normal via central finite differences.
 */
export function sampleSurfaceNormal(
  x: number,
  z: number,
  refY: number,
  sampleSurfaceY: SurfaceHeightSampler,
  probeStepM = 0.65,
): Vec3Like {
  const hL = sampleSurfaceY(x - probeStepM, z, refY);
  const hR = sampleSurfaceY(x + probeStepM, z, refY);
  const hB = sampleSurfaceY(x, z - probeStepM, refY);
  const hF = sampleSurfaceY(x, z + probeStepM, refY);
  const nx = hL - hR;
  const ny = 2 * probeStepM;
  const nz = hB - hF;
  const len = Math.hypot(nx, ny, nz) || 1;
  return { x: nx / len, y: ny / len, z: nz / len };
}

export interface VerticalFallStepInput {
  dt: number;
  prevX: number;
  prevY: number;
  prevZ: number;
  nextX: number;
  nextZ: number;
  vx: number;
  vz: number;
  fallState: FallTrackState;
  damageable: DamageableEntity;
  sampleSurfaceY: SurfaceHeightSampler;
  gravityMs2?: number;
  edgeDetachDropM?: number;
  killZoneY?: number;
  /** Optional launch upward speed when explicitly jumping/ejecting. */
  slopeLaunchBoostVy?: number;
}

export interface VerticalFallStepResult {
  y: number;
  landed: boolean;
  fallDropM: number;
  impactSpeedMs: number;
  impactEvent: ImpactEventPayload | null;
  hitKillZone: boolean;
}

/**
 * Tracks ground departure height, integrates gravity when driving off cliffs/edges,
 * sweeps ray/segment substeps along velocity to prevent ground tunneling,
 * computes landing impact speed along the terrain normal, and enforces map kill-zone triggers.
 */
export function stepVerticalFallAndSurface(input: VerticalFallStepInput): VerticalFallStepResult {
  const {
    dt,
    prevX,
    prevY,
    prevZ,
    nextX,
    nextZ,
    vx,
    vz,
    fallState,
    damageable,
    sampleSurfaceY,
  } = input;

  const safeDt = Math.max(0.0005, Math.min(0.1, dt));
  const gravity = input.gravityMs2 ?? CRASH_DAMAGE_CONFIG.gravityMs2;
  const detachDrop = input.edgeDetachDropM ?? CRASH_DAMAGE_CONFIG.edgeDetachDropM;
  const killZoneY = input.killZoneY ?? CRASH_DAMAGE_CONFIG.killZoneY;

  damageable.stepCooldown(safeDt);

  const prevSurfaceY = sampleSurfaceY(prevX, prevZ, prevY);
  const targetSurfaceY = sampleSurfaceY(nextX, nextZ, prevY);

  // Check if a grounded entity just drove off a cliff, ledge, or elevated flyover deck.
  if (fallState.grounded && !fallState.airborne) {
    const dropFromPrev = prevY - targetSurfaceY;
    if (dropFromPrev > detachDrop) {
      fallState.grounded = false;
      fallState.airborne = true;
      fallState.leaveGroundY = prevY;
      fallState.peakY = prevY;
      fallState.airTimeSec = 0;
      const terrainSlopeVy = input.slopeLaunchBoostVy ?? Math.min(2.5, Math.max(-3, (targetSurfaceY - prevSurfaceY) / safeDt * 0.25));
      fallState.vy = Math.min(3.5, terrainSlopeVy);
    } else {
      // Smoothly follow continuous slopes without snapping across sudden drops.
      const clampedY = targetSurfaceY;
      if (clampedY <= killZoneY && !fallState.killZoneTriggered) {
        fallState.killZoneTriggered = true;
        damageable.triggerKillZone({ x: nextX, y: clampedY, z: nextZ });
        return {
          y: clampedY,
          landed: false,
          fallDropM: 0,
          impactSpeedMs: 0,
          impactEvent: null,
          hitKillZone: true,
        };
      }
      return {
        y: clampedY,
        landed: false,
        fallDropM: 0,
        impactSpeedMs: 0,
        impactEvent: null,
        hitKillZone: false,
      };
    }
  }

  // Airborne integration + swept vertical anti-tunneling substeps along velocity
  fallState.airTimeSec += safeDt;
  fallState.vy = Math.max(-CRASH_DAMAGE_CONFIG.maxFallSpeedMs, fallState.vy - gravity * safeDt);
  const rawNextY = prevY + fallState.vy * safeDt;
  fallState.peakY = Math.max(fallState.peakY, prevY, rawNextY);

  if (rawNextY <= killZoneY && !fallState.killZoneTriggered) {
    fallState.killZoneTriggered = true;
    fallState.vy = 0;
    fallState.airborne = false;
    damageable.triggerKillZone({ x: nextX, y: rawNextY, z: nextZ });
    return {
      y: rawNextY,
      landed: false,
      fallDropM: Math.max(0, fallState.peakY - rawNextY),
      impactSpeedMs: Math.abs(fallState.vy),
      impactEvent: null,
      hitKillZone: true,
    };
  }

  const totalVertMove = Math.abs(rawNextY - prevY);
  const totalHorizMove = Math.hypot(nextX - prevX, nextZ - prevZ);
  const substeps = Math.max(
    1,
    Math.min(
      CRASH_DAMAGE_CONFIG.maxSweptSubsteps,
      Math.ceil(Math.max(totalVertMove / 0.55, totalHorizMove / 1.5)),
    ),
  );

  for (let step = 1; step <= substeps; step++) {
    const frac = step / substeps;
    const sx = prevX + (nextX - prevX) * frac;
    const sz = prevZ + (nextZ - prevZ) * frac;
    const sy = prevY + (rawNextY - prevY) * frac;
    const groundAtStep = sampleSurfaceY(sx, sz, sy);

    if (groundAtStep <= killZoneY && sy <= killZoneY && !fallState.killZoneTriggered) {
      fallState.killZoneTriggered = true;
      damageable.triggerKillZone({ x: sx, y: sy, z: sz });
      return {
        y: sy,
        landed: false,
        fallDropM: Math.max(0, fallState.peakY - sy),
        impactSpeedMs: Math.abs(fallState.vy),
        impactEvent: null,
        hitKillZone: true,
      };
    }

    if (sy <= groundAtStep && fallState.vy <= 0.25) {
      const landY = groundAtStep;
      const fallDropM = Math.max(0, fallState.peakY - landY);
      const normal = sampleSurfaceNormal(sx, sz, landY, sampleSurfaceY);
      const normalSpeed = computeNormalImpactSpeed({ x: vx, y: fallState.vy, z: vz }, normal);
      // Use at least downward vertical impact speed so high falls always register cleanly.
      const impactSpeedMs = Math.max(normalSpeed, Math.abs(fallState.vy));

      fallState.grounded = true;
      fallState.airborne = false;
      fallState.lastFallDropM = fallDropM;
      fallState.lastLandingImpactSpeedMs = impactSpeedMs;
      fallState.vy = 0;

      let impactEvent: ImpactEventPayload | null = null;
      if (fallDropM > damageable.safeFallHeightM || impactSpeedMs > damageable.toleranceMs) {
        impactEvent = damageable.takeImpact({
          impactSpeedMs,
          normal,
          point: { x: sx, y: landY, z: sz },
          fallHeightM: fallDropM,
          source: 'fall',
        });
      }

      return {
        y: landY,
        landed: true,
        fallDropM,
        impactSpeedMs,
        impactEvent,
        hitKillZone: false,
      };
    }
  }

  return {
    y: rawNextY,
    landed: false,
    fallDropM: 0,
    impactSpeedMs: 0,
    impactEvent: null,
    hitKillZone: false,
  };
}
