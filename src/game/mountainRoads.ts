export interface MountainWaypoint {
  x: number;
  z: number;
  y: number;
}

export type MountainRoadSurface = 'tarmac' | 'mountainGravel';

export interface MountainRoadDef {
  id: string;
  nameEn: string;
  nameNy: string;
  surface: MountainRoadSurface;
  halfWidth: number;
  speedLimitKmh: number;
  waypoints: MountainWaypoint[];
}

export interface MountainRoadSampleSegment {
  routeId: string;
  surface: MountainRoadSurface;
  halfWidth: number;
  speedLimitKmh: number;
  x1: number;
  z1: number;
  y1: number;
  x2: number;
  z2: number;
  y2: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface MountainPeakDef {
  id: string;
  label: string;
  x: number;
  z: number;
  height: number;
  radius: number;
  ridgeAngle: number;
  ridgeAspect: number;
}

export const EXTENDED_WORLD_BOUNDS = {
  minX: -1450,
  maxX: 1450,
  minZ: -1650,
  maxZ: 1450,
} as const;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Eastern shoreline X(z) of Lake Malawi bay before rising into the Cape Maclear coastal headland.
 */
export function lakeMalawiEastShoreX(z: number): number {
  return 690 + Math.sin(z * 0.0085) * 34 + Math.cos(z * 0.004) * 18;
}

/**
 * True when (x, z) lies inside the navigable/water basin of Lake Malawi bay
 * (bounded on the west by x=218, south by z=215, east by the Cape Maclear headland, and north by z=-910).
 */
export function isInLakeMalawiBasin(x: number, z: number): boolean {
  if (x <= 218 || z >= 215 || z <= -890) return false;
  return x < lakeMalawiEastShoreX(z);
}

/**
 * Smooth Catmull-Rom interpolation across mountain waypoints so switchbacks and grades stay continuous.
 */
function sampleCatmullRomChain(points: MountainWaypoint[], subStepsPerSpan = 8): MountainWaypoint[] {
  if (points.length < 2) return points;
  const out: MountainWaypoint[] = [];
  const getPt = (idx: number) => points[Math.max(0, Math.min(points.length - 1, idx))];

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = getPt(i - 1);
    const p1 = getPt(i);
    const p2 = getPt(i + 1);
    const p3 = getPt(i + 2);
    const steps = subStepsPerSpan;
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const interp = (a: number, b: number, c: number, d: number) =>
        0.5 *
        (2 * b +
          (-a + c) * t +
          (2 * a - 5 * b + 4 * c - d) * t2 +
          (-a + 3 * b - 3 * c + d) * t3);
      out.push({
        x: interp(p0.x, p1.x, p2.x, p3.x),
        z: interp(p0.z, p1.z, p2.z, p3.z),
        // Use cosine-blended elevation between control knots to avoid Catmull-Rom vertical overshoot below y=0
        y: p1.y + (p2.y - p1.y) * (0.5 - 0.5 * Math.cos(Math.PI * t)),
      });
    }
  }
  const last = points[points.length - 1];
  out.push({ x: last.x, z: last.z, y: last.y });
  return out;
}

