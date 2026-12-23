import assert from 'node:assert/strict';
import fs from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import {
  CARGO_ROBOT_LANES,
  CITY_DISTRICTS,
  CITY_SIGNAL_JUNCTIONS,
  CROSS_CONNECTORS,
  DISTRICT_ORDER,
  DISTRICT_TRAFFIC_PROFILES,
  DRONE_CORRIDORS,
  DRONE_MIN_SAFE_Z,
  MAP_CREDIT,
  MOTORWAY_EXITS,
  RAILWAY_CROSSINGS,
  RIVER_BRIDGES,
  ROAD_TIER_SPECS,
  SHUTTLE_STOPS,
  computeDistrictTrafficBudget,
  computeRouteGuidance,
  eastbankRouteX,
  getDistrictAt,
  getRoadTierAt,
  isOnRiverBridge,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  westernFreightX,
} from '../src/game/cityNetwork';
import { buildLilongwe2063City } from '../src/game/cityBuilder';
import { StaticCollider } from '../src/game/collisionPhysics';
import {
  AIRCRAFT_KIND_ORDER,
  AIRCRAFT_PROFILES,
  isFixedWingKind,
  isHelicopterKind,
  sampleWindVector,
} from '../src/game/flightPhysics';
import { createBaseAircraftRig } from '../src/game/gltfAssets';
import { ProceduralTextureSet } from '../src/game/textures';
import {
  DynamicWeatherController,
  WEATHER_EVENT_SPECS,
  isWeatherEventCompatible,
} from '../src/game/weatherSystem';
import {
  TimeOfDayDensityManager,
  evaluateTimeOfDayTrafficDensity,
  isMajorTrafficCorridor,
} from '../src/game/trafficDensityManager';
import {
  WildlifeSystem,
  generateWildlifePlacements,
  isValidWildlifeRoadsideSpot,
} from '../src/game/wildlifeSystem';
import { isValidCapitalVendorSpot } from '../src/game/capitalVendors';
import {
  OUTER_CORRIDOR_DEFS,
  OUTER_DIRECTORATE_PATROLS,
  OUTER_HOVER_BIKE_PATROLS,
  OUTER_PEDESTRIANS,
  OUTER_POLICE_PATROLS,
  OUTER_SHOPFRONT_SPECS,
  OUTER_TRAFFIC_DEFS,
  OUTER_VENDOR_SLOTS,
  isValidOuterBusinessSpot,
  populateOuterDistrictVendors,
} from '../src/game/districtLife';
import {
  buildBusinessSidewalkZones,
  createBusinessPedestrianPool,
  getBusinessPedestrianStats,
  isSafeSidewalkPoint,
  rebalanceBusinessPedestrians,
  stepBusinessPedestrians,
} from '../src/game/businessPedestrians';
import {
  createDirectorateCar,
  createDirectorateHoverBike,
  createDirectorateOfficerCharacter,
  createDornier228,
  createPlayerCharacter,
  createPoliceHoverBike,
  createPoliceOfficerCharacter,
} from '../src/game/models';
import { computeContainmentAssignments, findUpcomingIntersectionZ } from '../src/game/pursuitTactics';
import { soundEngine } from '../src/audio/soundEngine';
import {
  AIRCRAFT_PARKING_SPOTS,
  LANDMARKS,
  LEVEL_DEFS,
  WORLD_BOUNDS,
  bonusBranchX,
  getRoadSurfaceAt,
  getZoneInfo,
  groundHeightAt,
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
  roadTangentAngle,
} from '../src/game/worldData';
import {
  SolidObbBody,
  headingFromVelocityXZ,
  planTrafficLaneAndOvertake,
  resolveSolidVehiclePairs,
  testVehicleObbOverlap,
} from '../src/game/trafficSimulation';
import {
  distPointToSegmentSqXZ,
  generateProceduralBuildings,
  getActiveProceduralRoads,
  isOnProceduralRoad,
} from '../src/game/proceduralCity';
import { DEFAULT_UPGRADES, DEFAULT_COSMETICS, PLAYER_CARS, getPlayerCarSpec } from '../src/game/progressionData';
import { createDefaultSaveV2 } from '../src/game/saveSystem';
import { Minimap } from '../src/components/Minimap';
import { MapFleetModal } from '../src/components/MapFleetModal';
import { TitleScreen } from '../src/components/TitleScreen';
import { GarageModal } from '../src/components/GarageModal';
import { TelemetrySnapshot } from '../src/types/game';

function createStubTextures(): ProceduralTextureSet {
  const dummy = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
  dummy.needsUpdate = true;
  const tex = dummy as unknown as THREE.CanvasTexture;
  return {
    asphalt: tex,
    asphaltBump: tex,
    marketRoad: tex,
    gravel: tex,
    runway: tex,
    runwayChisamba: tex,
    runwayLakeshore: tex,
    runwayHighland: tex,
    blastPad: tex,
    apronConcrete: tex,
    airfieldSign: tex,
    terrain: tex,
    contactShadow: tex,
    helipadMain: tex,
    helipadElz: tex,
    platePlayer: tex,
    platePolice: tex,
    plate040MG001: tex,
    plate040MG002: tex,
    plate040MG003: tex,
    policeSideLivery: tex,
    policeCanopy990: tex,
    directorateSideLivery: tex,
    sign50: tex,
    sign60: tex,
    sign80: tex,
    dirSignMarket: tex,
    dirSignHillside: tex,
    dirSignBonusBranch: tex,
    dirSignAirstrip: tex,
    dirSignRunway: tex,
    buildingFacade: tex,
    teaField: tex,
    corrugatedRoof: tex,
    corrugatedBump: tex,
    plasterWall: tex,
    plasterBump: tex,
    pavementConcrete: tex,
    redEarthShoulder: tex,
    loadingBayMarking: tex,
    roadRoughness: tex,
    vehicleRoughness: tex,
    corrugatedRoughness: tex,
    shopSigns: [tex, tex, tex, tex],
    tripleBoulevard: tex,
    motorwayAsphalt: tex,
    railBallast: tex,
    gantryCapital: tex,
    gantryWestRail: tex,
    gantryEastbank: tex,
    gantryChisamba: tex,
    evCanopySign: tex,
    directorate040Badge: tex,
    tireTreadBump: tex,
    brakeRotorBump: tex,
    headlightOptic: tex,
    brickFacade: tex,
    brickBump: tex,
    glassCurtainFacade: tex,
    glassCurtainRoughness: tex,
  };
}

// 1. Geographic anchors, MapAction credit, north-up orientation & 6 districts + Chisamba
assert.equal(MAP_CREDIT, 'MapAction, Malawi: Lilongwe City, MA005 v01, 14 March 2023');
assert.equal(DISTRICT_ORDER.length, 7);
assert.equal(CITY_DISTRICTS.chisamba.anchorType, 'fictional2063');
assert.ok(CITY_DISTRICTS.chisamba.center.z < CITY_DISTRICTS.northernGateway.center.z, 'Chisamba must be north (-Z) of Northern Gateway');
assert.ok(CITY_DISTRICTS.northernGateway.center.z < CITY_DISTRICTS.capitalCentre.center.z, 'Northern Gateway must be north (-Z) of Capital Centre');
assert.ok(CITY_DISTRICTS.capitalCentre.center.z < CITY_DISTRICTS.oldTown.center.z, 'Capital Centre must be north (-Z) of Old Town');
assert.ok(CITY_DISTRICTS.oldTown.center.z < CITY_DISTRICTS.southgate.center.z, 'Old Town must be north (-Z) of Southgate');

const districtProbes: Array<[number, number, string, string]> = [
  [0, 420, 'southgate', 'Areas 22–24, 36, 38'],
  [0, 330, 'oldTown', 'Areas 1–3, 5'],
  [0, 190, 'capitalCentre', 'Areas 14, 15, 18, 20'],
  [-96, 145, 'westRail', 'Areas 47–50'],
  [88, 145, 'eastbank', 'Areas 41, 43, 44'],
  [0, -120, 'northernGateway', 'Areas 25–29 → 52–54'],
  [0, -500, 'chisamba', 'Fictional North Sector'],
];
for (const [px, pz, expectedId, expectedAreas] of districtProbes) {
  const d = getDistrictAt(px, pz);
  assert.equal(d.id, expectedId, `Expected district ${expectedId} at (${px}, ${pz})`);
  assert.equal(d.mapActionAreas, expectedAreas);
  const zInfo = getZoneInfo(px, pz);
  assert.equal(zInfo.districtId, expectedId);
}
assert.equal(getRoadTierAt(0, 190), 'boulevard');
assert.equal(getRoadTierAt(0, -120), 'motorway');
assert.equal(getRoadTierAt(0, 330), 'local');
assert.equal(ROAD_TIER_SPECS.boulevard.lanesPerDir, 3);
assert.equal(ROAD_TIER_SPECS.motorway.allowsPedCrossings, false);
console.log('[OK] All 6 MapAction districts, Chisamba north sector, orientation & 4-tier road hierarchy verified');

// 2. Three routes north, Southgate outer loop, cross-connectors, river channels & bridges
for (const z of [420, 330, 220, 150, 50, -120, -300]) {
  assert.equal(getRoadSurfaceAt(roadCenterX(z), z), 'tarmac', `M1 main road should be tarmac at z=${z}`);
}
for (const z of [250, 180, 100, 30, -10]) {
  assert.equal(getRoadSurfaceAt(westernFreightX(z), z), 'tarmac', `Western Freight should be tarmac at z=${z}`);
  assert.equal(getRoadSurfaceAt(eastbankRouteX(z), z), 'tarmac', `Eastbank route should be tarmac at z=${z}`);
}
assert.equal(getRoadSurfaceAt(-62, 340), 'tarmac', 'Southgate west outer arm should be tarmac');
assert.equal(getRoadSurfaceAt(62, 340), 'tarmac', 'Southgate east outer arm should be tarmac');
for (const conn of CROSS_CONNECTORS) {
  assert.equal(getRoadSurfaceAt((conn.minX + conn.maxX) * 0.5, conn.z), 'tarmac', `Cross-connector ${conn.id} should be tarmac`);
}
for (const bridge of RIVER_BRIDGES) {
  assert.equal(isOnRiverBridge(bridge.x, bridge.z), true, `Bridge ${bridge.id} check failed`);
  assert.equal(getRoadSurfaceAt(bridge.x, bridge.z), 'tarmac', `Bridge ${bridge.id} must be tarmac`);
  assert.equal(groundHeightAt(bridge.x, bridge.z), 0.15, `Bridge ${bridge.id} deck elevation must stay 0.15m`);
}
// Verify carved river channel away from bridges/roads
assert.ok(groundHeightAt(42, lilongweRiverZ(42)) < -1.0, 'Lilongwe River channel must carve below grade off-bridge');
assert.ok(groundHeightAt(118, lingadziStreamZ(118)) < -1.0, 'Lingadzi Stream channel must carve below grade off-bridge');
assert.ok(RAILWAY_CROSSINGS.levelCrossingZ === 260 && RAILWAY_CROSSINGS.overpassZ === 85);
assert.ok(Math.abs(railwayTrackX(260) - RAILWAY_CROSSINGS.levelCrossingX) < 0.01);
console.log('[OK] All 3 routes north, Southgate loop, cross-connectors, railway crossings & river bridges verified');

