import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CROSS_CONNECTORS,
  RoadTier,
  eastbankRouteX,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  westernFreightX,
  getDistrictAt,
  type CityDistrictId,
} from './cityNetwork';
import { StaticCollider } from './collisionPhysics';
import { isOnMountainRoad } from './mountainRoads';
import { isInsideResidentialPlot } from './residentialEstates';

export interface ProceduralRoadSegment {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  halfWidth: number;
  tier: RoadTier;
  kind: 'ring' | 'avenue' | 'randomStreet' | 'ramp';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ProceduralBuildingSpec {
  id: string;
  archetype: 'skyscraper' | 'midrise' | 'warehouse' | 'urbanBlock';
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  rotY: number;
  colorHex: number;
  trimHex: number;
}

export interface LilongweArchitectureProfile {
  districtId: CityDistrictId;
  archetypeWeights: [number, number, number, number];
  footprintScale: number;
  heightScale: number;
}

/** District-specific building mix and massing keeps Lilongwe from reading as one generic skyline. */
export function getLilongweArchitectureProfile(x: number, z: number): LilongweArchitectureProfile {
  const districtId = getDistrictAt(x, z).id;
  switch (districtId) {
    case 'capitalCentre':
      return { districtId, archetypeWeights: [0.44, 0.46, 0.01, 0.09], footprintScale: 1.12, heightScale: 1.24 };
    case 'oldTown':
      return { districtId, archetypeWeights: [0.01, 0.25, 0.02, 0.72], footprintScale: 1.02, heightScale: 0.92 };
    case 'eastbank':
      return { districtId, archetypeWeights: [0.06, 0.66, 0.01, 0.27], footprintScale: 1.1, heightScale: 1.08 };
    case 'westRail':
      return { districtId, archetypeWeights: [0.12, 0.38, 0.24, 0.26], footprintScale: 1.08, heightScale: 1.02 };
    case 'southgate':
      return { districtId, archetypeWeights: [0.01, 0.18, 0.02, 0.79], footprintScale: 1.08, heightScale: 0.94 };
    case 'chisamba':
      return { districtId, archetypeWeights: [0.01, 0.08, 0.48, 0.43], footprintScale: 1.22, heightScale: 0.98 };
    case 'northernGateway':
    default:
      return { districtId, archetypeWeights: [0.08, 0.28, 0.28, 0.36], footprintScale: 1.08, heightScale: 1.0 };
  }
}

export interface ProceduralCityResult {
  roads: ProceduralRoadSegment[];
  buildings: ProceduralBuildingSpec[];
  seed: number;
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

export function distPointToSegmentSqXZ(
  px: number,
  pz: number,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
): number {
  const vx = x2 - x1;
  const vz = z2 - z1;
  const wx = px - x1;
  const wz = pz - z1;
  const lenSq = vx * vx + vz * vz;
  if (lenSq <= 1e-6) return wx * wx + wz * wz;
  let t = (wx * vx + wz * vz) / lenSq;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const dx = wx - t * vx;
  const dz = wz - t * vz;
  return dx * dx + dz * dz;
}

function makeSegment(
  id: string,
  x1: number,
  z1: number,
  x2: number,
  z2: number,
  halfWidth: number,
  tier: RoadTier,
  kind: ProceduralRoadSegment['kind'],
): ProceduralRoadSegment {
  return {
    id,
    x1,
    z1,
    x2,
    z2,
    halfWidth,
    tier,
    kind,
    minX: Math.min(x1, x2) - halfWidth,
    maxX: Math.max(x1, x2) + halfWidth,
    minZ: Math.min(z1, z2) - halfWidth,
    maxZ: Math.max(z1, z2) + halfWidth,
  };
}

/**
 * Checks whether a point is strictly clear of Chisamba Airstrip, Lakeshore & Highland runways,
 * and Lake Malawi eastern basin (x > 215, z < 215).
 */
export function isOutsideAirfieldsAndLake(x: number, z: number, margin = 18): boolean {
  // Lake Malawi eastern basin (north of z = 215, east of x = 215)
  if (x > 215 - margin && z < 215 + margin) return false;
  // Chisamba Airstrip & apron (x in [-88, 88], z in [-735, -345])
  if (Math.abs(x) < 88 + margin && z <= -340 + margin && z >= -735 - margin) return false;
  // Lakeshore destination runway + apron (x in [64, 152], z in [-335, -70])
  if (x >= 60 - margin && x <= 156 + margin && z >= -335 - margin && z <= -70 + margin) return false;
  // Highland plateau runway (x in [-186, -120], z in [-242, 8])
  if (x >= -186 - margin && x <= -118 + margin && z >= -242 - margin && z <= 10 + margin) return false;
  // Bingu National Stadium — Malawi Scorchers vs Argentina (x in [679, 811], z in [413, 517])
  if (x >= 668 - margin && x <= 822 + margin && z >= 402 - margin && z <= 528 + margin) return false;
  return true;
}

/**
 * Generates an expanded Lilongwe road network across the ~1320m x 1700m open world,
 * combining structured outer orbital expressways + seeded random avenues, diagonals & streets.
 */
export interface DroppedRoadSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  reason: string;
}

/** Segments rejected by the most recent generateProceduralRoadNetwork() call (empty when the network is complete). */
export const droppedProceduralSegments: DroppedRoadSegment[] = [];

export function generateProceduralRoadNetwork(seed = 2063): ProceduralRoadSegment[] {
  droppedProceduralSegments.length = 0;
  const rng = createSeededRng(seed);
  const roads: ProceduralRoadSegment[] = [];
  let segIdx = 0;

  const add = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    halfWidth: number,
    tier: RoadTier,
    kind: ProceduralRoadSegment['kind'],
  ) => {
    // Reject any segment crossing Chisamba runway box or deep Lake Malawi
    const steps = 6;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const sx = x1 + (x2 - x1) * u;
      const sz = z1 + (z2 - z1) * u;
      const blockedBy =
        sz < -342 && sz > -735 && Math.abs(sx) < 82
          ? 'Chisamba runway'
          : sx > 212 && sz < 212
            ? 'Lake Malawi'
            : sx >= 96 && sx <= 148 && sz >= -332 && sz <= -75
              ? 'Lakeshore runway'
              : sx >= -172 && sx <= -126 && sz >= -240 && sz <= -10
                ? 'Highland runway'
                : null;
      if (blockedBy) {
        // Never drop a road silently: a missing segment leaves its neighbours as dead-end stubs.
        droppedProceduralSegments.push({ x1, z1, x2, z2, reason: blockedBy });
        return;
      }
    }
    roads.push(makeSegment(`proc_road_${segIdx++}`, x1, z1, x2, z2, halfWidth, tier, kind));
  };

  // Cubic-Bezier slip roads are sampled into short connected road segments. This keeps
  // the curves part of the road surface query/collision footprint rather than decorative splines.
  const addBezierRamp = (
    points: [[number, number], [number, number], [number, number], [number, number]],
    halfWidth: number,
    idPrefix: string,
  ) => {
    const [p0, p1, p2, p3] = points;
    const sample = (t: number): [number, number] => {
      const u = 1 - t;
      const b0 = u * u * u;
      const b1 = 3 * u * u * t;
      const b2 = 3 * u * t * t;
      const b3 = t * t * t;
      return [
        b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
        b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
      ];
    };
    let previous = sample(0);
    const segments = 20;
    for (let i = 1; i <= segments; i++) {
      const next = sample(i / segments);
      add(previous[0], previous[1], next[0], next[1], halfWidth, 'arterial', 'ramp');
      previous = next;
    }
    void idPrefix;
  };

  // 1. GRAND ORBITAL RING & OUTER ARTERIALS (connects smoothly into core corridors with zero gaps)
  // West Kamuzu Outer Expressways (exact junction endpoints)
  add(-285, 740, -285, -830, 9.0, 'arterial', 'ring');
  add(-465, 690, -465, -760, 8.2, 'arterial', 'ring');
  add(-585, 540, -585, -760, 7.5, 'local', 'ring');
  add(-585, -760, -465, -760, 7.5, 'local', 'ring');

  // Southgate Southern Bypass & Outer Metropolis Rings (z = 540, 690, 740)
  add(-585, 540, 515, 540, 8.8, 'arterial', 'ring');
  add(-465, 690, 515, 690, 8.2, 'arterial', 'ring');
  add(-285, 740, 104, 740, 7.5, 'local', 'ring');
  // Core M1 South Extension & flanking Southgate arms (z = 420 -> 740)
  add(0, 418, 0, 740, 9.5, 'arterial', 'avenue');
  add(-104, 418, -104, 740, 7.5, 'local', 'avenue');
  add(104, 418, 104, 740, 7.5, 'local', 'avenue');

  // East Capital & South-East Waterfront Expansion (z >= 260, x = +104..+645, south of Lake Malawi)
  add(220, 260, 220, 690, 8.4, 'arterial', 'avenue');
  add(365, 260, 365, 690, 8.0, 'arterial', 'avenue');
  add(515, 260, 515, 690, 7.4, 'local', 'ring');
  add(515, 260, 645, 260, 7.4, 'local', 'ring');
  add(645, 260, 645, 540, 7.4, 'local', 'ring');
  add(645, 540, 515, 540, 7.4, 'local', 'ring');
  // Expanded East Metropolis & Scorchers Stadium District (x = 645..920, z = 260..690)
  // Frames Bingu National Stadium (center 745, 465; footprint 679..811 x 413..517) cleanly without crossing the pitch
  add(645, 260, 920, 260, 8.2, 'arterial', 'ring');
  add(515, 380, 920, 380, 8.0, 'arterial', 'avenue');
  add(645, 540, 920, 540, 8.4, 'arterial', 'ring');
  add(515, 690, 920, 690, 8.0, 'arterial', 'ring');
  add(835, 260, 835, 690, 8.4, 'arterial', 'avenue');
  add(920, 260, 920, 690, 7.8, 'local', 'ring');
  add(645, 540, 645, 690, 7.6, 'local', 'avenue');
  add(104, 260, 515, 260, 8.0, 'arterial', 'avenue');
  add(104, 345, 515, 345, 7.2, 'local', 'avenue');
  add(-585, 420, -104, 420, 8.4, 'arterial', 'ring');
  add(104, 420, 515, 420, 8.4, 'arterial', 'ring');
  add(-585, 458, 515, 458, 8.0, 'arterial', 'ring');

  // North Highlands Perimeter Loop & Chisamba Bypass (safely outside runway x in [-88, 88])
  add(-465, -760, 140, -760, 8.4, 'motorway', 'ring');
  add(-285, -340, 140, -340, 7.8, 'arterial', 'avenue');
  add(-145, -340, -145, -760, 8.0, 'arterial', 'avenue');
  add(140, -340, 140, -830, 7.8, 'arterial', 'avenue');
  // M1 North Extension beyond extended Chisamba apron (-735 -> -830, flush to runway north edge z = -735)
  add(0, -735, 0, -830, 8.5, 'motorway', 'avenue');
  add(-285, -830, 140, -830, 7.6, 'arterial', 'ring');

  // West-East Cross Highways linking West Metropolis directly into core CROSS_CONNECTORS & M1
  add(-585, 260, -104, 260, 7.6, 'arterial', 'avenue');
  add(-585, 185, -96, 185, 7.6, 'arterial', 'avenue');
  add(-585, 45, -100, 45, 7.6, 'arterial', 'avenue');
  add(-585, -250, -24, -250, 7.6, 'arterial', 'avenue');
  add(-465, -480, -145, -480, 7.4, 'arterial', 'avenue');
  add(-465, -620, -145, -620, 7.4, 'arterial', 'avenue');

  // Northern Gateway ground-level slip roads connecting Western Freight, M1 (roadCenterX(78) ≈ 23),
  // and Eastbank south of the elevated flyover deck so no ramp terminates under the overpass peak.
  add(-100, 45, -95.82, 58, 5.8, 'arterial', 'avenue');
  addBezierRamp([[-95.82, 58], [-68, 80], [-14, 82], [23.0, 78]], 5.8, 'west_trumpet');
  addBezierRamp([[23.0, 78], [52, 82], [78, 76], [92.12, 58]], 5.8, 'east_trumpet');

  // Fully drivable interchange ramps. These are added to the authoritative procedural
  // road set (not just the decorative interchange ribbons), so road-surface queries,
  // vehicle handling, collision clearance and AI road checks all recognise them.
  // Match the established M1 centerline at the Northern Gateway and Capital Centre.
  const northGatewayX = 32;
  const capitalCentreX = 0;

  // Four ground-level cloverleaf loops. Both ends of each curve land on the M1
  // carriageways; the outside arc gives traffic a continuous U-turn/connector path.
  addBezierRamp([
    [northGatewayX - 9.5, 16], [northGatewayX - 34, 12],
    [northGatewayX - 40, 40], [northGatewayX - 16, 44.5],
  ], 3.1, 'northwest_cloverleaf');
  addBezierRamp([
    [northGatewayX + 9.5, 16], [northGatewayX + 34, 12],
    [northGatewayX + 40, 40], [northGatewayX + 16, 44.5],
  ], 3.1, 'northeast_cloverleaf');
  addBezierRamp([
    [northGatewayX - 9.5, 74], [northGatewayX - 34, 78],
    [northGatewayX - 40, 50], [northGatewayX - 16, 45.5],
  ], 3.1, 'southwest_cloverleaf');
  addBezierRamp([
    [northGatewayX + 9.5, 74], [northGatewayX + 34, 78],
    [northGatewayX + 40, 50], [northGatewayX + 16, 45.5],
  ], 3.1, 'southeast_cloverleaf');

  // Four diamond-interchange ramps connect the M1 approaches to the cross-street
  // at Capital Centre. Their endpoints sit on existing drivable road surfaces.
  addBezierRamp([
    [capitalCentreX - 11.5, 138], [capitalCentreX - 58, 162],
    [capitalCentreX - 52, 178], [capitalCentreX - 50, 184],
  ], 2.9, 'capital_diamond_nw');
  addBezierRamp([
    [capitalCentreX + 11.5, 138], [capitalCentreX + 58, 162],
    [capitalCentreX + 52, 178], [capitalCentreX + 50, 184],
  ], 2.9, 'capital_diamond_ne');
  addBezierRamp([
    [capitalCentreX - 11.5, 232], [capitalCentreX - 78, 208],
    [capitalCentreX - 70, 192], [capitalCentreX - 50, 186],
  ], 2.9, 'capital_diamond_sw');
  addBezierRamp([
    [capitalCentreX + 11.5, 232], [capitalCentreX + 58, 208],
    [capitalCentreX + 52, 192], [capitalCentreX + 50, 186],
  ], 2.9, 'capital_diamond_se');

  // 2. SEEDED RANDOM CITY STREETS, DIAGONAL BOULEVARDS & NEIGHBOURHOOD GRIDS (ALL SNAPPED TO INTERSECTIONS)
  // Randomized West Metropolis north-south connectors (fixed anchor endpoints on orbital rings)
  const westGridXs: number[] = [];
  const westBaseSpecs: Array<{ baseX: number; zMin: number; zMax: number }> = [
    { baseX: -215, zMin: -760, zMax: 690 },
    { baseX: -370, zMin: -760, zMax: 690 },
    { baseX: -525, zMin: -250, zMax: 540 },
  ];
  for (const spec of westBaseSpecs) {
    const jitterX = spec.baseX + Math.round((rng() - 0.5) * 24);
    westGridXs.push(jitterX);
    add(jitterX, spec.zMax, jitterX, spec.zMin, 6.8, 'local', 'randomStreet');
  }
  const westLinkRightX = westGridXs[0]; // ~ -215 N-S arterial ties West -18 & -110 cleanly with zero dead-end stubs
  for (const cz of [-18, -110]) {
    add(-585, cz, westLinkRightX, cz, 7.6, 'arterial', 'avenue');
  }

  // Randomized West East-West cross streets (snapped cleanly to bounding N-S roads, clear of Highland Strip & rail depots)
  const westBandZs = [-680, -550, -400, -185, -75, 115, 330, 495, 615];
  for (const baseZ of westBandZs) {
    const z = baseZ + Math.round((rng() - 0.5) * 20);
    const xLeft = z < -250 || z > 540 ? -465 : rng() > 0.45 ? -585 : -465;
    const xRight = z >= 465 ? -104 : z < -340 ? -145 : z <= 255 ? westLinkRightX : -104;
    add(xLeft, z, xRight, z, 6.6, 'local', 'randomStreet');
  }

  // Diagonal Connector Avenues snapped directly onto core orbital intersections
  const diagCandidates: Array<[number, number, number, number]> = [
    [-465, 260, -285, 185],
    [-285, 540, -104, 690],
    [220, 420, 365, 540],
    [104, 540, 220, 690],
    [-465, -250, -285, -480],
  ];
  for (const [x1, z1, x2, z2] of diagCandidates) {
    add(x1, z1, x2, z2, 6.8, 'local', 'randomStreet');
  }

  // Randomized South & East Capital infill streets (snapped to N-S & E-W arterials at both ends)
  const southEastZ = [312, 495, 615];
  for (const bz of southEastZ) {
    const z = bz + Math.round((rng() - 0.5) * 12);
    const xStart = z >= 465 ? -285 : 220;
    const xEnd = 515;
    add(xStart, z, xEnd, z, 6.8, 'local', 'randomStreet');
  }
  const eastXs = [165, 292, 440];
  for (const bx of eastXs) {
    const x = bx + Math.round((rng() - 0.5) * 20);
    add(x, 260, x, 690, 6.6, 'local', 'randomStreet');
  }

  // Randomized North-South streets in Southgate West/East (snapped cleanly to z = 458 and z = 690)
  for (const bx of [-195, -52, 52]) {
    const x = bx + Math.round((rng() - 0.5) * 18);
    add(x, 458, x, 690, 6.5, 'local', 'randomStreet');
  }

  return roads;
}

