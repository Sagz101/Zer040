import { AircraftKind, CareerLevelId, DrivingJob, RingType } from '../types/game';
import {
  CROSS_CONNECTORS,
  CityDistrictId,
  RoadTier,
  eastbankRouteX,
  getDistrictAt,
  getRoadTierAt,
  isOnRiverBridge,
  lilongweRiverZ,
  lingadziStreamZ,
  westernFreightX,
} from './cityNetwork';

import { isOnProceduralRoad } from './proceduralCity';
import { getRegionalRoadAt } from './regionalRoadNetwork';
import {
  EXTENDED_WORLD_BOUNDS,
  getMountainRoadSurfaceAt,
  getMountainTerrainHeight,
  getMountainZoneInfo,
  isInLakeMalawiBasin,
  isOnMountainRoad,
  sampleMountainRoadAt,
} from './mountainRoads';
import { DRIVER_HOME, isOnResidentialDriveway } from './residentialEstates';

export const WORLD_BOUNDS = {
  minX: EXTENDED_WORLD_BOUNDS.minX,
  maxX: EXTENDED_WORLD_BOUNDS.maxX,
  minZ: EXTENDED_WORLD_BOUNDS.minZ,
  maxZ: EXTENDED_WORLD_BOUNDS.maxZ,
};

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Main M1 Highway centerline X(z).
 */
export function roadCenterX(z: number): number {
  if (z >= 160 || z <= -340) return 0;
  const u = (160 - z) / 500;
  const envelope = smoothstep(0, 0.22, u) * (1 - smoothstep(0.78, 1.0, u));
  return Math.sin(u * Math.PI * 2.0) * 32 * envelope;
}

export function roadTangentAngle(z: number): number {
  const dz = 1.0;
  // Northbound step moves from z + dz to z - dz, so deltaX = roadCenterX(z - dz) - roadCenterX(z + dz), deltaZ = -2 * dz.
  // Three.js rotation.y = heading points local -Z toward (-sin(h), -cos(h)), so heading = atan2(-deltaX, -deltaZ) = atan2(-dx, 2 * dz).
  const dx = roadCenterX(z - dz) - roadCenterX(z + dz);
  return Math.atan2(-dx, 2 * dz);
}

/**
 * Blantyre Hills alternate west connector loop (z = 160 down to z = -240).
 */
export function hillsLoopX(z: number): number {
  if (z >= 160 || z <= -240) return roadCenterX(z);
  const u = (160 - z) / 400; // 0..1
  const arch = Math.sin(u * Math.PI);
  return roadCenterX(z) - arch * 112;
}

/**
 * Lake Malawi eastern gravel/lakeshore loop (z = 140 down to z = -240).
 */
export function lakeshoreLoopX(z: number): number {
  if (z >= 140 || z <= -240) return roadCenterX(z);
  const u = (140 - z) / 380;
  const arch = Math.sin(u * Math.PI);
  return roadCenterX(z) + arch * 108;
}

/**
 * Marked Southern Highlands Bonus Branch (z = -170 down to z = -335).
 * Unlocks after 5 consecutive rings and rejoins M1 right before Chisamba Airstrip.
 */
export function bonusBranchX(z: number): number {
  if (z >= -170 || z <= -335) return roadCenterX(z);
  const u = (-170 - z) / 165;
  const arch = Math.sin(u * Math.PI);
  return roadCenterX(z) + arch * 68;
}

function distToSegmentSqXZ(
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
  const t = Math.max(0, Math.min(1, (wx * vx + wz * vz) / lenSq));
  const dx = wx - t * vx;
  const dz = wz - t * vz;
  return dx * dx + dz * dz;
}

/**
 * Determine road surface type at (x, z) for grip/grade gameplay.
 */
export function getRoadSurfaceAt(x: number, z: number): 'tarmac' | 'gravel' {
  const regionalRoad = getRegionalRoadAt(x, z);
  if (regionalRoad) return regionalRoad.roadClass === 'gravel' ? 'gravel' : 'tarmac';
  // River bridges & Capital avenues / signalised crossroads
  if (isOnRiverBridge(x, z)) return 'tarmac';
  if (z >= 210 && z <= 435 && (Math.abs(x) < 15 || Math.abs(z - 260) < 12 || (Math.abs(x) < 23 && Math.abs(z - 260) < 23))) {
    return 'tarmac';
  }
  // Old Town Market Street alley (x = 30.3, z = 256..356) & Capital Garage open bay spur (x = 0..36, z = 344..355)
  if (x >= 26.8 && x <= 33.8 && z >= 256 && z <= 356) {
    return 'tarmac';
  }
  if (x >= 0 && x <= 36 && z >= 344 && z <= 355) {
    return 'tarmac';
  }
  // Old Town Crossroads East (x = -6..106) & Far-West tie (x = -108..-58) clearing Area 2 Mosque at (-41, 326)
  if (Math.abs(z - 330) < 5.8 && ((x >= -6 && x <= 106) || (x >= -108 && x <= -58))) {
    return 'tarmac';
  }
  // Southgate neighbourhood outer loop & outer urban ring highways (z = 420 -> 260, x = +-62, +-104)
  if (
    z >= 256 &&
    z <= 426 &&
    (Math.abs(x - 62) < 8 || Math.abs(x + 62) < 8 || Math.abs(x - 104) < 7.5 || Math.abs(x + 104) < 7.5)
  ) {
    return 'tarmac';
  }
  // Scorchers Stadium plaza apron & entry driveways (west gate x=645..688, south gate z=512..546)
  if (x >= 642 && x <= 688 && z >= 408 && z <= 544) {
    return 'tarmac';
  }
  if (x >= 675 && x <= 825 && z >= 512 && z <= 548) {
    return 'tarmac';
  }
  // Residential driveways & street aprons (smooth paved exit from home onto the road)
  if (isOnResidentialDriveway(x, z)) {
    return 'tarmac';
  }
  // Cross-connectors linking the 3 north routes + Southgate loop
  for (const conn of CROSS_CONNECTORS) {
    if (Math.abs(z - conn.z) < 8.5 && x >= conn.minX - 6 && x <= conn.maxX + 6) {
      return 'tarmac';
    }
  }
  // Chisamba runway & apron (extended RWY 18/36 + north blast pad)
  if (z <= -345 && z >= -735 && Math.abs(x) < 52) {
    return 'tarmac';
  }
  // Lakeside Airstrip getaway escape corridor + runway apron connector (112, -185) -> (70, -135) -> (70, -10)
  if (x >= 62.5 && x <= 77.5 && z >= -142 && z <= -8) {
    return 'tarmac';
  }
  if (distToSegmentSqXZ(x, z, 112, -185, 70, -135) <= 7.5 * 7.5) {
    return 'tarmac';
  }
  // Highland Plateau getaway escape corridor + runway apron connector (-148, -140) -> (-135, -118) + ridge descent ramp (-142..-104, z=-18)
  if (x >= -142.5 && x <= -127.5 && z >= -140 && z <= -8) {
    return 'tarmac';
  }
  if (distToSegmentSqXZ(x, z, -148, -140, -135, -118) <= 7.5 * 7.5) {
    return 'tarmac';
  }
  if (Math.abs(z - -18) < 8.5 && x >= -142 && x <= -104) {
    return 'tarmac';
  }
  // Main M1 / Capital triple boulevard / Northern motorway tarmac
  const mainHalfW = z >= 105 && z <= 245 ? 14 : 11.5;
  if (Math.abs(x - roadCenterX(z)) < mainHalfW && z >= -360 && z <= 430) {
    return 'tarmac';
  }
  // Western Freight Connector tarmac
  if (z <= 262 && z >= -24 && Math.abs(x - westernFreightX(z)) < 9.5) {
    return 'tarmac';
  }
  // Eastbank Bridge Route & Riverside Promenade tarmac
  if (z <= 255 && z >= -24 && Math.abs(x - eastbankRouteX(z)) < 9.0) {
    return 'tarmac';
  }
  // Blantyre Hills steep tarmac connector
  if (z <= 160 && z >= -240 && Math.abs(x - hillsLoopX(z)) < 8.5) {
    return 'tarmac';
  }
  // Lake Malawi eastern tarmac loop (tarmacked & bridged across Lingadzi Stream)
  if (z <= 140 && z >= -240 && Math.abs(x - lakeshoreLoopX(z)) < 8.0) {
    return 'tarmac';
  }
  // Marked Bonus Branch compacted tarmac
  if (z <= -170 && z >= -335 && Math.abs(x - bonusBranchX(z)) < 8.0) {
    return 'tarmac';
  }
  // Expanded procedural ring roads, avenues & randomized city streets
  if (isOnProceduralRoad(x, z)) {
    return 'tarmac';
  }
  // Paved mountain pass highways (Dedza Escarpment, Chikangawa Crest, Cape Maclear Coastal)
  if (getMountainRoadSurfaceAt(x, z) === 'tarmac') {
    return 'tarmac';
  }
  // Off-road terrain & packed-earth mountain gravel passes
  return 'gravel';
}