// 3. Shared navigation guidance, drone ceiling safety, signal & shuttle coverage
const guidanceProbes: Array<[number, number, string]> = [
  [-55, 420, 'southgate loop'],
  [0, 320, 'old town'],
  [-96, 150, 'westernFreight'],
  [88, 150, 'eastbankBridge'],
  [0, 40, 'northern gateway'],
];
for (const [px, pz, label] of guidanceProbes) {
  const cue = computeRouteGuidance(px, pz, 0, -500, roadCenterX);
  assert.ok(cue.routePolyline.length >= 2, `Missing polyline for ${label}`);
  assert.ok(cue.distM > 0, `Invalid distM for ${label}`);
  assert.ok(cue.labelEn.length > 0 && cue.labelNy.length > 0);
}
for (const drone of DRONE_CORRIDORS) {
  assert.ok(drone.startZ >= DRONE_MIN_SAFE_Z && drone.endZ >= DRONE_MIN_SAFE_Z, `Drone ${drone.id} enters Chisamba airspace`);
  assert.ok(drone.startZ > -355 && drone.endZ > -355);
}
assert.ok(CITY_SIGNAL_JUNCTIONS.length >= 4);
assert.ok(SHUTTLE_STOPS.length >= 5);
assert.ok(CARGO_ROBOT_LANES.length >= 3);
assert.ok(MOTORWAY_EXITS.length >= 4);
console.log('[OK] Route guidance polylines, Chisamba drone safety ceiling, signals, shuttles & cargo lanes verified');

// 4. Headless Three.js city builder benchmark & sector streaming verification
const staticColliders: StaticCollider[] = [];
const textures = createStubTextures();
const buildStart = performance.now();
const cityWorld = buildLilongwe2063City(textures, staticColliders);
const buildMs = performance.now() - buildStart;

const expectedSectorIds = [
  'oldTown',
  'capitalCentre',
  'westRail',
  'eastbank',
  'northernGateway',
  'airstripConnector',
] as const;
assert.equal(cityWorld.sectors.length, 6, 'Expected 6 streamable urban sectors');
assert.deepEqual(
  cityWorld.sectors.map((s) => s.id),
  [...expectedSectorIds],
  'Sector IDs must match the 6 required streaming districts',
);
for (const sector of cityWorld.sectors) {
  assert.ok(sector.landmarks.length >= 3, `Sector ${sector.id} must define multiple landmark anchors`);
  assert.ok(
    sector.exitRadius > sector.enterRadius,
    `Sector ${sector.id} must enforce hysteresis (exitRadius > enterRadius)`,
  );
}
assert.ok(staticColliders.length >= 20, `Expected colliders for 2063 buildings/landmarks, got ${staticColliders.length}`);

let meshCount = 0;
let instancedCount = 0;
cityWorld.root.traverse((obj) => {
  if ((obj as THREE.InstancedMesh).isInstancedMesh) instancedCount++;
  else if ((obj as THREE.Mesh).isMesh) meshCount++;
});

// Landmark proximity streaming across all 6 sectors (instant snaps for teleport probes)
cityWorld.update(0, 345, 1, 0.016, 'low', 'night', { instant: true });
assert.equal(cityWorld.getSector('oldTown').visible, true, 'Old Town sector should be visible at (0, 345)');
assert.equal(cityWorld.getSector('capitalCentre').visible, true, 'Capital Centre should be visible near Old Town');
assert.equal(cityWorld.getSector('northernGateway').visible, false, 'Northern Gateway should stream out on low from Old Town');
assert.equal(cityWorld.getSector('airstripConnector').visible, false, 'Airstrip Connector should stream out from Old Town');
assert.equal(cityWorld.distantLodGroup.visible, true, 'Distant skyline LOD silhouette should stay active');

cityWorld.update(0, 20, 2, 0.016, 'medium', 'day', { instant: true });
assert.ok(cityWorld.getActiveSectorIds().includes('northernGateway'), 'Northern Gateway must stream in at (0, 20)');
assert.equal(cityWorld.getSector('oldTown').visible, false, 'Old Town should stream out when reaching Northern Gateway');
assert.equal(cityWorld.getSector('airstripConnector').visible, false, 'Airstrip Connector still out of range at (0, 20)');

cityWorld.update(-108, 122, 3, 0.016, 'medium', 'day', { instant: true });
assert.ok(cityWorld.getActiveSectorIds().includes('westRail'), 'West Rail must stream in near Freight Gantry');

cityWorld.update(88, 145, 4, 0.016, 'medium', 'day', { instant: true });
assert.ok(cityWorld.getActiveSectorIds().includes('eastbank'), 'Eastbank must stream in near Waterfront Promenade');

cityWorld.update(0, -490, 5, 0.016, 'medium', 'dawn', { instant: true });
assert.ok(cityWorld.getActiveSectorIds().includes('airstripConnector'), 'Airstrip Connector must stream in at Chisamba runway');
assert.equal(cityWorld.getSector('oldTown').visible, false);
assert.equal(cityWorld.getSector('capitalCentre').visible, false);
assert.equal(cityWorld.getSector('northernGateway').visible, false);

// Smooth emergence blend + hysteresis (step <120m without instant flag)
const airSec = cityWorld.sectors.find((s) => s.id === 'airstripConnector')!;
cityWorld.update(0, 40, 6, 0.016, 'medium', 'day', { instant: true });
assert.equal(airSec.active, false);
assert.equal(airSec.blend, 0);
assert.equal(airSec.group.visible, false);

// Step inside enterRadius (<120m hop so no jump-snap occurs)
cityWorld.update(0, -20, 6.5, 0.016, 'medium', 'day', { instant: false });
cityWorld.update(0, -70, 7, 0.016, 'medium', 'day', { instant: false });
assert.equal(airSec.active, true, 'Airstrip Connector should activate once inside enterRadius');
assert.ok(airSec.blend > 0 && airSec.blend < 1, `Expected smooth emergence blend 0 < blend < 1, got ${airSec.blend}`);
assert.equal(airSec.group.visible, true);
assert.ok(airSec.group.scale.y < 1, 'Emerging sector should scale up smoothly instead of snapping');

for (let f = 0; f < 80; f++) {
  cityWorld.update(0, -70, 7 + f * 0.016, 0.016, 'medium', 'day', { instant: false });
}
assert.equal(airSec.blend, 1, 'Sector blend should converge to 1 after smooth transition');
assert.equal(airSec.group.scale.y, 1);

// Hysteresis zone (between enterRadius=280 and exitRadius=335 from closest landmark (0, -305))
cityWorld.update(0, 10, 9, 0.016, 'medium', 'day', { instant: false });
assert.equal(airSec.active, true, 'Hysteresis must keep sector active between enterRadius and exitRadius');

// Step past exitRadius -> smooth fade-out (z=50 => 355m > 335m)
cityWorld.update(0, 50, 10, 0.016, 'medium', 'day', { instant: false });
assert.equal(airSec.active, false, 'Sector should deactivate past exitRadius');
assert.ok(airSec.blend > 0 && airSec.blend < 1, 'Deactivating sector should fade smoothly instead of popping out');
for (let f = 0; f < 100; f++) {
  cityWorld.update(0, 50, 10 + f * 0.016, 0.016, 'medium', 'day', { instant: false });
}
assert.equal(airSec.blend, 0);
assert.equal(airSec.group.visible, false);

// Altitude-aware streaming boost for aircraft overflights
cityWorld.update(0, 50, 12, 0.016, 'medium', 'day', { instant: true, altitudeM: 55 });
assert.equal(airSec.active, true, 'High-altitude flight should expand landmark streaming range');

const t0 = performance.now();
for (let i = 0; i < 300; i++) {
  cityWorld.update(0, 380 - i * 2.5, i * 0.016, 0.016, 'high', i % 2 === 0 ? 'day' : 'night');
}
const avgUpdateMs = (performance.now() - t0) / 300;
assert.ok(avgUpdateMs < 5, `City update frame time too slow: ${avgUpdateMs.toFixed(3)}ms`);
cityWorld.dispose();
console.log(
  `[OK] 6-sector landmark streaming, hysteresis, smooth blend & altitude boost verified in ${buildMs.toFixed(1)}ms (${meshCount} meshes, ${instancedCount} instanced batches, ${staticColliders.length} colliders, avg update ${avgUpdateMs.toFixed(4)}ms/frame)`,
);