let activeProceduralSeed = 2063;
let activeProceduralRoads: ProceduralRoadSegment[] = generateProceduralRoadNetwork(activeProceduralSeed);

export function getActiveProceduralRoads(): ProceduralRoadSegment[] {
  return activeProceduralRoads;
}

export function getActiveProceduralSeed(): number {
  return activeProceduralSeed;
}

export function setActiveProceduralSeed(seed: number): ProceduralRoadSegment[] {
  activeProceduralSeed = seed;
  activeProceduralRoads = generateProceduralRoadNetwork(seed);
  return activeProceduralRoads;
}

export function isOnProceduralRoad(x: number, z: number, extraMargin = 0): boolean {
  const list = activeProceduralRoads;
  for (let i = 0; i < list.length; i++) {
    const r = list[i];
    if (
      x < r.minX - extraMargin ||
      x > r.maxX + extraMargin ||
      z < r.minZ - extraMargin ||
      z > r.maxZ + extraMargin
    ) {
      continue;
    }
    const hw = r.halfWidth + extraMargin;
    if (distPointToSegmentSqXZ(x, z, r.x1, r.z1, r.x2, r.z2) <= hw * hw) {
      return true;
    }
  }
  return false;
}

/**
 * Populates city blocks across Lilongwe 2063 (both downtown infill & all expanded districts)
 * with non-overlapping buildings and solid AABB colliders.
 * Every footprint is guaranteed clear of roads, water, railway tracks, runways, and landmarks.
 */