/**
 * Detailed surface classification differentiating laterite mountain passes from off-road bush.
 */
export function getDrivableSurfaceDetail(x: number, z: number): 'tarmac' | 'mountainGravel' | 'gravel' {
  const mtnSurface = getMountainRoadSurfaceAt(x, z);
  if (mtnSurface === 'mountainGravel') return 'mountainGravel';
  return getRoadSurfaceAt(x, z);
}

/**
 * True when (x, z) falls inside deep Lake Malawi bay water (not on any coastal headland or bridge).
 */
export function isInLakeMalawiWater(x: number, z: number): boolean {
  if (!isInLakeMalawiBasin(x, z)) return false;
  if (isOnRiverBridge(x, z) || isOnMountainRoad(x, z, 2)) return false;
  return groundHeightAt(x, z) < -0.55;
}

/**
 * Terrain elevation at (x, z).
 * Blantyre Hills west connector rises smoothly up to +13m so trucks feel real hill grades!
 */
export function groundHeightAt(x: number, z: number): number {
  // Keep bridge decks flat and slightly elevated over water
  if (isOnRiverBridge(x, z)) return 0.15;
  // Regional corridors share the sculpted regional terrain profile and are graded to it.
  if (getRegionalRoadAt(x, z, 0.8)) return getMountainTerrainHeight(x, z);

  // Capital, Old Town, Southgate, East Metropolis & Scorchers Stadium flat grids + Chisamba Airstrip flat
  if (z >= 258 && z <= 755 && x >= -595 && x <= 945) return 0;
  if (z <= -340 && z >= -835 && Math.abs(x) < 110) return 0;

  // Lakeshore Destination Runway + Getaway Apron & Escape Road terrace (flat at 0.1m)
  if (x >= 64 && x <= 148 && z >= -332 && z <= -76) return 0.1;
  if (x >= 62 && x <= 84 && z >= -105 && z <= -4) return 0.1;

  // Blantyre Highland Plateau -> M1 North Merge smooth descent ramp along z = -18 (x = -135 -> -104)
  if (x >= -135 && x <= -104 && z >= -26 && z <= -10) {
    return 13.5 * smoothstep(-104, -128, x);
  }

  // Blantyre Highland Plateau Runway + Getaway Road terrace (flat at 13.5m)
  if (x >= -182 && x <= -124 && z >= -240 && z <= 4) return 13.5;

  // Keep Main M1 / Capital triple boulevard / Northern motorway flat at 0
  if (Math.abs(x - roadCenterX(z)) < 18 && z >= -835 && z <= 750) return 0;

  // Western Freight Connector & Eastbank Promenade graded corridors
  if (z <= 262 && z >= -24 && Math.abs(x - westernFreightX(z)) < 13) return 0.1;
  if (z <= 255 && z >= -24 && Math.abs(x - eastbankRouteX(z)) < 13) return 0.15;

  // Lilongwe River & Lingadzi Stream carved channels (outside bridge spans)
  if (x >= -170 && x <= 148 && Math.abs(z - lilongweRiverZ(x)) < 7.2) {
    return -1.45;
  }
  if (x >= 44 && x <= 148 && Math.abs(z - lingadziStreamZ(x)) < 5.2) {
    return -1.15;
  }

  // Capital & Old Town flat ground away from river (East Metropolis/Stadium starts at z >= 258)
  if (z >= 200 && z <= 755 && x >= -595 && x <= 560) return 0;

  // Expanded procedural roads & West/North/Stadium urban blocks stay smoothly graded at grade 0
  if (x >= -600 && x <= 945 && z >= -835 && z <= 755 && isOnProceduralRoad(x, z, 9) && !sampleMountainRoadAt(x, z)) return 0;

  // Marked Bonus Branch graded level corridor (0.05m)
  if (z <= -165 && z >= -340 && Math.abs(x - bonusBranchX(z)) < 14) return 0.05;

  // Lakeshore tarmac loop stays near shore elevation (0.2m)
  if (z <= 150 && z >= -250 && Math.abs(x - lakeshoreLoopX(z)) < 18) return 0.2;

  // Blantyre Hills & West Ridge (stays west of Western Freight Connector x < -110 up to x > -245)
  if (x < -108 && x > -245 && z < 185 && z > -325) {
    const westFactor = smoothstep(-108, -145, x) * (1 - smoothstep(-215, -245, x));
    const zSpan = smoothstep(185, 95, z) * (1 - smoothstep(-215, -325, z));
    return 13.5 * westFactor * zSpan;
  }

  // Southern Highlands Tea Slopes (-250 to -345)
  if (z <= -245 && z >= -345 && Math.abs(x - roadCenterX(z)) > 16 && Math.abs(x) < 120) {
    const dist = Math.abs(x - roadCenterX(z));
    return smoothstep(16, 95, dist) * 6.5;
  }

  // Smoothly graded Mountain Passes, Lake Malawi bay basin & granite massifs
  const mtnRoad = sampleMountainRoadAt(x, z);
  if (mtnRoad || x < -545 || x > 218 || z > 685 || z < -795) {
    return getMountainTerrainHeight(x, z);
  }

  return 0;
}

