/**
 * Pure map-query helpers for Rural Bandit Ambush eligibility, 300m exclusion zones,
 * cellular signal estimation (0-4 bars), and forward off-frustum escapable spawn selection.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { SeededRng } from './rng';
import { LANDMARKS, groundHeightAt } from '../worldData';
import { REGIONAL_ROAD_SEGMENTS } from '../regionalRoadNetwork';
import { MOUNTAIN_ROAD_DEFS, sampleMountainRoadAt } from '../mountainRoads';
import { REGIONAL_SETTLEMENTS } from '../regionalWorld';
import { RANDOM_ROAD_CHECK_SPOTS } from '../randomTrafficChecks';

export type RoadClassTag = 'urban' | 'm1Trunk' | 'rural' | 'mountainRural' | 'offroad';

export interface RoadClassification {
  tag: RoadClassTag;
  isRural: boolean;
  corridorId: string;
  corridorName: string;
  corridorWidthM: number;
  speedLimitKmh: number;
  tangentX: number;
  tangentZ: number;
  centerX: number;
  centerZ: number;
}

export interface ExclusionResult {
  excluded: boolean;
  reason: string;
  nearestSource: string | null;
  nearestDistM: number;
}

export interface AmbushSpawnSite {
  x: number;
  y: number;
  z: number;
  tangentX: number;
  tangentZ: number;
  heading: number;
  corridorId: string;
  corridorName: string;
  corridorWidthM: number;
  roadTag: 'rural' | 'mountainRural';
  distAheadM: number;
}

function closestPointOnSegmentXZ(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): { cx: number; cz: number; dist: number; tx: number; tz: number } {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const len = Math.hypot(vx, vz) || 1;
  const tx = vx / len;
  const tz = vz / len;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (pz - z1) * vz) / (len * len)));
  const cx = x1 + t * vx;
  const cz = z1 + t * vz;
  return { cx, cz, dist: Math.hypot(px - cx, pz - cz), tx, tz };
}

function findMountainCorridorGeometry(
  routeId: string,
  x: number,
  z: number,
): { cx: number; cz: number; tx: number; tz: number; nameEn: string } {
  const def = MOUNTAIN_ROAD_DEFS.find((r) => r.id === routeId);
  if (!def || def.waypoints.length < 2) {
    return { cx: x, cz: z, tx: 0, tz: -1, nameEn: routeId };
  }
  let bestDist = Infinity;
  let best = { cx: x, cz: z, tx: 0, tz: -1 };
  for (let i = 0; i < def.waypoints.length - 1; i++) {
    const a = def.waypoints[i];
    const b = def.waypoints[i + 1];
    const proj = closestPointOnSegmentXZ(x, z, a.x, a.z, b.x, b.z);
    if (proj.dist < bestDist) {
      bestDist = proj.dist;
      best = { cx: proj.cx, cz: proj.cz, tx: proj.tx, tz: proj.tz };
    }
  }
  return { ...best, nameEn: def.nameEn };
}

export function classifyRoadLocation(x: number, z: number): RoadClassification {
  const padding = AMBUSH_CONFIG.map.ruralRoadDetectionPaddingM;

  // 1. Check mountain rural passes first (use route.halfWidth, never width)
  const mtnSample = sampleMountainRoadAt(x, z);
  if (mtnSample && mtnSample.dist <= mtnSample.halfWidth + padding) {
    const geom = findMountainCorridorGeometry(mtnSample.routeId, x, z);
    return {
      tag: 'mountainRural',
      isRural: true,
      corridorId: mtnSample.routeId,
      corridorName: geom.nameEn,
      corridorWidthM: mtnSample.halfWidth * 2,
      speedLimitKmh: mtnSample.speedLimitKmh,
      tangentX: geom.tx,
      tangentZ: geom.tz,
      centerX: geom.cx,
      centerZ: geom.cz,
    };
  }

  // 2. Check named regional rural segments
  let bestSeg: (typeof REGIONAL_ROAD_SEGMENTS)[number] | null = null;
  let bestProj: ReturnType<typeof closestPointOnSegmentXZ> | null = null;
  let bestSegDist = Infinity;
  for (const seg of REGIONAL_ROAD_SEGMENTS) {
    if (!seg.start || !seg.end) continue;
    const proj = closestPointOnSegmentXZ(x, z, seg.start.x, seg.start.z, seg.end.x, seg.end.z);
    if (proj.dist <= seg.width * 0.5 + padding && proj.dist < bestSegDist) {
      bestSegDist = proj.dist;
      bestSeg = seg;
      bestProj = proj;
    }
  }
  if (bestSeg && bestProj) {
    return {
      tag: 'rural',
      isRural: true,
      corridorId: `${bestSeg.from}_${bestSeg.to}`,
      corridorName: `${bestSeg.from} → ${bestSeg.to}`,
      corridorWidthM: bestSeg.width,
      speedLimitKmh: bestSeg.speedLimitKmh,
      tangentX: bestProj.tx,
      tangentZ: bestProj.tz,
      centerX: bestProj.cx,
      centerZ: bestProj.cz,
    };
  }

  // 3. Urban core vs M1 trunk vs offroad
  if (Math.abs(x) <= 135 && z >= 200 && z <= 460) {
    return {
      tag: 'urban',
      isRural: false,
      corridorId: 'urban_core',
      corridorName: 'Lilongwe Urban Grid',
      corridorWidthM: 22,
      speedLimitKmh: 50,
      tangentX: 0,
      tangentZ: -1,
      centerX: x,
      centerZ: z,
    };
  }

  if (Math.abs(x) <= 55 && z >= -360 && z <= 460) {
    return {
      tag: 'm1Trunk',
      isRural: false,
      corridorId: 'm1_trunk',
      corridorName: 'M1 Trunk Highway',
      corridorWidthM: 23,
      speedLimitKmh: 80,
      tangentX: 0,
      tangentZ: -1,
      centerX: 0,
      centerZ: z,
    };
  }

  return {
    tag: 'offroad',
    isRural: false,
    corridorId: 'offroad',
    corridorName: 'Open Countryside',
    corridorWidthM: 0,
    speedLimitKmh: 40,
    tangentX: 0,
    tangentZ: -1,
    centerX: x,
    centerZ: z,
  };
}

export function checkAmbushExclusionZones(
  x: number,
  z: number,
  extraExcludedPoints: ReadonlyArray<{ id: string; x: number; z: number }> = [],
): ExclusionResult {
  let nearestDist = Infinity;
  let nearestSource: string | null = null;
  let blockReason = 'clear';

  const checkPoint = (id: string, px: number, pz: number, radiusM: number, label: string) => {
    const d = Math.hypot(x - px, z - pz);
    if (d < nearestDist) {
      nearestDist = d;
      nearestSource = id;
    }
    if (d < radiusM && blockReason === 'clear') {
      blockReason = `within ${Math.round(d)}m of ${label} (${id})`;
    }
  };

  for (const s of REGIONAL_SETTLEMENTS) {
    checkPoint(s.id, s.x, s.z, AMBUSH_CONFIG.map.settlementExclusionRadiusM, 'settlement');
  }
  for (const hub of AMBUSH_CONFIG.map.hubLocations) {
    checkPoint(hub.id, hub.x, hub.z, AMBUSH_CONFIG.map.hubExclusionRadiusM, 'hub');
  }
  for (const strip of AMBUSH_CONFIG.map.airstripLocations) {
    checkPoint(strip.id, strip.x, strip.z, AMBUSH_CONFIG.map.airstripExclusionRadiusM, 'airstrip');
  }
  for (const garage of LANDMARKS.garages) {
    checkPoint(garage.id, garage.x, garage.z, AMBUSH_CONFIG.map.garageExclusionRadiusM, 'garage');
  }
  for (const fuel of LANDMARKS.fuelStops) {
    checkPoint(fuel.id, fuel.x, fuel.z, AMBUSH_CONFIG.map.garageExclusionRadiusM, 'fuelStop');
  }
  for (const spot of RANDOM_ROAD_CHECK_SPOTS) {
    checkPoint(spot.id, spot.roadX, spot.roadZ, AMBUSH_CONFIG.map.checkpointExclusionRadiusM, 'roadCheck');
  }
  for (const extra of extraExcludedPoints) {
    checkPoint(extra.id, extra.x, extra.z, AMBUSH_CONFIG.map.checkpointExclusionRadiusM, 'checkpoint');
  }

  return {
    excluded: blockReason !== 'clear',
    reason: blockReason,
    nearestSource,
    nearestDistM: Math.round(nearestDist),
  };
}

export function getCellularSignalBars(
  x: number,
  z: number,
  overrideBars: number | null = null,
): 0 | 1 | 2 | 3 | 4 {
  if (overrideBars !== null && Number.isFinite(overrideBars)) {
    return Math.max(0, Math.min(4, Math.round(overrideBars))) as 0 | 1 | 2 | 3 | 4;
  }

  let bestScore = 0;

  // Urban core & M1 trunk coverage
  const distToTrunk = Math.hypot(x * 0.85, Math.max(0, Math.abs(z) - 420));
  if (distToTrunk < AMBUSH_CONFIG.map.trunkSignalRangeM) {
    bestScore = Math.max(
      bestScore,
      4 * (1 - distToTrunk / AMBUSH_CONFIG.map.trunkSignalRangeM),
    );
  }

  // Regional settlement cell towers
  for (const s of REGIONAL_SETTLEMENTS) {
    const d = Math.hypot(x - s.x, z - s.z);
    if (d < AMBUSH_CONFIG.map.settlementSignalRangeM) {
      bestScore = Math.max(
        bestScore,
        3.8 * (1 - d / AMBUSH_CONFIG.map.settlementSignalRangeM),
      );
    }
  }

  // Mountain passes suffer terrain attenuation
  const road = classifyRoadLocation(x, z);
  if (road.tag === 'mountainRural') {
    bestScore *= AMBUSH_CONFIG.map.mountainAttenuationFactor;
  }

  const clamped = Math.max(0, Math.min(4, Math.round(bestScore)));
  return clamped as 0 | 1 | 2 | 3 | 4;
}

/**
 * Checks whether a point sits on an open highway stretch eligible for opportunistic
 * highway bandit roadblocks (excludes Capital urban core and immediate hubs/garages/airstrips).
 * Note: classifyRoadLocation() and checkAmbushExclusionZones() keep their strict 300m rural
 * semantics for unit tests and police signal logic.
 */