export function generateProceduralBuildings(
  seed: number,
  isTarmacAt: (x: number, z: number) => boolean,
  existingColliders: StaticCollider[],
  avoidPoints: Array<{ x: number; z: number; radius: number }>,
): ProceduralBuildingSpec[] {
  const rng = createSeededRng(seed + 7919);
  const buildings: ProceduralBuildingSpec[] = [];
  const placedBoxes: Array<{ minX: number; maxX: number; minZ: number; maxZ: number }> = existingColliders.map((c) => ({
    minX: c.minX - 3,
    maxX: c.maxX + 3,
    minZ: c.minZ - 3,
    maxZ: c.maxZ + 3,
  }));

  const canPlace = (cx: number, cz: number, w: number, d: number): boolean => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    if (!isOutsideAirfieldsAndLake(cx, cz, Math.max(hw, hd) + 10)) return false;
    if (isInsideResidentialPlot(cx, cz, Math.max(hw, hd) + 2)) return false;

    // Sample center + perimeter + sidewalk setback points to ensure zero road overlap
    const buf = 2.2;
    const checkPts: Array<[number, number]> = [
      [cx, cz],
      [cx - hw - buf, cz - hd - buf],
      [cx + hw + buf, cz - hd - buf],
      [cx - hw - buf, cz + hd + buf],
      [cx + hw + buf, cz + hd + buf],
      [cx, cz - hd - buf],
      [cx, cz + hd + buf],
      [cx - hw - buf, cz],
      [cx + hw + buf, cz],
    ];
    for (const [px, pz] of checkPts) {
      if (isTarmacAt(px, pz) || isOnProceduralRoad(px, pz, 2.4) || isOnMountainRoad(px, pz, 6.5)) return false;
      // River & Lingadzi tributary safety
      if (px >= -185 && px <= 165 && Math.abs(pz - lilongweRiverZ(px)) < 11) return false;
      if (px >= 40 && px <= 165 && Math.abs(pz - lingadziStreamZ(px)) < 9) return false;
      // Railway track setback
      if (Math.abs(px - railwayTrackX(pz)) < 9) return false;
    }

    for (const ap of avoidPoints) {
      if (Math.hypot(cx - ap.x, cz - ap.z) < ap.radius + Math.max(hw, hd) + 3) return false;
    }

    const minX = cx - hw - 1.8;
    const maxX = cx + hw + 1.8;
    const minZ = cz - hd - 1.8;
    const maxZ = cz + hd + 1.8;
    for (let i = 0; i < placedBoxes.length; i++) {
      const b = placedBoxes[i];
      if (minX <= b.maxX && maxX >= b.minX && minZ <= b.maxZ && maxZ >= b.minZ) {
        return false;
      }
    }
    return true;
  };

  // Candidate urban districts / zones covering central infill + all 4 expanded quadrants
  const zones: Array<{
    name: string;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    stepX: number;
    stepZ: number;
    archetypeWeights: [number, number, number, number]; // [sky, mid, ware, urban]
    budget: number; // max buildings for this zone so no district is starved by a global cap
  }> = [
    // Inner-city infill pockets (Old Town, Capital flanks, Eastbank backblocks)
    { name: 'innerInfill', minX: -95, maxX: 195, minZ: 50, maxZ: 412, stepX: 12, stepZ: 12, archetypeWeights: [0.25, 0.45, 0.05, 0.25], budget: 125 },
    // West Metropolis Downtown & Financial Row
    { name: 'westMetro', minX: -570, maxX: -140, minZ: 25, maxZ: 485, stepX: 22, stepZ: 22, archetypeWeights: [0.24, 0.44, 0.14, 0.18], budget: 95 },
    // West Industrial & Highlands Foothills
    { name: 'westNorth', minX: -555, maxX: -145, minZ: -740, maxZ: 20, stepX: 26, stepZ: 26, archetypeWeights: [0.06, 0.28, 0.42, 0.24], budget: 65 },
    // Southgate Expanded Urban Grid
    { name: 'southUrban', minX: -505, maxX: 505, minZ: 440, maxZ: 745, stepX: 22, stepZ: 22, archetypeWeights: [0.12, 0.36, 0.1, 0.42], budget: 100 },
    // East Capital High-Rise & Waterfront Commercial Quarter (south of Lake Malawi)
    { name: 'eastCapital', minX: 130, maxX: 540, minZ: 225, maxZ: 445, stepX: 8, stepZ: 8, archetypeWeights: [0.36, 0.43, 0.03, 0.18], budget: 75 },
    // Northern Gateway & Chisamba Outer Town (safely outside runway corridor)
    { name: 'northTown', minX: -275, maxX: 200, minZ: -820, maxZ: -110, stepX: 24, stepZ: 24, archetypeWeights: [0.08, 0.3, 0.38, 0.24], budget: 65 },
    // East Metropolis & Scorchers Stadium District (surrounding Bingu National Stadium)
    { name: 'stadiumDistrict', minX: 540, maxX: 910, minZ: 275, maxZ: 680, stepX: 24, stepZ: 24, archetypeWeights: [0.22, 0.42, 0.08, 0.28], budget: 55 },
  ];

  // Note: Ensure cross-connectors stay clear even if not explicitly checked (isTarmacAt covers CROSS_CONNECTORS)
  void CROSS_CONNECTORS;
  void westernFreightX;
  void eastbankRouteX;

  const skyColors = [0x263b4a, 0x354b58, 0x455b66, 0x263746, 0x52636b];
  const midColors = [0xb7b0a1, 0x9caaad, 0x7e9298, 0xc0b39e, 0x8b9995, 0x687e88];
  const wareColors = [0x777b76, 0x8a8172, 0x59646a, 0x9a9588];
  const urbanColors = [0xd8cbb4, 0xc9b89c, 0xb77e5d, 0xd9d4c8, 0xa8aa96, 0xe0d8c7, 0x9d8b79];

  let bIdx = 0;
  for (const zSpec of zones) {
    let zoneCount = 0;
    for (let gx = zSpec.minX; gx <= zSpec.maxX; gx += zSpec.stepX) {
      for (let gz = zSpec.minZ; gz <= zSpec.maxZ; gz += zSpec.stepZ) {
        if (zoneCount >= zSpec.budget) break;
        if (rng() < 0.14) continue; // organic green parks / open courtyard gaps between blocks

        const cx = gx + (rng() - 0.5) * (zSpec.stepX * 0.36);
        const cz = gz + (rng() - 0.5) * (zSpec.stepZ * 0.36);

        const roll = rng();
        const districtProfile = getLilongweArchitectureProfile(cx, cz);
        const [wSky, wMid, wWare] = districtProfile.archetypeWeights;
        let archetype: ProceduralBuildingSpec['archetype'] = 'urbanBlock';
        if (roll < wSky) archetype = 'skyscraper';
        else if (roll < wSky + wMid) archetype = 'midrise';
        else if (roll < wSky + wMid + wWare) archetype = 'warehouse';

        const width = (archetype === 'skyscraper'
          ? 16 + rng() * 9
          : archetype === 'warehouse'
            ? 17 + rng() * 12
            : archetype === 'midrise'
              ? 13 + rng() * 8
              : 9 + rng() * 6) * districtProfile.footprintScale;
        const depth = (archetype === 'skyscraper'
          ? 15 + rng() * 8
          : archetype === 'warehouse'
            ? 16 + rng() * 11
            : archetype === 'midrise'
              ? 12 + rng() * 8
              : 9 + rng() * 6) * districtProfile.footprintScale;
        const height = (archetype === 'skyscraper'
          ? 42 + rng() * 55
          : archetype === 'midrise'
            ? 16 + rng() * 25
            : archetype === 'warehouse'
              ? 8 + rng() * 7
              : 5 + rng() * 8) * districtProfile.heightScale;

        if (!canPlace(cx, cz, width, depth)) continue;

        placedBoxes.push({
          minX: cx - width * 0.5,
          maxX: cx + width * 0.5,
          minZ: cz - depth * 0.5,
          maxZ: cz + depth * 0.5,
        });

        const colorHex =
          archetype === 'skyscraper'
            ? skyColors[Math.floor(rng() * skyColors.length)]
            : archetype === 'midrise'
              ? midColors[Math.floor(rng() * midColors.length)]
              : archetype === 'warehouse'
                ? wareColors[Math.floor(rng() * wareColors.length)]
                : urbanColors[Math.floor(rng() * urbanColors.length)];

        const trimHex =
          archetype === 'skyscraper'
            ? rng() > 0.45 ? 0x9bb8c2 : 0xc1a77e
            : archetype === 'midrise'
              ? rng() > 0.5 ? 0x687f83 : 0xb58a63
              : archetype === 'warehouse'
                ? 0xc39a4d
                : 0x96704f;

        const useHalfTurn = Math.abs(width - depth) < 1.2 && bIdx % 3 === 1;
        const rotY = useHalfTurn ? (cx < 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : bIdx % 2 === 0 ? 0 : Math.PI;
        buildings.push({
          id: `proc_bld_${zSpec.name}_${bIdx++}`,
          archetype,
          x: cx,
          z: cz,
          width,
          height,
          depth,
          rotY,
          colorHex,
          trimHex,
        });
        zoneCount++;
      }
      if (zoneCount >= zSpec.budget) break;
    }
  }

  return buildings;
}