export function getZoneInfo(
  x: number,
  z: number,
): {
  id: 'capital' | 'hills' | 'lakeshore' | 'highlands' | 'highway';
  districtId: CityDistrictId;
  districtAreas: string;
  roadTier: RoadTier;
  nameEn: string;
  nameNy: string;
  speedLimitKmh: number;
} {
  const d = getDistrictAt(x, z);
  const roadTier = getRoadTierAt(x, z);

  // Outer Mountain Passes & Escarpments (Dedza, Mulanje, Chikangawa, Cape Maclear)
  if (x < -605 || x > 655 || z > 750 || z < -840) {
    const mtnZone = getMountainZoneInfo(x, z);
    if (mtnZone) {
      const mtnId: 'hills' | 'lakeshore' | 'highlands' =
        x > 640 && z < 230 ? 'lakeshore' : z < -840 ? 'highlands' : 'hills';
      return {
        id: mtnId,
        districtId: d.id,
        districtAreas: 'Highland Pass',
        roadTier: 'arterial',
        nameEn: mtnZone.nameEn,
        nameNy: mtnZone.nameNy,
        speedLimitKmh: mtnZone.speedLimitKmh,
      };
    }
  }

  // Chisamba & Southern Highlands approach
  if (z <= -275) {
    return {
      id: 'highlands',
      districtId: z <= -355 ? 'chisamba' : 'northernGateway',
      districtAreas: d.mapActionAreas,
      roadTier,
      nameEn: z <= -355 ? 'Chisamba Departure Airstrip' : 'M1 Northern Motorway · Chisamba Approach',
      nameNy: z <= -355 ? 'Bwalo la Ndege la Chisamba' : 'Msewu wa M1 · Mbali ya Chisamba',
      speedLimitKmh: z <= -345 ? 60 : 90,
    };
  }
  // Far-west Blantyre Hills loop beyond West Rail corridor
  if (x < -118 && z < 165) {
    return {
      id: 'hills',
      districtId: 'westRail',
      districtAreas: d.mapActionAreas,
      roadTier: 'arterial',
      nameEn: 'Blantyre Hillside Ridge',
      nameNy: 'Mapiri a Blantyre',
      speedLimitKmh: 60,
    };
  }
  // Outer Lakeshore gravel loop
  if (x > 105 && z < 145) {
    return {
      id: 'lakeshore',
      districtId: 'eastbank',
      districtAreas: d.mapActionAreas,
      roadTier: 'arterial',
      nameEn: 'Eastbank & Lakeshore Road',
      nameNy: 'Msewu wa Eastbank & Nyanja',
      speedLimitKmh: 60,
    };
  }
  // Core Lilongwe 2063 6-district open world
  if (d.id === 'southgate' || d.id === 'oldTown' || d.id === 'capitalCentre') {
    return {
      id: 'capital',
      districtId: d.id,
      districtAreas: d.mapActionAreas,
      roadTier,
      nameEn: `${d.nameEn} (${d.mapActionAreas})`,
      nameNy: d.nameNy,
      speedLimitKmh: d.speedLimitKmh,
    };
  }
  if (d.id === 'westRail') {
    return {
      id: 'hills',
      districtId: d.id,
      districtAreas: d.mapActionAreas,
      roadTier,
      nameEn: `${d.nameEn} (${d.mapActionAreas})`,
      nameNy: d.nameNy,
      speedLimitKmh: d.speedLimitKmh,
    };
  }
  if (d.id === 'eastbank') {
    const onBridgeApproach = Math.abs(x - 74) < 16 && z > 205 && z < 260;
    return {
      id: 'lakeshore',
      districtId: d.id,
      districtAreas: d.mapActionAreas,
      roadTier,
      nameEn: onBridgeApproach ? 'Eastbank River Bridge (Slow Approach)' : `${d.nameEn} (${d.mapActionAreas})`,
      nameNy: onBridgeApproach ? 'Mlatho wa Eastbank' : d.nameNy,
      speedLimitKmh: onBridgeApproach ? 40 : d.speedLimitKmh,
    };
  }
  return {
    id: 'highway',
    districtId: d.id,
    districtAreas: d.mapActionAreas,
    roadTier,
    nameEn: `${d.nameEn} (${d.mapActionAreas})`,
    nameNy: d.nameNy,
    speedLimitKmh: d.speedLimitKmh,
  };
}

export const LANDMARKS = {
  townCrossroadsZ: 330, // Traffic signal intersection
  townSpawn: { x: -3.5, z: 378 }, // Left-hand lane facing north (-Z)!
  marketDepot: { x: 24, z: 325 },
  speedCameraZ: 205,
  roadblockDefaultZ: 15,

  // Six Road Traffic Directorate patrol corridors (040 MG 001, 002, 003 across urban & highway routes)
  directorateZones: [
    { plate: '040 MG 001' as const, minZ: -95, maxZ: 65, route: 'main' as const },
    { plate: '040 MG 002' as const, minZ: -265, maxZ: -105, route: 'main' as const },
    { plate: '040 MG 003' as const, minZ: -210, maxZ: 110, route: 'hills' as const },
    { plate: '040 MG 001' as const, minZ: 110, maxZ: 255, route: 'main' as const },
    { plate: '040 MG 002' as const, minZ: 25, maxZ: 235, route: 'westRail' as const },
    { plate: '040 MG 003' as const, minZ: 25, maxZ: 235, route: 'eastbank' as const },
  ],

  garages: [
    { id: 'capitalGarage', label: 'Capital Garage', x: 34, z: 350 },
    { id: 'hillsGarage', label: 'Blantyre Industrial Garage', x: -106, z: -45 },
  ],
  fuelStops: [
    { id: 'm1Fuel', label: 'M1 Fuel Stop', x: 36, z: 95 },
    { id: 'shoreFuel', label: 'Lakeshore Fuel Stop', x: 102, z: -155 },
  ],
  markets: [
    { id: 'capitalMarket', label: 'Capital Market', x: 24, z: 325 },
    { id: 'shoreMarket', label: 'Waterfront Market', x: 112, z: -70 },
  ],
  busStops: [
    { id: 'capitalBus', label: 'Capital Minibus Stop', x: -17.2, z: 298 },
    { id: 'hillsBus', label: 'Hillside Bus Stop', x: -107, z: 58 },
    { id: 'stadiumBus', label: 'Stadium Gate Bus Stop', x: 660, z: 422 },
  ],
  scorchersStadium: {
    id: 'scorchersStadium',
    label: 'Bingu National Stadium — Scorchers vs Argentina',
    x: 745,
    z: 465,
    halfW: 66,
    halfL: 52,
    gateWest: { x: 678, z: 465 },
    gateSouth: { x: 745, z: 517 },
  },
  driverHome: DRIVER_HOME,
  fishingVillage: { x: 118, z: 42 },

  // Aircraft locations at Chisamba Departure Airstrip & Lakeshore Destination Runway
  gazellePad: { x: 34, z: -435 },
  pumaPad: { x: -34, z: -495 },
  dornierPad: { x: 0, z: -575, heading: Math.PI }, // Runway 18 facing South for takeoff roll
  airstripCarPark: { x: -12, z: -552 },
  lakeshoreStrip: { x: 122, z: -205, halfW: 15, halfL: 115 }, // 230m x 30m Destination Runway
  highlandStrip: { x: -148, z: -172, halfW: 11.5, halfL: 60 }, // 120m x 23m Highland Plateau Strip

  elzPads: [
    { id: 'airfield', label: 'Chisamba Gazelle Helipad', x: 34, z: -435, radius: 16 },
    { id: 'pumaPad', label: 'Chisamba Heavy Pad', x: -34, z: -495, radius: 16 },
    { id: 'lakeshore', label: 'Lakeshore ELZ', x: 116, z: -120, radius: 15 },
    { id: 'ridge', label: 'Hillside Saddle ELZ', x: -98, z: -165, radius: 15 },
  ],
};