// 5. SSR render verification for Minimap & MapFleetModal
const mockTelemetry = {
  speedKmh: 58,
  speedLimitKmh: 70,
  altitudeM: 0,
  vehicleMode: 'car',
  surfaceType: 'tarmac',
  weather: 'clear',
  timeOfDay: 'day',
  health: 100,
  cargoIntegrity: 100,
  headingRad: 0,
  headingDeg: 0,
  playerX: 0,
  playerZ: 190,
  zoneNameEn: 'Capital Centre',
  zoneNameNy: 'Likulu',
  trafficLightState: 'green',
  playerRole: 'driver',
  stamina: 100,
  onFootGait: 'walk',
  sprintExhausted: false,
  currentCarDisabled: false,
  nearSpareCarPrompt: false,
  officerOnFootDistM: null,
  officerCapturePct: 0,
  canAttemptCapture: false,
  suspectDistM: null,
  suspectOnFoot: false,
  policePullOverSent: false,
  policeCleanStopBonus: 0,
  directorateFleetId: '040 MG 001',
  wantedPlate: 'LL 402 MW',
  scanTargetPlate: null,
  scanTargetIsSuspect: false,
  scanProgressPct: 0,
  plateConfirmed: false,
  handoffSent: false,
  directorateScore: 0,
  boostCharge: 100,
  boosting: false,
  boostReady: true,
  boostCooldownSec: 0,
  throttlePct: 0,
  collectivePct: 0,
  flightAssist: true,
  yawAssist: true,
  hoverAssist: true,
  verticalSpeedMs: 0,
  stallWarning: false,
  stallPct: 0,
  pitchTrimDeg: 0,
  runwayAlignmentStatus: 'none',
  runwayCrossTrackM: 0,
  hoverDriftMs: 0,
  descentRateWarning: false,
  cargoLoadKg: 0,
  maxCargoLoadKg: 1000,
  gearCompressionPct: 0,
  windSpeedMs: 2,
  contextAction: null,
  canExitVehicle: true,
  canEnterCar: false,
  isTransitioning: false,
  escapeStage: 'highway',
  tookAirFireHit: false,
  onDestinationRunway: false,
  aircraftEngineState: 'off',
  aircraftEnginePct: 0,
  aircraftRotorPct: 0,
  aircraftReadyBanner: false,
  aircraftCanStartEngine: false,
  aircraftCanShutDown: false,
  aircraftCanExit: true,
  selectedLandingSite: 'lakeside',
  landingSites: [],
  aircraftDamageTier: 'none',
  flightShieldActive: false,
  flightShieldState: 'none',
  flightRingStreak: 0,
  unshieldedAirHits: 0,
  mgBurstWarning: false,
  samWarningActive: false,
  samCountdownSec: 0,
  samDangerX: null,
  samDangerZ: null,
  samDangerRadius: 30,
  goAroundRecommended: false,
  airborneAttackSuppressed: false,
  groundResponseTimerSec: null,
  groundResponseActive: false,
  getawayCarRevealed: false,
  getawayCarDistM: null,
  getawayCheckpointDistM: null,
  getawayCollisions: 0,
  controlledTouchdownAchieved: false,
  careerLevel: 2,
  levelMaxPursuit: 2,
  levelCheckpointDistM: 120,
  levelPursuitCleared: true,
  ringSpeedUpgradePct: 0,
  ringMilestoneBanner: null,
  rocketUnlocked: false,
  rocketCharges: 0,
  rocketCanLaunch: false,
  rocketActive: false,
  rocketTimeLeftSec: 0,
  rocketLandNowCue: false,
  pullOverGraceSec: null,
  pullOverReason: null,
  roadblockStopReady: false,
  roadblockClearedBanner: false,
  steeringAssist: false,
  autoBrake: false,
  slowerHazards: false,
  extraGroundTime: false,
  reducedMotion: false,
  gamepadConnected: false,
  hardMode: false,
  runElapsedSec: 15,
  miniObjectiveLabel: null,
  miniObjectiveStatus: 'active',
  alertReasonBanner: null,
  setPieceBanner: null,
  kachingweTrust: 0,
  joeTrust: 0,
  kachingweDistM: null,
  spikeStripAheadDistM: null,
  livestockAheadDistM: null,
  heliSpotterSearching: false,
  inCanopyCover: false,
  activeCollectibleNearby: null,
  muteSafeCueIcon: 'none',
  upgradesNormalizedPvp: false,
  isCoopMode: false,
  coopModeKind: null,
  coopSlot: null,
  coopRole: null,
  isControlOwner: true,
  waitingForPartnerBoard: false,
  partnerBoardedDornier: false,
  partnerMode: null,
  partnerConnected: false,
  partnerDistM: null,
  canSwitchSeat: false,
  convoyScorePreview: null,
  convoyFinishedLocal: false,
  convoyFinishedPartner: false,
  landingWaypointLabel: null,
  landingWaypointDistM: null,
  landingWaypointBearingDeg: null,
  runwayHeadingDeg: 180,
  pursuitLevel: 0,
  pursuitCooldown: 0,
  canPullOver: false,
  plateAlertActive: false,
  plateAlertRemainingSec: 0,
  directorateScanning: null,
  militaryPursuitActive: false,
  militaryCooldown: 0,
  incomingFireWarning: false,
  roadblockWarningDistM: null,
  nearAircraftPrompt: null,
  nearGaragePrompt: false,
  canLandOnPad: false,
  cash: 25000,
  cleanBonusMultiplier: 1.5,
  activeJob: null,
  jobStopIndex: 0,
  jobTotalStops: 0,
  jobTimeRemainingSec: 0,
  jobTargetDistM: 0,
  jobTargetLabel: '',
  offences: [],
  flightLicenseUnlocked: false,
  flightLessonActive: false,
  flightLessonRingsLeft: 0,
  activeAirMission: 'none',
  extendedPlayActive: false,
  extendedPlayTimeSec: 0,
  extendedPlayRingsLeft: 0,
  ringPoints: 0,
  ringCombo: 0,
  ringBestCombo: 0,
  ringMultiplier: 1,
  uniqueRingsCollected: 0,
  totalUniqueRings: 18,
  bonusBranchUnlocked: false,
  fineDiscountPct: 0,
  nextRingType: null,
  nextRingDistM: null,
  handlingStatus: 'none',
  steeringDamaged: false,
  steeringRecoveryPct: 0,
  reducedGripActive: false,
  hapticsEnabled: true,
  tutorialStep: 0,
  blips: [],
  districtId: 'capitalCentre',
  districtAreas: 'Areas 14, 15, 18, 20',
  roadTier: 'boulevard',
  nextTurnCue: {
    direction: 'straight',
    distM: 170,
    labelEn: 'Northern Gateway',
    labelNy: 'Chipata cha Kumpoto',
    routeId: 'centralBoulevard',
    routePolyline: [
      [0, 190],
      [0, 100],
      [0, 20],
    ],
  },
} as TelemetrySnapshot;

const minimapHtml = renderToStaticMarkup(React.createElement(Minimap, { telemetry: mockTelemetry }));
assert(minimapHtml.includes('170m') && minimapHtml.includes('Northern Gateway'), 'Minimap missing Next Turn cue');
assert(minimapHtml.includes('>70<'), 'Minimap missing road tier speed limit badge');

const modalHtml = renderToStaticMarkup(
  React.createElement(MapFleetModal, { collectiblesFound: ['pc_1'], language: 'en', onClose: () => {} }),
);
assert(modalHtml.includes('Labelled Malawi Map Overview'));
assert(modalHtml.includes('Land Rover 4×4 SUV'), 'MapFleetModal must showcase 040 Land Rover 4x4 SUV fleet');
console.log('[OK] Minimap Next Turn cue & MapFleetModal SSR verified');

// 6. Dynamic district traffic density profiles & budget scaling
assert.equal(DISTRICT_TRAFFIC_PROFILES.capitalCentre.densityTier, 'rushHour');
assert.equal(DISTRICT_TRAFFIC_PROFILES.capitalCentre.multiLaneOffsets, true);
assert.ok(DISTRICT_TRAFFIC_PROFILES.capitalCentre.speedScale < 1.0, 'Capital Centre rush hour should run slower pace');

assert.equal(DISTRICT_TRAFFIC_PROFILES.northernGateway.densityTier, 'sparse');
assert.equal(DISTRICT_TRAFFIC_PROFILES.northernGateway.multiLaneOffsets, true);
assert.ok(DISTRICT_TRAFFIC_PROFILES.northernGateway.speedScale > 1.0, 'Northern Gateway motorway should run faster flow');

for (const preset of ['low', 'medium', 'high'] as const) {
  const capDay = computeDistrictTrafficBudget('capitalCentre', preset, 'day', false, 34);
  const oldDay = computeDistrictTrafficBudget('oldTown', preset, 'day', false, 34);
  const northDay = computeDistrictTrafficBudget('northernGateway', preset, 'day', false, 34);
  const chisambaDay = computeDistrictTrafficBudget('chisamba', preset, 'day', false, 34);
  assert.ok(capDay.targetCount > oldDay.targetCount, `Capital Centre (${capDay.targetCount}) must exceed Old Town (${oldDay.targetCount}) on ${preset}`);
  assert.ok(northDay.targetCount * 2 <= capDay.targetCount, `Northern Gateway (${northDay.targetCount}) must stay under half of Capital Centre (${capDay.targetCount}) on ${preset}`);
  assert.ok(chisambaDay.targetCount <= northDay.targetCount, `Chisamba (${chisambaDay.targetCount}) must be minimal vs Northern Gateway (${northDay.targetCount}) on ${preset}`);
}

const capHighDay = computeDistrictTrafficBudget('capitalCentre', 'high', 'day', false, 34);
const capHighNight = computeDistrictTrafficBudget('capitalCentre', 'high', 'night', false, 34);
const capHighAssist = computeDistrictTrafficBudget('capitalCentre', 'high', 'day', true, 34);
assert.equal(capHighDay.targetCount, 28);
assert.ok(capHighNight.targetCount < capHighDay.targetCount && capHighNight.targetCount >= 2);
assert.ok(capHighAssist.targetCount < capHighDay.targetCount && capHighAssist.targetCount >= 2);
assert.ok(DISTRICT_TRAFFIC_PROFILES.westRail.corridorMix.westRail >= 0.55, 'West Rail should concentrate traffic on West Rail corridor');
assert.ok(DISTRICT_TRAFFIC_PROFILES.eastbank.corridorMix.eastbank >= 0.55, 'Eastbank should concentrate traffic on Eastbank corridor');
assert.ok(DISTRICT_TRAFFIC_PROFILES.chisamba.windowMaxZ <= -165 && DISTRICT_TRAFFIC_PROFILES.chisamba.windowMinZ >= -355, 'Chisamba perimeter traffic must stay clear of runway z <= -355');

// Time-of-Day Density Manager: Morning (06:45-09:15) & Evening (16:30-19:15) Rush Hour major-road surge
const morningCap = evaluateTimeOfDayTrafficDensity({
  districtId: 'capitalCentre',
  preset: 'high',
  timeOfDay: 'dawn',
  clockHour: 8.0,
  poolCapacity: 42,
});
const eveningCap = evaluateTimeOfDayTrafficDensity({
  districtId: 'capitalCentre',
  preset: 'high',
  timeOfDay: 'dawn',
  clockHour: 17.75,
  poolCapacity: 42,
});
const middayCap = evaluateTimeOfDayTrafficDensity({
  districtId: 'capitalCentre',
  preset: 'high',
  timeOfDay: 'day',
  clockHour: 12.5,
  poolCapacity: 42,
});
const morningM1 = evaluateTimeOfDayTrafficDensity({
  districtId: 'northernGateway',
  preset: 'high',
  timeOfDay: 'dawn',
  clockHour: 8.0,
  poolCapacity: 42,
});
const middayM1 = evaluateTimeOfDayTrafficDensity({
  districtId: 'northernGateway',
  preset: 'high',
  timeOfDay: 'day',
  clockHour: 12.5,
  poolCapacity: 42,
});
const morningLocal = evaluateTimeOfDayTrafficDensity({
  districtId: 'southgate',
  preset: 'high',
  timeOfDay: 'dawn',
  clockHour: 8.0,
  poolCapacity: 42,
});
const middayLocal = evaluateTimeOfDayTrafficDensity({
  districtId: 'southgate',
  preset: 'high',
  timeOfDay: 'day',
  clockHour: 12.5,
  poolCapacity: 42,
});
const morningChisamba = evaluateTimeOfDayTrafficDensity({
  districtId: 'chisamba',
  preset: 'high',
  timeOfDay: 'dawn',
  clockHour: 8.0,
  poolCapacity: 42,
});