interface VariantBoxPart {
  pos: [number, number, number];
  size: [number, number, number];
}

function makeNormalizedVariantGeometry(parts: VariantBoxPart[]): THREE.BufferGeometry {
  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const g = new THREE.BoxGeometry(part.size[0], part.size[1], part.size[2]).toNonIndexed();
    g.translate(part.pos[0], part.pos[1], part.pos[2]);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) {
      const count = g.attributes.position.count;
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
    }
    prepared.push(g);
  }
  const merged = mergeGeometries(prepared, false) ?? new THREE.BoxGeometry(1, 1, 1);
  for (const g of prepared) g.dispose();
  merged.computeBoundingSphere();
  return merged;
}

function buildArchetypeVariants(): Record<
  ProceduralBuildingSpec['archetype'],
  THREE.BufferGeometry[]
> {
  // All coordinates are normalized within [-0.5..0.5] X/Z and [0..1] Y
  return {
    skyscraper: [
      // Variant 0: Podium + central shaft + stepped crown
      makeNormalizedVariantGeometry([
        { pos: [0, 0.14, 0], size: [1.0, 0.28, 1.0] },
        { pos: [0, 0.56, 0], size: [0.84, 0.6, 0.84] },
        { pos: [0, 0.92, 0], size: [0.64, 0.14, 0.64] },
        { pos: [0, 0.995, 0], size: [0.22, 0.05, 0.22] },
      ]),
      // Variant 1: Twin stepped wings + skybridge crown
      makeNormalizedVariantGeometry([
        { pos: [0, 0.12, 0], size: [1.0, 0.24, 0.96] },
        { pos: [-0.25, 0.56, 0], size: [0.42, 0.66, 0.82] },
        { pos: [0.25, 0.52, 0], size: [0.42, 0.58, 0.82] },
        { pos: [0, 0.87, 0], size: [0.76, 0.1, 0.56] },
      ]),
      // Variant 2: Chamfered chamfer-terrace tower + rooftop HVAC penthouse
      makeNormalizedVariantGeometry([
        { pos: [0, 0.22, 0], size: [0.98, 0.44, 0.98] },
        { pos: [0, 0.64, 0], size: [0.78, 0.42, 0.92] },
        { pos: [0, 0.91, 0], size: [0.56, 0.14, 0.62] },
        { pos: [0.14, 0.99, -0.1], size: [0.2, 0.06, 0.24] },
      ]),
    ],
    midrise: [
      // Variant 0: Plinth + tiered balcony ledges + parapet
      makeNormalizedVariantGeometry([
        { pos: [0, 0.48, 0], size: [0.94, 0.96, 0.94] },
        { pos: [0, 0.34, 0], size: [1.0, 0.05, 1.0] },
        { pos: [0, 0.66, 0], size: [1.0, 0.05, 1.0] },
        { pos: [0, 0.97, 0], size: [0.98, 0.06, 0.98] },
      ]),
      // Variant 1: Asymmetric corner core + rooftop water tank & solar frame
      makeNormalizedVariantGeometry([
        { pos: [0, 0.45, 0], size: [0.96, 0.9, 0.96] },
        { pos: [-0.24, 0.94, -0.2], size: [0.36, 0.1, 0.36] },
        { pos: [0.26, 0.95, 0.22], size: [0.18, 0.12, 0.18] },
        { pos: [0.05, 0.92, -0.25], size: [0.42, 0.04, 0.28] },
      ]),
      // Variant 2: Colonade recessed base + upper overhang + roof cornice
      makeNormalizedVariantGeometry([
        { pos: [0, 0.14, 0], size: [0.82, 0.28, 0.82] },
        { pos: [0, 0.6, 0], size: [0.98, 0.66, 0.98] },
        { pos: [0, 0.96, 0], size: [1.02, 0.07, 1.02] },
      ]),
      // Variant 3: Cantilevered contemporary villa tower with overhanging soffit canopy & recessed terrace
      makeNormalizedVariantGeometry([
        { pos: [0, 0.2, 0.06], size: [0.92, 0.4, 0.84] },
        { pos: [0, 0.56, -0.06], size: [1.0, 0.34, 0.96] },
        { pos: [-0.08, 0.84, 0.04], size: [0.76, 0.22, 0.72] },
        { pos: [0, 0.97, -0.04], size: [1.04, 0.06, 0.98] },
      ]),
      // Variant 4: Curved terraced bronze-stone midrise with wrap-around balcony slabs & louver crown
      (() => {
        const parts: THREE.BufferGeometry[] = [];
        const addCyl = (rTop: number, rBot: number, h: number, yCenter: number) => {
          const g = new THREE.CylinderGeometry(rTop, rBot, h, 20).toNonIndexed();
          g.translate(0, yCenter, 0);
          if (!g.attributes.normal) g.computeVertexNormals();
          if (!g.attributes.uv) {
            const count = g.attributes.position.count;
            g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
          }
          parts.push(g);
        };
        addCyl(0.42, 0.44, 0.16, 0.08);
        addCyl(0.46, 0.46, 0.16, 0.24);
        addCyl(0.51, 0.51, 0.04, 0.33);
        addCyl(0.45, 0.45, 0.2, 0.44);
        addCyl(0.50, 0.50, 0.04, 0.55);
        addCyl(0.41, 0.41, 0.2, 0.66);
        addCyl(0.47, 0.47, 0.04, 0.77);
        addCyl(0.36, 0.36, 0.16, 0.86);
        addCyl(0.39, 0.39, 0.09, 0.97);
        const merged = mergeGeometries(parts, false) ?? new THREE.BoxGeometry(1, 1, 1);
        for (const p of parts) p.dispose();
        merged.computeBoundingSphere();
        return merged;
      })(),
    ],
    warehouse: [
      // Variant 0: Pitched stepped gable depot + rooftop vents
      makeNormalizedVariantGeometry([
        { pos: [0, 0.38, 0], size: [0.96, 0.76, 0.96] },
        { pos: [0, 0.82, 0], size: [0.78, 0.14, 0.98] },
        { pos: [0, 0.93, 0], size: [0.46, 0.1, 0.98] },
        { pos: [0.22, 0.99, -0.2], size: [0.12, 0.08, 0.12] },
      ]),
      // Variant 1: Sawtooth 3-bay industrial roof
      makeNormalizedVariantGeometry([
        { pos: [0, 0.36, 0], size: [0.98, 0.72, 0.96] },
        { pos: [-0.28, 0.84, 0], size: [0.28, 0.24, 0.94] },
        { pos: [0, 0.84, 0], size: [0.28, 0.24, 0.94] },
        { pos: [0.28, 0.84, 0], size: [0.28, 0.24, 0.94] },
      ]),
      // Variant 2: Loading-bay canopy + main hall + water tower cistern
      makeNormalizedVariantGeometry([
        { pos: [0, 0.44, 0.06], size: [0.96, 0.88, 0.84] },
        { pos: [0, 0.42, -0.42], size: [0.98, 0.06, 0.2] },
        { pos: [-0.3, 0.95, 0.28], size: [0.22, 0.14, 0.22] },
      ]),
    ],
    urbanBlock: [
      // Variant 0: Malawian compound wall + front veranda overhang + pitched corrugated roof
      makeNormalizedVariantGeometry([
        { pos: [0, 0.4, 0.04], size: [0.9, 0.8, 0.86] },
        { pos: [0, 0.85, 0.04], size: [0.98, 0.12, 0.94] },
        { pos: [0, 0.95, 0.04], size: [0.62, 0.1, 0.9] },
        { pos: [0, 0.46, -0.44], size: [0.94, 0.06, 0.16] },
        { pos: [0, 0.16, -0.48], size: [0.98, 0.32, 0.06] },
      ]),
      // Variant 1: Painted corner shopfront + shade awning + rooftop tank
      makeNormalizedVariantGeometry([
        { pos: [0, 0.44, 0], size: [0.94, 0.88, 0.92] },
        { pos: [0, 0.9, 0], size: [1.0, 0.08, 0.98] },
        { pos: [0, 0.42, -0.48], size: [0.96, 0.07, 0.18] },
        { pos: [0.24, 0.98, 0.22], size: [0.22, 0.14, 0.22] },
      ]),
      // Variant 2: U-shaped courtyard residential block + parapet + rooftop tank
      makeNormalizedVariantGeometry([
        { pos: [0, 0.42, 0.16], size: [0.96, 0.84, 0.62] },
        { pos: [-0.32, 0.42, -0.26], size: [0.32, 0.84, 0.4] },
        { pos: [0.32, 0.42, -0.26], size: [0.32, 0.84, 0.4] },
        { pos: [0, 0.9, 0.16], size: [1.0, 0.1, 0.66] },
      ]),
    ],
  };
}

