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
import {
  PEDESTRIAN_CONFIG,
  resolveDailyPeriodFromHour,
  type PedestrianAnimStyle,
  type PedestrianChaosEvent,
  type PedestrianDailyState,
  type PedestrianDestinationTag,
  type PedestrianGaitArchetype,
  type PedestrianPersonality,
  type PedestrianRoleKind,
} from './pedestrianConfig';
import {
  computePedestrianRvoVelocity,
  evaluateCrossingVehicleSafety,
  findNearestNavNode,
  findPedestrianNavPath,
  resolvePedestrianStaticCollisions,
  type PedestrianNavGraph,
  type RvoNeighborProbe,
} from './pedestrianNavGraph';
import { DamageableEntity } from './damage/damageable';
import {
  createRagdollState,
  launchRagdollFromImpact,
  stepRagdollPhysics,
  type RagdollActorState,
} from './damage/ragdollController';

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
  dailyState: PedestrianDailyState;
  x: number;
  z: number;
  vx: number;
  vz: number;
  currentSpeed: number;
  targetSpeed: number;
  heading: number;
  turnLean: number;
  waypointIndex: number;
  travelDir: 1 | -1;
  walkSpeed: number;
  jogSpeed: number;
  runSpeed: number;
  gaitArchetype: PedestrianGaitArchetype;
  animStyle: PedestrianAnimStyle;
  statureScale: number;
  roleKind: PedestrianRoleKind;
  hasHeadBasket: boolean;
  destinationTag: PedestrianDestinationTag;
  destinationLabel: string;
  personality: PedestrianPersonality;
  fear: number;
  groupId: number;
  leaderAgentId: number;
  chatPartnerId: number;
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
  headLookPitch: number;
  reactionTimer: number;
  reactionCooldown: number;
  rngState: number;
  transferZoneIndex: number;
  transferWaypointIndex: number;
  transferJunctionId: string;
  /** Once the kerb is left, finish the crossing even if the signal changes. */
  transferCrossingStarted: boolean;
  journeyDestinationZoneIndex: number;
  navPath: number[];
  navPathCursor: number;
  navGoalNodeId: number;
  kerbLookTimer: number;
  kerbLookPhase: number;
  stuckTimer: number;
  lastProgressX: number;
  lastProgressZ: number;
  rerouteCount: number;
  damageable: DamageableEntity;
  ragdoll: RagdollActorState;
  injuryLimpTimer: number;
  ragdollRecoverTimer: number;
  lastChaosId: string;
  chaosTargetX: number;
  chaosTargetZ: number;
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
  staticColliders?: ReadonlyArray<StaticCollider>;
  navGraph?: PedestrianNavGraph;
  clockHour?: number;
  chaosEvents?: ReadonlyArray<PedestrianChaosEvent>;
  elapsedSec?: number;
  anchorPoints?: ReadonlyArray<{ x: number; z: number }>;
  frameIndex?: number;
  enableStaggeredLod?: boolean;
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
    // Keep the raised sidewalk strips clear of the central junction apron.
    Math.abs(z - 260) > 21.5;
  const onCapitalSignalCrosswalk =
    allowCoreMarketPavement && Math.abs(z - 260) < 2.8 && absX < 14;

  if (!onOldTownPavement && !onEastbankPromenade && !onCapitalSignalCrosswalk) {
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
      { x: -11.4, z: 260 },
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
      { x: 11.4, z: 260 },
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
  const base = PEDESTRIAN_CONFIG.performance.maxActiveByPreset[graphicsPreset] ?? 30;
  const timeScale = timeOfDay === 'night' ? 0.65 : timeOfDay === 'dawn' ? 0.92 : 1.0;
  return Math.min(poolSize, Math.max(4, Math.round(base * timeScale)));
}

function pickGaitArchetype(idx: number): PedestrianGaitArchetype {
  const mod = idx % 10;
  if (mod === 3 || mod === 8) return 'hurried';
  if (mod === 5) return 'elderly';
  if (mod === 9) return 'child';
  return 'relaxed';
}

function pickRoleKind(idx: number): PedestrianRoleKind {
  const roles: PedestrianRoleKind[] = [
    'commuter',
    'shopper',
    'carrier',
    'worker',
    'commuter',
    'vendor',
    'shopper',
    'student',
  ];
  return roles[idx % roles.length];
}

export function createBusinessPedestrianPool(
  poolSize = 44,
  seed = 2063,
): BusinessPedestrianAgent[] {
  const pool: BusinessPedestrianAgent[] = [];
  const pMin = PEDESTRIAN_CONFIG.personality.patienceRange[0];
  const pSpan = PEDESTRIAN_CONFIG.personality.patienceRange[1] - pMin;
  const cMin = PEDESTRIAN_CONFIG.personality.cautionRange[0];
  const cSpan = PEDESTRIAN_CONFIG.personality.cautionRange[1] - cMin;
  const cuMin = PEDESTRIAN_CONFIG.personality.curiosityRange[0];
  const cuSpan = PEDESTRIAN_CONFIG.personality.curiosityRange[1] - cuMin;

  for (let i = 0; i < poolSize; i++) {
    let rngState = (seed + i * 7919) >>> 0 || 1;
    const draw = () => {
      rngState = (1664525 * rngState + 1013904223) >>> 0;
      return rngState / 0xffffffff;
    };
    const gaitArchetype = pickGaitArchetype(i);
    const gaitProfile = PEDESTRIAN_CONFIG.gaitArchetypes[gaitArchetype];
    const roleKind = gaitArchetype === 'child' ? 'student' : pickRoleKind(i);
    const baseWalk =
      PEDESTRIAN_CONFIG.speeds.walkMinMs +
      draw() * (PEDESTRIAN_CONFIG.speeds.walkMaxMs - PEDESTRIAN_CONFIG.speeds.walkMinMs);
    const baseJog =
      PEDESTRIAN_CONFIG.speeds.jogMinMs +
      draw() * (PEDESTRIAN_CONFIG.speeds.jogMaxMs - PEDESTRIAN_CONFIG.speeds.jogMinMs);
    const baseRun =
      PEDESTRIAN_CONFIG.speeds.runMinMs +
      draw() * (PEDESTRIAN_CONFIG.speeds.runMaxMs - PEDESTRIAN_CONFIG.speeds.runMinMs);
    const hasHeadBasket = roleKind === 'carrier' && gaitArchetype !== 'child';

    pool.push({
      id: i,
      active: false,
      zoneId: '',
      zoneIndex: -1,
      pattern: 'sidewalkStroll',
      actionState: 'walking',
      dailyState: 'walking',
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      currentSpeed: 0,
      targetSpeed: 0,
      heading: 0,
      turnLean: 0,
      waypointIndex: 0,
      travelDir: i % 2 === 0 ? 1 : -1,
      walkSpeed: baseWalk * gaitProfile.speedScale,
      jogSpeed: baseJog * gaitProfile.speedScale,
      runSpeed: baseRun * gaitProfile.maxSpeedMultiplier,
      gaitArchetype,
      animStyle: hasHeadBasket
        ? 'carryHead'
        : gaitArchetype === 'elderly'
          ? 'elderly'
          : gaitArchetype === 'child'
            ? 'child'
            : 'normal',
      statureScale: gaitProfile.stature,
      roleKind,
      hasHeadBasket,
      destinationTag: 'market',
      destinationLabel: '',
      personality: {
        patience: pMin + draw() * pSpan,
        caution: cMin + draw() * cSpan,
        curiosity: cuMin + draw() * cuSpan,
      },
      fear: 0,
      groupId: i % 6 === 0 && i + 1 < poolSize ? Math.floor(i / 6) + 1 : i > 0 && (i - 1) % 6 === 0 ? Math.floor((i - 1) / 6) + 1 : 0,
      leaderAgentId: i > 0 && (i - 1) % 6 === 0 ? i - 1 : -1,
      chatPartnerId: -1,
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
      headLookPitch: 0,
      reactionTimer: 0,
      reactionCooldown: 0,
      rngState,
      transferZoneIndex: -1,
      transferWaypointIndex: -1,
      transferJunctionId: '',
      transferCrossingStarted: false,
      journeyDestinationZoneIndex: -1,
      navPath: [],
      navPathCursor: 0,
      navGoalNodeId: -1,
      kerbLookTimer: 0,
      kerbLookPhase: 0,
      stuckTimer: 0,
      lastProgressX: 0,
      lastProgressZ: 0,
      rerouteCount: 0,
      damageable: new DamageableEntity(`biz_ped_${i}`, 'person'),
      ragdoll: createRagdollState(),
      injuryLimpTimer: 0,
      ragdollRecoverTimer: 0,
      lastChaosId: '',
      chaosTargetX: 0,
      chaosTargetZ: 0,
    });
  }
  return pool;
}