export interface AircraftParkingSpot {
  kind: AircraftKind;
  label: string;
  category: 'plane' | 'helicopter';
  x: number;
  z: number;
  heading: number;
  boardRadius: number;
}

export const AIRCRAFT_PARKING_SPOTS: Record<AircraftKind, AircraftParkingSpot> = {
  dornier228: { kind: 'dornier228', label: 'Dornier 228 Turboprop', category: 'plane', x: 0, z: -575, heading: Math.PI, boardRadius: 13 },
  gazelle: { kind: 'gazelle', label: 'SA 341 Gazelle', category: 'helicopter', x: 34, z: -435, heading: 0.25, boardRadius: 10 },
  puma: { kind: 'puma', label: 'AW101 / Puma Heavy', category: 'helicopter', x: -34, z: -495, heading: -0.25, boardRadius: 11 },
  cessna: { kind: 'cessna', label: 'Cessna 172 Skyhawk', category: 'plane', x: -32, z: -420, heading: Math.PI * 0.72, boardRadius: 10 },
  twinProp: { kind: 'twinProp', label: 'Beechcraft Baron', category: 'plane', x: 32, z: -478, heading: -Math.PI * 0.72, boardRadius: 10.5 },
  businessJet: { kind: 'businessJet', label: 'Citation Business Jet', category: 'plane', x: -34, z: -545, heading: Math.PI * 0.8, boardRadius: 11.5 },
  fighterJet: { kind: 'fighterJet', label: 'F-15 Eagle Fighter', category: 'plane', x: 36, z: -535, heading: -Math.PI * 0.8, boardRadius: 12 },
  warbird: { kind: 'warbird', label: 'Mustang Prop Warbird', category: 'plane', x: -34, z: -456, heading: Math.PI * 0.65, boardRadius: 10 },
  cargoPlane: { kind: 'cargoPlane', label: 'Heavy Cargo Freighter', category: 'plane', x: 46, z: -582, heading: -Math.PI * 0.75, boardRadius: 14 },
  airliner: { kind: 'airliner', label: 'Airbus A320 Airliner', category: 'plane', x: -46, z: -586, heading: Math.PI * 0.75, boardRadius: 14 },
  glider: { kind: 'glider', label: 'ASK-21 Sailplane', category: 'plane', x: 34, z: -398, heading: -Math.PI * 0.65, boardRadius: 10.5 },
  medevacHeli: { kind: 'medevacHeli', label: 'Air Ambulance Heli', category: 'helicopter', x: -24, z: -388, heading: 0.35, boardRadius: 10 },
  evtol: { kind: 'evtol', label: '2063 Tilt-Rotor eVTOL', category: 'helicopter', x: 24, z: -512, heading: -0.35, boardRadius: 10 },
  heavyDrone: { kind: 'heavyDrone', label: '2063 Heavy Quad-Drone', category: 'helicopter', x: -24, z: -518, heading: 0.25, boardRadius: 9.5 },
};

export interface LandingSiteConfig {
  id: 'lakeside' | 'highland';
  nameEn: string;
  nameNy: string;
  difficulty: 'easy' | 'hard';
  x: number;
  z: number;
  halfW: number;
  halfL: number;
  elevationY: number;
  runwayLengthM: number;
  carWalkDistM: number;
  responseTimerSec: number;
  getawayCar: { x: number; z: number; heading: number; color: number };
  obstacle: { x: number; z: number; radius: number; heading: number };
  checkpoint: { x: number; z: number; heading: number; radius: number };
}

export const LANDING_SITES: Record<'lakeside' | 'highland', LandingSiteConfig> = {
  lakeside: {
    id: 'lakeside',
    nameEn: 'Lakeside Airstrip',
    nameNy: 'Bwalo la ku Nyanja',
    difficulty: 'easy',
    x: LANDMARKS.lakeshoreStrip.x,
    z: LANDMARKS.lakeshoreStrip.z,
    halfW: LANDMARKS.lakeshoreStrip.halfW,
    halfL: LANDMARKS.lakeshoreStrip.halfL,
    elevationY: 0.1,
    runwayLengthM: 230,
    carWalkDistM: 88,
    responseTimerSec: 42,
    getawayCar: { x: 74, z: -120, heading: Math.PI + 0.08, color: 0x10b981 },
    obstacle: { x: 69.5, z: -66, radius: 2.35, heading: 0.08 },
    checkpoint: { x: 68, z: -15, heading: Math.PI, radius: 10 },
  },
  highland: {
    id: 'highland',
    nameEn: 'Highland Landing Strip',
    nameNy: 'Bwalo la M’mapiri',
    difficulty: 'hard',
    x: LANDMARKS.highlandStrip.x,
    z: LANDMARKS.highlandStrip.z,
    halfW: LANDMARKS.highlandStrip.halfW,
    halfL: LANDMARKS.highlandStrip.halfL,
    elevationY: 13.5,
    runwayLengthM: 120,
    carWalkDistM: 26,
    responseTimerSec: 30,
    getawayCar: { x: -135, z: -116, heading: Math.PI, color: 0xf59e0b },
    obstacle: { x: -138.2, z: -66, radius: 2.35, heading: 0 },
    checkpoint: { x: -135, z: -16, heading: Math.PI, radius: 10 },
  },
};

export const FLIGHT_SHIELD_RINGS: Array<{ order: 1 | 2 | 3; x: number; y: number; z: number }> = [
  { order: 1, x: 38, y: 28, z: -415 },
  { order: 2, x: 78, y: 34, z: -335 },
  { order: 3, x: 34, y: 36, z: -260 },
];