export interface FacadeHorizonUniforms {
  uCamXZ: { value: THREE.Vector2 };
  uFadeStart: { value: number };
  uFadeEnd: { value: number };
}

function attachFacadeShader(
  mat: THREE.MeshStandardMaterial,
  nightUniform: { value: number },
  archetypeKind: 'sky' | 'mid' | 'ware' | 'urban',
  horizonUniforms?: FacadeHorizonUniforms,
): void {
  const kindNum = archetypeKind === 'sky' ? 0.0 : archetypeKind === 'mid' ? 1.0 : archetypeKind === 'ware' ? 2.0 : 3.0;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNightAmount = nightUniform;
    shader.uniforms.uArchKind = { value: kindNum };
    shader.uniforms.uCamXZ = horizonUniforms?.uCamXZ ?? { value: new THREE.Vector2(0, 0) };
    shader.uniforms.uFadeStart = horizonUniforms?.uFadeStart ?? { value: 460.0 };
    shader.uniforms.uFadeEnd = horizonUniforms?.uFadeEnd ?? { value: 620.0 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec3 aScale;
attribute vec4 aMeta;
varying vec3 vMetricPos;
varying vec3 vLocalNorm;
varying float vNormY;
varying vec4 vMeta;
varying vec2 vWorldXZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vMetricPos = position * aScale;
vLocalNorm = abs(normal);
vNormY = normal.y;
vMeta = aMeta;
vec4 wBldgPos = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wBldgPos = instanceMatrix * wBldgPos;
#endif
vWorldXZ = (modelMatrix * wBldgPos).xz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uNightAmount;
uniform float uArchKind;
uniform vec2 uCamXZ;
uniform float uFadeStart;
uniform float uFadeEnd;
varying vec3 vMetricPos;
varying vec3 vLocalNorm;
varying float vNormY;
varying vec4 vMeta;
varying vec2 vWorldXZ;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float isWall = 1.0 - smoothstep(0.45, 0.75, vLocalNorm.y);
float horizCoord = vLocalNorm.x > vLocalNorm.z ? vMetricPos.z : vMetricPos.x;
float floorH = uArchKind < 1.5 ? 3.4 : 3.0;
float bayW = uArchKind < 1.5 ? 2.5 : 2.85;
float fy = fract(max(0.0, vMetricPos.y) / floorH);
float fx = fract(horizCoord / bayW + 0.5);
float cellX = floor(horizCoord / bayW + 0.5);
float cellY = floor(max(0.0, vMetricPos.y) / floorH);
float roomHash = fract(sin(dot(vec2(cellX + vMeta.w * 7.0, cellY + vMeta.x), vec2(12.9898, 78.233))) * 43758.5453);
float isGroundShop = step(vMetricPos.y, 3.2) * step(0.45, vMetricPos.y) * step(uArchKind, 1.5);
float inWinUpper = step(0.16, fx) * step(fx, 0.84) * step(0.22, fy) * step(fy, 0.80) * isWall * step(1.4, vMetricPos.y);
float inShopBay = step(0.10, fx) * step(fx, 0.90) * isGroundShop * isWall;
float inWin = max(inWinUpper, inShopBay);
// Crisp teal-slate / aluminum window frame bezel
float inFrame = (step(0.12, fx) * step(fx, 0.88) * step(0.18, fy) * step(fy, 0.84) * isWall * step(1.4, vMetricPos.y)) * (1.0 - inWinUpper);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.28, 0.32), inFrame * 0.85);
// 2.5D interior room depth + warm golden interior reflection + Venetian blind strips
float blindBand = smoothstep(0.48, 0.78, fy) * step(0.45, roomHash);
vec3 roomCol = mix(vec3(0.09, 0.17, 0.25), vec3(0.36, 0.28, 0.19), step(0.50, roomHash));
roomCol = mix(roomCol, vec3(0.18, 0.22, 0.26), blindBand * 0.45);
vec3 skyTint = mix(vec3(0.22, 0.40, 0.56), vec3(0.06, 0.11, 0.18), uNightAmount);
vec3 glassCol = mix(roomCol, skyTint, 0.45 - fy * 0.24);
diffuseColor.rgb = mix(diffuseColor.rgb, glassCol, inWin);
// Stucco & kiln brick masonry micro-texture on opaque walls
float brickCourse = step(0.08, fract(vMetricPos.y * 4.5)) * step(0.06, fract(horizCoord * 2.2 + floor(vMetricPos.y * 4.5) * 0.5));
float wallGrain = mix(0.89, 1.04, brickCourse);
diffuseColor.rgb *= mix(1.0, wallGrain, isWall * (1.0 - inWin) * step(1.5, uArchKind));
// Horizontal architectural spandrel concrete ledge between floors
float spandrel = (1.0 - step(0.10, fy)) * isWall * step(1.2, vMetricPos.y);
diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.72, spandrel * 0.5);
// Warm cedar-wood soffit tint on cantilevered undersides
float isSoffit = smoothstep(-0.55, -0.88, vNormY);
float slatGrain = 0.90 + 0.10 * sin(vMetricPos.x * 18.0 + vMetricPos.z * 18.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.58, 0.36, 0.21) * slatGrain, isSoffit * 0.88);
// Lower red-earth grime & weathering band
float grime = (1.0 - smoothstep(0.0, 2.5, max(0.0, vMetricPos.y))) * vMeta.y;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.38, 0.23, 0.14), grime * 0.48);
// Roof corrugated shading variation
float isRoof = smoothstep(0.65, 0.95, vLocalNorm.y);
float rib = sin(horizCoord * 14.0) * 0.055;
diffuseColor.rgb += vec3(rib) * isRoof * step(1.5, uArchKind);
// Horizon atmospheric blend for distant building LOD fade
float distHoriz = length(vWorldXZ - uCamXZ);
float horizFade = smoothstep(uFadeStart, uFadeEnd, distHoriz);
vec3 mistTone = mix(vec3(0.68, 0.74, 0.82), vec3(0.12, 0.17, 0.25), uNightAmount);
diffuseColor.rgb = mix(diffuseColor.rgb, mistTone, horizFade * 0.65);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float isWallR = 1.0 - smoothstep(0.45, 0.75, vLocalNorm.y);
float hCoordR = vLocalNorm.x > vLocalNorm.z ? vMetricPos.z : vMetricPos.x;
float flHR = uArchKind < 1.5 ? 3.4 : 3.0;
float bayWR = uArchKind < 1.5 ? 2.5 : 2.85;
float fyR = fract(max(0.0, vMetricPos.y) / flHR);
float fxR = fract(hCoordR / bayWR + 0.5);
float inWinR = step(0.16, fxR) * step(fxR, 0.84) * step(0.22, fyR) * step(fyR, 0.80) * isWallR * step(1.4, vMetricPos.y);
float wallRough = uArchKind < 0.5 ? 0.48 : 0.86;
roughnessFactor = mix(wallRough, 0.08, inWinR);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
float isWallM = 1.0 - smoothstep(0.45, 0.75, vLocalNorm.y);
float hCoordM = vLocalNorm.x > vLocalNorm.z ? vMetricPos.z : vMetricPos.x;
float flHM = uArchKind < 1.5 ? 3.4 : 3.0;
float bayWM = uArchKind < 1.5 ? 2.5 : 2.85;
float fyM = fract(max(0.0, vMetricPos.y) / flHM);
float fxM = fract(hCoordM / bayWM + 0.5);
float inWinM = step(0.16, fxM) * step(fxM, 0.84) * step(0.22, fyM) * step(fyM, 0.80) * isWallM * step(1.4, vMetricPos.y);
float wallMetal = uArchKind < 0.5 ? 0.25 : 0.05;
metalnessFactor = mix(wallMetal, 0.76, inWinM);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
float wallMaskE = 1.0 - smoothstep(0.45, 0.75, vLocalNorm.y);
float hCoordE = vLocalNorm.x > vLocalNorm.z ? vMetricPos.z : vMetricPos.x;
float flHE = uArchKind < 1.5 ? 3.4 : 3.0;
float bayWE = uArchKind < 1.5 ? 2.5 : 2.85;
float cellXE = floor(hCoordE / bayWE + 0.5);
float cellYE = floor(max(0.0, vMetricPos.y) / flHE);
float fxE = fract(hCoordE / bayWE + 0.5);
float fyE = fract(max(0.0, vMetricPos.y) / flHE);
float winE = step(0.20, fxE) * step(fxE, 0.80) * step(0.26, fyE) * step(fyE, 0.76) * wallMaskE * step(1.4, vMetricPos.y);
float litRand = fract(sin(dot(vec2(cellXE + vMeta.w * 7.0, cellYE + vMeta.x), vec2(12.9898, 78.233))) * 43758.5453);
float glowDrive = max(uNightAmount, 0.24);
float isLit = step(0.38, litRand) * glowDrive * vMeta.z;
vec3 winGlow = mix(vec3(1.0, 0.74, 0.36), vec3(0.42, 0.88, 1.0), step(0.80, litRand));
float distHorizE = length(vWorldXZ - uCamXZ);
float fadeAttenE = 1.0 - smoothstep(uFadeStart, uFadeEnd, distHorizE) * 0.75;
totalEmissiveRadiance += winGlow * winE * isLit * 1.25 * fadeAttenE;`,
      );
  };
  mat.customProgramCacheKey = () => `malawi-facade-lod-v4-${archetypeKind}`;
}

export function attachRoadRainShader(
  mat: THREE.MeshStandardMaterial,
  rainUniform: { value: number },
  keySuffix = 'road',
): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRainWetness = rainUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vRoadWorldPos;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 wpRoad = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
wpRoad = instanceMatrix * wpRoad;
#endif
vRoadWorldPos = (modelMatrix * wpRoad).xyz;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uRainWetness;
varying vec3 vRoadWorldPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float puddleNoise = sin(vRoadWorldPos.x * 0.24) * cos(vRoadWorldPos.z * 0.19) + 0.5 * sin((vRoadWorldPos.x + vRoadWorldPos.z) * 0.45);
float puddleMask = smoothstep(0.15, 0.68, puddleNoise) * uRainWetness;
diffuseColor.rgb *= mix(1.0, 0.62, uRainWetness * 0.55 + puddleMask * 0.35);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
float pNoiseR = sin(vRoadWorldPos.x * 0.24) * cos(vRoadWorldPos.z * 0.19) + 0.5 * sin((vRoadWorldPos.x + vRoadWorldPos.z) * 0.45);
float pMaskR = smoothstep(0.15, 0.68, pNoiseR) * uRainWetness;
roughnessFactor = mix(roughnessFactor, 0.11, uRainWetness * 0.35 + pMaskR * 0.58);`,
      );
  };
  mat.customProgramCacheKey = () => `malawi-road-rain-${keySuffix}`;
}

