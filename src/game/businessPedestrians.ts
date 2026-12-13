import { StaticCollider } from './collisionPhysics';
import {
  CITY_SIGNAL_JUNCTIONS,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
} from './cityNetwork';
import {
  OUTER_SHOPFRONT_SPECS,
  OUTER_VENDOR_SLOTS,
} from './districtLife';
import {
  ProceduralBuildingSpec,
  createSeededRng,
  isOnProceduralRoad,
  isOutsideAirfieldsAndLake,
} from './proceduralCity';
import {
  LANDMARKS,
  getRoadSurfaceAt,
  groundHeightAt,
  roadCenterX,
} from './worldData';
import type { GraphicsPreset, TimeOfDay } from '../types/game';
import type { PedestrianReactionKind } from './models';

export type BusinessZoneKind =
  | 'marketPromenade'
  | 'shopfrontRow'
  | 'vendorPlaza'
  | 'workshopBay'
  | 'fuelPlaza'
  | 'commercialBlock';

export type PedestrianPattern =
  | 'sidewalkStroll'
  | 'windowBrowse'
  | 'plazaMingle';

export type PedestrianActionState =
  | 'walking'
  | 'browsing'
  | 'waiting'
  | 'reacting'
  | 'steppingAside';

export interface SidewalkWaypoint {
  x: number;
  z: number;
}

export interface BusinessBrowseStop {
  x: number;
  z: number;
  /** World yaw (Three.js rotation.y, local -Z forward) facing shopfront or vendor stall */
  faceHeading: number;
  label: string;
}

export interface SidewalkZoneConnection {
  fromWaypointIndex: number;
  toZoneIndex: number;
  toWaypointIndex: number;
  distance: number;
  /** Present only for a deliberate, signal-controlled road crossing. */
  crossingJunctionId?: string;
}

export interface BusinessSidewalkZone {
  id: string;
  districtId: string;
  kind: BusinessZoneKind;
  centerX: number;
  centerZ: number;
  waypoints: SidewalkWaypoint[];
  /** Outward unit vector pointing away from tarmac road toward sidewalk/building edge */
  safeNormalX: number;
  safeNormalZ: number;
  browseStops: BusinessBrowseStop[];
  densityWeight: number;
  loop: boolean;
  allowMarketPavement: boolean;
  connections: SidewalkZoneConnection[];
}

export interface BusinessPedestrianAgent {
  id: number;
  active: boolean;
  zoneId: string;
  zoneIndex: number;
  pattern: PedestrianPattern;
  actionState: PedestrianActionState;
  x: number;
  z: number;
  heading: number;
  waypointIndex: number;
  travelDir: 1 | -1;
  walkSpeed: number;
  stateTimer: number;
  stepAsideTimer: number;
  stridePhase: number;
  lateralOffset: number;
  targetBrowseIndex: number;
  browseStopX: number;
  browseStopZ: number;
  browseHeading: number;
  isMoving: boolean;
  nearMissTriggered: boolean;
  reactionKind: PedestrianReactionKind;
  headLookYaw: number;
  reactionTimer: number;
  reactionCooldown: number;
  rngState: number;
  transferZoneIndex: number;
  transferWaypointIndex: number;
  transferJunctionId: string;
  /** Once the kerb is left, finish the crossing even if the signal changes. */
  transferCrossingStarted: boolean;
  journeyDestinationZoneIndex: number;
}

export interface NearbyVehicleProbe {
  id: string;
  kind?: string;
  x: number;
  z: number;
  heading: number;
  speed: number;
}

export interface PedestrianStepContext {
  dt: number;
  playerX: number;
  playerZ: number;
  playerSpeed: number;
  playerInVehicle: boolean;
  canTriggerNearMiss: boolean;
  playerHeading?: number;
  nearbyVehicles?: ReadonlyArray<NearbyVehicleProbe>;
  sirenOrBoostActive?: boolean;
  /** Immutable per-frame signal snapshot; crossings enter only on red. */
  crossingSignals?: Readonly<Record<string, 'green' | 'amber' | 'red'>>;
}

export interface BusinessPedestrianStats {
  zoneCount: number;
  totalBrowseStops: number;
  activeCount: number;
  targetCount: number;
  walkingCount: number;
  browsingCount: number;
  waitingCount: number;
  reactingCount: number;
  steppingAsideCount: number;
  headTurningCount: number;
}

function shortestAngleDelta(target: number, current: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function nextAgentRand(agent: BusinessPedestrianAgent): number {
  agent.rngState = (1664525 * agent.rngState + 1013904223) >>> 0;
  return agent.rngState / 0xffffffff;
}

/**
 * Checks whether (x, z) is a clean pedestrian sidewalk position:
 * - Off tarmac carriageways (with explicit allowance for Old Town's raised concrete market pavement)
 * - Off procedural road beds, railway ballast, Lilongwe/Lingadzi rivers, Lake Malawi & runways
 * - Clear of building/stall static colliders and terrain drop-offs
 */
export function isSafeSidewalkPoint(
  x: number,
  z: number,
  staticColliders: ReadonlyArray<StaticCollider> = [],
  allowCoreMarketPavement = false,
): boolean {
  // Explicit walkable surface authored as the Eastbank promenade geometry (south of Lakeshore runway).
  const onEastbankPromenade =
    allowCoreMarketPavement &&
    x >= 94.2 && x <= 157.8 &&
    z >= -101.3 && z <= -94.7;

  if (!onEastbankPromenade && !isOutsideAirfieldsAndLake(x, z, 18)) return false;

  const absX = Math.abs(x);
  const onOldTownPavement =
    allowCoreMarketPavement &&
    z >= 224 &&
    z <= 406 &&
    absX >= 9.3 &&
    absX <= 13.4 &&
    // The west/east market footpaths continue past the signalised crossroads.
    // Keep pedestrians on the raised sidewalk strip; do not reject the whole
    // corridor merely because it passes the junction's centreline.
    Math.abs(z - LANDMARKS.roundaboutCenter.z) > 21.5;

  if (!onOldTownPavement && !onEastbankPromenade) {
    if (getRoadSurfaceAt(x, z) !== 'gravel') return false;
    if (isOnProceduralRoad(x, z, 1.35)) return false;
  }

  // Keep clear of rail corridor & river channels
  if (z >= -40 && z <= 270 && Math.abs(x - railwayTrackX(z)) < 7.8) return false;
  if (x >= -170 && x <= 148 && Math.abs(z - lilongweRiverZ(x)) < 10.2) return false;
  if (x >= 44 && x <= 148 && Math.abs(z - lingadziStreamZ(x)) < 8.4) return false;

  // Keep clear of ELZ pads
  for (let i = 0; i < LANDMARKS.elzPads.length; i++) {
    const pad = LANDMARKS.elzPads[i];
    if (Math.hypot(x - pad.x, z - pad.z) < pad.radius + 4) return false;
  }

  // Flat walkable elevation
  const gy = groundHeightAt(x, z);
  if (gy < -0.08 || gy > 0.45) return false;

  // Clear of solid buildings & vendor stalls
  const margin = 0.72;
  for (let i = 0; i < staticColliders.length; i++) {
    const c = staticColliders[i];
    if (
      x >= c.minX - margin &&
      x <= c.maxX + margin &&
      z >= c.minZ - margin &&
      z <= c.maxZ + margin
    ) {
      return false;
    }
  }

  return true;
}

function isSegmentSafe(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  staticColliders: ReadonlyArray<StaticCollider>,
  allowCoreMarketPavement: boolean,
): boolean {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / 3.5));
  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    const sx = ax + (bx - ax) * u;
    const sz = az + (bz - az) * u;
    if (!isSafeSidewalkPoint(sx, sz, staticColliders, allowCoreMarketPavement)) {
      return false;
    }
  }
  return true;
}

function makeValidatedZone(
  raw: Omit<BusinessSidewalkZone, 'centerX' | 'centerZ' | 'connections' | 'allowMarketPavement'> & { allowMarketPavement?: boolean },
  staticColliders: ReadonlyArray<StaticCollider>,
): BusinessSidewalkZone | null {
  const allowMarket = Boolean(raw.allowMarketPavement);
  const validWaypoints: SidewalkWaypoint[] = [];
  for (const wp of raw.waypoints) {
    if (!isSafeSidewalkPoint(wp.x, wp.z, staticColliders, allowMarket)) continue;
    if (validWaypoints.length > 0) {
      const prev = validWaypoints[validWaypoints.length - 1];
      if (!isSegmentSafe(prev.x, prev.z, wp.x, wp.z, staticColliders, allowMarket)) {
        continue;
      }
    }
    validWaypoints.push(wp);
  }
  if (validWaypoints.length < 2) return null;

  let loop = raw.loop && validWaypoints.length >= 3;
  if (loop) {
    const first = validWaypoints[0];
    const last = validWaypoints[validWaypoints.length - 1];
    if (!isSegmentSafe(last.x, last.z, first.x, first.z, staticColliders, allowMarket)) {
      loop = false;
    }
  }

  const validStops: BusinessBrowseStop[] = [];
  for (const bs of raw.browseStops) {
    if (isSafeSidewalkPoint(bs.x, bs.z, staticColliders, allowMarket)) {
      validStops.push(bs);
    }
  }

  let sx = 0;
  let sz = 0;
  for (const wp of validWaypoints) {
    sx += wp.x;
    sz += wp.z;
  }
  const nLen = Math.hypot(raw.safeNormalX, raw.safeNormalZ) || 1;

  return {
    id: raw.id,
    districtId: raw.districtId,
    kind: raw.kind,
    centerX: sx / validWaypoints.length,
    centerZ: sz / validWaypoints.length,
    waypoints: validWaypoints,
    safeNormalX: raw.safeNormalX / nLen,
    safeNormalZ: raw.safeNormalZ / nLen,
    browseStops: validStops,
    densityWeight: raw.densityWeight,
    loop,
    allowMarketPavement: allowMarket,
    connections: [],
  };
}