export interface LevelConfig {
  id: CareerLevelId;
  titleEn: string;
  titleNy: string;
  subtitleEn: string;
  subtitleNy: string;
  maxPursuitVehicles: 1 | 2 | 3 | 4 | 5;
  activePoliceCount: number;
  activeDirectorateCount: number;
  initialPursuitLevel: 0 | 1 | 2;
  initialPlateAlert: boolean;
  spawnRoadblock: boolean;
  baseReward: number;
  checkpoint: { x: number; z: number; radius: number; labelEn: string; labelNy: string } | null;
}

export const SUITABLE_ROADBLOCK_ZS = [195, 110, 15, -105, -245] as const;

export const LEVEL_DEFS: Record<CareerLevelId, LevelConfig> = {
  1: {
    id: 1,
    titleEn: 'Lv 1 · The Duplicate',
    titleNy: 'Sitepe 1 · Nambala Yabedwa',
    subtitleEn: 'Start at Auntie Mercy’s Capital Garage, clear the M1 ANPR gantry, choose an escape route to retrieve the Courier Yard log on foot, and return with zero pursuit.',
    subtitleNy: 'Yambani ku Garaji ya Capital ndi Auntie Mercy, dutsani kamera ya M1 ANPR, tengani umboni ku Courier Yard pansi, ndikubwerera popanda apolisi.',
    maxPursuitVehicles: 2,
    activePoliceCount: 2,
    activeDirectorateCount: 2,
    initialPursuitLevel: 0,
    initialPlateAlert: false,
    spawnRoadblock: false,
    baseReward: 22000,
    checkpoint: {
      x: roadCenterX(175) - 3.5,
      z: 175,
      radius: 13,
      labelEn: 'M1 North Checkpoint',
      labelNy: 'Chipata cha M1 Kumpoto',
    },
  },
  2: {
    id: 2,
    titleEn: 'Lv 2 · Plate Alert',
    titleNy: 'Sitepe 2 · Chenjezo la Nambala',
    subtitleEn: 'Carry your Delivery Receipt to M1 Weighbridge Checkpoint so Directorate 040 MG logs the second sighting of cloned plate LL 402 MW.',
    subtitleNy: 'Bweretsani risiti ku M1 Weighbridge Checkpoint kuti 040 MG ilembe umboni wachiwiri wa nambala yofanana LL 402 MW.',
    maxPursuitVehicles: 3,
    activePoliceCount: 3,
    activeDirectorateCount: 3,
    initialPursuitLevel: 0,
    initialPlateAlert: false,
    spawnRoadblock: false,
    baseReward: 28000,
    checkpoint: {
      x: roadCenterX(20) - 3.5,
      z: 20,
      radius: 13,
      labelEn: 'M1 Weighbridge Checkpoint',
      labelNy: 'Chipata cha M1 Pakati',
    },
  },
  3: {
    id: 3,
    titleEn: 'Lv 3 · Blantyre Ridge',
    titleNy: 'Sitepe 3 · Mapiri a Blantyre',
    subtitleEn: 'Carry the Sealed Relief Ledger up Blantyre Ridge roadblock bays to confirm the witness rendezvous with zero pursuit.',
    subtitleNy: 'Nyamulani buku laumboni kudzera m’mapiri a Blantyre kufika ku Blantyre Ridge Checkpoint popanda kuthamangitsidwa.',
    maxPursuitVehicles: 3,
    activePoliceCount: 3,
    activeDirectorateCount: 4,
    initialPursuitLevel: 0,
    initialPlateAlert: false,
    spawnRoadblock: true,
    baseReward: 34000,
    checkpoint: {
      x: hillsLoopX(-185),
      z: -185,
      radius: 14,
      labelEn: 'Blantyre Ridge Checkpoint',
      labelNy: 'Chipata cha Mapiri',
    },
  },
  4: {
    id: 4,
    titleEn: 'Lv 4 · Airstrip Run',
    titleNy: 'Sitepe 4 · Ulendo wa ku Chisamba',
    subtitleEn: 'Drive south past roadblocks to the Chisamba Dornier Apron, exit on foot, and board the Dornier 228 cleanly with zero pursuit.',
    subtitleNy: 'Fikani ku bwalo la Dornier 228 ku Chisamba, tulukani pansi, ndipo kwerani ndege popanda mlandu.',
    maxPursuitVehicles: 4,
    activePoliceCount: 4,
    activeDirectorateCount: 5,
    initialPursuitLevel: 0,
    initialPlateAlert: false,
    spawnRoadblock: true,
    baseReward: 42000,
    checkpoint: {
      x: -12,
      z: -552,
      radius: 18,
      labelEn: 'Chisamba Dornier Apron',
      labelNy: 'Bwalo la Dornier 228 ku Chisamba',
    },
  },
  5: {
    id: 5,
    titleEn: 'Lv 5 · Road to Runway',
    titleNy: 'Sitepe 5 · Njira ya Bwalo la Ndege',
    subtitleEn: 'Cockpit launch from Chisamba: start turboprops, take off, select strip, land & stop, shut down & exit, and deliver the ledger to the witness gate.',
    subtitleNy: 'Yambani m’ndege ya Dornier 228 ku Chisamba: yambitsani injini, ulukani, terani bwino, ndikupereka umboni ku chipata.',
    maxPursuitVehicles: 5,
    activePoliceCount: 5,
    activeDirectorateCount: 6,
    initialPursuitLevel: 0,
    initialPlateAlert: false,
    spawnRoadblock: false,
    baseReward: 55000,
    checkpoint: null,
  },
};

export const OFFENCE_FINES = {
  redLight: 250,
  failureToStop: 550,
  roadblockBreach: 750,
  unauthorizedTakeoff: 950,
} as const;

export function calculateSpeedingFine(overKmh: number): 50 | 120 | 350 | 650 {
  if (overKmh > 35) return 650;
  if (overKmh >= 21) return 350;
  if (overKmh >= 11) return 120;
  return 50;
}