export function isOpenHighwayBanditZone(
  x: number,
  z: number,
  extraExcludedPoints: ReadonlyArray<{ id: string; x: number; z: number }> = [],
): boolean {
  const road = classifyRoadLocation(x, z);
  if (road.isRural) {
    return !checkAmbushExclusionZones(x, z, extraExcludedPoints).excluded;
  }
  if (road.tag !== 'm1Trunk') return false;
  // Keep Capital urban core & immediate garage/airstrip/active-roadblock aprons safe
  if (z > 195 || z < -410) return false;
  const stationBufferM = 48;
  for (const s of REGIONAL_SETTLEMENTS) {
    if (Math.hypot(x - s.x, z - s.z) < 180) return false;
  }
  for (const hub of AMBUSH_CONFIG.map.hubLocations) {
    // Only protect player spawn & main roundabout; active roadblocks arrive via extraExcludedPoints
    if (hub.id === 'roadblockDefault') continue;
    if (Math.hypot(x - hub.x, z - hub.z) < 65) return false;
  }
  for (const strip of AMBUSH_CONFIG.map.airstripLocations) {
    if (Math.hypot(x - strip.x, z - strip.z) < 85) return false;
  }
  for (const g of LANDMARKS.garages) {
    if (Math.hypot(x - g.x, z - g.z) < stationBufferM) return false;
  }
  for (const f of LANDMARKS.fuelStops) {
    if (Math.hypot(x - f.x, z - f.z) < stationBufferM) return false;
  }
  for (const spot of RANDOM_ROAD_CHECK_SPOTS) {
    if (Math.hypot(x - spot.roadX, z - spot.roadZ) < 28) return false;
  }
  for (const extra of extraExcludedPoints) {
    if (Math.hypot(x - extra.x, z - extra.z) < 70) return false;
  }
  return true;
}

