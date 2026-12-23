import { CareerLevelId } from '../types/game';

export const MAP_CREDIT = 'MapAction, Malawi: Lilongwe City, MA005 v01, 14 March 2023';

export type CityDistrictId =
  | 'southgate'
  | 'oldTown'
  | 'capitalCentre'
  | 'westRail'
  | 'eastbank'
  | 'northernGateway'
  | 'chisamba';

export type RoadTier = 'local' | 'arterial' | 'boulevard' | 'motorway';

export type RouteNorthId = 'centralBoulevard' | 'westernFreight' | 'eastbankBridge';

export interface CityDistrictSpec {
  id: CityDistrictId;
  nameEn: string;
  nameNy: string;
  mapActionAreas: string;
  anchorType: 'mapActionAnchor' | 'fictional2063';
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  center: { x: number; z: number };
  roadTier: RoadTier;
  speedLimitKmh: number;
  lightingMood: 'warmResidential' | 'warmMarket' | 'coolTransit' | 'industrialAmber' | 'coolRiver' | 'motorwayCool' | 'airstripAmber';
  pedestrianDensity: 'high' | 'medium' | 'low' | 'none';
  landmarkLabelEn: string;
  landmarkLabelNy: string;
}

export interface RoadTierSpec {
  tier: RoadTier;
  labelEn: string;
  labelNy: string;
  lanesPerDir: number;
  defaultSpeedLimitKmh: number;
  roadWidthM: number;
  hasMedian: boolean;
  allowsPedCrossings: boolean;
}

export const ROAD_TIER_SPECS: Record<RoadTier, RoadTierSpec> = {
  local: {
    tier: 'local',
    labelEn: 'Local Street (1 lane/dir)',
    labelNy: 'Msewu Waung’ono (Njira 1)',
    lanesPerDir: 1,
    defaultSpeedLimitKmh: 40,
    roadWidthM: 10,
    hasMedian: false,
    allowsPedCrossings: true,
  },
  arterial: {
    tier: 'arterial',
    labelEn: 'Dual-Lane Arterial (2 lanes/dir)',
    labelNy: 'Msewu Wapakati (Njira 2)',
    lanesPerDir: 2,
    defaultSpeedLimitKmh: 60,
    roadWidthM: 14,
    hasMedian: false,
    allowsPedCrossings: true,
  },
  boulevard: {
    tier: 'boulevard',
    labelEn: 'Triple-Lane Civic Boulevard (3 lanes/dir)',
    labelNy: 'Msewu Waukulu wa Mzinda (Njira 3)',
    lanesPerDir: 3,
    defaultSpeedLimitKmh: 70,
    roadWidthM: 22,
    hasMedian: true,
    allowsPedCrossings: true,
  },
  motorway: {
    tier: 'motorway',
    labelEn: 'Controlled-Access Motorway',
    labelNy: 'Msewu Wothamanga wa M1',
    lanesPerDir: 3,
    defaultSpeedLimitKmh: 90,
    roadWidthM: 20,
    hasMedian: true,
    allowsPedCrossings: false,
  },
};