export const SIGNATURE_MISSIONS: DrivingJob[] = [
  {
    id: 'mission_ridge_clearance',
    region: 'highlands',
    titleEn: 'Ridge Clearance',
    titleNy: 'Kuyeretsa Msasa wa ku Mapiri',
    subtitleEn: 'Auntie Mercy has traced the cloned-plate network to a highland camp. Fly the Gazelle from Chisamba, follow the ridge operation route, confirm each target area and extract at the highland strip. Limited time: 12 minutes.',
    subtitleNy: 'Auntie Mercy wapeza msasa wa gulu la manambala abodza kumapiri. Yendetsani Gazelle kuchokera ku Chisamba, tsatirani njira ya ntchito, ndipo mubwerere ku bwalo la ndege.',
    stops: [
      { label: 'Chisamba Forward Helipad — launch', x: 34, z: -435 },
      { label: 'Ridge Approach — identify the camp', x: -98, z: -165 },
      { label: 'Camp HQ — confirm primary objective', x: -128, z: -218 },
      { label: 'Fuel & Ammunition Yard — confirm secondary objective', x: -154, z: -246 },
      { label: 'Aircraft Pad — intercept window', x: -118, z: -282 },
      { label: 'Highland Strip — extraction', x: -148, z: -172 },
    ],
    basePay: 85000,
    timeLimitSec: 720,
    triggersFlightStep: true,
    type: 'signature',
  },
  {
    id: 'mission_runway_escape',
    region: 'highlands',
    titleEn: 'Road to Runway (Market -> Highway -> Hillside -> Chisamba)',
    titleNy: 'Njira ya Bwalo la Ndege (Msika -> M1 -> Mapiri -> Chisamba)',
    subtitleEn: 'Enter your car in Capital Market, boost down the M1, climb Blantyre Hillside Road, exit at Chisamba Hangar, board the Dornier 228 & land cleanly at Lakeshore.',
    subtitleNy: 'Lowani m’galimoto ku Msika, gwiritsani Boost pa M1, pitani ku Mapiri, tulukani ku Chisamba, kwerani Dornier 228 ndikuterera ku Nyanja.',
    stops: [
      { label: 'Capital Market Escape Pickup', x: 14, z: 318 },
      { label: 'M1 North Straight (Use Boost!)', x: -3.5, z: 120 },
      { label: 'Blantyre Hillside Junction', x: -112, z: -20 },
      { label: 'Chisamba Hangar & Dornier 228 Apron', x: -12, z: -552 },
    ],
    basePay: 45000,
    timeLimitSec: 230,
    triggersFlightStep: true,
    type: 'signature',
  },
  {
    id: 'mission_road_to_runway',
    region: 'highlands',
    titleEn: 'Road to Runway',
    titleNy: 'Kuchokera ku Msika kupita ku Bwalo la Ndege',
    subtitleEn: 'Deliver supplies from Capital Market via Hillside Road to Chisamba Airstrip, then fly the Gazelle.',
    subtitleNy: 'Perekani katundu kuchokera ku Msika kupita ku Chisamba, kenako ulutsani Gazelle.',
    stops: [
      { label: 'Capital Market Loading Bay', x: 22, z: 325 },
      { label: 'Blantyre Industrial Depot', x: -102, z: -42 },
      { label: 'Chisamba Hangar Apron', x: -24, z: -445 },
    ],
    basePay: 38000,
    timeLimitSec: 165,
    triggersFlightStep: true,
    type: 'signature',
  },
  {
    id: 'mission_market_morning',
    region: 'capital',
    titleEn: 'Market Morning',
    titleNy: 'M’mawa pa Msika',
    subtitleEn: 'Make 3 rush-hour deliveries across Capital Market, Minibus Stop & Ministry Boulevard.',
    subtitleNy: 'Tumizani katundu m’malo atatu a mu Lilongwe panthawi yachisokonezo.',
    stops: [
      { label: 'Capital Market Stall', x: 22, z: 325 },
      { label: 'Administrative Ministry Gate', x: -46, z: 260 },
      { label: 'Capital Minibus Stop', x: -14, z: 298 },
      { label: 'Capital Garage Bay', x: 30, z: 350 },
    ],
    basePay: 28000,
    timeLimitSec: 110,
    type: 'signature',
  },
  {
    id: 'mission_hill_start',
    region: 'hills',
    titleEn: 'Hill Start (Rain)',
    titleNy: 'Kukwera Phiri m’Mvula',
    subtitleEn: 'Haul heavy industrial cargo up the Blantyre hillside connector in the rain without damaging cargo.',
    subtitleNy: 'Nyamulani katundu wolemera m’mapiri a Blantyre m’mvula mosawononga katundu.',
    stops: [
      { label: 'Blantyre Industrial Depot', x: -102, z: -42 },
      { label: 'Hillside Bus Stop', x: -92, z: 58 },
      { label: 'Capital Garage', x: 30, z: 350 },
    ],
    basePay: 34000,
    timeLimitSec: 140,
    requiredWeather: 'rain',
    preferHeavyTruck: true,
    type: 'signature',
  },
  {
    id: 'mission_first_catch',
    region: 'lakeshore',
    titleEn: 'First Catch (Dawn)',
    titleNy: 'Nsomba za M’mamawa',
    subtitleEn: 'Pick up fresh Lake Malawi fish at dawn on the gravel shore road and reach Waterfront Market fast.',
    subtitleNy: 'Tengani nsomba zatsopano m’mamawa ku Nyanja ndikufika ku Msika nthawi isanathe.',
    stops: [
      { label: 'Fishing Village Jetty', x: 116, z: 42 },
      { label: 'Waterfront Market', x: 110, z: -70 },
    ],
    basePay: 30000,
    timeLimitSec: 85,
    requiredTime: 'dawn',
    type: 'signature',
  },
];

export const FINE_RECOVERY_JOB: DrivingJob = {
  id: 'job_fine_recovery',
  region: 'capital',
  titleEn: 'Emergency Fine-Recovery Courier',
  titleNy: 'Ntchito Yachangu Yolipira Chindapusa',
  subtitleEn: 'Complete this urgent dispatch to settle your traffic fine.',
  subtitleNy: 'Gwirani ntchito yachanguyi kuti mulipire chindapusa chanu.',
  stops: [
    { label: 'Capital Market Depot', x: 22, z: 325 },
    { label: 'M1 Fuel Stop', x: 16, z: 95 },
  ],
  basePay: 35000,
  timeLimitSec: 95,
  type: 'fineRecovery',
};

export interface DrivingRingDef {
  id: string;
  type: RingType;
  points: 10 | 25 | 50;
  corridor: 'main' | 'hills' | 'lakeshore' | 'bonus';
  x: number;
  z: number;
  heading: number;
}