export const MOUNTAIN_ROAD_DEFS: MountainRoadDef[] = [
  {
    id: 'dedza_escarpment',
    nameEn: 'Dedza Escarpment Switchback Pass',
    nameNy: 'Msewu wa M’mapiri a Dedza',
    surface: 'tarmac',
    halfWidth: 7.5,
    speedLimitKmh: 60,
    waypoints: [
      { x: -585, z: 185, y: 0 },
      { x: -625, z: 185, y: 0 },
      { x: -725, z: 165, y: 5 },
      { x: -835, z: 125, y: 16 },
      { x: -740, z: 10, y: 30 },
      { x: -940, z: -70, y: 46 },
      { x: -1020, z: -205, y: 60 },
      { x: -915, z: -365, y: 50 },
      { x: -765, z: -485, y: 34 },
      { x: -880, z: -615, y: 20 },
      { x: -705, z: -745, y: 6 },
      { x: -620, z: -760, y: 0 },
      { x: -585, z: -760, y: 0 },
    ],
  },
  {
    id: 'dedza_south_spur',
    nameEn: 'Dedza South Foothill Connector',
    nameNy: 'Njira ya Kumwera kwa Dedza',
    surface: 'tarmac',
    halfWidth: 7.0,
    speedLimitKmh: 60,
    waypoints: [
      { x: -585, z: 420, y: 0 },
      { x: -625, z: 415, y: 0 },
      { x: -755, z: 375, y: 11 },
      { x: -875, z: 270, y: 22 },
      { x: -835, z: 125, y: 16 },
    ],
  },
  {
    id: 'mulanje_gravel_pass',
    nameEn: 'Mulanje Laterite Mountain Pass',
    nameNy: 'Msewu wa Dothi la Mulanje',
    surface: 'mountainGravel',
    halfWidth: 6.8,
    speedLimitKmh: 50,
    waypoints: [
      { x: -585, z: 540, y: 0 },
      { x: -625, z: 560, y: 0 },
      { x: -755, z: 635, y: 14 },
      { x: -925, z: 755, y: 34 },
      { x: -795, z: 925, y: 54 },
      { x: -520, z: 1010, y: 66 },
      { x: -230, z: 965, y: 50 },
      { x: 25, z: 985, y: 30 },
      { x: 290, z: 945, y: 20 },
      { x: 545, z: 860, y: 10 },
      { x: 530, z: 765, y: 0 },
      { x: 515, z: 690, y: 0 },
    ],
  },
  {
    id: 'mulanje_m1_south_spur',
    nameEn: 'M1 South Mountain Ridge Link',
    nameNy: 'Njira ya M1 ya ku Mapiri',
    surface: 'mountainGravel',
    halfWidth: 6.6,
    speedLimitKmh: 50,
    waypoints: [
      { x: 0, z: 740, y: 0 },
      { x: 4, z: 768, y: 0 },
      { x: -85, z: 840, y: 9 },
      { x: 105, z: 920, y: 21 },
      { x: 25, z: 985, y: 30 },
    ],
  },
  {
    id: 'chikangawa_west_crest',
    nameEn: 'Chikangawa Highland Crest Highway',
    nameNy: 'Msewu wa Chikangawa Kumpoto',
    surface: 'tarmac',
    halfWidth: 7.6,
    speedLimitKmh: 70,
    waypoints: [
      { x: 0, z: -830, y: 0 },
      { x: -12, z: -865, y: 0 },
      { x: -95, z: -960, y: 12 },
      { x: -295, z: -1050, y: 30 },
      { x: -550, z: -1145, y: 48 },
      { x: -785, z: -1065, y: 42 },
      { x: -930, z: -900, y: 26 },
      { x: -740, z: -780, y: 10 },
      { x: -620, z: -760, y: 0 },
      { x: -585, z: -760, y: 0 },
    ],
  },
  {
    id: 'chikangawa_east_crest',
    nameEn: 'Northern Rift & Lakeshore Crest',
    nameNy: 'Phiri la Nyanja Kumpoto',
    surface: 'tarmac',
    halfWidth: 7.4,
    speedLimitKmh: 70,
    waypoints: [
      { x: 140, z: -830, y: 0 },
      { x: 145, z: -875, y: 0 },
      { x: 195, z: -945, y: 6 },
      { x: 325, z: -1015, y: 20 },
      { x: 525, z: -1095, y: 36 },
      { x: 765, z: -1025, y: 42 },
    ],
  },
  {
    id: 'cape_maclear_coastal',
    nameEn: 'Cape Maclear Coastal Mountain Road',
    nameNy: 'Msewu wa Phiri la Nyanja',
    surface: 'tarmac',
    halfWidth: 7.4,
    speedLimitKmh: 60,
    waypoints: [
      { x: 515, z: 260, y: 0 },
      { x: 645, z: 260, y: 0 },
      { x: 685, z: 255, y: 0 },
      { x: 825, z: 195, y: 14 },
      { x: 845, z: 25, y: 30 },
      { x: 810, z: -175, y: 40 },
      { x: 895, z: -395, y: 46 },
      { x: 845, z: -625, y: 36 },
      { x: 885, z: -835, y: 34 },
      { x: 765, z: -1025, y: 42 },
    ],
  },
  // Graded links tie the scenic mountain passes into Lilongwe's outer road graph.
  {
    id: 'north_ring_chikangawa_link', nameEn: 'Chikangawa Northern Connector', nameNy: 'Njira ya Chikangawa',
    surface: 'tarmac', halfWidth: 6.8, speedLimitKmh: 65,
    waypoints: [{x:140,z:-760,y:0},{x:105,z:-785,y:0},{x:55,z:-810,y:0},{x:0,z:-830,y:0}],
  },
  {
    id: 'northeast_rift_link', nameEn: 'Northern Rift Crest Connector', nameNy: 'Njira ya ku Rift',
    surface: 'tarmac', halfWidth: 6.6, speedLimitKmh: 60,
    waypoints: [{x:140,z:-760,y:0},{x:140,z:-785,y:0},{x:140,z:-810,y:0},{x:140,z:-830,y:0}],
  },
  {
    id: 'northwest_highland_link', nameEn: 'Northwest Highland Arterial', nameNy: 'Msewu wa Kumpoto chakumadzulo',
    surface: 'tarmac', halfWidth: 6.8, speedLimitKmh: 60,
    waypoints: [{x:-145,z:-760,y:0},{x:-235,z:-760,y:0},{x:-345,z:-760,y:0},{x:-465,z:-760,y:0},{x:-585,z:-760,y:0}],
  },
  {
    id: 'dedza_western_approach', nameEn: 'Dedza Escarpment Western Approach', nameNy: 'Njira yolowera ku Dedza',
    surface: 'tarmac', halfWidth: 6.8, speedLimitKmh: 60,
    waypoints: [{x:-465,z:260,y:0},{x:-500,z:235,y:0},{x:-545,z:210,y:0},{x:-585,z:185,y:0}],
  },
  {
    id: 'dedza_south_approach', nameEn: 'Dedza Southern Foothill Link', nameNy: 'Njira ya kumwera kwa Dedza',
    surface: 'tarmac', halfWidth: 6.4, speedLimitKmh: 55,
    waypoints: [{x:-465,z:540,y:0},{x:-500,z:500,y:0},{x:-545,z:460,y:0},{x:-585,z:420,y:0}],
  },
  {
    id: 'mulanje_western_approach', nameEn: 'Mulanje Western Rural Approach', nameNy: 'Njira ya kumadzulo kwa Mulanje',
    surface: 'mountainGravel', halfWidth: 6.2, speedLimitKmh: 45,
    waypoints: [{x:-465,z:540,y:0},{x:-505,z:540,y:0},{x:-545,z:540,y:0},{x:-585,z:540,y:0}],
  },
  {
    id: 'mulanje_eastern_approach', nameEn: 'Mulanje Eastern Highlands Link', nameNy: 'Njira ya kum’mawa kwa Mulanje',
    surface: 'mountainGravel', halfWidth: 6.2, speedLimitKmh: 45,
    waypoints: [{x:365,z:690,y:0},{x:415,z:690,y:0},{x:465,z:690,y:0},{x:515,z:690,y:0}],
  },
  {
    id: 'mulanje_south_ring_link', nameEn: 'Southern Highlands Gateway Link', nameNy: 'Njira ya ku Mapiri akumwera',
    surface: 'mountainGravel', halfWidth: 6.2, speedLimitKmh: 45,
    waypoints: [{x:0,z:690,y:0},{x:0,z:715,y:0},{x:0,z:740,y:0}],
  },
  {
    id: 'cape_maclear_western_approach', nameEn: 'Cape Maclear Lakeshore Approach', nameNy: 'Njira ya ku Cape Maclear',
    surface: 'tarmac', halfWidth: 6.8, speedLimitKmh: 55,
    waypoints: [{x:365,z:260,y:0},{x:415,z:260,y:0},{x:465,z:260,y:0},{x:515,z:260,y:0}],
  },
];