export const CITY_DISTRICTS: Record<CityDistrictId, CityDistrictSpec> = {
  southgate: {
    id: 'southgate',
    nameEn: 'Southgate Neighbourhoods',
    nameNy: 'Madera a Southgate',
    mapActionAreas: 'Areas 22–24, 36, 38',
    anchorType: 'mapActionAnchor',
    bounds: { minX: -95, maxX: 95, minZ: 392, maxZ: 455 },
    center: { x: 0, z: 420 },
    roadTier: 'local',
    speedLimitKmh: 40,
    lightingMood: 'warmResidential',
    pedestrianDensity: 'medium',
    landmarkLabelEn: 'Southgate Community Hub',
    landmarkLabelNy: 'Sukulupano ya Southgate',
  },
  oldTown: {
    id: 'oldTown',
    nameEn: 'Old Town Market',
    nameNy: 'Msika wa Old Town',
    mapActionAreas: 'Areas 1–3, 5',
    anchorType: 'mapActionAnchor',
    bounds: { minX: -72, maxX: 72, minZ: 272, maxZ: 392 },
    center: { x: 0, z: 330 },
    roadTier: 'local',
    speedLimitKmh: 50,
    lightingMood: 'warmMarket',
    pedestrianDensity: 'high',
    landmarkLabelEn: 'Solar Market Canopy',
    landmarkLabelNy: 'Denga la Msika la Dzuwa',
  },
  capitalCentre: {
    id: 'capitalCentre',
    nameEn: 'Capital Centre',
    nameNy: 'Likulu la Mzinda',
    mapActionAreas: 'Areas 14, 15, 18, 20',
    anchorType: 'mapActionAnchor',
    bounds: { minX: -58, maxX: 58, minZ: 105, maxZ: 272 },
    center: { x: 0, z: 190 },
    roadTier: 'boulevard',
    speedLimitKmh: 60,
    lightingMood: 'coolTransit',
    pedestrianDensity: 'high',
    landmarkLabelEn: 'Civic Tower & Shuttle Plaza',
    landmarkLabelNy: 'Nyumba Yaitali ya Boma',
  },
  westRail: {
    id: 'westRail',
    nameEn: 'West Rail & Logistics',
    nameNy: 'Sitima & Katundu Kumadzulo',
    mapActionAreas: 'Areas 47–50',
    anchorType: 'mapActionAnchor',
    bounds: { minX: -165, maxX: -58, minZ: 15, maxZ: 295 },
    center: { x: -96, z: 145 },
    roadTier: 'arterial',
    speedLimitKmh: 60,
    lightingMood: 'industrialAmber',
    pedestrianDensity: 'low',
    landmarkLabelEn: 'Freight Gantry & Rail Corridor',
    landmarkLabelNy: 'Kireni ya Katundu & Njanji',
  },
  eastbank: {
    id: 'eastbank',
    nameEn: 'Eastbank Waterfront',
    nameNy: 'Mtsinje wa Kum’mawa (Eastbank)',
    mapActionAreas: 'Areas 41, 43, 44',
    anchorType: 'mapActionAnchor',
    bounds: { minX: 58, maxX: 148, minZ: 15, maxZ: 272 },
    center: { x: 88, z: 145 },
    roadTier: 'arterial',
    speedLimitKmh: 50,
    lightingMood: 'coolRiver',
    pedestrianDensity: 'medium',
    landmarkLabelEn: 'Eastbank River Bridge & Gardens',
    landmarkLabelNy: 'Mlatho wa Eastbank & Minda',
  },
  northernGateway: {
    id: 'northernGateway',
    nameEn: 'Northern Gateway & Motorway',
    nameNy: 'Chipata cha Kumpoto & M1',
    mapActionAreas: 'Areas 25–29 → 52–54',
    anchorType: 'mapActionAnchor',
    bounds: { minX: -115, maxX: 115, minZ: -355, maxZ: 105 },
    center: { x: 0, z: 20 },
    roadTier: 'motorway',
    speedLimitKmh: 90,
    lightingMood: 'motorwayCool',
    pedestrianDensity: 'none',
    landmarkLabelEn: 'ANPR Weighbridge & EV Plaza',
    landmarkLabelNy: 'Sikelo ya ANPR & Magetsi',
  },
  chisamba: {
    id: 'chisamba',
    nameEn: 'Chisamba Departure Sector',
    nameNy: 'Bwalo la Ndege la Chisamba',
    mapActionAreas: 'Fictional North Sector',
    anchorType: 'fictional2063',
    bounds: { minX: -120, maxX: 120, minZ: -660, maxZ: -355 },
    center: { x: 0, z: -500 },
    roadTier: 'arterial',
    speedLimitKmh: 60,
    lightingMood: 'airstripAmber',
    pedestrianDensity: 'low',
    landmarkLabelEn: 'Chisamba Departure Airstrip',
    landmarkLabelNy: 'Bwalo la Chisamba',
  },
};