/**
 * Builds GPU-efficient 3D meshes for procedural roads (tarmac ribbons + dashed centerlines)
 * and multi-variant instanced city buildings with world-scale metric facade shaders,
 * registering solid AABB colliders for every building.
 */
export function buildProceduralCityMeshes(
  roads: ProceduralRoadSegment[],
  buildings: ProceduralBuildingSpec[],
  staticColliders: StaticCollider[],
  asphaltTexture: THREE.Texture,
  roadRoughnessTexture: THREE.Texture,
): {
  group: THREE.Group;
  buildingMeshCount: number;
  setNightAmount: (amount: number) => void;
  setRainWetness: (wetness: number) => void;
  update: (playerX: number, playerZ: number, preset: 'low' | 'medium' | 'high', altitudeM?: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'procedural_expanded_city';
  const nightUniform = { value: 0.0 };
  const rainUniform = { value: 0.0 };
  const horizonUniforms: FacadeHorizonUniforms = {
    uCamXZ: { value: new THREE.Vector2(0, 320) },
    uFadeStart: { value: 420 },
    uFadeEnd: { value: 580 },
  };

  // 1. Procedural Tarmac Road Strips merged into minimal geometries
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const dashPositions: number[] = [];
  const dashIndices: number[] = [];

  for (const r of roads) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const len = Math.hypot(dx, dz);
    if (len < 2) continue;
    const nx = -dz / len;
    const nz = dx / len;
    const hw = r.halfWidth;
    const y = r.kind === 'ring' ? 0.021 : 0.019;

    const base = positions.length / 3;
    positions.push(
      r.x1 - nx * hw, y, r.z1 - nz * hw,
      r.x1 + nx * hw, y, r.z1 + nz * hw,
      r.x2 - nx * hw, y, r.z2 - nz * hw,
      r.x2 + nx * hw, y, r.z2 + nz * hw,
    );
    uvs.push(0, 0, 1, 0, 0, len / 18, 1, len / 18);
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);

    // Center dashed lane line
    const dashStep = 12;
    const dashLen = 5.2;
    const ux = dx / len;
    const uz = dz / len;
    for (let d = 3; d + dashLen < len - 3; d += dashStep) {
      const sx = r.x1 + ux * d;
      const sz = r.z1 + uz * d;
      const ex = r.x1 + ux * (d + dashLen);
      const ez = r.z1 + uz * (d + dashLen);
      const db = dashPositions.length / 3;
      const dw = 0.16;
      const dy = y + 0.014;
      dashPositions.push(
        sx - nx * dw, dy, sz - nz * dw,
        sx + nx * dw, dy, sz + nz * dw,
        ex - nx * dw, dy, ez - nz * dw,
        ex + nx * dw, dy, ez + nz * dw,
      );
      dashIndices.push(db, db + 1, db + 2, db + 1, db + 3, db + 2);
    }
  }

  if (positions.length > 0) {
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();

    asphaltTexture.wrapS = THREE.RepeatWrapping;
    asphaltTexture.wrapT = THREE.RepeatWrapping;
    roadRoughnessTexture.wrapS = THREE.RepeatWrapping;
    roadRoughnessTexture.wrapT = THREE.RepeatWrapping;

    const roadMat = new THREE.MeshStandardMaterial({
      map: asphaltTexture,
      roughnessMap: roadRoughnessTexture,
      roughness: 0.87,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    attachRoadRainShader(roadMat, rainUniform, 'proc-road');
    const roadMesh = new THREE.Mesh(roadGeo, roadMat);
    roadMesh.receiveShadow = true;
    group.add(roadMesh);
  }

  if (dashPositions.length > 0) {
    const dashGeo = new THREE.BufferGeometry();
    dashGeo.setAttribute('position', new THREE.Float32BufferAttribute(dashPositions, 3));
    dashGeo.setIndex(dashIndices);
    dashGeo.computeVertexNormals();
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, side: THREE.DoubleSide });
    const dashMesh = new THREE.Mesh(dashGeo, dashMat);
    group.add(dashMesh);
  }

  // 2. Spatial-Cell LOD Instanced City Buildings (multi-variant near detail + single-box far impostor + fade)
  for (const b of buildings) {
    const turned = Math.abs(Math.sin(b.rotY)) > 0.5;
    const hw = (turned ? b.depth : b.width) * 0.5;
    const hd = (turned ? b.width : b.depth) * 0.5;
    staticColliders.push({
      minX: b.x - hw,
      maxX: b.x + hw,
      minZ: b.z - hd,
      maxZ: b.z + hd,
      label: `city-${b.archetype}`,
    });
  }

  const variants = buildArchetypeVariants();
  const crownGeo = new THREE.BoxGeometry(1, 1, 1);
  const impostorBaseGeo = new THREE.BoxGeometry(1, 1, 1);
  impostorBaseGeo.translate(0, 0.5, 0);
  const m = new THREE.Matrix4();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const yUpAxis = new THREE.Vector3(0, 1, 0);
  const scl = new THREE.Vector3();
  const col = new THREE.Color();

  // Shared materials across spatial cells so GPU shader programs are compiled only once
  const archMatConfigs: Record<
    ProceduralBuildingSpec['archetype'],
    { shaderKind: 'sky' | 'mid' | 'ware' | 'urban'; mat: THREE.MeshStandardMaterial; withCrown: boolean }
  > = {
    skyscraper: {
      shaderKind: 'sky',
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.26, metalness: 0.58 }),
      withCrown: true,
    },
    midrise: {
      shaderKind: 'mid',
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.52, metalness: 0.22 }),
      withCrown: true,
    },
    warehouse: {
      shaderKind: 'ware',
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.68, metalness: 0.35 }),
      withCrown: false,
    },
    urbanBlock: {
      shaderKind: 'urban',
      mat: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.08 }),
      withCrown: false,
    },
  };
  for (const cfg of Object.values(archMatConfigs)) {
    attachFacadeShader(cfg.mat, nightUniform, cfg.shaderKind, horizonUniforms);
  }
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x38bdf8,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });
  const impostorMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.66, metalness: 0.18 });
  attachFacadeShader(impostorMat, nightUniform, 'mid', horizonUniforms);

  interface SpatialLodCell {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    nearGroup: THREE.Group;
    farGroup: THREE.Group;
    nearShadowMeshes: THREE.InstancedMesh[];
  }

  const cellBuckets = new Map<string, ProceduralBuildingSpec[]>();
  const xSplit = 0;
  const zBand = (z: number) => (z < -120 ? 0 : z < 260 ? 1 : 2);
  for (const b of buildings) {
    const key = `${b.x < xSplit ? 0 : 1}_${zBand(b.z)}`;
    let arr = cellBuckets.get(key);
    if (!arr) {
      arr = [];
      cellBuckets.set(key, arr);
    }
    arr.push(b);
  }

  const lodCells: SpatialLodCell[] = [];
  for (const cellList of cellBuckets.values()) {
    if (cellList.length === 0) continue;
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const b of cellList) {
      if (b.x - b.width * 0.5 < minX) minX = b.x - b.width * 0.5;
      if (b.x + b.width * 0.5 > maxX) maxX = b.x + b.width * 0.5;
      if (b.z - b.depth * 0.5 < minZ) minZ = b.z - b.depth * 0.5;
      if (b.z + b.depth * 0.5 > maxZ) maxZ = b.z + b.depth * 0.5;
    }

    const nearGroup = new THREE.Group();
    const farGroup = new THREE.Group();
    farGroup.visible = false;
    const nearShadowMeshes: THREE.InstancedMesh[] = [];

    const byType: Record<ProceduralBuildingSpec['archetype'], ProceduralBuildingSpec[]> = {
      skyscraper: [],
      midrise: [],
      warehouse: [],
      urbanBlock: [],
    };
    for (const b of cellList) byType[b.archetype].push(b);

    (['skyscraper', 'midrise', 'warehouse', 'urbanBlock'] as ProceduralBuildingSpec['archetype'][]).forEach((archKey) => {
      const list = byType[archKey];
      if (list.length === 0) return;
      const cfg = archMatConfigs[archKey];
      const archVariants = variants[archKey];
      const subBuckets: ProceduralBuildingSpec[][] = archVariants.map(() => []);
      list.forEach((b, i) => {
        subBuckets[i % archVariants.length].push(b);
      });

      subBuckets.forEach((subList, vIdx) => {
        if (subList.length === 0) return;
        const vGeo = archVariants[vIdx].clone();
        const scaleData = new Float32Array(subList.length * 3);
        const metaData = new Float32Array(subList.length * 4);
        for (let i = 0; i < subList.length; i++) {
          const b = subList[i];
          scaleData[i * 3] = b.width;
          scaleData[i * 3 + 1] = b.height;
          scaleData[i * 3 + 2] = b.depth;
          metaData[i * 4] = Math.max(1, Math.round(b.height / 3.2));
          metaData[i * 4 + 1] = cfg.shaderKind === 'urban' || cfg.shaderKind === 'ware' ? 0.85 : 0.42;
          metaData[i * 4 + 2] = cfg.shaderKind === 'ware' ? 0.35 : 0.95;
          metaData[i * 4 + 3] = (i * 0.37 + vIdx * 0.21) % 1;
        }
        vGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scaleData, 3));
        vGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(metaData, 4));

        const inst = new THREE.InstancedMesh(vGeo, cfg.mat, subList.length);
        inst.castShadow = true;
        inst.receiveShadow = true;
        for (let i = 0; i < subList.length; i++) {
          const b = subList[i];
          pos.set(b.x, 0, b.z);
          quat.setFromAxisAngle(yUpAxis, b.rotY);
          scl.set(b.width, b.height, b.depth);
          m.compose(pos, quat, scl);
          inst.setMatrixAt(i, m);
          col.setHex(b.colorHex);
          inst.setColorAt(i, col);
        }
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        nearGroup.add(inst);
        nearShadowMeshes.push(inst);
      });

      if (cfg.withCrown) {
        const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, list.length);
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          pos.set(b.x, b.height * 0.88, b.z);
          quat.setFromAxisAngle(yUpAxis, b.rotY);
          scl.set(b.width * 0.72 + 0.35, 0.56, b.depth * 0.72 + 0.35);
          m.compose(pos, quat, scl);
          crownInst.setMatrixAt(i, m);
          col.setHex(b.trimHex);
          crownInst.setColorAt(i, col);
        }
        crownInst.instanceMatrix.needsUpdate = true;
        if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
        crownInst.computeBoundingSphere();
        nearGroup.add(crownInst);
      }
    });

    // Far simplified box impostor batch (12 triangles/building, zero shadows, fades with distance)
    const farGeo = impostorBaseGeo.clone();
    const farScaleData = new Float32Array(cellList.length * 3);
    const farMetaData = new Float32Array(cellList.length * 4);
    for (let i = 0; i < cellList.length; i++) {
      const b = cellList[i];
      farScaleData[i * 3] = b.width;
      farScaleData[i * 3 + 1] = b.height;
      farScaleData[i * 3 + 2] = b.depth;
      farMetaData[i * 4] = Math.max(1, Math.round(b.height / 3.2));
      farMetaData[i * 4 + 1] = 0.45;
      farMetaData[i * 4 + 2] = 0.85;
      farMetaData[i * 4 + 3] = (i * 0.29) % 1;
    }
    farGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(farScaleData, 3));
    farGeo.setAttribute('aMeta', new THREE.InstancedBufferAttribute(farMetaData, 4));
    const farInst = new THREE.InstancedMesh(farGeo, impostorMat, cellList.length);
    farInst.castShadow = false;
    farInst.receiveShadow = false;
    for (let i = 0; i < cellList.length; i++) {
      const b = cellList[i];
      pos.set(b.x, 0, b.z);
      quat.setFromAxisAngle(yUpAxis, b.rotY);
      scl.set(b.width, b.height, b.depth);
      m.compose(pos, quat, scl);
      farInst.setMatrixAt(i, m);
      col.setHex(b.colorHex);
      farInst.setColorAt(i, col);
    }
    farInst.instanceMatrix.needsUpdate = true;
    if (farInst.instanceColor) farInst.instanceColor.needsUpdate = true;
    farInst.computeBoundingSphere();
    farGroup.add(farInst);

    group.add(nearGroup, farGroup);
    lodCells.push({ minX, maxX, minZ, maxZ, nearGroup, farGroup, nearShadowMeshes });
  }

  for (const arch of Object.values(variants)) {
    for (const g of arch) g.dispose();
  }

  const update = (playerX: number, playerZ: number, preset: 'low' | 'medium' | 'high', altitudeM = 0) => {
    horizonUniforms.uCamXZ.value.set(playerX, playerZ);
    const altBoost = Math.min(340, Math.max(0, altitudeM - 10) * 6.5);
    const nearDist = (preset === 'low' ? 190 : preset === 'medium' ? 290 : 410) + altBoost * 0.65;
    const farDist = (preset === 'low' ? 460 : preset === 'medium' ? 640 : 880) + altBoost;
    horizonUniforms.uFadeStart.value = Math.max(260, farDist * 0.76);
    horizonUniforms.uFadeEnd.value = Math.max(360, farDist * 1.04);
    const enableShadows = preset !== 'low';

    for (const cell of lodCells) {
      const cx = Math.max(cell.minX, Math.min(cell.maxX, playerX));
      const cz = Math.max(cell.minZ, Math.min(cell.maxZ, playerZ));
      const dist = Math.hypot(playerX - cx, playerZ - cz);
      const showNear = dist <= nearDist;
      const showFar = !showNear && dist <= farDist;
      cell.nearGroup.visible = showNear;
      cell.farGroup.visible = showFar;
      if (showNear) {
        for (const sm of cell.nearShadowMeshes) {
          sm.castShadow = enableShadows;
        }
      }
    }
  };

  return {
    group,
    buildingMeshCount: buildings.length,
    setNightAmount: (amount: number) => {
      nightUniform.value = Math.max(0, Math.min(1, amount));
    },
    setRainWetness: (wetness: number) => {
      rainUniform.value = Math.max(0, Math.min(1, wetness));
    },
    update,
  };
}