export interface MountainRoutePolylines {
  id: string;
  nameEn: string;
  nameNy: string;
  surface: MountainRoadSurface;
  halfWidth: number;
  speedLimitKmh: number;
  points: MountainWaypoint[];
}

export const MOUNTAIN_POLYLINES: MountainRoutePolylines[] = MOUNTAIN_ROAD_DEFS.map((def) => ({
  id: def.id,
  nameEn: def.nameEn,
  nameNy: def.nameNy,
  surface: def.surface,
  halfWidth: def.halfWidth,
  speedLimitKmh: def.speedLimitKmh,
  points: sampleCatmullRomChain(def.waypoints, 7),
}));

const MOUNTAIN_SEGMENTS: MountainRoadSampleSegment[] = [];
const MOUNTAIN_BOUND_PAD = 30;
for (const route of MOUNTAIN_POLYLINES) {
  for (let i = 0; i < route.points.length - 1; i++) {
    const p1 = route.points[i];
    const p2 = route.points[i + 1];
    MOUNTAIN_SEGMENTS.push({
      routeId: route.id,
      surface: route.surface,
      halfWidth: route.halfWidth,
      speedLimitKmh: route.speedLimitKmh,
      x1: p1.x,
      z1: p1.z,
      y1: p1.y,
      x2: p2.x,
      z2: p2.z,
      y2: p2.y,
      minX: Math.min(p1.x, p2.x) - route.halfWidth - MOUNTAIN_BOUND_PAD,
      maxX: Math.max(p1.x, p2.x) + route.halfWidth + MOUNTAIN_BOUND_PAD,
      minZ: Math.min(p1.z, p2.z) - route.halfWidth - MOUNTAIN_BOUND_PAD,
      maxZ: Math.max(p1.z, p2.z) + route.halfWidth + MOUNTAIN_BOUND_PAD,
    });
  }
}

