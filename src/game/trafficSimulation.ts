import { getPlayerCarSpec } from './progressionData';
import type { StaticCollider } from './collisionPhysics';
import { sweepCircleStaticColliders } from './collisionPhysics';
import { resolveDynamicVehicleImpulse } from './dynamicVehicleCollision';

export type TrafficBodyKind =
  | 'minibus'
  | 'truck'
  | 'bicycle'
  | 'kabaza'
  | 'ev'
  | 'shuttle'
  | 'sedan'
  | 'emergency'
  | 'police'
  | 'directorate'
  | 'policeHoverBike'
  | 'directorateHoverBike'
  | 'playerCar'
  | 'playerTruck';

export interface VehicleBoxSpec {
  halfW: number;
  halfL: number;
  mass: number;
}

export const VEHICLE_BOX_SPECS: Record<TrafficBodyKind, VehicleBoxSpec> = {
  bicycle: { halfW: 0.44, halfL: 0.98, mass: 0.25 },
  kabaza: { halfW: 0.48, halfL: 1.08, mass: 0.42 },
  policeHoverBike: { halfW: 0.62, halfL: 1.42, mass: 0.55 },
  directorateHoverBike: { halfW: 0.64, halfL: 1.45, mass: 0.6 },
  ev: { halfW: 1.02, halfL: 2.22, mass: 1.0 },
  sedan: { halfW: 1.04, halfL: 2.35, mass: 1.05 },
  emergency: { halfW: 1.18, halfL: 2.8, mass: 1.75 },
  playerCar: { halfW: 1.06, halfL: 2.42, mass: 1.15 },
  minibus: { halfW: 1.14, halfL: 2.75, mass: 1.6 },
  police: { halfW: 1.12, halfL: 2.52, mass: 1.65 },
  directorate: { halfW: 1.16, halfL: 2.58, mass: 1.9 },
  shuttle: { halfW: 1.24, halfL: 3.15, mass: 2.4 },
  truck: { halfW: 1.26, halfL: 3.25, mass: 2.7 },
  playerTruck: { halfW: 1.28, halfL: 3.3, mass: 2.8 },
};

export interface PlayerCarCollisionSpec {
  halfW: number;
  halfL: number;
  sweptRadius: number;
  mass: number;
  brakeMult: number;
}