assert.equal(morningCap.period, 'morningRush');
assert.equal(eveningCap.period, 'eveningRush');
assert.equal(middayCap.period, 'midday');
assert.ok(morningCap.isRushHour && morningCap.isMajorRoad);
assert.ok(eveningCap.isRushHour && eveningCap.isMajorRoad);
assert.ok(
  morningCap.targetCount > middayCap.targetCount && eveningCap.targetCount > middayCap.targetCount,
  `Rush-hour Capital Centre counts (AM=${morningCap.targetCount}, PM=${eveningCap.targetCount}) must exceed midday (${middayCap.targetCount})`,
);
assert.ok(
  morningM1.targetCount > middayM1.targetCount && morningM1.spawnRateMultiplier > 1.5,
  `Morning rush M1 Motorway (${morningM1.targetCount}, spawnRate=${morningM1.spawnRateMultiplier}x) must exceed midday (${middayM1.targetCount})`,
);
assert.ok(
  morningCap.spawnRateMultiplier > morningLocal.spawnRateMultiplier &&
    morningCap.densityMultiplier > morningLocal.densityMultiplier,
  'Major roads (boulevard/motorway) must gain higher rush-hour spawn rate boost than local streets',
);
assert.ok(
  morningCap.rebalanceIntervalSec < middayCap.rebalanceIntervalSec &&
    morningCap.maxSpawnsPerCycle >= 3,
  'Major-road rush hours must accelerate spawn cadence and batch spawns per rebalance cycle',
);
assert.ok(morningLocal.targetCount >= middayLocal.targetCount);
assert.equal(morningChisamba.targetCount, 3, 'Chisamba airstrip perimeter must remain restrained even during rush hour');
assert.equal(isMajorTrafficCorridor('main'), true);
assert.equal(isMajorTrafficCorridor('westRail'), true);
assert.equal(isMajorTrafficCorridor('hills'), false);

const todManager = new TimeOfDayDensityManager('day', true, 1.0);
assert.equal(todManager.cycleToNextWindow().clockHour, 17.75); // Evening Rush
assert.equal(todManager.cycleToNextWindow().timeOfDay, 'night'); // Night
assert.equal(todManager.cycleToNextWindow().clockHour, 7.75); // Morning Rush
assert.equal(todManager.cycleToNextWindow().clockHour, 12.5); // Midday

console.log('[OK] Dynamic district traffic density & Time-of-Day rush-hour manager (AM/PM major-road spawn surge, cadence & cycling) verified');

// 7. Dynamic weather system: Lake Breeze, Highland Mist, Heat Haze & atmosphere linkage
const weatherCtrl = new DynamicWeatherController(() => 0.45);
weatherCtrl.reset('clear', 'day');

// Periodic automatic trigger after initial cooldown elapses during active gameplay
let triggeredPeriodically = false;
for (let step = 0; step < 300; step++) {
  const res = weatherCtrl.update(0.1, {
    weather: 'clear',
    timeOfDay: 'day',
    districtId: 'eastbank',
    reducedMotion: false,
    activeGameplay: true,
  });
  if (res.activeEvent !== 'none') {
    triggeredPeriodically = true;
    break;
  }
}
assert.ok(triggeredPeriodically, 'DynamicWeatherController must periodically trigger an event during active gameplay');

// Lake Breeze: high wind multiplier + scaled flight wind vector
weatherCtrl.triggerEvent('lakeBreeze', 25, true);
const breezeMods = weatherCtrl.getVisualModifiers('clear', 'day', false);
assert.equal(breezeMods.activeEvent, 'lakeBreeze');
assert.ok(breezeMods.windMultiplier >= 1.8 && breezeMods.windSpeedMs > 7.5);
const calmWind = { wx: 0, wy: 0, wz: 0 };
const breezeWind = { wx: 0, wy: 0, wz: 0 };
sampleWindVector(0, 25, 0, 12, 'clear', calmWind, 1.0);
sampleWindVector(0, 25, 0, 12, 'clear', breezeWind, breezeMods.windMultiplier);
assert.ok(Math.hypot(breezeWind.wx, breezeWind.wz) > Math.hypot(calmWind.wx, calmWind.wz) * 1.6, 'Lake Breeze must amplify flight wind gusts');

// Highland Mist: reduced visibility & fog atmosphere linkage
weatherCtrl.onAtmosphereChanged('fog', 'dawn', true);
const mistMods = weatherCtrl.getVisualModifiers('fog', 'dawn', false);
assert.equal(mistMods.activeEvent, 'highlandMist');
assert.ok(mistMods.fogDensityDelta > 0.004 && mistMods.visibilityFactor < 0.55, 'Highland Mist must reduce visibility cleanly');

// Heat Haze: midday clear shimmer, disabled on reducedMotion, and cleared when switching to night/rain
weatherCtrl.onAtmosphereChanged('clear', 'day', true);
weatherCtrl.triggerEvent('heatHaze', 25, true);
const hazeMods = weatherCtrl.getVisualModifiers('clear', 'day', false);
assert.equal(hazeMods.activeEvent, 'heatHaze');
assert.ok(hazeMods.heatHazeStrength > 0.9 && hazeMods.warmthShift > 0.04);
const hazeReduced = weatherCtrl.getVisualModifiers('clear', 'day', true);
assert.equal(hazeReduced.heatHazeStrength, 0, 'Heat haze shader shimmer must disable when reducedMotion is active');

assert.equal(isWeatherEventCompatible('heatHaze', 'rain', 'day'), false);
assert.equal(isWeatherEventCompatible('heatHaze', 'clear', 'night'), false);
weatherCtrl.onAtmosphereChanged('clear', 'night', false);
assert.equal(weatherCtrl.getStateSnapshot().targetEvent, 'none', 'Heat Haze must smoothly clear when atmosphere changes to night');
assert.ok(WEATHER_EVENT_SPECS.lakeBreeze.labelEn === 'Lake Breeze' && WEATHER_EVENT_SPECS.highlandMist.labelEn === 'Highland Mist' && WEATHER_EVENT_SPECS.heatHaze.labelEn === 'Heat Haze');
console.log('[OK] Dynamic weather system (Lake Breeze, Highland Mist, Heat Haze & atmosphere/wind/visibility links) verified');

// 8. Rural Wildlife Spawning System (Northern Gateway & Highlands)
function createDeterministicRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

const seedA = generateWildlifePlacements(26, createDeterministicRng(4021));
const seedB = generateWildlifePlacements(26, createDeterministicRng(9087));
assert.ok(seedA.length >= 18, `Expected at least 18 wildlife placements, got ${seedA.length}`);
assert.ok(
  seedA.some((p) => p.region === 'northernGateway') && seedA.some((p) => p.region === 'highlands'),
  'Wildlife placements must span both Northern Gateway and Highlands regions',
);
assert.ok(
  seedA.some((p) => p.species === 'kudu') && seedA.some((p) => p.species === 'impala'),
  'Wildlife placements must include kudu and impala species',
);
for (const sp of seedA) {
  assert.equal(
    isValidWildlifeRoadsideSpot(sp.x, sp.z),
    true,
    `Wildlife spawn (${sp.species} at ${sp.x.toFixed(1)}, ${sp.z.toFixed(1)}) must stay strictly off roads, water, and runways`,
  );
  assert.equal(getRoadSurfaceAt(sp.x, sp.z), 'gravel');
}
assert.notEqual(
  `${seedA[0].x.toFixed(2)},${seedA[0].z.toFixed(2)}`,
  `${seedB[0].x.toFixed(2)},${seedB[0].z.toFixed(2)}`,
  'Different seeds should produce randomized wildlife positions',
);

const wildlifeScene = new THREE.Scene();
const wildlifeSys = new WildlifeSystem(wildlifeScene, false, 26, createDeterministicRng(1337));
const initialStatus = wildlifeSys.getStatus();
assert.ok(initialStatus.northernGatewayCount >= 6 && initialStatus.highlandsCount >= 6);

// Player in Old Town -> all rural wildlife should be distance-culled
wildlifeSys.update(0.016, 1.0, 0, 345, 'high', false);
assert.equal(wildlifeSys.getStatus().visibleCount, 0, 'Rural wildlife must be culled when player is in Old Town');

// Player in Northern Gateway motorway -> nearby Northern Gateway herds visible
wildlifeSys.update(0.016, 2.0, 0, -180, 'high', false);
assert.ok(wildlifeSys.getStatus().visibleCount > 0, 'Northern Gateway wildlife must appear within cull radius');

// Player near Highlands -> nearby Highlands herds visible + animated smoothly
wildlifeSys.update(0.016, 3.0, 0, -430, 'medium', false);
assert.ok(wildlifeSys.getStatus().visibleCount > 0, 'Highlands wildlife must appear within cull radius');

// Low preset tightens cull distance vs High preset
wildlifeSys.update(0.016, 3.5, 0, -250, 'high', false);
const highVisible = wildlifeSys.getStatus().visibleCount;
wildlifeSys.update(0.016, 3.5, 0, -250, 'low', false);
const lowVisible = wildlifeSys.getStatus().visibleCount;
assert.ok(lowVisible <= highVisible, 'Low preset cull distance must not show more wildlife than High preset');

// Reroll randomizes spawn positions for a fresh run
const beforeRerollFirst = wildlifeSys.getStatus().spawns[0];
wildlifeSys.reroll(createDeterministicRng(7777));
const afterRerollFirst = wildlifeSys.getStatus().spawns[0];
assert.notEqual(
  `${beforeRerollFirst.x.toFixed(2)},${beforeRerollFirst.z.toFixed(2)}`,
  `${afterRerollFirst.x.toFixed(2)},${afterRerollFirst.z.toFixed(2)}`,
);
wildlifeSys.dispose();
console.log(
  `[OK] Rural wildlife spawning system (${initialStatus.northernGatewayCount} Northern Gateway, ${initialStatus.highlandsCount} Highlands, randomized herds & distance culling) verified`,
);