export const MOUNTAIN_PEAKS: MountainPeakDef[] = [
  // Dedza Escarpment Western Granite Massif
  { id: 'pk_dedza_main', label: 'Dedza Peak', x: -1165, z: -195, height: 118, radius: 220, ridgeAngle: 0.35, ridgeAspect: 1.55 },
  { id: 'pk_dedza_south', label: 'Chongoni Spur', x: -1080, z: 120, height: 88, radius: 175, ridgeAngle: -0.42, ridgeAspect: 1.4 },
  { id: 'pk_dedza_north', label: 'Dzalanyama Dome', x: -1095, z: -560, height: 96, radius: 195, ridgeAngle: 0.62, ridgeAspect: 1.5 },
  // Mulanje Granite Ridge Massif (frames the Southern Gravel Pass like towering granite inselbergs)
  { id: 'pk_mulanje_sapitwa', label: 'Mulanje Granite Crest', x: -640, z: 795, height: 94, radius: 135, ridgeAngle: 0.18, ridgeAspect: 1.35 },
  { id: 'pk_mulanje_south', label: 'Chambe Massif', x: -490, z: 1185, height: 128, radius: 225, ridgeAngle: -0.22, ridgeAspect: 1.65 },
  { id: 'pk_mulanje_east', label: 'Sombani Crag', x: 245, z: 1155, height: 102, radius: 190, ridgeAngle: 0.4, ridgeAspect: 1.45 },
  { id: 'pk_mulanje_west', label: 'Nkhoma Escarpment', x: -1075, z: 960, height: 112, radius: 200, ridgeAngle: -0.55, ridgeAspect: 1.4 },
  // Chikangawa Highland Range (North)
  { id: 'pk_chikangawa_west', label: 'Chikangawa Summit', x: -580, z: -1310, height: 114, radius: 215, ridgeAngle: 0.12, ridgeAspect: 1.6 },
  { id: 'pk_chikangawa_nw', label: 'Viphya North Spur', x: -1090, z: -1120, height: 106, radius: 205, ridgeAngle: 0.72, ridgeAspect: 1.45 },
  { id: 'pk_chikangawa_mid', label: 'Kaningina Ridge', x: 180, z: -1240, height: 96, radius: 185, ridgeAngle: -0.28, ridgeAspect: 1.55 },
  // Cape Maclear / Lake Malawi Coastal Headland Peaks (visible directly behind the lake bay)
  { id: 'pk_maclear_north', label: 'Cape Maclear Crest', x: 1055, z: -920, height: 112, radius: 210, ridgeAngle: -0.45, ridgeAspect: 1.6 },
  { id: 'pk_maclear_mid', label: 'Nankhwali Headland', x: 1045, z: -410, height: 106, radius: 195, ridgeAngle: 0.2, ridgeAspect: 1.5 },
  { id: 'pk_maclear_south', label: 'Monkey Bay Bluff', x: 1015, z: 80, height: 92, radius: 180, ridgeAngle: -0.15, ridgeAspect: 1.45 },
];