function headingLookingAt(fromX: number, fromZ: number, targetX: number, targetZ: number): number {
  return Math.atan2(-(targetX - fromX), -(targetZ - fromZ));
}

function inferDistrictId(x: number, z: number): string {
  if (z <= -340) return 'chisamba';
  if (z <= 5) return 'northernGateway';
  if (x <= -220) return 'westMetropolis';
  if (x <= -75 && z <= 250) return 'westRail';
  if (x >= 165 && z >= 230) return 'eastCapital';
  if (x >= 65 && z <= 245) return 'eastbank';
  if (z >= 435) return 'southgate';
  if (z >= 255) return 'oldTown';
  return 'capitalCentre';
}

/**
 * Generates validated sidewalk patrol & storefront-browsing zones across all core & outer
 * Lilongwe 2063 business districts (Old Town Market, Capital Centre, Southgate, West Rail,
 * Eastbank, West Metropolis, Far West, East Capital, Lakeshore Village, Northern Gateway,
 * Chisamba East/West, plus commercial procedural urban blocks).
 */
export function buildBusinessSidewalkZones(
  staticColliders: ReadonlyArray<StaticCollider> = [],
  procBuildings: ReadonlyArray<ProceduralBuildingSpec> = [],
): BusinessSidewalkZone[] {
  const zones: BusinessSidewalkZone[] = [];

  const pushZone = (
    raw: Omit<BusinessSidewalkZone, 'centerX' | 'centerZ' | 'connections' | 'allowMarketPavement'> & { allowMarketPavement?: boolean },
  ) => {
    const validated = makeValidatedZone(raw, staticColliders);
    if (validated) zones.push(validated);
  };

  // 1. OLD TOWN MARKET NORTH & SOUTH PROMENADES (West & East sidewalks)
  pushZone({
    id: 'ot_west_north',
    districtId: 'oldTown',
    kind: 'marketPromenade',
    allowMarketPavement: true,
    waypoints: [
      { x: -11.4, z: 398 },
      { x: -11.4, z: 382 },
      { x: -11.4, z: 366 },
      { x: -11.4, z: 348 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      { x: -12.0, z: 392, faceHeading: Math.PI / 2, label: 'M1 Auto Workshop' },
      { x: -12.0, z: 374, faceHeading: Math.PI / 2, label: 'Kabu Hardware' },
      { x: -12.0, z: 356, faceHeading: Math.PI / 2, label: 'Chitukuko Tailors' },
    ],
    densityWeight: 2.3,
    loop: false,
  });

  pushZone({
    id: 'ot_west_south',
    districtId: 'oldTown',
    kind: 'marketPromenade',
    allowMarketPavement: true,
    waypoints: [
      { x: -11.4, z: 316 },
      { x: -11.4, z: 300 },
      { x: -11.4, z: 282 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      { x: -12.0, z: 311, faceHeading: Math.PI / 2, label: 'Kamuzu Pharmacy' },
      { x: -12.0, z: 296, faceHeading: Math.PI / 2, label: 'Capital Minibus Stop' },
      { x: -12.0, z: 282, faceHeading: Math.PI / 2, label: 'Mkaka Tea & Foods' },
    ],
    densityWeight: 2.1,
    loop: false,
  });

  pushZone({
    id: 'ot_east_north',
    districtId: 'oldTown',
    kind: 'marketPromenade',
    allowMarketPavement: true,
    waypoints: [
      { x: 11.4, z: 396 },
      { x: 11.4, z: 381 },
      { x: 11.4, z: 364 },
      { x: 11.4, z: 355 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 12.1, z: 388, faceHeading: -Math.PI / 2, label: 'Lilongwe Grocers' },
      { x: 12.1, z: 376, faceHeading: -Math.PI / 2, label: 'North Market Stall' },
      { x: 12.1, z: 365, faceHeading: -Math.PI / 2, label: 'Market House East N' },
    ],
    densityWeight: 2.3,
    loop: false,
  });

  pushZone({
    id: 'ot_east_south',
    districtId: 'oldTown',
    kind: 'marketPromenade',
    allowMarketPavement: true,
    waypoints: [
      { x: 11.4, z: 315 },
      { x: 11.4, z: 302 },
      { x: 11.4, z: 290 },
      { x: 11.4, z: 277 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 12.1, z: 308, faceHeading: -Math.PI / 2, label: 'Market Stall Row' },
      { x: 12.1, z: 299, faceHeading: -Math.PI / 2, label: 'Craft & Produce Stall' },
      { x: 12.1, z: 290, faceHeading: -Math.PI / 2, label: 'Kabu Depot Annex' },
      { x: 12.1, z: 281, faceHeading: -Math.PI / 2, label: 'South Stall Corner' },
    ],
    densityWeight: 2.4,
    loop: false,
  });

  // 2. CAPITAL CENTRE STREET VENDOR & OFFICE PROMENADES
  pushZone({
    id: 'cc_west_promenade',
    districtId: 'capitalCentre',
    kind: 'vendorPlaza',
    waypoints: [
      { x: -16.4, z: 224 },
      { x: -16.4, z: 208 },
      { x: -16.4, z: 196 },
      { x: -16.4, z: 173 },
      { x: -16.4, z: 158 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      { x: -16.9, z: 220, faceHeading: Math.PI / 2, label: 'Civic Vendor Stall' },
      { x: -16.9, z: 205, faceHeading: Math.PI / 2, label: 'Civic Craft Stand' },
      { x: -16.9, z: 172, faceHeading: Math.PI / 2, label: 'Office Plaza Kiosk' },
      { x: -16.9, z: 159, faceHeading: Math.PI / 2, label: 'West Plaza Stall' },
    ],
    densityWeight: 2.2,
    loop: false,
  });

  pushZone({
    id: 'cc_civic_courtyard',
    districtId: 'capitalCentre',
    kind: 'vendorPlaza',
    waypoints: [
      { x: -25.8, z: 226 },
      { x: -29.2, z: 226 },
      { x: -29.0, z: 196 },
      { x: -24.8, z: 196 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      { x: -28.8, z: 225, faceHeading: Math.PI * 0.35, label: 'Civic Tower Plaza Kiosk' },
      { x: -25.2, z: 197, faceHeading: Math.PI * 0.45, label: 'Courtyard Textiles' },
    ],
    densityWeight: 1.7,
    loop: false,
  });

  pushZone({
    id: 'cc_east_promenade',
    districtId: 'capitalCentre',
    kind: 'vendorPlaza',
    waypoints: [
      { x: 16.6, z: 222 },
      { x: 16.6, z: 208 },
      { x: 16.6, z: 197 },
      { x: 16.6, z: 173 },
      { x: 16.6, z: 159 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 17.1, z: 220, faceHeading: -Math.PI / 2, label: 'East Boulevard Market' },
      { x: 17.1, z: 207, faceHeading: -Math.PI / 2, label: 'Fruit Umbrella Kiosk' },
      { x: 17.1, z: 171, faceHeading: -Math.PI / 2, label: 'Capital East Stall' },
      { x: 17.1, z: 160, faceHeading: -Math.PI / 2, label: 'Chitenje Stall' },
    ],
    densityWeight: 2.2,
    loop: false,
  });

  pushZone({
    id: 'cc_north_boulevard',
    districtId: 'capitalCentre',
    kind: 'vendorPlaza',
    waypoints: [
      { x: roadCenterX(132) - 16.4, z: 132 },
      { x: roadCenterX(124) - 16.4, z: 124 },
      { x: roadCenterX(114) - 16.4, z: 114 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      {
        x: roadCenterX(131) - 17.0,
        z: 131,
        faceHeading: Math.PI / 2,
        label: 'North Capital Stall',
      },
      {
        x: roadCenterX(118) - 17.0,
        z: 118,
        faceHeading: Math.PI / 2,
        label: 'North Capital Produce',
      },
    ],
    densityWeight: 1.8,
    loop: false,
  });

  // 3. EASTBANK PROMENADE & WATERFRONT MARKET HALL + SOUTHGATE HUB
  pushZone({
    id: 'eb_promenade_apartments',
    districtId: 'eastbank',
    kind: 'shopfrontRow',
    waypoints: [
      { x: 96, z: 196 },
      { x: 96, z: 168 },
      { x: 96, z: 142 },
      { x: 96, z: 112 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 98, z: 190, faceHeading: -Math.PI / 2, label: 'Eastbank Apartments' },
      { x: 98, z: 142, faceHeading: -Math.PI / 2, label: 'Eastbank Promenade Plaza' },
    ],
    densityWeight: 1.5,
    loop: false,
  });

  pushZone({
    id: 'eb_waterfront_market',
    districtId: 'eastbank',
    kind: 'marketPromenade',
    allowMarketPavement: true,
    // The path follows the actual built promenade south of the market hall,
    // not the hall's solid footprint as the previous waypoint set did.
    waypoints: [
      { x: 98, z: -98 },
      { x: 112, z: -98 },
      { x: 140, z: -98 },
      { x: 154, z: -98 },
    ],
    safeNormalX: 0,
    safeNormalZ: 1,
    browseStops: [
      { x: 126, z: -96.4, faceHeading: 0, label: 'Waterfront Market Hall' },
    ],
    densityWeight: 2.0,
    loop: false,
  });

  pushZone({
    id: 'sg_community_hub',
    districtId: 'southgate',
    kind: 'shopfrontRow',
    waypoints: [
      { x: -18.5, z: 414 },
      { x: -18.5, z: 405 },
      { x: -18.5, z: 396 },
    ],
    safeNormalX: -1,
    safeNormalZ: 0,
    browseStops: [
      { x: -19.5, z: 406, faceHeading: Math.PI / 2, label: 'Southgate Community Hub' },
    ],
    densityWeight: 1.6,
    loop: false,
  });

  // 4. OUTER SHOPFRONT SIDEWALKS (derived directly from all OUTER_SHOPFRONT_SPECS!)
  for (let i = 0; i < OUTER_SHOPFRONT_SPECS.length; i++) {
    const sf = OUTER_SHOPFRONT_SPECS[i];
    const fx = Math.sin(sf.rotY);
    const fz = Math.cos(sf.rotY);
    const tx = Math.cos(sf.rotY);
    const tz = -Math.sin(sf.rotY);

    // Try a clean sidewalk setback in front of the building's front doorway
    const frontOffsets = [sf.d * 0.5 + 2.35, sf.d * 0.5 + 3.2, sf.d * 0.5 + 1.65];
    let chosenSetback = frontOffsets[0];
    let foundClean = false;
    for (const off of frontOffsets) {
      const cx = sf.x + fx * off;
      const cz = sf.z + fz * off;
      if (isSafeSidewalkPoint(cx, cz, staticColliders, false)) {
        chosenSetback = off;
        foundClean = true;
        break;
      }
    }
    if (!foundClean) continue;

    const span = sf.w * 0.5 + 6.5;
    const baseX = sf.x + fx * chosenSetback;
    const baseZ = sf.z + fz * chosenSetback;

    const waypoints: SidewalkWaypoint[] = [
      { x: baseX - tx * span, z: baseZ - tz * span },
      { x: baseX, z: baseZ },
      { x: baseX + tx * span, z: baseZ + tz * span },
    ];

    const browseStops: BusinessBrowseStop[] = [
      {
        x: baseX,
        z: baseZ,
        faceHeading: headingLookingAt(baseX, baseZ, sf.x, sf.z),
        label: sf.label,
      },
    ];

    // Attach nearby outer vendor stalls within 18m as extra browse stops along the business sidewalk
    for (let v = 0; v < OUTER_VENDOR_SLOTS.length; v++) {
      const slot = OUTER_VENDOR_SLOTS[v];
      if (Math.hypot(slot.x - baseX, slot.z - baseZ) > 18) continue;
      // Stand slightly in front of vendor stall along stall heading
      const vx = slot.x + Math.sin(slot.heading) * 1.65;
      const vz = slot.z + Math.cos(slot.heading) * 1.65;
      if (isSafeSidewalkPoint(vx, vz, staticColliders, false)) {
        browseStops.push({
          x: vx,
          z: vz,
          faceHeading: headingLookingAt(vx, vz, slot.x, slot.z),
          label: `${sf.label} Vendor`,
        });
      }
    }

    pushZone({
      id: `sf_zone_${i}`,
      districtId: inferDistrictId(baseX, baseZ),
      kind: sf.kind === 'workshop' ? 'workshopBay' : 'shopfrontRow',
      waypoints,
      // Safe step-aside normal points back toward the shopfront veranda away from road tarmac
      safeNormalX: -fx,
      safeNormalZ: -fz,
      browseStops,
      densityWeight: sf.kind === 'workshop' ? 1.35 : 1.75,
      loop: false,
    });
  }

  // 5. OUTER VENDOR CLUSTERS NOT ALREADY ADJACENT TO A SHOPFRONT + FUEL PLAZAS + LAKESHORE VILLAGE
  pushZone({
    id: 'lakeshore_village_market',
    districtId: 'eastbank',
    kind: 'marketPromenade',
    waypoints: [
      { x: 161.2, z: 92 },
      { x: 161.2, z: 68 },
      { x: 161.2, z: 42 },
      { x: 161.2, z: 22 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 162.0, z: 86, faceHeading: -Math.PI / 2, label: 'Lakeshore Stall 1' },
      { x: 162.0, z: 74, faceHeading: -Math.PI / 2, label: 'Lakeshore Stall 2' },
      { x: 162.0, z: 46, faceHeading: -Math.PI / 2, label: 'Lakeshore Stall 3' },
      { x: 162.0, z: 26, faceHeading: -Math.PI / 2, label: 'Lakeshore Stall 4' },
    ],
    densityWeight: 1.9,
    loop: false,
  });

  pushZone({
    id: 'ng_m1_fuel_plaza',
    districtId: 'northernGateway',
    kind: 'fuelPlaza',
    waypoints: [
      { x: 24.5, z: 103 },
      { x: 24.5, z: 95 },
      { x: 24.5, z: 87 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 23.8, z: 95, faceHeading: Math.PI / 2, label: 'M1 Fuel Stop' },
    ],
    densityWeight: 1.25,
    loop: false,
  });

  pushZone({
    id: 'ng_ev_canopy_plaza',
    districtId: 'northernGateway',
    kind: 'fuelPlaza',
    waypoints: [
      { x: 13.0, z: 69 },
      { x: 13.0, z: 65 },
      { x: 13.0, z: 61 },
    ],
    safeNormalX: 1,
    safeNormalZ: 0,
    browseStops: [
      { x: 12.6, z: 65, faceHeading: -Math.PI / 2, label: 'EV Solar Canopy' },
    ],
    densityWeight: 1.25,
    loop: false,
  });

  // Group remaining standalone outer vendor slots into sidewalk plazas
  for (let i = 0; i < OUTER_VENDOR_SLOTS.length; i++) {
    const slot = OUTER_VENDOR_SLOTS[i];
    let coveredByShopZone = false;
    for (let zIdx = 0; zIdx < zones.length; zIdx++) {
      if (Math.hypot(slot.x - zones[zIdx].centerX, slot.z - zones[zIdx].centerZ) < 24) {
        coveredByShopZone = true;
        break;
      }
    }
    if (coveredByShopZone) continue;

    const fx = Math.sin(slot.heading);
    const fz = Math.cos(slot.heading);
    const tx = Math.cos(slot.heading);
    const tz = -Math.sin(slot.heading);
    const frontX = slot.x + fx * 1.75;
    const frontZ = slot.z + fz * 1.75;

    pushZone({
      id: `ov_plaza_${slot.id}`,
      districtId: inferDistrictId(frontX, frontZ),
      kind: 'vendorPlaza',
      waypoints: [
        { x: frontX - tx * 6.5, z: frontZ - tz * 6.5 },
        { x: frontX, z: frontZ },
        { x: frontX + tx * 6.5, z: frontZ + tz * 6.5 },
      ],
      safeNormalX: -fx,
      safeNormalZ: -fz,
      browseStops: [
        {
          x: frontX,
          z: frontZ,
          faceHeading: headingLookingAt(frontX, frontZ, slot.x, slot.z),
          label: `Vendor ${slot.id}`,
        },
      ],
      densityWeight: 1.45,
      loop: false,
    });
  }

  // 6. PROCEDURAL URBAN COMMERCIAL BLOCKS (distributed around outer neighborhoods)
  let procCommercialCount = 0;
  for (let i = 0; i < procBuildings.length && procCommercialCount < 24; i++) {
    const b = procBuildings[i];
    if (b.archetype !== 'urbanBlock' && b.archetype !== 'midrise') continue;
    // Keep spaced out >= 55m from existing business zones so we enrich empty quarters
    let tooClose = false;
    for (let zIdx = 0; zIdx < zones.length; zIdx++) {
      if (Math.hypot(b.x - zones[zIdx].centerX, b.z - zones[zIdx].centerZ) < 55) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    // Probe 4 cardinal sidewalk edges outside building perimeter
    const sideOffsets: Array<[number, number, number, number, number, number]> = [
      [0, b.depth * 0.5 + 1.8, 1, 0, 0, -1],
      [0, -(b.depth * 0.5 + 1.8), 1, 0, 0, 1],
      [b.width * 0.5 + 1.8, 0, 0, 1, -1, 0],
      [-(b.width * 0.5 + 1.8), 0, 0, 1, 1, 0],
    ];
    for (const [ox, oz, tx, tz, nx, nz] of sideOffsets) {
      const cx = b.x + ox;
      const cz = b.z + oz;
      if (!isSafeSidewalkPoint(cx, cz, staticColliders, false)) continue;
      const span = 5.5;
      const candidate = makeValidatedZone(
        {
          id: `proc_biz_${b.id}`,
          districtId: inferDistrictId(cx, cz),
          kind: 'commercialBlock',
          waypoints: [
            { x: cx - tx * span, z: cz - tz * span },
            { x: cx, z: cz },
            { x: cx + tx * span, z: cz + tz * span },
          ],
          safeNormalX: nx,
          safeNormalZ: nz,
          browseStops: [
            {
              x: cx,
              z: cz,
              faceHeading: headingLookingAt(cx, cz, b.x, b.z),
              label: `Block ${b.id}`,
            },
          ],
          densityWeight: 1.0,
          loop: false,
        },
        staticColliders,
      );
      if (candidate) {
        zones.push(candidate);
        procCommercialCount++;
        break;
      }
    }
  }

  return connectSignalisedPedestrianCrossings(
    connectBusinessSidewalkZones(zones, staticColliders),
    staticColliders,
  );
}

export function choosePedestrianDestinationConnection(zone: BusinessSidewalkZone, zones: ReadonlyArray<BusinessSidewalkZone>, fromWaypointIndex: number, pattern: PedestrianPattern, roll = 0): SidewalkZoneConnection | null {
  let total = 0;
  for (const link of zone.connections) {
    if (link.fromWaypointIndex !== fromWaypointIndex) continue;
    const target = zones[link.toZoneIndex];
    if (!target) continue;
    const commercial = target.browseStops.length > 0;
    const plaza = target.kind === 'marketPromenade' || target.kind === 'vendorPlaza';
    const intent = pattern === 'windowBrowse' && commercial ? 2.2 : pattern === 'plazaMingle' && plaza ? 2.4 : pattern === 'sidewalkStroll' && !commercial ? 1.35 : 1;
    total += Math.max(0.1, target.densityWeight) * intent / (1 + link.distance / 38);
  }
  if (total <= 0) return null;
  let choice = Math.min(0.999999, Math.max(0, roll)) * total;
  for (const link of zone.connections) {
    if (link.fromWaypointIndex !== fromWaypointIndex) continue;
    const target = zones[link.toZoneIndex];
    if (!target) continue;
    const commercial = target.browseStops.length > 0;
    const plaza = target.kind === 'marketPromenade' || target.kind === 'vendorPlaza';
    const intent = pattern === 'windowBrowse' && commercial ? 2.2 : pattern === 'plazaMingle' && plaza ? 2.4 : pattern === 'sidewalkStroll' && !commercial ? 1.35 : 1;
    choice -= Math.max(0.1, target.densityWeight) * intent / (1 + link.distance / 38);
    if (choice < 0) return link;
  }
  return null;
}

export interface PedestrianJourneyChoice {
  connection: SidewalkZoneConnection;
  destinationZoneIndex: number;
}

/**
 * Choose a multi-zone pedestrian journey and its next safe connector.
 * A breadth-first search keeps walkers moving toward a persistent destination
 * instead of randomly bouncing between adjacent sidewalk strips.
 */
export function choosePedestrianJourneyConnection(
  zone: BusinessSidewalkZone,
  zones: ReadonlyArray<BusinessSidewalkZone>,
  fromWaypointIndex: number,
  pattern: PedestrianPattern,
  destinationZoneIndex = -1,
  roll = 0,
): PedestrianJourneyChoice | null {
  const startIndex = zones.indexOf(zone);
  if (startIndex < 0 || zones.length < 2) return null;

  const distances = new Int32Array(zones.length);
  distances.fill(-1);
  const queue = new Int32Array(zones.length);
  let head = 0;
  let tail = 0;

  // When no destination is assigned, select a reachable activity zone several
  // blocks away so the journey has a meaningful direction.
  if (destinationZoneIndex < 0 || destinationZoneIndex >= zones.length || destinationZoneIndex === startIndex) {
    distances[startIndex] = 0;
    queue[tail++] = startIndex;
    while (head < tail) {
      const current = queue[head++];
      for (const link of zones[current].connections) {
        if (link.toZoneIndex < 0 || link.toZoneIndex >= zones.length || distances[link.toZoneIndex] >= 0) continue;
        distances[link.toZoneIndex] = distances[current] + 1;
        queue[tail++] = link.toZoneIndex;
      }
    }

    let totalWeight = 0;
    for (let i = 0; i < zones.length; i++) {
      const distance = distances[i];
      if (distance < 2 || distance > 5) continue;
      const candidate = zones[i];
      const commercial = candidate.browseStops.length > 0;
      const plaza = candidate.kind === 'marketPromenade' || candidate.kind === 'vendorPlaza';
      const intent = pattern === 'windowBrowse' && commercial ? 2.2
        : pattern === 'plazaMingle' && plaza ? 2.4
        : pattern === 'sidewalkStroll' && !commercial ? 1.35 : 1;
      totalWeight += Math.max(0.1, candidate.densityWeight) * intent / (1 + distance * 0.18);
    }
    if (totalWeight <= 0) return choosePedestrianDestinationConnection(zone, zones, fromWaypointIndex, pattern, roll)
      ? { connection: choosePedestrianDestinationConnection(zone, zones, fromWaypointIndex, pattern, roll)!, destinationZoneIndex: -1 }
      : null;

    let pick = Math.min(0.999999, Math.max(0, roll)) * totalWeight;
    destinationZoneIndex = -1;
    for (let i = 0; i < zones.length; i++) {
      const distance = distances[i];
      if (distance < 2 || distance > 5) continue;
      const candidate = zones[i];
      const commercial = candidate.browseStops.length > 0;
      const plaza = candidate.kind === 'marketPromenade' || candidate.kind === 'vendorPlaza';
      const intent = pattern === 'windowBrowse' && commercial ? 2.2
        : pattern === 'plazaMingle' && plaza ? 2.4
        : pattern === 'sidewalkStroll' && !commercial ? 1.35 : 1;
      pick -= Math.max(0.1, candidate.densityWeight) * intent / (1 + distance * 0.18);
      if (pick < 0) {
        destinationZoneIndex = i;
        break;
      }
    }
    if (destinationZoneIndex < 0) return null;
  }

  // Search outward from the destination. The best outgoing connector from the
  // current endpoint is the one that reduces remaining graph distance most.
  distances.fill(-1);
  head = 0;
  tail = 0;
  distances[destinationZoneIndex] = 0;
  queue[tail++] = destinationZoneIndex;
  while (head < tail) {
    const current = queue[head++];
    for (const link of zones[current].connections) {
      if (link.toZoneIndex < 0 || link.toZoneIndex >= zones.length || distances[link.toZoneIndex] >= 0) continue;
      distances[link.toZoneIndex] = distances[current] + 1;
      queue[tail++] = link.toZoneIndex;
    }
  }

  let bestDistance = Infinity;
  let totalWeight = 0;
  for (const link of zone.connections) {
    if (link.fromWaypointIndex !== fromWaypointIndex) continue;
    const remaining = distances[link.toZoneIndex];
    if (remaining < 0) continue;
    if (remaining < bestDistance) {
      bestDistance = remaining;
      totalWeight = 0;
    }
    if (remaining === bestDistance) {
      const target = zones[link.toZoneIndex];
      totalWeight += Math.max(0.1, target.densityWeight) / (1 + link.distance / 38);
    }
  }
  if (!Number.isFinite(bestDistance)) return null;

  let pick = Math.min(0.999999, Math.max(0, roll)) * totalWeight;
  for (const link of zone.connections) {
    if (link.fromWaypointIndex !== fromWaypointIndex || distances[link.toZoneIndex] !== bestDistance) continue;
    const target = zones[link.toZoneIndex];
    pick -= Math.max(0.1, target.densityWeight) / (1 + link.distance / 38);
    if (pick < 0) return { connection: link, destinationZoneIndex };
  }
  const fallback = zone.connections.find((link) => link.fromWaypointIndex === fromWaypointIndex && distances[link.toZoneIndex] === bestDistance);
  return fallback ? { connection: fallback, destinationZoneIndex } : null;
}

/** Connect validated sidewalk-strip endpoints only where the complete link is walkable. */
export function connectBusinessSidewalkZones(
  zones: BusinessSidewalkZone[],
  staticColliders: ReadonlyArray<StaticCollider> = [],
  maxLinkDistance = 38,
): BusinessSidewalkZone[] {
  for (const zone of zones) zone.connections = [];
  const maxDistanceSq = maxLinkDistance * maxLinkDistance;
  for (let zi = 0; zi < zones.length; zi++) {
    const source = zones[zi];
    const sourceEnds = [0, source.waypoints.length - 1];
    for (const sourceEnd of sourceEnds) {
      const a = source.waypoints[sourceEnd];
      const candidates: Array<{ zoneIndex: number; waypointIndex: number; distance: number }> = [];
      for (let tj = 0; tj < zones.length; tj++) {
        if (tj === zi) continue;
        const target = zones[tj];
        const targetEnds = [0, target.waypoints.length - 1];
        for (const targetEnd of targetEnds) {
          const b = target.waypoints[targetEnd];
          const dx = b.x - a.x;
          const dz = b.z - a.z;
          const distanceSq = dx * dx + dz * dz;
          if (distanceSq < 9 || distanceSq > maxDistanceSq) continue;
          const allowMarket = source.allowMarketPavement && target.allowMarketPavement;
          if (!isSegmentSafe(a.x, a.z, b.x, b.z, staticColliders, allowMarket)) continue;
          candidates.push({ zoneIndex: tj, waypointIndex: targetEnd, distance: Math.sqrt(distanceSq) });
        }
      }
      // Retain several safe alternatives so destination intent can shape pedestrian flows.
      candidates.sort((left, right) => left.distance - right.distance);
      for (let candidateIndex = 0; candidateIndex < Math.min(3, candidates.length); candidateIndex++) {
        const candidate = candidates[candidateIndex];
        source.connections.push({ fromWaypointIndex: sourceEnd, toZoneIndex: candidate.zoneIndex, toWaypointIndex: candidate.waypointIndex, distance: candidate.distance });
      }
    }
  }
  // Make every selected link bidirectional; avoid duplicate reverse records.
  for (let zi = 0; zi < zones.length; zi++) {
    for (const link of zones[zi].connections) {
      const reverse = zones[link.toZoneIndex].connections;
      if (!reverse.some((r) => r.fromWaypointIndex === link.toWaypointIndex && r.toZoneIndex === zi && r.toWaypointIndex === link.fromWaypointIndex)) {
        reverse.push({ fromWaypointIndex: link.toWaypointIndex, toZoneIndex: zi, toWaypointIndex: link.fromWaypointIndex, distance: link.distance });
      }
    }
  }
  return zones;
}

/**
 * A pedestrian may enter a signalised crossing only after the conflicting
 * vehicle approach has received a red aspect. Amber is deliberately not enough.
 */
export function isPedestrianCrossingPermitted(
  aspect: 'green' | 'amber' | 'red' | undefined,
): boolean {
  return aspect === 'red';
}

/** Signals control entry, not whether a pedestrian already in the road may finish. */
export function shouldPedestrianWaitAtCrossing(
  aspect: 'green' | 'amber' | 'red' | undefined,
  crossingStarted: boolean,
): boolean {
  return !crossingStarted && !isPedestrianCrossingPermitted(aspect);
}

/**
 * Adds explicit crosswalk links between the two sidewalk edges of each
 * signalised junction. Kerb endpoints are inserted into validated sidewalk
 * strips; the road-spanning links are marked as signal controlled.
 */
export function connectSignalisedPedestrianCrossings(
  zones: BusinessSidewalkZone[],
  staticColliders: ReadonlyArray<StaticCollider> = [],
): BusinessSidewalkZone[] {
  for (const junction of CITY_SIGNAL_JUNCTIONS) {
    const sides: Array<{ zoneIndex: number; waypointIndex: number }> = [];
    for (const side of [-1, 1]) {
      let best: { zoneIndex: number; segmentIndex: number; x: number; z: number; distance: number } | null = null;
      for (let zi = 0; zi < zones.length; zi++) {
        const zone = zones[zi];
        for (let wi = 0; wi < zone.waypoints.length - 1; wi++) {
          const a = zone.waypoints[wi];
          const b = zone.waypoints[wi + 1];
          const vx = b.x - a.x;
          const vz = b.z - a.z;
          const lengthSq = vx * vx + vz * vz || 1;
          const t = Math.max(0, Math.min(1, ((junction.x - a.x) * vx + (junction.z - a.z) * vz) / lengthSq));
          const x = a.x + vx * t;
          const z = a.z + vz * t;
          const signedX = (x - junction.x) * side;
          if (signedX < 6 || signedX > 23 || Math.abs(z - junction.z) > 9) continue;
          if (!isSafeSidewalkPoint(x, z, staticColliders, zone.allowMarketPavement)) continue;
          const distance = Math.hypot(x - (junction.x + side * 12), z - junction.z);
          if (!best || distance < best.distance) best = { zoneIndex: zi, segmentIndex: wi, x, z, distance };
        }
      }
      if (!best) continue;
      const zone = zones[best.zoneIndex];
      let waypointIndex = zone.waypoints.findIndex((wp) => Math.hypot(wp.x - best!.x, wp.z - best!.z) < 0.35);
      if (waypointIndex < 0) {
        waypointIndex = best.segmentIndex + 1;
        // Keep pre-existing sidewalk connector indices valid after insertion.
        for (let ownerIndex = 0; ownerIndex < zones.length; ownerIndex++) {
          for (const existing of zones[ownerIndex].connections) {
            if (ownerIndex === best.zoneIndex && existing.fromWaypointIndex >= waypointIndex) existing.fromWaypointIndex++;
            if (existing.toZoneIndex === best.zoneIndex && existing.toWaypointIndex >= waypointIndex) existing.toWaypointIndex++;
          }
        }
        zone.waypoints.splice(waypointIndex, 0, { x: best.x, z: best.z });
      }
      sides.push({ zoneIndex: best.zoneIndex, waypointIndex });
    }
    if (sides.length !== 2) continue;
    const [left, right] = sides;
    const a = zones[left.zoneIndex].waypoints[left.waypointIndex];
    const b = zones[right.zoneIndex].waypoints[right.waypointIndex];
    const distance = Math.hypot(b.x - a.x, b.z - a.z);
    if (distance < 12 || distance > 46) continue;
    zones[left.zoneIndex].connections.push({
      fromWaypointIndex: left.waypointIndex, toZoneIndex: right.zoneIndex,
      toWaypointIndex: right.waypointIndex, distance, crossingJunctionId: junction.id,
    });
    zones[right.zoneIndex].connections.push({
      fromWaypointIndex: right.waypointIndex, toZoneIndex: left.zoneIndex,
      toWaypointIndex: left.waypointIndex, distance, crossingJunctionId: junction.id,
    });
  }
  return zones;
}

export function computeBusinessPedestrianBudget(
  graphicsPreset: GraphicsPreset,
  timeOfDay: TimeOfDay,
  poolSize: number,
): number {
  const base = graphicsPreset === 'low' ? 18 : graphicsPreset === 'medium' ? 30 : 44;
  const timeScale = timeOfDay === 'night' ? 0.65 : timeOfDay === 'dawn' ? 0.9 : 1.0;
  return Math.min(poolSize, Math.max(4, Math.round(base * timeScale)));
}

export function createBusinessPedestrianPool(
  poolSize = 44,
  seed = 2063,
): BusinessPedestrianAgent[] {
  const pool: BusinessPedestrianAgent[] = [];
  for (let i = 0; i < poolSize; i++) {
    pool.push({
      id: i,
      active: false,
      zoneId: '',
      zoneIndex: -1,
      pattern: 'sidewalkStroll',
      actionState: 'walking',
      x: 0,
      z: 0,
      heading: 0,
      waypointIndex: 0,
      travelDir: i % 2 === 0 ? 1 : -1,
      walkSpeed: 1.32,
      stateTimer: 0,
      stepAsideTimer: 0,
      stridePhase: i * 1.17,
      lateralOffset: 0,
      targetBrowseIndex: -1,
      browseStopX: 0,
      browseStopZ: 0,
      browseHeading: 0,
      isMoving: false,
      nearMissTriggered: false,
      reactionKind: 'none',
      headLookYaw: 0,
      reactionTimer: 0,
      reactionCooldown: 0,
      rngState: (seed + i * 7919) >>> 0 || 1,
      transferZoneIndex: -1,
      transferWaypointIndex: -1,
      transferJunctionId: '',
      transferCrossingStarted: false,
      journeyDestinationZoneIndex: -1,
    });
  }
  return pool;
}

// Pre-allocated scratch buffers so runtime rebalancing allocates zero objects
const _zoneScores: number[] = [];
const _zoneActiveCounts: number[] = [];
const _rankedZoneIndices: number[] = [];

function assignAgentToZone(
  agent: BusinessPedestrianAgent,
  zone: BusinessSidewalkZone,
  zoneIdx: number,
  patternRoll: number,
  waypointRoll: number,
  speedRoll: number,
  minDistFromPlayer: number,
  playerX: number,
  playerZ: number,
): boolean {
  const wpCount = zone.waypoints.length;
  if (wpCount === 0) return false;

  // Choose a starting waypoint respecting minDistFromPlayer when spawning mid-run
  let chosenWpIdx = Math.floor(waypointRoll * wpCount) % wpCount;
  if (minDistFromPlayer > 0) {
    let foundSafe = false;
    for (let attempt = 0; attempt < wpCount; attempt++) {
      const idx = (chosenWpIdx + attempt) % wpCount;
      const wp = zone.waypoints[idx];
      if (Math.hypot(wp.x - playerX, wp.z - playerZ) >= minDistFromPlayer) {
        chosenWpIdx = idx;
        foundSafe = true;
        break;
      }
    }
    if (!foundSafe) return false;
  }

  const startWp = zone.waypoints[chosenWpIdx];
  const hasStops = zone.browseStops.length > 0;
  let pattern: PedestrianPattern = 'sidewalkStroll';
  if (hasStops) {
    if (zone.kind === 'marketPromenade' || zone.kind === 'vendorPlaza') {
      pattern = patternRoll < 0.48 ? 'windowBrowse' : patternRoll < 0.74 ? 'plazaMingle' : 'sidewalkStroll';
    } else if (zone.kind === 'shopfrontRow' || zone.kind === 'workshopBay') {
      pattern = patternRoll < 0.5 ? 'windowBrowse' : 'sidewalkStroll';
    } else {
      pattern = patternRoll < 0.35 ? 'windowBrowse' : 'sidewalkStroll';
    }
  }

  agent.active = true;
  agent.transferZoneIndex = -1;
  agent.transferWaypointIndex = -1;
  agent.transferJunctionId = '';
  agent.transferCrossingStarted = false;
  agent.journeyDestinationZoneIndex = -1;
  agent.zoneId = zone.id;
  agent.zoneIndex = zoneIdx;
  agent.pattern = pattern;
  agent.travelDir = (chosenWpIdx === wpCount - 1 && !zone.loop) ? -1 : chosenWpIdx === 0 ? 1 : (agent.id % 2 === 0 ? 1 : -1);
  agent.waypointIndex = (chosenWpIdx + agent.travelDir + wpCount) % wpCount;
  agent.walkSpeed = pattern === 'plazaMingle' ? 1.0 + speedRoll * 0.28 : 1.18 + speedRoll * 0.46;
  agent.stepAsideTimer = 0;
  agent.nearMissTriggered = false;
  agent.reactionKind = 'none';
  agent.headLookYaw = 0;
  agent.reactionTimer = 0;
  agent.reactionCooldown = 0;
  agent.lateralOffset = ((agent.id % 3) - 1) * 0.42;
  agent.x = startWp.x + zone.safeNormalX * agent.lateralOffset;
  agent.z = startWp.z + zone.safeNormalZ * agent.lateralOffset;

  // Deterministic initial browse vs walking mix so plazas immediately look lived-in
  if (hasStops && (pattern === 'windowBrowse' || pattern === 'plazaMingle') && patternRoll < 0.34) {
    const stopIdx = agent.id % zone.browseStops.length;
    const stop = zone.browseStops[stopIdx];
    if (Math.hypot(stop.x - playerX, stop.z - playerZ) >= minDistFromPlayer) {
      agent.x = stop.x;
      agent.z = stop.z;
      agent.actionState = 'browsing';
      agent.stateTimer = 1.6 + speedRoll * 3.0;
      agent.targetBrowseIndex = stopIdx;
      agent.browseStopX = stop.x;
      agent.browseStopZ = stop.z;
      agent.browseHeading = stop.faceHeading;
      agent.heading = stop.faceHeading;
      agent.isMoving = false;
      return true;
    }
  }

  agent.actionState = 'walking';
  agent.stateTimer = 0;
  agent.targetBrowseIndex = -1;
  const nextWp = zone.waypoints[agent.waypointIndex];
  agent.heading = headingLookingAt(agent.x, agent.z, nextWp.x, nextWp.z);
  agent.isMoving = true;
  return true;
}

/**
 * Dynamically spawns, distributes, and recycles pedestrians across business sidewalk zones
 * near (playerX, playerZ) without popping in front of the player.
 */
export function rebalanceBusinessPedestrians(
  pool: BusinessPedestrianAgent[],
  zones: ReadonlyArray<BusinessSidewalkZone>,
  playerX: number,
  playerZ: number,
  graphicsPreset: GraphicsPreset,
  timeOfDay: TimeOfDay,
  instant: boolean,
  rng: () => number = createSeededRng(2063),
): number {
  if (zones.length === 0 || pool.length === 0) return 0;

  const targetActive = computeBusinessPedestrianBudget(graphicsPreset, timeOfDay, pool.length);
  const activeRadiusSq = 225 * 225;
  const despawnRadiusSq = 250 * 250;

  _zoneScores.length = zones.length;
  _zoneActiveCounts.length = zones.length;
  _rankedZoneIndices.length = 0;

  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    const dx = z.centerX - playerX;
    const dz = z.centerZ - playerZ;
    const distSq = dx * dx + dz * dz;
    _zoneActiveCounts[zi] = 0;
    // Prioritize nearby business zones within active streaming radius
    const inRangeBoost = distSq <= activeRadiusSq ? 1.0 : 0.04;
    _zoneScores[zi] = (z.densityWeight * inRangeBoost) / (1 + distSq / (90 * 90));
    if (distSq <= activeRadiusSq) {
      _rankedZoneIndices.push(zi);
    }
  }

  // Fallback to closest zones if player is in rural hills/airfield away from any shopfront
  if (_rankedZoneIndices.length === 0) {
    let bestIdx = 0;
    let bestScore = -1;
    for (let zi = 0; zi < zones.length; zi++) {
      if (_zoneScores[zi] > bestScore) {
        bestScore = _zoneScores[zi];
        bestIdx = zi;
      }
    }
    _rankedZoneIndices.push(bestIdx);
  }

  // Insertion sort on small ranked list (<= 40 elements, zero allocations)
  for (let i = 1; i < _rankedZoneIndices.length; i++) {
    const key = _rankedZoneIndices[i];
    const keyScore = _zoneScores[key];
    let j = i - 1;
    while (j >= 0 && _zoneScores[_rankedZoneIndices[j]] < keyScore) {
      _rankedZoneIndices[j + 1] = _rankedZoneIndices[j];
      j--;
    }
    _rankedZoneIndices[j + 1] = key;
  }

  if (instant) {
    for (let i = 0; i < pool.length; i++) {
      const ag = pool[i];
      if (i >= targetActive) {
        ag.active = false;
        ag.isMoving = false;
        continue;
      }
      // Round-robin weighted across top nearby business zones
      const pickSlot = i % Math.min(_rankedZoneIndices.length, 10);
      const zi = _rankedZoneIndices[pickSlot];
      assignAgentToZone(
        ag,
        zones[zi],
        zi,
        rng(),
        rng(),
        rng(),
        0,
        playerX,
        playerZ,
      );
      _zoneActiveCounts[zi]++;
    }
    return targetActive;
  }

  // Incremental live rebalance: recycle out-of-range agents first, keep local walkers seamless
  let activeCount = 0;
  for (let i = 0; i < pool.length; i++) {
    const ag = pool[i];
    if (!ag.active) continue;
    const dx = ag.x - playerX;
    const dz = ag.z - playerZ;
    const dSq = dx * dx + dz * dz;
    if (dSq > despawnRadiusSq || activeCount >= targetActive) {
      ag.active = false;
      ag.isMoving = false;
      continue;
    }
    activeCount++;
    if (ag.zoneIndex >= 0 && ag.zoneIndex < _zoneActiveCounts.length) {
      _zoneActiveCounts[ag.zoneIndex]++;
    }
  }

  // Spawn inactive slots onto least-populated nearby business zones safely away from player
  const candidateCap = Math.min(_rankedZoneIndices.length, 12);
  for (let i = 0; i < pool.length && activeCount < targetActive; i++) {
    const ag = pool[i];
    if (ag.active) continue;

    // Pick zone among nearby candidates with highest (score / (1 + activeCount))
    let bestZi = _rankedZoneIndices[0];
    let bestPriority = -1;
    for (let r = 0; r < candidateCap; r++) {
      const zi = _rankedZoneIndices[r];
      const priority = _zoneScores[zi] / (1 + _zoneActiveCounts[zi] * 0.85);
      if (priority > bestPriority) {
        bestPriority = priority;
        bestZi = zi;
      }
    }

    const spawned = assignAgentToZone(
      ag,
      zones[bestZi],
      bestZi,
      rng(),
      rng(),
      rng(),
      26,
      playerX,
      playerZ,
    );
    if (!spawned) {
      // Try second-best zone if all waypoints of bestZi were < 26m from player
      for (let r = 0; r < candidateCap; r++) {
        const zi = _rankedZoneIndices[r];
        if (zi === bestZi) continue;
        if (assignAgentToZone(ag, zones[zi], zi, rng(), rng(), rng(), 26, playerX, playerZ)) {
          _zoneActiveCounts[zi]++;
          activeCount++;
          break;
        }
      }
    } else {
      _zoneActiveCounts[bestZi]++;
      activeCount++;
    }
  }

  return activeCount;
}

/**
 * Steps sidewalk strolling, storefront window-browsing, plaza mingling,
 * gentle pedestrian-to-pedestrian separation, and vehicle-approach evasion with zero allocations.
 */
export function stepBusinessPedestrians(
  pool: BusinessPedestrianAgent[],
  zones: ReadonlyArray<BusinessSidewalkZone>,
  ctx: PedestrianStepContext,
): void {
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
  const vehicles = ctx.nearbyVehicles;
  const vehicleCount = vehicles ? vehicles.length : 0;

  // Locate player OBB probe once per tick (if provided) so we get accurate heading with zero allocations
  let playerProbeHeading = ctx.playerHeading;
  if (playerProbeHeading === undefined && vehicles) {
    for (let v = 0; v < vehicleCount; v++) {
      if (vehicles[v].id === 'player') {
        playerProbeHeading = vehicles[v].heading;
        break;
      }
    }
  }

  for (let i = 0; i < pool.length; i++) {
    const ag = pool[i];
    ag.nearMissTriggered = false;
    if (!ag.active) continue;
    const zone = zones[ag.zoneIndex];
    if (!zone || zone.waypoints.length === 0) {
      ag.active = false;
      continue;
    }

    ag.reactionCooldown = Math.max(0, ag.reactionCooldown - dt);

    // 1. Scan player & nearby traffic/law vehicles for closest relevant vehicle
    let hasFocusVehicle = false;
    let focusX = 0;
    let focusZ = 0;
    let focusDist = Infinity;
    let focusAbsSpeed = 0;
    let focusApproaching = false;
    let focusSiren = false;
    let focusIsPlayer = false;
    let bestScore = -1e9;

    if (ctx.playerInVehicle) {
      const dx = ag.x - ctx.playerX;
      const dz = ag.z - ctx.playerZ;
      const dist = Math.hypot(dx, dz);
      const absSpeed = Math.abs(ctx.playerSpeed);
      const isSiren = Boolean(ctx.sirenOrBoostActive);
      const senseRadius = isSiren ? 18.5 : 14.5;
      if (dist <= senseRadius) {
        let approaching = absSpeed > 1.5;
        if (playerProbeHeading !== undefined && dist > 0.01) {
          const sign = ctx.playerSpeed >= 0 ? 1 : -1;
          const fx = -Math.sin(playerProbeHeading) * sign;
          const fz = -Math.cos(playerProbeHeading) * sign;
          approaching = absSpeed > 0.8 && (dx * fx + dz * fz) / dist > 0.2;
        }
        const score = (senseRadius - dist) + (approaching ? 6 : 0) + (isSiren ? 5 : 0) + 2.5;
        bestScore = score;
        hasFocusVehicle = true;
        focusX = ctx.playerX;
        focusZ = ctx.playerZ;
        focusDist = dist;
        focusAbsSpeed = absSpeed;
        focusApproaching = approaching;
        focusSiren = isSiren;
        focusIsPlayer = true;
      }
    }

    if (vehicles) {
      for (let v = 0; v < vehicleCount; v++) {
        const veh = vehicles[v];
        if (ctx.playerInVehicle && veh.id === 'player') continue;
        const dx = ag.x - veh.x;
        const dz = ag.z - veh.z;
        const distSq = dx * dx + dz * dz;
        const isSiren =
          (veh.kind === 'police' || veh.kind === 'directorate') &&
          Boolean(ctx.sirenOrBoostActive);
        const senseRadius = isSiren ? 18.5 : 14.5;
        if (distSq > senseRadius * senseRadius) continue;

        const dist = Math.sqrt(distSq);
        const absSpeed = Math.abs(veh.speed);
        const sign = veh.speed >= 0 ? 1 : -1;
        const fx = -Math.sin(veh.heading) * sign;
        const fz = -Math.cos(veh.heading) * sign;
        const approaching =
          absSpeed > 0.8 && dist > 0.01 && (dx * fx + dz * fz) / dist > 0.22;
        const score =
          (senseRadius - dist) +
          (approaching ? 6 : 0) +
          (isSiren ? 5 : 0) +
          (veh.id === 'player' ? 2.5 : 0);
        if (score > bestScore) {
          bestScore = score;
          hasFocusVehicle = true;
          focusX = veh.x;
          focusZ = veh.z;
          focusDist = dist;
          focusAbsSpeed = absSpeed;
          focusApproaching = approaching;
          focusSiren = isSiren;
          focusIsPlayer = veh.id === 'player';
        }
      }
    }

    // 1b. Evaluate evasion & multi-tier pedestrian reactions (startled, yieldSidewalk, pauseWatch, headTurn)
    const playerDist = ctx.playerInVehicle
      ? Math.hypot(ctx.playerX - ag.x, ctx.playerZ - ag.z)
      : Infinity;
    const playerSpeedAbs = Math.abs(ctx.playerSpeed);

    if (ctx.canTriggerNearMiss && ctx.playerInVehicle && ag.stepAsideTimer <= 0) {
      if (playerDist < 1.85) {
        ag.stepAsideTimer = 4.2;
        ag.actionState = 'steppingAside';
        ag.reactionKind = 'startled';
        ag.reactionTimer = 1.6;
        ag.reactionCooldown = 4.8;
        ag.x += zone.safeNormalX * 2.2;
        ag.z += zone.safeNormalZ * 2.2;
        ag.nearMissTriggered = true;
      } else if (playerDist < 9.2 && playerSpeedAbs > 3.5) {
        ag.stepAsideTimer = 2.1;
        ag.actionState = 'steppingAside';
        ag.reactionKind = 'yieldSidewalk';
        ag.reactionCooldown = 4.2;
      }
    } else if (
      hasFocusVehicle &&
      !focusIsPlayer &&
      ag.stepAsideTimer <= 0 &&
      focusDist < 5.2 &&
      focusAbsSpeed > 3.5 &&
      focusApproaching
    ) {
      ag.stepAsideTimer = 1.8;
      ag.actionState = 'steppingAside';
      ag.reactionKind = 'yieldSidewalk';
      ag.reactionCooldown = 4.2;
    }

    if (
      hasFocusVehicle &&
      ag.stepAsideTimer <= 0 &&
      ag.actionState !== 'reacting' &&
      ag.reactionCooldown <= 0
    ) {
      const shouldPauseWatch =
        (focusSiren && focusDist < 16.0 && (focusApproaching || focusDist < 9.5)) ||
        (focusAbsSpeed > 5.0 && focusDist < 12.2 && focusApproaching) ||
        (focusIsPlayer && focusDist < 7.2 && focusAbsSpeed <= 5.0);
      if (shouldPauseWatch) {
        ag.actionState = 'reacting';
        ag.reactionKind = 'pauseWatch';
        ag.reactionTimer = focusSiren ? 2.1 : 1.45;
        ag.reactionCooldown = 4.6;
        ag.isMoving = false;
      }
    }

    // Smoothly track gaze (headLookYaw) toward focus vehicle or damp cleanly back to forward
    if (hasFocusVehicle) {
      const lookHeading = headingLookingAt(ag.x, ag.z, focusX, focusZ);
      const rawDelta = shortestAngleDelta(lookHeading, ag.heading);
      const targetYaw = Math.max(-1.05, Math.min(1.05, rawDelta));
      ag.headLookYaw += (targetYaw - ag.headLookYaw) * Math.min(1, dt * 8.5);
      if (ag.stepAsideTimer <= 0 && ag.actionState !== 'reacting') {
        ag.reactionKind = 'headTurn';
      }
    } else {
      ag.headLookYaw += (0 - ag.headLookYaw) * Math.min(1, dt * 6.0);
      if (Math.abs(ag.headLookYaw) < 0.015) ag.headLookYaw = 0;
      if (ag.stepAsideTimer <= 0 && ag.actionState !== 'reacting') {
        ag.reactionKind = 'none';
      }
    }

    if (ag.stepAsideTimer > 0) {
      ag.stepAsideTimer = Math.max(0, ag.stepAsideTimer - dt);
      if (ag.reactionTimer > 0) {
        ag.reactionTimer = Math.max(0, ag.reactionTimer - dt);
        if (ag.reactionKind === 'startled' && ag.reactionTimer <= 0) {
          ag.reactionKind = 'yieldSidewalk';
        }
      }
      const baseWp = zone.waypoints[Math.max(0, Math.min(zone.waypoints.length - 1, ag.waypointIndex))];
      const safeX = baseWp.x + zone.safeNormalX * 2.1;
      const safeZ = baseWp.z + zone.safeNormalZ * 2.1;
      const toSafeX = safeX - ag.x;
      const toSafeZ = safeZ - ag.z;
      const safeDist = Math.hypot(toSafeX, toSafeZ);
      if (safeDist > 0.25) {
        const step = Math.min(safeDist, 2.9 * dt);
        ag.x += (toSafeX / safeDist) * step;
        ag.z += (toSafeZ / safeDist) * step;
        ag.isMoving = true;
        ag.stridePhase += dt * 7.2;
        const evadeHeading = headingLookingAt(ag.x, ag.z, safeX, safeZ);
        ag.heading += shortestAngleDelta(evadeHeading, ag.heading) * Math.min(1, dt * 10);
      } else {
        ag.isMoving = false;
        ag.stridePhase += dt * 1.6;
        const watchX = hasFocusVehicle ? focusX : ctx.playerX;
        const watchZ = hasFocusVehicle ? focusZ : ctx.playerZ;
        const lookRoadHeading = headingLookingAt(ag.x, ag.z, watchX, watchZ);
        ag.heading += shortestAngleDelta(lookRoadHeading, ag.heading) * Math.min(1, dt * 6);
      }
      if (ag.stepAsideTimer <= 0) {
        ag.actionState = 'walking';
        ag.reactionKind = hasFocusVehicle ? 'headTurn' : 'none';
      }
      continue;
    }

    // 2. State machine: reacting (pauseWatch) -> browsing shop/stall -> waiting -> walking next segment
    if (ag.actionState === 'reacting') {
      ag.reactionTimer -= dt;
      ag.isMoving = false;
      ag.stridePhase += dt * 1.45;
      if (hasFocusVehicle) {
        const lookRoadHeading = headingLookingAt(ag.x, ag.z, focusX, focusZ);
        ag.heading += shortestAngleDelta(lookRoadHeading, ag.heading) * Math.min(1, dt * 2.6);
      }
      if (ag.reactionTimer <= 0) {
        ag.reactionTimer = 0;
        ag.actionState = 'walking';
        ag.reactionKind = hasFocusVehicle ? 'headTurn' : 'none';
      }
      continue;
    }

    if (ag.actionState === 'browsing') {
      ag.stateTimer -= dt;
      ag.isMoving = false;
      ag.stridePhase += dt * 1.5;
      ag.heading += shortestAngleDelta(ag.browseHeading, ag.heading) * Math.min(1, dt * 5.5);

      if (ag.stateTimer <= 0) {
        ag.actionState = 'walking';
        ag.targetBrowseIndex = -1;
        // Advance toward next waypoint along business strip
        const wpCount = zone.waypoints.length;
        if (zone.loop) {
          ag.waypointIndex = (ag.waypointIndex + ag.travelDir + wpCount) % wpCount;
        } else {
          let nextIdx = ag.waypointIndex + ag.travelDir;
          if (nextIdx >= wpCount || nextIdx < 0) {
            ag.travelDir = (ag.travelDir === 1 ? -1 : 1) as 1 | -1;
            nextIdx = Math.max(0, Math.min(wpCount - 1, ag.waypointIndex + ag.travelDir));
          }
          ag.waypointIndex = nextIdx;
        }
      }
      continue;
    }

    if (ag.actionState === 'waiting') {
      ag.stateTimer -= dt;
      ag.isMoving = false;
      ag.stridePhase += dt * 1.4;
      if (ag.stateTimer <= 0) {
        ag.actionState = 'walking';
      }
      continue;
    }

    // 3. Follow a validated pedestrian connector between adjacent sidewalk strips.
    if (ag.transferZoneIndex >= 0 && ag.transferZoneIndex < zones.length) {
      if (ag.transferJunctionId && shouldPedestrianWaitAtCrossing(
        ctx.crossingSignals?.[ag.transferJunctionId],
        ag.transferCrossingStarted,
      )) {
        // Wait at the kerb. Once crossing begins, clear the carriageway even if
        // the signal changes phase; stopping mid-road would create a collision hazard.
        ag.isMoving = false;
        ag.stridePhase += dt * 1.25;
        continue;
      }
      if (ag.transferJunctionId) ag.transferCrossingStarted = true;
      const destinationZone = zones[ag.transferZoneIndex];
      const destination = destinationZone.waypoints[ag.transferWaypointIndex];
      const dx = destination.x - ag.x;
      const dz = destination.z - ag.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= 0.38) {
        ag.x = destination.x;
        ag.z = destination.z;
        ag.zoneIndex = ag.transferZoneIndex;
        ag.zoneId = destinationZone.id;
        ag.transferZoneIndex = -1;
        ag.transferJunctionId = '';
        ag.transferCrossingStarted = false;
        const endIndex = ag.transferWaypointIndex;
        ag.transferWaypointIndex = -1;
        ag.travelDir = endIndex === 0 ? 1 : -1;
        const nextIndex = endIndex + ag.travelDir;
        ag.waypointIndex = destinationZone.loop
          ? (nextIndex + destinationZone.waypoints.length) % destinationZone.waypoints.length
          : Math.max(0, Math.min(destinationZone.waypoints.length - 1, nextIndex));
        ag.heading = headingLookingAt(ag.x, ag.z, destinationZone.waypoints[ag.waypointIndex].x, destinationZone.waypoints[ag.waypointIndex].z);
        ag.isMoving = false;
      } else {
        const step = Math.min(distance, ag.walkSpeed * dt);
        ag.x += (dx / distance) * step;
        ag.z += (dz / distance) * step;
        ag.heading += shortestAngleDelta(headingLookingAt(ag.x, ag.z, destination.x, destination.z), ag.heading) * Math.min(1, dt * 8.5);
        ag.isMoving = true;
        ag.stridePhase += dt * (ag.walkSpeed * 3.15);
      }
      continue;
    }

    // 4. Walking toward active waypoint or browse target
    const targetWp = zone.waypoints[ag.waypointIndex];
    const hasActiveBrowse = ag.targetBrowseIndex >= 0;
    const goalX = hasActiveBrowse
      ? ag.browseStopX
      : targetWp.x + zone.safeNormalX * ag.lateralOffset;
    const goalZ = hasActiveBrowse
      ? ag.browseStopZ
      : targetWp.z + zone.safeNormalZ * ag.lateralOffset;

    let moveX = goalX - ag.x;
    let moveZ = goalZ - ag.z;
    const distToGoal = Math.hypot(moveX, moveZ);

    if (distToGoal <= 0.28) {
      if (hasActiveBrowse) {
        ag.actionState = 'browsing';
        ag.stateTimer = ag.pattern === 'plazaMingle'
          ? 2.8 + nextAgentRand(ag) * 3.4
          : 2.2 + nextAgentRand(ag) * 2.8;
        ag.isMoving = false;
        continue;
      }

      // Check whether to walk over to a nearby shop/vendor browse stop
      if (zone.browseStops.length > 0 && (ag.pattern === 'windowBrowse' || ag.pattern === 'plazaMingle')) {
        const browseChance = ag.pattern === 'windowBrowse' ? 0.52 : 0.65;
        if (nextAgentRand(ag) < browseChance) {
          // Pick closest or next browse stop near this waypoint
          let bestStopIdx = Math.floor(nextAgentRand(ag) * zone.browseStops.length);
          let bestDist = Infinity;
          for (let sIdx = 0; sIdx < zone.browseStops.length; sIdx++) {
            const st = zone.browseStops[sIdx];
            const d = Math.hypot(st.x - ag.x, st.z - ag.z);
            if (d > 1.2 && d < bestDist) {
              bestDist = d;
              bestStopIdx = sIdx;
            }
          }
          const chosen = zone.browseStops[bestStopIdx];
          ag.targetBrowseIndex = bestStopIdx;
          ag.browseStopX = chosen.x;
          ag.browseStopZ = chosen.z;
          ag.browseHeading = chosen.faceHeading;
          continue;
        }
      }

      // At a validated strip endpoint, some walkers continue onto a connected sidewalk.
      if (ag.journeyDestinationZoneIndex === ag.zoneIndex) ag.journeyDestinationZoneIndex = -1;
      const journey = choosePedestrianJourneyConnection(
        zone,
        zones,
        ag.waypointIndex,
        ag.pattern,
        ag.journeyDestinationZoneIndex,
        nextAgentRand(ag),
      );
      const connector = journey?.connection
        ?? choosePedestrianDestinationConnection(zone, zones, ag.waypointIndex, ag.pattern, nextAgentRand(ag));
      if (connector) {
        ag.journeyDestinationZoneIndex = journey?.destinationZoneIndex ?? connector.toZoneIndex;
        ag.transferZoneIndex = connector.toZoneIndex;
        ag.transferWaypointIndex = connector.toWaypointIndex;
        ag.transferJunctionId = connector.crossingJunctionId ?? '';
        ag.transferCrossingStarted = false;
        ag.actionState = 'walking';
        ag.isMoving = false;
        continue;
      }

      // Advance to next waypoint along sidewalk (pause briefly at endpoints)
      const wpCount = zone.waypoints.length;
      if (zone.loop) {
        ag.waypointIndex = (ag.waypointIndex + ag.travelDir + wpCount) % wpCount;
      } else {
        const nextIdx = ag.waypointIndex + ag.travelDir;
        if (nextIdx >= wpCount || nextIdx < 0) {
          ag.travelDir = (ag.travelDir === 1 ? -1 : 1) as 1 | -1;
          ag.waypointIndex = Math.max(0, Math.min(wpCount - 1, ag.waypointIndex + ag.travelDir));
          // Natural pause at the end of a block before turning back
          ag.actionState = 'waiting';
          ag.stateTimer = 0.55 + nextAgentRand(ag) * 0.95;
          ag.isMoving = false;
          continue;
        }
        ag.waypointIndex = nextIdx;
      }
      continue;
    }

    // Gentle local separation from other active pedestrians on the same sidewalk
    let sepX = 0;
    let sepZ = 0;
    for (let j = 0; j < pool.length; j++) {
      if (j === i) continue;
      const other = pool[j];
      if (!other.active) continue;
      const odx = ag.x - other.x;
      const odz = ag.z - other.z;
      const oDistSq = odx * odx + odz * odz;
      if (oDistSq > 1e-4 && oDistSq < 1.6 * 1.6) {
        const oDist = Math.sqrt(oDistSq);
        const push = (1.6 - oDist) * 0.65;
        sepX += (odx / oDist) * push;
        sepZ += (odz / oDist) * push;
      }
    }

    const dirX = moveX / distToGoal;
    const dirZ = moveZ / distToGoal;
    // Project separation mostly along sidewalk normal so walkers don't drift into tarmac
    const normalDot = sepX * zone.safeNormalX + sepZ * zone.safeNormalZ;
    const stepLen = Math.min(distToGoal, ag.walkSpeed * dt);
    const vx = dirX * ag.walkSpeed + zone.safeNormalX * normalDot * 0.55;
    const vz = dirZ * ag.walkSpeed + zone.safeNormalZ * normalDot * 0.55;
    const vMag = Math.hypot(vx, vz) || 1;

    ag.x += (vx / vMag) * stepLen;
    ag.z += (vz / vMag) * stepLen;
    ag.isMoving = true;
    ag.stridePhase += dt * (ag.walkSpeed * 3.15);

    const desiredHeading = Math.atan2(-(vx / vMag), -(vz / vMag));
    ag.heading += shortestAngleDelta(desiredHeading, ag.heading) * Math.min(1, dt * 8.5);
  }
}

export function getBusinessPedestrianStats(
  pool: ReadonlyArray<BusinessPedestrianAgent>,
  zones: ReadonlyArray<BusinessSidewalkZone>,
  targetCount: number,
): BusinessPedestrianStats {
  let activeCount = 0;
  let walkingCount = 0;
  let browsingCount = 0;
  let waitingCount = 0;
  let reactingCount = 0;
  let steppingAsideCount = 0;
  let headTurningCount = 0;

  for (let i = 0; i < pool.length; i++) {
    const ag = pool[i];
    if (!ag.active) continue;
    activeCount++;
    if (ag.actionState === 'walking') walkingCount++;
    else if (ag.actionState === 'browsing') browsingCount++;
    else if (ag.actionState === 'waiting') waitingCount++;
    else if (ag.actionState === 'reacting') reactingCount++;
    else if (ag.actionState === 'steppingAside') steppingAsideCount++;

    if (ag.reactionKind !== 'none' || Math.abs(ag.headLookYaw) > 0.04) {
      headTurningCount++;
    }
  }

  let totalBrowseStops = 0;
  for (let i = 0; i < zones.length; i++) {
    totalBrowseStops += zones[i].browseStops.length;
  }

  return {
    zoneCount: zones.length,
    totalBrowseStops,
    activeCount,
    targetCount,
    walkingCount,
    browsingCount,
    waitingCount,
    reactingCount,
    steppingAsideCount,
    headTurningCount,
  };
}