// 9. Capital Centre Non-Interactive Instanced Street Vendor Stalls
const vendorColliders: StaticCollider[] = [];
const vendorWorld = buildLilongwe2063City(createStubTextures(), vendorColliders);
const collidersBeforeReroll = vendorColliders.length;
const statsSeed1 = vendorWorld.rerollCapitalVendors(createDeterministicRng(1042));
const statsSeed2 = vendorWorld.rerollCapitalVendors(createDeterministicRng(8821));

assert.equal(vendorColliders.length, collidersBeforeReroll, 'Street vendor stalls must remain strictly non-interactive with zero colliders');
assert.ok(statsSeed1.stallCount >= 18, `Expected at least 18 Capital Centre vendor stalls, got ${statsSeed1.stallCount}`);
assert.ok(statsSeed1.canopyStallCount > 0 && statsSeed1.umbrellaKioskCount > 0, 'Capital Centre must mix canopy stalls and umbrella kiosks');
assert.ok(statsSeed1.fruitBasketCount > 0, 'Capital Centre vendors must include instanced fruit baskets');
assert.ok(statsSeed1.craftDisplayCount > 0, 'Capital Centre vendors must include instanced craft displays');
assert.ok(statsSeed1.clayPotCount > 0 && statsSeed1.fabricStackCount > 0 && statsSeed1.crateCount > 0);
assert.equal(statsSeed1.instancedMeshCount, 11);

for (const p of statsSeed1.placements) {
  assert.equal(
    isValidCapitalVendorSpot(p.x, p.z, vendorColliders),
    true,
    `Vendor stall ${p.id} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) must sit cleanly on pedestrian sidewalk/plaza off tarmac`,
  );
  assert.equal(getRoadSurfaceAt(p.x, p.z), 'gravel');
}

// Verify Capital Centre vendor group uses InstancedMesh and streams out with Capital Centre sector
const capitalGroup = vendorWorld.getSector('capitalCentre');
const vendorGroup = capitalGroup.getObjectByName('capital_centre_street_vendors');
assert.ok(vendorGroup, 'capital_centre_street_vendors group must mount inside Capital Centre sector');
let vendorInstancedCount = 0;
vendorGroup.traverse((obj) => {
  if ((obj as THREE.InstancedMesh).isInstancedMesh) vendorInstancedCount++;
});
assert.equal(vendorInstancedCount, 11);

vendorWorld.update(0, -430, 5, 0.016, 'medium', 'day', { instant: true });
assert.equal(capitalGroup.visible, false, 'Capital Centre vendor stalls must stream out when player is at Chisamba');
vendorWorld.update(0, 195, 6, 0.016, 'medium', 'day', { instant: true });
assert.equal(capitalGroup.visible, true, 'Capital Centre vendor stalls must stream in inside Capital Centre');

assert.notEqual(
  `${statsSeed1.placements[0].canopyColorHex}-${statsSeed1.fruitBasketCount}-${statsSeed1.craftDisplayCount}`,
  `${statsSeed2.placements[0].canopyColorHex}-${statsSeed2.fruitBasketCount}-${statsSeed2.craftDisplayCount}`,
  'Different seeds must randomize vendor stall canopies and merchandise displays',
);
vendorWorld.dispose();
console.log(
  `[OK] Capital Centre instanced street vendor stalls (${statsSeed1.stallCount} stalls, ${statsSeed1.fruitBasketCount} fruit baskets, ${statsSeed1.craftDisplayCount} craft displays, ${vendorInstancedCount} InstancedMesh batches) verified`,
);

// 10. Expanded Tarmac Highways, City Buildings, 34-Car Traffic Pool, 5 Police + 6 040 MG Sirens & On-Foot Chasers
assert.ok(CROSS_CONNECTORS.some((c) => c.id === 'midtown_civic_185' && c.z === 185));
assert.ok(CROSS_CONNECTORS.some((c) => c.id === 'north_interchange_neg18' && c.tier === 'motorway'));
assert.ok(CROSS_CONNECTORS.some((c) => c.id === 'highlands_link_neg110' && c.tier === 'motorway'));
assert.equal(getRoadSurfaceAt(-50, 185), 'tarmac', 'Midtown Civic Cross Highway must be tarmac');
assert.equal(getRoadSurfaceAt(45, -18), 'tarmac', 'M1 North Merge Highway must be tarmac');
assert.equal(getRoadSurfaceAt(-60, -110), 'tarmac', 'Highlands Link Motorway must be tarmac');
assert.equal(getRoadSurfaceAt(-104, 340), 'tarmac', 'Outer West Urban Ring arm must be tarmac');
assert.equal(getRoadSurfaceAt(104, 340), 'tarmac', 'Outer East Urban Ring arm must be tarmac');

const expandedColliders: StaticCollider[] = [];
const expandedCity = buildLilongwe2063City(createStubTextures(), expandedColliders);
assert.equal(expandedColliders.some((c) => c.label.toLowerCase().includes('roundabout')), false,
  'The redesigned Capital Centre crossroads must not retain circular island or splitter colliders');
assert.equal(getRoadSurfaceAt(0, 260), 'tarmac', 'The new Capital Centre intersection must remain a valid road surface');
assert.equal(getRoadSurfaceAt(-24, 282), 'gravel', 'The new junction apron must not expand into unrelated roadside terrain');
assert.ok(
  expandedColliders.length >= 48,
  `Expected at least 48 city building/structure colliders across districts, got ${expandedColliders.length}`,
);
assert.ok(
  expandedColliders.filter((c) => c.label.startsWith('transit-shelter-')).length >= 5,
  'All 5 kerbside transit shelters must have physical colliders',
);
assert.ok(
  expandedColliders.some((c) => c.label === 'northern-gateway-flyover-support-pier') &&
    expandedColliders.some((c) => c.label === 'capital-centre-flyover-support-pier'),
  'Grade-separated flyovers must register off-carriageway straddle support pier colliders',
);
assert.ok(
  expandedColliders.some((c) => c.label === 'highway-gantry-post') &&
    expandedColliders.some((c) => c.label === 'ev-canopy-post') &&
    expandedColliders.some((c) => c.label.startsWith('district-landmark-')),
  'Gantries, EV canopy posts, and district landmarks must participate in static collision',
);
for (const c of expandedColliders) {
  if (
    c.label === 'rail-overpass-pier' ||
    c.label === 'weighbridge-booth' ||
    c.label === 'capital-boulevard-median' ||
    c.label === 'bridge-guardrail' ||
    c.label.endsWith('-flyover-guardrail') ||
    c.label.endsWith('-flyover-support-pier')
  ) continue;
  const cx = (c.minX + c.maxX) / 2;
  const cz = (c.minZ + c.maxZ) / 2;
  assert.equal(
    getRoadSurfaceAt(cx, cz),
    'gravel',
    `City building ${c.label} at (${cx.toFixed(1)}, ${cz.toFixed(1)}) must not block tarmac roadways`,
  );
}
expandedCity.dispose();

assert.equal(LANDMARKS.directorateZones.length, 6, 'Expected 6 Road Traffic Directorate 040 MG patrol units');
assert.ok(LANDMARKS.directorateZones.some((d) => d.route === 'westRail'));
assert.ok(LANDMARKS.directorateZones.some((d) => d.route === 'eastbank'));
assert.equal(LEVEL_DEFS[5].activePoliceCount, 5);
assert.equal(LEVEL_DEFS[5].activeDirectorateCount, 6);

const dirRig = createDirectorateCar(createStubTextures(), '040 MG 002');
assert.ok(dirRig.blueBeacon && dirRig.amberBeacon, 'Directorate 040 Land Rover must feature dual-tone flashing lightbar');
assert.equal(dirRig.wheels.length, 4, 'Directorate 040 Land Rover must have 4 articulated wheels');
assert.equal(dirRig.frontSteerPivots.length, 2, 'Directorate 040 Land Rover must have 2 front steer pivots');
dirRig.root.updateMatrixWorld(true);
const dirBox = new THREE.Box3().setFromObject(dirRig.root);
assert.ok(dirBox.max.y > 2.0, `Directorate 040 Land Rover 4x4 SUV height (${dirBox.max.y.toFixed(2)}m) must exceed sedan height`);

const dornierRig = createDornier228(textures);
assert.ok(dornierRig.propL && dornierRig.propR && dornierRig.aileronL && dornierRig.rudder, 'Dornier 228 must have twin propellers and flight control surfaces');
const playerChar = createPlayerCharacter();
assert.ok(playerChar.hips && playerChar.headGroup && playerChar.armLPivot && playerChar.legRPivot);

const policeFootRig = createPoliceOfficerCharacter();
const dirFootRig = createDirectorateOfficerCharacter();
assert.ok(policeFootRig.root.children.length > 0 && dirFootRig.root.children.length > 0);
// Confirm continuous siren audio API handles on-foot active=false + sirenActive=true without error
soundEngine.updateContinuous({
  active: false,
  mode: 'car',
  speedRatio: 0,
  pursuitLevel: 1,
  altitudeM: 0,
  sirenActive: true,
});
console.log(
  `[OK] Expanded tarmac highways, ${expandedColliders.length} city building colliders, 040/990 siren fleets & on-foot chasers verified`,
);

// 11. Pursuit Containment Tactics, 040 Aggression Edge & Dual On-Foot Deployment
const aheadIxZ = findUpcomingIntersectionZ(230, 18, 0);
assert.ok(aheadIxZ < 230 && aheadIxZ >= 35, `Expected intersection Z ahead of heading North from z=230, got ${aheadIxZ}`);

const tactics = computeContainmentAssignments({
  playerX: 0,
  playerZ: 215,
  playerHeading: 0,
  playerSpeed: 2.5,
  onFoot: false,
  pursuitLevel: 2,
  plateAlertActive: true,
  units: [
    { id: '990_0', kind: 'police', x: -3, z: 220, chasing: true },
    { id: '040_0', kind: 'directorate', x: 3, z: 212, chasing: true },
    { id: '990_1', kind: 'police', x: 5, z: 230, chasing: true },
    { id: '040_1', kind: 'directorate', x: -6, z: 232, chasing: true },
  ],
});
assert.equal(tactics.blockerAssigned, true);
assert.equal(tactics.isBoxedIn, true, 'Two+ close chasing units on slow player must flag isBoxedIn');
const leadBlocker = tactics.assignments.find((a) => a.role === 'blockerFront');
assert.ok(leadBlocker && leadBlocker.kind === 'directorate', '040 Directorate Land Rover must take lead blockerFront role');
const rolesPresent = new Set(tactics.assignments.map((a) => a.role));
assert.ok(rolesPresent.has('flankLeft') && rolesPresent.has('flankRight') && rolesPresent.has('rearRammer'));