export interface MountainRoadSample {
  routeId: string;
  surface: MountainRoadSurface;
  halfWidth: number;
  speedLimitKmh: number;
  dist: number;
  roadY: number;
}

export function sampleMountainRoadAt(x: number, z: number): MountainRoadSample | null {
  // Fast early out inside the central urban basin (keep mulanje_south_ring_link z=690..740 inside sampling!)
  if (x > -560 && x < 490 && z > -805 && z < 675) return null;

  let bestDistSq = Infinity;
  let bestSample: MountainRoadSample | null = null;
  let weightedYSum = 0;
  let weightSum = 0;

  for (let i = 0; i < MOUNTAIN_SEGMENTS.length; i++) {
    const s = MOUNTAIN_SEGMENTS[i];
    if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
    const vx = s.x2 - s.x1;
    const vz = s.z2 - s.z1;
    const wx = x - s.x1;
    const wz = z - s.z1;
    const lenSq = vx * vx + vz * vz;
    let t = lenSq > 1e-6 ? (wx * vx + wz * vz) / lenSq : 0;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
    const dx = wx - t * vx;
    const dz = wz - t * vz;
    const distSq = dx * dx + dz * dz;
    const segY = s.y1 + (s.y2 - s.y1) * t;

    const blendReach = s.halfWidth + MOUNTAIN_BOUND_PAD;
    if (distSq <= blendReach * blendReach) {
      const dist = Math.sqrt(distSq);
      const w = 1 / (dist + 0.5);
      weightedYSum += segY * w;
      weightSum += w;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestSample = {
          routeId: s.routeId,
          surface: s.surface,
          halfWidth: s.halfWidth,
          speedLimitKmh: s.speedLimitKmh,
          dist,
          roadY: segY,
        };
      }
    }
  }

  if (!bestSample) return null;
  if (weightSum > 0) {
    bestSample.roadY = weightedYSum / weightSum;
  }
  return bestSample;
}

export function isOnMountainRoad(x: number, z: number, extraMargin = 0): boolean {
  const sample = sampleMountainRoadAt(x, z);
  return sample !== null && sample.dist <= sample.halfWidth + extraMargin;
}

export function getMountainRoadSurfaceAt(x: number, z: number): MountainRoadSurface | null {
  const sample = sampleMountainRoadAt(x, z);
  if (!sample || sample.dist > sample.halfWidth + 1.2) return null;
  return sample.surface;
}

/**
 * Computes sculpted foothills, granite inselbergs, and coastal mountain elevations outside the core city,
 * blended seamlessly into graded mountain road corridors.
 */