// Pre-allocated scratch buffers so runtime rebalancing allocates zero objects
const _zoneScores: number[] = [];
const _zoneActiveCounts: number[] = [];
const _rankedZoneIndices: number[] = [];
const _rvoNeighborsScratch: RvoNeighborProbe[] = [];

function assignAgentToZone(
  agent: BusinessPedestrianAgent,
  zone: BusinessSidewalkZone,
  zoneIdx: number,
  patternRoll: number,
  waypointRoll: number,
  speedRoll: number,
  minDistFromAnchor: number,
  anchorPoints: ReadonlyArray<{ x: number; z: number }>,
): boolean {
  const wpCount = zone.waypoints.length;
  if (wpCount === 0) return false;

  const isFarEnoughFromAll = (px: number, pz: number): boolean => {
    if (minDistFromAnchor <= 0) return true;
    for (let a = 0; a < anchorPoints.length; a++) {
      if (Math.hypot(px - anchorPoints[a].x, pz - anchorPoints[a].z) < minDistFromAnchor) {
        return false;
      }
    }
    return true;
  };

  // Choose a starting waypoint respecting minDistFromAnchor when spawning mid-run
  let chosenWpIdx = Math.floor(waypointRoll * wpCount) % wpCount;
  if (minDistFromAnchor > 0) {
    let foundSafe = false;
    for (let attempt = 0; attempt < wpCount; attempt++) {
      const idx = (chosenWpIdx + attempt) % wpCount;
      const wp = zone.waypoints[idx];
      if (isFarEnoughFromAll(wp.x, wp.z)) {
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

  const gaitProfile = PEDESTRIAN_CONFIG.gaitArchetypes[agent.gaitArchetype];
  const baseWalk =
    PEDESTRIAN_CONFIG.speeds.walkMinMs +
    speedRoll * (PEDESTRIAN_CONFIG.speeds.walkMaxMs - PEDESTRIAN_CONFIG.speeds.walkMinMs);

  agent.active = true;
  agent.transferZoneIndex = -1;
  agent.transferWaypointIndex = -1;
  agent.transferJunctionId = '';
  agent.transferCrossingStarted = false;
  agent.journeyDestinationZoneIndex = -1;
  agent.navPath.length = 0;
  agent.navPathCursor = 0;
  agent.navGoalNodeId = -1;
  agent.kerbLookTimer = 0;
  agent.stuckTimer = 0;
  agent.rerouteCount = 0;
  agent.fear = 0;
  agent.chatPartnerId = -1;
  agent.injuryLimpTimer = 0;
  agent.ragdollRecoverTimer = 0;
  agent.ragdoll.active = false;
  agent.damageable.reset();
  agent.animStyle = agent.hasHeadBasket
    ? 'carryHead'
    : agent.gaitArchetype === 'elderly'
      ? 'elderly'
      : agent.gaitArchetype === 'child'
        ? 'child'
        : 'normal';

  agent.zoneId = zone.id;
  agent.zoneIndex = zoneIdx;
  agent.pattern = pattern;
  agent.travelDir = (chosenWpIdx === wpCount - 1 && !zone.loop) ? -1 : chosenWpIdx === 0 ? 1 : (agent.id % 2 === 0 ? 1 : -1);
  agent.waypointIndex = (chosenWpIdx + agent.travelDir + wpCount) % wpCount;
  agent.walkSpeed = (pattern === 'plazaMingle' ? baseWalk * 0.9 : baseWalk) * gaitProfile.speedScale;
  agent.stepAsideTimer = 0;
  agent.nearMissTriggered = false;
  agent.reactionKind = 'none';
  agent.headLookYaw = 0;
  agent.headLookPitch = 0;
  agent.turnLean = 0;
  agent.reactionTimer = 0;
  agent.reactionCooldown = 0;
  agent.lateralOffset = ((agent.id % 3) - 1) * 0.42;
  agent.x = startWp.x + zone.safeNormalX * agent.lateralOffset;
  agent.z = startWp.z + zone.safeNormalZ * agent.lateralOffset;
  agent.vx = 0;
  agent.vz = 0;
  agent.currentSpeed = 0;
  agent.targetSpeed = 0;
  agent.lastProgressX = agent.x;
  agent.lastProgressZ = agent.z;

  // Deterministic initial browse/chat/phone vs walking mix so plazas immediately look lived-in
  if (hasStops && (pattern === 'windowBrowse' || pattern === 'plazaMingle') && patternRoll < 0.34) {
    const stopIdx = agent.id % zone.browseStops.length;
    const stop = zone.browseStops[stopIdx];
    if (isFarEnoughFromAll(stop.x, stop.z)) {
      agent.x = stop.x;
      agent.z = stop.z;
      agent.lastProgressX = stop.x;
      agent.lastProgressZ = stop.z;
      agent.actionState = 'browsing';
      agent.dailyState = agent.roleKind === 'vendor' ? 'working' : 'shopping';
      agent.stateTimer = 1.6 + speedRoll * 3.0;
      agent.targetBrowseIndex = stopIdx;
      agent.browseStopX = stop.x;
      agent.browseStopZ = stop.z;
      agent.browseHeading = stop.faceHeading;
      agent.heading = stop.faceHeading;
      agent.destinationLabel = stop.label;
      agent.isMoving = false;
      return true;
    }
  }

  agent.actionState = 'walking';
  agent.dailyState = 'walking';
  agent.stateTimer = 0;
  agent.targetBrowseIndex = -1;
  agent.destinationLabel = zone.id;
  const nextWp = zone.waypoints[agent.waypointIndex];
  agent.heading = headingLookingAt(agent.x, agent.z, nextWp.x, nextWp.z);
  agent.isMoving = true;
  return true;
}

/**
 * Dynamically spawns, distributes, and recycles pedestrians across business sidewalk zones
 * near (playerX, playerZ) or all connected room anchor points without popping in front of players.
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
  anchorPoints?: ReadonlyArray<{ x: number; z: number }>,
): number {
  if (zones.length === 0 || pool.length === 0) return 0;

  const anchors: ReadonlyArray<{ x: number; z: number }> =
    anchorPoints && anchorPoints.length > 0 ? anchorPoints : [{ x: playerX, z: playerZ }];

  const targetActive = computeBusinessPedestrianBudget(graphicsPreset, timeOfDay, pool.length);
  const activeRadiusSq = 225 * 225;
  const despawnRadiusSq = 250 * 250;

  _zoneScores.length = zones.length;
  _zoneActiveCounts.length = zones.length;
  _rankedZoneIndices.length = 0;

  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    let minDistSq = Infinity;
    for (let a = 0; a < anchors.length; a++) {
      const dx = z.centerX - anchors[a].x;
      const dz = z.centerZ - anchors[a].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDistSq) minDistSq = dSq;
    }
    _zoneActiveCounts[zi] = 0;
    const inRangeBoost = minDistSq <= activeRadiusSq ? 1.0 : 0.04;
    _zoneScores[zi] = (z.densityWeight * inRangeBoost) / (1 + minDistSq / (90 * 90));
    if (minDistSq <= activeRadiusSq) {
      _rankedZoneIndices.push(zi);
    }
  }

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
      // Keep child/friend follower on the same initial zone as its leader when paired
      const pickSlot =
        ag.leaderAgentId >= 0 && pool[ag.leaderAgentId]?.active
          ? Math.max(0, _rankedZoneIndices.indexOf(pool[ag.leaderAgentId].zoneIndex))
          : i % Math.min(_rankedZoneIndices.length, 10);
      const zi = _rankedZoneIndices[pickSlot] ?? _rankedZoneIndices[0];
      assignAgentToZone(
        ag,
        zones[zi],
        zi,
        rng(),
        rng(),
        rng(),
        0,
        anchors,
      );
      _zoneActiveCounts[zi]++;
    }
    return targetActive;
  }

  let activeCount = 0;
  for (let i = 0; i < pool.length; i++) {
    const ag = pool[i];
    if (!ag.active) continue;
    let minDSq = Infinity;
    for (let a = 0; a < anchors.length; a++) {
      const dx = ag.x - anchors[a].x;
      const dz = ag.z - anchors[a].z;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDSq) minDSq = dSq;
    }
    if ((minDSq > despawnRadiusSq && ag.dailyState !== 'ragdoll') || activeCount >= targetActive) {
      ag.active = false;
      ag.isMoving = false;
      continue;
    }
    activeCount++;
    if (ag.zoneIndex >= 0 && ag.zoneIndex < _zoneActiveCounts.length) {
      _zoneActiveCounts[ag.zoneIndex]++;
    }
  }

  const candidateCap = Math.min(_rankedZoneIndices.length, 12);
  for (let i = 0; i < pool.length && activeCount < targetActive; i++) {
    const ag = pool[i];
    if (ag.active) continue;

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
      anchors,
    );
    if (!spawned) {
      for (let r = 0; r < candidateCap; r++) {
        const zi = _rankedZoneIndices[r];
        if (zi === bestZi) continue;
        if (assignAgentToZone(ag, zones[zi], zi, rng(), rng(), rng(), 26, anchors)) {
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
 * Applies a unified vehicle impact onto a pooled business pedestrian:
 * feeds CrashDamageCoordinator's DamageableEntity formula, launches 3D ragdoll if severe,
 * or transitions into an injured limp / startled yield without instant position teleportation.
 */
export function triggerBusinessPedestrianImpact(
  ag: BusinessPedestrianAgent,
  impactSpeedMs: number,
  awayX: number,
  awayZ: number,
): { knockedDown: boolean; damageDealt: number; lethal: boolean } {
  const safeLen = Math.hypot(awayX, awayZ) || 1;
  const nx = awayX / safeLen;
  const nz = awayZ / safeLen;
  const res = ag.damageable.takeImpact({
    impactSpeedMs,
    normal: { x: nx, y: 0, z: nz },
    point: { x: ag.x, y: groundHeightAt(ag.x, ag.z), z: ag.z },
    source: 'vehicleCollision',
  });

  ag.fear = 1.0;
  ag.reactionKind = 'startled';
  ag.reactionTimer = 2.0;
  ag.reactionCooldown = 5.0;
  ag.stepAsideTimer = 4.5;

  const hpRatio = ag.damageable.health / Math.max(1, ag.damageable.maxHealth);
  if (impactSpeedMs >= 4.2 || res.appliedDamage >= 18 || ag.damageable.isDestroyed) {
    const launchSpeed = Math.min(18, Math.max(3.5, impactSpeedMs * 0.68));
    launchRagdollFromImpact(
      ag.ragdoll,
      ag.x,
      groundHeightAt(ag.x, ag.z),
      ag.z,
      Math.atan2(-nx, -nz),
      nx * launchSpeed,
      Math.min(6.5, 1.8 + impactSpeedMs * 0.25),
      nz * launchSpeed,
      0,
    );
    const pedUpVy = Math.min(7.5, 2.0 + impactSpeedMs * 0.28);
    ag.ragdoll.vy = Math.min(ag.ragdoll.vy, pedUpVy);
    ag.ragdoll.fallState.vy = ag.ragdoll.vy;
    ag.dailyState = 'ragdoll';
    ag.actionState = 'reacting';
    ag.ragdollRecoverTimer = 0;
    ag.vx = 0;
    ag.vz = 0;
    ag.currentSpeed = 0;
    ag.isMoving = false;
    return { knockedDown: true, damageDealt: res.appliedDamage, lethal: ag.damageable.isDestroyed };
  }

  if (hpRatio <= PEDESTRIAN_CONFIG.damage.limpHealthRatio) {
    ag.dailyState = 'limping';
    ag.injuryLimpTimer = PEDESTRIAN_CONFIG.damage.limpDurationSec;
    ag.animStyle = 'limp';
  } else {
    ag.dailyState = 'fleeing';
  }
  ag.vx = nx * ag.runSpeed;
  ag.vz = nz * ag.runSpeed;
  return { knockedDown: false, damageDealt: res.appliedDamage, lethal: false };
}

function advanceVelocityAndPose(
  ag: BusinessPedestrianAgent,
  desiredVx: number,
  desiredVz: number,
  dt: number,
  emergency: boolean,
  staticColliders: ReadonlyArray<StaticCollider>,
  desiredHeadingOverride?: number,
): void {
  const desiredSpeed = Math.hypot(desiredVx, desiredVz);
  const accel = emergency
    ? PEDESTRIAN_CONFIG.locomotion.emergencyDecelMs2
    : desiredSpeed >= ag.currentSpeed
      ? PEDESTRIAN_CONFIG.locomotion.accelRateMs2
      : PEDESTRIAN_CONFIG.locomotion.decelRateMs2;

  const dvx = desiredVx - ag.vx;
  const dvz = desiredVz - ag.vz;
  const dvMag = Math.hypot(dvx, dvz);
  const maxStepV = accel * dt;
  if (dvMag <= maxStepV) {
    ag.vx = desiredVx;
    ag.vz = desiredVz;
  } else if (dvMag > 1e-5) {
    ag.vx += (dvx / dvMag) * maxStepV;
    ag.vz += (dvz / dvMag) * maxStepV;
  }

  ag.currentSpeed = Math.hypot(ag.vx, ag.vz);
  ag.targetSpeed = desiredSpeed;

  const nextX = ag.x + ag.vx * dt;
  const nextZ = ag.z + ag.vz * dt;
  if (staticColliders.length > 0) {
    const resolved = resolvePedestrianStaticCollisions(
      nextX,
      nextZ,
      staticColliders,
      PEDESTRIAN_CONFIG.navigation.personalRadiusM,
    );
    ag.x = resolved.x;
    ag.z = resolved.z;
    if (resolved.collided) {
      ag.vx *= 0.55;
      ag.vz *= 0.55;
      ag.currentSpeed = Math.hypot(ag.vx, ag.vz);
    }
  } else {
    ag.x = nextX;
    ag.z = nextZ;
  }

  // Smooth limited angular turn rate & slight turn lean (never snap instantly!)
  const moving = ag.currentSpeed > 0.14;
  ag.isMoving = moving;
  let targetHeading = ag.heading;
  if (moving) {
    targetHeading = Math.atan2(-ag.vx, -ag.vz);
    ag.stridePhase += ag.currentSpeed * dt * 2.35;
  } else if (desiredHeadingOverride !== undefined) {
    targetHeading = desiredHeadingOverride;
  }

  const angleDiff = shortestAngleDelta(targetHeading, ag.heading);
  const maxTurn = PEDESTRIAN_CONFIG.locomotion.maxTurnRateRadSec * dt;
  const appliedTurn = Math.max(-maxTurn, Math.min(maxTurn, angleDiff));
  ag.heading += appliedTurn;

  const targetLean = moving
    ? Math.max(
        -PEDESTRIAN_CONFIG.locomotion.maxTurnLeanRad,
        Math.min(PEDESTRIAN_CONFIG.locomotion.maxTurnLeanRad, (appliedTurn / Math.max(0.004, dt)) * PEDESTRIAN_CONFIG.locomotion.turnLeanGain * 0.25),
      )
    : 0;
  ag.turnLean += (targetLean - ag.turnLean) * Math.min(1, dt * 8.0);
}

function chooseTripGoalNode(
  ag: BusinessPedestrianAgent,
  graph: PedestrianNavGraph,
  clockHour: number,
  startNodeId: number,
): number {
  const period = resolveDailyPeriodFromHour(clockHour);
  const profile = PEDESTRIAN_CONFIG.dailyLife.timePeriodProfiles[period];
  const roll = nextAgentRand(ag);
  const startComp = graph.componentIds?.[startNodeId] ?? 0;

  let desiredTag: PedestrianDestinationTag = 'market';
  if (ag.roleKind === 'commuter' || ag.roleKind === 'student') {
    if (roll < profile.commuteWeight) desiredTag = nextAgentRand(ag) < 0.5 ? 'shuttleStop' : 'workplace';
    else if (roll < profile.commuteWeight + profile.marketWeight) desiredTag = 'shop';
    else if (roll < profile.commuteWeight + profile.marketWeight + profile.leisureWeight) desiredTag = 'bench';
    else desiredTag = 'home';
  } else if (ag.roleKind === 'shopper' || ag.roleKind === 'carrier') {
    if (roll < profile.marketWeight + 0.25) desiredTag = nextAgentRand(ag) < 0.65 ? 'market' : 'shop';
    else if (roll < 0.82) desiredTag = 'shuttleStop';
    else desiredTag = 'bench';
  } else if (ag.roleKind === 'vendor') {
    desiredTag = roll < 0.72 ? 'market' : 'bench';
  } else {
    desiredTag = roll < profile.commuteWeight ? 'workplace' : roll < 0.72 ? 'shop' : 'home';
  }

  const bucket = graph.tagBuckets[desiredTag];
  if (bucket && bucket.length > 0) {
    const startIdx = Math.floor(nextAgentRand(ag) * bucket.length);
    for (let k = 0; k < bucket.length; k++) {
      const candidateId = bucket[(startIdx + k) % bucket.length];
      if ((graph.componentIds?.[candidateId] ?? 0) !== startComp) continue;
      const n = graph.nodes[candidateId];
      const d = Math.hypot(n.x - ag.x, n.z - ag.z);
      if (d >= 16 && d <= 260) return candidateId;
    }
  }
  if (graph.nodes.length > 0) {
    const startIdx = Math.floor(nextAgentRand(ag) * graph.nodes.length);
    for (let k = 0; k < graph.nodes.length; k++) {
      const cid = (startIdx + k) % graph.nodes.length;
      if (cid === startNodeId) continue;
      if ((graph.componentIds?.[cid] ?? 0) === startComp) {
        const n = graph.nodes[cid];
        const d = Math.hypot(n.x - ag.x, n.z - ag.z);
        if (d >= 12) return cid;
      }
    }
  }
  return -1;
}

/**
 * Steps sidewalk strolling, A* navgraph trips, 2D RVO avoidance, daily life states,
 * vehicle/chaos reactions, and ragdoll recovery with deterministic PRNG and zero per-frame allocations.
 */
export function stepBusinessPedestrians(
  pool: BusinessPedestrianAgent[],
  zones: ReadonlyArray<BusinessSidewalkZone>,
  ctx: PedestrianStepContext,
): void {
  const dt = Math.min(0.05, Math.max(0.001, ctx.dt));
  const vehicles = ctx.nearbyVehicles;
  const vehicleCount = vehicles ? vehicles.length : 0;
  const staticColliders = ctx.staticColliders ?? [];
  const navGraph = ctx.navGraph;
  const clockHour = ctx.clockHour ?? 12.5;
  const chaosEvents = ctx.chaosEvents;

  let playerProbeHeading = ctx.playerHeading;
  if (playerProbeHeading === undefined && vehicles) {
    for (let v = 0; v < vehicleCount; v++) {
      if (vehicles[v].id === 'player') {
        playerProbeHeading = vehicles[v].heading;
        break;
      }
    }
  }
  const playerVx = ctx.playerInVehicle && playerProbeHeading !== undefined
    ? -Math.sin(playerProbeHeading) * ctx.playerSpeed
    : 0;
  const playerVz = ctx.playerInVehicle && playerProbeHeading !== undefined
    ? -Math.cos(playerProbeHeading) * ctx.playerSpeed
    : 0;
  const playerVehicleProbe = ctx.playerInVehicle
    ? { x: ctx.playerX, z: ctx.playerZ, vx: playerVx, vz: playerVz, radius: 1.55 }
    : null;

  // Snapshot active neighbors once per tick into pre-allocated scratch array for RVO
  _rvoNeighborsScratch.length = pool.length;
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    _rvoNeighborsScratch[i] = {
      x: p.x,
      z: p.z,
      vx: p.active ? p.vx : 0,
      vz: p.active ? p.vz : 0,
      radius: p.active ? PEDESTRIAN_CONFIG.navigation.personalRadiusM : 0,
    };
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
    ag.fear = Math.max(0, ag.fear - PEDESTRIAN_CONFIG.reactions.fearDecayPerSec * dt);
    if (ag.injuryLimpTimer > 0) {
      ag.injuryLimpTimer = Math.max(0, ag.injuryLimpTimer - dt);
      if (ag.injuryLimpTimer <= 0 && ag.dailyState === 'limping') {
        ag.dailyState = 'walking';
        ag.animStyle = ag.hasHeadBasket
          ? 'carryHead'
          : ag.gaitArchetype === 'elderly'
            ? 'elderly'
            : ag.gaitArchetype === 'child'
              ? 'child'
              : 'normal';
      }
    }

    // 0. Active ragdoll physics & settle -> injured / limp recovery
    if (ag.dailyState === 'ragdoll' && ag.ragdoll.active) {
      const res = stepRagdollPhysics(ag.ragdoll, ag.damageable, dt, (rx, rz) => groundHeightAt(rx, rz));
      ag.x = ag.ragdoll.x;
      ag.z = ag.ragdoll.z;
      ag.isMoving = false;
      if (res.settled || res.hitKillZone) {
        ag.ragdollRecoverTimer += dt;
        const hpRatio = ag.damageable.health / Math.max(1, ag.damageable.maxHealth);
        if (ag.ragdollRecoverTimer >= PEDESTRIAN_CONFIG.damage.ragdollRecoverWaitSec) {
          if (hpRatio <= PEDESTRIAN_CONFIG.damage.downedHealthRatio || ag.damageable.isDestroyed) {
            ag.dailyState = 'injured';
            ag.actionState = 'reacting';
            ag.ragdoll.active = true;
          } else {
            ag.ragdoll.active = false;
            ag.dailyState = 'limping';
            ag.actionState = 'walking';
            ag.injuryLimpTimer = PEDESTRIAN_CONFIG.damage.limpDurationSec;
            ag.animStyle = 'limp';
          }
        }
      }
      continue;
    }

    if (ag.dailyState === 'injured') {
      ag.isMoving = false;
      ag.vx = 0;
      ag.vz = 0;
      ag.currentSpeed = 0;
      continue;
    }

    // Optional distance-based staggered LOD cadence when frameIndex is supplied
    if (ctx.enableStaggeredLod && ctx.frameIndex !== undefined) {
      let minAnchorDist = Math.hypot(ag.x - ctx.playerX, ag.z - ctx.playerZ);
      if (ctx.anchorPoints && ctx.anchorPoints.length > 0) {
        minAnchorDist = Infinity;
        for (let a = 0; a < ctx.anchorPoints.length; a++) {
          const d = Math.hypot(ag.x - ctx.anchorPoints[a].x, ag.z - ctx.anchorPoints[a].z);
          if (d < minAnchorDist) minAnchorDist = d;
        }
      }
      if (minAnchorDist > PEDESTRIAN_CONFIG.performance.lodMidDistM && (ctx.frameIndex + ag.id) % PEDESTRIAN_CONFIG.performance.farUpdateDivider !== 0) {
        ag.x += ag.vx * dt;
        ag.z += ag.vz * dt;
        if (ag.currentSpeed > 0.14) ag.stridePhase += ag.currentSpeed * dt * 2.35;
        continue;
      }
    }

    // 1. Evaluate active chaos events (gunfire, explosions, sirens, crashes, ped hits)
    if (chaosEvents && chaosEvents.length > 0) {
      for (let cIdx = 0; cIdx < chaosEvents.length; cIdx++) {
        const ev = chaosEvents[cIdx];
        const cdx = ag.x - ev.x;
        const cdz = ag.z - ev.z;
        const cDist = Math.hypot(cdx, cdz);
        if (cDist > ev.radius) continue;
        const prox = 1 - cDist / Math.max(1, ev.radius);
        const fearSpike = ev.intensity * prox * (0.55 + ag.personality.caution * 0.65);
        if (ev.id !== ag.lastChaosId || fearSpike > ag.fear) {
          ag.lastChaosId = ev.id;
          ag.fear = Math.min(1, Math.max(ag.fear, fearSpike));
          ag.chaosTargetX = ev.x;
          ag.chaosTargetZ = ev.z;
          if ((ev.kind === 'gunfire' || ev.kind === 'explosion') && ag.fear >= PEDESTRIAN_CONFIG.reactions.coverFearThreshold && staticColliders.length > 0) {
            ag.dailyState = 'takingCover';
            ag.actionState = 'reacting';
            ag.stateTimer = 3.2 + ag.personality.caution * 2.5;
            ag.reactionKind = 'startled';
            ag.animStyle = 'crouchCover';
          } else if (ag.fear >= PEDESTRIAN_CONFIG.reactions.fleeFearThreshold) {
            ag.dailyState = 'fleeing';
            ag.actionState = 'steppingAside';
            ag.stepAsideTimer = Math.max(ag.stepAsideTimer, 3.2 + ag.personality.caution * 2.2);
            ag.reactionKind = 'startled';
            ag.reactionTimer = 1.2;
          } else if (
            (ev.kind === 'crash' || ev.kind === 'siren' || ev.kind === 'pedestrianHit') &&
            ag.personality.curiosity >= PEDESTRIAN_CONFIG.reactions.recordCuriosityThreshold &&
            cDist > 7 &&
            cDist < 32
          ) {
            ag.dailyState = 'recording';
            ag.actionState = 'reacting';
            ag.reactionKind = 'pauseWatch';
            ag.reactionTimer = 3.2;
            ag.animStyle = 'filmPhone';
          }
        }
      }
    }

    // 2. Scan player & nearby vehicles for focus gaze, approaching danger & near-miss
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
      const senseRadius = isSiren
        ? PEDESTRIAN_CONFIG.reactions.sirenDetectRadiusM
        : PEDESTRIAN_CONFIG.reactions.vehicleDetectRadiusM;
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
        const senseRadius = isSiren
          ? PEDESTRIAN_CONFIG.reactions.sirenDetectRadiusM
          : PEDESTRIAN_CONFIG.reactions.vehicleDetectRadiusM;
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

    // Player on-foot proximity glance & polite sidewalk step-aside
    const playerDist = Math.hypot(ctx.playerX - ag.x, ctx.playerZ - ag.z);
    if (!ctx.playerInVehicle && playerDist < PEDESTRIAN_CONFIG.reactions.playerProximityGlanceM) {
      hasFocusVehicle = true;
      focusX = ctx.playerX;
      focusZ = ctx.playerZ;
      focusDist = playerDist;
      focusAbsSpeed = Math.abs(ctx.playerSpeed);
      focusApproaching = focusAbsSpeed > 0.5;
      focusIsPlayer = true;
    }

    const playerSpeedAbs = Math.abs(ctx.playerSpeed);
    if (ctx.canTriggerNearMiss && ctx.playerInVehicle && ag.stepAsideTimer <= 0) {
      if (playerDist < 1.85) {
        ag.stepAsideTimer = 4.2;
        ag.actionState = 'steppingAside';
        ag.dailyState = 'fleeing';
        ag.reactionKind = 'startled';
        ag.reactionTimer = 1.6;
        ag.reactionCooldown = 4.8;
        ag.fear = Math.max(ag.fear, 0.78);
        ag.nearMissTriggered = true;
        // Propel cleanly aside instead of warping x/z instantaneously
        ag.vx = zone.safeNormalX * ag.runSpeed;
        ag.vz = zone.safeNormalZ * ag.runSpeed;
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
      focusDist < 5.5 &&
      focusAbsSpeed > 3.5 &&
      focusApproaching
    ) {
      ag.stepAsideTimer = 1.85;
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
        (focusSiren && focusDist < 17.0 && (focusApproaching || focusDist < 10.0)) ||
        (focusAbsSpeed > 5.0 && focusDist < 12.2 && focusApproaching) ||
        (focusIsPlayer && focusDist < 7.2 && focusAbsSpeed <= 5.0);
      if (shouldPauseWatch) {
        ag.actionState = 'reacting';
        ag.reactionKind = 'pauseWatch';
        ag.reactionTimer = focusSiren ? 2.1 : 1.45;
        ag.reactionCooldown = 4.6;
        if (focusSiren && ag.personality.curiosity > 0.65 && ag.fear < 0.45) {
          ag.dailyState = 'recording';
          ag.animStyle = 'filmPhone';
          ag.chaosTargetX = focusX;
          ag.chaosTargetZ = focusZ;
        }
      }
    }

    // Track gaze smoothly toward focus POI / vehicle or forward
    if (ag.dailyState === 'recording') {
      const lookHeading = headingLookingAt(ag.x, ag.z, ag.chaosTargetX, ag.chaosTargetZ);
      const rawDelta = shortestAngleDelta(lookHeading, ag.heading);
      ag.headLookYaw += (Math.max(-1.05, Math.min(1.05, rawDelta)) - ag.headLookYaw) * Math.min(1, dt * 8.5);
      ag.headLookPitch += (-0.08 - ag.headLookPitch) * Math.min(1, dt * 6);
    } else if (hasFocusVehicle) {
      const lookHeading = headingLookingAt(ag.x, ag.z, focusX, focusZ);
      const rawDelta = shortestAngleDelta(lookHeading, ag.heading);
      const targetYaw = Math.max(-1.05, Math.min(1.05, rawDelta));
      ag.headLookYaw += (targetYaw - ag.headLookYaw) * Math.min(1, dt * 8.5);
      ag.headLookPitch += (-0.04 - ag.headLookPitch) * Math.min(1, dt * 6);
      if (ag.stepAsideTimer <= 0 && ag.actionState !== 'reacting') {
        ag.reactionKind = 'headTurn';
      }
    } else if (ag.kerbLookTimer > 0) {
      ag.kerbLookPhase += dt * 4.8;
      const scanYaw = Math.sin(ag.kerbLookPhase) * 0.78;
      ag.headLookYaw += (scanYaw - ag.headLookYaw) * Math.min(1, dt * 9.0);
    } else {
      ag.headLookYaw += (0 - ag.headLookYaw) * Math.min(1, dt * 6.0);
      ag.headLookPitch += (0 - ag.headLookPitch) * Math.min(1, dt * 6.0);
      if (Math.abs(ag.headLookYaw) < 0.015) ag.headLookYaw = 0;
      if (ag.stepAsideTimer <= 0 && ag.actionState !== 'reacting') {
        ag.reactionKind = 'none';
      }
    }

    // 3. Chaos Taking Cover
    if (ag.dailyState === 'takingCover') {
      ag.stateTimer -= dt;
      ag.animStyle = 'crouchCover';
      advanceVelocityAndPose(
        ag,
        0,
        0,
        dt,
        true,
        staticColliders,
        headingLookingAt(ag.x, ag.z, ag.chaosTargetX, ag.chaosTargetZ),
      );
      if (ag.stateTimer <= 0 && ag.fear < 0.4) {
        ag.dailyState = 'walking';
        ag.actionState = 'walking';
        ag.animStyle = ag.hasHeadBasket ? 'carryHead' : ag.gaitArchetype === 'elderly' ? 'elderly' : ag.gaitArchetype === 'child' ? 'child' : 'normal';
      }
      continue;
    }

    // 4. Fleeing / Stepping Aside cleanly with acceleration + collision safety
    if (ag.stepAsideTimer > 0 || ag.dailyState === 'fleeing') {
      ag.stepAsideTimer = Math.max(0, ag.stepAsideTimer - dt);
      if (ag.reactionTimer > 0) {
        ag.reactionTimer = Math.max(0, ag.reactionTimer - dt);
        if (ag.reactionKind === 'startled' && ag.reactionTimer <= 0) {
          ag.reactionKind = 'yieldSidewalk';
        }
      }
      const baseWp = zone.waypoints[Math.max(0, Math.min(zone.waypoints.length - 1, ag.waypointIndex))];
      let evadeTargetX = baseWp.x + zone.safeNormalX * 2.15;
      let evadeTargetZ = baseWp.z + zone.safeNormalZ * 2.15;
      if (ag.dailyState === 'fleeing' && ag.fear >= PEDESTRIAN_CONFIG.reactions.fleeFearThreshold) {
        const ax = ag.x - (hasFocusVehicle ? focusX : ag.chaosTargetX);
        const az = ag.z - (hasFocusVehicle ? focusZ : ag.chaosTargetZ);
        const aLen = Math.hypot(ax, az) || 1;
        evadeTargetX = ag.x + (ax / aLen) * 8.0 + zone.safeNormalX * 2.5;
        evadeTargetZ = ag.z + (az / aLen) * 8.0 + zone.safeNormalZ * 2.5;
      }
      const toSafeX = evadeTargetX - ag.x;
      const toSafeZ = evadeTargetZ - ag.z;
      const safeDist = Math.hypot(toSafeX, toSafeZ);
      const evadeSpeed = ag.fear >= PEDESTRIAN_CONFIG.reactions.fleeFearThreshold ? ag.runSpeed : ag.jogSpeed;

      if (safeDist > 0.35) {
        const prefVx = (toSafeX / safeDist) * evadeSpeed;
        const prefVz = (toSafeZ / safeDist) * evadeSpeed;
        const steered = staticColliders.length > 0 || vehicleCount > 0 || ctx.playerInVehicle
          ? computePedestrianRvoVelocity({
              x: ag.x,
              z: ag.z,
              vx: ag.vx,
              vz: ag.vz,
              prefVx,
              prefVz,
              maxSpeed: ag.runSpeed,
              personalRadius: PEDESTRIAN_CONFIG.navigation.personalRadiusM,
              allowCarriageway: ag.transferCrossingStarted,
              allowMarketPavement: zone.allowMarketPavement,
              safeNormalX: zone.safeNormalX,
              safeNormalZ: zone.safeNormalZ,
              neighbors: _rvoNeighborsScratch,
              selfIndex: i,
              vehicles,
              playerVehicle: playerVehicleProbe,
              staticColliders,
            })
          : { vx: prefVx, vz: prefVz, hazardStop: false };
        advanceVelocityAndPose(ag, steered.vx, steered.vz, dt, true, staticColliders);
      } else {
        const watchX = hasFocusVehicle ? focusX : ctx.playerX;
        const watchZ = hasFocusVehicle ? focusZ : ctx.playerZ;
        advanceVelocityAndPose(
          ag,
          0,
          0,
          dt,
          true,
          staticColliders,
          headingLookingAt(ag.x, ag.z, watchX, watchZ),
        );
      }
      if (ag.stepAsideTimer <= 0 && ag.fear < 0.35) {
        ag.actionState = 'walking';
        ag.dailyState = ag.injuryLimpTimer > 0 ? 'limping' : 'walking';
        ag.reactionKind = hasFocusVehicle ? 'headTurn' : 'none';
      }
      continue;
    }

    // 5. Reacting / Recording / Watching
    if (ag.actionState === 'reacting') {
      ag.reactionTimer -= dt;
      const watchX = ag.dailyState === 'recording' ? ag.chaosTargetX : hasFocusVehicle ? focusX : ag.x;
      const watchZ = ag.dailyState === 'recording' ? ag.chaosTargetZ : hasFocusVehicle ? focusZ : ag.z;
      advanceVelocityAndPose(
        ag,
        0,
        0,
        dt,
        false,
        staticColliders,
        headingLookingAt(ag.x, ag.z, watchX, watchZ),
      );
      if (ag.reactionTimer <= 0) {
        ag.reactionTimer = 0;
        ag.actionState = 'walking';
        ag.dailyState = ag.injuryLimpTimer > 0 ? 'limping' : 'walking';
        ag.animStyle = ag.hasHeadBasket ? 'carryHead' : ag.gaitArchetype === 'elderly' ? 'elderly' : ag.gaitArchetype === 'child' ? 'child' : 'normal';
        ag.reactionKind = hasFocusVehicle ? 'headTurn' : 'none';
      }
      continue;
    }

    // 6. Daily-life stationary states: browsing/shopping/working, checkingPhone, chatting, sitting
    if (ag.actionState === 'browsing') {
      ag.stateTimer -= dt;
      let faceHeading = ag.browseHeading;
      if (ag.dailyState === 'chatting' && ag.chatPartnerId >= 0 && pool[ag.chatPartnerId]?.active) {
        const partner = pool[ag.chatPartnerId];
        faceHeading = headingLookingAt(ag.x, ag.z, partner.x, partner.z);
      }
      advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders, faceHeading);

      if (ag.stateTimer <= 0) {
        ag.actionState = 'walking';
        ag.dailyState = ag.injuryLimpTimer > 0 ? 'limping' : 'walking';
        ag.chatPartnerId = -1;
        ag.animStyle = ag.hasHeadBasket ? 'carryHead' : ag.gaitArchetype === 'elderly' ? 'elderly' : ag.gaitArchetype === 'child' ? 'child' : 'normal';
        ag.targetBrowseIndex = -1;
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
      advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders);
      if (ag.stateTimer <= 0) {
        ag.actionState = 'walking';
        ag.dailyState = ag.injuryLimpTimer > 0 ? 'limping' : 'walking';
        ag.animStyle = ag.hasHeadBasket ? 'carryHead' : ag.gaitArchetype === 'elderly' ? 'elderly' : ag.gaitArchetype === 'child' ? 'child' : 'normal';
      }
      continue;
    }

    // 7. Follow a validated pedestrian connector or A* navgraph edge (with kerb look-both-ways!)
    if (ag.transferZoneIndex >= 0 && ag.transferZoneIndex < zones.length) {
      const destinationZone = zones[ag.transferZoneIndex];
      const destination = destinationZone.waypoints[ag.transferWaypointIndex];
      if (ag.transferJunctionId) {
        const signalWait = shouldPedestrianWaitAtCrossing(
          ctx.crossingSignals?.[ag.transferJunctionId],
          ag.transferCrossingStarted,
        );
        const vehicleCheck = !ag.transferCrossingStarted
          ? evaluateCrossingVehicleSafety(
              ag.x,
              ag.z,
              destination.x,
              destination.z,
              vehicles,
              ctx.playerInVehicle && playerProbeHeading !== undefined
                ? { x: ctx.playerX, z: ctx.playerZ, speed: ctx.playerSpeed, heading: playerProbeHeading, active: true }
                : undefined,
            )
          : { safeToCross: true, minTtcSec: Infinity, nearestVehicleX: 0, nearestVehicleZ: 0, hasThreat: false };

        if (!ag.transferCrossingStarted && ag.kerbLookTimer <= 0) {
          ag.kerbLookTimer =
            PEDESTRIAN_CONFIG.navigation.kerbLookPauseMinSec +
            ag.personality.caution * (PEDESTRIAN_CONFIG.navigation.kerbLookPauseMaxSec - PEDESTRIAN_CONFIG.navigation.kerbLookPauseMinSec);
          ag.kerbLookPhase = 0;
        }

        if (signalWait || ag.kerbLookTimer > 0 || !vehicleCheck.safeToCross) {
          if (!signalWait && ag.kerbLookTimer > 0) {
            ag.kerbLookTimer = Math.max(0, ag.kerbLookTimer - dt);
          }
          advanceVelocityAndPose(
            ag,
            0,
            0,
            dt,
            !vehicleCheck.safeToCross,
            staticColliders,
            headingLookingAt(ag.x, ag.z, destination.x, destination.z),
          );
          ag.dailyState = 'waiting';
          continue;
        }
        ag.transferCrossingStarted = true;
        ag.dailyState = 'walking';
      }

      const dx = destination.x - ag.x;
      const dz = destination.z - ag.z;
      const distance = Math.hypot(dx, dz);
      if (distance <= 0.42) {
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
        advanceVelocityAndPose(
          ag,
          0,
          0,
          dt,
          false,
          staticColliders,
          headingLookingAt(ag.x, ag.z, destinationZone.waypoints[ag.waypointIndex].x, destinationZone.waypoints[ag.waypointIndex].z),
        );
      } else {
        const crossSpeed = ag.transferJunctionId ? ag.walkSpeed * 1.15 : ag.walkSpeed;
        const prefVx = (dx / distance) * crossSpeed;
        const prefVz = (dz / distance) * crossSpeed;
        const steered = computePedestrianRvoVelocity({
          x: ag.x,
          z: ag.z,
          vx: ag.vx,
          vz: ag.vz,
          prefVx,
          prefVz,
          maxSpeed: crossSpeed * 1.25,
          personalRadius: PEDESTRIAN_CONFIG.navigation.personalRadiusM,
          allowCarriageway: Boolean(ag.transferJunctionId && ag.transferCrossingStarted),
          allowMarketPavement: destinationZone.allowMarketPavement || zone.allowMarketPavement,
          safeNormalX: zone.safeNormalX,
          safeNormalZ: zone.safeNormalZ,
          neighbors: _rvoNeighborsScratch,
          selfIndex: i,
          vehicles,
          playerVehicle: playerVehicleProbe,
          staticColliders,
        });
        advanceVelocityAndPose(ag, steered.vx, steered.vz, dt, steered.hazardStop, staticColliders);
      }
      continue;
    }

    // 8. Group leader following (families / friend pairs walking together)
    let goalX = 0;
    let goalZ = 0;
    let goalSpeed = ag.dailyState === 'limping'
      ? ag.walkSpeed * PEDESTRIAN_CONFIG.speeds.limpFactor
      : ag.gaitArchetype === 'hurried'
        ? Math.min(ag.jogSpeed * 0.72, ag.walkSpeed * 1.25)
        : ag.walkSpeed;
    let followingLeader = false;
    let usingNavPath = false;

    if (
      ag.leaderAgentId >= 0 &&
      pool[ag.leaderAgentId]?.active &&
      pool[ag.leaderAgentId].dailyState !== 'ragdoll' &&
      pool[ag.leaderAgentId].dailyState !== 'injured'
    ) {
      const leader = pool[ag.leaderAgentId];
      const dLead = Math.hypot(leader.x - ag.x, leader.z - ag.z);
      if (dLead < 18 && dLead > PEDESTRIAN_CONFIG.dailyLife.groupFollowDistM) {
        followingLeader = true;
        // Walk slightly beside leader along safeNormal when close, or follow trail
        const sideShift = PEDESTRIAN_CONFIG.dailyLife.groupFollowDistM * 0.75;
        goalX = leader.x + zone.safeNormalX * sideShift;
        goalZ = leader.z + zone.safeNormalZ * sideShift;
        goalSpeed = dLead > 3.2 ? ag.jogSpeed : Math.max(ag.walkSpeed, leader.currentSpeed);
      } else if (dLead <= PEDESTRIAN_CONFIG.dailyLife.groupFollowDistM && !leader.isMoving) {
        advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders, leader.heading);
        continue;
      }
    }

    // 9. Connected NavGraph A* Trip Mode (when ctx.navGraph is active & agent isn't mid-browse)
    const hasActiveBrowse = ag.targetBrowseIndex >= 0;
    if (!followingLeader && !hasActiveBrowse && navGraph && navGraph.nodes.length > 0) {
      if (ag.navPath.length === 0 || ag.navPathCursor >= ag.navPath.length) {
        const startNode = findNearestNavNode(navGraph, ag.x, ag.z, 36);
        if (startNode >= 0) {
          const goalNode = chooseTripGoalNode(ag, navGraph, clockHour, startNode);
          if (goalNode >= 0 && findPedestrianNavPath(navGraph, startNode, goalNode, ag.navPath)) {
            ag.navGoalNodeId = goalNode;
            ag.navPathCursor = ag.navPath.length > 1 ? 1 : 0;
            const gNode = navGraph.nodes[goalNode];
            ag.destinationTag = gNode.tag;
            ag.destinationLabel = `${gNode.tag}:${gNode.districtId}`;
          }
        }
      }
      if (ag.navPath.length > 0 && ag.navPathCursor < ag.navPath.length) {
        const targetNode = navGraph.nodes[ag.navPath[ag.navPathCursor]];
        if (targetNode) {
          usingNavPath = true;
          const prevNode = ag.navPathCursor > 0 ? navGraph.nodes[ag.navPath[ag.navPathCursor - 1]] : null;
          const activeEdge = prevNode?.edges.find((e) => e.to === targetNode.id);

          // Respect signal & look-both-ways on A* crosswalk edges!
          if (activeEdge?.crossingJunctionId) {
            const sigWait = shouldPedestrianWaitAtCrossing(
              ctx.crossingSignals?.[activeEdge.crossingJunctionId],
              ag.transferCrossingStarted,
            );
            const vehCheck = !ag.transferCrossingStarted
              ? evaluateCrossingVehicleSafety(
                  ag.x,
                  ag.z,
                  targetNode.x,
                  targetNode.z,
                  vehicles,
                  ctx.playerInVehicle && playerProbeHeading !== undefined
                    ? { x: ctx.playerX, z: ctx.playerZ, speed: ctx.playerSpeed, heading: playerProbeHeading, active: true }
                    : undefined,
                )
              : { safeToCross: true, minTtcSec: Infinity, nearestVehicleX: 0, nearestVehicleZ: 0, hasThreat: false };

            if (!ag.transferCrossingStarted && ag.kerbLookTimer <= 0) {
              ag.kerbLookTimer =
                PEDESTRIAN_CONFIG.navigation.kerbLookPauseMinSec +
                ag.personality.caution * (PEDESTRIAN_CONFIG.navigation.kerbLookPauseMaxSec - PEDESTRIAN_CONFIG.navigation.kerbLookPauseMinSec);
              ag.kerbLookPhase = 0;
            }
            if (sigWait || ag.kerbLookTimer > 0 || !vehCheck.safeToCross) {
              if (!sigWait && ag.kerbLookTimer > 0) ag.kerbLookTimer = Math.max(0, ag.kerbLookTimer - dt);
              advanceVelocityAndPose(
                ag,
                0,
                0,
                dt,
                !vehCheck.safeToCross,
                staticColliders,
                headingLookingAt(ag.x, ag.z, targetNode.x, targetNode.z),
              );
              ag.dailyState = 'waiting';
              continue;
            }
            ag.transferCrossingStarted = true;
          }

          goalX = targetNode.x + (targetNode.browseStopIndex >= 0 || targetNode.isBench ? 0 : targetNode.safeNormalX * ag.lateralOffset);
          goalZ = targetNode.z + (targetNode.browseStopIndex >= 0 || targetNode.isBench ? 0 : targetNode.safeNormalZ * ag.lateralOffset);
          if (Math.hypot(goalX - ag.x, goalZ - ag.z) <= 0.45) {
            ag.transferCrossingStarted = false;
            ag.navPathCursor++;
            if (ag.navPathCursor >= ag.navPath.length) {
              // Arrived at trip destination! Sit on bench, check phone, chat with neighbor, or shop/work
              ag.navPath.length = 0;
              ag.navPathCursor = 0;
              if (targetNode.isBench) {
                ag.actionState = 'browsing';
                ag.dailyState = 'sitting';
                ag.browseHeading = targetNode.faceHeading;
                ag.stateTimer = PEDESTRIAN_CONFIG.dailyLife.benchSitDurationMinSec + nextAgentRand(ag) * (PEDESTRIAN_CONFIG.dailyLife.benchSitDurationMaxSec - PEDESTRIAN_CONFIG.dailyLife.benchSitDurationMinSec);
                continue;
              }
              const idleRoll = nextAgentRand(ag);
              // Check for nearby standing neighbor to chat with!
              let nearbyChatIdx = -1;
              for (let j = 0; j < pool.length; j++) {
                if (j === i || !pool[j].active) continue;
                const other = pool[j];
                if (Math.hypot(other.x - ag.x, other.z - ag.z) < PEDESTRIAN_CONFIG.dailyLife.chatPairRadiusM && !other.isMoving && other.dailyState !== 'ragdoll') {
                  nearbyChatIdx = j;
                  break;
                }
              }
              if (nearbyChatIdx >= 0 && idleRoll < 0.35) {
                ag.actionState = 'browsing';
                ag.dailyState = 'chatting';
                ag.chatPartnerId = nearbyChatIdx;
                ag.stateTimer = PEDESTRIAN_CONFIG.dailyLife.chatDurationMinSec + nextAgentRand(ag) * 2.8;
                continue;
              }
              if (!ag.hasHeadBasket && idleRoll < 0.25) {
                ag.actionState = 'browsing';
                ag.dailyState = 'checkingPhone';
                ag.animStyle = 'checkPhone';
                ag.browseHeading = ag.heading;
                ag.stateTimer = PEDESTRIAN_CONFIG.dailyLife.phoneCheckDurationMinSec + nextAgentRand(ag) * 2.0;
                continue;
              }
              ag.actionState = 'browsing';
              ag.dailyState = targetNode.tag === 'shuttleStop' ? 'waiting' : targetNode.tag === 'workplace' ? 'working' : 'shopping';
              ag.browseHeading = targetNode.faceHeading || ag.heading;
              ag.stateTimer = PEDESTRIAN_CONFIG.dailyLife.browseDurationMinSec + nextAgentRand(ag) * 2.5;
              continue;
            }
            continue;
          }
        }
      }
    }

    // 10. Waypoint & Zone Strip Walking (both legacy fallback and local strip mode)
    if (!followingLeader && !usingNavPath) {
      const targetWp = zone.waypoints[ag.waypointIndex];
      goalX = hasActiveBrowse
        ? ag.browseStopX
        : targetWp.x + zone.safeNormalX * ag.lateralOffset;
      goalZ = hasActiveBrowse
        ? ag.browseStopZ
        : targetWp.z + zone.safeNormalZ * ag.lateralOffset;

      const distToGoal = Math.hypot(goalX - ag.x, goalZ - ag.z);
      if (distToGoal <= 0.32) {
        if (hasActiveBrowse) {
          ag.actionState = 'browsing';
          const roll = nextAgentRand(ag);
          if (!ag.hasHeadBasket && roll < 0.22) {
            ag.dailyState = 'checkingPhone';
            ag.animStyle = 'checkPhone';
          } else {
            ag.dailyState = ag.roleKind === 'vendor' ? 'working' : 'shopping';
          }
          ag.stateTimer = ag.pattern === 'plazaMingle'
            ? 2.8 + nextAgentRand(ag) * 3.4
            : 2.2 + nextAgentRand(ag) * 2.8;
          advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders, ag.browseHeading);
          continue;
        }

        if (zone.browseStops.length > 0 && (ag.pattern === 'windowBrowse' || ag.pattern === 'plazaMingle')) {
          const browseChance = ag.pattern === 'windowBrowse' ? 0.52 : 0.65;
          if (nextAgentRand(ag) < browseChance) {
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
          ag.dailyState = 'walking';
          advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders);
          continue;
        }

        const wpCount = zone.waypoints.length;
        if (zone.loop) {
          ag.waypointIndex = (ag.waypointIndex + ag.travelDir + wpCount) % wpCount;
        } else {
          const nextIdx = ag.waypointIndex + ag.travelDir;
          if (nextIdx >= wpCount || nextIdx < 0) {
            ag.travelDir = (ag.travelDir === 1 ? -1 : 1) as 1 | -1;
            ag.waypointIndex = Math.max(0, Math.min(wpCount - 1, ag.waypointIndex + ag.travelDir));
            ag.actionState = 'waiting';
            ag.dailyState = !ag.hasHeadBasket && nextAgentRand(ag) < 0.35 ? 'checkingPhone' : 'waiting';
            if (ag.dailyState === 'checkingPhone') ag.animStyle = 'checkPhone';
            ag.stateTimer = 0.55 + nextAgentRand(ag) * 0.95;
            advanceVelocityAndPose(ag, 0, 0, dt, false, staticColliders);
            continue;
          }
          ag.waypointIndex = nextIdx;
        }
        continue;
      }
    }

    // 11. Compute Desired Velocity + 2D RVO Local Avoidance (cars, pedestrians, colliders, tarmac)
    const moveX = goalX - ag.x;
    const moveZ = goalZ - ag.z;
    const distToGoal = Math.hypot(moveX, moveZ) || 1;
    const prefVx = (moveX / distToGoal) * goalSpeed;
    const prefVz = (moveZ / distToGoal) * goalSpeed;

    const steered = computePedestrianRvoVelocity({
      x: ag.x,
      z: ag.z,
      vx: ag.vx,
      vz: ag.vz,
      prefVx,
      prefVz,
      maxSpeed: goalSpeed * 1.15,
      personalRadius: PEDESTRIAN_CONFIG.navigation.personalRadiusM,
      allowCarriageway: ag.transferCrossingStarted,
      allowMarketPavement: zone.allowMarketPavement,
      safeNormalX: zone.safeNormalX,
      safeNormalZ: zone.safeNormalZ,
      neighbors: _rvoNeighborsScratch,
      selfIndex: i,
      vehicles,
      playerVehicle: playerVehicleProbe,
      staticColliders,
    });

    advanceVelocityAndPose(ag, steered.vx, steered.vz, dt, steered.hazardStop, staticColliders);

    // 12. Stuck detector: if intending to walk but blocked > stuckTimeoutSec, reroute or reverse
    if (ag.currentSpeed < PEDESTRIAN_CONFIG.navigation.stuckSpeedThresholdMs && !steered.hazardStop) {
      ag.stuckTimer += dt;
      if (ag.stuckTimer >= PEDESTRIAN_CONFIG.navigation.stuckTimeoutSec) {
        ag.stuckTimer = 0;
        ag.rerouteCount++;
        ag.navPath.length = 0;
        ag.navPathCursor = 0;
        ag.targetBrowseIndex = -1;
        ag.travelDir = (ag.travelDir === 1 ? -1 : 1) as 1 | -1;
        const wpCount = zone.waypoints.length;
        ag.waypointIndex = Math.max(0, Math.min(wpCount - 1, ag.waypointIndex + ag.travelDir));
        ag.vx = zone.safeNormalX * 0.45;
        ag.vz = zone.safeNormalZ * 0.45;
      }
    } else {
      const progressed = Math.hypot(ag.x - ag.lastProgressX, ag.z - ag.lastProgressZ);
      if (progressed > 0.35) {
        ag.stuckTimer = 0;
        ag.lastProgressX = ag.x;
        ag.lastProgressZ = ag.z;
      }
    }
  }
}

/* legacy step body replaced above */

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