const engineSrc = fs.readFileSync(new URL('../src/game/MalawiEngine.ts', import.meta.url), 'utf8');
assert.ok(engineSrc.includes('directorateFootChasers') && engineSrc.includes('policeFootChasers'), 'Engine must deploy both 990 and 040 officers on foot');
assert.ok(engineSrc.includes('computeContainmentAssignments'), 'Engine must invoke intersection containment tactics');
console.log('[OK] 040 Land Rover SUV, intersection containment tactics & dual 990/040 on-foot chasers verified');

// 12. 14 Flyable 3D Aircraft & Helicopters + Local Sketchfab/CC0 GLB Asset Integrity
assert.equal(AIRCRAFT_KIND_ORDER.length, 14, 'Must support 14 distinct flyable aircraft and helicopters');
const planeCount = AIRCRAFT_KIND_ORDER.filter((k) => isFixedWingKind(k)).length;
const heliCount = AIRCRAFT_KIND_ORDER.filter((k) => isHelicopterKind(k)).length;
assert.equal(planeCount, 9, 'Expected 9 flyable fixed-wing airplanes');
assert.equal(heliCount, 5, 'Expected 5 flyable helicopters/rotorcraft');
for (const kind of AIRCRAFT_KIND_ORDER) {
  const prof = AIRCRAFT_PROFILES[kind];
  const spot = AIRCRAFT_PARKING_SPOTS[kind];
  assert.ok(prof && prof.label.length > 0 && prof.maxAirspeedMs > 25, `Invalid profile for ${kind}`);
  assert.ok(spot && spot.z <= -360, `Aircraft ${kind} parking pad must be inside Chisamba Airfield (z <= -360)`);
  const rig = createBaseAircraftRig(kind, textures);
  assert.ok(rig.root.children.length > 0, `Base aircraft rig for ${kind} must have child meshes`);
}
const expectedGlbFiles = [
  'car_gt3.glb',
  'car_muscle.glb',
  'car_police.glb',
  'car_scout_4x4.glb',
  'car_ranger_4x4.glb',
  'car_truck.glb',
  'car_sedan.glb',
  'car_suv.glb',
  'car_taxi.glb',
  'car_pickup.glb',
  'car_bus.glb',
  'car_hatchback.glb',
  'regional_turboprop.glb',
  'light_cessna.glb',
  'twin_piston.glb',
  'business_jet.glb',
  'fighter_f15.glb',
  'fighter_prop.glb',
  'cargo_freighter.glb',
  'airliner_a320.glb',
  'glider.glb',
  'heli_light.glb',
  'heli_heavy.glb',
  'heli_medevac.glb',
  'evtol.glb',
  'heavy_drone.glb',
];
for (const file of expectedGlbFiles) {
  const absPath = new URL(`../public/models/${file}`, import.meta.url);
  assert.ok(fs.existsSync(absPath), `Missing GLB asset /public/models/${file}`);
  assert.ok(fs.statSync(absPath).size > 1000, `Empty GLB asset /public/models/${file}`);
}
assert.ok(
  modalHtml.includes('Chisamba Launch Air Fleet (3 Featured') &&
    modalHtml.includes('14 Reserve') &&
    modalHtml.includes('Show All 14 Airframes'),
);
console.log(`[OK] 14 flyable 3D aircraft & helicopters + ${expectedGlbFiles.length} local GLB models verified`);

// 13. Solid OBB Traffic Collisions, Overtaking, Forward Heading Orientation, Hover Bikes, Expanded City & Car Selection
assert.ok(Math.abs(headingFromVelocityXZ(0, -10) - 0) < 1e-6, 'Northbound velocity must yield heading 0');
assert.ok(Math.abs(Math.abs(headingFromVelocityXZ(0, 10)) - Math.PI) < 1e-6, 'Southbound velocity must yield heading PI');
for (const zProbe of [50, 0, -50]) {
  const dx = roadCenterX(zProbe - 1) - roadCenterX(zProbe + 1);
  const expected = headingFromVelocityXZ(dx, -2);
  const tangent = roadTangentAngle(zProbe);
  assert.ok(Math.abs(tangent - expected) < 1e-6, `roadTangentAngle(${zProbe}) must align with forward -Z velocity`);
}

// Solid vehicle OBB separation
const obbBodies: SolidObbBody[] = [
  { id: 'carA', kind: 'sedan', x: 0, z: 100, heading: 0, speed: 12, dir: -1 },
  { id: 'carB', kind: 'minibus', x: 0.4, z: 101.2, heading: 0, speed: 16, dir: -1 },
  { id: 'truckC', kind: 'truck', x: -0.3, z: 99.1, heading: 0.1, speed: 10, dir: -1 },
];
const resolvedCount = resolveSolidVehiclePairs(obbBodies, 4);
assert.ok(resolvedCount > 0, 'Overlapping OBB vehicles must trigger collision resolution');
for (let i = 0; i < obbBodies.length; i++) {
  for (let j = i + 1; j < obbBodies.length; j++) {
    const overlap = testVehicleObbOverlap(obbBodies[i], obbBodies[j], 0);
    assert.equal(overlap.collided, false, `Resolved OBB vehicles ${obbBodies[i].id} & ${obbBodies[j].id} must not overlap`);
  }
}

// Overtaking slow lead car & dodging lane-blocking obstacle
const overtakeSlowRes = planTrafficLaneAndOvertake({
  selfIndex: 0,
  selfKind: 'sedan',
  corridor: 'm1',
  x: -3.2,
  z: 120,
  dir: -1,
  laneOffset: -3.2,
  targetLaneOffset: -3.2,
  desiredCruiseSpeed: 18,
  currentSpeed: 18,
  laneChangeCooldown: 0,
  multiLaneAllowed: true,
  roadCenterAtZ: 0,
  candidateLanes: [-3.2, -7.0],
  vehicles: [
    { id: 'self', kind: 'sedan', x: -3.2, z: 120, heading: 0, speed: 18, dir: -1 },
    { id: 'slowLead', kind: 'truck', x: -3.2, z: 105, heading: 0, speed: 6, dir: -1 },
  ],
  obstacles: [],
});
assert.ok(
  overtakeSlowRes.laneChanged && Math.abs(overtakeSlowRes.targetLaneOffset - -7.0) < 0.01,
  'Fast sedan must change lanes to overtake slow lead truck',
);

const dodgeObstacleRes = planTrafficLaneAndOvertake({
  selfIndex: 0,
  selfKind: 'ev',
  corridor: 'm1',
  x: -3.2,
  z: 120,
  dir: -1,
  laneOffset: -3.2,
  targetLaneOffset: -3.2,
  desiredCruiseSpeed: 16,
  currentSpeed: 16,
  laneChangeCooldown: 0,
  multiLaneAllowed: true,
  roadCenterAtZ: 0,
  candidateLanes: [-3.2, -7.0],
  vehicles: [{ id: 'self', kind: 'ev', x: -3.2, z: 120, heading: 0, speed: 16, dir: -1 }],
  obstacles: [{ x: -3.2, z: 102, radius: 1.5, blocksLane: true }],
});
assert.ok(
  dodgeObstacleRes.laneChanged && Math.abs(dodgeObstacleRes.targetLaneOffset - -7.0) < 0.01,
  'Traffic car must change lanes around blocking road obstacle',
);

// Futuristic Police & Directorate Hover Bikes
const policeHover = createPoliceHoverBike(textures);
const dirHover = createDirectorateHoverBike(textures, '040 MG 002');
assert.ok(policeHover.repulsorRings.length >= 2 && policeHover.thrusterCones.length >= 2);
assert.ok(policeHover.blueBeaconL && policeHover.blueBeaconR && policeHover.rider.hips);
assert.ok(dirHover.repulsorRings.length >= 2 && dirHover.thrusterCones.length >= 2 && dirHover.amberBeacon);
assert.equal(dirHover.plate, '040 MG 002');

// Expanded world bounds, procedural road network & dense non-overlapping city buildings
assert.ok(WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX >= 1300, 'World X span must exceed 1300m');
assert.ok(WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ >= 1650, 'World Z span must exceed 1650m');
const procRoads = getActiveProceduralRoads();
assert.ok(procRoads.length >= 30, `Expected >=30 procedural roads, got ${procRoads.length}`);
const sampleProcRoad = procRoads.find((r) => r.kind === 'randomStreet')!;
assert.ok(sampleProcRoad, 'Procedural network must include randomStreet segments');
assert.equal(
  isOnProceduralRoad((sampleProcRoad.x1 + sampleProcRoad.x2) * 0.5, (sampleProcRoad.z1 + sampleProcRoad.z2) * 0.5),
  true,
);
const procBuildings = generateProceduralBuildings(
  2063,
  (x, z) => getRoadSurfaceAt(x, z) === 'tarmac',
  [],
  [],
);
assert.ok(procBuildings.length >= 300, `Expected >=300 procedural city buildings, got ${procBuildings.length}`);
for (let i = 0; i < Math.min(80, procBuildings.length); i++) {
  const b = procBuildings[i];
  assert.equal(
    getRoadSurfaceAt(b.x, b.z),
    'gravel',
    `Procedural building ${b.id} must not overlap any tarmac road`,
  );
}

// Selectable 11 player cars + TitleScreen home clean check + GarageModal SSR check
assert.equal(PLAYER_CARS.length, 11, 'Expected 11 selectable player cars');
for (const car of PLAYER_CARS) {
  const spec = getPlayerCarSpec(car.id);
  assert.equal(spec.id, car.id);
  assert.ok(spec.topSpeedMult > 0.7 && spec.tarmacGripMult > 0.8 && spec.steerMult > 0.7);
}
const defaultSave = createDefaultSaveV2();
const titleHomeHtml = renderToStaticMarkup(
  React.createElement(TitleScreen, {
    selectedMode: 'career',
    onSelectMode: () => {},
    selectedLevel: 1,
    onSelectLevel: () => {},
    selectedRole: 'driver',
    onSelectRole: () => {},
    selectedFleetId: '040 MG 001',
    onSelectFleetId: () => {},
    selectedCarId: 'car_gt3',
    onSelectCar: () => {},
    selectedLawVehicle: 'hoverBike',
    onSelectLawVehicle: () => {},
    language: 'en',
    progress: defaultSave.progress,
    save: defaultSave,
    hardMode: false,
    onToggleHardMode: () => {},
    onResumeCheckpoint: () => {},
    onOpenGarage: () => {},
    onOpenAchievements: () => {},
    onOpenChallenges: () => {},
    onOpenSettings: () => {},
    onOpenHowToPlay: () => {},
    onStart: () => {},
    onOpenCoopLobby: () => {},
    onOpenMapFleet: () => {},
  }),
);
assert.ok(titleHomeHtml.includes('Play') && !titleHomeHtml.includes('Select Your Car'));