export const DRIVING_RINGS: DrivingRingDef[] = [
  // Blue Route Rings (Main market -> M1 -> Chisamba route, 10 pts each)
  { id: 'blue-1', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(352) - 3.5, z: 352, heading: 0 },
  { id: 'blue-2', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(308) - 3.5, z: 308, heading: 0 },
  { id: 'blue-3', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(232) - 3.5, z: 232, heading: 0 },
  { id: 'blue-4', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(185) - 3.5, z: 185, heading: 0 },
  { id: 'blue-5', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(135) - 3.5, z: 135, heading: roadTangentAngle(135) },
  { id: 'blue-6', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(82) - 3.5, z: 82, heading: roadTangentAngle(82) },
  { id: 'blue-7', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(28) - 3.5, z: 28, heading: roadTangentAngle(28) },
  { id: 'blue-8', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-28) - 3.5, z: -28, heading: roadTangentAngle(-28) },
  { id: 'blue-9', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-84) - 3.5, z: -84, heading: roadTangentAngle(-84) },
  { id: 'blue-10', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-140) - 3.5, z: -140, heading: roadTangentAngle(-140) },
  { id: 'blue-11', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-210) - 3.5, z: -210, heading: roadTangentAngle(-210) },
  { id: 'blue-12', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-280) - 3.5, z: -280, heading: roadTangentAngle(-280) },
  { id: 'blue-13', type: 'blue', points: 10, corridor: 'main', x: roadCenterX(-352) - 3.5, z: -352, heading: 0 },
  { id: 'blue-14', type: 'blue', points: 10, corridor: 'main', x: -8, z: -425, heading: 0 },

  // Gold Skill Rings (Optional bends, Blantyre Hillside & Lakeshore gravel connectors, 25 pts each)
  { id: 'gold-rbt', type: 'gold', points: 25, corridor: 'main', x: 17.5, z: 260, heading: 0 },
  { id: 'gold-h1', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(118) - 2.0, z: 118, heading: 0.45 },
  { id: 'gold-h2', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(52) - 2.0, z: 52, heading: 0.25 },
  { id: 'gold-h3', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(-12) - 2.0, z: -12, heading: 0.1 },
  { id: 'gold-h4', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(-78) - 2.0, z: -78, heading: -0.15 },
  { id: 'gold-h5', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(-144) - 2.0, z: -144, heading: -0.35 },
  { id: 'gold-h6', type: 'gold', points: 25, corridor: 'hills', x: hillsLoopX(-206) - 2.0, z: -206, heading: -0.55 },
  { id: 'gold-l1', type: 'gold', points: 25, corridor: 'lakeshore', x: lakeshoreLoopX(95) + 2.0, z: 95, heading: -0.45 },
  { id: 'gold-l2', type: 'gold', points: 25, corridor: 'lakeshore', x: lakeshoreLoopX(25) + 2.0, z: 25, heading: -0.22 },
  { id: 'gold-l3', type: 'gold', points: 25, corridor: 'lakeshore', x: lakeshoreLoopX(-45) + 2.0, z: -45, heading: 0 },
  { id: 'gold-l4', type: 'gold', points: 25, corridor: 'lakeshore', x: lakeshoreLoopX(-115) + 2.0, z: -115, heading: 0.25 },
  { id: 'gold-l5', type: 'gold', points: 25, corridor: 'lakeshore', x: lakeshoreLoopX(-185) + 2.0, z: -185, heading: 0.48 },

  // Purple Bonus Rings (Marked Southern Highlands Bonus Branch, unlocked at 5 consecutive rings, 50 pts each)
  { id: 'purple-1', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-186), z: -186, heading: -0.55 },
  { id: 'purple-2', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-214), z: -214, heading: -0.35 },
  { id: 'purple-3', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-242), z: -242, heading: -0.1 },
  { id: 'purple-4', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-270), z: -270, heading: 0.15 },
  { id: 'purple-5', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-298), z: -298, heading: 0.35 },
  { id: 'purple-6', type: 'purple', points: 50, corridor: 'bonus', x: bonusBranchX(-324), z: -324, heading: 0.55 },
];

export type RoadObstacleKind =
  | 'cone'
  | 'crate'
  | 'pothole'
  | 'deepGravel'
  | 'wetShoulder'
  | 'parkedSedan'
  | 'solidBarrier'
  | 'livestock'
  | 'washout'
  | 'floodedRoad'
  | 'marketCrowd'
  | 'minibusPullout'
  | 'tobaccoConvoy'
  | 'procession';

export interface RoadObstacleDef {
  id: string;
  kind: RoadObstacleKind;
  x: number;
  z: number;
  radius: number;
  heading?: number;
}

export const CANOPY_ZONES: Array<{ x: number; z: number; radius: number; label: string }> = [
  { x: roadCenterX(190) - 9, z: 190, radius: 13, label: 'M1 Acacia Grove' },
  { x: hillsLoopX(70) - 6, z: 70, radius: 14, label: 'Blantyre Pine Bend' },
  { x: hillsLoopX(-110) - 5, z: -110, radius: 14, label: 'Hillside Eucalyptus Stand' },
  { x: lakeshoreLoopX(10) + 6, z: 10, radius: 13, label: 'Lakeshore Palms' },
  { x: roadCenterX(-260) - 8, z: -260, radius: 14, label: 'Tea Estate Shade' },
];

export function isPositionUnderCanopy(x: number, z: number): boolean {
  for (const c of CANOPY_ZONES) {
    if (Math.hypot(x - c.x, z - c.z) <= c.radius) return true;
  }
  return false;
}