function clampVal(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function getPlayerCarCollisionSpec(
  carId?: string,
  isHeavyTruck = false,
  isHoverBike = false,
): PlayerCarCollisionSpec {
  if (isHoverBike) {
    return { halfW: 0.62, halfL: 1.42, sweptRadius: 0.72, mass: 0.58, brakeMult: 1.18 };
  }
  if (isHeavyTruck) {
    return { halfW: 1.28, halfL: 3.3, sweptRadius: 1.45, mass: 2.8, brakeMult: 0.78 };
  }
  const spec = getPlayerCarSpec(carId);
  const halfL = clampVal(spec.targetHorizM * 0.5, 1.9, 4.15);
  const halfW = clampVal(halfL * 0.44, 0.94, 1.24);
  const sweptRadius = clampVal(halfW * 1.12, 0.98, 1.48);
  const mass = Number((halfL * halfW * 0.48).toFixed(2));
  return {
    halfW: Number(halfW.toFixed(2)),
    halfL: Number(halfL.toFixed(2)),
    sweptRadius: Number(sweptRadius.toFixed(2)),
    mass,
    brakeMult: spec.brakeMult ?? 1.0,
  };
}

/**
 * Computes Three.js Y-rotation heading for a vehicle whose nose faces local -Z,
 * given world velocity or forward step (vx, vz).
 * Moving pure North (vx=0, vz<0) returns 0; moving pure South (vx=0, vz>0) returns Math.PI.
 */
export function headingFromVelocityXZ(vx: number, vz: number): number {
  if (Math.abs(vx) < 1e-6 && Math.abs(vz) < 1e-6) return 0;
  return Math.atan2(-vx, -vz);
}

export function shortestAngleDelta(target: number, current: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export interface SolidObbBody {
  id: string;
  kind: TrafficBodyKind;
  x: number;
  z: number;
  /** Previous fixed-step position, used for continuous pair collision checks. */
  previousX?: number;
  previousZ?: number;
  heading: number;
  speed: number;
  dir?: 1 | -1;
  corridor?: string;
  laneOffset?: number;
  isStaticObstacle?: boolean;
  customHalfW?: number;
  customHalfL?: number;
  /** Vertical centre of the vehicle collision volume in world metres. */
  elevation?: number;
  /** Half-height of the collision volume; defaults to a road-vehicle profile. */
  halfHeight?: number;
  /** Set when post-solve static depenetration had to correct this vehicle. */
  staticCollisionResolved?: boolean;
}

/** Collision volumes are centred above the road surface; flyover traffic must use deck height. */
export function getTrafficCollisionCenterElevation(
  groundElevation: number,
  gradeSeparatedElevation?: number,
): number {
  return (gradeSeparatedElevation ?? groundElevation) + 0.9;
}

/** Vehicle headings already point in the direction of travel; do not apply dir a second time. */
export function computeClosingSpeedAlongNormal(
  a: Pick<SolidObbBody, 'heading' | 'speed'>,
  b: Pick<SolidObbBody, 'heading' | 'speed'>,
  nx: number,
  nz: number,
): number {
  const aVx = -Math.sin(a.heading) * a.speed;
  const aVz = -Math.cos(a.heading) * a.speed;
  const bVx = -Math.sin(b.heading) * b.speed;
  const bVz = -Math.cos(b.heading) * b.speed;
  return (aVx - bVx) * nx + (aVz - bVz) * nz;
}



export interface PedestrianHazardPosition {
  x: number;
  z: number;
  active?: boolean;
}

/**
 * Calculates a safe approach speed for a road vehicle when a pedestrian is
 * directly ahead in its swept path. Sidewalk users outside the vehicle corridor
 * do not trigger braking. The returned value never exceeds the requested speed.
 */
export function getPedestrianApproachSpeedLimit(
  vehicle: Pick<SolidObbBody, 'x' | 'z' | 'heading' | 'speed'>,
  pedestrians: readonly PedestrianHazardPosition[],
  halfWidth: number,
  halfLength: number,
  requestedSpeed: number,
  deceleration = 5.2,
  lateralClearance = 0.85,
  standOffDistance = 1.25,
): number {
  const forwardX = -Math.sin(vehicle.heading);
  const forwardZ = -Math.cos(vehicle.heading);
  let speedLimit = Math.max(0, requestedSpeed);
  for (const pedestrian of pedestrians) {
    if (pedestrian.active === false) continue;
    const dx = pedestrian.x - vehicle.x;
    const dz = pedestrian.z - vehicle.z;
    const forwardDistance = dx * forwardX + dz * forwardZ;
    if (forwardDistance <= 0) continue;
    const lateralDistance = Math.abs(dx * forwardZ - dz * forwardX);
    if (lateralDistance > halfWidth + lateralClearance) continue;
    const availableStoppingDistance = forwardDistance - halfLength - standOffDistance;
    const safeSpeed = Math.sqrt(Math.max(0, 2 * Math.max(0.1, deceleration) * availableStoppingDistance));
    speedLimit = Math.min(speedLimit, safeSpeed);
    if (speedLimit <= 0.05) return 0;
  }
  return speedLimit;
}



export interface StaticVehiclePositionResolution {
  x: number;
  z: number;
  hit: boolean;
}

/**
 * Revalidates dynamic vehicle-pair corrections against static world geometry.
 * Pairwise separation can push a vehicle into a wall even when its own swept
 * movement was clear, so every non-player body is conservatively depenetrated.
 */
export function resolveVehicleBodiesAgainstStaticColliders(
  bodies: SolidObbBody[],
  resolvePosition: (x: number, z: number, radius: number, elevation: number) => StaticVehiclePositionResolution,
  skipIndex = -1,
): number {
  let corrected = 0;
  for (let i = 0; i < bodies.length; i++) {
    if (i === skipIndex) continue;
    const body = bodies[i];
    if (body.isStaticObstacle) continue;
    const spec = VEHICLE_BOX_SPECS[body.kind];
    const halfW = body.customHalfW ?? spec.halfW;
    const halfL = body.customHalfL ?? spec.halfL;
    const radius = Math.hypot(halfW, halfL) * 0.84;
    const resolved = resolvePosition(body.x, body.z, radius, body.elevation ?? 0);
    if (!resolved.hit) continue;
    body.x = resolved.x;
    body.z = resolved.z;
    body.speed = 0;
    body.staticCollisionResolved = true;
    corrected++;
  }
  return corrected;
}

export interface ObbOverlapResult {
  collided: boolean;
  nx: number;
  nz: number;
  penetration: number;
}

const _satResult: ObbOverlapResult = { collided: false, nx: 0, nz: 0, penetration: 0 };

/**
 * Exact 2D OBB Separating Axis Theorem overlap test in XZ plane.
 * Returns normalized push vector (nx, nz) pointing from A toward B.
 */
export function testVehicleObbOverlap(
  a: SolidObbBody,
  b: SolidObbBody,
  padding = 0.08,
  out: ObbOverlapResult = _satResult,
): ObbOverlapResult {
  // The road network now contains bridges and flyovers. Vehicles on separate
  // vertical levels must not collide merely because their XZ projections overlap.
  // Legacy bodies default to a shared ground-road collision centre.
  const verticalGap = Math.abs((a.elevation ?? 0) - (b.elevation ?? 0));
  const verticalReach = (a.halfHeight ?? 0.9) + (b.halfHeight ?? 0.9);
  if (verticalGap >= verticalReach) {
    out.collided = false;
    out.penetration = 0;
    return out;
  }

  const specA = VEHICLE_BOX_SPECS[a.kind];
  const specB = VEHICLE_BOX_SPECS[b.kind];
  const hwA = (a.customHalfW ?? specA.halfW) + padding * 0.5;
  const hlA = (a.customHalfL ?? specA.halfL) + padding * 0.5;
  const hwB = (b.customHalfW ?? specB.halfW) + padding * 0.5;
  const hlB = (b.customHalfL ?? specB.halfL) + padding * 0.5;

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const maxReach = hlA + hwA + hlB + hwB;
  if (dx * dx + dz * dz > maxReach * maxReach) {
    out.collided = false;
    return out;
  }

  const sinA = Math.sin(a.heading);
  const cosA = Math.cos(a.heading);
  const fxA = -sinA;
  const fzA = -cosA;
  const rxA = cosA;
  const rzA = -sinA;

  const sinB = Math.sin(b.heading);
  const cosB = Math.cos(b.heading);
  const fxB = -sinB;
  const fzB = -cosB;
  const rxB = cosB;
  const rzB = -sinB;

  let minPen = Infinity;
  let bestNx = 1;
  let bestNz = 0;

  // Test the 4 local face axes: A-forward, A-right, B-forward, B-right
  const axes0x = fxA, axes0z = fzA;
  const axes1x = rxA, axes1z = rzA;
  const axes2x = fxB, axes2z = fzB;
  const axes3x = rxB, axes3z = rzB;

  for (let i = 0; i < 4; i++) {
    const ux = i === 0 ? axes0x : i === 1 ? axes1x : i === 2 ? axes2x : axes3x;
    const uz = i === 0 ? axes0z : i === 1 ? axes1z : i === 2 ? axes2z : axes3z;
    const centerProj = dx * ux + dz * uz;
    const absProj = centerProj < 0 ? -centerProj : centerProj;

    const rA =
      hlA * Math.abs(fxA * ux + fzA * uz) +
      hwA * Math.abs(rxA * ux + rzA * uz);
    const rB =
      hlB * Math.abs(fxB * ux + fzB * uz) +
      hwB * Math.abs(rxB * ux + rzB * uz);

    const pen = rA + rB - absProj;
    if (pen <= 0) {
      out.collided = false;
      return out;
    }
    if (pen < minPen) {
      minPen = pen;
      const sign = centerProj >= 0 ? 1 : -1;
      bestNx = ux * sign;
      bestNz = uz * sign;
    }
  }

  out.collided = true;
  out.nx = bestNx;
  out.nz = bestNz;
  out.penetration = minPen;
  return out;
}

export interface LaneObstacleRef {
  x: number;
  z: number;
  radius: number;
  blocksLane: boolean;
}

/**
 * Checks the swept space behind a ground vehicle before authorising a short reverse
 * recovery. The check is corridor-local, elevation-aware and includes static lane props.
 */
export function isTrafficReversePathClear(
  selfIndex: number,
  axis: 'x' | 'z',
  x: number,
  z: number,
  dir: 1 | -1,
  vehicles: readonly SolidObbBody[],
  obstacles: readonly LaneObstacleRef[],
  clearance = 8,
): boolean {
  const self = selfIndex >= 0 ? vehicles[selfIndex] : undefined;
  if (!self) return false;
  const selfSpec = VEHICLE_BOX_SPECS[self.kind];
  const reverseDir = -dir;
  const selfElevation = self.elevation ?? 0;
  const selfHalfHeight = self.halfHeight ?? 0.9;
  for (let i = 0; i < vehicles.length; i++) {
    if (i === selfIndex) continue;
    const other = vehicles[i];
    if (Math.abs((other.elevation ?? 0) - selfElevation) >= selfHalfHeight + (other.halfHeight ?? 0.9)) continue;
    const longitudinal = (axis === 'x' ? other.x - x : other.z - z) * reverseDir;
    if (longitudinal < -1 || longitudinal > clearance + selfSpec.halfL) continue;
    const lateral = Math.abs((axis === 'x' ? other.z - z : other.x - x));
    const otherSpec = VEHICLE_BOX_SPECS[other.kind];
    if (lateral < selfSpec.halfW + otherSpec.halfW + 0.65) return false;
  }
  for (const obstacle of obstacles) {
    if (!obstacle.blocksLane) continue;
    const longitudinal = (axis === 'x' ? obstacle.x - x : obstacle.z - z) * reverseDir;
    if (longitudinal < -1 || longitudinal > clearance + selfSpec.halfL) continue;
    const lateral = Math.abs((axis === 'x' ? obstacle.z - z : obstacle.x - x));
    if (lateral < selfSpec.halfW + obstacle.radius + 0.65) return false;
  }
  return true;
}

export interface LanePlanInput {
  selfIndex: number;
  selfKind: TrafficBodyKind;
  corridor: string;
  axis?: 'z' | 'x';
  x: number;
  z: number;
  dir: 1 | -1;
  laneOffset: number;
  targetLaneOffset: number;
  desiredCruiseSpeed: number;
  currentSpeed: number;
  laneChangeCooldown: number;
  multiLaneAllowed: boolean;
  roadCenterAtZ: number;
  candidateLanes: number[];
  vehicles: SolidObbBody[];
  obstacles: LaneObstacleRef[];
}

export interface LanePlanResult {
  targetLaneOffset: number;
  targetSpeed: number;
  overtaking: boolean;
  laneChanged: boolean;
  /** True when the selected lane still contains a static obstruction ahead. */
  blockedByObstacle: boolean;
  blockingDistance: number;
  /** True when every usable lane is blocked by a static obstruction or stopped vehicle. */
  carriagewayBlocked: boolean;
  /** Number of distinct lane paths blocked within the detection horizon. */
  blockedLaneCount: number;
  /** Number of distinct lane paths evaluated. */
  evaluatedLaneCount: number;
}

/**
 * Evaluates traffic vehicles and road obstacles ahead in the current corridor.
 * Commands smooth lane changes to overtake slower cars or dodge barriers/parked cars,
 * allows multi-lane side-by-side cruising, and prevents rear-end overlap.
 */
export function planTrafficLaneAndOvertake(input: LanePlanInput): LanePlanResult {
  const {
    selfIndex,
    selfKind,
    axis = 'z',
    x,
    z,
    dir,
    laneOffset,
    targetLaneOffset,
    desiredCruiseSpeed,
    laneChangeCooldown,
    roadCenterAtZ,
    candidateLanes,
    vehicles,
    obstacles,
  } = input;

  const selfSpec = VEHICLE_BOX_SPECS[selfKind];
  const selfBody = selfIndex >= 0 ? vehicles[selfIndex] : undefined;
  const selfElevation = selfBody?.elevation ?? 0;
  const selfHalfHeight = selfBody?.halfHeight ?? 0.9;
  const lookAheadDist = selfKind === 'truck' || selfKind === 'shuttle' ? 38 : 32;
  const isXAxis = axis === 'x';

  const evaluateLane = (candOffset: number) => {
    const candLatCoord = roadCenterAtZ + candOffset;
    let minGapAhead = Infinity;
    let leadSpeed = desiredCruiseSpeed;
    let blockedByObstacle = false;
    let oncomingRisk = false;
    let safeToEnter = true;

    // 1. Check obstacles near candidate lane path
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      if (!obs.blocksLane) continue;
      const ahead = isXAxis ? (obs.x - x) * dir : (obs.z - z) * dir;
      if (ahead < -4 || ahead > lookAheadDist) continue;
      const lateral = Math.abs((isXAxis ? obs.z : obs.x) - candLatCoord);
      if (lateral < selfSpec.halfW + obs.radius + 0.65) {
        blockedByObstacle = true;
        if (ahead < minGapAhead) {
          minGapAhead = ahead;
          leadSpeed = 0;
        }
      }
    }

    // 2. Check all active vehicles (traffic, patrol cars, player)
    for (let i = 0; i < vehicles.length; i++) {
      if (i === selfIndex) continue;
      const other = vehicles[i];
      const oSpec = VEHICLE_BOX_SPECS[other.kind];
      const verticalGap = Math.abs((other.elevation ?? 0) - selfElevation);
      if (verticalGap >= selfHalfHeight + (other.halfHeight ?? 0.9)) continue;
      const lateral = Math.abs((isXAxis ? other.z : other.x) - candLatCoord);
      const safeLat = selfSpec.halfW + oSpec.halfW + 0.55;
      if (lateral > safeLat) continue;

      const relForward = isXAxis ? (other.x - x) * dir : (other.z - z) * dir; // >0 means in front along travel direction
      const safeLongBack = -(selfSpec.halfL + oSpec.halfL + 6.5);
      const safeLongFront = selfSpec.halfL + oSpec.halfL + 11.5;

      // Side-by-side / adjacent gap safety check when entering a new lane
      if (relForward >= safeLongBack && relForward <= safeLongFront) {
        safeToEnter = false;
      }

      // Check oncoming vehicle danger if lane crosses near centerline
      if (other.dir !== undefined && other.dir !== dir) {
        if (relForward > -4 && relForward < 52) {
          oncomingRisk = true;
          safeToEnter = false;
        }
      }

      if (relForward > 0 && relForward < lookAheadDist) {
        const netGap = relForward - (selfSpec.halfL + oSpec.halfL);
        if (netGap < minGapAhead) {
          minGapAhead = netGap;
          leadSpeed = other.dir !== undefined && other.dir !== dir ? 0 : Math.max(0, other.speed);
        }
      }
    }

    return {
      candOffset,
      minGapAhead,
      leadSpeed,
      blockedByObstacle,
      oncomingRisk,
      safeToEnter,
    };
  };

  // Evaluate every distinct lane path, not just the current and intended lanes.
  // This lets the controller distinguish a single blocked lane (safe to pass)
  // from a carriageway-wide obstruction (stop and request route recovery).
  const laneOffsets = [...new Set([laneOffset, targetLaneOffset, ...candidateLanes].map((v) => Math.round(v * 100) / 100))];
  const laneEvaluations = laneOffsets.map((offset) => evaluateLane(offset));
  const isLaneImpassable = (ev: ReturnType<typeof evaluateLane>): boolean =>
    (ev.blockedByObstacle && ev.minGapAhead < 26) ||
    (ev.minGapAhead < 8 && ev.leadSpeed < 0.8);
  const blockedLaneCount = laneEvaluations.filter(isLaneImpassable).length;
  const carriagewayBlocked = laneEvaluations.length > 0 && blockedLaneCount === laneEvaluations.length;

  // Evaluate current lane and target lane
  const currentEval = evaluateLane(laneOffset);
  const currentTargetEval =
    Math.abs(targetLaneOffset - laneOffset) > 0.35 ? evaluateLane(targetLaneOffset) : currentEval;

  const needsPassForObstacle =
    currentEval.blockedByObstacle && currentEval.minGapAhead < 28;
  const needsPassForSlowCar =
    currentEval.minGapAhead < 23 &&
    currentEval.leadSpeed < desiredCruiseSpeed * 0.9;

  let chosenLane = targetLaneOffset;
  let laneChanged = false;
  let overtaking = Math.abs(targetLaneOffset - laneOffset) > 0.45;
  let activeEval = currentTargetEval;

  if (
    selfKind !== 'bicycle' &&
    laneChangeCooldown <= 0 &&
    (needsPassForObstacle || needsPassForSlowCar || currentTargetEval.blockedByObstacle)
  ) {
    let bestCandidate: ReturnType<typeof evaluateLane> | null = null;
    let bestScore = -Infinity;

    for (let i = 0; i < candidateLanes.length; i++) {
      const cand = candidateLanes[i];
      if (Math.abs(cand - laneOffset) < 1.2) continue;
      const ev = evaluateLane(cand);
      if (!ev.safeToEnter || ev.oncomingRisk) continue;
      if (ev.blockedByObstacle && ev.minGapAhead < 24) continue;

      // Prefer lanes with much larger ahead clearance, slight preference for outer passing lanes
      const clearanceScore = Math.min(40, ev.minGapAhead);
      const speedScore = ev.leadSpeed * 0.7;
      const distPenalty = Math.abs(cand - laneOffset) * 0.25;
      const score = clearanceScore + speedScore - distPenalty;

      if (ev.minGapAhead > currentEval.minGapAhead + 6 && score > bestScore) {
        bestScore = score;
        bestCandidate = ev;
      }
    }

    if (bestCandidate) {
      chosenLane = bestCandidate.candOffset;
      laneChanged = true;
      overtaking = true;
      activeEval = bestCandidate;
    }
  }

  // Compute safe target speed along chosen lane
  let targetSpeed = carriagewayBlocked ? 0 : overtaking ? Math.min(28, desiredCruiseSpeed * 1.18) : desiredCruiseSpeed;
  const stopBuffer = selfSpec.halfL + 1.8;

  if (activeEval.minGapAhead < 6.0) {
    targetSpeed = 0;
  } else if (activeEval.minGapAhead < 14.0) {
    const ratio = Math.max(0, (activeEval.minGapAhead - stopBuffer) / 12.0);
    targetSpeed = Math.min(targetSpeed, activeEval.leadSpeed * (0.65 + 0.35 * ratio));
  } else if (activeEval.minGapAhead < 24.0) {
    targetSpeed = Math.min(targetSpeed, Math.max(activeEval.leadSpeed, desiredCruiseSpeed * 0.55));
  }

  // Connected-junction control. Arrival-time gap acceptance replaces the
  // previous binary "someone is nearby" test: vehicles already clearing the
  // box retain priority, while approaching cross-traffic is evaluated by ETA.
  const controlledJunctions: Array<{ x: number; z: number; radius: number }> = [
    { x: 0, z: 330, radius: 17 },
    { x: 0, z: 260, radius: 17 },
    { x: 0, z: 210, radius: 17 },
    { x: 0, z: 125, radius: 17 },
    { x: -96, z: 145, radius: 18 },
    { x: 0, z: 45, radius: 19 },
    { x: -96, z: 45, radius: 16 },
    { x: 88, z: 45, radius: 16 },
  ];
  const ownForwardX = isXAxis ? dir : 0;
  const ownForwardZ = isXAxis ? 0 : dir;
  for (const junction of controlledJunctions) {
    const dxToBox = junction.x - x;
    const dzToBox = junction.z - z;
    const along = dxToBox * ownForwardX + dzToBox * ownForwardZ;
    const lateral = Math.abs(dxToBox * -ownForwardZ + dzToBox * ownForwardX);
    const stopLine = junction.radius + selfSpec.halfL + 2.2;
    if (along < -junction.radius || along > junction.radius + 58 || lateral > 25) continue;

    // Smoothly reduce speed toward a comfortable stop line. Do not crawl at
    // junctions that are clear; approach speed is governed by stopping distance.
    const distanceToLine = Math.max(0, along - stopLine);
    const comfortableDecel = 5.2;
    if (distanceToLine > 0.25) {
      const approachSpeed = Math.sqrt(2 * comfortableDecel * distanceToLine);
      targetSpeed = Math.min(targetSpeed, approachSpeed);
    }

    const ownEta = Math.max(0, along - junction.radius) / Math.max(2.2, input.currentSpeed);
    let mustYield = false;

    for (let i = 0; i < vehicles.length; i++) {
      if (i === selfIndex) continue;
      const other = vehicles[i];
      const verticalGap = Math.abs((other.elevation ?? 0) - selfElevation);
      if (verticalGap >= selfHalfHeight + (other.halfHeight ?? 0.9)) continue;

      const ox = other.x - junction.x;
      const oz = other.z - junction.z;
      const distanceToCentre = Math.hypot(ox, oz);
      const otherForwardX = -Math.sin(other.heading);
      const otherForwardZ = -Math.cos(other.heading);
      const alignment = otherForwardX * ownForwardX + otherForwardZ * ownForwardZ;
      const crossTraffic = Math.abs(alignment) < 0.72;
      const inConflictBox = distanceToCentre < junction.radius + 5.5;

      if (inConflictBox) {
        // Never enter while a crossing vehicle occupies the shared conflict box.
        if (crossTraffic || distanceToCentre < junction.radius * 0.78) {
          mustYield = true;
          break;
        }
        continue;
      }

      if (!crossTraffic || other.speed < 0.8 || distanceToCentre > 58) continue;
      // Project the other vehicle onto its own approach. Only traffic moving
      // toward this junction can claim a gap; vehicles travelling away do not.
      const otherToCentre = -ox * otherForwardX - oz * otherForwardZ;
      if (otherToCentre < -junction.radius || otherToCentre > 58) continue;
      const otherEta = Math.max(0, otherToCentre - junction.radius) / Math.max(2.2, other.speed);
      const lateralMiss = Math.abs(ox * -otherForwardZ + oz * otherForwardX);
      if (lateralMiss > junction.radius + 9) continue;

      // First-arrival gap acceptance with a conservative clearance margin.
      // A near-simultaneous arrival yields to the vehicle approaching from the
      // right, consistent with left-hand-traffic junction conventions.
      const arrivesFirst = otherEta + 0.9 < ownEta;
      const nearSimultaneous = Math.abs(otherEta - ownEta) <= 0.9;
      const otherIsOnRight = (oz * ownForwardX - ox * ownForwardZ) > 0;
      if (arrivesFirst || (nearSimultaneous && otherIsOnRight)) {
        mustYield = true;
      }
    }

    if (mustYield) {
      const yieldDistance = Math.max(0, along - stopLine);
      const safeCrawl = yieldDistance > 4 ? Math.min(2.0, Math.sqrt(2 * comfortableDecel * yieldDistance)) : 0;
      targetSpeed = Math.min(targetSpeed, safeCrawl);
    }
  }

  // Queue anticipation propagates braking upstream. Looking beyond the nearest
  // bumper prevents a fast vehicle from accelerating into a queue whose lead
  // vehicle is already stopped at a signal, junction, obstruction or merge.
  const queueDirectionX = isXAxis ? dir : 0;
  const queueDirectionZ = isXAxis ? 0 : dir;
  let queueLead: SolidObbBody | undefined;
  let queueGap = Infinity;
  let queueSpeed = desiredCruiseSpeed;
  for (let i = 0; i < vehicles.length; i++) {
    if (i === selfIndex) continue;
    const other = vehicles[i];
    if (other.corridor !== input.corridor || (other.dir !== undefined && other.dir !== dir)) continue;
    const verticalGap = Math.abs((other.elevation ?? 0) - selfElevation);
    if (verticalGap >= selfHalfHeight + (other.halfHeight ?? 0.9)) continue;
    const ox = other.x - x;
    const oz = other.z - z;
    const ahead = ox * queueDirectionX + oz * queueDirectionZ;
    if (ahead <= 0 || ahead > 72) continue;
    const lateral = Math.abs(ox * -queueDirectionZ + oz * queueDirectionX);
    if (lateral > selfSpec.halfW + VEHICLE_BOX_SPECS[other.kind].halfW + 1.1) continue;
    const gap = ahead - selfSpec.halfL - VEHICLE_BOX_SPECS[other.kind].halfL;
    if (gap < queueGap) {
      queueGap = gap;
      queueLead = other;
      queueSpeed = Math.max(0, other.speed);
    }
  }
  if (queueLead && queueGap < 38) {
    const desiredGap = 3.2 + input.currentSpeed * 1.05;
    const gapError = Math.max(0, queueGap - desiredGap);
    const queueFollowSpeed = queueSpeed + Math.min(9, gapError * 0.48);
    targetSpeed = Math.min(targetSpeed, queueFollowSpeed);
    if (queueGap < 4.2) targetSpeed = 0;
  }

  return {
    targetLaneOffset: chosenLane,
    targetSpeed: Math.max(0, targetSpeed),
    overtaking,
    laneChanged,
    blockedByObstacle: activeEval.blockedByObstacle,
    blockingDistance: activeEval.blockedByObstacle ? activeEval.minGapAhead : Infinity,
    carriagewayBlocked,
    blockedLaneCount,
    evaluatedLaneCount: laneEvaluations.length,
  };
}

/**
 * Detects fast vehicle pairs whose paths crossed between fixed-step endpoints.
 * A conservative swept-circle test supplies continuous detection; the existing
 * OBB solver remains responsible for contacts that still overlap at the endpoint.
 * Swept contacts are rewound to first closest approach and receive the same
 * mass-aware momentum exchange as ordinary dynamic contacts.
 */
export function resolveSweptVehiclePairs(
  bodies: SolidObbBody[],
  skipPlayerIndex = -1,
): number {
  let resolved = 0;
  for (let i = 0; i < bodies.length; i++) {
    const a = bodies[i];
    if (a.isStaticObstacle) continue;
    const a0x = a.previousX ?? a.x;
    const a0z = a.previousZ ?? a.z;
    const avx = a.x - a0x;
    const avz = a.z - a0z;
    for (let j = i + 1; j < bodies.length; j++) {
      if (i === skipPlayerIndex || j === skipPlayerIndex) continue;
      const b = bodies[j];
      if (b.isStaticObstacle) continue;
      const verticalGap = Math.abs((a.elevation ?? 0) - (b.elevation ?? 0));
      if (verticalGap >= (a.halfHeight ?? 0.9) + (b.halfHeight ?? 0.9)) continue;
      // Endpoint overlaps are handled by the OBB penetration solver below.
      if (testVehicleObbOverlap(a, b, 0.14).collided) continue;
      const b0x = b.previousX ?? b.x;
      const b0z = b.previousZ ?? b.z;
      const bvx = b.x - b0x;
      const bvz = b.z - b0z;
      const r0x = b0x - a0x;
      const r0z = b0z - a0z;
      const rvx = bvx - avx;
      const rvz = bvz - avz;
      const relativeTravelSq = rvx * rvx + rvz * rvz;
      if (relativeTravelSq < 1e-8) continue;
      const t = Math.max(0, Math.min(1, -(r0x * rvx + r0z * rvz) / relativeTravelSq));
      const dx = r0x + rvx * t;
      const dz = r0z + rvz * t;
      const distance = Math.hypot(dx, dz);
      const specA = VEHICLE_BOX_SPECS[a.kind];
      const specB = VEHICLE_BOX_SPECS[b.kind];
      // 0.78 of each OBB circumradius balances corner coverage with false positives.
      const radiusA = Math.hypot(a.customHalfW ?? specA.halfW, a.customHalfL ?? specA.halfL) * 0.78;
      const radiusB = Math.hypot(b.customHalfW ?? specB.halfW, b.customHalfL ?? specB.halfL) * 0.78;
      if (distance > radiusA + radiusB) continue;
      // At an exact centre-line crossing the separation vector is zero; use
      // the opposing relative travel direction to define a stable impact normal.
      const nx = distance > 1e-5 ? dx / distance : -rvx / Math.sqrt(relativeTravelSq);
      const nz = distance > 1e-5 ? dz / distance : -rvz / Math.sqrt(relativeTravelSq);
      const velocityA = { x: -Math.sin(a.heading) * a.speed, z: -Math.cos(a.heading) * a.speed };
      const velocityB = { x: -Math.sin(b.heading) * b.speed, z: -Math.cos(b.heading) * b.speed };
      const impulse = resolveDynamicVehicleImpulse({
        velocityA, velocityB, normalX: nx, normalZ: nz,
        massA: specA.mass, massB: specB.mass, restitution: 0.035, friction: 0.3,
      });
      if (!impulse.collided) continue;
      const contactAx = a0x + avx * t;
      const contactAz = a0z + avz * t;
      const contactBx = b0x + bvx * t;
      const contactBz = b0z + bvz * t;
      const invA = 1 / Math.max(0.01, specA.mass);
      const invB = 1 / Math.max(0.01, specB.mass);
      const invSum = invA + invB;
      const correction = Math.max(0, radiusA + radiusB - distance) + 0.035;
      a.x = contactAx - nx * correction * (invA / invSum);
      a.z = contactAz - nz * correction * (invA / invSum);
      b.x = contactBx + nx * correction * (invB / invSum);
      b.z = contactBz + nz * correction * (invB / invSum);
      a.previousX = a.x; a.previousZ = a.z;
      b.previousX = b.x; b.previousZ = b.z;
      const applySweptMotion = (body: SolidObbBody, vx: number, vz: number) => {
        const mag = Math.hypot(vx, vz);
        if (mag <= 0.18) {
          body.speed = 0;
          return;
        }
        const fwdDot = -Math.sin(body.heading) * vx - Math.cos(body.heading) * vz;
        const reversing = body.speed < -0.1 || fwdDot < 0;
        const targetHeading = headingFromVelocityXZ(reversing ? -vx : vx, reversing ? -vz : vz);
        let delta = targetHeading - body.heading;
        while (delta > Math.PI) delta -= Math.PI * 2;
        while (delta < -Math.PI) delta += Math.PI * 2;
        const maxYawStep = 0.6; // ~34° cap avoids sideways lane snapping on glancing swept hits
        body.heading += Math.max(-maxYawStep, Math.min(maxYawStep, delta));
        body.speed = reversing ? -mag : mag;
      };
      applySweptMotion(a, impulse.velocityA.x, impulse.velocityA.z);
      applySweptMotion(b, impulse.velocityB.x, impulse.velocityB.z);
      resolved++;
    }
  }
  return resolved;
}

/**
 * Resolves pairwise solid OBB overlaps across dynamic vehicles (2 solver passes)
 * so cars never penetrate or pass through one another.
 */
export function resolveSolidVehiclePairs(
  bodies: SolidObbBody[],
  iterations = 2,
  skipPlayerIndex = -1,
): number {
  let collisionsResolved = 0;
  const n = bodies.length;
  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < n; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < n; j++) {
        const b = bodies[j];
        if (a.isStaticObstacle && b.isStaticObstacle) continue;
        // Skip player-vs-AI here if player has dedicated swept hit handling, OR include player gently
        if (i === skipPlayerIndex || j === skipPlayerIndex) continue;

        const res = testVehicleObbOverlap(a, b, 0.14);
        if (!res.collided) continue;
        collisionsResolved++;

        const mA = a.isStaticObstacle ? 9999 : VEHICLE_BOX_SPECS[a.kind].mass;
        const mB = b.isStaticObstacle ? 9999 : VEHICLE_BOX_SPECS[b.kind].mass;
        const invA = a.isStaticObstacle ? 0 : 1 / mA;
        const invB = b.isStaticObstacle ? 0 : 1 / mB;
        const invSum = invA + invB;
        if (invSum <= 0) continue;

        const push = res.penetration + 0.04;
        const shareA = invA / invSum;
        const shareB = invB / invSum;
        a.x -= res.nx * push * shareA;
        a.z -= res.nz * push * shareA;
        b.x += res.nx * push * shareB;
        b.z += res.nz * push * shareB;

        // Exchange normal and tangential momentum using vehicle mass. Static
        // obstacles have zero inverse mass; dynamic contacts preserve momentum.
        const velocityA = {
          x: a.isStaticObstacle ? 0 : -Math.sin(a.heading) * a.speed,
          z: a.isStaticObstacle ? 0 : -Math.cos(a.heading) * a.speed,
        };
        const velocityB = {
          x: b.isStaticObstacle ? 0 : -Math.sin(b.heading) * b.speed,
          z: b.isStaticObstacle ? 0 : -Math.cos(b.heading) * b.speed,
        };
        const impulse = resolveDynamicVehicleImpulse({
          velocityA,
          velocityB,
          normalX: res.nx,
          normalZ: res.nz,
          massA: a.isStaticObstacle ? 0 : mA,
          massB: b.isStaticObstacle ? 0 : mB,
          restitution: 0.045,
          friction: 0.38,
        });
        if (impulse.collided) {
          const applyBodyMotion = (body: SolidObbBody, vx: number, vz: number) => {
            const mag = Math.hypot(vx, vz);
            if (mag <= 0.18) {
              body.speed = 0;
              return;
            }
            const fwdDot = -Math.sin(body.heading) * vx - Math.cos(body.heading) * vz;
            const reversing = body.speed < -0.1 && fwdDot < 0;
            body.speed = reversing ? -mag : mag;
            body.heading = headingFromVelocityXZ(reversing ? -vx : vx, reversing ? -vz : vz);
          };
          if (!a.isStaticObstacle) applyBodyMotion(a, impulse.velocityA.x, impulse.velocityA.z);
          if (!b.isStaticObstacle) applyBodyMotion(b, impulse.velocityB.x, impulse.velocityB.z);
        }
      }
    }
  }
  return collisionsResolved;
}