export function getMountainTerrainHeight(x: number, z: number): number {
  // Core urban plateau & runways stay untouched
  const outsideCity =
    Math.max(
      smoothstep(-545, -670, x),
      smoothstep(510, 665, x),
      smoothstep(685, 815, z),
      smoothstep(-795, -915, z),
    );
  const lakeCoastFactor =
    z < 225 && z > -940 ? smoothstep(lakeMalawiEastShoreX(z) - 8, lakeMalawiEastShoreX(z) + 55, x) : 0;
  const envelope = Math.max(outsideCity, lakeCoastFactor);

  let baseHeight = 0;
  if (envelope > 0.001) {
    // Undulating highland foothills
    const undulation =
      10.5 +
      Math.sin(x * 0.0085 + 0.4) * Math.cos(z * 0.009 - 0.3) * 7.5 +
      Math.abs(Math.sin(x * 0.017 - z * 0.013)) * 8.0;
    baseHeight += undulation * envelope;

    // Natural Mulanje/Nyika-inspired granite massifs with broad shoulders, flat plateaus & stepped ridges (no conical spikes)
    for (let i = 0; i < MOUNTAIN_PEAKS.length; i++) {
      const pk = MOUNTAIN_PEAKS[i];
      const dx = x - pk.x;
      const dz = z - pk.z;
      const cosA = Math.cos(pk.ridgeAngle);
      const sinA = Math.sin(pk.ridgeAngle);
      const rx = (dx * cosA - dz * sinA) / pk.ridgeAspect;
      const rz = dx * sinA + dz * cosA;
      const d = Math.hypot(rx, rz);
      if (d >= pk.radius) continue;
      const u = 1 - smoothstep(0, pk.radius, d);
      // Broad sweeping shoulder with softened flat-topped granite plateau cap
      const broadSlope = Math.pow(u, 0.92);
      const plateauShape = Math.min(broadSlope, 0.78 + (broadSlope - 0.78) * 0.28);
      const strata = Math.sin(plateauShape * Math.PI * 3.5) * 0.045 * u;
      const crag = 0.86 + 0.14 * Math.abs(Math.sin(rx * 0.031 + rz * 0.024) * Math.cos(rz * 0.019 - rx * 0.014));
      baseHeight += pk.height * Math.max(0, plateauShape + strata) * crag;
    }
  }

  // Smoothly grade terrain along every mountain pass carriageway so lanes are flat & drivable
  const roadSample = sampleMountainRoadAt(x, z);
  if (roadSample) {
    const flatSpan = roadSample.halfWidth + 2.4;
    const cutSpan = roadSample.halfWidth + MOUNTAIN_BOUND_PAD;
    if (roadSample.dist <= flatSpan) {
      return roadSample.roadY;
    }
    const blend = 1 - smoothstep(flatSpan, cutSpan, roadSample.dist);
    return baseHeight + (roadSample.roadY - baseHeight) * blend;
  }

  // Never elevate terrain inside Lake Malawi water basin
  if (isInLakeMalawiBasin(x, z)) {
    const lakeFactor = smoothstep(218, 275, x) * (1 - smoothstep(lakeMalawiEastShoreX(z) - 55, lakeMalawiEastShoreX(z), x));
    return -2.4 * lakeFactor;
  }

  return baseHeight;
}

export function getMountainZoneInfo(
  x: number,
  z: number,
): { nameEn: string; nameNy: string; speedLimitKmh: number } | null {
  const sample = sampleMountainRoadAt(x, z);
  if (sample && sample.dist <= sample.halfWidth + 32) {
    const def = MOUNTAIN_ROAD_DEFS.find((r) => r.id === sample.routeId);
    if (def) {
      return { nameEn: def.nameEn, nameNy: def.nameNy, speedLimitKmh: def.speedLimitKmh };
    }
  }
  if (z > 815) {
    return {
      nameEn: 'Mulanje Southern Highlands',
      nameNy: 'Mapiri a Mulanje Kumwera',
      speedLimitKmh: 50,
    };
  }
  if (x < -640) {
    return {
      nameEn: 'Dedza Escarpment Highlands',
      nameNy: 'Mapiri a Dedza Kumadzulo',
      speedLimitKmh: 60,
    };
  }
  if (z < -890) {
    return {
      nameEn: 'Chikangawa Northern Crest',
      nameNy: 'Phiri la Chikangawa Kumpoto',
      speedLimitKmh: 70,
    };
  }
  if (x > 660 && z < 230) {
    return {
      nameEn: 'Cape Maclear Headland',
      nameNy: 'Phiri la Nyanja Kum’mawa',
      speedLimitKmh: 60,
    };
  }
  return null;
}