export function findForwardEscapableAmbushSite(
  playerX: number,
  playerZ: number,
  playerHeading: number,
  rng: SeededRng,
  extraExcludedPoints: ReadonlyArray<{ id: string; x: number; z: number }> = [],
  allowOpenHighway = true,
): AmbushSpawnSite | null {
  const fwdX = -Math.sin(playerHeading);
  const fwdZ = -Math.cos(playerHeading);

  const minD = AMBUSH_CONFIG.director.minSpawnAheadM;
  const maxD = AMBUSH_CONFIG.director.maxSpawnAheadM;
  const step = AMBUSH_CONFIG.director.probeStepM;

  const ruralCandidates: AmbushSpawnSite[] = [];
  const highwayCandidates: AmbushSpawnSite[] = [];

  for (let dist = minD; dist <= maxD; dist += step) {
    const probeX = playerX + fwdX * dist;
    const probeZ = playerZ + fwdZ * dist;
    const road = classifyRoadLocation(probeX, probeZ);
    const isRuralOk =
      road.isRural &&
      road.corridorWidthM >= AMBUSH_CONFIG.map.minCorridorWidthM &&
      !checkAmbushExclusionZones(road.centerX, road.centerZ, extraExcludedPoints).excluded;
    const isHighwayOk =
      allowOpenHighway &&
      !isRuralOk &&
      road.tag === 'm1Trunk' &&
      isOpenHighwayBanditZone(road.centerX, road.centerZ, extraExcludedPoints);

    if (!isRuralOk && !isHighwayOk) continue;

    // Ensure point is forward of player (never behind)
    const dx = road.centerX - playerX;
    const dz = road.centerZ - playerZ;
    const actualDist = Math.hypot(dx, dz);
    if (actualDist < minD * 0.78) continue;
    const fwdDot = (dx * fwdX + dz * fwdZ) / Math.max(1, actualDist);
    if (fwdDot <= 0.1) continue;

    // Orient tangent to align along direction away from / facing player cleanly
    const alignDot = road.tangentX * fwdX + road.tangentZ * fwdZ;
    const tx = alignDot >= 0 ? road.tangentX : -road.tangentX;
    const tz = alignDot >= 0 ? road.tangentZ : -road.tangentZ;
    const heading = Math.atan2(-tx, -tz);

    const candidate: AmbushSpawnSite = {
      x: road.centerX,
      y: groundHeightAt(road.centerX, road.centerZ),
      z: road.centerZ,
      tangentX: tx,
      tangentZ: tz,
      heading,
      corridorId: road.corridorId,
      corridorName: road.corridorName,
      corridorWidthM: Math.max(AMBUSH_CONFIG.map.minCorridorWidthM, road.corridorWidthM),
      roadTag: road.tag === 'mountainRural' ? 'mountainRural' : 'rural',
      distAheadM: Math.round(actualDist),
    };

    if (isRuralOk) ruralCandidates.push(candidate);
    else highwayCandidates.push(candidate);
  }

  if (ruralCandidates.length > 0) return rng.pick(ruralCandidates);
  if (highwayCandidates.length > 0) return rng.pick(highwayCandidates);
  return null;
}