/**
 * Resolves positional OBB overlap between the player body and AI vehicles so no car
 * passes through the player hull, respecting customHalfW/customHalfL on the player.
 */
export function resolvePlayerObbPush(
  bodies: SolidObbBody[],
  playerIndex: number,
): { pushX: number; pushZ: number; hitCount: number } {
  if (playerIndex < 0 || playerIndex >= bodies.length) {
    return { pushX: 0, pushZ: 0, hitCount: 0 };
  }
  const player = bodies[playerIndex];
  let pushX = 0;
  let pushZ = 0;
  let hitCount = 0;

  for (let i = 0; i < bodies.length; i++) {
    if (i === playerIndex) continue;
    const other = bodies[i];
    if (other.isStaticObstacle) continue;
    const res = testVehicleObbOverlap(player, other, 0.1);
    if (!res.collided) continue;
    hitCount++;
    const push = res.penetration + 0.03;
    const dx = -res.nx * push * 0.72;
    const dz = -res.nz * push * 0.72;
    player.x += dx;
    player.z += dz;
    pushX += dx;
    pushZ += dz;
    other.x += res.nx * push * 0.28;
    other.z += res.nz * push * 0.28;
  }

  return { pushX, pushZ, hitCount };
}

export interface CorridorWrapOptions {
  z: number;
  dir: 1 | -1;
  minZ: number;
  maxZ: number;
  playerZ: number;
  lockedCorridor: boolean;
  windowRadius?: number;
}

