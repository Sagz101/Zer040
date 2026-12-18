import { CITY_SIGNAL_JUNCTIONS, CROSS_CONNECTORS, eastbankRouteX, westernFreightX } from './cityNetwork';
import { GAME_CONFIG } from './gameConfig';
import type {
  AdaptiveEscapeHabit,
  BeliefCellPeak,
  PoliceAwarenessState,
  PursuitUnitRole,
} from './policeBeliefSystem';
import { roadCenterX } from './worldData';

export type ContainmentRole = 'blockerFront' | 'flankLeft' | 'flankRight' | 'rearRammer' | 'patrol';

export interface PursuitUnitInput {
  id: string;
  kind: 'directorate' | 'police';
  x: number;
  z: number;
  chasing: boolean;
  isHoverBike?: boolean;
}

export interface ContainmentAssignment {
  id: string;
  kind: 'directorate' | 'police';
  role: ContainmentRole;
  tacticalRole: PursuitUnitRole;
  targetX: number;
  targetZ: number;
  desiredHeading: number;
  targetSpeed: number;
  intersectionZ: number;
  pitTargetSide?: -1 | 1;
}

export interface ContainmentSummary {
  intersectionZ: number | null;
  intersectionX: number | null;
  boxedInUnitsNearby: number;
  isBoxedIn: boolean;
  blockerAssigned: boolean;
  roleCounts: { chasers: number; blockers: number; spotters: number };
  assignments: ContainmentAssignment[];
}

const INTERSECTION_Z_ANCHORS: number[] = Array.from(
  new Set<number>([
    ...CROSS_CONNECTORS.map((c) => c.z),
    ...CITY_SIGNAL_JUNCTIONS.map((j) => j.z),
    -355,
  ]),
).sort((a, b) => a - b);

export function resolveCorridorCenterX(x: number, z: number): number {
  const m1 = roadCenterX(z);
  const west = westernFreightX(z);
  const east = eastbankRouteX(z);
  const dM1 = Math.abs(x - m1);
  const dWest = Math.abs(x - west);
  const dEast = Math.abs(x - east);
  if (dWest < dM1 && dWest < dEast && z > -25 && z < 280) return west;
  if (dEast < dM1 && dEast < dWest && z > -25 && z < 265) return east;
  return m1;
}

/**
 * Finds the nearest upcoming intersection Z anchor along the player's travel vector
 * so law units can race ahead and set up an angled intersection box-in.
 */
export function findUpcomingIntersectionZ(
  playerZ: number,
  playerSpeed: number,
  playerHeading: number,
): number {
  // Heading 0 moves in -Z direction (vz < 0)
  const vz = -Math.cos(playerHeading) * playerSpeed;
  const movingNorth = vz <= -1.2;
  const movingSouth = vz >= 1.2;

  let bestZ: number | null = null;
  let bestDist = Infinity;

  for (let i = 0; i < INTERSECTION_Z_ANCHORS.length; i++) {
    const az = INTERSECTION_Z_ANCHORS[i];
    const dz = az - playerZ;
    if (movingNorth) {
      if (dz <= -8 && dz >= -195) {
        const d = -dz;
        if (d < bestDist) {
          bestDist = d;
          bestZ = az;
        }
      }
    } else if (movingSouth) {
      if (dz >= 8 && dz <= 195) {
        if (dz < bestDist) {
          bestDist = dz;
          bestZ = az;
        }
      }
    } else {
      const d = Math.abs(dz);
      if (d < bestDist && d <= 85) {
        bestDist = d;
        bestZ = az;
      }
    }
  }

  if (bestZ !== null) return bestZ;

  // Fallback: nearest intersection anchor overall
  let fallbackZ = INTERSECTION_Z_ANCHORS[0];
  let fallbackD = Infinity;
  for (let i = 0; i < INTERSECTION_Z_ANCHORS.length; i++) {
    const d = Math.abs(INTERSECTION_Z_ANCHORS[i] - playerZ);
    if (d < fallbackD) {
      fallbackD = d;
      fallbackZ = INTERSECTION_Z_ANCHORS[i];
    }
  }
  return fallbackZ;
}