const garageHtml = renderToStaticMarkup(
  React.createElement(GarageModal, {
    cash: 25000,
    upgrades: DEFAULT_UPGRADES,
    cosmetics: DEFAULT_COSMETICS,
    completedLevels: { 1: true, 2: false, 3: false, 4: false, 5: false },
    collectedIds: [],
    radioTrack: defaultSave.radioTrack,
    language: 'en',
    onBuyUpgrade: () => {},
    onSelectTyreCompound: () => {},
    onSelectOrBuyLivery: () => {},
    onSelectOrBuyPlate: () => {},
    onSelectOrBuyOutfit: () => {},
    onSelectOrBuyBoostFx: () => {},
    onSelectCarModel: () => {},
    onSelectLawVehicle: () => {},
    onSelectRadioTrack: () => {},
    onClose: () => {},
  }),
);
assert.ok(garageHtml.includes('Auntie Mercy'));
console.log(
  `[OK] Solid OBB collisions, overtaking, forward headings, hover bikes, ${procRoads.length} procedural roads, ${procBuildings.length} buildings & 11 selectable cars verified`,
);

// 13. Outer-District Traffic, People, Businesses & Patrols across All Quadrants
const ewOvertakeRes = planTrafficLaneAndOvertake({
  selfIndex: 0,
  selfKind: 'sedan',
  corridor: 'southBypass',
  axis: 'x',
  x: -100,
  z: 540 - 3.5,
  dir: 1,
  laneOffset: -3.5,
  targetLaneOffset: -3.5,
  desiredCruiseSpeed: 18,
  currentSpeed: 18,
  laneChangeCooldown: 0,
  multiLaneAllowed: true,
  roadCenterAtZ: 540,
  candidateLanes: [-3.5, -6.8],
  vehicles: [
    { id: 'self', kind: 'sedan', x: -100, z: 540 - 3.5, heading: -Math.PI / 2, speed: 18, dir: 1 },
    { id: 'slowTruck', kind: 'truck', x: -85, z: 540 - 3.5, heading: -Math.PI / 2, speed: 6, dir: 1 },
  ],
  obstacles: [],
});
assert.ok(
  ewOvertakeRes.laneChanged && Math.abs(ewOvertakeRes.targetLaneOffset - -6.8) < 0.01,
  'Eastbound E-W traffic must overtake slow lead truck onto outer left lane (-6.8m)',
);

const ewObstacleRes = planTrafficLaneAndOvertake({
  selfIndex: 0,
  selfKind: 'ev',
  corridor: 'northRing',
  axis: 'x',
  x: 40,
  z: -760 + 3.5,
  dir: -1,
  laneOffset: 3.5,
  targetLaneOffset: 3.5,
  desiredCruiseSpeed: 16,
  currentSpeed: 16,
  laneChangeCooldown: 0,
  multiLaneAllowed: true,
  roadCenterAtZ: -760,
  candidateLanes: [3.5, 6.8],
  vehicles: [{ id: 'self', kind: 'ev', x: 40, z: -760 + 3.5, heading: Math.PI / 2, speed: 16, dir: -1 }],
  obstacles: [{ x: 22, z: -760 + 3.5, radius: 1.5, blocksLane: true }],
});
assert.ok(
  ewObstacleRes.laneChanged && Math.abs(ewObstacleRes.targetLaneOffset - 6.8) < 0.01,
  'Westbound E-W traffic must dodge blocking obstacle into outer left lane (+6.8m)',
);

// Validate every outer shopfront & vendor spot stays off tarmac/rail/rivers/airfields/Lake Malawi
let validShopfronts = 0;
for (const sf of OUTER_SHOPFRONT_SPECS) {
  assert.ok(
    isValidOuterBusinessSpot(sf.x, sf.z, sf.w * 0.5, sf.d * 0.5, []),
    `Outer shopfront ${sf.label} at (${sf.x}, ${sf.z}) must pass business spot validation`,
  );
  validShopfronts++;
}
assert.ok(validShopfronts >= 25, `Expected >=25 outer shopfronts, got ${validShopfronts}`);

let validVendors = 0;
for (const vs of OUTER_VENDOR_SLOTS) {
  assert.ok(
    isValidOuterBusinessSpot(vs.x, vs.z, 2.1, 1.4, []),
    `Outer vendor slot ${vs.id} at (${vs.x}, ${vs.z}) must pass business spot validation`,
  );
  validVendors++;
}
assert.ok(validVendors >= 45, `Expected >=45 outer vendor slots, got ${validVendors}`);

const outerVendorProbeGroup = new THREE.Group();
const outerVendorRes = populateOuterDistrictVendors(outerVendorProbeGroup, []);
assert.equal(outerVendorRes.placedSlots.length, OUTER_VENDOR_SLOTS.length);
assert.equal(outerVendorRes.instancedMeshCount, 9);

const outerTrafficCorridors = new Set(OUTER_TRAFFIC_DEFS.map((t) => t.corridor));
for (const required of [
  'westOuterFar',
  'eastCapitalOuter',
  'southM1',
  'southBypass',
  'northRing',
  'hills',
  'lakeshore',
] as const) {
  assert.ok(outerTrafficCorridors.has(required), `OUTER_TRAFFIC_DEFS must cover ${required}`);
  assert.ok(OUTER_CORRIDOR_DEFS[required], `OUTER_CORRIDOR_DEFS must define ${required}`);
}
for (const dc of DRONE_CORRIDORS) {
  assert.ok(dc.startZ >= DRONE_MIN_SAFE_Z && dc.endZ >= DRONE_MIN_SAFE_Z, `Drone ${dc.id} must obey DRONE_MIN_SAFE_Z`);
}
assert.ok(OUTER_PEDESTRIANS.some((p) => p.axis === 'x') && OUTER_PEDESTRIANS.some((p) => p.stationary));
assert.ok(OUTER_POLICE_PATROLS.length >= 6 && OUTER_DIRECTORATE_PATROLS.length >= 5 && OUTER_HOVER_BIKE_PATROLS.length >= 5);
console.log(
  `[OK] Outer-district life verified (${OUTER_TRAFFIC_DEFS.length} outer vehicles, ${OUTER_PEDESTRIANS.length} outer peds, ${validShopfronts} shopfronts, ${validVendors} vendors, ${OUTER_POLICE_PATROLS.length + OUTER_DIRECTORATE_PATROLS.length + OUTER_HOVER_BIKE_PATROLS.length} outer patrols)`,
);

// 14. Dynamic Business-Sidewalk Pedestrian Spawner & Movement Patterns
const bizPedColliders: StaticCollider[] = [];
const bizCity = buildLilongwe2063City(createStubTextures(), bizPedColliders);
const bizZones = buildBusinessSidewalkZones(bizPedColliders, bizCity.procBuildings);
assert.ok(bizZones.length >= 30, `Expected >= 30 validated business sidewalk zones, got ${bizZones.length}`);

const bizZoneDistricts = new Set(bizZones.map((z) => z.districtId));
for (const reqDist of [
  'oldTown',
  'capitalCentre',
  'eastbank',
  'southgate',
  'westMetropolis',
  'eastCapital',
  'northernGateway',
  'chisamba',
]) {
  assert.ok(bizZoneDistricts.has(reqDist), `Business sidewalk zones must cover ${reqDist}`);
}

let totalBrowseStops = 0;
for (const bz of bizZones) {
  const allowCoreMarket = bz.id.startsWith('ot_') || bz.id === 'eb_waterfront_market';
  for (const wp of bz.waypoints) {
    assert.equal(
      isSafeSidewalkPoint(wp.x, wp.z, bizPedColliders, allowCoreMarket),
      true,
      `Business zone ${bz.id} waypoint (${wp.x.toFixed(1)}, ${wp.z.toFixed(1)}) must sit cleanly on sidewalk`,
    );
  }
  for (const bs of bz.browseStops) {
    assert.equal(
      isSafeSidewalkPoint(bs.x, bs.z, bizPedColliders, allowCoreMarket),
      true,
      `Business zone ${bz.id} browse stop (${bs.x.toFixed(1)}, ${bs.z.toFixed(1)}) must sit cleanly on sidewalk`,
    );
    totalBrowseStops++;
  }
}
assert.ok(totalBrowseStops >= 45, `Expected >= 45 storefront/vendor browse stops, got ${totalBrowseStops}`);

const pedPool = createBusinessPedestrianPool(44, 2063);
const pedRng = createDeterministicRng(2063);

// Spawn in Old Town Market -> scales with preset & time of day
const otHighCount = rebalanceBusinessPedestrians(pedPool, bizZones, 0, 345, 'high', 'day', true, pedRng);
const otLowCount = rebalanceBusinessPedestrians(
  createBusinessPedestrianPool(44, 2063),
  bizZones,
  0,
  345,
  'low',
  'night',
  true,
  createDeterministicRng(2063),
);
assert.equal(otHighCount, 44);
assert.ok(otLowCount < otHighCount && otLowCount >= 8, `Low/night budget (${otLowCount}) must scale below High/day (${otHighCount})`);
assert.ok(
  pedPool.some((p) => p.active && p.zoneId.startsWith('ot_')),
  'Old Town business sidewalks must populate when player starts at Old Town Market',
);

// Live streaming to West Metropolis (x = -285, z = 250) recycles far walkers & spawns local shoppers >= 26m from player
const westActive = rebalanceBusinessPedestrians(pedPool, bizZones, -285, 250, 'high', 'day', false, pedRng);
assert.ok(westActive >= 20, `Expected >= 20 recycled/streamed pedestrians in West Metropolis, got ${westActive}`);
assert.ok(
  pedPool.some((p) => p.active && Math.hypot(p.x - -285, p.z - 250) < 225),
  'Dynamic pedestrian pool must stream active walkers onto West Metropolis business sidewalks',
);
for (const p of pedPool) {
  if (!p.active) continue;
  const distFromWestPlayer = Math.hypot(p.x - -285, p.z - 250);
  assert.ok(distFromWestPlayer <= 255, `Out-of-range pedestrian (${distFromWestPlayer.toFixed(1)}m) should be despawned`);
}