export interface CorridorWrapResult {
  wrapped: boolean;
  effMinZ: number;
  effMaxZ: number;
  baseWrapZ: number;
}

/**
 * Determines whether a traffic vehicle truly left its corridor or local player window,
 * preventing per-frame re-wrapping thrash when a corridor's bounds exceed windowRadius from playerZ.
 */
export function computeWrappedCorridorZ(opts: CorridorWrapOptions): CorridorWrapResult {
  const windowR = opts.windowRadius ?? 220;
  const clampR = Math.max(100, windowR - 15);
  const outOfBounds = opts.z < opts.minZ || opts.z > opts.maxZ;

  let effMinZ = opts.minZ;
  let effMaxZ = opts.maxZ;
  const clampedMin = Math.max(opts.minZ, opts.playerZ - clampR);
  const clampedMax = Math.min(opts.maxZ, opts.playerZ + clampR);
  const overlapsPlayerWindow = clampedMax - clampedMin >= 36;
  if (!opts.lockedCorridor && overlapsPlayerWindow) {
    effMinZ = clampedMin;
    effMaxZ = clampedMax;
  }

  const outOfPlayerWindow =
    !opts.lockedCorridor && overlapsPlayerWindow && Math.abs(opts.z - opts.playerZ) > windowR;
  const wrapped = outOfBounds || outOfPlayerWindow;
  const baseWrapZ = opts.dir === -1 ? effMaxZ : effMinZ;
  return { wrapped, effMinZ, effMaxZ, baseWrapZ };
}