export const DISTRICT_ORDER: CityDistrictId[] = [
  'southgate',
  'oldTown',
  'capitalCentre',
  'westRail',
  'eastbank',
  'northernGateway',
  'chisamba',
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Lilongwe River channel centerline Z(x) flowing West -> East across Capital/Old Town border
 * and draining NE into the Lake Malawi / Lingadzi basin.
 */
export function lilongweRiverZ(x: number): number {
  if (x <= 32) {
    return 246 + Math.sin((x + 120) * 0.025) * 4.5;
  }
  const u = Math.min(1, (x - 32) / 120);
  return 246 - u * u * 44;
}

/**
 * Secondary Lingadzi tributary stream on Eastbank north side feeding Lake basin.
 */
export function lingadziStreamZ(x: number): number {
  const u = Math.max(0, Math.min(1, (x - 42) / 110));
  return 92 - u * 16 + Math.sin(x * 0.05) * 3;
}

export interface RiverBridgeSpan {
  id: string;
  labelEn: string;
  labelNy: string;
  x: number;
  z: number;
  halfWidthX: number;
  halfSpanZ: number;
  tier: RoadTier;
  isSignatureEastbank?: boolean;
}

export const RIVER_BRIDGES: RiverBridgeSpan[] = [
  {
    id: 'bridge_west_rail',
    labelEn: 'West Rail River Bridge',
    labelNy: 'Mlatho wa Kumadzulo',
    x: -65,
    z: lilongweRiverZ(-65),
    halfWidthX: 13,
    halfSpanZ: 15,
    tier: 'arterial',
  },
  {
    id: 'bridge_central_boulevard',
    labelEn: 'Capital Central Bridge',
    labelNy: 'Mlatho wa Pakati',
    x: 0,
    z: lilongweRiverZ(0),
    halfWidthX: 14,
    halfSpanZ: 16,
    tier: 'boulevard',
  },
  {
    id: 'bridge_eastbank_arch',
    labelEn: 'Eastbank River Bridge',
    labelNy: 'Mlatho wa Eastbank',
    x: 74,
    z: lilongweRiverZ(74),
    halfWidthX: 11,
    halfSpanZ: 17,
    tier: 'arterial',
    isSignatureEastbank: true,
  },
  {
    id: 'bridge_lingadzi_lakeshore',
    labelEn: 'Lakeshore Lingadzi Bridge',
    labelNy: 'Mlatho wa Nyanja',
    x: 67,
    z: lingadziStreamZ(67),
    halfWidthX: 9.5,
    halfSpanZ: 13,
    tier: 'arterial',
  },
  {
    id: 'bridge_lingadzi_east',
    labelEn: 'Lingadzi North Crossing',
    labelNy: 'Mlatho wa Lingadzi',
    x: 89,
    z: lingadziStreamZ(89),
    halfWidthX: 9.5,
    halfSpanZ: 13,
    tier: 'arterial',
  },
];

export function isOnRiverBridge(x: number, z: number): boolean {
  for (const b of RIVER_BRIDGES) {
    if (Math.abs(x - b.x) <= b.halfWidthX && Math.abs(z - b.z) <= b.halfSpanZ) {
      return true;
    }
  }
  return false;
}

/**
 * Western Freight Connector centerline X(z) through West Rail & Logistics (z = 260 -> 20)
 * linking cleanly into M1 Northern Gateway and Blantyre Ridge loop.
 */
export function westernFreightX(z: number): number {
  if (z >= 260) return -62;
  if (z >= 220) {
    const u = (260 - z) / 40;
    return -62 - smoothstep(0, 1, u) * 34; // curves west to x = -96 past rail crossing
  }
  if (z >= 60) {
    return -96 + Math.sin((220 - z) * 0.025) * 4;
  }
  if (z >= -20) {
    const u = (60 - z) / 80;
    return -96 + smoothstep(0, 1, u) * 96; // merges cleanly onto Northern Motorway at z = -20
  }
  return 0;
}

/**
 * Eastbank Bridge Route centerline X(z) across Eastbank River Bridge (z = 260 -> -20)
 */
export function eastbankRouteX(z: number): number {
  if (z >= 245) return 74;
  if (z >= 195) {
    const u = (245 - z) / 50;
    return 74 + smoothstep(0, 1, u) * 14; // curves onto Eastbank Riverside Promenade x = 88
  }
  if (z >= 55) {
    return 88 - Math.sin((195 - z) * 0.03) * 5;
  }
  if (z >= -20) {
    const u = (55 - z) / 75;
    return 88 * (1 - smoothstep(0, 1, u)); // merges cleanly onto M1 Northern Motorway at z = -20
  }
  return 0;
}

/**
 * Railway Corridor centerline X(z) running south-to-north on the western edge of Capital/West Rail.
 */
export function railwayTrackX(z: number): number {
  if (z >= 260) {
    const u = Math.min(1, (z - 260) / 140);
    return -92 - u * 18;
  }
  if (z >= 60) {
    return -92 + Math.sin((260 - z) * 0.02) * 3;
  }
  const u = Math.min(1, (60 - z) / 220);
  return -92 - smoothstep(0, 1, u) * 38; // veers northwest clear of Northern Motorway
}

export const RAILWAY_CROSSINGS = {
  levelCrossingZ: 260, // Capital West Ave guarded level crossing
  levelCrossingX: railwayTrackX(260),
  overpassZ: 85, // Rail bridge passes over Western Freight Connector
  overpassX: railwayTrackX(85),
  freightGantryPos: { x: -108, z: 122 },
};

export interface CrossConnectorSpec {
  id: string;
  labelEn: string;
  labelNy: string;
  z: number;
  minX: number;
  maxX: number;
  tier: RoadTier;
}

/**
 * Recoverable east-west cross-connectors linking all 3 north routes + Southgate loop.
 */
export const CROSS_CONNECTORS: CrossConnectorSpec[] = [
  {
    id: 'southgate_outer_loop',
    labelEn: 'Southgate Outer Ring Highway',
    labelNy: 'Msewu wa Southgate',
    z: 420,
    minX: -104,
    maxX: 104,
    tier: 'local',
  },
  {
    id: 'capital_cross_260',
    labelEn: 'Capital & Rail Cross Avenue',
    labelNy: 'Msewu wa Likulu & Njanji',
    z: 260,
    minX: -120,
    maxX: 112,
    tier: 'arterial',
  },
  {
    id: 'midtown_civic_185',
    labelEn: 'Midtown Civic Cross Highway',
    labelNy: 'Msewu Wapakati wa Likulu',
    z: 185,
    minX: -96,
    maxX: 88,
    tier: 'arterial',
  },
  {
    id: 'civic_mid_link',
    labelEn: 'Civic–Eastbank Link',
    labelNy: 'Njira ya Eastbank',
    z: 145,
    minX: -96,
    maxX: 88,
    tier: 'arterial',
  },
  {
    id: 'northern_gateway_interchange',
    labelEn: 'Northern Gateway Interchange',
    labelNy: 'Mpambano wa Kumpoto',
    z: 45,
    minX: -104,
    maxX: 110,
    tier: 'arterial',
  },
  {
    id: 'north_interchange_neg18',
    labelEn: 'M1 North Merge Highway',
    labelNy: 'Msewu wa M1 Kumpoto',
    z: -18,
    minX: -112,
    maxX: 132,
    tier: 'motorway',
  },
  {
    id: 'highlands_link_neg110',
    labelEn: 'Northern Expressway Bypass',
    labelNy: 'Njira Yothamanga ya Kumpoto',
    z: -110,
    minX: -116,
    maxX: 96,
    tier: 'motorway',
  },
];

export interface JunctionSignalSpec {
  id: string;
  x: number;
  z: number;
  district: CityDistrictId;
  phaseOffsetSec: number;
}

export const CITY_SIGNAL_JUNCTIONS: JunctionSignalSpec[] = [
  { id: 'sig_old_town', x: 0, z: 330, district: 'oldTown', phaseOffsetSec: 0 },
  { id: 'sig_capital_centre', x: 0, z: 260, district: 'capitalCentre', phaseOffsetSec: 2 },
  { id: 'sig_capital_centre', x: 0, z: 260, district: 'capitalCentre', phaseOffsetSec: 2 },
  { id: 'sig_capital_south', x: 0, z: 210, district: 'capitalCentre', phaseOffsetSec: 4 },
  { id: 'sig_capital_north', x: 0, z: 125, district: 'capitalCentre', phaseOffsetSec: 8 },
  { id: 'sig_west_rail', x: -96, z: 145, district: 'westRail', phaseOffsetSec: 6 },
];

export interface ShuttleStopSpec {
  id: string;
  labelEn: string;
  labelNy: string;
  x: number;
  z: number;
  heading: number;
}

export const SHUTTLE_STOPS: ShuttleStopSpec[] = [
  { id: 'shuttle_oldtown', labelEn: 'Old Town Transit Bay', labelNy: 'Basi la Old Town', x: -11, z: 298, heading: 0 },
  { id: 'shuttle_civic_south', labelEn: 'Civic Plaza South Bay', labelNy: 'Plaza la Boma', x: -12, z: 222, heading: 0 },
  { id: 'shuttle_civic_tower', labelEn: 'Civic Tower Interchange', labelNy: 'Sitolo ya Civic Tower', x: -12, z: 168, heading: 0 },
  { id: 'shuttle_north_hub', labelEn: 'Northern Gateway EV Hub', labelNy: 'Sitesi ya Kumpoto', x: 21.5, z: 64, heading: Math.PI },
  { id: 'shuttle_eastbank', labelEn: 'Eastbank Promenade Stop', labelNy: 'Malo a Eastbank', x: 82, z: 158, heading: Math.PI },
];

export interface CargoRobotLaneSpec {
  id: string;
  district: CityDistrictId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  crossingZ?: number;
}

export const CARGO_ROBOT_LANES: CargoRobotLaneSpec[] = [
  {
    id: 'robot_old_town_court',
    district: 'oldTown',
    minX: 15,
    maxX: 34,
    minZ: 300,
    maxZ: 365,
    crossingZ: 330,
  },
  {
    id: 'robot_capital_plaza',
    district: 'capitalCentre',
    minX: -42,
    maxX: -16,
    minZ: 155,
    maxZ: 228,
    crossingZ: 210,
  },
  {
    id: 'robot_west_rail_yard',
    district: 'westRail',
    minX: -126,
    maxX: -102,
    minZ: 92,
    maxZ: 185,
    crossingZ: 145,
  },
  {
    id: 'robot_west_metropolis',
    district: 'westRail',
    minX: -302,
    maxX: -294,
    minZ: 196,
    maxZ: 248,
  },
  {
    id: 'robot_east_capital',
    district: 'eastbank',
    minX: 230,
    maxX: 236,
    minZ: 356,
    maxZ: 410,
  },
  {
    id: 'robot_east_capital_outer',
    district: 'eastbank',
    minX: 375,
    maxX: 381,
    minZ: 468,
    maxZ: 528,
  },
  {
    id: 'robot_southgate_bypass',
    district: 'southgate',
    minX: 14,
    maxX: 18,
    minZ: 470,
    maxZ: 528,
  },
  {
    id: 'robot_lakeshore_village',
    district: 'eastbank',
    minX: 164,
    maxX: 168,
    minZ: 26,
    maxZ: 92,
  },
];

export interface DroneCorridorSpec {
  id: string;
  district: CityDistrictId;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitudeY: number;
  speedMs: number;
}

// Strict air-safety ceiling: drones NEVER fly north of z = -260 (well south of Chisamba runway z <= -360).
export const DRONE_MIN_SAFE_Z = -260;

export const DRONE_CORRIDORS: DroneCorridorSpec[] = [
  {
    id: 'drone_market_canopy',
    district: 'oldTown',
    startX: -28,
    startZ: 370,
    endX: 32,
    endZ: 290,
    altitudeY: 13.5,
    speedMs: 11,
  },
  {
    id: 'drone_west_freight',
    district: 'westRail',
    startX: -124,
    startZ: 225,
    endX: -76,
    endZ: 70,
    altitudeY: 15.5,
    speedMs: 13,
  },
  {
    id: 'drone_capital_grid',
    district: 'capitalCentre',
    startX: -42,
    startZ: 230,
    endX: 44,
    endZ: 120,
    altitudeY: 18.0,
    speedMs: 12,
  },
  {
    id: 'drone_eastbank_garden',
    district: 'eastbank',
    startX: 66,
    startZ: 215,
    endX: 112,
    endZ: 55,
    altitudeY: 14.5,
    speedMs: 10.5,
  },
  {
    id: 'drone_west_metropolis',
    district: 'westRail',
    startX: -340,
    startZ: 280,
    endX: -245,
    endZ: 60,
    altitudeY: 16.5,
    speedMs: 13.5,
  },
  {
    id: 'drone_west_outer_far',
    district: 'westRail',
    startX: -490,
    startZ: 310,
    endX: -435,
    endZ: -120,
    altitudeY: 17.5,
    speedMs: 14.0,
  },
  {
    id: 'drone_east_capital',
    district: 'eastbank',
    startX: 195,
    startZ: 300,
    endX: 390,
    endZ: 520,
    altitudeY: 16.0,
    speedMs: 13.0,
  },
  {
    id: 'drone_southgate_bypass',
    district: 'southgate',
    startX: -140,
    startZ: 485,
    endX: 145,
    endZ: 565,
    altitudeY: 15.0,
    speedMs: 12.5,
  },
  {
    id: 'drone_north_gateway',
    district: 'northernGateway',
    startX: -65,
    startZ: -60,
    endX: 65,
    endZ: -250,
    altitudeY: 17.0,
    speedMs: 13.5,
  },
];

export const MOTORWAY_EXITS = [
  { exitNo: 1, z: 205, titleEn: 'EXIT 1 · CAPITAL CENTRE', titleNy: 'LIKULU LA MZINDA' },
  { exitNo: 2, z: 80, titleEn: 'EXIT 2 · WEST RAIL / EASTBANK', titleNy: 'NJANJI & EASTBANK' },
  { exitNo: 3, z: -25, titleEn: 'EXIT 3 · NORTHERN MOTORWAY', titleNy: 'MSEWU WA M1 KUMPOTO' },
  { exitNo: 4, z: -310, titleEn: 'EXIT 4 · CHISAMBA AIRSTRIP', titleNy: 'BWALO LA CHISAMBA' },
];

export function getDistrictAt(x: number, z: number): CityDistrictSpec {
  if (z <= -355) return CITY_DISTRICTS.chisamba;
  if (z >= 392) return CITY_DISTRICTS.southgate;
  if (z >= 272 && Math.abs(x) <= 75) return CITY_DISTRICTS.oldTown;
  if (x <= -58 && z >= 15 && z <= 295) return CITY_DISTRICTS.westRail;
  if (x >= 58 && z >= 15 && z <= 272) return CITY_DISTRICTS.eastbank;
  if (z >= 105 && z < 272 && Math.abs(x) < 58) return CITY_DISTRICTS.capitalCentre;
  return CITY_DISTRICTS.northernGateway;
}

export function getRoadTierAt(x: number, z: number): RoadTier {
  if (z <= -20 && z >= -355 && Math.abs(x) <= 58) return 'motorway';
  if (z >= 105 && z <= 245 && Math.abs(x) <= 22) return 'boulevard';
  if (z >= 272) return 'local';
  return 'arterial';
}

export interface RouteGuidanceCue {
  direction: 'straight' | 'left' | 'right' | 'merge';
  distM: number;
  labelEn: string;
  labelNy: string;
  routeId: RouteNorthId;
  routePolyline: Array<[number, number]>;
}

/**
 * Shared navigation helper used by Player Telemetry/Minimap & AI wayfinding.
 * Uses the exact corridor geometry in `cityNetwork.ts` + `worldData.ts` so signage, AI & HUD match.
 */
export function computeRouteGuidance(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  m1CenterFn: (z: number) => number,
): RouteGuidanceCue {
  // Determine which of the 3 north-south corridors the player is currently nearest to
  const distCentral = Math.abs(px - m1CenterFn(pz));
  const distWest = pz >= -20 && pz <= 270 ? Math.abs(px - westernFreightX(pz)) : 999;
  const distEast = pz >= -20 && pz <= 265 ? Math.abs(px - eastbankRouteX(pz)) : 999;

  let routeId: RouteNorthId = 'centralBoulevard';
  if (distWest < distCentral && distWest < 26) routeId = 'westernFreight';
  else if (distEast < distCentral && distEast < 26) routeId = 'eastbankBridge';

  const polyline: Array<[number, number]> = [[px, pz]];
  const stepZ = pz > targetZ ? -35 : 35;
  const maxSteps = 8;
  for (let i = 1; i <= maxSteps; i++) {
    const sampleZ = pz + stepZ * i;
    if ((stepZ < 0 && sampleZ <= targetZ) || (stepZ > 0 && sampleZ >= targetZ)) {
      polyline.push([targetX, targetZ]);
      break;
    }
    let sampleX = m1CenterFn(sampleZ);
    if (routeId === 'westernFreight' && sampleZ >= -20 && sampleZ <= 260) {
      sampleX = westernFreightX(sampleZ);
    } else if (routeId === 'eastbankBridge' && sampleZ >= -20 && sampleZ <= 245) {
      sampleX = eastbankRouteX(sampleZ);
    }
    if (sampleZ <= -340) sampleX = targetX;
    polyline.push([sampleX, sampleZ]);
  }
  if (polyline.length === 1) polyline.push([targetX, targetZ]);

  const dx = targetX - px;
  const dz = targetZ - pz;
  const distM = Math.round(Math.hypot(dx, dz));

  // Detect key interchange / connector turns
  if (pz > 395 && Math.abs(px) > 18) {
    return {
      direction: px < 0 ? 'right' : 'left',
      distM,
      labelEn: 'Southgate Loop -> Old Town',
      labelNy: 'Bwererani ku Old Town',
      routeId,
      routePolyline: polyline,
    };
  }
  if (routeId === 'westernFreight' && pz < 75 && pz > -25) {
    return {
      direction: 'merge',
      distM,
      labelEn: 'Merge North -> M1 Motorway',
      labelNy: 'Lowani M1 Kumpoto',
      routeId,
      routePolyline: polyline,
    };
  }
  if (routeId === 'eastbankBridge' && pz < 65 && pz > -25) {
    return {
      direction: 'merge',
      distM,
      labelEn: 'Eastbank Merge -> M1 Motorway',
      labelNy: 'Lowani M1 kuchokera Eastbank',
      routeId,
      routePolyline: polyline,
    };
  }
  if (pz > 225 && pz < 275 && Math.abs(targetX - px) > 35) {
    return {
      direction: targetX < px ? 'left' : 'right',
      distM: Math.round(Math.abs(pz - 260) + 12),
      labelEn: targetX < px ? 'West Rail Ave' : 'Eastbank River Bridge',
      labelNy: targetX < px ? 'Njira ya Njanji' : 'Mlatho wa Eastbank',
      routeId,
      routePolyline: polyline,
    };
  }

  let direction: RouteGuidanceCue['direction'] = 'straight';
  if (Math.abs(dx) > 38 && Math.abs(dz) < 120) {
    direction = dx < 0 ? 'left' : 'right';
  }
  const district = getDistrictAt(targetX, targetZ);
  return {
    direction,
    distM,
    labelEn: district.nameEn,
    labelNy: district.nameNy,
    routeId,
    routePolyline: polyline,
  };
}

export function getLevelPrimaryRoute(_level: CareerLevelId): RouteNorthId {
  if (_level === 3) return 'westernFreight';
  return 'centralBoulevard';
}

export type TrafficDensityTier = 'rushHour' | 'busy' | 'moderate' | 'sparse' | 'minimal';

export interface DistrictTrafficProfile {
  districtId: CityDistrictId;
  densityTier: TrafficDensityTier;
  labelEn: string;
  maxActiveHigh: number;
  maxActiveMedium: number;
  maxActiveLow: number;
  nightFactor: number;
  speedScale: number;
  windowMinZ: number;
  windowMaxZ: number;
  corridorMix: {
    main: number;
    westRail: number;
    eastbank: number;
  };
  multiLaneOffsets: boolean;
}

export const DISTRICT_TRAFFIC_PROFILES: Record<CityDistrictId, DistrictTrafficProfile> = {
  southgate: {
    districtId: 'southgate',
    densityTier: 'moderate',
    labelEn: 'Moderate Residential Traffic',
    maxActiveHigh: 12,
    maxActiveMedium: 9,
    maxActiveLow: 6,
    nightFactor: 0.55,
    speedScale: 0.92,
    windowMinZ: 280,
    windowMaxZ: 395,
    corridorMix: { main: 0.82, westRail: 0.08, eastbank: 0.1 },
    multiLaneOffsets: false,
  },
  oldTown: {
    districtId: 'oldTown',
    densityTier: 'busy',
    labelEn: 'Busy Market Traffic',
    maxActiveHigh: 20,
    maxActiveMedium: 15,
    maxActiveLow: 10,
    nightFactor: 0.6,
    speedScale: 0.88,
    windowMinZ: 250,
    windowMaxZ: 395,
    corridorMix: { main: 0.78, westRail: 0.11, eastbank: 0.11 },
    multiLaneOffsets: false,
  },
  capitalCentre: {
    districtId: 'capitalCentre',
    densityTier: 'rushHour',
    labelEn: 'Capital Centre Rush Hour',
    maxActiveHigh: 28,
    maxActiveMedium: 22,
    maxActiveLow: 14,
    nightFactor: 0.65,
    speedScale: 0.84,
    windowMinZ: 95,
    windowMaxZ: 278,
    corridorMix: { main: 0.7, westRail: 0.14, eastbank: 0.16 },
    multiLaneOffsets: true,
  },
  westRail: {
    districtId: 'westRail',
    densityTier: 'moderate',
    labelEn: 'West Rail Freight Flow',
    maxActiveHigh: 14,
    maxActiveMedium: 11,
    maxActiveLow: 7,
    nightFactor: 0.72,
    speedScale: 0.96,
    windowMinZ: -15,
    windowMaxZ: 250,
    corridorMix: { main: 0.28, westRail: 0.62, eastbank: 0.1 },
    multiLaneOffsets: false,
  },
  eastbank: {
    districtId: 'eastbank',
    densityTier: 'moderate',
    labelEn: 'Eastbank Waterfront Flow',
    maxActiveHigh: 14,
    maxActiveMedium: 11,
    maxActiveLow: 7,
    nightFactor: 0.65,
    speedScale: 0.94,
    windowMinZ: -15,
    windowMaxZ: 248,
    corridorMix: { main: 0.3, westRail: 0.1, eastbank: 0.6 },
    multiLaneOffsets: false,
  },
  northernGateway: {
    districtId: 'northernGateway',
    densityTier: 'sparse',
    labelEn: 'Sparse M1 Motorway',
    maxActiveHigh: 8,
    maxActiveMedium: 6,
    maxActiveLow: 4,
    nightFactor: 0.65,
    speedScale: 1.18,
    windowMinZ: -335,
    windowMaxZ: 115,
    corridorMix: { main: 1.0, westRail: 0, eastbank: 0 },
    multiLaneOffsets: true,
  },
  chisamba: {
    districtId: 'chisamba',
    densityTier: 'minimal',
    labelEn: 'Minimal Airstrip Perimeter',
    maxActiveHigh: 3,
    maxActiveMedium: 2,
    maxActiveLow: 2,
    nightFactor: 0.5,
    speedScale: 1.0,
    windowMinZ: -335,
    windowMaxZ: -165,
    corridorMix: { main: 1.0, westRail: 0, eastbank: 0 },
    multiLaneOffsets: false,
  },
};

export type TrafficTimePeriod =
  | 'morningRush'
  | 'midday'
  | 'eveningRush'
  | 'nightQuiet';

export const MORNING_RUSH_START_HOUR = 6.75; // 06:45
export const MORNING_RUSH_END_HOUR = 9.25; // 09:15
export const EVENING_RUSH_START_HOUR = 16.5; // 16:30
export const EVENING_RUSH_END_HOUR = 19.25; // 19:15

export const DEFAULT_CLOCK_HOURS_BY_TIME: Record<'day' | 'dawn' | 'night', number> = {
  dawn: 7.75, // 07:45 Morning Rush
  day: 12.5, // 12:30 Midday
  night: 23.0, // 23:00 Night Quiet
};

function rushWindowBellIntensity(hour: number, start: number, end: number): number {
  if (hour < start || hour > end) return 0;
  const u = (hour - start) / (end - start);
  const cosineBell = 0.5 - 0.5 * Math.cos(u * Math.PI * 2);
  return Math.min(1, 0.45 + 0.55 * cosineBell);
}

export function isMajorRoadTier(tier: RoadTier): boolean {
  return tier === 'boulevard' || tier === 'arterial' || tier === 'motorway';
}

export function resolveTrafficTimePeriod(
  clockHour: number,
  fallbackTimeOfDay: 'day' | 'dawn' | 'night' = 'day',
): {
  period: TrafficTimePeriod;
  rushIntensity: number;
  isRushHour: boolean;
  periodLabelEn: string;
  periodLabelNy: string;
} {
  const h = ((clockHour % 24) + 24) % 24;
  const morningIntensity = rushWindowBellIntensity(h, MORNING_RUSH_START_HOUR, MORNING_RUSH_END_HOUR);
  if (morningIntensity > 0) {
    return {
      period: 'morningRush',
      rushIntensity: morningIntensity,
      isRushHour: true,
      periodLabelEn: 'Morning Rush',
      periodLabelNy: 'Chikakamizi cha M’mawa',
    };
  }

  const eveningIntensity = rushWindowBellIntensity(h, EVENING_RUSH_START_HOUR, EVENING_RUSH_END_HOUR);
  if (eveningIntensity > 0) {
    return {
      period: 'eveningRush',
      rushIntensity: eveningIntensity,
      isRushHour: true,
      periodLabelEn: 'Evening Rush',
      periodLabelNy: 'Chikakamizi cha Madzulo',
    };
  }

  if (h > MORNING_RUSH_END_HOUR && h < EVENING_RUSH_START_HOUR && fallbackTimeOfDay !== 'night') {
    return {
      period: 'midday',
      rushIntensity: 0,
      isRushHour: false,
      periodLabelEn: 'Midday Flow',
      periodLabelNy: 'Masana Bwino',
    };
  }

  return {
    period: 'nightQuiet',
    rushIntensity: 0,
    isRushHour: false,
    periodLabelEn: 'Night Flow',
    periodLabelNy: 'Usiku Chete',
  };
}

export function computeDistrictTrafficBudget(
  districtId: CityDistrictId,
  preset: 'low' | 'medium' | 'high',
  timeOfDay: 'day' | 'dawn' | 'night',
  slowerHazards = false,
  poolCapacity = 42,
  clockHour?: number,
): {
  targetCount: number;
  profile: DistrictTrafficProfile;
  period: TrafficTimePeriod;
  periodLabelEn: string;
  periodLabelNy: string;
  clockHour: number;
  rushIntensity: number;
  isRushHour: boolean;
  roadTier: RoadTier;
  isMajorRoad: boolean;
  densityMultiplier: number;
  spawnRateMultiplier: number;
  speedScaleMultiplier: number;
} {
  const profile = DISTRICT_TRAFFIC_PROFILES[districtId];
  const roadTier = CITY_DISTRICTS[districtId].roadTier;
  const isMajorRoad = districtId !== 'chisamba' && isMajorRoadTier(roadTier);
  const resolvedHour =
    clockHour !== undefined
      ? ((clockHour % 24) + 24) % 24
      : DEFAULT_CLOCK_HOURS_BY_TIME[timeOfDay];

  const {
    period,
    rushIntensity,
    isRushHour,
    periodLabelEn,
    periodLabelNy,
  } = resolveTrafficTimePeriod(resolvedHour, timeOfDay);

  const baseCount =
    preset === 'high'
      ? profile.maxActiveHigh
      : preset === 'medium'
        ? profile.maxActiveMedium
        : profile.maxActiveLow;

  let densityMultiplier = 1.0;
  let spawnRateMultiplier = 1.0;
  let speedScaleMultiplier = 1.0;

  if (period === 'morningRush' || period === 'eveningRush') {
    if (districtId === 'chisamba') {
      densityMultiplier = 1.0;
      spawnRateMultiplier = 1.0;
      speedScaleMultiplier = 1.0;
    } else if (roadTier === 'boulevard' || roadTier === 'motorway') {
      densityMultiplier = 1 + 0.45 * rushIntensity;
      spawnRateMultiplier = 1 + 0.85 * rushIntensity;
      speedScaleMultiplier = 1 - 0.1 * rushIntensity;
    } else if (roadTier === 'arterial') {
      densityMultiplier = 1 + 0.36 * rushIntensity;
      spawnRateMultiplier = 1 + 0.65 * rushIntensity;
      speedScaleMultiplier = 1 - 0.08 * rushIntensity;
    } else {
      densityMultiplier = 1 + 0.12 * rushIntensity;
      spawnRateMultiplier = 1 + 0.2 * rushIntensity;
      speedScaleMultiplier = 1 - 0.04 * rushIntensity;
    }
  } else if (period === 'nightQuiet') {
    densityMultiplier = profile.nightFactor;
    spawnRateMultiplier = 0.72;
    speedScaleMultiplier = isMajorRoad ? 1.06 : 1.02;
  }

  const assistMult = slowerHazards ? 0.82 : 1.0;
  const minFloor = districtId === 'chisamba' ? 1 : 2;
  const scaled = Math.round(baseCount * densityMultiplier * assistMult);
  const targetCount = Math.max(minFloor, Math.min(poolCapacity, scaled));

  return {
    targetCount,
    profile,
    period,
    periodLabelEn,
    periodLabelNy,
    clockHour: resolvedHour,
    rushIntensity,
    isRushHour,
    roadTier,
    isMajorRoad,
    densityMultiplier: Number(densityMultiplier.toFixed(3)),
    spawnRateMultiplier: Number(spawnRateMultiplier.toFixed(3)),
    speedScaleMultiplier: Number(speedScaleMultiplier.toFixed(3)),
  };
}