export const ROAD_OBSTACLES: RoadObstacleDef[] = [
  // Cones & empty crates (scatter cleanly on contact, light wobble, preserve combo)
  { id: 'cone-m1', kind: 'cone', x: roadCenterX(342) + 4.8, z: 342, radius: 1.3 },
  { id: 'crate-m1', kind: 'crate', x: roadCenterX(292) - 5.6, z: 292, radius: 1.5 },
  { id: 'cone-m2', kind: 'cone', x: roadCenterX(216) + 3.8, z: 216, radius: 1.3 },
  { id: 'crate-m2', kind: 'crate', x: roadCenterX(104) + 4.4, z: 104, radius: 1.5 },
  { id: 'cone-m3', kind: 'cone', x: roadCenterX(44) + 1.8, z: 54, radius: 1.3 },
  { id: 'cone-m4', kind: 'cone', x: roadCenterX(-56) + 4.2, z: -56, radius: 1.3 },
  { id: 'crate-m3', kind: 'crate', x: roadCenterX(-124) - 3.6, z: -114, radius: 1.5 },
  { id: 'cone-b1', kind: 'cone', x: bonusBranchX(-228) - 3.4, z: -228, radius: 1.3 },
  { id: 'crate-b2', kind: 'crate', x: bonusBranchX(-284) + 3.4, z: -284, radius: 1.5 },
  { id: 'cone-air', kind: 'cone', x: -3.2, z: -360, radius: 1.3 },

  // Potholes, deep gravel & wet shoulders (brief loss of grip; worse if fast or boosting)
  { id: 'pot-1', kind: 'pothole', x: roadCenterX(160) + 1.6, z: 160, radius: 2.5 },
  { id: 'pot-2', kind: 'pothole', x: roadCenterX(-4) - 1.2, z: -4, radius: 2.6 },
  { id: 'pot-3', kind: 'pothole', x: roadCenterX(-155) + 2.1, z: -155, radius: 2.5 },
  { id: 'pot-4', kind: 'pothole', x: roadCenterX(-305) - 1.5, z: -305, radius: 2.5 },
  { id: 'pot-h1', kind: 'pothole', x: hillsLoopX(18) + 1.8, z: 18, radius: 2.5 },
  { id: 'grav-l1', kind: 'deepGravel', x: lakeshoreLoopX(58) - 1.6, z: 58, radius: 3.4 },
  { id: 'grav-l2', kind: 'deepGravel', x: lakeshoreLoopX(-82) + 1.4, z: -82, radius: 3.4 },
  { id: 'grav-b1', kind: 'deepGravel', x: bonusBranchX(-256) - 2.4, z: -256, radius: 3.1 },
  { id: 'wet-1', kind: 'wetShoulder', x: roadCenterX(64) - 6.0, z: 64, radius: 3.2 },
  { id: 'wet-2', kind: 'wetShoulder', x: roadCenterX(-112) + 5.8, z: -112, radius: 3.2 },
  { id: 'wet-l1', kind: 'wetShoulder', x: lakeshoreLoopX(-150) + 3.6, z: -150, radius: 3.2 },

  // Parked vehicles & solid barriers (glancing slows car; harder hit breaks combo, cuts boost & damages steering)
  { id: 'park-1', kind: 'parkedSedan', x: roadCenterX(320) + 5.6, z: 320, radius: 2.35, heading: Math.PI },
  { id: 'park-2', kind: 'parkedSedan', x: roadCenterX(148) + 5.4, z: 148, radius: 2.35, heading: Math.PI },
  { id: 'park-3', kind: 'parkedSedan', x: roadCenterX(-68) + 5.4, z: -68, radius: 2.35, heading: Math.PI },
  { id: 'park-h1', kind: 'parkedSedan', x: hillsLoopX(-182) + 4.3, z: -182, radius: 2.35, heading: Math.PI - 0.3 },
  // Staged stopped-vehicle work zone with advance warning cones (Eastbank bridge & Northern Gateway shoulder)
  { id: 'cone-eb-warn', kind: 'cone', x: eastbankRouteX(218) - 2.6, z: 218, radius: 1.3 },
  { id: 'park-eb-work', kind: 'parkedSedan', x: eastbankRouteX(202) - 2.8, z: 202, radius: 2.35, heading: Math.PI },
  { id: 'cone-ng-warn', kind: 'cone', x: roadCenterX(12) + 4.4, z: 12, radius: 1.3 },

  // New Malawian-themed road hazards & convoys
  { id: 'crowd-mkt', kind: 'marketCrowd', x: roadCenterX(332) + 4.5, z: 332, radius: 2.4 },
  { id: 'minibus-pull1', kind: 'minibusPullout', x: -10.5, z: 295, radius: 2.4, heading: 0.2 },
  { id: 'livestock-m1', kind: 'livestock', x: roadCenterX(76) - 2.6, z: 76, radius: 2.5 },
  { id: 'livestock-l1', kind: 'livestock', x: lakeshoreLoopX(12) + 2.2, z: 12, radius: 2.5 },
  { id: 'washout-h1', kind: 'washout', x: hillsLoopX(42) - 1.5, z: 42, radius: 3.1 },
  { id: 'washout-h2', kind: 'washout', x: hillsLoopX(-92) + 1.8, z: -92, radius: 3.2 },
  { id: 'flood-l1', kind: 'floodedRoad', x: lakeshoreLoopX(-122) - 1.2, z: -122, radius: 4.0 },
  { id: 'convoy-m1', kind: 'tobaccoConvoy', x: roadCenterX(18) + 2.8, z: 18, radius: 2.7, heading: roadTangentAngle(18) },
  { id: 'convoy-h1', kind: 'tobaccoConvoy', x: hillsLoopX(-48) - 2.4, z: -48, radius: 2.7, heading: 0.18 },
  { id: 'procession-m1', kind: 'procession', x: roadCenterX(-195) + 4.4, z: -195, radius: 2.5, heading: roadTangentAngle(-195) },
];

export const WANTED_PLATE = 'LL 402 MW';

export const SCAN_DECOY_PLATES = [
  'LL 819 MW',
  'BT 204 MW',
  'MZ 512 MW',
  'ZA 108 MW',
] as const;

export const CLONED_PLATE_INTEL = {
  targetPlate: WANTED_PLATE,
  tadalaVehicle: { bodyType: 'Rally Coupe', colour: 'Burnt Orange' },
  clonedVehicle: { bodyType: 'Utility Sedan', colour: 'Silver Grey' },
} as const;

export const SCAN_DECOY_VEHICLES: Record<
  (typeof SCAN_DECOY_PLATES)[number],
  { bodyType: string; colour: string }
> = {
  'LL 819 MW': { bodyType: 'Utility Sedan', colour: 'Silver Grey' },
  'BT 204 MW': { bodyType: 'Hatchback', colour: 'Slate Blue' },
  'MZ 512 MW': { bodyType: 'Pickup Cab', colour: 'Sandstone' },
  'ZA 108 MW': { bodyType: 'Touring Sedan', colour: 'Forest Green' },
};

export interface SpareCarDef {
  id: string;
  label: string;
  x: number;
  z: number;
  heading: number;
  color: number;
}

export const SPARE_CARS: SpareCarDef[] = [
  { id: 'spare-market', label: 'Capital Market Lot', x: 10.5, z: 344, heading: 0, color: 0x0ea5e9 },
  { id: 'spare-cross', label: 'M1 Crossroads Layby', x: roadCenterX(185) + 10.2, z: 185, heading: roadTangentAngle(185), color: 0x10b981 },
  { id: 'spare-hills', label: 'Hills Turnoff Bay', x: hillsLoopX(40) - 9.2, z: 40, heading: 0.25, color: 0xeab308 },
  { id: 'spare-airstrip', label: 'Chisamba Entrance Car', x: -12.5, z: -350, heading: 0, color: 0xf97316 },
  { id: 'spare-stadium-west', label: 'Stadium West Getaway', x: 660, z: 444, heading: Math.PI * 0.5, color: 0xef4444 },
  { id: 'spare-stadium-south', label: 'Stadium South Getaway', x: 766, z: 531, heading: Math.PI, color: 0x38bdf8 },
  { id: 'spare-stadium-east', label: 'Stadium Plaza Sedan', x: 660, z: 492, heading: 0, color: 0x22c55e },
];

export function calculateFineBreakdown(
  offences: Array<{ fineAmount: number }>,
  surrendered: boolean,
  uniqueRings: number,
  driverSlot: 1 | 2 | 3 | null = null,
) {
  const originalCharges = offences.reduce((sum, o) => sum + o.fineAmount, 0);
  const afterSurrender = surrendered ? Math.round(originalCharges * 0.6) : originalCharges;
  const surrenderDiscountAmount = Math.max(0, originalCharges - afterSurrender);
  const cappedAmount = Math.min(1000, afterSurrender);
  const capAdjustment = Math.max(0, afterSurrender - cappedAmount);
  const ringDiscountPct = Math.min(50, Math.floor(Math.max(0, uniqueRings) / 3) * 5);
  const ringDiscountAmount = Math.round(cappedAmount * (ringDiscountPct / 100));
  const finalPayable = originalCharges > 0 ? Math.max(20, cappedAmount - ringDiscountAmount) : 0;

  return {
    originalCharges,
    surrenderDiscountAmount,
    afterSurrender,
    capAdjustment,
    cappedAmount,
    uniqueRings,
    ringDiscountPct,
    ringDiscountAmount,
    finalPayable,
    driverSlot,
  };
}