export function computeContainmentAssignments(params: {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  playerSpeed: number;
  onFoot: boolean;
  pursuitLevel: number;
  plateAlertActive: boolean;
  units: PursuitUnitInput[];
  awarenessState?: PoliceAwarenessState;
  searchPeaks?: BeliefCellPeak[];
  adaptiveHabit?: AdaptiveEscapeHabit | null;
  speedCapBoost?: number;
}): ContainmentSummary {
  const {
    playerX,
    playerZ,
    playerHeading,
    playerSpeed,
    onFoot,
    pursuitLevel,
    plateAlertActive,
    units,
    awarenessState = 'alerted',
    searchPeaks,
    adaptiveHabit = null,
    speedCapBoost = 0,
  } = params;

  const chasingUnits = units.filter((u) => u.chasing);
  if (chasingUnits.length === 0) {
    return {
      intersectionZ: null,
      intersectionX: null,
      boxedInUnitsNearby: 0,
      isBoxedIn: false,
      blockerAssigned: false,
      roleCounts: { chasers: 0, blockers: 0, spotters: 0 },
      assignments: [],
    };
  }

  const isSearching = awarenessState === 'searching' && Boolean(searchPeaks && searchPeaks.length > 0);
  const anchorX = isSearching ? searchPeaks![0].x : playerX;
  const anchorZ = isSearching ? searchPeaks![0].z : playerZ;

  const intersectionZ = findUpcomingIntersectionZ(anchorZ, isSearching ? 12 : playerSpeed, playerHeading);
  let intersectionX = resolveCorridorCenterX(anchorX, intersectionZ);
  if (adaptiveHabit === 'service' && intersectionZ >= -25 && intersectionZ <= 280) {
    intersectionX = intersectionX * 0.45 + westernFreightX(intersectionZ) * 0.55;
  } else if (adaptiveHabit === 'market' && intersectionZ >= -25 && intersectionZ <= 280) {
    intersectionX = intersectionX * 0.45 + eastbankRouteX(intersectionZ) * 0.55;
  }

  const fwdX = -Math.sin(playerHeading);
  const fwdZ = -Math.cos(playerHeading);
  const rightX = Math.cos(playerHeading);
  const rightZ = -Math.sin(playerHeading);

  // Prioritize aggressive 040 Directorate Land Rovers for lead intersection cutoff & pinch roles
  const ranked = [...chasingUnits].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'directorate' ? -1 : 1;
    const da = Math.hypot(a.x - intersectionX, a.z - intersectionZ);
    const db = Math.hypot(b.x - intersectionX, b.z - intersectionZ);
    return da - db;
  });

  const assignments: ContainmentAssignment[] = [];
  let blockerAssigned = false;
  const roleCounts = { chasers: 0, blockers: 0, spotters: 0 };

  const adaptMult = 1 + Math.max(0, Math.min(GAME_CONFIG.pursuit.adaptiveSpeedCapBoost, speedCapBoost));

  const baseDirSpeed =
    (onFoot
      ? 22.5
      : pursuitLevel >= 3
        ? 39.5
        : pursuitLevel === 2
          ? 36.5
          : pursuitLevel === 1
            ? 33.5
            : plateAlertActive
              ? 31.5
              : 29.0) * adaptMult;

  const basePolSpeed =
    (onFoot
      ? 19.0
      : pursuitLevel >= 3
        ? 34.0
        : pursuitLevel === 2
          ? 31.0
          : 26.5) * adaptMult;

  const roleSequence: ContainmentRole[] = ['blockerFront', 'flankLeft', 'flankRight', 'rearRammer'];

  for (let idx = 0; idx < ranked.length; idx++) {
    const unit = ranked[idx];
    const role: ContainmentRole = idx < roleSequence.length ? roleSequence[idx] : idx % 2 === 0 ? 'flankLeft' : 'flankRight';
    const baseSpeed = unit.kind === 'directorate' ? baseDirSpeed : basePolSpeed;

    const tacticalRole: PursuitUnitRole =
      role === 'blockerFront'
        ? 'blocker'
        : unit.isHoverBike && idx >= 2
          ? 'spotter'
          : 'chaser';

    if (tacticalRole === 'blocker') roleCounts.blockers++;
    else if (tacticalRole === 'spotter') roleCounts.spotters++;
    else roleCounts.chasers++;

    let targetX = anchorX;
    let targetZ = anchorZ;
    let targetSpeed = baseSpeed;
    let desiredHeading = Math.atan2(-(anchorX - unit.x), -(anchorZ - unit.z));
    let pitTargetSide: -1 | 1 | undefined;

    if (isSearching && searchPeaks && searchPeaks.length > 0) {
      // Searching mode: sweep highest-probability belief grid cells rather than snapping to player
      const peak =
        role === 'blockerFront'
          ? { x: intersectionX, z: intersectionZ }
          : searchPeaks[idx % searchPeaks.length];
      targetX = peak.x;
      targetZ = peak.z;
      targetSpeed = baseSpeed * (role === 'blockerFront' ? 0.95 : 0.85);
      desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
    } else if (onFoot) {
      // Box the pedestrian from front/sides at tight 3.5m cordon
      const angle = (idx / Math.max(1, ranked.length)) * Math.PI * 2;
      targetX = playerX + Math.sin(angle) * 3.6;
      targetZ = playerZ + Math.cos(angle) * 3.6;
      desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
    } else if (role === 'blockerFront') {
      blockerAssigned = true;
      const distToIx = Math.hypot(unit.x - intersectionX, unit.z - intersectionZ);
      // Race ahead to the upcoming intersection and angle across player's path
      if (distToIx > 9.5) {
        const sideOffset = unit.x >= intersectionX ? 1.2 : -1.2;
        targetX = intersectionX + sideOffset;
        targetZ = intersectionZ;
        targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 3.5 : 1.5);
        desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
      } else {
        // Hold diagonal roadblock stance across player's lane at the intersection
        const laneClamp = Math.max(-7.5, Math.min(7.5, playerX - intersectionX));
        targetX = intersectionX + laneClamp * 0.65;
        targetZ = intersectionZ;
        targetSpeed = Math.abs(playerSpeed) > 6 ? baseSpeed * 0.55 : 0;
        desiredHeading = playerHeading + (unit.x >= playerX ? -0.78 : 0.78);
      }
    } else if (role === 'flankLeft') {
      const dist = Math.hypot(unit.x - playerX, unit.z - playerZ);
      const commitPit = pursuitLevel >= 2 && dist < 17 && Math.abs(playerSpeed) > 10;
      if (commitPit) {
        pitTargetSide = -1;
        // Aim slightly ahead/into rear-left quarter fender for authentic PIT spinout
        targetX = playerX - rightX * 1.95 - fwdX * 1.65;
        targetZ = playerZ - rightZ * 1.95 - fwdZ * 1.65;
        targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 3.4 : 1.8);
      } else {
        const pinchDist = dist < 12 ? 2.65 : 3.6;
        targetX = playerX - rightX * pinchDist + fwdX * 1.4;
        targetZ = playerZ - rightZ * pinchDist + fwdZ * 1.4;
        targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 2.0 : 0.5);
      }
      desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
    } else if (role === 'flankRight') {
      const dist = Math.hypot(unit.x - playerX, unit.z - playerZ);
      const commitPit = pursuitLevel >= 2 && dist < 17 && Math.abs(playerSpeed) > 10;
      if (commitPit) {
        pitTargetSide = 1;
        targetX = playerX + rightX * 1.95 - fwdX * 1.65;
        targetZ = playerZ + rightZ * 1.95 - fwdZ * 1.65;
        targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 3.4 : 1.8);
      } else {
        const pinchDist = dist < 12 ? 2.65 : 3.6;
        targetX = playerX + rightX * pinchDist + fwdX * 1.4;
        targetZ = playerZ + rightZ * pinchDist + fwdZ * 1.4;
        targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 2.0 : 0.5);
      }
      desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
    } else {
      // rearRammer closes behind to finish the box-in
      targetX = playerX - fwdX * 3.8;
      targetZ = playerZ - fwdZ * 3.8;
      targetSpeed = baseSpeed + (unit.kind === 'directorate' ? 1.5 : 0);
      desiredHeading = Math.atan2(-(targetX - unit.x), -(targetZ - unit.z));
    }

    assignments.push({
      id: unit.id,
      kind: unit.kind,
      role,
      tacticalRole,
      targetX,
      targetZ,
      desiredHeading,
      targetSpeed,
      intersectionZ,
      pitTargetSide,
    });
  }

  // Evaluate whether player is currently boxed in (2+ units within 8.8m & player slowed < 4.5 m/s & not in blind search)
  let boxedInUnitsNearby = 0;
  for (let i = 0; i < chasingUnits.length; i++) {
    const u = chasingUnits[i];
    if (Math.hypot(u.x - playerX, u.z - playerZ) <= 8.8) {
      boxedInUnitsNearby++;
    }
  }
  const isBoxedIn = !onFoot && !isSearching && boxedInUnitsNearby >= 2 && Math.abs(playerSpeed) < 4.5;

  return {
    intersectionZ,
    intersectionX,
    boxedInUnitsNearby,
    isBoxedIn,
    blockerAssigned,
    roleCounts,
    assignments,
  };
}