export interface DeterministicGroundKinematicState {
  x: number;
  z: number;
  heading: number;
  speed: number;
  steerSmoothed: number;
  hitCount: number;
}

export interface DeterministicGroundInput {
  accel: number; // -1..1
  steer: number; // -1..1
  brake: boolean;
  boost: boolean;
}

/**
 * Pure fixed-step ground vehicle kinematic stepper for 60 Hz determinism & per-car handling verification.
 */
export function stepDeterministicGroundKinematic(
  state: DeterministicGroundKinematicState,
  input: DeterministicGroundInput,
  dt: number,
  colliders: readonly StaticCollider[],
  surfaceFn: (x: number, z: number) => 'tarmac' | 'gravel',
  carId?: string,
): DeterministicGroundKinematicState {
  if (!Number.isFinite(dt) || dt <= 0) return { ...state };
  const safeDt = Math.min(dt, 0.05);
  const safeAccel = Number.isFinite(input.accel) ? Math.max(-1, Math.min(1, input.accel)) : 0;
  const safeSteer = Number.isFinite(input.steer) ? Math.max(-1, Math.min(1, input.steer)) : 0;
  const safeBoost = input.boost === true;
  const safeBrake = input.brake === true;
  const spec = getPlayerCarSpec(carId);
  const colSpec = getPlayerCarCollisionSpec(carId, false, false);
  const surface = surfaceFn(state.x, state.z);

  const maxSpeed = 37 * spec.topSpeedMult * (safeBoost ? 1.38 : 1.0);
  const accelRate = 18.5 * spec.accelMult * (safeBoost ? 1.8 : 1.0);
  const brakeMult = colSpec.brakeMult;

  let speed = state.speed;
  if (safeBrake) {
    const dampFactor = Math.exp(-7.2 * brakeMult * safeDt);
    speed = speed * dampFactor;
    if (Math.abs(speed) < 0.02) speed = 0;
  } else if (safeAccel > 0) {
    speed = Math.min(maxSpeed, speed + accelRate * safeAccel * safeDt);
  } else if (safeAccel < 0) {
    if (speed > 1) {
      speed = Math.max(0, speed - 25 * brakeMult * safeDt);
    } else {
      speed = Math.max(-10, speed + 12 * safeAccel * safeDt);
    }
  } else {
    speed = speed * Math.exp(-1.8 * safeDt);
  }

  const grip = surface === 'gravel' ? spec.gravelGripMult : spec.tarmacGripMult;
  // Steering is progressive: responsive at low speed, calmer at motorway speed.
  // Use the filtered steering input (not the raw key/touch value) to avoid snap turns.
  const speedAbs = Math.abs(speed);
  const highSpeedStability = 1 - 0.38 * Math.max(0, Math.min(1, (speedAbs - 14) / 23));
  const steerRate = 2.15 * spec.steerMult * grip * highSpeedStability * (safeBoost ? 0.72 : 1.0);
  const speedFactor = Math.min(1, speedAbs / 7);
  const dirSign = speed >= -0.2 ? 1 : -1;
  const steerDamp = 1 - Math.exp(-10 * safeDt);
  const steerSmoothed = state.steerSmoothed + (safeSteer - state.steerSmoothed) * steerDamp;
  const heading = state.heading + steerSmoothed * steerRate * speedFactor * dirSign * safeDt;

  const fwdX = -Math.sin(heading);
  const fwdZ = -Math.cos(heading);
  const nextX = state.x + fwdX * speed * safeDt;
  const nextZ = state.z + fwdZ * speed * safeDt;
  const res = sweepCircleStaticColliders(state.x, state.z, nextX, nextZ, colSpec.sweptRadius, colliders);

  let outX = res.x;
  let outZ = res.z;
  let hitCount = state.hitCount;
  if (res.hit) {
    hitCount++;
    const intoWall = -(fwdX * res.nx + fwdZ * res.nz);
    speed = intoWall > 0.6 && Math.abs(speed) * 3.6 > 14 ? 0 : speed * 0.66;
    outX += res.nx * 0.08;
    outZ += res.nz * 0.08;
  }

  return {
    x: outX,
    z: outZ,
    heading,
    speed,
    steerSmoothed,
    hitCount,
  };
}