// Simulate 25 seconds of movement & verify both walking + browsing + vehicle stepAside work cleanly
rebalanceBusinessPedestrians(pedPool, bizZones, 0, 345, 'high', 'day', true, pedRng);
let sawWalking = false;
let sawBrowsing = false;
for (let step = 0; step < 500; step++) {
  stepBusinessPedestrians(pedPool, bizZones, {
    dt: 0.05,
    playerX: 0,
    playerZ: 500, // Keep player away first so pure browsing/strolling states run uninterrupted
    playerSpeed: 0,
    playerInVehicle: false,
    canTriggerNearMiss: false,
  });
  const stats = getBusinessPedestrianStats(pedPool, bizZones, 44);
  if (stats.walkingCount > 0) sawWalking = true;
  if (stats.browsingCount > 0) sawBrowsing = true;
}
assert.ok(sawWalking && sawBrowsing, 'Business pedestrians must actively transition between sidewalk walking and storefront browsing');

// Vehicle approach within 8m triggers clean stepAside evasion onto sidewalk
const targetPed = pedPool.find((p) => p.active)!;
const origX = targetPed.x;
const origZ = targetPed.z;
stepBusinessPedestrians(pedPool, bizZones, {
  dt: 0.05,
  playerX: origX,
  playerZ: origZ + 5.0,
  playerSpeed: 12.0,
  playerInVehicle: true,
  canTriggerNearMiss: true,
});
assert.equal(targetPed.actionState, 'steppingAside', 'Approaching car must trigger pedestrian stepAside reaction');
assert.equal(targetPed.reactionKind, 'yieldSidewalk', 'Sidewalk evasion must set yieldSidewalk reactionKind');
assert.ok(targetPed.stepAsideTimer > 0);

// Multi-tier vehicle reaction tests: headTurn, pauseWatch + cooldown recovery, ambient vehicle probe, and gaze reset
const reactPool = createBusinessPedestrianPool(12, 2063);
rebalanceBusinessPedestrians(reactPool, bizZones, 0, 345, 'high', 'day', true, createDeterministicRng(2063));
const walkerPed = reactPool.find((p) => p.active && p.actionState === 'walking')!;
walkerPed.heading = 0; // facing -Z; place ambient sedan to the side (+X, ~13.0m away) -> headTurn without pause
const sedanX = walkerPed.x + 13.0;
const sedanZ = walkerPed.z - 1.5;
for (let step = 0; step < 6; step++) {
  stepBusinessPedestrians(reactPool, bizZones, {
    dt: 0.05,
    playerX: 0,
    playerZ: 600,
    playerSpeed: 0,
    playerInVehicle: false,
    canTriggerNearMiss: false,
    nearbyVehicles: [
      { id: 'traf_0', kind: 'sedan', x: sedanX, z: sedanZ, heading: Math.PI, speed: 3.0 },
    ],
  });
}
assert.equal(walkerPed.reactionKind, 'headTurn', 'Nearby traffic vehicle within 14.5m must trigger headTurn reaction');
assert.ok(
  Math.abs(walkerPed.headLookYaw) > 0.25 && Math.abs(walkerPed.headLookYaw) <= 1.05,
  `Expected headLookYaw to rotate cleanly toward passing vehicle, got ${walkerPed.headLookYaw.toFixed(3)}`,
);

// Approaching law vehicle within pauseWatch radius pauses pedestrian briefly, then resumes walking after timer
const pausePed = reactPool.find((p) => p.active && p.id !== walkerPed.id)!;
pausePed.actionState = 'walking';
pausePed.reactionCooldown = 0;
pausePed.stepAsideTimer = 0;
stepBusinessPedestrians(reactPool, bizZones, {
  dt: 0.05,
  playerX: 0,
  playerZ: 600,
  playerSpeed: 0,
  playerInVehicle: false,
  canTriggerNearMiss: false,
  sirenOrBoostActive: true,
  nearbyVehicles: [
    { id: 'dir_0', kind: 'directorate', x: pausePed.x, z: pausePed.z + 10.5, heading: 0, speed: 9.0 },
  ],
});
assert.equal(pausePed.actionState, 'reacting', 'Approaching siren/fast vehicle must pause pedestrian in reacting state');
assert.equal(pausePed.reactionKind, 'pauseWatch');
assert.equal(pausePed.isMoving, false, 'Pedestrian pausing to watch vehicle must stop walking temporarily');

// Advance simulation with vehicle cleared -> timer expires, pedestrian resumes walking and headLookYaw damps back to 0
for (let step = 0; step < 50; step++) {
  stepBusinessPedestrians(reactPool, bizZones, {
    dt: 0.05,
    playerX: 0,
    playerZ: 600,
    playerSpeed: 0,
    playerInVehicle: false,
    canTriggerNearMiss: false,
  });
}
assert.notEqual(pausePed.actionState, 'reacting', 'Pedestrian must resume movement cleanly once pauseWatch timer expires');
assert.equal(pausePed.reactionKind, 'none', 'Reaction kind must clear when no vehicles are nearby');
assert.equal(pausePed.headLookYaw, 0, 'Head gaze must damp cleanly back to neutral forward once vehicle departs');

// Near-miss (< 1.85m) triggers startled reaction
const startlePed = reactPool.find((p) => p.active && p.id !== pausePed.id)!;
startlePed.stepAsideTimer = 0;
stepBusinessPedestrians(reactPool, bizZones, {
  dt: 0.05,
  playerX: startlePed.x + 0.5,
  playerZ: startlePed.z + 0.5,
  playerSpeed: 10.0,
  playerInVehicle: true,
  canTriggerNearMiss: true,
});
assert.equal(startlePed.reactionKind, 'startled', 'Near-miss < 1.85m must trigger startled reaction');
assert.equal(startlePed.nearMissTriggered, true);

bizCity.dispose();
console.log(
  `[OK] Dynamic business-sidewalk pedestrian & vehicle reaction system (${bizZones.length} business zones, ${totalBrowseStops} browse stops, headTurn/pauseWatch/yieldSidewalk/startled) verified`,
);

// 15. Complete Tarmacked & Connected City Road Network Verification
for (let z = 140; z >= -240; z -= 10) {
  const lx = lakeshoreLoopX(z);
  assert.equal(getRoadSurfaceAt(lx, z), 'tarmac', `Lakeshore Loop at z=${z} (x=${lx.toFixed(1)}) must be tarmac`);
  assert.ok(groundHeightAt(lx, z) >= 0, `Lakeshore Loop at z=${z} must be bridged/dry above water`);
}
for (let z = 160; z >= -240; z -= 10) {
  assert.equal(getRoadSurfaceAt(hillsLoopX(z), z), 'tarmac', `Blantyre Hills Loop at z=${z} must be tarmac`);
}
for (let z = -170; z >= -335; z -= 15) {
  assert.equal(getRoadSurfaceAt(bonusBranchX(z), z), 'tarmac', `Bonus Branch at z=${z} must be tarmac`);
}
for (let z = 258; z <= 354; z += 12) {
  assert.equal(getRoadSurfaceAt(30.3, z), 'tarmac', `Market Street Alley at z=${z} must be tarmac`);
}
assert.equal(getRoadSurfaceAt(18, 349.5), 'tarmac', 'Capital Garage Bay Spur must be tarmac');
assert.equal(getRoadSurfaceAt(50, 330), 'tarmac', 'Old Town Crossroads East must be tarmac');
assert.equal(getRoadSurfaceAt(-83, 330), 'tarmac', 'Old Town Crossroads West must be tarmac');
assert.equal(getRoadSurfaceAt(70, -75), 'tarmac', 'Lakeside Exit Road must be tarmac');
assert.equal(getRoadSurfaceAt(91, -160), 'tarmac', 'Lakeside Runway Apron Link must be tarmac');
assert.equal(getRoadSurfaceAt(-135, -74), 'tarmac', 'Highland Exit Road must be tarmac');
assert.equal(getRoadSurfaceAt(-141, -129), 'tarmac', 'Highland Runway Apron Link must be tarmac');
assert.equal(getRoadSurfaceAt(-118, -18), 'tarmac', 'Highland Plateau Ramp must be tarmac');
assert.ok(
  groundHeightAt(-116, -18) > 0 && groundHeightAt(-116, -18) < 13.5,
  'Highland Plateau Ramp must transition smoothly between 13.5m plateau and 0m M1 North Merge',
);

// Verify every procedural road endpoint snaps to an intersecting corridor/road (zero dangling stubs)
const allProcRoads = getActiveProceduralRoads();
const endpointTouchesAnotherSegment = (x: number, z: number, selfId: string): boolean => {
  // Connects to Chisamba/M1 central spine (x = roadCenterX(z) in [-840, 740]), Southgate loops (x = +-104, +-62 in [260,420]), or CROSS_CONNECTORS
  if (z >= -840 && z <= 740 && Math.abs(x - roadCenterX(z)) <= 12) return true;
  if (z >= 255 && z <= 425 && (Math.abs(Math.abs(x) - 104) <= 6 || Math.abs(Math.abs(x) - 62) <= 6)) return true;
  for (const conn of CROSS_CONNECTORS) {
    if (Math.abs(z - conn.z) <= 6 && x >= conn.minX - 6 && x <= conn.maxX + 6) return true;
  }
  for (const other of allProcRoads) {
    if (other.id === selfId) continue;
    if (distPointToSegmentSqXZ(x, z, other.x1, other.z1, other.x2, other.z2) <= 6 * 6) return true;
  }
  return false;
};
for (const r of allProcRoads) {
  assert.equal(
    endpointTouchesAnotherSegment(r.x1, r.z1, r.id),
    true,
    `Procedural road ${r.id} start (${r.x1}, ${r.z1}) must connect cleanly to another road`,
  );
  assert.equal(
    endpointTouchesAnotherSegment(r.x2, r.z2, r.id),
    true,
    `Procedural road ${r.id} end (${r.x2}, ${r.z2}) must connect cleanly to another road`,
  );
  const midX = (r.x1 + r.x2) * 0.5;
  const midZ = (r.z1 + r.z2) * 0.5;
  assert.equal(getRoadSurfaceAt(midX, midZ), 'tarmac', `Procedural road ${r.id} midpoint must be tarmac`);
}
console.log(`[OK] Complete city tarmac coverage & zero-stub road connectivity (${allProcRoads.length} segments) verified`);

console.log('ALL LILONGWE 2063 VERIFICATION CHECKS PASSED.');
