import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import {
  computeRenderResolution,
  getRenderQualityProfile,
  GovernorSnapshot,
  readInitialForceWebgl,
  RenderPipeline,
  RenderResolutionSpec,
  runWebGpuTrialDiagnostic,
  snapSunLightToShadowTexels,
  WebGpuTrialReport,
} from './renderPipeline';
import { VFXSystem } from './vfxSystem';
import { createWetRoadUniforms, patchSceneRoadMaterials, WetRoadUniforms } from './wetRoadShader';
import { getCapitalStreetlampPositions } from './roadVisuals';
import { PursuitSpillTarget, StreetlampLightTarget, VehicleLightingFX } from './vehicleLightingFX';
import { CharacterLifeController } from './characterLifeProps';
import {
  applyVehicleInteriorAndWearVisuals,
  attachVehicleInteriorAndWear,
  createVehicleWearState,
  disposeVehicleInteriorAndWear,
  stepVehicleWear,
  VehicleInteriorRig,
} from './vehicleInteriorAndWear';
import { AtmosphereFXSystem } from './atmosphereFX';
import { ActivitiesTelemetry, OpenWorldActivitiesSystem } from './openWorldActivities';
import { SpatialCityAudio } from './spatialCityAudio';
import { ALL_FUEL_AND_WASH_STOPS, MalawiLandmarksAndLife } from './malawiLandmarksAndLife';
import { buildRealisticMalawiMountainHorizon } from './realisticMountains';
import {
  TunnelLightPool,
  getTunnelRespawnPose,
  getTunnelSurfaceGrip,
  isPointInsideAnyTunnel,
  resolveTunnelWallSlide,
  sampleTunnelAt,
} from './mountainTunnels';
import { advanceFixedSteps } from './fixedStepSimulation';
import { SimulationSystemPipeline } from './simulationSystemPipeline';
import {
  applyHapticSettings,
  getHapticSettings,
  haptic,
  hapticFromGameSignal,
  scaleHapticPattern,
  stopHaptics,
} from './hapticPatterns';
import {
  RIDGE_WORLD_LAYOUT,
  RidgeClearanceOutcomeSummary,
  RidgeClearanceState,
  RidgeDifficulty,
  buildRidgeTelemetry,
  createIdleRidgeState,
  deployRidgeFlare,
  finishRidgeClearance,
  fireRidgeGun,
  fireRidgeHellfire,
  startRidgeClearanceState,
  stepRidgeClearance,
} from './ridgeClearance/ridgeClearanceMission';
import {
  RidgeClearanceRig,
  buildRidgeClearanceScene,
} from './ridgeClearance/ridgeClearanceScene';
import { computeVehicleSteeringEffects } from './vehicleHandlingPhysics';
import { computeVehiclePlanarMotion } from './vehiclePlanarMotion';
import { resolvePlanarVehicleCollision } from './vehicleCollisionImpulse';
import {
  createVehiclePowertrainState,
  createVehicleSuspensionState,
  resetVehiclePowertrainState,
  resetVehicleSuspensionState,
  stepVehiclePowertrain,
  stepVehicleSuspension,
} from './vehiclePowertrainPhysics';
import {
  createVehicleTurningState,
  getVehicleTurningSpec,
  resetVehicleTurningState,
  stepVehicleTurning,
} from './vehicleTurningPhysics';
import {
  pursuitLongitudinalRates,
  pursuitSpeedFovAddDeg,
  pursuitSurfaceGrip,
} from './pursuitHandlingTune';
import { applyVehicleRolloverImpulse, computeRolloverImpactDamage, createVehicleStabilityState, stepVehicleStability } from './vehicleStabilityPhysics';
import { computeWallCollisionResponse } from './wallCollisionResponse';
import { applyVehicleComponentDamage, createVehicleDamageState, getVehicleDamageModifiers, repairVehicleComponents, createWheelIntegrityState, damageWheelIntegrity, repairWheelIntegrity, getWheelIntegrityModifiers } from './vehicleDamage';
import {
  AirfieldComplexAnimationHooks,
  buildChisambaAirfieldComplex,
  buildDestinationRunwayComplex,
} from './airfieldBuilder';
import {
  AIRCRAFT_GLB_SPECS,
  createBaseAircraftRig,
  GenericAircraftRig,
  GlbAssetBundle,
  loadGlbAssetBundle,
  updateAircraftVisualState,
  upgradeAircraftRigWithGlb,
  upgradeDirectorate040WithGlb,
  upgradeDornier228WithGlb,
  upgradeGazelleWithGlb,
  upgradePlayerCarWithGlb,
  upgradePolice990WithGlb,
  upgradePumaWithGlb,
  upgradeTrafficActorWithGlb,
  upgradeTruckWithGlb,
} from './gltfAssets';
import {
  AccessibilitySettings,
  AirEscapeSummary,
  AircraftDamageTier,
  AircraftEngineState,
  AnprScanOverlayPayload,
  AssistSettings,
  CareerLevelId,
  Ch1EscapeRouteId,
  Ch1MissionBeat,
  Ch5Step,
  CollectibleItem,
  CoopRole,
  CoopRoomState,
  CosmeticLoadout,
  DirectorateFleetId,
  DrivingJob,
  EscapeStage,
  FineBreakdown,
  FlightShieldState,
  GamepadBindings,
  GameMode,
  GameOverReason,
  GarageUpgradesState,
  GhostSample,
  GraphicsPreset,
  HandlingStatusKind,
  KeyBindings,
  LandingSiteId,
  LawVehicleChoice,
  MapPing,
  MidRunCheckpoint,
  MinimapBlip,
  OffenceType,
  OnFootGait,
  PersistedAmbushSaveState,
  PickupToastPayload,
  PlayerCarId,
  PlayerRole,
  PoliceObjectiveStage,
  RadioMessage,
  RadioTrackId,
  RecordedOffence,
  RingType,
  RunResultDetails,
  ShowcaseCameraPreset,
  ShowcaseVariant,
  StoryBeatPayload,
  StoryChoiceId,
  TargetFps,
  DynamicWeatherEvent,
  TelemetrySnapshot,
  TimeOfDay,
  VehicleMode,
  PhotoFilter,
  WeatherMode,
} from '../types/game';
import { DEFAULT_GAMEPAD_BINDINGS, DEFAULT_KEY_BINDINGS, GAME_CONFIG } from './gameConfig';
import {
  CreditWallet,
  DEFAULT_ECONOMY_CONFIG,
  type EconomySnapshot,
  type LedgerEntry,
  type OffenceType as CreditOffenceType,
} from './creditsEconomy';
import { createDefaultHudLayout } from './saveSystem';
import { AMBUSH_CONFIG } from './ambush/ambushConfig';
import { AmbushSystem, type AmbushTickOutput } from './ambush/ambushSystem';
import { clampAmbushTopSpeedMs } from './ambush/vehicleDamageModel';
import { CRASH_DAMAGE_CONFIG } from './damage/crashDamageConfig';
import { computeNormalImpactSpeed } from './damage/damageable';
import { CrashDamageCoordinator } from './damage/crashDamageCoordinator';
import { poseRagdollCharacterRig } from './damage/ragdollController';
import { soundEngine } from '../audio/soundEngine';
import {
  AIRCRAFT_PARKING_SPOTS,
  bonusBranchX,
  calculateFineBreakdown,
  calculateSpeedingFine,
  CLONED_PLATE_INTEL,
  DRIVING_RINGS,
  DrivingRingDef,
  FINE_RECOVERY_JOB,
  FLIGHT_SHIELD_RINGS,
  getDrivableSurfaceDetail,
  getRoadSurfaceAt,
  getZoneInfo,
  groundHeightAt,
  hillsLoopX,
  isInLakeMalawiWater,
  isPositionUnderCanopy,
  lakeshoreLoopX,
  LANDING_SITES,
  LANDMARKS,
  LEVEL_DEFS,
  OFFENCE_FINES,
  ROAD_OBSTACLES,
  roadCenterX,
  RoadObstacleDef,
  roadTangentAngle,
  SCAN_DECOY_PLATES,
  SCAN_DECOY_VEHICLES,
  SIGNATURE_MISSIONS,
  SPARE_CARS,
  SpareCarDef,
  SUITABLE_ROADBLOCK_ZS,
  WANTED_PLATE,
  WORLD_BOUNDS,
} from './worldData';
import {
  isInLakeMalawiBasin,
  isOnMountainRoad,
  lakeMalawiEastShoreX,
} from './mountainRoads';
import { CAMPAIGN_CHAPTERS, STORY_REACTION_LINES } from './storyData';
import { COLLECTIBLES, getEffectiveUpgradeMultipliers, getPlayerCarSpec } from './progressionData';
import { getRadioTrackMeta, REACTIVE_NEWS_POOL, resolveDynamicRadioTrack } from './radioData';
import {
  createSeededRng,
  getActiveProceduralRoads,
  isOnProceduralRoad,
} from './proceduralCity';
import {
  CAMERA_LABELS,
  clampCameraFov,
  getCockpitEyeOffset,
  getNextCameraMode,
  isValidCameraMode,
} from './cameraPresets';
import { UI_CONFIG } from '../ui/design/uiConfig';
import { REGIONAL_SETTLEMENTS } from './regionalWorld';
import { sweptRuralActorHit, type RuralAmbientActorState } from './regionalPedestrianLife';
import { addRegionalAmbientLife, findRegionalAmbientRoute, stepRegionalAmbientGroup } from './regionalAmbientLife';
import { REGIONAL_ROAD_SEGMENTS } from './regionalRoadNetwork';
import { createRoadCrossing, shouldDispatchWitnessReport, shouldStandDownWitnessSearch, stepRoadCrossing, stepWitnessSearchTimer, sweptRoadCrossingHit, type RoadCrossingState } from './roadsideCrossings';
import {
  buildBusinessSidewalkZones,
  BusinessPedestrianAgent,
  BusinessSidewalkZone,
  createBusinessPedestrianPool,
  rebalanceBusinessPedestrians,
  stepBusinessPedestrians,
  triggerBusinessPedestrianImpact,
} from './businessPedestrians';
import { buildSignalisedCrosswalkSpawns, stepSignalisedCrossing } from './pedestrianCrossing';
import {
  PEDESTRIAN_CONFIG,
  type PedestrianChaosEvent,
  type PedestrianChaosKind,
} from './pedestrianConfig';
import {
  buildPedestrianNavGraph,
  evaluateCrossingVehicleSafety,
  type PedestrianNavGraph,
} from './pedestrianNavGraph';
import {
  computeWrappedCorridorZ,
  getPlayerCarCollisionSpec,
  getTrafficCollisionCenterElevation,
  getPedestrianApproachSpeedLimit,
  headingFromVelocityXZ,
  LaneObstacleRef,
  planTrafficLaneAndOvertake,
  isTrafficReversePathClear,
  resolvePlayerObbPush,
  resolveVehicleBodiesAgainstStaticColliders,
  resolveSolidVehiclePairs,
  resolveSweptVehiclePairs,
  shortestAngleDelta,
  SolidObbBody,
  TrafficBodyKind,
  VEHICLE_BOX_SPECS,
} from './trafficSimulation';
import { resolvePlayerTrafficCollision } from './dynamicVehicleCollision';
import { getNextGraphWaypoint, getRouteSightlineModifier } from './districtRoadGraph';
import { CityTrafficControl, CityTrafficRoute } from './cityTrafficControl';
import { stepTrafficWaypointNavigation, TrafficWaypointState } from './trafficWaypointNavigation';
import { getEmergencyYieldDirective } from './trafficEmergencyResponse';
import { advanceTrafficReverse, stepTrafficRecovery, TrafficRecoveryState } from './trafficRecovery';
import { getNextJunctionMovement, getJunctionSignalDirective, isJunctionExitBlocked } from './trafficJunctionControl';
import { getLandingProcedureCue, shouldAbortHelicopterLanding, shouldGoAroundFixedWing } from './landingGuidance';
import { applySceneVisualQuality } from './visualQuality';
import { getGradeSeparatedRoadSample, resolveGradeSeparatedSurfaceElevation } from './gradeSeparatedInterchanges';
import { computeDriverEscapePlan, PursuerThreat } from './escapeGuidance';
import { buildAnprOverlayPayload, CH1_LOCATIONS, evaluateCh1Beat } from './ch1Mission';
import {
  AIRCRAFT_KIND_ORDER,
  AIRCRAFT_PROFILES,
  AircraftKind,
  createInitialFlightState,
  FlightRigidBodyState,
  isAirVehicleMode,
  isFixedWingKind,
  isHelicopterKind,
  stepRigidBodyFlight,
} from './flightPhysics';
import {
  closestPointOnSegment3D,
  closestPointOnSegmentXZ,
  findSafeExitPosition,
  resolveCircleStaticColliders,
  sweepCircleStaticColliders,
} from './collisionPhysics';
import {
  computeContainmentAssignments,
  ContainmentAssignment,
  PursuitUnitInput,
  resolveCorridorCenterX,
} from './pursuitTactics';
import {
  AdaptiveDifficultyState,
  applySightingEvidence,
  BeliefCellPeak,
  BeliefGrid32,
  buildMercyTacticalCallout,
  computeAdaptiveModifiers,
  computeAwarenessState,
  createAdaptiveDifficultyState,
  createBeliefGrid32,
  createInitialEvidenceConfidence,
  decayEvidenceOutOfSight,
  EvidenceConfidence,
  getTopBeliefCells,
  inferEscapeHabit,
  isInSpotterCover,
  onOutfitDisguiseSwap,
  onVehicleDisguiseSwap,
  PoliceAwarenessState,
  RECOGNITION_THRESHOLD,
  recordEscapeHabit,
  resetBeliefGrid32,
  resolvePlayerPursuitHudState,
  spikeBeliefAt,
  stepBeliefGrid,
} from './policeBeliefSystem';
import {
  createProceduralTextures,
  createRoadMaterialTextures,
  disposeProceduralTextures,
  ProceduralTextureSet,
} from './textures';
import {
  applyCarCosmetics,
  applyPlayerCarCrumpleVisual,
  applyPlayerCarComponentDamageVisual,
  applyOutfitCosmetics,
  createBicycle,
  createBuilding,
  createBusStop,
  createCaptureZoneRing,
  createCargoTruckPlayer,
  createCheckpointArchway,
  createCollectibleMesh,
  createControlTower,
  createDetailedMarketStall,
  createDirectionSignBoard,
  createDirectorateCar,
  createDirectorateHoverBike,
  createDirectorateOfficerCharacter,
  createDornier228,
  createDrivingRing,
  createFishingBoat,
  createGarageFuelStation,
  createGazelleHelicopter,
  createGetawayBeacon,
  createGhostCarMesh,
  createHangar,
  createHelipad,
  createKabazaMoto,
  createLakeFerry,
  createLakeJetty,
  createLakeSailboat,
  createLegacyDirectorateCar,
  createLegacyPlayerCar,
  createLegacyPoliceCar,
  createMalawiBuildingLOD,
  createMarketSharedCache,
  createMarketStall,
  createMercyCharacter,
  createMilitaryGunship,
  createMinibus,
  createPedestrian,
  createPlateSedan,
  createPlayerCar,
  createPlayerCharacter,
  createPoliceCar,
  createPoliceHoverBike,
  createPoliceOfficerCharacter,
  createPumaHelicopter,
  createRandomCheckProp,
  createRoadblockProp,
  createRoadObstacleMesh,
  createSamDangerZoneMesh,
  createSkyRing,
  createSpareCarRing,
  createSpeedSign,
  createSpikeStripMesh,
  createTrafficLight,
  createTruck,
  createEvSedan,
  createAutonomousShuttle,
  createCargoRobot,
  createCityDrone,
  DirectorateCarRig,
  DornierRig,
  DrivingRingRig,
  GazelleRig,
  GunshipRig,
  HoverBikeRig,
  MalawiBuildingSpec,
  MarketSharedCache,
  PedestrianReactionKind,
  playCharacterClip,
  PlayerCarRig,
  PlayerCharacterRig,
  PoliceCarRig,
  posePlayerCharacter,
  PumaRig,
  registerRotatedCollider,
  setCharacterExpression,
  setHeroCarClearcoat,
  SHARED_VEHICLE_MATERIALS,
  StaticCollider,
  TrafficLightRig,
} from './models';
import { buildLilongwe2063City, CitySectorId, CityWorldHandle } from './cityBuilder';
import { getCapitalIntersectionLayout } from './capitalIntersectionLayout';
import {
  CARGO_ROBOT_LANES,
  CITY_SIGNAL_JUNCTIONS,
  CityDistrictId,
  computeRouteGuidance,
  DISTRICT_TRAFFIC_PROFILES,
  DistrictTrafficProfile,
  DRONE_CORRIDORS,
  DRONE_MIN_SAFE_Z,
  CROSS_CONNECTORS,
  eastbankRouteX,
  getDistrictAt,
  lilongweRiverZ,
  lingadziStreamZ,
  railwayTrackX,
  SHUTTLE_STOPS,
  TrafficDensityTier,
  westernFreightX,
} from './cityNetwork';
import {
  isMajorTrafficCorridor,
  TimeOfDayDensityManager,
  TimeOfDayDensitySnapshot,
  TrafficTimePeriod,
} from './trafficDensityManager';
import {
  createFrameBudgetState,
  DEFAULT_FRAME_BUDGET,
  type FrameBudgetConfig,
  type FrameBudgetState,
  qualityMultiplier,
  tickFrameBudget,
} from './frameBudget';
import {
  applyRadialDeadzone,
  rampDigitalInput,
  responseCurve,
  speedSensitiveSteerScale,
} from './inputShaping';
import { ObjectPool } from './objectPool';
import {
  bootstrapAdaptiveQuality,
  type LaunchPerfProfile,
  resolveLaunchPerfProfile,
} from './launchPerfProfile';
import {
  DYNAMIC_WEATHER_CYCLE_ORDER,
  DynamicWeatherController,
  isWeatherEventCompatible,
  WEATHER_EVENT_SPECS,
  WeatherVisualModifiers,
} from './weatherSystem';
import { WildlifeSystem } from './wildlifeSystem';
import {
  isValidOuterBusinessSpot,
  OUTER_CORRIDOR_DEFS,
  OUTER_DIRECTORATE_PATROLS,
  OUTER_HOVER_BIKE_PATROLS,
  OUTER_POLICE_PATROLS,
  OUTER_SHOPFRONT_SPECS,
  OUTER_TRAFFIC_DEFS,
  PatrolRouteId,
  TrafficCorridorId,
} from './districtLife';
import {
  ActiveRandomRoadCheck,
  evaluateRoadCheckEnforcement,
  PatrolDeploymentCandidate,
  rollRandomPatrolDeployments,
  rollRandomRoadChecks,
} from './randomTrafficChecks';
import { buildScorchersStadium, type ScorchersStadiumRig } from './scorchersStadium';
import {
  buildResidentialEstates,
  DRIVER_HOME,
  type ResidentialEstatesRig,
} from './residentialEstates';
import {
  createStadiumHideState,
  SCORCHERS_STADIUM_CENTER,
  stepStadiumState,
} from './stadiumState';
import {
  computeRecklessSwerveOffset,
  resolveRecklessProfile,
  shouldRecklessRunSignal,
  type RecklessDriverProfile,
} from './recklessTraffic';

const _weatherBaseColor = new THREE.Color();
const _weatherEventColor = new THREE.Color();

function attachInstancedFoliageWind(material: THREE.MeshStandardMaterial, timeUniform: { value: number }): void {
  const previousCompile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    previousCompile.call(material, shader, renderer);
    shader.uniforms.uZero40WindTime = timeUniform;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      '#include <common>\nuniform float uZero40WindTime;',
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
#ifdef USE_INSTANCING
      vec3 z40WindAnchor = (instanceMatrix * vec4(position, 1.0)).xyz;
#else
      vec3 z40WindAnchor = position;
#endif
      float z40WindWeight = clamp(position.y * 0.32, 0.0, 1.0);
      float z40Gust = sin(uZero40WindTime * 1.35 + z40WindAnchor.x * 0.045 + z40WindAnchor.z * 0.035);
      transformed.x += z40Gust * 0.075 * z40WindWeight;
      transformed.z += cos(uZero40WindTime * 1.1 + z40WindAnchor.x * 0.025) * 0.035 * z40WindWeight;`,
    );
  };
  material.customProgramCacheKey = () => 'zero40-instanced-foliage-wind-v1';
}

export interface EngineCallbacks {
  onTelemetry: (snapshot: TelemetrySnapshot) => void;
  onRadio: (msg: RadioMessage) => void;
  onDynamicRadioStationChange?: (track: RadioTrackId, zoneNameEn: string, zoneNameNy: string) => void;
  onCaughtOrPullOver: (
    offences: RecordedOffence[],
    surrendered: boolean,
    fineBreakdown: FineBreakdown,
  ) => void;
  onAirEscapeVictory: (summary: AirEscapeSummary) => void;
  onJobCompleted: (job: DrivingJob, payout: number, cleanBonus: number) => void;
  onFlightLessonComplete: (bonusCash: number) => void;
  onAirMissionComplete: (missionName: string, bonusCash: number) => void;
  onExtendedPlayComplete: (bonusCash: number) => void;
  onPlateAlertCleared: () => void;
  onGameOver: (reason: GameOverReason, details?: RunResultDetails) => void;
  onContextLostChange?: (lost: boolean) => void;
  onStoryTrigger?: (beat: StoryBeatPayload) => void;
  onCollectibleFound?: (item: CollectibleItem) => void;
  onCheckpointReached?: (checkpoint: MidRunCheckpoint) => void;
  onRunMetrics?: (metrics: {
    elapsedSec: number;
    pursuitCount: number;
    miniObjectivePassed: boolean;
    ringCount: number;
    ghostSamples: GhostSample[];
    hardMode: boolean;
    nearMissCount: number;
    canopyBreakCount: number;
    spikeDodgeCount: number;
    samDodgeCount: number;
    maxSpeedKmh: number;
    roadblockBayCleared: boolean;
  }) => void;
  onCoopSyncOut?: (payload: {
    sharedCar?: CoopRoomState['sharedCar'];
    sharedAircraft?: CoopRoomState['sharedAircraft'];
    getawayCar?: CoopRoomState['getawayCar'];
    selectedLandingSite?: LandingSiteId;
    playerState: Partial<CoopRoomState['players'][0]>;
  }) => void;
  onCoopOutcomeReport?: (payload: {
    status: 'victory' | 'failed';
    winnerFaction?: 'driver' | 'law';
    reason?: GameOverReason;
    stageReached: EscapeStage;
    distanceM: number;
    enemyHits: number;
    landingSpeedKmh?: number;
    driverRingScore?: number;
    driverUniqueRings?: number;
    captureMethod?: string;
    summary?: AirEscapeSummary;
  }) => void;
  onTogglePause?: () => void;
  onGamepadRoleAction?: (action: 'policePullOver' | 'directorateHandoff', pos?: { x: number; z: number }) => void;
  onAmbushPersist?: (state: PersistedAmbushSaveState) => void;
  onRidgeClearanceEnd?: (summary: RidgeClearanceOutcomeSummary) => void;
  onCoopWorldEvent?: (payload: {
    kind: PedestrianChaosKind;
    x: number;
    z: number;
    radius: number;
    intensity: number;
  }) => void;
}

interface TrafficActor {
  mesh: THREE.Group;
  kind: 'minibus' | 'truck' | 'bicycle' | 'kabaza' | 'ev' | 'shuttle' | 'sedan' | 'emergency';
  corridor?: TrafficCorridorId;
  flyoverId?: 'northern-gateway-flyover' | 'capital-centre-flyover';
  flyoverCenterZ?: number;
  axis?: 'z' | 'x';
  lockedCorridor?: boolean;
  rushHourOnly?: boolean;
  active: boolean;
  laneSlot: 0 | 1;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  heading: number;
  prevHeading: number;
  laneOffset: number;
  targetLaneOffset?: number;
  laneChangeCooldown?: number;
  overtaking?: boolean;
  dir: 1 | -1; // -1 = northbound/westbound, +1 = southbound/eastbound
  baseSpeed: number;
  speed: number;
  curSpeed: number;
  stunTimer: number;
  hitCooldown: number;
  stopPauseTimer?: number;
  lastStopId?: string;
  cityRoute?: CityTrafficRoute;
  cityRouteRevision?: number;
  cityWaypointState?: TrafficWaypointState;
  recoveryState?: TrafficRecoveryState;
  wheels?: THREE.Mesh[];
  regionalPath?: { fromX: number; fromZ: number; toX: number; toZ: number; progress: number; laneSide: -1 | 1; laneOffset: number; length: number; speedLimit: number };
  recklessProfile?: RecklessDriverProfile;
  recklessPhase?: number;
}

interface CargoRobotActor {
  mesh: THREE.Group;
  x: number;
  z: number;
  minZ: number;
  maxZ: number;
  dir: 1 | -1;
  speed: number;
  crossingZ?: number;
}

interface CityDroneActor {
  mesh: THREE.Group;
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  altitudeY: number;
  speedMs: number;
  phase: number;
}

interface PedestrianActor {
  mesh: THREE.Group;
  x: number;
  z: number;
  baseX: number;
  baseZ: number;
  phase: number;
  crosswalk: boolean;
  crossingJunctionId?: string;
  crossingSideX?: number;
  crossedThisSignalPhase?: boolean;
  stepAsideTimer: number;
  active: boolean;
  poolIndex?: number;
  headLookYaw: number;
  reactionKind: PedestrianReactionKind;
  reactionTimer: number;
  reactionCooldown: number;
}

interface PoliceActor {
  rig: PoliceCarRig;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  heading: number;
  prevHeading: number;
  speed: number;
  curSpeed: number;
  stunTimer: number;
  hitCooldown: number;
  spinVel?: number;
  patrolDir: 1 | -1;
  patrolMinZ: number;
  patrolMaxZ: number;
  route: PatrolRouteId;
  axis?: 'z' | 'x';
  regionalPatrol?: boolean;
  active?: boolean;
}

interface DirectorateActor {
  rig: DirectorateCarRig;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  heading: number;
  prevHeading: number;
  speed: number;
  curSpeed: number;
  stunTimer: number;
  hitCooldown: number;
  spinVel?: number;
  patrolDir: 1 | -1;
  minZ: number;
  maxZ: number;
  route: PatrolRouteId;
  axis?: 'z' | 'x';
  regionalPatrol?: boolean;
  active?: boolean;
}

interface HoverBikeActor {
  rig: HoverBikeRig;
  faction: 'police' | 'directorate';
  plate?: DirectorateFleetId;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  heading: number;
  prevHeading: number;
  bankRoll: number;
  speed: number;
  curSpeed: number;
  stunTimer: number;
  hitCooldown: number;
  patrolDir: 1 | -1;
  minZ: number;
  maxZ: number;
  route: PatrolRouteId;
  axis?: 'z' | 'x';
  phase: number;
  active?: boolean;
}

interface FootChaserActor {
  rig: PlayerCharacterRig;
  active: boolean;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  heading: number;
  prevHeading: number;
  walkPhase: number;
  pulseAccum: number;
  sourceIndex?: number;
}

interface DrivingRingActor {
  def: DrivingRingDef;
  rig: DrivingRingRig;
  collected: boolean;
  missed: boolean;
}

interface RoadObstacleActor {
  def: RoadObstacleDef;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  baseX: number;
  baseZ: number;
  heading: number;
  scattered: boolean;
  vx: number;
  vy: number;
  vz: number;
  rotSpeed: number;
  cooldown: number;
  triggered: boolean;
  phase: number;
  randomCrossing?: boolean;
  crossingState?: RoadCrossingState;
}

interface SpareCarActor {
  def: SpareCarDef;
  rig: PlayerCarRig;
  ring: THREE.Mesh;
  taken: boolean;
}

interface DecoySedanActor {
  plate: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  heading: number;
  speed: number;
  dir: 1 | -1;
  minZ: number;
  maxZ: number;
  route: 'main' | 'hills';
  dismissed: boolean;
}

export type PlayerCameraMode = 'chase' | 'farChase' | 'hood' | 'cockpit' | 'cinematic';

// Reusable scratch vectors (zero GC in render loop)
const _camGoal = new THREE.Vector3();
const _lookGoal = new THREE.Vector3();
const _camLocalOffset = new THREE.Vector3();
const _camLocalLook = new THREE.Vector3();
const _camEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _camQuat = new THREE.Quaternion();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class MalawiEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private renderPipeline!: RenderPipeline;
  private vfx!: VFXSystem;
  private glbBundle: GlbAssetBundle | null = null;
  private glbLoadedCount = 0;
  private glbLoadingLabel: string | null = null;
  private aircraftGlbStreamed = false;
  private lastShadowHalfSpan = 68;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private environmentTarget: THREE.WebGLRenderTarget | null = null;
  private textures!: ProceduralTextureSet;
  private isSoftwareGl = false;

  // Market cache, static wall/stall colliders & Before/After showcase state
  private marketSharedCache!: MarketSharedCache;
  private staticColliders: StaticCollider[] = [];
  private upgradedMarketGroup = new THREE.Group();
  private legacyMarketGroup = new THREE.Group();
  private mainRoadMesh!: THREE.Mesh;
  private mainRoadAsphaltMat!: THREE.MeshStandardMaterial;
  private mainRoadMarketMat!: THREE.MeshStandardMaterial;
  private showcaseActive = false;
  private showcaseVariant: ShowcaseVariant = 'after';
  private showcasePreset: ShowcaseCameraPreset = 'marketWalk';

  // Lighting refs for dynamic Dawn / Day / Night + Rain / Fog
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private rainPoints!: THREE.Points;
  private rainPositions!: Float32Array;
  private weather: WeatherMode = 'clear';
  private timeOfDay: TimeOfDay = 'day';
  private trafficDensityManager = new TimeOfDayDensityManager('day', true, 0.45);
  private cityTrafficControl = new CityTrafficControl();
  private trafficNetworkLoadTimer = 0;
  private lastTrafficDensitySnapshot: TimeOfDayDensitySnapshot | null = null;
  private weatherController = new DynamicWeatherController();
  private lastAppliedWeatherMods: WeatherVisualModifiers = this.weatherController.getVisualModifiers('clear', 'day', false);
  private weatherVfxAccum = 0;
  private foliageWindTime = { value: 0 };
  private wetRoadUniforms: WetRoadUniforms = createWetRoadUniforms();
  private roadWetnessLevel = 0;
  private vehicleLighting!: VehicleLightingFX;
  private rainDropTex: THREE.CanvasTexture | null = null;
  private readonly pursuitSpillBuffer: PursuitSpillTarget[] = [];
  private readonly pursuitSpillPool = new ObjectPool<PursuitSpillTarget>(
    () => ({ x: 0, y: 0, z: 0, heading: 0, kind: 'police' }),
    (item) => {
      item.x = 0;
      item.y = 0;
      item.z = 0;
      item.heading = 0;
      item.kind = 'police';
    },
    2,
    16,
  );
  private lastPlayerBraking = false;
  private playerCameraMode: PlayerCameraMode = 'chase';
  private camTransitionBlend = 1;
  private wiperPhase = 0;
  private brakeRotorGlow = 0;
  private rimScrapeAudioCooldown = 0;
  private wildlifeSystem: WildlifeSystem | null = null;

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private physicsAccum = 0;
  private disposed = false;
  private webglContextLost = false;
  private contextLostPausedByUs = false;

  private running = false;
  private paused = true;
  private titleOrbit = true;
  private gameMode: GameMode = 'career';

  private keys = new Set<string>();
  private storyInputLocked = false;
  private activeStoryBeat: StoryBeatPayload | null = null;
  private hitstopTimer = 0;
  private shakeIntensity = 0;

  // Player state
  private vehicleMode: VehicleMode = 'car';
  private groundBodyChoice: 'car' | 'truck' = 'car';
  private lawVehicleChoice: LawVehicleChoice = 'car';
  private playerX = LANDMARKS.townSpawn.x;
  private playerY = 0;
  private playerZ = LANDMARKS.townSpawn.z;
  private prevPlayerX = LANDMARKS.townSpawn.x;
  private prevPlayerY = 0;
  private prevPlayerZ = LANDMARKS.townSpawn.z;
  private playerHeading = 0;
  private prevPlayerHeading = 0;
  private playerSpeed = 0;
  private playerLateralSpeed = 0;
  private playerVertVel = 0;
  private playerRoll = 0;
  private prevPlayerRoll = 0;
  private playerPitch = 0;
  private prevPlayerPitch = 0;
  private playerHealth = 100;
  private vehicleDamage = createVehicleDamageState();
  private wheelIntegrity = createWheelIntegrityState();
  private vehicleStability = createVehicleStabilityState();
  private vehiclePowertrain = createVehiclePowertrainState();
  private vehicleTurning = createVehicleTurningState();
  private vehicleSuspension = createVehicleSuspensionState();
  private lastSlideIntensity = 0;
  private lastAbsActive = false;
  private lastTcsActive = false;
  private lastEspActive = false;
  private lastIsSliding = false;
  private driftScoreTimer = 0;
  private driftLivePts = 0;
  private boostUnderglowMesh: THREE.Mesh | null = null;
  private boostUnderglowMat: THREE.MeshBasicMaterial | null = null;
  private boostUnderglowIntensity = 0;
  private cornerChevronGroup: THREE.Group | null = null;
  private cornerChevronMats: THREE.MeshBasicMaterial[] = [];
  private crashDamage: CrashDamageCoordinator = new CrashDamageCoordinator();
  private applyingCrashDamageSync = false;
  private cargoIntegrity = 100;
  private steerSmoothed = 0;
  private digitalSteerShaped = 0;
  private smoothedCamHeading = 0;
  private walkAnimPhase = 0;

  // Parked ground vehicle transform when onFoot/flying
  private parkedCarX = LANDMARKS.townSpawn.x;
  private parkedCarY = 0;
  private parkedCarZ = LANDMARKS.townSpawn.z;
  private parkedCarHeading = 0;

  // Boost & flight assist state
  private boostCharge = 100;
  private boosting = false;
  private boostCooldownTimer = 0;
  private boostWasReady = true;
  private throttlePct = 0;
  private manualThrottleTarget: number | null = null;
  private manualCollectiveTarget: number | null = null;
  private flightAssist = true;
  private yawAssist = true;
  private hoverAssist = true;
  private flightStates: Record<AircraftKind, FlightRigidBodyState> = (() => {
    const out = {} as Record<AircraftKind, FlightRigidBodyState>;
    for (const kind of AIRCRAFT_KIND_ORDER) {
      const spot = AIRCRAFT_PARKING_SPOTS[kind];
      const fs = createInitialFlightState(spot.x, 0, spot.z, spot.heading);
      if (kind === 'puma') fs.cargoLoadKg = 1800;
      out[kind] = fs;
    }
    return out;
  })();

  // Universal Aircraft Engine Lifecycle (all 14 flyable fixed-wing & rotorcraft models)
  private aircraftEngineState: Record<AircraftKind, AircraftEngineState> = Object.fromEntries(
    AIRCRAFT_KIND_ORDER.map((k) => [k, 'off']),
  ) as Record<AircraftKind, AircraftEngineState>;
  private aircraftEngineProgress: Record<AircraftKind, number> = Object.fromEntries(
    AIRCRAFT_KIND_ORDER.map((k) => [k, 0]),
  ) as Record<AircraftKind, number>;
  private aircraftReadyBannerTimer = 0;

  // Character door / cockpit transitions
  private transitionKind: 'none' | 'exitingCar' | 'enteringCar' | 'boardingAircraft' | 'exitingAircraft' = 'none';
  private transitionTimer = 0;
  private transitionDuration = 0.85;
  private transitionTargetAircraft: AircraftKind = 'dornier228';
  private transitionTargetGetaway = false;
  private transitionStartPos = new THREE.Vector3();
  private transitionEndPos = new THREE.Vector3();

  // Escape & landing state
  private escapeStage: EscapeStage = 'market';
  private totalDistanceM = 0;
  private onFootCaptureTimer = 0;
  private radioTrack: RadioTrackId = 'marimba_market';
  private dynamicRadioEnabled = false;
  private dynamicRadioSwitchCooldown = 0;
  private tookAirFireHit = false;
  private enemyAirHitCount = 0;
  private wasAirborneThisFlight = false;
  private wasOnDestinationRunway = false;
  private dornierEscapeMode = false;

  // Extended Airborne Pursuit, Shield, Two Landing Sites & Getaway Phase
  private selectedLandingSite: LandingSiteId = 'lakeside';
  private flightShieldActive = false;
  private flightShieldState: FlightShieldState = 'none';
  private flightRingStreak = 0;
  private unshieldedAirHits = 0;
  private airAttackPhase: 'cooldown' | 'mgWarn' | 'samWarn' = 'cooldown';
  private airAttackTimer = 4.2;
  private airAttackAlternator = 0;
  private mgBurstWarning = false;
  private samWarningActive = false;
  private samCountdownSec = 0;
  private samDangerX: number | null = null;
  private samDangerZ: number | null = null;
  private samDangerRadius = 32;
  private samTickSecondLast = 99;
  private goAroundRecommended = false;
  private airborneAttackSuppressed = false;
  private lastTouchdownVertVel = 0;
  private lastTouchdownSpeedKmh = 0;
  private controlledTouchdownAchieved = false;

  private groundResponseTimerSec: number | null = null;
  private groundResponseActive = false;
  private getawayCarRevealed = false;
  private inGetawayCar = false;
  private coopPartnerInGetawayCar = false;
  private getawayCollisions = 0;
  private getawayObstacleCooldown = 0;

  // Aircraft parked states
  private gazellePos = { x: LANDMARKS.gazellePad.x, y: 0, z: LANDMARKS.gazellePad.z, h: 0.25 };
  private pumaPos = { x: LANDMARKS.pumaPad.x, y: 0, z: LANDMARKS.pumaPad.z, h: -0.25 };
  private dornierPos = {
    x: LANDMARKS.dornierPad.x,
    y: 0,
    z: LANDMARKS.dornierPad.z,
    h: LANDMARKS.dornierPad.heading,
  };
  private aircraftPositions: Record<AircraftKind, { x: number; y: number; z: number; h: number }> = (() => {
    const out = {} as Record<AircraftKind, { x: number; y: number; z: number; h: number }>;
    for (const kind of AIRCRAFT_KIND_ORDER) {
      const s = AIRCRAFT_PARKING_SPOTS[kind];
      out[kind] = { x: s.x, y: 0, z: s.z, h: s.heading };
    }
    return out;
  })();

  // Player role, stamina & vehicle-change state
  private playerRole: PlayerRole = 'driver';
  private directorateFleetId: DirectorateFleetId = '040 MG 001';
  private stamina = 100;
  private sprintExhausted = false;
  private onFootGait: OnFootGait = 'run';
  private touchJoyX = 0;
  private touchJoyY = 0;
  private currentCarDisabled = false;
  private transitionTargetSpareId: string | null = null;
  private spareCarActors: SpareCarActor[] = [];
  private disabledCarHull!: PlayerCarRig;
  private disabledCarHullVisible = false;

  // Player-playable Patrol Fleets, Hover Bikes & On-Foot Chasers
  private playerPoliceRig!: PoliceCarRig;
  private playerPoliceHoverRig!: HoverBikeRig;
  private playerDirectorateRigs!: Record<DirectorateFleetId, DirectorateCarRig>;
  private playerDirectorateHoverRig!: HoverBikeRig;
  private policeOfficerChar!: PlayerCharacterRig;
  private directorateOfficerChar!: PlayerCharacterRig;
  private policeFootChasers: FootChaserActor[] = [];
  private directorateFootChasers: FootChaserActor[] = [];
  private captureZoneRing!: THREE.Mesh;
  private officerOnFootDistM: number | null = null;
  private footChaseSirenActive = false;

  // AI Suspect & Decoys for Police / Directorate roles
  private aiSuspectRig!: THREE.Group;
  private aiSuspectChar!: PlayerCharacterRig;
  private aiSuspect = {
    x: -3.5,
    z: 356,
    heading: 0,
    speed: 22,
    active: false,
    pulledOver: false,
    stoppedCleanTimer: 0,
    onFoot: false,
    disabled: false,
    airborne: false,
  };
  private decoySedans: DecoySedanActor[] = [];

  // Police & Directorate role scoring/actions
  private policePullOverSent = false;
  private policeObjectiveTarget: { x: number; z: number; title: string } | null = null;
  private policeCollisions = 0;
  private localCaptureProgress = 0;
  private captureAttempting = false;
  private captureSoundAccum = 0;
  private scanTargetPlate: string | null = null;
  private scanTargetIsSuspect = false;
  private scanProgressPct = 0;
  private plateConfirmed = false;
  private handoffSent = false;
  private handoffInterceptTimer = 0;
  private directorateScore = 0;
  private wrongConfirmCount = 0;

  // Rigs
  private playerChar!: PlayerCharacterRig;
  private partnerChar!: PlayerCharacterRig;
  private mercyNpc: PlayerCharacterRig | null = null;
  private playerCar!: PlayerCarRig;
  private legacyPlayerCar!: PlayerCarRig;
  private showcasePolice990!: PoliceCarRig;
  private showcaseDirectorate040!: DirectorateCarRig;
  private legacyShowcasePolice990!: PoliceCarRig;
  private legacyShowcaseDirectorate040!: DirectorateCarRig;
  private partnerCar!: PlayerCarRig;
  private playerTruck!: PlayerCarRig;
  private remoteDriverCar!: PlayerCarRig;
  private remoteDriverChar!: PlayerCharacterRig;
  private remotePoliceRig!: PoliceCarRig;
  private remoteDirectorateRig!: DirectorateCarRig;
  private gazelleRig!: GazelleRig;
  private pumaRig!: PumaRig;
  private dornierRig!: DornierRig;
  private extraAircraftRigs = new Map<AircraftKind, GenericAircraftRig>();
  private gunshipRig!: GunshipRig;
  private gunshipX = 80;
  private gunshipY = 42;
  private gunshipZ = -520;
  private gunshipHeading = 0;
  private prevGunshipX = 80;
  private prevGunshipY = 42;
  private prevGunshipZ = -520;
  private prevGunshipHeading = 0;
  private gunshipActive = false;

  // Shared co-op ping pillars (tyre spray/sparks/skids handled by pooled InstancedMesh VFXSystem)
  private pingPillars: THREE.Mesh[] = [];

  // Graphics preset & frame pacing + virtual touch inputs
  private launchPerfProfile: LaunchPerfProfile = resolveLaunchPerfProfile();
  private graphicsPreset: GraphicsPreset = 'medium';
  private frameBudget: FrameBudgetState = createFrameBudgetState('medium');
  private roadTextureScale = 1;
  private targetFps: TargetFps = 60;
  private lastRenderMs = 0;
  private virtualKeys = new Set<string>();

  // Online Co-op, Convoy & 3P Online Pursuit state
  private coopModeKind: 'coopEscape' | 'coopConvoy' | 'onlinePursuit' | null = null;
  private coopSlot: 1 | 2 | 3 | null = null;
  private coopRole: CoopRole | null = null;
  private coopDriverPilotSlot: 1 | 2 | 3 = 1;
  private coopSoloAssist = false;
  private coopPartnerConnected = false;
  private coopPartnerMode: VehicleMode = 'car';
  private coopPartnerBoarded = false;
  private coopPartnerPos = { x: -3.5, y: 0, z: 378, h: 0, speed: 0, steer: 0, sprinting: false, health: 100 };
  private coopPartnerArrived = false;
  private coopLocalArrived = false;
  private coopBoardedLocal = false;
  private coopPings: MapPing[] = [];
  private onlineRemotePlayers: CoopRoomState['players'] = [];
  private coopSyncAccum = 0;
  private lastCalloutIdSeen = '';

  private trafficLightRig!: TrafficLightRig;
  private crossTrafficLightRig!: TrafficLightRig;
  private capitalTrafficLightRig!: TrafficLightRig;
  private capitalSouthTrafficLightRig!: TrafficLightRig;
  private capitalCrossTrafficLightRig!: TrafficLightRig;
  private capitalEastTrafficLightRig!: TrafficLightRig;
  private capitalLightState: 'green' | 'amber' | 'red' = 'green';
  private capitalCrossLightState: 'green' | 'amber' | 'red' = 'red';
  private lightState: 'green' | 'amber' | 'red' = 'green';
  private crossLightState: 'green' | 'amber' | 'red' = 'red';
  private landingWarningActive = false;
  private lightTimer = 0;
  private redLightCrossCooldown = 0;
  private speedCameraCooldown = 0;

  private policeActors: PoliceActor[] = [];
  private directorateActors: DirectorateActor[] = [];
  private hoverBikeActors: HoverBikeActor[] = [];
  private trafficActors: TrafficActor[] = [];
  private regionalAmbientGroups: THREE.Group[] = [];
  private solidObbScratch: SolidObbBody[] = [];
  private laneObstacleScratch: LaneObstacleRef[] = [];
  private trafficObbIdx: number[] = [];
  private policeObbIdx: number[] = [];
  private dirObbIdx: number[] = [];
  private hbObbIdx: number[] = [];
  private activeRandomRoadChecks: ActiveRandomRoadCheck[] = [];
  private randomCheckProps: { kind: 'police' | 'traffic'; group: THREE.Group }[] = [];
  private randomCheckRotationTimer = 85;
  private nearestRoadCheckTelemetry: {
    kind: 'police' | 'traffic';
    distM: number;
    labelEn: string;
    labelNy: string;
  } | null = null;
  private currentTrafficDistrict: CityDistrictId = 'oldTown';
  private targetTrafficCount = 12;
  private trafficRebalanceTimer = 0;
  private pedestrians: PedestrianActor[] = [];
  private businessSidewalkZones: BusinessSidewalkZone[] = [];
  private businessNavGraph: PedestrianNavGraph | null = null;
  private businessPedPool: BusinessPedestrianAgent[] = [];
  private businessPedRebalanceTimer = 0;
  private lastPedRebalanceX = Number.NaN;
  private lastPedRebalanceZ = Number.NaN;
  private businessPedRng: () => number = createSeededRng(2063);
  private activeChaosEvents: PedestrianChaosEvent[] = [];
  private seenCoopChaosIds = new Set<string>();
  private lastCoopWorldSeed = 0;
  private pedFrameCounter = 0;
  private lastPedSirenBroadcastSec = -10;
  private lastPedCrashBroadcastSec = -10;
  private pedDebugOverlayEnabled = false;
  private pedDebugGroup: THREE.Group | null = null;
  private pedDebugLinesGeo: THREE.BufferGeometry | null = null;
  private pedDebugLines: THREE.LineSegments | null = null;
  private pedDebugPoolRings: THREE.Mesh[] = [];
  private pedDebugBannerEl: HTMLDivElement | null = null;

  private roadblockGroup!: THREE.Group;
  private roadblockActive = false;
  private roadblockX = 0;
  private roadblockZ = 15;
  private roadblockBreached = false;
  private roadblockStopTimer = 0;
  private roadblockClearedBannerTimer = 0;

  private pullOverGraceTimer = 0;
  private pullOverReason: 'speeding' | 'redLight' | null = null;
  private pullOverOriginX = 0;
  private pullOverOriginZ = 0;
  private sustainedSpeedingTimer = 0;

  private jobBeacon!: THREE.Group;
  private aircraftMarkerRing!: THREE.Mesh;
  private destinationRunwayGroup!: THREE.Group;
  private highlandRunwayGroup!: THREE.Group;
  private proceduralHangar: THREE.Group | null = null;
  private controlTowerRadar: THREE.Object3D | null = null;
  private airfieldAnimHooks: AirfieldComplexAnimationHooks = { windsockPivots: [], windsockCones: [] };
  private getawayCarRig!: PlayerCarRig;
  private getawayBeacon!: THREE.Group;
  private getawayObstacleMesh!: THREE.Group;
  private checkpointArchMesh!: THREE.Group;
  private samDangerMesh!: THREE.Group;
  private shotWarningMesh!: THREE.Mesh;
  private skyRings: {
    mesh: THREE.Mesh;
    labelSprite?: THREE.Sprite;
    x: number;
    y: number;
    z: number;
    order?: 1 | 2 | 3;
    collected: boolean;
    isShieldRoute?: boolean;
    missed?: boolean;
  }[] = [];

  // 5-Level Career, Driving Rings, Combos, Ring Rewards, Assists & Gamepad
  private careerLevel: CareerLevelId = 5;
  private activePoliceLimit = 2;
  private activeDirectorateLimit = 3;
  private levelCheckpointWarnCooldown = 0;
  private drivingRings: DrivingRingActor[] = [];
  private collectedRingIds = new Set<string>();
  private ringPoints = 0;
  private ringCombo = 0;
  private ringBestCombo = 0;
  private bonusBranchUnlocked = false;
  private ringsEarnedBySlot: Record<1 | 2 | 3, number> = { 1: 0, 2: 0, 3: 0 };
  private lastRepairRingMilestone = 0;
  private ringSpeedUpgradePct: 0 | 5 | 10 = 0;
  private ringMilestoneBanner: string | null = null;
  private ringMilestoneBannerTimer = 0;
  private rocketUnlocked = false;
  private courierMasteryAwarded = false;
  private playerVehicleDirt = 0;
  private playerVehicleWetness = 0;
  private rocketCharges = 0;
  private rocketActive = false;
  private rocketTimeLeftSec = 0;
  private rocketVy = 0;
  private rocketLandNowAlerted = false;
  private activeSpeedingIncidentId: string | null = null;
  private assistSettings: AssistSettings = {
    steeringAssist: false,
    autoBrake: false,
    slowerHazards: false,
    extraGroundTime: false,
    reducedMotion: false,
  };
  private gamepadConnected = false;
  private gamepadAxes = { lx: 0, ly: 0, triggerAccel: 0, triggerBrake: 0, climb: false, descend: false, boost: false };
  private gamepadInteractPrev = false;
  private gamepadRocketPrev = false;
  private gamepadEnginePrev = false;
  private gamepadStartPrev = false;
  private gamepadTrimUpPrev = false;
  private gamepadTrimDownPrev = false;
  private gamepadRolePPrev = false;
  private gamepadRoleVPrev = false;
  private gamepadRoleXPrev = false;

  // Road Obstacles & Speed/Angle Handling Feedback
  private roadObstacles: RoadObstacleActor[] = [];
  private unexpectedCrossingActors: RoadObstacleActor[] = [];
  private unexpectedCrossingTimer = 22;
  private wobbleTimer = 0;
  private reducedGripTimer = 0;
  private steeringDamaged = false;
  private steeringDamagePull = 0;
  private steeringRecoveryTimer = 0;
  private handlingStatus: HandlingStatusKind = 'none';
  private handlingStatusTimer = 0;
  private hapticsEnabled = true;
  private prevHapticBoosting = false;
  private prevHapticPursuitLevel = 0;
  private prevHapticPlateAlert = false;
  private prevHapticAnprActive = false;

  // Progression & Pursuit state
  private cash = 25000;
  private flightLicenseUnlocked = true;
  private airEscapeCount = 0;
  private cleanBonusMultiplier = 1.5;
  private stopHoldTimer = 0;

  private pursuitLevel: 0 | 1 | 2 | 3 = 0;
  private pursuitTimer = 0;
  private pursuitEscapeProgress = 0;
  private witnessReportPursuitTimer = 0;
  private plateRecorded = false;
  private plateAlertActive = false;
  private plateAlertRemainingSec = 0;
  private directorateScanTimer = 0;
  private directorateScanningPlate: string | null = null;
  private containmentActive = false;
  private containmentBoxedInTimer = 0;
  private containmentIntersectionZ: number | null = null;
  private containmentCalloutCooldown = 0;
  private pursuitUnitInputsScratch: PursuitUnitInput[] = [];
  private readonly pursuitUnitInputPool = new ObjectPool<PursuitUnitInput>(
    () => ({ id: '', kind: 'police', x: 0, z: 0, chasing: false, isHoverBike: false }),
    (item) => {
      item.id = '';
      item.kind = 'police';
      item.x = 0;
      item.z = 0;
      item.chasing = false;
      item.isHoverBike = false;
    },
    24,
    96,
  );
  private containmentAssignMap = new Map<string, ContainmentAssignment>();

  private militaryPursuitActive = false;
  private militaryEscapeProgress = 0;
  private militaryEscapedReadyToLand = false;
  private incomingShotTimer = 0;
  private incomingFireWarning = false;
  private spotlightLocked = false;
  private spotlightAlertCooldown = 0;
  private pitCalloutCooldown = 0;
  private takedownCount = 0;

  private offences: RecordedOffence[] = [];
  private activeJob: DrivingJob | null = null;
  private jobStopIndex = 0;
  private jobTimeRemainingSec = 0;
  private nextJobIndex = 0;

  private flightLessonActive = false;
  private activeAirMission: 'none' | 'gazellePrecision' | 'pumaSupply' | 'dornierCargo' | 'escapeLanding' = 'none';
  private extendedPlayActive = false;
  private extendedPlayTimeSec = 0;

  private tutorialStep = 1; // 1..4, 0 = dismissed
  private radioCounter = 1;
  private telemetryAccum = 0;
  private ambientRadioTimer = 15;
  private currentTelemetryCameraLook = new THREE.Vector3(0, 2, 340);

  // Campaign Story, Upgrades, Cosmetics, Accessibility, Collectibles, Ghost, Photo Mode & Spike Strips
  private upgrades: GarageUpgradesState = {
    speed: 0,
    grip: 0,
    stealth: 0,
    tyreCompound: 'allSeason',
  };
  private cosmetics: CosmeticLoadout = {
    livery: 'zero40_teal',
    plateStyle: 'standard_ll',
    outfit: 'courier_jacket',
    boostFx: 'amber_flame',
    unlockedLiveries: ['zero40_teal'],
    unlockedPlates: ['standard_ll'],
    unlockedOutfits: ['courier_jacket'],
    unlockedBoostFx: ['amber_flame'],
  };
  private accessibility: AccessibilitySettings = {
    colorBlindMode: 'off',
    controlScale: 1.0,
    controlOpacity: 0.9,
    leftHandedTouch: false,
    oneThumbTouch: false,
    textScale: 'normal',
    shakeScale: 1.0,
    hintsDisabled: false,
    subtitlesEnabled: true,
    reducedShake: false,
    muteSafeCues: true,
    hudLayout: createDefaultHudLayout(),
    keyBindings: { ...DEFAULT_KEY_BINDINGS },
    gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
  };
  private hardMode = false;
  private storyChoices: StoryChoiceId[] = [];
  private kachingweTrust = 0;
  private joeTrust = 0;
  private notorietyScore = 0;
  private roadblockTelegraphTimer = 0;
  private slowMoTimer = 0;
  private nearMissFovPulseTimer = 0;
  private pickupToast: PickupToastPayload | null = null;
  private pickupToastTimer = 0;
  private pickupToastCounter = 1;
  private gripAlertEn: string | null = null;
  private gripAlertNy: string | null = null;
  private gripAlertTimer = 0;
  private mercyCalloutEn: string | null = null;
  private mercyCalloutNy: string | null = null;
  private mercyCalloutCooldown = 0;
  private mercyCalloutTimer = 0;
  private lastMercyCalloutText = '';
  private flapsDeployed = false;
  private gearDown = true;
  private gearManualOverride: boolean | null = null;
  private outfitSwappedCount = 0;
  private outfitSwapCooldown = 0;
  private escapeRouteLine: THREE.Line | null = null;
  private escapeRoutePositions: Float32Array | null = null;
  private approachGateGroup: THREE.Group | null = null;
  private oneTimeHintId: string | null = null;
  private oneTimeHintEn: string | null = null;
  private oneTimeHintNy: string | null = null;
  private oneTimeHintTimer = 0;
  private shownHintIds = new Set<string>();
  private currentSurfaceType: 'tarmac' | 'gravel' | 'air' = 'tarmac';
  private collectedIds = new Set<string>();
  private collectibleActors: Array<{ item: CollectibleItem; mesh: THREE.Group; collected: boolean }> = [];
  private ghostCarRig: THREE.Group | null = null;
  private ghostTrailLine: THREE.Line | null = null;
  private ghostTrailPositions: Float32Array | null = null;
  private cityWorld: CityWorldHandle | null = null;
  private cargoRobots: CargoRobotActor[] = [];
  private cityDrones: CityDroneActor[] = [];
  private playbackGhostSamples: GhostSample[] = [];
  private recordedGhostSamples: GhostSample[] = [];
  private ghostRecordAccum = 0;
  private runElapsedSec = 0;
  private runPursuitCount = 0;
  private runNearMissCount = 0;
  private runCanopyBreakCount = 0;
  private runSpikeDodgeCount = 0;
  private runSamDodgeCount = 0;
  private runMaxSpeedKmh = 0;
  private runRoadblockBayCleared = false;
  private styleScore = 0;
  private stylePendingPts = 0;
  private styleMultiplier = 1;
  private styleComboTimerSec = 0;
  private readonly styleComboMaxSec = 4.5;
  private styleLastTagEn: string | null = null;
  private styleLastTagNy: string | null = null;
  private styleLastTagTimer = 0;
  private styleBankedToastEn: string | null = null;
  private styleBankedToastTimer = 0;
  private styleOncomingAccum = 0;
  private styleDriftAccum = 0;
  private styleTerrainSkimAccum = 0;
  private styleWallSkimAccum = 0;
  private proximityRushIntensity = 0;
  private camBankRoll = 0;
  private prevGroundSpeed = 0;
  private slipstreamTimer = 0;
  private recentNearMissTimestamps: number[] = [];
  private nearMissCooldowns = new Map<string, number>();
  private reactiveNewsCursor = 0;
  private miniObjectiveStatus: 'active' | 'done' | 'failed' = 'active';
  private miniObjectiveLabel = '';
  private miniObjectiveFaults = 0;
  private setPieceBanner: string | null = null;
  private setPieceBannerTimer = 0;
  private triggeredSetPieces = new Set<string>();
  private triggeredCheckpoints = new Set<string>();
  private triggeredStoryBeats = new Set<string>();
  private alertReasonBanner: string | null = null;
  private alertReasonTimer = 0;
  private spikeStrips: Array<{ mesh: THREE.Group; x: number; z: number; active: boolean; ttl: number; dodged: boolean }> = [];
  private spikeCooldown = 0;
  private heliSpotterActive = false;
  private inCanopyCover = false;
  private activeCollectibleNearby: string | null = null;
  private photoModeActive = false;
  private photoOrbitAngle = 0.68;
  private photoOrbitPitch = 0.24;
  private photoOrbitDist = 9.2;
  private photoFov = 54;
  private photoFilter: PhotoFilter = 'none';

  // Unified Evidence Chain, Ch5 Cockpit Step, Role Progression & Deduplication
  private runSessionId = '';
  private hasDeliveryReceipt = false;
  private receiptSubmitted = false;
  private duplicateConfirmed = false;
  private hasLedger = true;
  private witnessRendezvousConfirmed = false;
  private witnessAuthenticated = false;
  private stripConfirmedByPlayer = false;
  private policeObjectiveStage: PoliceObjectiveStage = 'stopVerify';
  private shieldAbsorbedAirHit = false;
  private heavyCollisionAfterLanding = false;
  private waitingForPartnerCheckpoint = false;
  private ch4BoardingHintSent = false;
  private ch1Beat: Ch1MissionBeat = 'leaveGarage';
  private ch1RouteChoice: Ch1EscapeRouteId | null = null;
  private anprScanOverlayTimer = 0;
  private anprScanOverlayPayload: AnprScanOverlayPayload | null = null;

  // Intelligent police belief grid, evidence confidence & adaptive tactics
  private beliefGrid: BeliefGrid32 = createBeliefGrid32();
  private evidenceConf: EvidenceConfidence = createInitialEvidenceConfidence();
  private awarenessState: PoliceAwarenessState = 'unaware';
  private adaptiveDiff: AdaptiveDifficultyState = createAdaptiveDifficultyState();
  private beliefStepAccum = 0;
  private beliefTopPeaks: BeliefCellPeak[] = [];
  private evadedBannerTimer = 0;
  private spotterBlockedByCover = false;
  private activeUnitRoles = { chasers: 0, blockers: 0, spotters: 0 };
  private usedVehicleSwapInRun = false;

  // Bandit Roadblock & Ambush System & 3D Pools
  private ambushSystem!: AmbushSystem;
  private ambushBanditMeshes: Array<{ root: THREE.Group; beacon: THREE.Mesh }> = [];
  private ambushProjectileMeshes: THREE.Mesh[] = [];
  private ambushRoadblockGroup: THREE.Group | null = null;
  private ambushFlareMesh: THREE.Mesh | null = null;
  private ambushFlareHalo: THREE.Mesh | null = null;
  private ambushFootBandits: Array<{ root: THREE.Group; armPivot: THREE.Group; baton: THREE.Mesh }> = [];
  private ambushBarricadeBumpCooldown = 0;
  private lastAmbushTickOutput: AmbushTickOutput | null = null;
  private ambushCallRequested = false;
  private ambushPursuitSuppressSec = 0;
  private creditWallet: CreditWallet = new CreditWallet(0);
  private reportedAmbushId: string | null = null;
  private reportedAmbushThreat = 3;
  private ambushBusUnsubs: Array<() => void> = [];
  private ambushStepDisabledUntilSec = 0;
  private ambushStepClockSec = 0;
  private readonly ambushLoggedErrors = new Set<string>();
  private lakeBoats: Array<{
    root: THREE.Group;
    wake: THREE.Mesh | null;
    kind: 'moored' | 'fishing' | 'sailboat' | 'ferry';
    centerX: number;
    centerZ: number;
    radiusX: number;
    radiusZ: number;
    speed: number;
    phase: number;
    baseYaw: number;
    bobAmp: number;
    rollAmp: number;
    heelRad: number;
    lastX: number;
    lastZ: number;
  }> = [];
  private readonly continuousSimulation = new SimulationSystemPipeline();
  private scorchersStadium: ScorchersStadiumRig | null = null;
  private residentialEstates: ResidentialEstatesRig | null = null;
  private stadiumState = createStadiumHideState();
  private ridgeState: RidgeClearanceState = createIdleRidgeState();
  private ridgeScene: RidgeClearanceRig | null = null;
  private ridgeGunBtnHeld = false;
  private ridgeSavedReturnState: {
    x: number;
    y: number;
    z: number;
    heading: number;
    vehicleMode: VehicleMode;
  } | null = null;
  private ridgeOutcomeDelivered = false;
  private characterLife = new CharacterLifeController();
  private playerCarInterior: VehicleInteriorRig | null = null;
  private vehicleWear = createVehicleWearState();
  private atmosphereFX: AtmosphereFXSystem | null = null;
  private openWorldActivities: OpenWorldActivitiesSystem | null = null;
  private spatialCityAudio = new SpatialCityAudio();
  private malawiLandmarks: MalawiLandmarksAndLife | null = null;
  private horizonMountains: THREE.Group | null = null;
  private tunnelLightPool: TunnelLightPool | null = null;
  private inTunnel = false;
  private activeTunnelCode: string | null = null;
  private activeTunnelWet = false;
  private tunnelGripMult = 1.0;
  private tunnelStuckTimer = 0;
  private goldenHourEnabled = false;
  private lastActivitiesTelemetry: ActivitiesTelemetry = {
    fareState: 'pickupReady',
    fareLabel: 'Capital Centre',
    fareDistM: 0,
    fareRewardKw: 0,
    fareTimeLeftSec: 0,
    raceActive: false,
    raceCheckpointIndex: 0,
    raceTotalCheckpoints: 6,
    raceElapsedSec: 0,
    raceBestSec: null,
    raceDistM: 0,
    fireworksActive: false,
    honkWaveActive: false,
  };

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    const nav = typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number })
      : undefined;
    const isMobileDevice =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        /Android|iPhone|iPad|iPod|Mobile/i.test(nav?.userAgent ?? ''));
    this.launchPerfProfile = resolveLaunchPerfProfile({
      hardwareConcurrency: nav?.hardwareConcurrency,
      deviceMemoryGb: nav?.deviceMemory,
      isMobile: isMobileDevice,
    });
    this.graphicsPreset =
      this.launchPerfProfile.tier === 'ultra' ? 'high' : this.launchPerfProfile.tier;
    this.frameBudget = bootstrapAdaptiveQuality(this.launchPerfProfile.tier).state;
    this.targetFps = this.launchPerfProfile.fixedStepHz <= 30 ? 30 : 60;
    this.frameBudget.avgFrameMs = this.getFrameBudgetConfig().targetFrameMs;
    this.initRendererAndScene();
    this.buildWorld();
    this.buildActors();
    this.initAmbushSystem();
    applySceneVisualQuality(this.scene, this.renderer, this.graphicsPreset);
    this.buildRainSystem();
    this.atmosphereFX = new AtmosphereFXSystem(this.scene);
    this.atmosphereFX.indexBuildingWindows();
    this.openWorldActivities = new OpenWorldActivitiesSystem(this.scene, this.assistSettings.reducedMotion);
    this.malawiLandmarks = new MalawiLandmarksAndLife(this.scene);
    this.updateRainBudget();
    this.registerContinuousSimulationSystems();
    this.applyAtmosphere();
    this.bindEvents();
    void this.initGlbUpgrades();
    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initRendererAndScene(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xbad5ec);
    this.scene.fog = new THREE.FogExp2(0xbad5ec, 0.00056);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.4, 2400);
    this.camera.position.set(16, 10, LANDMARKS.townSpawn.z + 18);

    this.renderPipeline = new RenderPipeline(
      this.container,
      this.scene,
      this.camera,
      this.isSoftwareGl,
      readInitialForceWebgl(),
    );
    this.renderer = this.renderPipeline.renderer;

    // Use an outdoor sky for image-based reflections. A studio-room probe made
    // paint and glass reflect indoor shapes that do not exist in the game world.
    // Generate the PMREM once; the sky mesh itself is not added to the live scene.
    const skyProbe = new Sky();
    skyProbe.scale.setScalar(450000);
    const skyUniforms = skyProbe.material.uniforms;
    skyUniforms['turbidity'].value = 4.2;
    skyUniforms['rayleigh'].value = 2.6;
    skyUniforms['mieCoefficient'].value = 0.0028;
    skyUniforms['mieDirectionalG'].value = 0.84;
    const sunPosition = new THREE.Vector3();
    sunPosition.setFromSphericalCoords(1, THREE.MathUtils.degToRad(62), THREE.MathUtils.degToRad(132));
    skyUniforms['sunPosition'].value.copy(sunPosition);
    const skyScene = new THREE.Scene();
    skyScene.add(skyProbe);
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    this.environmentTarget = pmremGenerator.fromScene(skyScene, 0.035);
    this.scene.environment = this.environmentTarget.texture;
    skyProbe.geometry.dispose();
    skyProbe.material.dispose();
    pmremGenerator.dispose();

    this.vfx = new VFXSystem(this.scene);
    this.vehicleLighting = new VehicleLightingFX(this.scene);
    this.initCrashDamageSystem();

    this.hemiLight = new THREE.HemisphereLight(0x9cd0ff, 0x7a6e5a, 0.94);
    this.scene.add(this.hemiLight);

    // Crisp sunlit coastal daylight sun with tight texel-snapped shadow frustum
    this.sunLight = new THREE.DirectionalLight(0xfff5e2, 2.75);
    this.sunLight.position.set(112, 86, 360);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 15;
    this.sunLight.shadow.camera.far = 360;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.018;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this.sunLight.target.position.set(0, 0, 340);

    const rim = new THREE.DirectionalLight(0x7cc4fa, 0.42);
    rim.position.set(-100, 70, -140);
    this.scene.add(rim);

    this.textures = createProceduralTextures(this.renderer);
  }

  private buildRoadStrip(
    centerFn: (z: number) => number,
    zStart: number,
    zEnd: number,
    segs: number,
    halfW: number,
    tex: THREE.CanvasTexture,
    yLift: number,
    elevated = false,
    bumpTex?: THREE.CanvasTexture,
  ): THREE.Mesh {
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const z = zStart + (zEnd - zStart) * t;
      const cx = centerFn(z);
      const yL = (elevated ? groundHeightAt(cx - halfW, z) : 0) + yLift;
      const yR = (elevated ? groundHeightAt(cx + halfW, z) : 0) + yLift;
      verts.push(cx - halfW, yL, z);
      verts.push(cx + halfW, yR, z);
      uvs.push(0, t * (segs * 0.42));
      uvs.push(1, t * (segs * 0.42));
      if (i < segs) {
        const base = i * 2;
        indices.push(base, base + 1, base + 2);
        indices.push(base + 1, base + 3, base + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (bumpTex) {
      bumpTex.wrapS = THREE.RepeatWrapping;
      bumpTex.wrapT = THREE.RepeatWrapping;
    }
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      bumpMap: bumpTex,
      bumpScale: bumpTex ? 0.032 : 0,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.88,
      metalness: 0.03,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private buildWorld(): void {
    this.textures.roadRoughness.wrapS = THREE.RepeatWrapping;
    this.textures.roadRoughness.wrapT = THREE.RepeatWrapping;
    // 1. Extended Displaced Terrain Mesh (~2800m x 3000m covering metropolis, Lake Malawi headland & 4 mountain regions)
    const terrainGeo = new THREE.PlaneGeometry(2800, 3000, 224, 240);
    terrainGeo.rotateX(-Math.PI / 2);
    const pos = terrainGeo.attributes.position;
    const terrainColors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vz = pos.getZ(i) - 100;
      pos.setZ(i, vz);
      const vy = groundHeightAt(vx, vz);
      pos.setY(i, vy);

      // Elevation-based organic biome tinting blended over terrain texture
      let r = 1.0;
      let g = 1.0;
      let b = 1.0;
      const nearWestShore = vz < 218 && vz > -910 && vx >= 210 && vx <= 232;
      const eastShore = lakeMalawiEastShoreX(vz);
      const nearEastShore = vz < 218 && vz > -910 && Math.abs(vx - eastShore) < 26;
      if (vy < -0.15) {
        r = 0.65;
        g = 0.72;
        b = 0.78;
      } else if (nearWestShore || (nearEastShore && vy < 4.5)) {
        // Warm sandy Lake Malawi beaches
        r = 1.12;
        g = 1.04;
        b = 0.84;
      } else if (vy > 40) {
        // High granite inselberg crags & mountain rock faces
        const t = Math.min(1, (vy - 40) / 55);
        r = 0.86 - t * 0.14;
        g = 0.87 - t * 0.13;
        b = 0.88 - t * 0.09;
      } else if (vy > 3.5) {
        // Lush wooded foothills & mountain slopes
        const t = Math.min(1, (vy - 3.5) / 36.5);
        r = 1.0 - t * 0.24;
        g = 1.0 - t * 0.1;
        b = 1.0 - t * 0.26;
      }
      terrainColors[i * 3] = r;
      terrainColors[i * 3 + 1] = g;
      terrainColors[i * 3 + 2] = b;
    }
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(terrainColors, 3));
    terrainGeo.computeVertexNormals();
    const terrainMat = new THREE.MeshStandardMaterial({
      map: this.textures.terrain,
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.02,
    });
    terrainMat.customProgramCacheKey = () => 'zero40-terrain-tribiome-v1';
    terrainMat.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vTerrainWorldPos;
varying vec3 vTerrainWorldNormal;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
vec4 terWp = vec4(transformed, 1.0);
vTerrainWorldPos = (modelMatrix * terWp).xyz;
vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`,
        );

      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vTerrainWorldPos;
varying vec3 vTerrainWorldNormal;

float terHash(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}
float terNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(terHash(i), terHash(i + vec2(1.0, 0.0)), u.x),
    mix(terHash(i + vec2(0.0, 1.0)), terHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float terFbm(vec2 p) {
  float v = 0.0;
  v += 0.52 * terNoise(p);
  v += 0.28 * terNoise(p * 2.13 + vec2(7.3, -4.1));
  v += 0.14 * terNoise(p * 4.47 + vec2(-3.2, 11.8));
  v += 0.06 * terNoise(p * 9.1 + vec2(5.1, 2.7));
  return v;
}`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
vec3 terN = normalize(vTerrainWorldNormal);
float terSlope = 1.0 - clamp(abs(terN.y), 0.0, 1.0);
float terMacro = terFbm(vTerrainWorldPos.xz * 0.011);
float terDetail = terNoise(vTerrainWorldPos.xz * 0.14) * 0.6 + terNoise(vTerrainWorldPos.xz * 0.42) * 0.4;
float terStrata = sin(vTerrainWorldPos.y * 0.58 + terMacro * 5.2) * 0.5 + 0.5;

// Rich coastal grass / olive scrub / warm dry earth / stratified rock cliff palette
vec3 grassLush = vec3(0.32, 0.45, 0.21);
vec3 grassDry = vec3(0.49, 0.46, 0.26);
vec3 scrubEarth = vec3(0.56, 0.44, 0.30);
vec3 rockWarm = vec3(0.58, 0.50, 0.39);
vec3 rockSlate = vec3(0.40, 0.40, 0.38);
vec3 beachSand = vec3(0.76, 0.68, 0.52);

vec3 groundCol = mix(grassLush, grassDry, smoothstep(0.32, 0.72, terMacro));
groundCol = mix(groundCol, scrubEarth, smoothstep(0.62, 0.9, terMacro + (terDetail - 0.5) * 0.35) * 0.62);
vec3 rockCol = mix(rockSlate, rockWarm, terStrata * 0.65 + terDetail * 0.25);

float rockMask = smoothstep(0.16, 0.42, terSlope) + smoothstep(38.0, 74.0, vTerrainWorldPos.y) * 0.55;
rockMask = clamp(rockMask, 0.0, 1.0);
float sandMask = 1.0 - smoothstep(0.15, 2.8, vTerrainWorldPos.y);
float lakeShoreBand = smoothstep(195.0, 224.0, vTerrainWorldPos.x) * (1.0 - smoothstep(232.0, 285.0, vTerrainWorldPos.x));
sandMask *= clamp(lakeShoreBand + step(vTerrainWorldPos.y, -0.05), 0.0, 1.0);

vec3 bioCol = mix(groundCol, rockCol, rockMask);
bioCol = mix(bioCol, beachSand, sandMask * 0.78);
bioCol *= (0.86 + terDetail * 0.28);

// Blend gracefully with baked terrain texture & vertex biome colors so urban ground stays faithful
float hillWeight = smoothstep(0.8, 9.0, vTerrainWorldPos.y) + rockMask * 0.65 + sandMask * 0.5;
diffuseColor.rgb = mix(diffuseColor.rgb * (0.94 + terDetail * 0.12), bioCol, clamp(hillWeight * 0.78 + 0.18, 0.0, 0.88));`,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
roughnessFactor = mix(roughnessFactor, 0.78, clamp(rockMask * 0.55, 0.0, 0.55));`,
        );
    };

    const terrain = new THREE.Mesh(terrainGeo, terrainMat);
    terrain.receiveShadow = true;
    this.scene.add(terrain);

    // 2. Lake Malawi bay water plane (bounded west by x=218, east by Cape Maclear headland, north by z=-910, south by z=215)
    const lakeMat = new THREE.MeshStandardMaterial({
      color: 0x157094,
      roughness: 0.075,
      metalness: 0.42,
      envMapIntensity: 1.65,
    });
    const lakeTimeUniform = this.wetRoadUniforms.uRoadTime;
    lakeMat.customProgramCacheKey = () => 'zero40-lake-malawi-water-v1';
    lakeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uLakeTime = lakeTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
varying vec3 vLakeWorldPos;
varying vec3 vLakeUpView;
varying vec3 vLakeRightView;
varying vec3 vLakeFwdView;`,
        )
        .replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
vLakeWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vLakeUpView = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
vLakeRightView = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vLakeFwdView = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
uniform float uLakeTime;
varying vec3 vLakeWorldPos;
varying vec3 vLakeUpView;
varying vec3 vLakeRightView;
varying vec3 vLakeFwdView;`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
vec2 wp = vLakeWorldPos.xz;
float shoreDistW = max(0.0, wp.x - 218.0);
float shoreDistS = max(0.0, 215.0 - wp.y);
float shoreDist = min(shoreDistW, shoreDistS);
float depthT = smoothstep(0.0, 95.0, shoreDist);
vec3 shallowCol = vec3(0.08, 0.56, 0.68);
vec3 midCol = vec3(0.05, 0.36, 0.58);
vec3 deepCol = vec3(0.025, 0.19, 0.38);
vec3 waterCol = mix(shallowCol, midCol, smoothstep(0.0, 0.38, depthT));
waterCol = mix(waterCol, deepCol, smoothstep(0.32, 1.0, depthT));

float w1 = sin(wp.x * 0.24 + wp.y * 0.13 + uLakeTime * 1.45);
float w2 = sin(wp.x * -0.17 + wp.y * 0.29 + uLakeTime * 1.15);
float foamBand = (1.0 - smoothstep(1.2, 11.5, shoreDist)) * (0.48 + 0.52 * sin(shoreDist * 0.85 - uLakeTime * 1.8 + w1 * 1.8));
float crestFoam = smoothstep(1.62, 1.95, w1 + w2) * 0.12;
waterCol = mix(waterCol, vec3(0.86, 0.93, 0.98), clamp(foamBand * 0.52 + crestFoam, 0.0, 0.65));
diffuseColor.rgb = waterCol;`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
vec2 wpp = vLakeWorldPos.xz;
float dx = cos(wpp.x * 0.28 + wpp.y * 0.14 + uLakeTime * 1.6) * 0.095
         + cos(wpp.x * -0.46 + wpp.y * 0.33 - uLakeTime * 2.15) * 0.06
         + cos(wpp.x * 0.92 - wpp.y * 0.64 + uLakeTime * 2.8) * 0.035;
float dz = sin(wpp.x * 0.21 + wpp.y * 0.31 + uLakeTime * 1.35) * 0.09
         + sin(wpp.x * 0.42 + wpp.y * -0.52 - uLakeTime * 2.0) * 0.055
         + sin(wpp.x * -0.78 + wpp.y * 0.88 + uLakeTime * 2.65) * 0.032;
normal = normalize(vLakeUpView + vLakeRightView * dx + vLakeFwdView * dz);`,
        );
    };

    const lake = new THREE.Mesh(
      new THREE.PlaneGeometry(660, 1140),
      lakeMat,
    );
    lake.rotation.x = -Math.PI / 2;
    lake.position.set(548, -1.15, -348);
    this.scene.add(lake);

    // 2B. Realistic layered Malawi highland horizon mountain ranges (replaces pyramid ConeGeometry ring)
    this.horizonMountains = buildRealisticMalawiMountainHorizon();
    this.scene.add(this.horizonMountains);
    this.tunnelLightPool = new TunnelLightPool(this.scene);

    this.marketSharedCache = createMarketSharedCache(this.textures);

    // 3. Connected Road Network: Main M1 + Blantyre Hills Connector + Lakeshore Gravel Connector + Bonus Branch
    this.mainRoadMesh = this.buildRoadStrip(
      roadCenterX,
      420,
      -360,
      120,
      8.2,
      this.textures.marketRoad,
      0.03,
      false,
      this.textures.asphaltBump,
    );
    this.mainRoadMarketMat = this.mainRoadMesh.material as THREE.MeshStandardMaterial;
    this.textures.asphalt.wrapS = THREE.RepeatWrapping;
    this.textures.asphalt.wrapT = THREE.RepeatWrapping;
    this.mainRoadAsphaltMat = new THREE.MeshStandardMaterial({
      map: this.textures.asphalt,
      roughnessMap: this.textures.roadRoughness,
      roughness: 0.86,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.scene.add(this.mainRoadMesh);
    this.scene.add(this.buildRoadStrip(hillsLoopX, 160, -240, 72, 6.8, this.textures.asphalt, 0.08, true, this.textures.asphaltBump));
    this.scene.add(this.buildRoadStrip(lakeshoreLoopX, 140, -240, 68, 6.4, this.textures.asphalt, 0.08, true, this.textures.asphaltBump));
    this.scene.add(this.buildRoadStrip(bonusBranchX, -170, -335, 48, 6.4, this.textures.asphalt, 0.14, false, this.textures.asphaltBump));

    const makeTexturedAsphaltMat = () =>
      new THREE.MeshStandardMaterial({
        map: this.textures.asphalt,
        bumpMap: this.textures.asphaltBump,
        bumpScale: 0.032,
        roughnessMap: this.textures.roadRoughness,
        roughness: 0.87,
        metalness: 0.03,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });

    const makeAsphaltRect = (w: number, d: number, cx: number, y: number, cz: number, mat: THREE.Material) => {
      const geo = new THREE.PlaneGeometry(w, d);
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        uv.setXY(i, uv.getX(i) * Math.max(1, w / 12), uv.getY(i) * Math.max(1, d / 12));
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(cx, y, cz);
      mesh.receiveShadow = true;
      return mesh;
    };

    const makeTerrainAsphaltStrip = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      halfW: number,
      segs: number,
      yLift: number,
      mat: THREE.Material,
    ) => {
      const dx = x2 - x1;
      const dz = z2 - z1;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const verts: number[] = [];
      const uvs: number[] = [];
      const indices: number[] = [];
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const cx = x1 + dx * t;
        const cz = z1 + dz * t;
        const lx = cx - nx * halfW;
        const lz = cz - nz * halfW;
        const rx = cx + nx * halfW;
        const rz = cz + nz * halfW;
        verts.push(lx, groundHeightAt(lx, lz) + yLift, lz);
        verts.push(rx, groundHeightAt(rx, rz) + yLift, rz);
        uvs.push(0, (t * len) / 12, 1, (t * len) / 12);
        if (i < segs) {
          const b = i * 2;
          indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.receiveShadow = true;
      return mesh;
    };

    const tarmacRectMat = makeTexturedAsphaltMat();

    // 4. Capital Centre signalised crossroads & Administrative Boulevard (z = 260)
    const boulevard = makeAsphaltRect(180, 15, 0, 0.024, 260, tarmacRectMat);
    this.scene.add(boulevard);

    // 3B. Lilongwe 2063 Open-World Districts & 6 Proximity-Streamed Sectors
    this.cityWorld = buildLilongwe2063City(this.textures, this.staticColliders);
    this.scene.add(this.cityWorld.root);
    this.scorchersStadium = buildScorchersStadium(this.scene, this.staticColliders);
    this.residentialEstates = buildResidentialEstates(this.scene, this.staticColliders);
    const oldTownSec = this.cityWorld.getSector('oldTown');
    const capitalSec = this.cityWorld.getSector('capitalCentre');
    const westRailSec = this.cityWorld.getSector('westRail');
    const eastbankSec = this.cityWorld.getSector('eastbank');
    const northGatewaySec = this.cityWorld.getSector('northernGateway');
    const airstripSec = this.cityWorld.getSector('airstripConnector');


    // Four-arm, signal-controlled Capital Centre junction replaces the former circular layout.
    // The apron joins the north-south boulevard to the east-west civic arterial.
    const capitalJunctionApron = makeAsphaltRect(46, 46, 0, 0.029, 260, tarmacRectMat);
    capitalSec.add(capitalJunctionApron);
    const capitalJunctionMarkMat = new THREE.MeshBasicMaterial({ color: 0xf3f0e5 });
    const capitalJunctionYellowMat = new THREE.MeshBasicMaterial({ color: 0xe7b94f });
    const addCapitalMark = (width: number, depth: number, x: number, z: number, material: THREE.Material): void => {
      const mark = new THREE.Mesh(new THREE.PlaneGeometry(width, depth), material);
      mark.rotation.x = -Math.PI / 2;
      mark.position.set(x, 0.055, z);
      mark.userData.zero40NoReceiveShadow = true;
      capitalSec.add(mark);
    };
    // All markings are generated from one tested world-space junction layout.
    const capitalLayout = getCapitalIntersectionLayout(0, 260);
    for (const mark of capitalLayout.zebraCrossings) {
      addCapitalMark(mark.width, mark.depth, mark.x, mark.z, capitalJunctionMarkMat);
    }
    for (const mark of capitalLayout.stopBars) {
      addCapitalMark(mark.width, mark.depth, mark.x, mark.z, capitalJunctionMarkMat);
    }
    for (const mark of capitalLayout.keepClearLines) {
      addCapitalMark(mark.width, mark.depth, mark.x, mark.z, capitalJunctionYellowMat);
    }

    // Direction arrows identify through lanes on all four approaches.
    const capitalArrowShape = new THREE.Shape();
    capitalArrowShape.moveTo(-0.34, -0.82);
    capitalArrowShape.lineTo(0.34, -0.82);
    capitalArrowShape.lineTo(0.34, 0.12);
    capitalArrowShape.lineTo(0.78, 0.12);
    capitalArrowShape.lineTo(0, 1.0);
    capitalArrowShape.lineTo(-0.78, 0.12);
    capitalArrowShape.lineTo(-0.34, 0.12);
    capitalArrowShape.closePath();
    const capitalArrowGeometry = new THREE.ShapeGeometry(capitalArrowShape);
    capitalArrowGeometry.rotateX(-Math.PI / 2);
    for (const arrowSpec of capitalLayout.arrows) {
      const arrow = new THREE.Mesh(capitalArrowGeometry, capitalJunctionMarkMat);
      arrow.position.set(arrowSpec.x, 0.061, arrowSpec.z);
      arrow.rotation.y = arrowSpec.heading;
      arrow.userData.zero40NoReceiveShadow = true;
      capitalSec.add(arrow);
    }

    // Tactile paving at each pedestrian approach gives the crossings an accessible, finished edge.
    const tactileMat = new THREE.MeshStandardMaterial({ color: 0xc8ad78, roughness: 0.94, metalness: 0.0 });
    for (const padSpec of capitalLayout.tactilePads) {
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(padSpec.width, 0.035, padSpec.depth), tactileMat,
      );
      pad.position.set(padSpec.x, 0.055, padSpec.z);
      pad.userData.zero40NoReceiveShadow = true;
      capitalSec.add(pad);
    }

    // Old Town Crossroads East (x = -6..106) & Far-West tie (x = -108..-58), Market Street Alley & Capital Garage Spur
    const marketCrossEast = makeAsphaltRect(112, 11.6, 50, 0.024, LANDMARKS.townCrossroadsZ, tarmacRectMat);
    const marketCrossWest = makeAsphaltRect(50, 11.6, -83, 0.024, LANDMARKS.townCrossroadsZ, tarmacRectMat);
    const marketAlleyRoad = makeAsphaltRect(7.0, 100, 30.3, 0.025, 306, tarmacRectMat);
    const garageBaySpur = makeAsphaltRect(36, 11.0, 18, 0.024, 349.5, tarmacRectMat);
    this.scene.add(marketCrossEast, marketCrossWest, marketAlleyRoad, garageBaySpur);

    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.7 });
    for (const cz of [LANDMARKS.townCrossroadsZ - 11, LANDMARKS.townCrossroadsZ + 11]) {
      for (let sx = -6; sx <= 6; sx += 2.2) {
        const zBar = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.0), stripeMat);
        zBar.rotation.x = -Math.PI / 2;
        zBar.position.set(sx, 0.036, cz);
        this.scene.add(zBar);
      }
    }

    // 5. Southern Highlands Tea Fields (z = -265 to -335) -> Airstrip Connector sector
    const teaMat = new THREE.MeshStandardMaterial({ map: this.textures.teaField, roughness: 0.9 });
    for (const side of [-1, 1]) {
      const teaPatch = new THREE.Mesh(new THREE.PlaneGeometry(58, 68), teaMat);
      teaPatch.rotation.x = -Math.PI / 2;
      teaPatch.position.set(side * 46, 0.08, -305);
      airstripSec.add(teaPatch);
    }

    // 6. Chisamba Airstrip (RWY 18/36), Destination Runways (Lakeshore 05/23 & Highland 09/27), Tower & Hangar
    this.airfieldAnimHooks = { windsockPivots: [], windsockCones: [] };
    buildChisambaAirfieldComplex(airstripSec, this.textures, tarmacRectMat, this.airfieldAnimHooks);

    // Lakeshore Destination Runway (230m x 30m, RWY 05/23) + Escape Road Corridor
    this.destinationRunwayGroup = new THREE.Group();
    buildDestinationRunwayComplex('lakeside', this.destinationRunwayGroup, this.textures, this.airfieldAnimHooks);
    const lakesideExitRoad = makeAsphaltRect(15, 134, 70, 0.125, -75, tarmacRectMat);
    const lakesideApronLink = makeTerrainAsphaltStrip(112, -185, 70, -135, 7.0, 12, 0.03, tarmacRectMat);
    this.destinationRunwayGroup.add(lakesideExitRoad, lakesideApronLink);
    eastbankSec.add(this.destinationRunwayGroup);

    // Highland Plateau Destination Runway (120m x 23m at y = 13.5m, RWY 09/27) + Escape Road & Descent Ramp
    this.highlandRunwayGroup = new THREE.Group();
    const hlSite = LANDING_SITES.highland;
    buildDestinationRunwayComplex('highland', this.highlandRunwayGroup, this.textures, this.airfieldAnimHooks);
    const highlandExitRoad = makeAsphaltRect(15, 132, -135, hlSite.elevationY + 0.03, -74, tarmacRectMat);
    const highlandApronLink = makeTerrainAsphaltStrip(-148, -140, -135, -118, 7.0, 8, 0.03, tarmacRectMat);
    const highlandDescentRamp = makeTerrainAsphaltStrip(-142, -18, -104, -18, 7.8, 18, 0.04, tarmacRectMat);
    this.highlandRunwayGroup.add(highlandExitRoad, highlandApronLink, highlandDescentRamp);
    westRailSec.add(this.highlandRunwayGroup);

    for (const pad of LANDMARKS.elzPads) {
      const tex = pad.id === 'airfield' || pad.id === 'pumaPad' ? this.textures.helipadMain : this.textures.helipadElz;
      const padMesh = createHelipad(tex);
      padMesh.position.set(pad.x, groundHeightAt(pad.x, pad.z) + 0.05, pad.z);
      const padTarget =
        pad.id === 'lakeshore' ? eastbankSec : pad.id === 'ridge' ? westRailSec : airstripSec;
      padTarget.add(padMesh);
    }

    const tower = createControlTower(this.textures);
    tower.position.set(-40, 0, -412);
    this.controlTowerRadar = (tower.userData.radarSpinner as THREE.Object3D | undefined) ?? null;
    airstripSec.add(tower);
    this.staticColliders.push({
      minX: -43.6,
      maxX: -36.4,
      minZ: -415.6,
      maxZ: -408.4,
      minY: 0,
      maxY: 19.5,
      label: 'chisamba-control-tower',
    });

    const hangar = createHangar(this.textures);
    hangar.position.set(-42, 0, -455);
    this.proceduralHangar = hangar;
    airstripSec.add(hangar);
    // Hangar interior bay opens east toward (-38, -455); register rear (-X) and +/-Z perimeter walls.
    this.staticColliders.push(
      { minX: -57.2, maxX: -56.4, minZ: -469.0, maxZ: -441.0, minY: 0, maxY: 8.8, label: 'chisamba-hangar-wall' },
      { minX: -57.2, maxX: -39.0, minZ: -469.1, maxZ: -468.2, minY: 0, maxY: 8.8, label: 'chisamba-hangar-wall' },
      { minX: -57.2, maxX: -39.0, minZ: -441.8, maxZ: -440.9, minY: 0, maxY: 8.8, label: 'chisamba-hangar-wall' },
    );

    // 7. Landmarks: Garages, Fuel Stops, Bus Stops, Fishing Boats (streamed per district sector)
    const addStationColliders = (sx: number, sz: number, kind: 'garage' | 'fuel', labelPrefix: string): void => {
      const kioskHalfX = kind === 'fuel' ? 3.2 : 2.0;
      this.staticColliders.push({
        minX: sx - kioskHalfX,
        maxX: sx + kioskHalfX,
        minZ: sz - 1.7,
        maxZ: sz + 1.7,
        maxY: 3.2,
        label: `${labelPrefix}-kiosk`,
      });
      for (const px of [-4.3, 4.3]) {
        for (const pz of [-2.9, 2.9]) {
          this.staticColliders.push({
            minX: sx + px - 0.3,
            maxX: sx + px + 0.3,
            minZ: sz + pz - 0.3,
            maxZ: sz + pz + 0.3,
            maxY: 4.3,
            label: `${labelPrefix}-post`,
          });
        }
      }
    };
    for (const g of LANDMARKS.garages) {
      const station = createGarageFuelStation('garage', this.textures);
      const sx = g.id === 'capitalGarage' ? 42 : g.x;
      const sz = g.z;
      station.position.set(sx, groundHeightAt(sx, sz), sz);
      (g.id === 'hillsGarage' ? westRailSec : oldTownSec).add(station);
      addStationColliders(sx, sz, 'garage', g.id);
    }
    for (const f of LANDMARKS.fuelStops) {
      const station = createGarageFuelStation('fuel', this.textures);
      station.position.set(f.x, groundHeightAt(f.x, f.z), f.z);
      (f.id === 'shoreFuel' ? eastbankSec : northGatewaySec).add(station);
      addStationColliders(f.x, f.z, 'fuel', f.id);
    }
    // Keep southern Hillside Bus Stop in West Rail sector; Market Bus Stop has Before/After variants
    const marketBus = LANDMARKS.busStops[0];
    const hillsBus = LANDMARKS.busStops[1];
    if (hillsBus) {
      const stop = createBusStop(this.textures, this.marketSharedCache);
      stop.position.set(hillsBus.x, groundHeightAt(hillsBus.x, hillsBus.z), hillsBus.z);
      stop.rotation.y = -Math.PI / 2;
      westRailSec.add(stop);
      registerRotatedCollider(this.staticColliders, hillsBus.x, hillsBus.z, -Math.PI / 2, -2.25, 2.25, 0.15, 1.1, 'busStop');
    }
    this.buildLakeMalawiFleet();

    // 8. Traffic Signal Gantry at Capital Crossroads (z = 330) & Speed Limit Signs (all poles off tarmac)
    const addPoleCollider = (px: number, pz: number, halfSpan: number, maxY: number, label: string): void => {
      this.staticColliders.push({
        minX: px - halfSpan,
        maxX: px + halfSpan,
        minZ: pz - halfSpan,
        maxZ: pz + halfSpan,
        maxY,
        label,
      });
    };
    this.trafficLightRig = createTrafficLight();
    this.trafficLightRig.root.position.set(0, 0, LANDMARKS.townCrossroadsZ + 7);
    oldTownSec.add(this.trafficLightRig.root);
    addPoleCollider(-15.8, LANDMARKS.townCrossroadsZ + 7, 0.35, 6.2, 'traffic-signal-pole');
    addPoleCollider(15.8, LANDMARKS.townCrossroadsZ + 7, 0.35, 6.2, 'traffic-signal-pole');
    // A second, perpendicular signal head serves the east-west approaches.
    this.crossTrafficLightRig = createTrafficLight();
    this.crossTrafficLightRig.root.position.set(-16.5, 0, LANDMARKS.townCrossroadsZ);
    this.crossTrafficLightRig.root.rotation.y = Math.PI / 2;
    oldTownSec.add(this.crossTrafficLightRig.root);
    addPoleCollider(-16.5, LANDMARKS.townCrossroadsZ - 15.8, 0.35, 6.2, 'traffic-signal-pole');
    addPoleCollider(-16.5, LANDMARKS.townCrossroadsZ + 15.8, 0.35, 6.2, 'traffic-signal-pole');

    // Capital Centre crossroads has its own coordinated north-south / east-west signal heads.
    this.capitalTrafficLightRig = createTrafficLight();
    this.capitalTrafficLightRig.root.position.set(0, 0, 269);
    capitalSec.add(this.capitalTrafficLightRig.root);
    addPoleCollider(-15.8, 269, 0.35, 6.2, 'capital-signal-pole');
    addPoleCollider(15.8, 269, 0.35, 6.2, 'capital-signal-pole');
    this.capitalSouthTrafficLightRig = createTrafficLight();
    this.capitalSouthTrafficLightRig.root.position.set(0, 0, 251);
    this.capitalSouthTrafficLightRig.root.rotation.y = Math.PI;
    capitalSec.add(this.capitalSouthTrafficLightRig.root);
    addPoleCollider(-15.8, 251, 0.35, 6.2, 'capital-signal-pole');
    addPoleCollider(15.8, 251, 0.35, 6.2, 'capital-signal-pole');
    this.capitalCrossTrafficLightRig = createTrafficLight();
    this.capitalCrossTrafficLightRig.root.position.set(-25, 0, 260);
    this.capitalCrossTrafficLightRig.root.rotation.y = Math.PI / 2;
    capitalSec.add(this.capitalCrossTrafficLightRig.root);
    addPoleCollider(-25, 244.2, 0.35, 6.2, 'capital-signal-pole');
    addPoleCollider(-25, 275.8, 0.35, 6.2, 'capital-signal-pole');
    this.capitalEastTrafficLightRig = createTrafficLight();
    this.capitalEastTrafficLightRig.root.position.set(25, 0, 260);
    this.capitalEastTrafficLightRig.root.rotation.y = -Math.PI / 2;
    capitalSec.add(this.capitalEastTrafficLightRig.root);
    addPoleCollider(25, 244.2, 0.35, 6.2, 'capital-signal-pole');
    addPoleCollider(25, 275.8, 0.35, 6.2, 'capital-signal-pole');

    const sign50 = createSpeedSign(this.textures.sign50);
    sign50.position.set(-16, 0, 355); // Left-hand roadside!
    oldTownSec.add(sign50);
    addPoleCollider(-16, 355, 0.25, 3.2, 'road-sign-post');
    const sign80 = createSpeedSign(this.textures.sign80);
    sign80.position.set(-16, 0, 175);
    capitalSec.add(sign80);
    addPoleCollider(-16, 175, 0.25, 3.2, 'road-sign-post');
    const sign60X = hillsLoopX(110) - 9;
    const sign60 = createSpeedSign(this.textures.sign60);
    sign60.position.set(sign60X, groundHeightAt(sign60X, 110), 110);
    westRailSec.add(sign60);
    addPoleCollider(sign60X, 110, 0.25, 3.2, 'road-sign-post');

    // Recognizable directional signboards at each major turn & Chisamba Airstrip approach
    const dSignMarket = createDirectionSignBoard(this.textures.dirSignMarket);
    dSignMarket.position.set(24.5, 0, 282);
    capitalSec.add(dSignMarket);
    addPoleCollider(24.5, 282, 0.35, 4.5, 'road-sign-post');
    const dSignHillside = createDirectionSignBoard(this.textures.dirSignHillside);
    dSignHillside.position.set(-16.5, 0, 158);
    westRailSec.add(dSignHillside);
    addPoleCollider(-16.5, 158, 0.35, 4.5, 'road-sign-post');
    const dSignBonusX = roadCenterX(-166) + 12.5;
    const dSignBonus = createDirectionSignBoard(this.textures.dirSignBonusBranch);
    dSignBonus.position.set(dSignBonusX, 0, -166);
    dSignBonus.rotation.y = -0.3;
    northGatewaySec.add(dSignBonus);
    addPoleCollider(dSignBonusX, -166, 0.35, 4.5, 'road-sign-post');
    const dSignAirstrip = createDirectionSignBoard(this.textures.dirSignAirstrip);
    dSignAirstrip.position.set(-16, 0, -328);
    const dSignRunway = createDirectionSignBoard(this.textures.dirSignRunway);
    dSignRunway.position.set(-54, 0, -532);
    dSignRunway.rotation.y = 0.35;
    airstripSec.add(dSignAirstrip, dSignRunway);
    addPoleCollider(-16, -328, 0.35, 4.5, 'road-sign-post');
    addPoleCollider(-54, -532, 0.35, 4.5, 'road-sign-post');

    // 9. Realistic Lilongwe Market Street (mounted inside Old Town sector; Legacy Group for Before/After comparison)
    oldTownSec.add(this.upgradedMarketGroup);
    this.legacyMarketGroup.visible = false;
    this.scene.add(this.legacyMarketGroup);

    // 9A. Upgraded Street Infrastructure: Pavements, Kerbs, Drainage Channels, Red-Earth Shoulders, Loading Bays & Poles
    this.textures.pavementConcrete.wrapS = THREE.RepeatWrapping;
    this.textures.pavementConcrete.wrapT = THREE.RepeatWrapping;
    this.textures.redEarthShoulder.wrapS = THREE.RepeatWrapping;
    this.textures.redEarthShoulder.wrapT = THREE.RepeatWrapping;

    const drainMat = new THREE.MeshStandardMaterial({ color: 0x5c6064, roughness: 0.92, metalness: 0.04 });
    const drainDarkMat = new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.96 });
    const kerbMat = new THREE.MeshStandardMaterial({ color: 0x9ca1a6, roughness: 0.86, metalness: 0.02 });
    const pavementMat = new THREE.MeshStandardMaterial({
      map: this.textures.pavementConcrete,
      bumpMap: this.textures.plasterBump,
      bumpScale: 0.015,
      roughness: 0.9,
      metalness: 0.02,
    });
    const shoulderMat = new THREE.MeshStandardMaterial({
      map: this.textures.redEarthShoulder,
      roughness: 0.96,
      metalness: 0.0,
    });

    const pavementBlocks: Array<{ zCenter: number; length: number; eastOpenBay?: boolean }> = [
      { zCenter: 379, length: 50 }, // North market block (z = 354..404, keeps East z=344 spare-market bay clear)
      { zCenter: 295, length: 42 }, // Mid market block (z = 274..316)
      { zCenter: 230, length: 32 }, // South capital block (z = 214..246)
    ];

    for (const blk of pavementBlocks) {
      for (const side of [-1, 1] as const) {
        // Sidewalk slab (|x| = 8.85..12.65, top at y = 0.16)
        const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, blk.length), pavementMat);
        slab.position.set(side * 10.75, 0.08, blk.zCenter);
        slab.receiveShadow = true;
        this.upgradedMarketGroup.add(slab);

        // Chamfered concrete kerb strip along roadway edge (|x| = 8.85)
        const kerb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, blk.length), kerbMat);
        kerb.position.set(side * 8.88, 0.09, blk.zCenter);
        kerb.receiveShadow = true;
        this.upgradedMarketGroup.add(kerb);

        // Concrete drainage channel trough (|x| = 8.22..8.78)
        const drainFloor = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, blk.length), drainDarkMat);
        drainFloor.position.set(side * 8.5, 0.01, blk.zCenter);
        drainFloor.receiveShadow = true;
        const drainOuterLip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, blk.length), drainMat);
        drainOuterLip.position.set(side * 8.24, 0.03, blk.zCenter);
        this.upgradedMarketGroup.add(drainFloor, drainOuterLip);

        // Drop-kerb ramps at each block end
        for (const endSign of [-1, 1]) {
          const ramp = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.08, 1.4), kerbMat);
          ramp.position.set(side * 10.75, 0.04, blk.zCenter + endSign * (blk.length / 2 + 0.7));
          ramp.receiveShadow = true;
          this.upgradedMarketGroup.add(ramp);
        }
      }
    }

    // West-side continuation around Spare-Market bay Z (z=342..354) so West pavement stays continuous North of Crossroads
    const westLinkSlab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 12), pavementMat);
    westLinkSlab.position.set(-10.75, 0.08, 348);
    westLinkSlab.receiveShadow = true;
    const westLinkKerb = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 12), kerbMat);
    westLinkKerb.position.set(-8.88, 0.09, 348);
    const westLinkDrain = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.02, 12), drainDarkMat);
    westLinkDrain.position.set(-8.5, 0.01, 348);
    this.upgradedMarketGroup.add(westLinkSlab, westLinkKerb, westLinkDrain);

    // Compacted red-earth laterite shoulders behind sidewalks & along the opening M1 Highway (z = 60..210)
    for (const side of [-1, 1]) {
      const marketBackEarth = new THREE.Mesh(new THREE.PlaneGeometry(14, 195), shoulderMat);
      marketBackEarth.rotation.x = -Math.PI / 2;
      marketBackEarth.position.set(side * 19.8, 0.015, 308);
      marketBackEarth.receiveShadow = true;
      this.upgradedMarketGroup.add(marketBackEarth);
    }
    const m1ShoulderSegs = 24;
    for (let i = 0; i < m1ShoulderSegs; i++) {
      const z0 = 60 + (i / m1ShoulderSegs) * 150;
      const z1 = 60 + ((i + 1) / m1ShoulderSegs) * 150;
      const zm = (z0 + z1) * 0.5;
      const len = z1 - z0 + 0.4;
      const cx = roadCenterX(zm);
      const ang = roadTangentAngle(zm);
      for (const side of [-1, 1]) {
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(5.4, len), shoulderMat);
        sh.rotation.x = -Math.PI / 2;
        sh.rotation.z = -ang;
        sh.position.set(cx + side * 10.7, 0.016, zm);
        sh.receiveShadow = true;
        this.upgradedMarketGroup.add(sh);
      }
    }

    // Painted Loading Bays beside Capital Market Lot & Workshop
    const bayMat = new THREE.MeshStandardMaterial({
      map: this.textures.loadingBayMarking,
      transparent: true,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const bayPositions: Array<[number, number, number]> = [
      [10.6, 346, 0], // Market Depot / Spare car layby
      [-6.5, 392, 0], // Outside M1 Auto Workshop
      [10.6, 318, 0], // Capital Market Escape pickup apron
    ];
    for (const [bx, bz, rotY] of bayPositions) {
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 7.6), bayMat);
      bay.rotation.x = -Math.PI / 2;
      bay.rotation.z = rotY;
      bay.position.set(bx, 0.036, bz);
      bay.receiveShadow = true;
      this.upgradedMarketGroup.add(bay);
    }

    // Wooden utility poles & streetlamps along Market Street
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x4b3626, roughness: 0.9 });
    const lampArmMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.5, roughness: 0.5 });
    const lampGlowMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.55 });
    const poleZs = [224, 244, 280, 310, 352, 388];
    const streetlampTargets: StreetlampLightTarget[] = [];
    for (const pz of poleZs) {
      for (const side of [-1, 1]) {
        const pole = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 6.2, 8), poleMat);
        post.position.y = 3.1;
        post.castShadow = !this.isSoftwareGl;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), lampArmMat);
        arm.position.set(-side * 0.7, 5.85, 0);
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.24), lampGlowMat);
        head.position.set(-side * 1.35, 5.78, 0);
        pole.add(post, arm, head);
        pole.position.set(side * 12.15, 0.16, pz);
        this.upgradedMarketGroup.add(pole);
        const lampX = side * (12.15 - 1.35);
        streetlampTargets.push({ x: lampX, y: groundHeightAt(lampX, pz), z: pz });
      }
    }
    for (const capLamp of getCapitalStreetlampPositions()) {
      streetlampTargets.push({
        x: capLamp.x,
        y: groundHeightAt(capLamp.x, capLamp.z),
        z: capLamp.z,
      });
    }
    this.vehicleLighting.initStreetlampPools(this.scene, streetlampTargets);

    // Upgraded Market Minibus Shelter (and legacy counterpart for comparison)
    if (marketBus) {
      const upgradedBus = createBusStop(this.textures, this.marketSharedCache);
      upgradedBus.position.set(marketBus.x, groundHeightAt(marketBus.x, marketBus.z), marketBus.z);
      upgradedBus.rotation.y = -Math.PI / 2;
      this.upgradedMarketGroup.add(upgradedBus);
      registerRotatedCollider(this.staticColliders, marketBus.x, marketBus.z, -Math.PI / 2, -2.25, 2.25, 0.15, 1.1, 'busStop');

      const legacyBus = createBusStop();
      legacyBus.position.set(marketBus.x, 0, marketBus.z);
      legacyBus.rotation.y = -Math.PI / 2;
      this.legacyMarketGroup.add(legacyBus);
    }

    // 9B. Reusable Malawi LOD Buildings (Shopfronts, Workshops, Houses) + Exact Solid Colliders
    const malawiBuildingSpecs: MalawiBuildingSpec[] = [
      // West side of Market Street (facing East = +X, rotation.y = Math.PI / 2)
      {
        kind: 'workshop',
        x: -20.8,
        z: 392,
        rotY: Math.PI / 2,
        w: 13.5,
        h: 4.4,
        d: 10.5,
        wallColor: 0xd9cbb5,
        accentColor: 0x3b4d59,
        signIndex: 2, // M1 AUTO WORKSHOP
        rustRoof: false,
        label: 'M1 Auto Workshop',
      },
      {
        kind: 'shopfront',
        x: -20.5,
        z: 374,
        rotY: Math.PI / 2,
        w: 12.2,
        h: 4.1,
        d: 9.6,
        wallColor: 0xe6d6bc,
        accentColor: 0x8f3f26,
        signIndex: 0, // KABU HARDWARE
        rustRoof: false,
        label: 'Kabu Hardware',
      },
      {
        kind: 'shopfront',
        x: -20.5,
        z: 356,
        rotY: Math.PI / 2,
        w: 11.4,
        h: 3.9,
        d: 9.4,
        wallColor: 0xd8c3a5,
        accentColor: 0x2f5d50,
        signIndex: 5, // CHITUKUKO TAILORS
        rustRoof: false,
        label: 'Chitukuko Tailors',
      },
      {
        kind: 'shopfront',
        x: -20.5,
        z: 312,
        rotY: Math.PI / 2,
        w: 10.8,
        h: 4.0,
        d: 9.2,
        wallColor: 0xdfd3c3,
        accentColor: 0x1e40af,
        signIndex: 4, // KAMUZU PHARMACY
        rustRoof: false,
        label: 'Kamuzu Pharmacy',
      },
      {
        kind: 'shopfront',
        x: -20.5,
        z: 282,
        rotY: Math.PI / 2,
        w: 11.2,
        h: 3.85,
        d: 9.4,
        wallColor: 0xe2ceb0,
        accentColor: 0x92400e,
        signIndex: 3, // MKAKA TEA & FOODS
        rustRoof: true,
        label: 'Mkaka Tea & Foods',
      },
      {
        kind: 'house',
        x: -20.5,
        z: 230,
        rotY: Math.PI / 2,
        w: 11.6,
        h: 3.4,
        d: 9.4,
        wallColor: 0xd9c2a4,
        accentColor: 0x6b4423,
        signIndex: 0,
        rustRoof: true,
        label: 'Market House West',
      },
      // East side of Market Street (facing West = -X, rotation.y = -Math.PI / 2)
      {
        kind: 'shopfront',
        x: 20.5,
        z: 388,
        rotY: -Math.PI / 2,
        w: 12.2,
        h: 4.1,
        d: 9.6,
        wallColor: 0xe4d3b8,
        accentColor: 0x15803d,
        signIndex: 1, // LILONGWE GROCERS
        rustRoof: false,
        label: 'Lilongwe Grocers',
      },
      {
        kind: 'house',
        x: 20.5,
        z: 368,
        rotY: -Math.PI / 2,
        w: 11.4,
        h: 3.45,
        d: 9.4,
        wallColor: 0xd5bea0,
        accentColor: 0x7c2d12,
        signIndex: 0,
        rustRoof: true,
        label: 'Market House East N',
      },
      {
        kind: 'shopfront',
        x: 20.5,
        z: 294,
        rotY: -Math.PI / 2,
        w: 12.4,
        h: 4.0,
        d: 9.6,
        wallColor: 0xe6d8c3,
        accentColor: 0x9a3412,
        signIndex: 0, // KABU HARDWARE / DEPOT ANNEX
        rustRoof: false,
        label: 'Kabu Depot Annex',
      },
      {
        kind: 'house',
        x: 20.5,
        z: 230,
        rotY: -Math.PI / 2,
        w: 11.4,
        h: 3.4,
        d: 9.2,
        wallColor: 0xdcc7ab,
        accentColor: 0x475569,
        signIndex: 0,
        rustRoof: true,
        label: 'Market House East S',
      },
    ];

    for (const spec of malawiBuildingSpecs) {
      const lod = createMalawiBuildingLOD(spec, this.textures, this.marketSharedCache);
      lod.position.set(spec.x, 0, spec.z);
      lod.rotation.y = spec.rotY;
      this.upgradedMarketGroup.add(lod);

      // Register collider strictly for the solid enclosed building body (veranda slab remains walkable!)
      registerRotatedCollider(
        this.staticColliders,
        spec.x,
        spec.z,
        spec.rotY,
        -spec.w / 2,
        spec.w / 2,
        -spec.d / 2,
        spec.d / 2 - 0.16,
        spec.label,
      );
    }

    // Outer-District Commercial Shopfronts & Auto Workshops (Southgate, West Metropolis, East Capital, Lakeshore, Chisamba Perimeter)
    for (const spec of OUTER_SHOPFRONT_SPECS) {
      const rotSwap = Math.abs(Math.sin(spec.rotY)) > 0.7;
      const halfSpanX = (rotSwap ? spec.d : spec.w) / 2 + 1.2;
      const halfSpanZ = (rotSwap ? spec.w : spec.d) / 2 + 1.2;
      if (!isValidOuterBusinessSpot(spec.x, spec.z, halfSpanX, halfSpanZ, this.staticColliders)) {
        continue;
      }
      const lod = createMalawiBuildingLOD(spec, this.textures, this.marketSharedCache);
      lod.position.set(spec.x, groundHeightAt(spec.x, spec.z), spec.z);
      lod.rotation.y = spec.rotY;
      this.cityWorld.infrastructureGroup.add(lod);
      registerRotatedCollider(
        this.staticColliders,
        spec.x,
        spec.z,
        spec.rotY,
        -spec.w / 2,
        spec.w / 2,
        -spec.d / 2,
        spec.d / 2 - 0.16,
        spec.label,
      );
    }

    // 9C. Detailed Market Stalls on East & West Market Plazas (non-overlapping with Bus Stop & Road)
    const stallAwningColors = [0xd94e28, 0x2563eb, 0xeab308, 0x16a34a, 0xd97706];
    const detailedStallPlacements: Array<{ x: number; z: number; rotY: number; colorIdx: number }> = [
      { x: 14.3, z: 308, rotY: -Math.PI / 2, colorIdx: 0 },
      { x: 14.3, z: 299, rotY: -Math.PI / 2, colorIdx: 1 },
      { x: 14.3, z: 290, rotY: -Math.PI / 2, colorIdx: 2 },
      { x: 14.3, z: 281, rotY: -Math.PI / 2, colorIdx: 3 },
      { x: -14.3, z: 309, rotY: Math.PI / 2, colorIdx: 4 },
      { x: -14.3, z: 281, rotY: Math.PI / 2, colorIdx: 2 },
      { x: 14.3, z: 386, rotY: -Math.PI / 2, colorIdx: 3 },
      { x: 14.3, z: 376, rotY: -Math.PI / 2, colorIdx: 0 },
    ];
    for (const sp of detailedStallPlacements) {
      const stall = createDetailedMarketStall(
        stallAwningColors[sp.colorIdx % stallAwningColors.length],
        this.textures,
        this.marketSharedCache,
      );
      stall.position.set(sp.x, 0, sp.z);
      stall.rotation.y = sp.rotY;
      this.upgradedMarketGroup.add(stall);
      registerRotatedCollider(this.staticColliders, sp.x, sp.z, sp.rotY, -1.8, 1.8, -0.85, 0.95, 'stall');
    }

    // Outer District Landmarks streamed in their respective sectors (Ministry -> Capital, Depot -> West Rail, Waterfront -> Eastbank)
    const outerBuildingSpecs: Array<{
      x: number;
      z: number;
      w: number;
      h: number;
      d: number;
      col: number;
      sector: CitySectorId;
    }> = [
      { x: -83, z: 284, w: 24, h: 16, d: 18, col: 0xe2d5c3, sector: 'capitalCentre' },
      { x: -115, z: -42, w: 20, h: 10, d: 22, col: 0xb8a38c, sector: 'westRail' },
      { x: 126, z: -72, w: 14, h: 7, d: 14, col: 0xd4be9f, sector: 'eastbank' },
    ];
    for (const spec of outerBuildingSpecs) {
      const b = createBuilding(spec.w, spec.h, spec.d, spec.col, this.textures.buildingFacade);
      const gy = groundHeightAt(spec.x, spec.z);
      b.position.set(spec.x, gy, spec.z);
      this.cityWorld.getSector(spec.sector).add(b);
      registerRotatedCollider(
        this.staticColliders,
        spec.x,
        spec.z,
        0,
        -spec.w / 2,
        spec.w / 2,
        -spec.d / 2,
        spec.d / 2,
        'landmark',
      );
    }

    // Re-roll Capital Centre street vendor stalls now that all building colliders are registered
    this.cityWorld.rerollCapitalVendors();

    // Legacy Market Group (used ONLY when toggling Before (Original) in Before/After Showcase)
    const legacyTownBuildings: Array<[number, number, number, number, number, number]> = [
      [-26, 365, 16, 12, 18, 0xd8c3a5],
      [-26, 305, 16, 15, 16, 0xc9b499],
      [26, 372, 16, 11, 18, 0xdfd3c3],
      [26, 298, 16, 14, 16, 0xd2bca0],
    ];
    for (const [bx, bz, w, h, d, col] of legacyTownBuildings) {
      const b = createBuilding(w, h, d, col, this.textures.buildingFacade);
      b.position.set(bx, groundHeightAt(bx, bz), bz);
      this.legacyMarketGroup.add(b);
    }
    for (let i = 0; i < 6; i++) {
      const stallL = createMarketStall(stallAwningColors[i % stallAwningColors.length]);
      stallL.position.set(-14.5, 0, 306 + i * 10);
      stallL.rotation.y = Math.PI / 2;
      this.legacyMarketGroup.add(stallL);

      const stallR = createMarketStall(stallAwningColors[(i + 2) % stallAwningColors.length]);
      stallR.position.set(14.5, 0, 306 + i * 10);
      stallR.rotation.y = -Math.PI / 2;
      this.legacyMarketGroup.add(stallR);
    }

    // Snap initial streaming visibility to spawn position before first render
    this.cityWorld.update(this.playerX, this.playerZ, 0, 0.016, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      instant: true,
    });

    // 10. Instanced Jacaranda (violet), Msasa (broad flat-top savannah olive) & Mango (dense green) Trees + Roadside Props
    const isTreeClear = (tx: number, tz: number, extraMargin = 6.5): boolean => {
      if (isInLakeMalawiBasin(tx, tz)) return false;
      if (getRoadSurfaceAt(tx, tz) === 'tarmac') return false;
      if (isOnProceduralRoad(tx, tz, extraMargin) || isOnMountainRoad(tx, tz, extraMargin)) return false;
      if (tz <= 262 && tz >= -24 && Math.abs(tx - westernFreightX(tz)) < 12) return false;
      if (tz <= 255 && tz >= -24 && Math.abs(tx - eastbankRouteX(tz)) < 12) return false;
      if (Math.abs(tx - railwayTrackX(tz)) < 10) return false;
      if (tx >= -185 && tx <= 165 && Math.abs(tz - lilongweRiverZ(tx)) < 10) return false;
      if (tx >= 40 && tx <= 165 && Math.abs(tz - lingadziStreamZ(tx)) < 8) return false;
      for (const conn of CROSS_CONNECTORS) {
        if (Math.abs(tz - conn.z) < 10 && tx >= conn.minX - 8 && tx <= conn.maxX + 8) return false;
      }
      return true;
    };
    const treePositions: Array<{ x: number; y: number; z: number; kind: 0 | 1 | 2 }> = [];
    for (let i = 0; i < 195; i++) {
      const tz = 420 - i * 5.6;
      const side = i % 2 === 0 ? 1 : -1;
      const roadX = roadCenterX(tz);
      const tx = roadX + side * (25 + ((i * 41) % 108));
      if (tx > 134 || (tz < -345 && Math.abs(tx) < 66)) continue;
      if (tz > 205 && Math.abs(tx) < 55) continue;
      if (Math.abs(tx - hillsLoopX(tz)) < 14 || Math.abs(tx - lakeshoreLoopX(tz)) < 14) continue;
      if (!isTreeClear(tx, tz, 6.5)) continue;
      const kind: 0 | 1 | 2 =
        tz > 110 && tz < 360 ? (i % 3 === 0 ? 1 : 0) : tz <= 110 && tz > -200 ? ((i % 3) as 0 | 1 | 2) : i % 2 === 0 ? 1 : 2;
      treePositions.push({ x: tx, y: groundHeightAt(tx, tz), z: tz, kind });
    }

    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.44, 3.6, 7);
    trunkGeo.translate(0, 1.8, 0);
    const trunks = new THREE.InstancedMesh(
      trunkGeo,
      new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 }),
      treePositions.length,
    );
    trunks.castShadow = !this.isSoftwareGl;

    const msasaSpots = treePositions.filter((t) => t.kind === 1);
    const jacarandaSpots = treePositions.filter((t) => t.kind === 0);
    const mangoSpots = treePositions.filter((t) => t.kind === 2);

    const msasaCanopyMat = new THREE.MeshStandardMaterial({ color: 0x557a34, roughness: 0.85 });
    attachInstancedFoliageWind(msasaCanopyMat, this.foliageWindTime);
    const msasaCanopies = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(3.4, 1.45, 1.35, 9).translate(0, 4.15, 0),
      msasaCanopyMat,
      Math.max(1, msasaSpots.length),
    );
    msasaCanopies.castShadow = !this.isSoftwareGl;

    const jacarandaCanopyMat = new THREE.MeshStandardMaterial({ color: 0x8b5cf6, roughness: 0.78 });
    attachInstancedFoliageWind(jacarandaCanopyMat, this.foliageWindTime);
    const jacarandaCanopies = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(2.75, 1).scale(1.18, 0.68, 1.18).translate(0, 4.35, 0),
      jacarandaCanopyMat,
      Math.max(1, jacarandaSpots.length),
    );
    jacarandaCanopies.castShadow = !this.isSoftwareGl;

    const mangoCanopyMat = new THREE.MeshStandardMaterial({ color: 0x2f6b2f, roughness: 0.84 });
    attachInstancedFoliageWind(mangoCanopyMat, this.foliageWindTime);
    const mangoCanopies = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(2.55, 1).scale(1.05, 0.92, 1.05).translate(0, 4.05, 0),
      mangoCanopyMat,
      Math.max(1, mangoSpots.length),
    );
    mangoCanopies.castShadow = !this.isSoftwareGl;

    treePositions.forEach((t, idx) => {
      const sc = 0.84 + ((idx * 17) % 34) / 100;
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(0, idx * 1.1, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      trunks.setMatrixAt(idx, _dummy.matrix);
    });
    msasaSpots.forEach((t, i) => {
      const sc = 0.86 + ((i * 19) % 30) / 100;
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(0, i * 1.3, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      msasaCanopies.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.25 + ((i % 4) - 1.5) * 0.015, 0.44, 0.31 + (i % 3) * 0.03);
      msasaCanopies.setColorAt(i, _color);
    });
    jacarandaSpots.forEach((t, i) => {
      const sc = 0.88 + ((i * 23) % 28) / 100;
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(0, i * 0.9, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      jacarandaCanopies.setMatrixAt(i, _dummy.matrix);
      _color.setHex(i % 2 === 0 ? 0x7c3aed : 0xa855f7);
      jacarandaCanopies.setColorAt(i, _color);
    });
    mangoSpots.forEach((t, i) => {
      const sc = 0.82 + ((i * 13) % 32) / 100;
      _dummy.position.set(t.x, t.y, t.z);
      _dummy.rotation.set(0, i * 1.7, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      mangoCanopies.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.32 + (i % 3) * 0.015, 0.46, 0.25 + (i % 3) * 0.03);
      mangoCanopies.setColorAt(i, _color);
    });
    trunks.instanceMatrix.needsUpdate = true;
    msasaCanopies.instanceMatrix.needsUpdate = true;
    jacarandaCanopies.instanceMatrix.needsUpdate = true;
    mangoCanopies.instanceMatrix.needsUpdate = true;
    if (msasaCanopies.instanceColor) msasaCanopies.instanceColor.needsUpdate = true;
    if (jacarandaCanopies.instanceColor) jacarandaCanopies.instanceColor.needsUpdate = true;
    if (mangoCanopies.instanceColor) mangoCanopies.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    msasaCanopies.computeBoundingSphere();
    jacarandaCanopies.computeBoundingSphere();
    mangoCanopies.computeBoundingSphere();
    this.scene.add(trunks, msasaCanopies, jacarandaCanopies, mangoCanopies);

    // Low understorey adds depth to roadside verges without increasing per-object draw calls.
    const understoreySpots: Array<{ x: number; y: number; z: number; scale: number }> = [];
    treePositions.forEach((tree, idx) => {
      for (let shrub = 0; shrub < 3; shrub++) {
        const angle = idx * 1.71 + shrub * 2.094;
        const radius = 2.2 + ((idx + shrub * 7) % 9) * 0.18;
        const x = tree.x + Math.cos(angle) * radius;
        const z = tree.z + Math.sin(angle) * radius;
        if (!isTreeClear(x, z, 3.0)) continue;
        understoreySpots.push({ x, y: groundHeightAt(x, z), z, scale: 0.62 + ((idx * 3 + shrub * 5) % 8) * 0.055 });
      }
    });
    const shrubMat = new THREE.MeshStandardMaterial({ color: 0x47743a, roughness: 0.92 });
    attachInstancedFoliageWind(shrubMat, this.foliageWindTime);
    const shrubMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(0.72, 1).scale(1.0, 0.72, 1.0),
      shrubMat,
      understoreySpots.length,
    );
    shrubMesh.castShadow = false;
    shrubMesh.receiveShadow = false;
    understoreySpots.forEach((spot, i) => {
      _dummy.position.set(spot.x, spot.y + 0.42 * spot.scale, spot.z);
      _dummy.rotation.set(0, i * 0.73, 0);
      _dummy.scale.setScalar(spot.scale);
      _dummy.updateMatrix();
      shrubMesh.setMatrixAt(i, _dummy.matrix);
      _color.setHSL(0.27 + (i % 5) * 0.012, 0.42, 0.25 + (i % 4) * 0.025);
      shrubMesh.setColorAt(i, _color);
    });
    shrubMesh.instanceMatrix.needsUpdate = true;
    if (shrubMesh.instanceColor) shrubMesh.instanceColor.needsUpdate = true;
    shrubMesh.computeBoundingSphere();
    this.scene.add(shrubMesh);

    const grassGeo = new THREE.ConeGeometry(0.095, 0.62, 5);
    grassGeo.translate(0, 0.31, 0);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x78934a, roughness: 0.96 });
    attachInstancedFoliageWind(grassMat, this.foliageWindTime);
    const grassMesh = new THREE.InstancedMesh(
      grassGeo,
      grassMat,
      understoreySpots.length * 2,
    );
    grassMesh.castShadow = false;
    grassMesh.receiveShadow = false;
    understoreySpots.forEach((spot, i) => {
      for (let blade = 0; blade < 2; blade++) {
        const index = i * 2 + blade;
        _dummy.position.set(spot.x + (blade ? 0.22 : -0.18), spot.y, spot.z + (blade ? -0.16 : 0.2));
        _dummy.rotation.set(0, i * 0.91 + blade * 1.3, blade ? 0.12 : -0.08);
        _dummy.scale.setScalar(0.72 + (i % 4) * 0.08);
        _dummy.updateMatrix();
        grassMesh.setMatrixAt(index, _dummy.matrix);
        _color.setHSL(0.23 + (i % 6) * 0.01, 0.38, 0.34 + (i % 4) * 0.035);
        grassMesh.setColorAt(index, _color);
      }
    });
    grassMesh.instanceMatrix.needsUpdate = true;
    if (grassMesh.instanceColor) grassMesh.instanceColor.needsUpdate = true;
    grassMesh.computeBoundingSphere();
    this.scene.add(grassMesh);

    // 10B. Instanced Roadside Street Furniture (Power Poles, Waste Bins & Telecom Kiosks — strictly off tarmac)
    const propSpots: Array<{ x: number; y: number; z: number; side: number }> = [];
    for (let pz = 395; pz >= -210; pz -= 36) {
      const side = ((Math.round(pz / 36) % 2) + 2) % 2 === 0 ? 1 : -1;
      let px = roadCenterX(pz) + side * 14.2;
      let foundClear = false;
      for (let extra = 0; extra <= 16; extra++) {
        const cx = roadCenterX(pz) + side * (14.2 + extra);
        if (
          Math.abs(cx - hillsLoopX(pz)) >= 12 &&
          getRoadSurfaceAt(cx, pz) !== 'tarmac' &&
          !isOnProceduralRoad(cx, pz, 2.5)
        ) {
          px = cx;
          foundClear = true;
          break;
        }
      }
      if (!foundClear) continue;
      propSpots.push({ x: px, y: groundHeightAt(px, pz), z: pz, side });
    }
    if (propSpots.length > 0) {
      const binCoords: Array<{ x: number; y: number; z: number; side: number }> = [];
      const kioskCoords: Array<{ x: number; y: number; z: number; side: number }> = [];
      propSpots.forEach((sp, i) => {
        const bx = sp.x + sp.side * 0.9;
        const bz = sp.z + 1.4;
        if (getRoadSurfaceAt(bx, bz) !== 'tarmac' && !isOnProceduralRoad(bx, bz, 2.0)) {
          binCoords.push({ x: bx, y: groundHeightAt(bx, bz), z: bz, side: sp.side });
        }
        if (i % 3 === 0) {
          const kx = sp.x + sp.side * 1.4;
          const kz = sp.z - 2.1;
          if (getRoadSurfaceAt(kx, kz) !== 'tarmac' && !isOnProceduralRoad(kx, kz, 2.0)) {
            kioskCoords.push({ x: kx, y: groundHeightAt(kx, kz), z: kz, side: sp.side });
          }
        }
      });
      const powerPoles = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.11, 0.15, 7.6, 6).translate(0, 3.8, 0),
        new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.72, metalness: 0.35 }),
        propSpots.length,
      );
      propSpots.forEach((sp, i) => {
        _dummy.position.set(sp.x, sp.y, sp.z);
        _dummy.rotation.set(0, sp.side > 0 ? Math.PI : 0, 0);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        powerPoles.setMatrixAt(i, _dummy.matrix);
      });
      powerPoles.instanceMatrix.needsUpdate = true;
      this.scene.add(powerPoles);

      if (binCoords.length > 0) {
        const streetBins = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.28, 0.24, 0.88, 8).translate(0, 0.44, 0),
          new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.58 }),
          binCoords.length,
        );
        binCoords.forEach((sp, i) => {
          _dummy.position.set(sp.x, sp.y, sp.z);
          _dummy.rotation.set(0, sp.side > 0 ? Math.PI : 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          streetBins.setMatrixAt(i, _dummy.matrix);
        });
        streetBins.instanceMatrix.needsUpdate = true;
        this.scene.add(streetBins);
      }

      if (kioskCoords.length > 0) {
        const airtimeKiosks = new THREE.InstancedMesh(
          new THREE.BoxGeometry(1.35, 2.15, 1.35).translate(0, 1.08, 0),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.55 }),
          kioskCoords.length,
        );
        kioskCoords.forEach((sp, i) => {
          _dummy.position.set(sp.x, sp.y, sp.z);
          _dummy.rotation.set(0, sp.side > 0 ? Math.PI : 0, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          airtimeKiosks.setMatrixAt(i, _dummy.matrix);
          _color.setHex(i % 2 === 0 ? 0xeab308 : 0xdc2626);
          airtimeKiosks.setColorAt(i, _color);
        });
        airtimeKiosks.instanceMatrix.needsUpdate = true;
        if (airtimeKiosks.instanceColor) airtimeKiosks.instanceColor.needsUpdate = true;
        this.scene.add(airtimeKiosks);
      }
    }

    // 11. Roadblock & Random Check Props & Job Beacon & Shot Warning
    this.roadblockGroup = createRoadblockProp();
    this.roadblockGroup.visible = false;
    this.scene.add(this.roadblockGroup);

    for (let i = 0; i < 4; i++) {
      const pProp = createRandomCheckProp('police');
      pProp.visible = false;
      this.scene.add(pProp);
      this.randomCheckProps.push({ kind: 'police', group: pProp });

      const tProp = createRandomCheckProp('traffic');
      tProp.visible = false;
      this.scene.add(tProp);
      this.randomCheckProps.push({ kind: 'traffic', group: tProp });
    }

    this.jobBeacon = new THREE.Group();
    const pillar = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, 18, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x22c55e,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    pillar.position.y = 9;
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.2, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.08;
    this.jobBeacon.add(pillar, ring);
    this.jobBeacon.position.set(LANDMARKS.marketDepot.x, 0, LANDMARKS.marketDepot.z);
    this.scene.add(this.jobBeacon);

    this.shotWarningMesh = new THREE.Mesh(
      new THREE.RingGeometry(2.8, 3.6, 24),
      new THREE.MeshBasicMaterial({
        color: 0xff2222,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      }),
    );
    this.shotWarningMesh.rotation.x = -Math.PI / 2;
    this.shotWarningMesh.visible = false;
    this.scene.add(this.shotWarningMesh);

    this.aircraftMarkerRing = new THREE.Mesh(
      new THREE.RingGeometry(4.5, 5.4, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfacc15,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      }),
    );
    this.aircraftMarkerRing.rotation.x = -Math.PI / 2;
    this.aircraftMarkerRing.position.set(LANDMARKS.dornierPad.x, 0.16, LANDMARKS.dornierPad.z);
    this.scene.add(this.aircraftMarkerRing);

    this.wildlifeSystem = new WildlifeSystem(this.scene, this.isSoftwareGl, 26);

    const roadTextureSet = new Set<THREE.Texture>([
      this.textures.roadRoughness,
      this.textures.asphaltBump,
      this.textures.asphalt,
      this.textures.marketRoad,
      this.textures.runway,
      this.textures.runwayChisamba,
      this.textures.runwayLakeshore,
      this.textures.runwayHighland,
      this.textures.apronConcrete,
      this.textures.tripleBoulevard,
      this.textures.motorwayAsphalt,
    ]);
    patchSceneRoadMaterials(this.scene, roadTextureSet, this.wetRoadUniforms);
  }

  private buildActors(): void {
    // Player 1 & Player 2 Visible Characters, Light Rally Cars & Heavy Cargo Truck
    this.playerChar = createPlayerCharacter(0xf59e0b, 0x1e293b);
    this.partnerChar = createPlayerCharacter(0x38bdf8, 0x0f172a);
    this.partnerChar.root.visible = false;
    this.policeOfficerChar = createPoliceOfficerCharacter();
    this.policeOfficerChar.root.visible = false;
    this.directorateOfficerChar = createDirectorateOfficerCharacter();
    this.directorateOfficerChar.root.visible = false;

    this.mercyNpc = createMercyCharacter();
    this.mercyNpc.root.position.set(
      CH1_LOCATIONS.mercyNpc.x,
      this.marketPavementFloorY(CH1_LOCATIONS.mercyNpc.x, CH1_LOCATIONS.mercyNpc.z),
      CH1_LOCATIONS.mercyNpc.z,
    );
    this.mercyNpc.root.rotation.set(0, CH1_LOCATIONS.mercyNpc.heading, 0);
    posePlayerCharacter(this.mercyNpc, 'stand', 0, 0, false);
    this.scene.add(this.mercyNpc.root);

    this.playerCar = createPlayerCar(this.textures, 0xd94e28, this.graphicsPreset === 'high');
    this.playerCar.root.position.set(this.playerX, 0, this.playerZ);
    this.playerCar.seatMount.add(this.playerChar.root);
    posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);
    this.playerCarInterior = attachVehicleInteriorAndWear(this.playerCar);
    this.scene.add(this.playerCar.root);

    // Boost neon underglow plane (soft procedural radial glow beneath active car during nitrous boost)
    const glowTex = this.createBoostUnderglowTexture();
    this.boostUnderglowMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      map: glowTex ?? undefined,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const glowGeo = new THREE.PlaneGeometry(3.8, 6.2);
    glowGeo.rotateX(-Math.PI / 2);
    this.boostUnderglowMesh = new THREE.Mesh(glowGeo, this.boostUnderglowMat);
    this.boostUnderglowMesh.visible = false;
    this.boostUnderglowMesh.renderOrder = 3;
    this.scene.add(this.boostUnderglowMesh);

    // Pooled glowing curve-guide chevrons (light up ahead of sharp bends at speed)
    this.cornerChevronGroup = new THREE.Group();
    const chevronShape = new THREE.Shape();
    chevronShape.moveTo(-0.55, -0.95);
    chevronShape.lineTo(0.05, -0.95);
    chevronShape.lineTo(0.82, 0);
    chevronShape.lineTo(0.05, 0.95);
    chevronShape.lineTo(-0.55, 0.95);
    chevronShape.lineTo(0.22, 0);
    chevronShape.closePath();
    const chevronGeo = new THREE.ShapeGeometry(chevronShape);
    for (let i = 0; i < 6; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(chevronGeo, mat);
      mesh.visible = false;
      mesh.renderOrder = 4;
      this.cornerChevronMats.push(mat);
      this.cornerChevronGroup.add(mesh);
    }
    this.scene.add(this.cornerChevronGroup);

    // Showcase comparison vehicles (hidden unless Before/After showcase mode is open)
    this.legacyPlayerCar = createLegacyPlayerCar(this.textures, 0xd94e28);
    this.legacyPlayerCar.root.visible = false;
    this.scene.add(this.legacyPlayerCar.root);

    this.showcasePolice990 = createPoliceCar(this.textures);
    this.showcasePolice990.root.visible = false;
    this.legacyShowcasePolice990 = createLegacyPoliceCar(this.textures);
    this.legacyShowcasePolice990.root.visible = false;

    this.showcaseDirectorate040 = createDirectorateCar(this.textures, '040 MG 001');
    this.showcaseDirectorate040.root.visible = false;
    this.legacyShowcaseDirectorate040 = createLegacyDirectorateCar(this.textures, '040 MG 001');
    this.legacyShowcaseDirectorate040.root.visible = false;

    this.scene.add(
      this.showcasePolice990.root,
      this.legacyShowcasePolice990.root,
      this.showcaseDirectorate040.root,
      this.legacyShowcaseDirectorate040.root,
    );

    this.disabledCarHull = createPlayerCar(this.textures, 0x7c2d12);
    this.disabledCarHull.root.visible = false;
    this.scene.add(this.disabledCarHull.root);

    this.partnerCar = createPlayerCar(this.textures, 0x0284c7);
    this.partnerCar.root.visible = false;
    this.scene.add(this.partnerCar.root);

    this.playerTruck = createCargoTruckPlayer(this.textures);
    this.playerTruck.root.visible = false;
    this.scene.add(this.playerTruck.root);

    // Player-playable Patrol Fleets (Malawi Police 990 + Road Traffic Directorate 040 MG 001/002/003 + Futuristic Hover Bikes)
    this.playerPoliceRig = createPoliceCar(this.textures);
    this.playerPoliceRig.root.visible = false;
    this.scene.add(this.playerPoliceRig.root);

    this.playerPoliceHoverRig = createPoliceHoverBike(this.textures);
    this.playerPoliceHoverRig.root.visible = false;
    this.scene.add(this.playerPoliceHoverRig.root);

    this.playerDirectorateRigs = {
      '040 MG 001': createDirectorateCar(this.textures, '040 MG 001'),
      '040 MG 002': createDirectorateCar(this.textures, '040 MG 002'),
      '040 MG 003': createDirectorateCar(this.textures, '040 MG 003'),
    };
    for (const rig of Object.values(this.playerDirectorateRigs)) {
      rig.root.visible = false;
      this.scene.add(rig.root);
    }

    this.playerDirectorateHoverRig = createDirectorateHoverBike(this.textures, '040 MG 001');
    this.playerDirectorateHoverRig.root.visible = false;
    this.scene.add(this.playerDirectorateHoverRig.root);

    // Online Pursuit remote player rigs
    this.remoteDriverCar = createPlayerCar(this.textures, 0xd94e28);
    this.remoteDriverCar.root.visible = false;
    this.remoteDriverChar = createPlayerCharacter(0xf59e0b, 0x1e293b);
    this.remoteDriverChar.root.visible = false;
    this.remotePoliceRig = createPoliceCar(this.textures);
    this.remotePoliceRig.root.visible = false;
    this.remoteDirectorateRig = createDirectorateCar(this.textures, '040 MG 001');
    this.remoteDirectorateRig.root.visible = false;
    this.scene.add(
      this.remoteDriverCar.root,
      this.remoteDriverChar.root,
      this.remotePoliceRig.root,
      this.remoteDirectorateRig.root,
    );

    // 4 Usable Spare Cars placed along route landmarks for on-foot vehicle changes
    for (const def of SPARE_CARS) {
      const rig = createPlayerCar(this.textures, def.color);
      const sy = groundHeightAt(def.x, def.z);
      rig.root.position.set(def.x, sy, def.z);
      rig.root.rotation.y = def.heading;
      const ring = createSpareCarRing();
      ring.position.set(def.x, sy + 0.08, def.z);
      this.scene.add(rig.root, ring);
      this.spareCarActors.push({ def, rig, ring, taken: false });
    }

    // 5 Police On-Foot Chasers + 6 Road Traffic Directorate (040 MG) On-Foot Chasers & Capture Zone Ring
    for (let i = 0; i < 5; i++) {
      const rig = createPoliceOfficerCharacter();
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.policeFootChasers.push({
        rig,
        active: false,
        x: 0,
        z: 0,
        prevX: 0,
        prevZ: 0,
        heading: 0,
        prevHeading: 0,
        walkPhase: 0,
        pulseAccum: 0,
      });
    }
    for (let i = 0; i < LANDMARKS.directorateZones.length; i++) {
      const rig = createDirectorateOfficerCharacter();
      rig.root.visible = false;
      this.scene.add(rig.root);
      this.directorateFootChasers.push({
        rig,
        active: false,
        x: 0,
        z: 0,
        prevX: 0,
        prevZ: 0,
        heading: 0,
        prevHeading: 0,
        walkPhase: 0,
        pulseAccum: 0,
      });
    }
    this.captureZoneRing = createCaptureZoneRing();
    this.scene.add(this.captureZoneRing);

    // AI Suspect & Decoy Sedans for Solo Police & Directorate roles
    this.aiSuspectRig = createPlateSedan(this.textures, WANTED_PLATE, 0xd94e28);
    this.aiSuspectRig.visible = false;
    this.aiSuspectChar = createPlayerCharacter(0xf59e0b, 0x1e293b);
    this.aiSuspectChar.root.visible = false;
    this.scene.add(this.aiSuspectRig, this.aiSuspectChar.root);

    const decoyConfigs: Array<{ z: number; minZ: number; maxZ: number; dir: 1 | -1; route: 'main' | 'hills'; color: number }> = [
      { z: 165, minZ: -80, maxZ: 310, dir: -1, route: 'main', color: 0x94a3b8 },
      { z: -45, minZ: -295, maxZ: 140, dir: 1, route: 'main', color: 0x3b82f6 },
      { z: 25, minZ: -210, maxZ: 135, dir: -1, route: 'hills', color: 0x10b981 },
    ];
    SCAN_DECOY_PLATES.slice(0, 3).forEach((plate, i) => {
      const cfg = decoyConfigs[i];
      const mesh = createPlateSedan(this.textures, plate, cfg.color);
      mesh.visible = false;
      this.scene.add(mesh);
      this.decoySedans.push({
        plate,
        mesh,
        x: 0,
        z: cfg.z,
        heading: cfg.dir === -1 ? 0 : Math.PI,
        speed: 14.5 + i * 1.4,
        dir: cfg.dir,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        route: cfg.route,
        dismissed: false,
      });
    });

    for (let i = 0; i < 6; i++) {
      const pMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 42, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      pMesh.visible = false;
      this.pingPillars.push(pMesh);
      this.scene.add(pMesh);
    }

    // 14 Flyable Aircraft & Helicopters at Chisamba Airstrip
    this.gazelleRig = createGazelleHelicopter(this.textures);
    this.gazelleRig.root.position.set(this.gazellePos.x, 0, this.gazellePos.z);
    this.gazelleRig.root.rotation.y = this.gazellePos.h;
    this.scene.add(this.gazelleRig.root);

    this.pumaRig = createPumaHelicopter(this.textures);
    this.pumaRig.root.position.set(this.pumaPos.x, 0, this.pumaPos.z);
    this.pumaRig.root.rotation.y = this.pumaPos.h;
    this.scene.add(this.pumaRig.root);

    this.dornierRig = createDornier228(this.textures);
    this.dornierRig.root.position.set(this.dornierPos.x, 0, this.dornierPos.z);
    this.dornierRig.root.rotation.y = this.dornierPos.h;
    this.scene.add(this.dornierRig.root);

    for (const kind of AIRCRAFT_KIND_ORDER) {
      if (kind === 'dornier228' || kind === 'gazelle' || kind === 'puma') continue;
      const spot = AIRCRAFT_PARKING_SPOTS[kind];
      const rig = createBaseAircraftRig(kind, this.textures);
      rig.root.position.set(spot.x, 0, spot.z);
      rig.root.rotation.y = spot.heading;
      this.scene.add(rig.root);
      this.extraAircraftRigs.set(kind, rig);
    }

    this.gunshipRig = createMilitaryGunship(this.textures);
    if (this.gunshipRig.searchBeam) this.gunshipRig.searchBeam.visible = false;
    this.gunshipRig.root.visible = false;
    this.scene.add(this.gunshipRig.root);

    // Post-landing getaway car, beacon, single obstacle, exit checkpoint archway & SAM zone indicator
    this.getawayCarRig = createPlayerCar(this.textures, 0x10b981);
    this.getawayCarRig.root.visible = false;
    this.scene.add(this.getawayCarRig.root);

    this.getawayBeacon = createGetawayBeacon();
    this.scene.add(this.getawayBeacon);

    this.getawayObstacleMesh = createRoadObstacleMesh('solidBarrier', this.textures);
    this.getawayObstacleMesh.visible = false;
    this.scene.add(this.getawayObstacleMesh);

    this.checkpointArchMesh = createCheckpointArchway();
    this.scene.add(this.checkpointArchMesh);

    this.samDangerMesh = createSamDangerZoneMesh();
    this.scene.add(this.samDangerMesh);

    // 5 Malawi Police 990 Rapid Response 4x4 Pickups across Main M1, West Rail & Eastbank (left-hand traffic!)
    const policeStarts: Array<{ z: number; minZ: number; maxZ: number; dir: 1 | -1; route: 'main' | 'westRail' | 'eastbank' }> = [
      { z: 215, minZ: 155, maxZ: 365, dir: -1, route: 'main' },
      { z: -45, minZ: -290, maxZ: 120, dir: 1, route: 'main' },
      { z: 165, minZ: 10, maxZ: 245, dir: -1, route: 'westRail' },
      { z: 145, minZ: 10, maxZ: 245, dir: 1, route: 'eastbank' },
      { z: 295, minZ: 185, maxZ: 405, dir: -1, route: 'main' },
    ];
    for (const p of policeStarts) {
      const rig = createPoliceCar(this.textures);
      const px = this.resolvePatrolRouteX(p.route, p.z) + (p.dir === -1 ? -3.5 : 3.5);
      const polHeading = p.dir === -1 ? 0 : Math.PI;
      rig.root.position.set(px, groundHeightAt(px, p.z), p.z);
      rig.root.rotation.y = polHeading;
      this.scene.add(rig.root);
      this.policeActors.push({
        rig,
        x: px,
        z: p.z,
        prevX: px,
        prevZ: p.z,
        heading: polHeading,
        prevHeading: polHeading,
        speed: 13.0,
        curSpeed: 13.0,
        stunTimer: 0,
        hitCooldown: 0,
        patrolDir: p.dir,
        patrolMinZ: p.minZ,
        patrolMaxZ: p.maxZ,
        route: p.route,
        axis: 'z',
        regionalPatrol: false,
      });
    }
    for (const op of OUTER_POLICE_PATROLS) {
      const rig = createPoliceCar(this.textures);
      const axis = this.isRouteXAxis(op.route) ? 'x' : 'z';
      const { x: px, z: pz, heading } = this.computePatrolPose(op.route, op.coord, op.dir, 3.5);
      rig.root.position.set(px, groundHeightAt(px, pz), pz);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.policeActors.push({
        rig,
        x: px,
        z: pz,
        prevX: px,
        prevZ: pz,
        heading,
        prevHeading: heading,
        speed: 13.5,
        curSpeed: 13.5,
        stunTimer: 0,
        hitCooldown: 0,
        patrolDir: op.dir,
        patrolMinZ: op.minCoord,
        patrolMaxZ: op.maxCoord,
        route: op.route,
        axis,
        regionalPatrol: true,
      });
    }

    // 6 Core + Outer Regional Road Traffic Directorate SUVs (040 MG 001–003) with sirens & dual-tone lightbars
    LANDMARKS.directorateZones.forEach((cfg, idx) => {
      const rig = createDirectorateCar(this.textures, cfg.plate);
      const midZ = (cfg.minZ + cfg.maxZ) / 2;
      const dir: 1 | -1 = idx % 2 === 1 ? -1 : 1;
      const centerX = this.resolvePatrolRouteX(cfg.route, midZ);
      const dx = centerX + (dir === -1 ? -3.5 : 3.5);
      const dirHeading = dir === -1 ? 0 : Math.PI;
      rig.root.position.set(dx, groundHeightAt(dx, midZ), midZ);
      rig.root.rotation.y = dirHeading;
      this.scene.add(rig.root);
      this.directorateActors.push({
        rig,
        x: dx,
        z: midZ,
        prevX: dx,
        prevZ: midZ,
        heading: dirHeading,
        prevHeading: dirHeading,
        speed: 14.0,
        curSpeed: 14.0,
        stunTimer: 0,
        hitCooldown: 0,
        patrolDir: dir,
        minZ: cfg.minZ,
        maxZ: cfg.maxZ,
        route: cfg.route,
        axis: 'z',
        regionalPatrol: false,
      });
    });
    for (const od of OUTER_DIRECTORATE_PATROLS) {
      const rig = createDirectorateCar(this.textures, od.plate);
      const axis = this.isRouteXAxis(od.route) ? 'x' : 'z';
      const { x: dx, z: dz, heading } = this.computePatrolPose(od.route, od.coord, od.dir, 3.5);
      rig.root.position.set(dx, groundHeightAt(dx, dz), dz);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.directorateActors.push({
        rig,
        x: dx,
        z: dz,
        prevX: dx,
        prevZ: dz,
        heading,
        prevHeading: heading,
        speed: 14.5,
        curSpeed: 14.5,
        stunTimer: 0,
        hitCooldown: 0,
        patrolDir: od.dir,
        minZ: od.minCoord,
        maxZ: od.maxCoord,
        route: od.route,
        axis,
        regionalPatrol: true,
      });
    }

    // Futuristic Hover Bike Interceptor Squad (Core + Outer Metropolis/East Capital/North/South/Hills)
    const hoverBikeConfigs: Array<{
      faction: 'police' | 'directorate';
      plate?: DirectorateFleetId;
      route: HoverBikeActor['route'];
      z: number;
      minZ: number;
      maxZ: number;
      dir: 1 | -1;
      speed: number;
    }> = [
      { faction: 'police', route: 'main', z: 265, minZ: 45, maxZ: 390, dir: -1, speed: 19.5 },
      { faction: 'police', route: 'westOuter', z: 120, minZ: -380, maxZ: 520, dir: 1, speed: 22.0 },
      { faction: 'police', route: 'eastbank', z: 140, minZ: -10, maxZ: 245, dir: -1, speed: 20.0 },
      { faction: 'directorate', plate: '040 MG 001', route: 'main', z: 135, minZ: -260, maxZ: 360, dir: 1, speed: 22.5 },
      { faction: 'directorate', plate: '040 MG 002', route: 'westOuter', z: -90, minZ: -440, maxZ: 480, dir: -1, speed: 23.5 },
      { faction: 'directorate', plate: '040 MG 003', route: 'westRail', z: 185, minZ: -10, maxZ: 245, dir: 1, speed: 21.5 },
      ...OUTER_HOVER_BIKE_PATROLS.map((hb) => ({
        faction: hb.faction,
        plate: hb.plate,
        route: hb.route,
        z: hb.coord,
        minZ: hb.minCoord,
        maxZ: hb.maxCoord,
        dir: hb.dir,
        speed: hb.speed,
      })),
    ];
    hoverBikeConfigs.forEach((hc, hIdx) => {
      const rig =
        hc.faction === 'police'
          ? createPoliceHoverBike(this.textures)
          : createDirectorateHoverBike(this.textures, hc.plate || '040 MG 001');
      const axis = this.isRouteXAxis(hc.route) ? 'x' : 'z';
      const { x: hx, z: hz, heading: hHeading } = this.computePatrolPose(hc.route, hc.z, hc.dir, 4.8);
      rig.root.position.set(hx, groundHeightAt(hx, hz), hz);
      rig.root.rotation.y = hHeading;
      this.scene.add(rig.root);
      this.hoverBikeActors.push({
        rig,
        faction: hc.faction,
        plate: hc.plate,
        x: hx,
        z: hz,
        prevX: hx,
        prevZ: hz,
        heading: hHeading,
        prevHeading: hHeading,
        bankRoll: 0,
        speed: hc.speed,
        curSpeed: hc.speed,
        stunTimer: 0,
        hitCooldown: 0,
        patrolDir: hc.dir,
        minZ: hc.minZ,
        maxZ: hc.maxZ,
        route: hc.route,
        axis,
        phase: hIdx * 1.15,
        active: true,
      });
    });

    this.rerollRandomChecksAndPatrols(true, 70);

    // Left-hand Civilian & 2063 Mixed Traffic Pool (dynamic major-corridor pool + outer avenue fleet):
    // Northbound (-1) drives on -X, Southbound (+1) drives on +X
    const trafficDefs: Array<{
      kind: 'minibus' | 'truck' | 'bicycle' | 'kabaza' | 'ev' | 'shuttle' | 'sedan' | 'emergency';
      corridor: TrafficCorridorId;
      lockedCorridor?: boolean;
      rushHourOnly?: boolean;
      flyoverId?: 'northern-gateway-flyover' | 'capital-centre-flyover';
      flyoverCenterZ?: number;
      z: number;
      dir: 1 | -1;
      laneSlot?: 0 | 1;
    }> = [
      { kind: 'minibus', corridor: 'main', z: 310, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: 350, dir: 1, laneSlot: 0 },
      { kind: 'kabaza', corridor: 'main', z: 292, dir: -1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'main', z: 120, dir: 1, laneSlot: 0 },
      { kind: 'truck', corridor: 'westRail', z: 95, dir: -1, laneSlot: 0 },
      { kind: 'truck', corridor: 'main', z: -195, dir: 1, laneSlot: 0 },
      { kind: 'bicycle', corridor: 'eastbank', z: 185, dir: -1, laneSlot: 0 },
      { kind: 'bicycle', corridor: 'main', z: 155, dir: 1, laneSlot: 0 },
      { kind: 'kabaza', corridor: 'eastbank', z: 148, dir: -1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'main', z: -125, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: 270, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'eastbank', z: 210, dir: -1, laneSlot: 0 },
      // 2063 Futuristic Manual EVs
      { kind: 'ev', corridor: 'main', z: 215, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'eastbank', z: 135, dir: 1, laneSlot: 0 },
      { kind: 'ev', corridor: 'main', z: -65, dir: -1, laneSlot: 1 },
      // 2063 Autonomous Transit Shuttles (larger safe headway & station stops)
      { kind: 'shuttle', corridor: 'main', z: 245, dir: -1, laneSlot: 0 },
      { kind: 'shuttle', corridor: 'eastbank', z: 165, dir: 1, laneSlot: 0 },
      // Emergency services are visible in the live traffic pool: ambulance and fire appliance.
      { kind: 'emergency', corridor: 'main', z: 102, dir: -1, laneSlot: 1 },
      { kind: 'emergency', corridor: 'westRail', z: 38, dir: 1, laneSlot: 0 },
      // Dedicated traffic streams use the flyover's own X-axis route and elevation.
      { kind: 'sedan', corridor: 'main', lockedCorridor: true, flyoverId: 'northern-gateway-flyover', flyoverCenterZ: 45, z: -72, dir: 1, laneSlot: 0 },
      { kind: 'ev', corridor: 'main', lockedCorridor: true, flyoverId: 'northern-gateway-flyover', flyoverCenterZ: 45, z: 72, dir: -1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'main', lockedCorridor: true, flyoverId: 'capital-centre-flyover', flyoverCenterZ: 185, z: -62, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', lockedCorridor: true, flyoverId: 'capital-centre-flyover', flyoverCenterZ: 185, z: 62, dir: -1, laneSlot: 0 },
      { kind: 'ev', corridor: 'main', lockedCorridor: true, flyoverId: 'northern-gateway-flyover', flyoverCenterZ: 45, z: -36, dir: 1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'main', lockedCorridor: true, flyoverId: 'northern-gateway-flyover', flyoverCenterZ: 45, z: 36, dir: -1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'main', lockedCorridor: true, flyoverId: 'capital-centre-flyover', flyoverCenterZ: 185, z: -28, dir: 1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', lockedCorridor: true, flyoverId: 'capital-centre-flyover', flyoverCenterZ: 185, z: 28, dir: -1, laneSlot: 1 },
      // Capital Centre rush-hour multi-lane waves & cross-corridor cars
      { kind: 'ev', corridor: 'main', z: 195, dir: -1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'main', z: 222, dir: -1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'main', z: 230, dir: 1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: 150, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: 170, dir: 1, laneSlot: 1 },
      { kind: 'shuttle', corridor: 'main', z: 175, dir: 1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'main', z: 205, dir: -1, laneSlot: 0 },
      { kind: 'truck', corridor: 'main', z: 140, dir: 1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: 112, dir: -1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'main', z: 262, dir: 1, laneSlot: 1 },
      { kind: 'kabaza', corridor: 'westRail', z: 162, dir: 1, laneSlot: 0 },
      // Additional cars across Southgate, West Rail, Eastbank, and Northern Motorway
      { kind: 'sedan', corridor: 'main', z: 392, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'westRail', z: 185, dir: 1, laneSlot: 0 },
      { kind: 'truck', corridor: 'westRail', z: 140, dir: 1, laneSlot: 0 },
      { kind: 'ev', corridor: 'westRail', z: 55, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'eastbank', z: 85, dir: 1, laneSlot: 0 },
      { kind: 'ev', corridor: 'eastbank', z: 195, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: 65, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: -20, dir: 1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'main', z: -150, dir: 1, laneSlot: 0 },
      // Rush-hour surge pool headroom on major corridors (boulevard, arterial, motorway)
      { kind: 'ev', corridor: 'main', z: 188, dir: 1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'main', z: 132, dir: -1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'main', z: 98, dir: 1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: 24, dir: -1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'westRail', z: 118, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'eastbank', z: 108, dir: 1, laneSlot: 1 },
      { kind: 'shuttle', corridor: 'main', z: -88, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: -245, dir: -1, laneSlot: 1 },
      // Expanded Outer Metropolis Avenue & East Capital Waterfront traffic
      { kind: 'sedan', corridor: 'westOuter', lockedCorridor: true, z: 460, dir: -1, laneSlot: 0 },
      { kind: 'ev', corridor: 'westOuter', lockedCorridor: true, z: 240, dir: 1, laneSlot: 1 },
      { kind: 'truck', corridor: 'westOuter', lockedCorridor: true, z: 15, dir: -1, laneSlot: 0 },
      { kind: 'minibus', corridor: 'westOuter', lockedCorridor: true, z: -220, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'westOuter', lockedCorridor: true, z: -480, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'eastCapital', lockedCorridor: true, z: 320, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'eastCapital', lockedCorridor: true, z: 440, dir: -1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'eastCapital', lockedCorridor: true, z: 560, dir: 1, laneSlot: 0 },
      { kind: 'truck', corridor: 'eastCapital', lockedCorridor: true, z: 620, dir: -1, laneSlot: 0 },
      { kind: 'ev', corridor: 'eastCapital', lockedCorridor: true, z: 375, dir: -1, laneSlot: 0 },
      // Extra rush-hour commuter units on outer major avenues
      { kind: 'ev', corridor: 'westOuter', lockedCorridor: true, rushHourOnly: true, z: 120, dir: 1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'westOuter', lockedCorridor: true, rushHourOnly: true, z: -95, dir: -1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'eastCapital', lockedCorridor: true, rushHourOnly: true, z: 495, dir: 1, laneSlot: 1 },
      { kind: 'ev', corridor: 'eastCapitalOuter', lockedCorridor: true, rushHourOnly: true, z: 435, dir: -1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'southM1', lockedCorridor: true, rushHourOnly: true, z: 540, dir: -1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'southBypass', lockedCorridor: true, rushHourOnly: true, z: -45, dir: 1, laneSlot: 1 },
      // Match-day surge: extra buses, trucks, sedans & EVs across Lilongwe core corridors
      { kind: 'minibus', corridor: 'main', z: 335, dir: -1, laneSlot: 1 },
      { kind: 'minibus', corridor: 'main', z: 25, dir: 1, laneSlot: 0 },
      { kind: 'truck', corridor: 'main', z: 280, dir: 1, laneSlot: 1 },
      { kind: 'truck', corridor: 'eastbank', z: 60, dir: -1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: 300, dir: 1, laneSlot: 1 },
      { kind: 'sedan', corridor: 'westRail', z: 215, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: 58, dir: -1, laneSlot: 1 },
      { kind: 'ev', corridor: 'main', z: -120, dir: 1, laneSlot: 0 },
      { kind: 'shuttle', corridor: 'westRail', z: 130, dir: 1, laneSlot: 0 },
      { kind: 'sedan', corridor: 'main', z: -210, dir: 1, laneSlot: 1 },
      // All remaining Outer Districts, East-West Highways, South Bypass, North Ring, Hills & Lakeshore
      ...OUTER_TRAFFIC_DEFS.map((ot) => ({
        kind: ot.kind,
        corridor: ot.corridor,
        lockedCorridor: true,
        z: ot.coord,
        dir: ot.dir,
        laneSlot: ot.laneSlot,
      })),
    ];
    const evColors = [0x0f766e, 0x0284c7, 0x475569, 0x1d4ed8];
    const sedanColors = [0x94a3b8, 0x334155, 0x991b1b, 0x166534, 0x1e3a8a, 0xb45309];
    let evIdx = 0;
    let sedanIdx = 0;
    trafficDefs.forEach((td, idx) => {
      const mesh =
        td.kind === 'minibus'
          ? createMinibus(this.textures)
          : td.kind === 'truck'
            ? createTruck(this.textures)
            : td.kind === 'bicycle'
              ? createBicycle(idx % 2 === 1)
              : td.kind === 'kabaza'
                ? createKabazaMoto()
                : td.kind === 'ev'
                  ? createEvSedan(this.textures, evColors[evIdx++ % evColors.length])
                  : td.kind === 'sedan'
                    ? createPlateSedan(
                        this.textures,
                        `MZ ${410 + sedanIdx * 17}`,
                        sedanColors[sedanIdx++ % sedanColors.length],
                      )
                    : td.kind === 'emergency'
                      ? idx % 2 === 0 ? createMinibus(this.textures) : createTruck(this.textures)
                      : createAutonomousShuttle(this.textures);
      const laneSlot: 0 | 1 = td.laneSlot ?? ((idx % 2) as 0 | 1);
      const axis = td.flyoverId ? 'x' : this.isRouteXAxis(td.corridor) ? 'x' : 'z';
      const laneMag =
        td.kind === 'bicycle' || td.kind === 'kabaza'
          ? td.corridor === 'main'
            ? 6.3
            : 5.4
          : td.kind === 'shuttle'
            ? td.corridor === 'main'
              ? 8.2
              : 5.2
            : laneSlot === 1
              ? 6.8
              : 3.5;
      const flyoverOuterLane = td.flyoverId === 'northern-gateway-flyover' ? 4.8 : 4.2;
      const flyoverInnerLane = td.flyoverId === 'northern-gateway-flyover' ? 1.7 : 1.5;
      const laneOffset = (axis === 'x' ? -td.dir : td.dir) * (td.flyoverId ? (laneSlot === 1 ? flyoverOuterLane : flyoverInnerLane) : laneMag);
      const recklessProfile = resolveRecklessProfile(td.kind, idx);
      const baseSpeed =
        (td.kind === 'bicycle'
          ? 5.2
          : td.kind === 'truck'
            ? 11.5
            : td.kind === 'shuttle'
              ? 12.2
              : td.kind === 'emergency'
                ? 16.8
                : td.kind === 'ev'
                  ? 17.5
                  : td.kind === 'sedan'
                    ? 16.2
                    : 14.5) * recklessProfile.speedMult;
      const centerCoord = td.flyoverId ? (td.flyoverCenterZ ?? td.z) : this.corridorCenterX(td.corridor, td.z);
      const tx = axis === 'x' ? td.z : centerCoord + laneOffset;
      const tz = axis === 'x' ? (td.flyoverCenterZ ?? centerCoord) + laneOffset : td.z;
      const dLatRoad =
        this.corridorCenterX(td.corridor, td.z + 1) - this.corridorCenterX(td.corridor, td.z - 1);
      const heading =
        axis === 'x'
          ? headingFromVelocityXZ(td.dir * 2, td.dir * dLatRoad)
          : headingFromVelocityXZ(td.dir * dLatRoad, td.dir * 2);
      const active = Boolean(td.flyoverId) || idx < 28 || (Boolean(td.lockedCorridor) && !td.rushHourOnly);
      const spawnFlyover = td.flyoverId ? getGradeSeparatedRoadSample(tx, tz) : null;
      mesh.position.set(tx, spawnFlyover?.elevation ?? groundHeightAt(tx, tz), tz);
      mesh.rotation.y = heading;
      mesh.visible = active;
      this.scene.add(mesh);
      this.trafficActors.push({
        mesh,
        kind: td.kind,
        corridor: td.corridor,
        flyoverId: td.flyoverId,
        flyoverCenterZ: td.flyoverCenterZ,
        axis,
        lockedCorridor: td.lockedCorridor,
        rushHourOnly: td.rushHourOnly,
        active,
        laneSlot,
        x: tx,
        z: tz,
        prevX: tx,
        prevZ: tz,
        heading,
        prevHeading: heading,
        laneOffset,
        targetLaneOffset: laneOffset,
        laneChangeCooldown: 0,
        overtaking: false,
        dir: td.dir,
        baseSpeed,
        speed: baseSpeed,
        curSpeed: baseSpeed,
        stunTimer: 0,
        hitCooldown: 0,
        stopPauseTimer: 0,
        recklessProfile,
        recklessPhase: idx * 1.73,
      });
    });

    // Regional minibuses and freight vehicles share the same fixed-step traffic,
    // collision, obstacle-sweep and player-impact systems as city traffic.
    for (const [settlementIndex, settlement] of REGIONAL_SETTLEMENTS.entries()) {
      const ambientGroup = new THREE.Group();
      ambientGroup.name = `regional-ambient-life-${settlement.id}`;
      ambientGroup.userData.ruralSettlementX = settlement.x;
      ambientGroup.userData.ruralSettlementZ = settlement.z;
      addRegionalAmbientLife(ambientGroup, settlement, settlementIndex);
      this.scene.add(ambientGroup);
      this.regionalAmbientGroups.push(ambientGroup);
      const route = findRegionalAmbientRoute(settlement);
      if (!route) continue;
      const dx = route.to.x - route.from.x;
      const dz = route.to.z - route.from.z;
      const length = Math.hypot(dx, dz);
      if (length < 25) continue;
      for (const laneSide of [-1, 1] as const) {
        const kind: TrafficActor['kind'] = laneSide < 0 ? 'minibus' : 'truck';
        const mesh = kind === 'minibus' ? createMinibus(this.textures) : createTruck(this.textures);
        const progress = laneSide < 0 ? 0.18 : 0.68;
        const nx = -dz / length;
        const nz = dx / length;
        const laneOffset = laneSide * Math.min(2.0, route.width * 0.17);
        const x = route.from.x + dx * progress + nx * laneOffset;
        const z = route.from.z + dz * progress + nz * laneOffset;
        const heading = headingFromVelocityXZ(dx * laneSide, dz * laneSide);
        mesh.position.set(x, groundHeightAt(x, z), z);
        mesh.rotation.y = heading;
        this.scene.add(mesh);
        this.trafficActors.push({
          mesh, kind, active: true, laneSlot: laneSide < 0 ? 0 : 1,
          x, z, prevX: x, prevZ: z, heading, prevHeading: heading,
          laneOffset, targetLaneOffset: laneOffset, dir: laneSide,
          baseSpeed: route.roadClass === 'gravel' ? 5.0 : 8.2,
          speed: route.roadClass === 'gravel' ? 5.0 : 8.2,
          curSpeed: route.roadClass === 'gravel' ? 5.0 : 8.2,
          stunTimer: 0, hitCooldown: 0, stopPauseTimer: 0,
          lockedCorridor: true,
          regionalPath: {
            fromX: route.from.x, fromZ: route.from.z,
            toX: route.to.x, toZ: route.to.z,
            progress, laneSide, laneOffset: Math.min(2.0, route.width * 0.17), length,
            speedLimit: route.roadClass === 'gravel' ? 5.0 : 8.2,
          },
        });
      }
    }

    // Ground Delivery/Cargo Robots in Old Town Court, Capital Plaza & West Rail Yard
    for (const lane of CARGO_ROBOT_LANES) {
      const robot = createCargoRobot();
      const rx = (lane.minX + lane.maxX) / 2;
      const rz = (lane.minZ + lane.maxZ) / 2;
      robot.position.set(rx, groundHeightAt(rx, rz), rz);
      this.scene.add(robot);
      this.cargoRobots.push({
        mesh: robot,
        x: rx,
        z: rz,
        minZ: lane.minZ,
        maxZ: lane.maxZ,
        dir: -1,
        speed: 2.8,
        crossingZ: lane.crossingZ,
      });
    }

    // Overhead Delivery & Maintenance Drones (strictly south of Chisamba runway airspace)
    DRONE_CORRIDORS.forEach((dc, idx) => {
      const drone = createCityDrone();
      const clampedStartZ = Math.max(DRONE_MIN_SAFE_Z, dc.startZ);
      const clampedEndZ = Math.max(DRONE_MIN_SAFE_Z, dc.endZ);
      drone.position.set(dc.startX, dc.altitudeY, clampedStartZ);
      this.scene.add(drone);
      this.cityDrones.push({
        mesh: drone,
        startX: dc.startX,
        startZ: clampedStartZ,
        endX: dc.endX,
        endZ: clampedEndZ,
        altitudeY: dc.altitudeY,
        speedMs: dc.speedMs,
        phase: idx * 1.4,
      });
    });

    // Signalized Market Crosswalk Pedestrians + Dynamic Business-Sidewalk Pedestrian Pool
    const pedColors = [0xd94e28, 0x2563eb, 0xf59e0b, 0x10b981, 0x9333ea, 0xe11d48];
    const crosswalkPositions = buildSignalisedCrosswalkSpawns(CITY_SIGNAL_JUNCTIONS);
    crosswalkPositions.forEach(({ x: px, z: pz, junctionId }, idx) => {
      const mesh = createPedestrian(pedColors[idx % pedColors.length], idx);
      mesh.position.set(px, 0, pz);
      this.scene.add(mesh);
      this.pedestrians.push({
        mesh,
        x: px,
        z: pz,
        baseX: px,
        baseZ: pz,
        phase: idx * 1.3,
        crosswalk: true,
        crossingJunctionId: junctionId,
        crossingSideX: px,
        crossedThisSignalPhase: false,
        stepAsideTimer: 0,
        active: true,
        headLookYaw: 0,
        reactionKind: 'none',
        reactionTimer: 0,
        reactionCooldown: 0,
      });
    });

    this.businessSidewalkZones = buildBusinessSidewalkZones(
      this.staticColliders,
      this.cityWorld?.procBuildings ?? [],
    );
    this.businessNavGraph = buildPedestrianNavGraph(
      this.businessSidewalkZones,
      this.staticColliders,
      this.cityWorld?.procBuildings ?? [],
    );
    this.businessPedPool = createBusinessPedestrianPool(44, 2063);
    this.businessPedPool.forEach((ag, idx) => {
      const mesh = createPedestrian(pedColors[(idx + crosswalkPositions.length) % pedColors.length], idx + crosswalkPositions.length);
      mesh.visible = false;
      this.scene.add(mesh);
      this.pedestrians.push({
        mesh,
        x: ag.x,
        z: ag.z,
        baseX: ag.x,
        baseZ: ag.z,
        phase: ag.stridePhase,
        crosswalk: false,
        stepAsideTimer: 0,
        active: false,
        poolIndex: idx,
        headLookYaw: 0,
        reactionKind: 'none',
        reactionTimer: 0,
        reactionCooldown: 0,
      });
    });
    this.pedestrians.forEach((ped, idx) => {
      const rig = ped.mesh.userData.charRig as PlayerCharacterRig | undefined;
      if (rig) this.characterLife.registerRig(rig, idx, ped.x, ped.z);
    });
    this.updateAgentGraphicsBudget();

    // Driving Rings (Blue Route, Gold Skill, Purple Bonus Branch)
    for (const def of DRIVING_RINGS) {
      const rig = createDrivingRing(def.type);
      const ry = groundHeightAt(def.x, def.z);
      rig.root.position.set(def.x, ry, def.z);
      rig.root.rotation.y = def.heading;
      rig.root.visible = def.type !== 'purple';
      this.scene.add(rig.root);
      this.drivingRings.push({ def, rig, collected: false, missed: false });
    }

    // Road Obstacles (cones, crates, potholes, deep gravel, wet shoulders, parked sedans, solid barriers, plus 7 campaign hazards)
    for (let idx = 0; idx < ROAD_OBSTACLES.length; idx++) {
      const def = ROAD_OBSTACLES[idx];
      const mesh = createRoadObstacleMesh(def.kind, this.textures);
      const oy = groundHeightAt(def.x, def.z);
      const oh = def.heading ?? roadTangentAngle(def.z);
      mesh.position.set(def.x, oy, def.z);
      mesh.rotation.y = oh;
      this.scene.add(mesh);
      this.roadObstacles.push({
        def,
        mesh,
        x: def.x,
        y: oy,
        z: def.z,
        baseX: def.x,
        baseZ: def.z,
        heading: oh,
        scattered: false,
        vx: 0,
        vy: 0,
        vz: 0,
        rotSpeed: 0,
        cooldown: 0,
        triggered: false,
        phase: idx * 1.17,
      });
    }

    // Small pooled set of unsignalled pedestrians and livestock for occasional roadside crossings.
    for (const kind of ['person', 'livestock'] as const) {
      const isPerson = kind === 'person';
      const def: RoadObstacleDef = {
        id: `random-crossing-${kind}`,
        kind: isPerson ? 'marketCrowd' : 'livestock',
        x: 0, z: 0, radius: isPerson ? 0.82 : 1.35,
      };
      const mesh = isPerson
        ? createPedestrian(0xc26a3e, 73)
        : createRoadObstacleMesh('livestock', this.textures);
      mesh.visible = false;
      this.scene.add(mesh);
      const actor: RoadObstacleActor = {
        def, mesh, x: 0, y: 0, z: 0, baseX: 0, baseZ: 0, heading: 0,
        scattered: false, vx: 0, vy: 0, vz: 0, rotSpeed: 0, cooldown: 0,
        triggered: false, phase: kind === 'person' ? 0.4 : 1.7,
        randomCrossing: true,
      };
      this.roadObstacles.push(actor);
      this.unexpectedCrossingActors.push(actor);
    }

    // 18 Collectibles (6 postcards, 6 cassettes, 6 badges)
    for (const item of COLLECTIBLES) {
      const mesh = createCollectibleMesh(item.kind);
      const cy = Math.max(item.y, groundHeightAt(item.x, item.z) + 0.1);
      mesh.position.set(item.x, cy, item.z);
      mesh.visible = !this.collectedIds.has(item.id);
      this.scene.add(mesh);
      this.collectibleActors.push({ item, mesh, collected: this.collectedIds.has(item.id) });
    }

    // Spike strip pool for SpikeLayer pursuit unit
    for (let i = 0; i < 2; i++) {
      const mesh = createSpikeStripMesh();
      this.scene.add(mesh);
      this.spikeStrips.push({ mesh, x: 0, z: 0, active: false, ttl: 0, dodged: false });
    }

    // Personal-best ghost car rig + glowing ahead trajectory ribbon
    this.ghostCarRig = createGhostCarMesh();
    this.scene.add(this.ghostCarRig);
    const maxGhostPts = 36;
    this.ghostTrailPositions = new Float32Array(maxGhostPts * 3);
    const trailGeo = new THREE.BufferGeometry();
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.ghostTrailPositions, 3));
    trailGeo.setDrawRange(0, 0);
    const trailMat = new THREE.LineBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.ghostTrailLine = new THREE.Line(trailGeo, trailMat);
    this.ghostTrailLine.frustumCulled = false;
    this.ghostTrailLine.visible = false;
    this.scene.add(this.ghostTrailLine);

    // 3D world-space Escape Route glowing road ribbon + Runway Approach Guide Gates
    this.buildEscapeAndApproachVisuals();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private buildRainSystem(): void {
    const count = 900;
    this.rainPositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      this.rainPositions[i * 3] = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 3 + 1] = Math.random() * 40;
      this.rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const dropCanvas = document.createElement('canvas');
    dropCanvas.width = 16;
    dropCanvas.height = 64;
    const dCtx = dropCanvas.getContext('2d');
    if (dCtx) {
      const grad = dCtx.createLinearGradient(8, 0, 8, 64);
      grad.addColorStop(0, 'rgba(220, 240, 255, 0)');
      grad.addColorStop(0.28, 'rgba(220, 240, 255, 0.72)');
      grad.addColorStop(0.75, 'rgba(240, 248, 255, 0.96)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      dCtx.fillStyle = grad;
      dCtx.fillRect(6, 0, 4, 64);
    }
    this.rainDropTex = new THREE.CanvasTexture(dropCanvas);
    this.rainDropTex.colorSpace = THREE.SRGBColorSpace;
    this.rainDropTex.needsUpdate = true;
    const mat = new THREE.PointsMaterial({
      color: 0xd9eefc,
      map: this.rainDropTex,
      size: 0.95,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);
  }

  private computeBaseAtmosphere(): {
    skyHex: number;
    fogDensity: number;
    sunIntensity: number;
    hemiIntensity: number;
    hemiSkyHex: number;
    hemiGroundHex: number;
    sunColor: number;
  } {
    // Crisp sunlit coastal daylight: vivid blue sky, clean neutral-warm sun,
    // cool sky bounce and balanced aerial perspective. Dawn and night remain distinct.
    let skyHex = 0xbad5ec;
    let fogDensity = 0.00056;
    let sunIntensity = 2.75;
    let hemiIntensity = 0.94;
    let hemiSkyHex = 0x9cd0ff;
    let hemiGroundHex = 0x7a6e5a;
    let sunColor = 0xfff5e2;

    if (this.showcaseActive && this.showcaseVariant === 'before') {
      skyHex = 0xdcc9a7;
      fogDensity = 0.0014;
      sunIntensity = 1.95;
      hemiIntensity = 0.72;
      hemiSkyHex = 0x9bd1f5;
      hemiGroundHex = 0x9c5a3c;
      sunColor = 0xfff1d0;
    } else if (this.timeOfDay === 'dawn') {
      skyHex = 0xd98770;
      sunColor = 0xffa36f;
      sunIntensity = 1.65;
      hemiIntensity = 0.66;
      hemiSkyHex = 0xf0b6a1;
      hemiGroundHex = 0x5d4650;
      fogDensity = 0.00145;
    } else if (this.timeOfDay === 'night') {
      skyHex = 0x101a2a;
      sunColor = 0x8aa9d4;
      // The directional source becomes a restrained moonlight fill at night;
      // street lamps, headlights and emissive signs provide the practical light.
      sunIntensity = 0.16;
      hemiIntensity = 0.28;
      hemiSkyHex = 0x7899c4;
      hemiGroundHex = 0x171d2b;
      fogDensity = 0.00185;
    }

    if (this.weather === 'rain') {
      skyHex = this.timeOfDay === 'night' ? 0x0b131c : 0x7b8d99;
      fogDensity = 0.0034;
      sunIntensity *= 0.65;
    } else if (this.weather === 'fog') {
      skyHex = this.timeOfDay === 'night' ? 0x16222c : 0xcbd2d6;
      fogDensity = 0.0056;
    }

    if (this.goldenHourEnabled && this.timeOfDay !== 'night') {
      skyHex = 0xe8a46f;
      sunColor = 0xffb366;
      sunIntensity *= 1.12;
      hemiSkyHex = 0xf4be8d;
      hemiGroundHex = 0x6b4b3e;
      fogDensity = Math.max(fogDensity, 0.00095);
    }

    return {
      skyHex,
      fogDensity,
      sunIntensity,
      hemiIntensity,
      hemiSkyHex,
      hemiGroundHex,
      sunColor,
    };
  }

  private applyDynamicAtmosphereFrame(mods: WeatherVisualModifiers): void {
    this.lastAppliedWeatherMods = mods;
    const base = this.computeBaseAtmosphere();
    const isBefore = this.showcaseActive && this.showcaseVariant === 'before';
    const eventBlend = isBefore ? 0 : Math.min(1, mods.intensity * 0.68);

    _weatherBaseColor.setHex(base.skyHex);
    if (eventBlend > 0.005) {
      _weatherEventColor.setHex(mods.fogTintTargetHex);
      _weatherBaseColor.lerp(_weatherEventColor, eventBlend);
    }

    const effectiveFogDensity = Math.max(0.00055, base.fogDensity + (isBefore ? 0 : mods.fogDensityDelta));
    (this.scene.background as THREE.Color).copy(_weatherBaseColor);
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(_weatherBaseColor);
    fog.density = effectiveFogDensity;

    this.sunLight.color.setHex(base.sunColor);
    this.sunLight.intensity = base.sunIntensity * (isBefore ? 1 : mods.sunIntensityScale);
    this.hemiLight.color.setHex(base.hemiSkyHex);
    this.hemiLight.groundColor.setHex(base.hemiGroundHex);
    this.hemiLight.intensity = base.hemiIntensity * (isBefore ? 1 : mods.hemiIntensityScale);

    const liveSpeedRatio =
      this.running && !this.paused && !this.titleOrbit && !this.assistSettings.reducedMotion
        ? THREE.MathUtils.clamp((Math.abs(this.playerSpeed) - 10) / 38, 0, 1)
        : 0;
    const liveProxRatio =
      this.running && !this.paused && !this.titleOrbit && !this.assistSettings.reducedMotion
        ? this.proximityRushIntensity
        : 0;
    this.renderPipeline?.updateDynamicWeatherFX(
      this.timeOfDay,
      isBefore,
      this.elapsed,
      mods.heatHazeStrength,
      mods.warmthShift,
      mods.bloomBoost,
      liveSpeedRatio,
      liveProxRatio,
    );
  }

  private applyAtmosphere(): void {
    this.rainPoints.visible = this.weather === 'rain';
    this.renderPipeline?.updateAtmosphereProbe(
      this.timeOfDay,
      this.weather,
      this.showcaseActive && this.showcaseVariant === 'before',
    );
    this.applyDynamicAtmosphereFrame(
      this.weatherController.getVisualModifiers(
        this.weather,
        this.timeOfDay,
        this.assistSettings.reducedMotion,
      ),
    );
    this.updateAgentGraphicsBudget();
  }

  private updateSunShadowTarget(fx: number, fz: number): void {
    // Move the directional source across the sky as the lighting state
    // changes. This also changes shadow direction, not merely the sky tint.
    let ox = 118;
    let oy = 92;
    let oz = 48;
    if (this.showcaseActive && this.showcaseVariant === 'before') {
      ox = 120;
      oy = 180;
      oz = 90;
    } else if (this.timeOfDay === 'dawn') {
      ox = 108;
      oy = 44;
      oz = 58;
    } else if (this.timeOfDay === 'night') {
      ox = -72;
      oy = 118;
      oz = 42;
    }
    const agl = Math.max(0, this.playerY - Math.max(0, groundHeightAt(fx, fz)));
    const budgetShadowSpan = this.getFrameBudgetMultipliers().shadowDistance;
    const targetHalfSpan = isAirVehicleMode(this.vehicleMode)
      ? Math.min(160, Math.max(budgetShadowSpan, budgetShadowSpan + Math.max(0, agl - 4) * 0.45))
      : budgetShadowSpan;
    if (Math.abs(targetHalfSpan - this.lastShadowHalfSpan) > 1.0) {
      this.lastShadowHalfSpan = targetHalfSpan;
      this.sunLight.shadow.camera.left = -targetHalfSpan;
      this.sunLight.shadow.camera.right = targetHalfSpan;
      this.sunLight.shadow.camera.top = targetHalfSpan;
      this.sunLight.shadow.camera.bottom = -targetHalfSpan;
      this.sunLight.shadow.camera.updateProjectionMatrix();
    }
    snapSunLightToShadowTexels(
      this.sunLight,
      fx,
      fz,
      ox,
      oy,
      oz,
      this.lastShadowHalfSpan,
      this.sunLight.shadow.mapSize.width || 2048,
    );
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public clearAllInputs(): void {
    this.keys.clear();
    this.virtualKeys.clear();
    this.touchJoyX = 0;
    this.touchJoyY = 0;
    this.digitalSteerShaped = 0;
    this.boosting = false;
    this.gamepadAxes = {
      lx: 0,
      ly: 0,
      triggerAccel: 0,
      triggerBrake: 0,
      climb: false,
      descend: false,
      boost: false,
    };
    this.gamepadInteractPrev = false;
    this.gamepadRocketPrev = false;
    this.gamepadEnginePrev = false;
    this.gamepadTrimUpPrev = false;
    this.gamepadTrimDownPrev = false;
    this.gamepadRolePPrev = false;
    this.gamepadRoleVPrev = false;
    this.gamepadRoleXPrev = false;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderPipeline.setPresetAndResize(this.graphicsPreset, w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    this.keys.add(e.code);
    if (
      this.matchesBoundKey(e.code, 'accelerate') ||
      this.matchesBoundKey(e.code, 'brake') ||
      e.code === 'KeyW' ||
      e.code === 'ArrowUp' ||
      e.code === 'KeyS' ||
      e.code === 'ArrowDown'
    ) {
      this.manualThrottleTarget = null;
    }
    if (
      (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyC' || this.matchesBoundKey(e.code, 'flightClimb') || this.matchesBoundKey(e.code, 'flightDescend')) &&
      isAirVehicleMode(this.vehicleMode) &&
      isHelicopterKind(this.vehicleMode)
    ) {
      this.manualCollectiveTarget = null;
    }
    if (!e.repeat && this.ridgeState.active && !this.paused && this.ridgeState.phase !== 'debrief') {
      if (e.code === 'KeyJ') {
        this.fireRidgeHellfireAction();
        return;
      }
      if (e.code === 'KeyG') {
        this.deployRidgeFlareAction();
        return;
      }
    }
    if (!e.repeat && isAirVehicleMode(this.vehicleMode) && isFixedWingKind(this.vehicleMode)) {
      if (this.matchesBoundKey(e.code, 'trimUp') || e.code === 'BracketLeft') this.adjustPitchTrim(-0.025);
      else if (this.matchesBoundKey(e.code, 'trimDown') || e.code === 'BracketRight') this.adjustPitchTrim(0.025);
      else if (e.code === 'KeyG' && !this.goAroundRecommended) this.toggleLandingGear();
      else if (e.code === 'KeyK') this.toggleFlaps();
    }
    if (!e.repeat && this.vehicleMode === 'onFoot' && this.matchesBoundKey(e.code, 'swapOutfit')) {
      this.swapOutfitOnFoot();
    }
    if (
      !e.repeat &&
      this.running &&
      !this.paused &&
      !this.showcaseActive &&
      (this.vehicleMode === 'car' || this.vehicleMode === 'truck') &&
      this.playerRole === 'driver' &&
      this.matchesBoundKey(e.code, 'callPolice')
    ) {
      this.callPoliceForAmbush();
    }
    if (
      !e.repeat &&
      this.running &&
      !this.paused &&
      !this.showcaseActive &&
      (this.vehicleMode === 'car' || this.vehicleMode === 'truck') &&
      !this.getActiveHoverBikeRig()
    ) {
      if (this.matchesBoundKey(e.code, 'toggleSeatbelt')) {
        this.toggleSeatbelt();
      } else if (e.code === CRASH_DAMAGE_CONFIG.debug.dropTestKey) {
        this.debugDropPlayerCar(
          e.shiftKey
            ? CRASH_DAMAGE_CONFIG.debug.lethalDropTestHeightM
            : CRASH_DAMAGE_CONFIG.debug.dropTestHeightM,
        );
      }
    }
    if (!e.repeat && e.code === PEDESTRIAN_CONFIG.debug.toggleKey) {
      this.togglePedestrianDebugOverlay();
    }
    if (
      !e.repeat &&
      (e.code === 'KeyN' || (e.code === 'KeyV' && this.playerRole !== 'directorate')) &&
      this.running &&
      !this.paused &&
      !this.showcaseActive
    ) {
      this.cycleCameraMode();
    }
    soundEngine.unlock();
  };

  public getCameraMode(): PlayerCameraMode {
    return this.playerCameraMode;
  }

  public cycleCameraMode(): PlayerCameraMode {
    this.playerCameraMode = getNextCameraMode(this.playerCameraMode);
    this.camTransitionBlend = this.assistSettings.reducedMotion ? 1 : 0;
    const [en, ny] = CAMERA_LABELS[this.playerCameraMode];
    this.showPickupToast('swap', en, ny, this.playerRole === 'directorate' ? '[N]' : '[V / N]');
    this.emitTelemetry();
    return this.playerCameraMode;
  }

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.clearAllInputs();
    this.physicsAccum = 0;
    soundEngine.silenceContinuous();
  };

  private handleVisibilityChange = (): void => {
    this.lastTime = performance.now();
    this.physicsAccum = 0;
    if (document.hidden) {
      this.clearAllInputs();
      soundEngine.silenceContinuous();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    if (this.webglContextLost) return;
    this.webglContextLost = true;
    this.contextLostPausedByUs = this.running && !this.paused;
    if (this.running && !this.paused) {
      this.setPaused(true);
    }
    this.clearAllInputs();
    soundEngine.silenceContinuous();
    this.callbacks.onContextLostChange?.(true);
  };

  private handleContextRestored = (): void => {
    this.webglContextLost = false;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderPipeline.setPresetAndResize(this.graphicsPreset, w, h);
    this.renderPipeline.updateAtmosphereProbe(
      this.timeOfDay,
      this.weather,
      this.showcaseActive && this.showcaseVariant === 'before',
    );
    this.lastTime = performance.now();
    if (this.contextLostPausedByUs && this.running) {
      this.setPaused(false);
    }
    this.contextLostPausedByUs = false;
    this.callbacks.onContextLostChange?.(false);
    this.scheduleNextTick();
  };

  private updateRainBudget(): void {
    if (!this.rainPoints) return;
    const baseCount = this.graphicsPreset === 'low' ? 260 : this.graphicsPreset === 'medium' ? 580 : 900;
    const rate = this.getFrameBudgetMultipliers().particleRate;
    const count = Math.min(900, Math.max(60, Math.round(baseCount * rate)));
    this.rainPoints.geometry.setDrawRange(0, count);
  }

  private safeDisposeObject(root: THREE.Object3D): void {
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
      const m = obj as THREE.Mesh;
      if (!m.isMesh) return;
      if (m.geometry && !m.userData?.sharedGeo) geos.add(m.geometry);
      if (Array.isArray(m.material)) {
        for (const mat of m.material) {
          if (mat && !SHARED_VEHICLE_MATERIALS.has(mat) && !mat.userData?.sharedMat) mats.add(mat);
        }
      } else if (m.material && !SHARED_VEHICLE_MATERIALS.has(m.material) && !m.material.userData?.sharedMat) {
        mats.add(m.material);
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((mat) => mat.dispose());
  }

  private resolveLiveryBodyHex(carModel?: PlayerCarId): number {
    switch (this.cosmetics.livery) {
      case 'minibus_stripe':
        return 0xe2e8f0;
      case 'rally_ochre':
        return 0xb45309;
      case 'police_990':
        return 0xf8fafc;
      case 'directorate_stealth':
        return 0x1e293b;
      case 'zero40_teal':
      default:
        return getPlayerCarSpec(carModel ?? this.cosmetics.carModel).defaultHex;
    }
  }

  private upgradeAllTrafficAndPoliceWithBundle(bundle: GlbAssetBundle): void {
    const chosenCarModel = this.cosmetics.carModel ?? 'car_gt3';
    const chosenPaintHex = this.resolveLiveryBodyHex(chosenCarModel);
    const heroClearcoat = this.graphicsPreset === 'high';
    upgradePlayerCarWithGlb(this.playerCar, bundle, this.textures, chosenPaintHex, chosenCarModel, heroClearcoat);
    const fallbackHero = bundle.scenes.car_gt3 ? 'car_gt3' : chosenCarModel;
    upgradePlayerCarWithGlb(this.disabledCarHull, bundle, this.textures, 0x7c2d12, 'car_muscle', false);
    upgradePlayerCarWithGlb(this.partnerCar, bundle, this.textures, 0x0284c7, fallbackHero, false);
    upgradePlayerCarWithGlb(this.remoteDriverCar, bundle, this.textures, 0xd94e28, fallbackHero, false);
    upgradePlayerCarWithGlb(this.getawayCarRig, bundle, this.textures, 0x10b981, 'car_muscle', false);
    this.spareCarActors.forEach((sc, idx) => {
      const spareModels: PlayerCarId[] = ['car_sedan', 'car_muscle', 'car_suv', 'car_ranger_4x4'];
      upgradePlayerCarWithGlb(sc.rig, bundle, this.textures, sc.def.color, spareModels[idx % spareModels.length], false);
    });
    upgradeTruckWithGlb(this.playerTruck, bundle, this.textures);

    upgradePolice990WithGlb(this.playerPoliceRig, bundle, this.textures);
    upgradePolice990WithGlb(this.remotePoliceRig, bundle, this.textures);
    upgradePolice990WithGlb(this.showcasePolice990, bundle, this.textures);
    for (const p of this.policeActors) {
      upgradePolice990WithGlb(p.rig, bundle, this.textures);
    }

    (Object.keys(this.playerDirectorateRigs) as DirectorateFleetId[]).forEach((plate) => {
      upgradeDirectorate040WithGlb(this.playerDirectorateRigs[plate], bundle, this.textures, plate);
    });
    upgradeDirectorate040WithGlb(this.remoteDirectorateRig, bundle, this.textures, '040 MG 001');
    upgradeDirectorate040WithGlb(this.showcaseDirectorate040, bundle, this.textures, '040 MG 001');
    for (const d of this.directorateActors) {
      upgradeDirectorate040WithGlb(d.rig, bundle, this.textures, d.rig.plate);
    }

    const trafficTints = [0x94a3b8, 0x334155, 0x0f766e, 0x0284c7, 0x991b1b, 0x1e3a8a, 0xb45309];
    this.trafficActors.forEach((tr, idx) => {
      const wheelsScratch = tr.wheels ?? [];
      if (upgradeTrafficActorWithGlb(tr.mesh, wheelsScratch, tr.kind, idx, bundle, this.textures, trafficTints[idx % trafficTints.length])) {
        tr.wheels = wheelsScratch;
      }
    });
  }

  private applyLoadedAircraftGlbs(bundle: GlbAssetBundle): void {
    if (bundle.scenes.dornier_228 || bundle.scenes.regional_turboprop) {
      upgradeDornier228WithGlb(this.dornierRig, bundle, this.textures);
    }
    if (bundle.scenes.heli_light) {
      upgradeGazelleWithGlb(this.gazelleRig, bundle, this.textures);
    }
    if (bundle.scenes.heli_heavy) {
      upgradePumaWithGlb(this.pumaRig, bundle, this.textures);
    }
    for (const [kind, rig] of this.extraAircraftRigs.entries()) {
      const spec = AIRCRAFT_GLB_SPECS[kind];
      if (!bundle.scenes[spec.sceneKey]) continue;
      const anim = upgradeAircraftRigWithGlb(kind, rig.bodyTilt, bundle, this.textures);
      if (anim) {
        rig.propellers = anim.propellers;
        rig.mainRotors = anim.mainRotors;
        rig.tailRotors = anim.tailRotors;
        rig.aileronL = anim.aileronL;
        rig.aileronR = anim.aileronR;
        rig.elevator = anim.elevator;
        rig.rudder = anim.rudder;
        rig.aileronsL = anim.aileronsL;
        rig.aileronsR = anim.aileronsR;
        rig.elevators = anim.elevators;
        rig.rudders = anim.rudders;
        rig.flaps = anim.flaps;
        rig.landingGears = anim.landingGears;
      }
    }
  }


  private attachLandmarkGlbs(bundle: GlbAssetBundle): void {
    const source = bundle.scenes.lilongwe_landmarks;
    if (!source || !this.cityWorld) return;
    const placements: Array<{ name: string; sector: CitySectorId; x: number; z: number; heading?: number }> = [
      { name: 'civic_tower', sector: 'capitalCentre', x: -44, z: 210 },
      { name: 'ministry_complex', sector: 'capitalCentre', x: -83, z: 284, heading: Math.PI },
      { name: 'chisamba_hangar', sector: 'airstripConnector', x: -42, z: -455 },
      { name: 'waterfront_terminal', sector: 'eastbank', x: 126, z: -72, heading: Math.PI },
    ];
    for (const placement of placements) {
      const modelSource = source.getObjectByName(placement.name);
      if (!modelSource) continue;
      const model = modelSource.clone(true);
      model.name = 'glb_landmark_' + placement.name;
      model.position.set(placement.x, 0, placement.z);
      model.rotation.y = placement.heading ?? 0;
      model.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.castShadow = !this.isSoftwareGl;
        mesh.receiveShadow = true;
      });
      if (placement.name === 'chisamba_hangar' && this.proceduralHangar) {
        this.proceduralHangar.visible = false;
      }
      this.cityWorld.getSector(placement.sector).add(model);
    }
  }

  private async ensurePlayerCarGlbLoaded(carId: PlayerCarId): Promise<void> {
    if (!this.glbBundle || this.disposed) return;
    if (this.glbBundle.scenes[carId]) return;
    this.glbLoadingLabel = getPlayerCarSpec(carId).nameEn;
    this.emitTelemetry();
    try {
      await this.glbBundle.ensureKeys([carId]);
      if (this.disposed) return;
      this.glbLoadedCount = this.glbBundle.stats.length;
      if ((this.cosmetics.carModel ?? 'car_gt3') === carId) {
        upgradePlayerCarWithGlb(
          this.playerCar,
          this.glbBundle,
          this.textures,
          this.resolveLiveryBodyHex(carId),
          carId,
          this.graphicsPreset === 'high',
        );
      }
    } finally {
      this.glbLoadingLabel = null;
      if (!this.disposed) this.emitTelemetry();
    }
  }

  private async ensureAircraftGlbs(kinds?: AircraftKind[]): Promise<void> {
    if (!this.glbBundle || this.disposed) return;
    const targetKinds = kinds && kinds.length > 0 ? kinds : AIRCRAFT_KIND_ORDER;
    const missingKeys = targetKinds
      .map((k) => AIRCRAFT_GLB_SPECS[k].sceneKey)
      .filter((sceneKey) => !this.glbBundle!.scenes[sceneKey]);
    if (missingKeys.length === 0) {
      if (!kinds || kinds.length === AIRCRAFT_KIND_ORDER.length) {
        this.aircraftGlbStreamed = true;
      }
      return;
    }
    this.glbLoadingLabel =
      targetKinds.length === 1 ? AIRCRAFT_PROFILES[targetKinds[0]].label : 'Chisamba Air Fleet';
    this.emitTelemetry();
    try {
      await this.glbBundle.ensureKeys(missingKeys);
      if (this.disposed) return;
      this.glbLoadedCount = this.glbBundle.stats.length;
      if (!kinds || kinds.length === AIRCRAFT_KIND_ORDER.length) {
        this.aircraftGlbStreamed = true;
      }
      this.applyLoadedAircraftGlbs(this.glbBundle);
    } finally {
      this.glbLoadingLabel = null;
      if (!this.disposed) this.emitTelemetry();
    }
  }

  private async initGlbUpgrades(): Promise<void> {
    const chosenCarModel = this.cosmetics.carModel ?? 'car_gt3';
    const starterKeys = new Set<string>([
      chosenCarModel,
      'car_police',
      'car_scout_4x4',
      'car_truck',
      'car_sedan',
      'car_suv',
      'car_taxi',
      'car_bus',
      'car_hatchback',
      'car_pickup',
      'car_muscle',
      'car_ranger_4x4',
      'police_990',
      'directorate_040',
      'dornier_228',
      'lilongwe_landmarks',
    ]);
    if (this.gameMode === 'career' && this.careerLevel >= 4) {
      starterKeys.add('regional_turboprop');
    }

    const bundle = await loadGlbAssetBundle(Array.from(starterKeys));
    if (!bundle) return;
    if (this.disposed) {
      bundle.dispose();
      return;
    }
    this.glbBundle = bundle;
    this.glbLoadedCount = bundle.stats.length;

    this.upgradeAllTrafficAndPoliceWithBundle(bundle);
    this.applyLoadedAircraftGlbs(bundle);
    this.attachLandmarkGlbs(bundle);
    applySceneVisualQuality(this.scene, this.renderer, this.graphicsPreset);
  }

  private updateRoadTextureResolution(scale: number): void {
    const nextScale = Math.max(1, Math.min(2, Math.floor(scale)));
    if (nextScale === this.roadTextureScale || !this.textures) return;

    const next = createRoadMaterialTextures(this.renderer, nextScale);
    const previous = new Map<THREE.Texture, THREE.Texture>([
      [this.textures.asphalt, next.asphalt],
      [this.textures.asphaltBump, next.asphaltBump],
      [this.textures.marketRoad, next.marketRoad],
      [this.textures.gravel, next.gravel],
      [this.textures.roadRoughness, next.roadRoughness],
    ]);
    const textureSlots = [
      'map', 'bumpMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap',
    ] as const;
    this.scene.traverse((object) => {
      const mesh = object as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const material of materials) {
        let changed = false;
        const record = material as unknown as Record<string, unknown>;
        for (const slot of textureSlots) {
          const current = record[slot];
          if (current instanceof THREE.Texture && previous.has(current)) {
            record[slot] = previous.get(current)!;
            changed = true;
          }
        }
        if (changed) material.needsUpdate = true;
      }
    });

    const oldTextures = [
      this.textures.asphalt, this.textures.asphaltBump, this.textures.marketRoad,
      this.textures.gravel, this.textures.roadRoughness,
    ];
    this.textures.asphalt = next.asphalt;
    this.textures.asphaltBump = next.asphaltBump;
    this.textures.marketRoad = next.marketRoad;
    this.textures.gravel = next.gravel;
    this.textures.roadRoughness = next.roadRoughness;
    this.roadTextureScale = nextScale;
    oldTextures.forEach((texture) => texture.dispose());
  }

  private getFrameBudgetConfig(): FrameBudgetConfig {
    return {
      ...DEFAULT_FRAME_BUDGET,
      targetFrameMs: this.targetFps === 30 ? 33.3 : 16.67,
    };
  }

  private getFrameBudgetMultipliers(): ReturnType<typeof qualityMultiplier> {
    return qualityMultiplier(this.frameBudget.tier);
  }

  private applyFrameBudgetMultipliers(rebalanceAgents = true): void {
    const mult = this.getFrameBudgetMultipliers();
    this.renderPipeline.setReflectionsEnabled(mult.reflection);
    this.renderPipeline.setBudgetPostFxAllowed(mult.postFx);
    this.updateRainBudget();
    if (rebalanceAgents) {
      this.rebalanceTrafficForDistrict(false);
      this.rebalanceBusinessPedestrians(false);
    }
  }

  public setGraphicsPreset(preset: GraphicsPreset): void {
    this.graphicsPreset = preset;
    this.frameBudget = createFrameBudgetState(preset);
    this.frameBudget.avgFrameMs = this.getFrameBudgetConfig().targetFrameMs;
    const mult = this.getFrameBudgetMultipliers();
    this.renderPipeline.setReflectionsEnabled(mult.reflection);
    this.renderPipeline.setBudgetPostFxAllowed(mult.postFx);
    this.updateRoadTextureResolution(preset === 'high' ? 2 : 1);
    if (this.playerCar) {
      setHeroCarClearcoat(this.playerCar, preset === 'high');
    }
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderPipeline.setPresetAndResize(preset, w, h);
    this.renderPipeline.updateAtmosphereProbe(
      this.timeOfDay,
      this.weather,
      this.showcaseActive && this.showcaseVariant === 'before',
    );
    this.updateRainBudget();

    if (!this.isSoftwareGl) {
      const allowShadows = preset !== 'low' && this.renderPipeline.governor.getSnapshot().allowShadows;
      this.renderer.shadowMap.enabled = allowShadows;
      this.sunLight.castShadow = allowShadows;
      const quality = getRenderQualityProfile(preset, this.timeOfDay, this.weather, this.showcaseActive && this.showcaseVariant === 'before');
      const targetShadowSize = Math.min(quality.shadowMapSize, this.renderer.capabilities.maxTextureSize);
      this.sunLight.shadow.radius = preset === 'high' ? 2.2 : 1.35;
      this.sunLight.shadow.normalBias = preset === 'high' ? 0.012 : 0.018;
      if (preset !== 'low' && this.sunLight.shadow.mapSize.width !== targetShadowSize) {
        this.sunLight.shadow.mapSize.set(targetShadowSize, targetShadowSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
      this.camera.far = preset === 'low' ? 640 : preset === 'medium' ? 920 : 1300;
      this.camera.updateProjectionMatrix();
    }
    this.updateAgentGraphicsBudget();
  }

  private isPoliceActive(index: number, p: PoliceActor): boolean {
    if (p.active !== undefined) return p.active;
    return index < this.activePoliceLimit || Boolean(p.regionalPatrol);
  }

  private isDirectorateActive(index: number, d: DirectorateActor): boolean {
    if (d.active !== undefined) return d.active;
    return index < this.activeDirectorateLimit || Boolean(d.regionalPatrol);
  }

  private isHoverBikeActive(hb: HoverBikeActor): boolean {
    return hb.active !== false;
  }

  private rerollRandomChecksAndPatrols(rerollPatrols: boolean, minDistFromPlayerM = 75): void {
    const policeCheckCount = this.hardMode ? 3 : 2;
    const trafficCheckCount = this.hardMode ? 3 : 2;
    const rolledChecks = rollRandomRoadChecks({
      playerX: this.playerX,
      playerZ: this.playerZ,
      policeCount: policeCheckCount,
      trafficCount: trafficCheckCount,
      minDistFromPlayerM,
    });
    this.activeRandomRoadChecks = rolledChecks.map((spot) => ({
      spot,
      clearedCooldownSec: 0,
    }));
    this.randomCheckRotationTimer = 75 + Math.random() * 25;
    this.nearestRoadCheckTelemetry = null;

    // Sync roadside check 3D props cleanly off tarmac
    const policeSpots = rolledChecks.filter((s) => s.kind === 'police');
    const trafficSpots = rolledChecks.filter((s) => s.kind === 'traffic');
    let pCursor = 0;
    let tCursor = 0;
    for (const item of this.randomCheckProps) {
      const spot = item.kind === 'police' ? policeSpots[pCursor++] : trafficSpots[tCursor++];
      if (spot) {
        item.group.position.set(spot.propX, groundHeightAt(spot.propX, spot.propZ), spot.propZ);
        item.group.rotation.y = spot.heading;
        item.group.visible = true;
      } else {
        item.group.visible = false;
      }
    }

    if (!rerollPatrols) return;

    const outerProb = this.hardMode ? 0.82 : 0.65;

    if (this.policeActors.length > 0) {
      const polCandidates: PatrolDeploymentCandidate[] = this.policeActors.map((p, idx) => ({
        id: `pol_${idx}`,
        isCore: !p.regionalPatrol,
        minCoord: p.patrolMinZ,
        maxCoord: p.patrolMaxZ,
        resolveWorldXZ: (coord) => this.computePatrolPose(p.route, coord, 1, 3.5),
      }));
      const polRolled = rollRandomPatrolDeployments({
        candidates: polCandidates,
        coreActiveLimit: this.activePoliceLimit,
        outerActivationProb: outerProb,
        playerX: this.playerX,
        playerZ: this.playerZ,
        minPlayerDistM: minDistFromPlayerM,
      });
      for (let i = 0; i < this.policeActors.length; i++) {
        const p = this.policeActors[i];
        const r = polRolled[i];
        p.active = r.active;
        p.patrolDir = r.dir;
        const pose = this.computePatrolPose(p.route, r.coord, p.patrolDir, 3.5);
        p.x = pose.x;
        p.z = pose.z;
        p.prevX = p.x;
        p.prevZ = p.z;
        p.heading = pose.heading;
        p.prevHeading = pose.heading;
        p.rig.root.position.set(p.x, groundHeightAt(p.x, p.z), p.z);
        p.rig.root.rotation.y = p.heading;
        p.rig.root.visible = r.active;
      }
    }

    if (this.directorateActors.length > 0) {
      const dirCandidates: PatrolDeploymentCandidate[] = this.directorateActors.map((d, idx) => ({
        id: `dir_${idx}`,
        isCore: !d.regionalPatrol,
        minCoord: d.minZ,
        maxCoord: d.maxZ,
        resolveWorldXZ: (coord) => this.computePatrolPose(d.route, coord, 1, 3.5),
      }));
      const dirRolled = rollRandomPatrolDeployments({
        candidates: dirCandidates,
        coreActiveLimit: this.activeDirectorateLimit,
        outerActivationProb: outerProb,
        playerX: this.playerX,
        playerZ: this.playerZ,
        minPlayerDistM: minDistFromPlayerM,
      });
      for (let i = 0; i < this.directorateActors.length; i++) {
        const d = this.directorateActors[i];
        const r = dirRolled[i];
        d.active = r.active;
        d.patrolDir = r.dir;
        const pose = this.computePatrolPose(d.route, r.coord, d.patrolDir, 3.5);
        d.x = pose.x;
        d.z = pose.z;
        d.prevX = d.x;
        d.prevZ = d.z;
        d.heading = pose.heading;
        d.prevHeading = pose.heading;
        d.rig.root.position.set(d.x, groundHeightAt(d.x, d.z), d.z);
        d.rig.root.rotation.y = d.heading;
        d.rig.root.visible = r.active;
      }
    }

    if (this.hoverBikeActors.length > 0) {
      const hbCandidates: PatrolDeploymentCandidate[] = this.hoverBikeActors.map((hb, idx) => ({
        id: `hb_${idx}`,
        isCore: idx < 6,
        minCoord: hb.minZ,
        maxCoord: hb.maxZ,
        resolveWorldXZ: (coord) => this.computePatrolPose(hb.route, coord, 1, 4.8),
      }));
      const hbCoreLimit = Math.min(6, Math.max(2, this.activePoliceLimit + (this.hardMode ? 1 : 0)));
      const hbRolled = rollRandomPatrolDeployments({
        candidates: hbCandidates,
        coreActiveLimit: hbCoreLimit,
        outerActivationProb: this.hardMode ? 0.75 : 0.55,
        playerX: this.playerX,
        playerZ: this.playerZ,
        minPlayerDistM: minDistFromPlayerM,
      });
      for (let i = 0; i < this.hoverBikeActors.length; i++) {
        const hb = this.hoverBikeActors[i];
        const r = hbRolled[i];
        hb.active = r.active;
        hb.patrolDir = r.dir;
        const pose = this.computePatrolPose(hb.route, r.coord, hb.patrolDir, 4.8);
        hb.x = pose.x;
        hb.z = pose.z;
        hb.prevX = hb.x;
        hb.prevZ = hb.z;
        hb.heading = pose.heading;
        hb.prevHeading = pose.heading;
        hb.rig.root.position.set(hb.x, groundHeightAt(hb.x, hb.z), hb.z);
        hb.rig.root.rotation.y = hb.heading;
        hb.rig.root.visible = r.active;
      }
    }
  }

  private isRouteXAxis(route: PatrolRouteId): boolean {
    return OUTER_CORRIDOR_DEFS[route]?.axis === 'x';
  }

  private resolveTrafficLaneOffset(
    kind: TrafficActor['kind'],
    dir: 1 | -1,
    corridor: NonNullable<TrafficActor['corridor']>,
    laneSlot: 0 | 1,
    profile: DistrictTrafficProfile,
  ): number {
    const isXAxis = this.isRouteXAxis(corridor);
    const laneSign = isXAxis ? -dir : dir;
    if (kind === 'bicycle' || kind === 'kabaza') {
      const mag = corridor === 'main' ? 6.3 : 5.4;
      return laneSign * mag;
    }
    if (kind === 'shuttle') {
      const mag = corridor === 'main' ? 8.2 : 5.2;
      return laneSign * mag;
    }
    const multiLane = profile.multiLaneOffsets || Boolean(OUTER_CORRIDOR_DEFS[corridor]?.multiLane);
    if (multiLane && laneSlot === 1) {
      return laneSign * 6.8;
    }
    return laneSign * 3.5;
  }

  private pickTrafficCorridor(actorIndex: number, profile: DistrictTrafficProfile): 'main' | 'westRail' | 'eastbank' {
    const branchOverlapOk = Math.min(profile.windowMaxZ, 248) - Math.max(profile.windowMinZ, -15) >= 60;
    if (!branchOverlapOk) return 'main';
    // Golden-ratio quasi-random sequence keeps corridor distribution balanced regardless of pool subset
    const u = ((actorIndex * 0.61803398875) % 1 + 1) % 1;
    if (u < profile.corridorMix.main) return 'main';
    if (u < profile.corridorMix.main + profile.corridorMix.westRail) return 'westRail';
    return 'eastbank';
  }

  private getCorridorBoundsZ(
    corridor: NonNullable<TrafficActor['corridor']>,
    profile: DistrictTrafficProfile,
  ): { minZ: number; maxZ: number } {
    if (corridor !== 'main' && corridor !== 'westRail' && corridor !== 'eastbank') {
      const def = OUTER_CORRIDOR_DEFS[corridor];
      return { minZ: def.minCoord, maxZ: def.maxCoord };
    }
    const physMin = corridor === 'main' ? -335 : -15;
    const physMax = corridor === 'main' ? 395 : 248;
    const minZ = Math.max(physMin, profile.windowMinZ);
    const maxZ = Math.min(physMax, profile.windowMaxZ);
    if (maxZ - minZ < 45) {
      return { minZ: physMin, maxZ: physMax };
    }
    return { minZ, maxZ };
  }

  private resolvePatrolRouteX(route: PatrolRouteId, alongCoord: number): number {
    if (route === 'hills') return hillsLoopX(alongCoord);
    if (route === 'westRail') return westernFreightX(alongCoord);
    if (route === 'eastbank') return eastbankRouteX(alongCoord);
    if (route === 'main') return roadCenterX(alongCoord);
    return OUTER_CORRIDOR_DEFS[route]?.centerAt(alongCoord) ?? roadCenterX(alongCoord);
  }

  private computePatrolPose(
    route: PatrolRouteId,
    alongCoord: number,
    dir: 1 | -1,
    laneMag: number,
  ): { x: number; z: number; heading: number } {
    const isXAxis = this.isRouteXAxis(route);
    const laneOffset = (isXAxis ? -dir : dir) * laneMag;
    const centerLat = this.resolvePatrolRouteX(route, alongCoord);
    const dLat = this.resolvePatrolRouteX(route, alongCoord + 1) - this.resolvePatrolRouteX(route, alongCoord - 1);
    if (isXAxis) {
      return {
        x: alongCoord,
        z: centerLat + laneOffset,
        heading: headingFromVelocityXZ(dir * 2, dir * dLat),
      };
    }
    return {
      x: centerLat + laneOffset,
      z: alongCoord,
      heading: headingFromVelocityXZ(dir * dLat, dir * 2),
    };
  }

  private corridorCenterX(corridor: NonNullable<TrafficActor['corridor']>, alongCoord: number): number {
    return this.resolvePatrolRouteX(corridor, alongCoord);
  }

  private isTrafficSpawnSafe(
    corridor: NonNullable<TrafficActor['corridor']>,
    laneOffset: number,
    coord: number,
    minGap = 18,
    ignoreActor?: TrafficActor,
  ): boolean {
    const isXAxis = this.isRouteXAxis(corridor);
    for (const other of this.trafficActors) {
      if (other === ignoreActor || !other.active || other.flyoverId) continue;
      if ((other.corridor ?? 'main') !== corridor) continue;
      const otherCoord = isXAxis ? other.x : other.z;
      if (Math.abs(other.laneOffset - laneOffset) < 2.2 && Math.abs(otherCoord - coord) < minGap) {
        return false;
      }
    }
    const centerLat = this.corridorCenterX(corridor, coord);
    const candX = isXAxis ? coord : centerLat + laneOffset;
    const candZ = isXAxis ? centerLat + laneOffset : coord;
    if (Math.hypot(candX - this.playerX, candZ - this.playerZ) < 38) {
      return false;
    }
    return true;
  }

  private isTrafficSafeToDespawn(t: TrafficActor, allowLockedRush = false): boolean {
    if (t.lockedCorridor && !(allowLockedRush && t.rushHourOnly)) return false;
    const dx = t.x - this.playerX;
    const dz = t.z - this.playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 72) return true;
    if (dist > 32) {
      const fwdX = -Math.sin(this.playerHeading);
      const fwdZ = -Math.cos(this.playerHeading);
      const aheadDot = dx * fwdX + dz * fwdZ;
      if (aheadDot < -22) return true;
    }
    return false;
  }

  private refreshTrafficActorRoute(t: TrafficActor): void {
    const district = getDistrictAt(t.x, t.z).id;
    const period = this.lastTrafficDensitySnapshot?.period ?? 'midday';
    const previousDestination = t.cityRoute?.destination;
    const preservedRoute = previousDestination
      ? this.cityTrafficControl.planRouteFromPosition(t.x, t.z, previousDestination, t.kind === 'emergency')
      : null;
    // Keep the actor's destination whenever the graph still provides a route.
    // If a closure disconnects it, choose a reachable alternative destination.
    t.cityRoute = preservedRoute ?? this.cityTrafficControl.planFromPosition(
      t.x, t.z, district, period, t.mesh.id || 1, t.kind === 'emergency',
    ) ?? undefined;
    t.cityRouteRevision = t.cityRoute?.revision ?? this.cityTrafficControl.getCurrentTimeSeconds();
    t.cityWaypointState = undefined;
  }

  private placeTrafficActorCleanly(
    t: TrafficActor,
    coordCandidate: number,
    corridor: NonNullable<TrafficActor['corridor']>,
    laneOffset: number,
    profile: DistrictTrafficProfile,
    speedScaleMultiplier = 1.0,
  ): void {
    const isXAxis = this.isRouteXAxis(corridor);
    const centerLat = this.corridorCenterX(corridor, coordCandidate);
    const tx = isXAxis ? coordCandidate : centerLat + laneOffset;
    const tz = isXAxis ? centerLat + laneOffset : coordCandidate;
    const step = 1.0;
    const dLatRoad =
      this.corridorCenterX(corridor, coordCandidate + step) -
      this.corridorCenterX(corridor, coordCandidate - step);
    const heading = isXAxis
      ? headingFromVelocityXZ(t.dir * 2 * step, t.dir * dLatRoad)
      : headingFromVelocityXZ(t.dir * dLatRoad, t.dir * 2 * step);
    t.corridor = corridor;
    t.axis = isXAxis ? 'x' : 'z';
    t.laneOffset = laneOffset;
    t.targetLaneOffset = laneOffset;
    t.laneChangeCooldown = 0;
    t.overtaking = false;
    t.z = tz;
    t.x = tx;
    t.prevX = tx;
    t.prevZ = tz;
    t.heading = heading;
    t.prevHeading = heading;
    t.speed = t.baseSpeed * profile.speedScale * speedScaleMultiplier;
    t.curSpeed = t.speed;
    t.stunTimer = 0;
    t.hitCooldown = 0;
    t.lastStopId = undefined;
    t.recoveryState = { blockedSeconds: 0, retryCooldownSeconds: 0, attempts: 0, reverseSecondsRemaining: 0 };
    this.refreshTrafficActorRoute(t);
    t.active = true;
    t.mesh.visible = true;
    t.mesh.position.set(tx, groundHeightAt(tx, tz), tz);
    t.mesh.rotation.y = heading;
  }

  private rebalanceTrafficForDistrict(instant = false): void {
    if (this.trafficActors.length === 0) return;
    const districtId = getDistrictAt(this.playerX, this.playerZ).id;
    let corePoolCapacity = 0;
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      if (!this.trafficActors[idx].lockedCorridor) corePoolCapacity++;
    }
    const densitySnap = this.trafficDensityManager.evaluate(
      districtId,
      this.graphicsPreset,
      this.timeOfDay,
      this.assistSettings.slowerHazards,
      Math.max(1, corePoolCapacity),
    );
    const { targetCount: profileTargetCount, profile } = densitySnap;
    const districtDemand = this.cityTrafficControl.getDistrictDemandMultiplier(districtId, densitySnap.period);
    const budgetTrafficMult = this.getFrameBudgetMultipliers().trafficDensity;
    const targetCount = Math.max(
      1,
      Math.min(corePoolCapacity, Math.round(profileTargetCount * districtDemand * budgetTrafficMult)),
    );
    this.lastTrafficDensitySnapshot = densitySnap;
    this.currentTrafficDistrict = districtId;
    this.targetTrafficCount = targetCount;
    this.trafficRebalanceTimer = densitySnap.rebalanceIntervalSec;

    const rushOuterActive =
      densitySnap.isRushHour &&
      this.graphicsPreset !== 'low' &&
      !this.assistSettings.slowerHazards;
    const minSpawnGap = densitySnap.isRushHour && densitySnap.isMajorRoad ? 14 : 18;

    let coreActiveCount = 0;
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      const t = this.trafficActors[idx];
      t.speed = t.baseSpeed * profile.speedScale * densitySnap.speedScaleMultiplier;
      if (t.regionalPath) {
        t.active = true;
        t.mesh.visible = true;
        continue;
      }
      if (t.flyoverId) {
        t.active = true;
        t.mesh.visible = true;
        continue;
      }
      if (!t.lockedCorridor && t.active) coreActiveCount++;
      if (instant) {
        const corridor = t.lockedCorridor ? (t.corridor ?? 'westOuter') : this.pickTrafficCorridor(idx, profile);
        const laneOffset = this.resolveTrafficLaneOffset(t.kind, t.dir, corridor, t.laneSlot, profile);
        t.corridor = corridor;
        t.axis = this.isRouteXAxis(corridor) ? 'x' : 'z';
        t.laneOffset = laneOffset;
        t.targetLaneOffset = laneOffset;
      }
    }

    if (instant) {
      // Deterministic clean distribution inside active district bounds
      let coreRank = 0;
      for (let idx = 0; idx < this.trafficActors.length; idx++) {
        const t = this.trafficActors[idx];
        if (t.regionalPath) {
          t.active = true;
          t.mesh.visible = true;
          continue;
        }
        if (t.flyoverId) {
          t.active = true;
          t.mesh.visible = true;
          continue;
        }
        const shouldBeActive = t.lockedCorridor
          ? !t.rushHourOnly || (rushOuterActive && isMajorTrafficCorridor(t.corridor ?? 'main'))
          : coreRank++ < targetCount;
        if (!shouldBeActive) {
          t.active = false;
          t.mesh.visible = false;
          continue;
        }
        const corridor = t.corridor ?? this.pickTrafficCorridor(idx, profile);
        const laneOffset = t.laneOffset;
        const isXAxis = this.isRouteXAxis(corridor);
        const { minZ: minCoord, maxZ: maxCoord } = this.getCorridorBoundsZ(corridor, profile);
        const currentCoord = isXAxis ? t.x : t.z;
        if (
          t.lockedCorridor &&
          currentCoord >= minCoord &&
          currentCoord <= maxCoord &&
          this.isTrafficSpawnSafe(corridor, laneOffset, currentCoord, 16, t)
        ) {
          this.placeTrafficActorCleanly(
            t,
            currentCoord,
            corridor,
            laneOffset,
            profile,
            densitySnap.speedScaleMultiplier,
          );
          continue;
        }
        const span = Math.max(40, maxCoord - minCoord);
        const slotFrac = ((idx + 0.5) / Math.max(1, targetCount)) % 1;
        let chosenCoord = minCoord + span * slotFrac;
        let bestDistFromPlayer = -1;
        const playerAxisCoord = isXAxis ? this.playerX : this.playerZ;
        for (let attempt = 0; attempt < 6; attempt++) {
          const offsetCoord = minCoord + (((slotFrac + attempt * 0.17) % 1) * span);
          if (this.isTrafficSpawnSafe(corridor, laneOffset, offsetCoord, minSpawnGap, t)) {
            chosenCoord = offsetCoord;
            break;
          }
          const dPlayer = Math.abs(offsetCoord - playerAxisCoord);
          if (dPlayer > bestDistFromPlayer) {
            bestDistFromPlayer = dPlayer;
            chosenCoord = offsetCoord;
          }
        }
        this.placeTrafficActorCleanly(
          t,
          chosenCoord,
          corridor,
          laneOffset,
          profile,
          densitySnap.speedScaleMultiplier,
        );
      }
      return;
    }

    // Update optional rush-hour-only outer major-corridor commuters seamlessly
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      const t = this.trafficActors[idx];
      if (!t.lockedCorridor || !t.rushHourOnly) continue;
      const wantActive = rushOuterActive && isMajorTrafficCorridor(t.corridor ?? 'main');
      if (wantActive && !t.active) {
        const corridor = t.corridor ?? 'westOuter';
        const isXAxis = this.isRouteXAxis(corridor);
        const coord = isXAxis ? t.x : t.z;
        if (this.isTrafficSpawnSafe(corridor, t.laneOffset, coord, 18, t)) {
          this.placeTrafficActorCleanly(
            t,
            coord,
            corridor,
            t.laneOffset,
            profile,
            densitySnap.speedScaleMultiplier,
          );
        }
      } else if (!wantActive && t.active && this.isTrafficSafeToDespawn(t, true)) {
        t.active = false;
        t.mesh.visible = false;
      }
    }

    // Smooth non-popping runtime adjustment for dynamic core/major-road traffic
    if (coreActiveCount > targetCount) {
      for (let idx = this.trafficActors.length - 1; idx >= 0 && coreActiveCount > targetCount; idx--) {
        const t = this.trafficActors[idx];
        if (t.lockedCorridor || !t.active) continue;
        if (this.isTrafficSafeToDespawn(t)) {
          t.active = false;
          t.mesh.visible = false;
          coreActiveCount--;
        }
      }
    } else if (coreActiveCount < targetCount) {
      let spawnsThisCycle = 0;
      const spawnCap = densitySnap.maxSpawnsPerCycle;
      for (
        let idx = 0;
        idx < this.trafficActors.length && coreActiveCount < targetCount && spawnsThisCycle < spawnCap;
        idx++
      ) {
        const t = this.trafficActors[idx];
        if (t.lockedCorridor || t.active) continue;
        const corridor = this.pickTrafficCorridor(idx, profile);
        const laneOffset = this.resolveTrafficLaneOffset(t.kind, t.dir, corridor, t.laneSlot, profile);
        const { minZ, maxZ } = this.getCorridorBoundsZ(corridor, profile);
        const aheadSign = t.dir === -1 ? 1 : -1; // spawn oncoming/ahead at safe range
        let chosenZ: number | null = null;
        const offsets = [aheadSign * 85, -aheadSign * 95, aheadSign * 120, -aheadSign * 65, 0];
        for (const delta of offsets) {
          const cand =
            delta === 0
              ? minZ + ((idx * 37) % Math.max(30, maxZ - minZ))
              : THREE.MathUtils.clamp(this.playerZ + delta, minZ, maxZ);
          if (this.isTrafficSpawnSafe(corridor, laneOffset, cand, minSpawnGap, t)) {
            chosenZ = cand;
            break;
          }
        }
        if (chosenZ !== null) {
          this.placeTrafficActorCleanly(
            t,
            chosenZ,
            corridor,
            laneOffset,
            profile,
            densitySnap.speedScaleMultiplier,
          );
          coreActiveCount++;
          spawnsThisCycle++;
        }
      }
    }
  }

  private syncBusinessPedestrianMeshes(): void {
    for (let i = 0; i < this.pedestrians.length; i++) {
      const ped = this.pedestrians[i];
      if (ped.crosswalk || ped.poolIndex === undefined) continue;
      const ag = this.businessPedPool[ped.poolIndex];
      if (!ag) continue;
      ped.active = ag.active;
      ped.x = ag.x;
      ped.z = ag.z;
      ped.stepAsideTimer = ag.stepAsideTimer;
      ped.headLookYaw = ag.headLookYaw;
      ped.reactionKind = ag.reactionKind;
      ped.mesh.visible = ag.active;
      if (ag.active) {
        const baseStature = (ped.mesh.userData.baseStature as number) || 1;
        ped.mesh.scale.setScalar(ag.statureScale * baseStature);
        ped.mesh.userData.hasHeadBasket = ag.hasHeadBasket;
        const pedRig = ped.mesh.userData.charRig as PlayerCharacterRig | undefined;
        if (ag.dailyState === 'ragdoll' || ag.dailyState === 'injured') {
          ped.mesh.position.set(ag.ragdoll.x, ag.ragdoll.y, ag.ragdoll.z);
          ped.mesh.rotation.y = ag.ragdoll.yaw;
          if (pedRig) poseRagdollCharacterRig(pedRig, ag.ragdoll, this.elapsed);
        } else {
          ped.mesh.position.set(ag.x, this.marketPavementFloorY(ag.x, ag.z), ag.z);
          ped.mesh.rotation.y = ag.heading;
          if (pedRig) {
            const poseName =
              ag.dailyState === 'sitting'
                ? 'sit'
                : ag.isMoving
                  ? 'walk'
                  : 'stand';
            posePlayerCharacter(
              pedRig,
              poseName,
              ag.stridePhase,
              0,
              ag.currentSpeed >= 2.45,
              ag.headLookYaw,
              ag.reactionKind,
              0.016,
              {
                actualSpeedMs: ag.currentSpeed,
                turnLeanRad: ag.turnLean,
                headLookPitch: ag.headLookPitch,
                animStyle: ag.animStyle,
              },
            );
          }
        }
      }
    }
  }

  private getCoopSyncAnchorPoints(): Array<{ x: number; z: number }> | undefined {
    if (!this.coopModeKind) return undefined;
    const entries: Array<{ slot: number; x: number; z: number }> = [
      { slot: this.coopSlot ?? 1, x: this.playerX, z: this.playerZ },
    ];
    for (const rp of this.onlineRemotePlayers) {
      if (!rp.connected) continue;
      entries.push({ slot: rp.slot, x: rp.x, z: rp.z });
    }
    entries.sort((a, b) => a.slot - b.slot);
    return entries.map((e) => ({ x: e.x, z: e.z }));
  }

  private pushPedestrianChaosEvent(
    kind: PedestrianChaosKind,
    x: number,
    z: number,
    radius = 28,
    intensity = 0.85,
    broadcastToCoop = true,
  ): void {
    const nowSec = this.elapsed;
    this.activeChaosEvents = this.activeChaosEvents.filter((ev) => nowSec - ev.createdAtSec < 8.0);
    const id = `${kind}-${Math.round(nowSec * 10)}-${Math.round(x)}-${Math.round(z)}`;
    if (!this.activeChaosEvents.some((ev) => ev.id === id)) {
      this.activeChaosEvents.push({
        id,
        kind,
        x,
        z,
        radius,
        intensity: THREE.MathUtils.clamp(intensity, 0, 1),
        createdAtSec: nowSec,
      });
      if (this.activeChaosEvents.length > 16) this.activeChaosEvents.shift();
    }
    if (broadcastToCoop && this.coopModeKind && this.callbacks.onCoopWorldEvent) {
      this.callbacks.onCoopWorldEvent({ kind, x, z, radius, intensity });
    }
  }

  private togglePedestrianDebugOverlay(): void {
    this.pedDebugOverlayEnabled = !this.pedDebugOverlayEnabled;
    if (!this.pedDebugOverlayEnabled) {
      if (this.pedDebugGroup) this.pedDebugGroup.visible = false;
      if (this.pedDebugBannerEl) {
        this.pedDebugBannerEl.remove();
        this.pedDebugBannerEl = null;
      }
      return;
    }
    if (!this.pedDebugGroup) {
      this.pedDebugGroup = new THREE.Group();
      const maxVerts = 512;
      const linePositions = new Float32Array(maxVerts * 3);
      const lineColors = new Float32Array(maxVerts * 3);
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
      geo.setDrawRange(0, 0);
      const mat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9 });
      this.pedDebugLinesGeo = geo;
      this.pedDebugLines = new THREE.LineSegments(geo, mat);
      this.pedDebugLines.frustumCulled = false;
      this.pedDebugGroup.add(this.pedDebugLines);

      const ringGeo = new THREE.RingGeometry(
        PEDESTRIAN_CONFIG.navigation.personalRadiusM * 0.85,
        PEDESTRIAN_CONFIG.navigation.personalRadiusM * 1.15,
        16,
      );
      ringGeo.rotateX(-Math.PI / 2);
      for (let i = 0; i < this.businessPedPool.length; i++) {
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.userData.sharedGeo = i > 0;
        ring.visible = false;
        this.pedDebugGroup.add(ring);
        this.pedDebugPoolRings.push(ring);
      }
      this.scene.add(this.pedDebugGroup);
    }
    this.pedDebugGroup.visible = true;
    this.updatePedestrianDebugOverlay();
  }

  private updatePedestrianDebugOverlay(): void {
    if (!this.pedDebugOverlayEnabled || !this.pedDebugGroup || !this.pedDebugLinesGeo) return;
    this.pedDebugGroup.visible = true;
    const posAttr = this.pedDebugLinesGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = this.pedDebugLinesGeo.getAttribute('color') as THREE.BufferAttribute;
    let vertIdx = 0;
    const maxVerts = posAttr.count;
    let activeCount = 0;
    let walkingCount = 0;
    let fleeingCount = 0;
    let chattingCount = 0;
    let ragdollCount = 0;

    for (let i = 0; i < this.businessPedPool.length; i++) {
      const ag = this.businessPedPool[i];
      const ring = this.pedDebugPoolRings[i];
      if (!ag.active) {
        if (ring) ring.visible = false;
        continue;
      }
      activeCount++;
      if (ag.dailyState === 'walking' || ag.dailyState === 'limping') walkingCount++;
      else if (ag.dailyState === 'fleeing' || ag.dailyState === 'takingCover') fleeingCount++;
      else if (ag.dailyState === 'chatting' || ag.dailyState === 'sitting' || ag.dailyState === 'checkingPhone') chattingCount++;
      else if (ag.dailyState === 'ragdoll' || ag.dailyState === 'injured') ragdollCount++;

      const dist = Math.hypot(ag.x - this.playerX, ag.z - this.playerZ);
      const showDetail = dist < 110;
      if (ring) {
        ring.visible = showDetail;
        if (showDetail) {
          const y = this.marketPavementFloorY(ag.x, ag.z) + 0.08;
          ring.position.set(ag.x, y, ag.z);
          const rMat = ring.material as THREE.MeshBasicMaterial;
          rMat.color.setHex(
            ag.dailyState === 'ragdoll' || ag.dailyState === 'injured'
              ? 0xef4444
              : ag.dailyState === 'fleeing' || ag.dailyState === 'takingCover'
                ? 0xf97316
                : ag.dailyState === 'recording'
                  ? 0xa855f7
                  : ag.dailyState === 'chatting' || ag.dailyState === 'sitting' || ag.dailyState === 'checkingPhone'
                    ? 0x22c55e
                    : 0x38bdf8,
          );
        }
      }

      if (showDetail && this.businessNavGraph && ag.navPath.length > 0 && ag.navPathCursor < ag.navPath.length) {
        let px = ag.x;
        let pz = ag.z;
        for (let c = ag.navPathCursor; c < ag.navPath.length && vertIdx + 2 <= maxVerts; c++) {
          const node = this.businessNavGraph.nodes[ag.navPath[c]];
          if (!node) break;
          const y0 = this.marketPavementFloorY(px, pz) + 0.16;
          const y1 = this.marketPavementFloorY(node.x, node.z) + 0.16;
          posAttr.setXYZ(vertIdx, px, y0, pz);
          colAttr.setXYZ(vertIdx, 0.22, 0.84, 0.98);
          vertIdx++;
          posAttr.setXYZ(vertIdx, node.x, y1, node.z);
          colAttr.setXYZ(vertIdx, 0.16, 0.94, 0.56);
          vertIdx++;
          px = node.x;
          pz = node.z;
        }
      }
    }

    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.pedDebugLinesGeo.setDrawRange(0, vertIdx);

    if (!this.pedDebugBannerEl && this.container) {
      const el = document.createElement('div');
      el.style.position = 'absolute';
      el.style.top = '12px';
      el.style.right = '12px';
      el.style.padding = '8px 12px';
      el.style.background = 'rgba(15, 23, 42, 0.85)';
      el.style.color = '#e2e8f0';
      el.style.fontFamily = 'ui-monospace, monospace';
      el.style.fontSize = '11px';
      el.style.lineHeight = '1.45';
      el.style.borderRadius = '6px';
      el.style.border = '1px solid rgba(56, 189, 248, 0.45)';
      el.style.pointerEvents = 'none';
      el.style.zIndex = '60';
      this.container.appendChild(el);
      this.pedDebugBannerEl = el;
    }
    if (this.pedDebugBannerEl) {
      this.pedDebugBannerEl.textContent =
        `[F8] PED AI DEBUG | active:${activeCount} walk:${walkingCount} life:${chattingCount} flee:${fleeingCount} rag:${ragdollCount} | nodes:${this.businessNavGraph?.nodes.length ?? 0}`;
    }
  }

  private rebalanceBusinessPedestrians(instant = false): void {
    if (this.businessPedPool.length === 0 || this.businessSidewalkZones.length === 0) return;
    this.businessPedRebalanceTimer = 0.65;
    this.lastPedRebalanceX = this.playerX;
    this.lastPedRebalanceZ = this.playerZ;
    rebalanceBusinessPedestrians(
      this.businessPedPool,
      this.businessSidewalkZones,
      this.playerX,
      this.playerZ,
      this.graphicsPreset,
      this.timeOfDay,
      instant,
      this.businessPedRng,
      this.getCoopSyncAnchorPoints(),
      this.getFrameBudgetMultipliers().pedestrianDensity,
    );
    this.syncBusinessPedestrianMeshes();
  }

  private updateAgentGraphicsBudget(): void {
    const isLow = this.graphicsPreset === 'low';
    const isNight = this.timeOfDay === 'night';
    this.rebalanceTrafficForDistrict(true);
    this.cargoRobots.forEach((r, idx) => {
      r.mesh.visible = isLow ? idx % 2 === 0 : true;
    });
    this.cityDrones.forEach((d, idx) => {
      d.mesh.visible = isLow ? idx % 2 === 0 : true;
    });
    // Keep signalized crosswalk pedestrians scaled cleanly on low/night, and dynamically stream business sidewalk pool
    for (const ped of this.pedestrians) {
      if (ped.crosswalk) {
        const showCrosswalk = !(isLow && ped.baseX > 0) && !(isNight && ped.baseX > 0);
        ped.active = showCrosswalk;
        ped.mesh.visible = showCrosswalk;
      }
    }
    this.rebalanceBusinessPedestrians(true);
  }

  public setPostProcessingEnabled(enabled: boolean): void {
    this.renderPipeline.setPostProcessingEnabled(enabled);
  }

  public isPostProcessingEnabled(): boolean {
    return this.renderPipeline.isPostProcessingEnabled();
  }

  public setGovernorLocked(locked: boolean): void {
    this.renderPipeline.governor.setLocked(locked);
    this.setGraphicsPreset(this.graphicsPreset);
  }

  public isGovernorLocked(): boolean {
    return this.renderPipeline.governor.getSnapshot().locked;
  }

  public setForceWebgl(val: boolean): void {
    this.renderPipeline.setForceWebgl(val);
  }

  public getForceWebgl(): boolean {
    return this.renderPipeline.getForceWebgl();
  }

  public async runWebGpuTrial(): Promise<WebGpuTrialReport> {
    return runWebGpuTrialDiagnostic(this.renderPipeline.getForceWebgl());
  }

  public getGraphicsDiagnostics(): {
    preset: GraphicsPreset;
    resolution: RenderResolutionSpec;
    governor: GovernorSnapshot;
    postProcessingEnabled: boolean;
    forceWebgl: boolean;
    glbLoadedCount: number;
    frameBudget: {
      tier: FrameBudgetState['tier'];
      avgFrameMs: number;
      slowStreak: number;
      goodStreak: number;
      multipliers: ReturnType<typeof qualityMultiplier>;
    };
    launchProfile: LaunchPerfProfile;
  } {
    const cssW = Math.max(1, this.container.clientWidth || 1280);
    const cssH = Math.max(1, this.container.clientHeight || 720);
    const dpr = typeof window !== 'undefined' ? (this.isSoftwareGl ? 1 : window.devicePixelRatio || 1) : 1;
    const gov = this.renderPipeline.governor.getSnapshot();
    return {
      preset: this.graphicsPreset,
      resolution: computeRenderResolution(cssW, cssH, dpr, this.graphicsPreset, this.isSoftwareGl ? 0 : gov.scaleDelta),
      governor: gov,
      postProcessingEnabled: this.renderPipeline.isPostProcessingEnabled(),
      forceWebgl: this.renderPipeline.getForceWebgl(),
      glbLoadedCount: this.glbLoadedCount,
      frameBudget: {
        tier: this.frameBudget.tier,
        avgFrameMs: Number(this.frameBudget.avgFrameMs.toFixed(2)),
        slowStreak: this.frameBudget.slowStreak,
        goodStreak: this.frameBudget.goodStreak,
        multipliers: this.getFrameBudgetMultipliers(),
      },
      launchProfile: this.launchPerfProfile,
    };
  }

  public setTargetFps(fps: TargetFps): void {
    this.targetFps = fps;
    this.frameBudget = createFrameBudgetState(this.frameBudget.tier);
    this.frameBudget.avgFrameMs = this.getFrameBudgetConfig().targetFrameMs;
  }

  public setHapticsEnabled(enabled: boolean): void {
    this.hapticsEnabled = enabled;
    applyHapticSettings({ hapticsEnabled: enabled });
    if (!enabled) stopHaptics();
    this.emitTelemetry();
  }

  public setAssistSettings(settings: AssistSettings): void {
    const slowerChanged = this.assistSettings.slowerHazards !== settings.slowerHazards;
    this.assistSettings = { ...settings };
    applyHapticSettings({ reducedMotion: settings.reducedMotion });
    if (slowerChanged) {
      this.rebalanceTrafficForDistrict(false);
    }
    this.emitTelemetry();
  }

  public getCareerLevel(): CareerLevelId {
    return this.careerLevel;
  }

  public setGarageUpgrades(upgrades: GarageUpgradesState): void {
    this.upgrades = { ...upgrades };
  }

  public setRadioConfig(track: RadioTrackId, dynamicRadio: boolean): void {
    this.dynamicRadioEnabled = dynamicRadio;
    if (dynamicRadio && track !== 'off') {
      const zone = getZoneInfo(this.playerX, this.playerZ);
      const resolved = resolveDynamicRadioTrack(zone.id, zone.districtId);
      this.radioTrack = resolved;
      soundEngine.setRadioTrack(resolved);
    } else {
      this.radioTrack = track;
      soundEngine.setRadioTrack(track);
    }
  }

  public setCosmeticLoadout(cosmetics: CosmeticLoadout): void {
    const prevCar = this.cosmetics.carModel;
    const prevOutfit = this.cosmetics.outfit;
    this.cosmetics = { ...cosmetics };
    if (cosmetics.lawVehicleChoice) {
      this.lawVehicleChoice = cosmetics.lawVehicleChoice;
    }
    if (prevCar && cosmetics.carModel && prevCar !== cosmetics.carModel) {
      onVehicleDisguiseSwap(this.evidenceConf, this.vehicleMode === 'onFoot');
      this.usedVehicleSwapInRun = true;
    }
    if (prevOutfit && cosmetics.outfit && prevOutfit !== cosmetics.outfit) {
      onOutfitDisguiseSwap(this.evidenceConf, this.vehicleMode === 'onFoot');
    }
    if (this.playerCar) {
      applyCarCosmetics(this.playerCar, cosmetics.livery, cosmetics.boostFx, cosmetics.plateStyle);
      if (this.glbBundle) {
        const carModel = cosmetics.carModel ?? 'car_gt3';
        if (this.glbBundle.scenes[carModel]) {
          upgradePlayerCarWithGlb(
            this.playerCar,
            this.glbBundle,
            this.textures,
            this.resolveLiveryBodyHex(carModel),
            carModel,
            this.graphicsPreset === 'high',
          );
        } else {
          void this.ensurePlayerCarGlbLoaded(carModel);
        }
      }
    }
    if (this.playerChar) {
      applyOutfitCosmetics(this.playerChar, cosmetics.outfit);
    }
  }

  public setPlayerCarModel(carId: PlayerCarId): void {
    const prevCar = this.cosmetics.carModel;
    this.cosmetics = { ...this.cosmetics, carModel: carId };
    if (prevCar !== carId) {
      onVehicleDisguiseSwap(this.evidenceConf, this.vehicleMode === 'onFoot');
      this.usedVehicleSwapInRun = true;
    }
    if (this.playerCar && this.glbBundle) {
      if (this.glbBundle.scenes[carId]) {
        upgradePlayerCarWithGlb(
          this.playerCar,
          this.glbBundle,
          this.textures,
          this.resolveLiveryBodyHex(carId),
          carId,
          this.graphicsPreset === 'high',
        );
      } else {
        void this.ensurePlayerCarGlbLoaded(carId);
      }
    }
    this.emitTelemetry();
  }

  public setLawVehicleChoice(choice: LawVehicleChoice): void {
    this.lawVehicleChoice = choice;
    this.cosmetics = { ...this.cosmetics, lawVehicleChoice: choice };
    if (this.playerRole !== 'driver' && this.vehicleMode !== 'onFoot') {
      const hover = this.isPlayerHoverBike();
      if (this.playerPoliceRig) this.playerPoliceRig.root.visible = this.playerRole === 'police' && !hover;
      if (this.playerPoliceHoverRig) this.playerPoliceHoverRig.root.visible = this.playerRole === 'police' && hover;
      for (const [plate, rig] of Object.entries(this.playerDirectorateRigs)) {
        rig.root.visible = this.playerRole === 'directorate' && !hover && plate === this.directorateFleetId;
      }
      if (this.playerDirectorateHoverRig) {
        this.playerDirectorateHoverRig.root.visible = this.playerRole === 'directorate' && hover;
      }
    }
    this.emitTelemetry();
  }

  public setAccessibilitySettings(settings: AccessibilitySettings): void {
    this.accessibility = {
      ...this.accessibility,
      ...settings,
      keyBindings: { ...DEFAULT_KEY_BINDINGS, ...(settings.keyBindings || {}) },
      gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS, ...(settings.gamepadBindings || {}) },
    };
    if (isValidCameraMode(settings.cameraMode) && settings.cameraMode !== this.playerCameraMode) {
      this.playerCameraMode = settings.cameraMode;
      this.camTransitionBlend = 1;
    }
    applyHapticSettings({
      hapticIntensity: settings.hapticIntensity ?? 1,
      reducedMotion: this.assistSettings.reducedMotion,
    });
  }

  public setShownHints(ids: string[]): void {
    this.shownHintIds = new Set(ids);
  }

  public setNotorietyScore(val: number): void {
    this.notorietyScore = Math.max(0, Math.round(val));
  }

  private getKeyBindings(): KeyBindings {
    return { ...DEFAULT_KEY_BINDINGS, ...(this.accessibility.keyBindings || {}) };
  }

  private getGamepadBindings(): GamepadBindings {
    return { ...DEFAULT_GAMEPAD_BINDINGS, ...(this.accessibility.gamepadBindings || {}) };
  }

  private matchesBoundKey(code: string, action: keyof KeyBindings): boolean {
    return code === this.getKeyBindings()[action];
  }

  private showPickupToast(
    kind: PickupToastPayload['kind'],
    labelEn: string,
    labelNy: string,
    amountText?: string,
  ): void {
    this.pickupToast = {
      id: this.pickupToastCounter++,
      kind,
      labelEn,
      labelNy,
      amountText,
    };
    this.pickupToastTimer = GAME_CONFIG.rings.pickupToastDurationSec;
  }

  private triggerOneTimeHint(id: string, labelEn: string, labelNy: string, durationSec = 3.8): void {
    if (this.accessibility.hintsDisabled || this.shownHintIds.has(id)) return;
    this.shownHintIds.add(id);
    this.oneTimeHintId = id;
    this.oneTimeHintEn = labelEn;
    this.oneTimeHintNy = labelNy;
    this.oneTimeHintTimer = durationSec;
  }

  public toggleFlaps(): void {
    if (!isAirVehicleMode(this.vehicleMode) || !isFixedWingKind(this.vehicleMode)) return;
    this.flapsDeployed = !this.flapsDeployed;
    soundEngine.playChime('radio');
    this.emitTelemetry();
  }

  public toggleLandingGear(): void {
    if (!isAirVehicleMode(this.vehicleMode) || !isFixedWingKind(this.vehicleMode)) return;
    const fs = this.flightStates[this.vehicleMode];
    if (fs.grounded) {
      this.gearDown = true;
      this.gearManualOverride = null;
      soundEngine.playChime('warning');
      this.emitRadio(
        'Flight Deck · Gear',
        'Weight on wheels — climb airborne before retracting landing gear.',
        'Ndege ili pansi — kwerani mlengalenga musanakweze matayala.',
        'info',
      );
      this.emitTelemetry();
      return;
    }
    this.gearDown = !this.gearDown;
    this.gearManualOverride = this.gearDown;
    soundEngine.playChime(this.gearDown ? 'success' : 'radio');
    this.showPickupToast(
      'swap',
      this.gearDown ? 'Landing Gear Extended' : 'Landing Gear Retracted',
      this.gearDown ? 'Matayala Atsitsidwa' : 'Matayala Akwezedwa',
      this.gearDown ? 'DOWN' : 'UP',
    );
    this.emitTelemetry();
  }

  public swapOutfitOnFoot(): boolean {
    if (this.paused || !this.running || this.vehicleMode !== 'onFoot' || this.outfitSwapCooldown > 0) {
      return false;
    }
    const order: Array<CosmeticLoadout['outfit']> = ['courier_jacket', 'mercy_overalls', 'chisamba_flight'];
    const idx = Math.max(0, order.indexOf(this.cosmetics.outfit));
    const nextOutfit = order[(idx + 1) % order.length];
    this.cosmetics = { ...this.cosmetics, outfit: nextOutfit };
    applyOutfitCosmetics(this.playerChar, nextOutfit);
    onOutfitDisguiseSwap(this.evidenceConf, true);
    this.outfitSwappedCount++;
    this.outfitSwapCooldown = 4.0;
    this.vfx.emitTyreSpray(this.playerX, this.playerY + 0.85, this.playerZ, 0xf59e0b);
    soundEngine.playChime('success');
    this.showPickupToast('swap', 'Outfit Disguise Swapped', 'Zovala Zasinthidwa', '-Heat');
    this.emitRadio(
      'Auntie Mercy · Disguise',
      'Fresh coat on! Foot patrols have lost your outfit match — keep moving out of sight.',
      'Mwasintha zovala! Apolisi sakudziwaninso zovala zanu.',
      'info',
    );
    this.emitTelemetry();
    return true;
  }

  private buildEscapeAndApproachVisuals(): void {
    const maxPts = 28;
    this.escapeRoutePositions = new Float32Array(maxPts * 3);
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute('position', new THREE.BufferAttribute(this.escapeRoutePositions, 3));
    rGeo.setDrawRange(0, 0);
    const rMat = new THREE.LineBasicMaterial({
      color: 0x14b8a6,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.escapeRouteLine = new THREE.Line(rGeo, rMat);
    this.escapeRouteLine.frustumCulled = false;
    this.escapeRouteLine.visible = false;
    this.scene.add(this.escapeRouteLine);

    this.approachGateGroup = new THREE.Group();
    const gateMat = new THREE.MeshBasicMaterial({
      color: 0x14b8a6,
      wireframe: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    for (let i = 0; i < 5; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(16 + i * 2.5, 8 + i * 1.4, 0.8), gateMat);
      this.approachGateGroup.add(box);
    }
    this.approachGateGroup.visible = false;
    this.scene.add(this.approachGateGroup);
    this.updateApproachGateVisuals();
  }

  private updateApproachGateVisuals(): void {
    if (!this.approachGateGroup) return;
    const site = LANDING_SITES[this.selectedLandingSite];
    const children = this.approachGateGroup.children;
    for (let i = 0; i < children.length; i++) {
      const distBack = 55 + i * 48;
      const alt = site.elevationY + 6 + i * 5.2;
      children[i].position.set(site.x, alt, site.z + distBack);
    }
  }

  private updateEscapeRouteLine(waypoints: Array<{ x: number; z: number }> | undefined): void {
    if (!this.escapeRouteLine || !this.escapeRoutePositions) return;
    const activePursuit = this.pursuitLevel > 0 || this.plateAlertActive;
    if (!activePursuit || !waypoints || waypoints.length < 2 || isAirVehicleMode(this.vehicleMode)) {
      this.escapeRouteLine.visible = false;
      return;
    }
    const count = Math.min(28, waypoints.length);
    for (let i = 0; i < count; i++) {
      const wp = waypoints[i];
      const y = Math.max(0.25, groundHeightAt(wp.x, wp.z) + 0.35);
      this.escapeRoutePositions[i * 3] = wp.x;
      this.escapeRoutePositions[i * 3 + 1] = y;
      this.escapeRoutePositions[i * 3 + 2] = wp.z;
    }
    const geo = this.escapeRouteLine.geometry;
    geo.setDrawRange(0, count);
    (geo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    this.escapeRouteLine.visible = true;
  }

  public setHardMode(enabled: boolean): void {
    this.hardMode = enabled;
  }

  public setStoryChoices(choices: StoryChoiceId[], kachingweTrust = 0, joeTrust = 0): void {
    this.storyChoices = [...choices];
    this.kachingweTrust = kachingweTrust;
    this.joeTrust = joeTrust;
  }

  public setCollectedIds(ids: string[]): void {
    this.collectedIds = new Set(ids);
    for (const ca of this.collectibleActors) {
      const has = this.collectedIds.has(ca.item.id);
      ca.collected = has;
      ca.mesh.visible = !has;
    }
  }

  public setPersonalBestGhost(samples: GhostSample[]): void {
    this.playbackGhostSamples = samples;
    const showGhost = samples.length > 1 && this.gameMode === 'career' && this.playerRole === 'driver';
    if (this.ghostCarRig) {
      this.ghostCarRig.visible = showGhost;
    }
    if (this.ghostTrailLine) {
      this.ghostTrailLine.visible = showGhost;
    }
  }

  private getPhotoFilterCss(filter: PhotoFilter): string {
    switch (filter) {
      case 'noir':
        return 'grayscale(1) contrast(1.22)';
      case 'golden':
        return 'sepia(0.35) saturate(1.28) brightness(1.04)';
      case 'warm':
        return 'saturate(1.18) contrast(1.06)';
      case 'sepia':
        return 'sepia(0.92) contrast(1.1) brightness(0.94) saturate(0.86)';
      case 'cyberpunk':
        return 'contrast(1.38) saturate(1.68) hue-rotate(-14deg) brightness(0.96)';
      default:
        return '';
    }
  }

  public setGoldenHourEnabled(enabled: boolean): void {
    if (this.goldenHourEnabled === enabled) return;
    this.goldenHourEnabled = enabled;
    this.applyAtmosphere();
  }

  public isGoldenHourEnabled(): boolean {
    return this.goldenHourEnabled;
  }

  public setPhotoMode(active: boolean, filter: PhotoFilter = this.photoFilter, fov = this.photoFov): void {
    this.photoModeActive = active;
    this.photoFilter = filter;
    this.photoFov = THREE.MathUtils.clamp(fov, 35, 85);
    this.paused = active;
    const wantGolden = active && filter === 'golden';
    if (wantGolden !== this.goldenHourEnabled && active) {
      this.goldenHourEnabled = wantGolden;
      this.applyAtmosphere();
    } else if (!active && this.goldenHourEnabled) {
      this.goldenHourEnabled = false;
      this.applyAtmosphere();
    }
    if (this.renderer?.domElement?.style) {
      this.renderer.domElement.style.filter = active ? this.getPhotoFilterCss(filter) : '';
    }
    if (active) {
      soundEngine.silenceContinuous();
      this.clearAllInputs();
    }
  }

  public nudgePhotoOrbit(dYaw: number, dPitch: number, dDist: number): void {
    this.photoOrbitAngle += dYaw;
    this.photoOrbitPitch = THREE.MathUtils.clamp(this.photoOrbitPitch + dPitch, 0.06, 1.15);
    this.photoOrbitDist = THREE.MathUtils.clamp(this.photoOrbitDist + dDist, 4.5, 22);
  }

  public capturePhotoDataUrl(): string | null {
    try {
      this.renderPipeline.render(1 / 60, this.targetFps, false);
      const src = this.renderer.domElement;
      if (this.photoFilter === 'none') {
        return src.toDataURL('image/png');
      }
      const out = document.createElement('canvas');
      out.width = src.width;
      out.height = src.height;
      const ctx = out.getContext('2d');
      if (!ctx) return src.toDataURL('image/png');
      ctx.filter = this.getPhotoFilterCss(this.photoFilter);
      ctx.drawImage(src, 0, 0);
      ctx.filter = 'none';

      const w = out.width;
      const h = out.height;
      const maxR = Math.hypot(w, h) * 0.56;
      if (this.photoFilter === 'warm') {
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, maxR * 0.52, w * 0.5, h * 0.5, maxR);
        vig.addColorStop(0, 'rgba(120,53,15,0)');
        vig.addColorStop(1, 'rgba(120,53,15,0.22)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      } else if (this.photoFilter === 'golden') {
        const glow = ctx.createRadialGradient(w * 0.5, 0, 0, w * 0.5, h * 0.45, maxR * 1.1);
        glow.addColorStop(0, 'rgba(251,191,36,0.18)');
        glow.addColorStop(0.55, 'rgba(251,191,36,0)');
        glow.addColorStop(1, 'rgba(120,53,15,0.26)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
      } else if (this.photoFilter === 'noir') {
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, maxR * 0.42, w * 0.5, h * 0.5, maxR);
        vig.addColorStop(0, 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(0,0,0,0.62)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      } else if (this.photoFilter === 'sepia') {
        ctx.save();
        ctx.globalCompositeOperation = 'multiply';
        ctx.fillStyle = 'rgba(120,53,15,0.15)';
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, maxR * 0.36, w * 0.5, h * 0.5, maxR);
        vig.addColorStop(0, 'rgba(44,24,10,0)');
        vig.addColorStop(1, 'rgba(44,24,10,0.58)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
        const inset = Math.max(8, Math.round(Math.min(w, h) * 0.015));
        ctx.strokeStyle = 'rgba(253,230,138,0.2)';
        ctx.lineWidth = Math.max(1, Math.round(Math.min(w, h) * 0.002));
        ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      } else if (this.photoFilter === 'cyberpunk') {
        ctx.save();
        ctx.globalCompositeOperation = 'screen';
        const duo = ctx.createLinearGradient(0, 0, w, h);
        duo.addColorStop(0, 'rgba(6,182,212,0.22)');
        duo.addColorStop(0.44, 'rgba(6,182,212,0)');
        duo.addColorStop(0.56, 'rgba(236,72,153,0)');
        duo.addColorStop(1, 'rgba(236,72,153,0.24)');
        ctx.fillStyle = duo;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        ctx.fillStyle = 'rgba(0,0,0,0.14)';
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
        const vig = ctx.createRadialGradient(w * 0.5, h * 0.5, maxR * 0.4, w * 0.5, h * 0.5, maxR);
        vig.addColorStop(0, 'rgba(10,4,24,0)');
        vig.addColorStop(1, 'rgba(10,4,24,0.64)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);
      }

      return out.toDataURL('image/png');
    } catch {
      return null;
    }
  }

  public restoreFromCheckpoint(cp: MidRunCheckpoint): void {
    this.startGame(
      'career',
      this.cash,
      true,
      this.airEscapeCount,
      'driver',
      this.directorateFleetId,
      cp.level,
    );
    if (cp.runSessionId) {
      this.runSessionId = cp.runSessionId;
    }
    this.playerHealth = cp.health ?? 100;
    this.ringPoints = cp.ringPoints ?? 0;
    this.runElapsedSec = cp.elapsedSec ?? 0;
    if (Array.isArray(cp.uniqueRings)) {
      this.collectedRingIds = new Set(cp.uniqueRings);
      for (const dr of this.drivingRings) {
        const done = this.collectedRingIds.has(dr.def.id);
        dr.collected = done;
        dr.rig.root.visible = !done && this.playerRole === 'driver';
      }
    }
    if (cp.storyChoices) {
      this.storyChoices = Object.values(cp.storyChoices).filter((v): v is StoryChoiceId => Boolean(v));
      this.joeTrust = this.storyChoices.includes('help_joe') ? 1 : this.storyChoices.includes('keep_lead') ? -1 : 0;
      this.kachingweTrust = this.storyChoices.includes('share_page') ? 1 : this.storyChoices.includes('hide_page') ? -1 : 0;
    }
    if (typeof cp.hasDeliveryReceipt === 'boolean') this.hasDeliveryReceipt = cp.hasDeliveryReceipt;
    if (typeof cp.receiptSubmitted === 'boolean') this.receiptSubmitted = cp.receiptSubmitted;
    if (typeof cp.duplicateConfirmed === 'boolean') this.duplicateConfirmed = cp.duplicateConfirmed;
    if (typeof cp.hasLedger === 'boolean') this.hasLedger = cp.hasLedger;
    if (typeof cp.witnessRendezvousConfirmed === 'boolean') {
      this.witnessRendezvousConfirmed = cp.witnessRendezvousConfirmed;
    }
    if (cp.ch1Beat) {
      this.ch1Beat = cp.ch1Beat;
    }
    if (cp.ch1RouteChoice !== undefined) {
      this.ch1RouteChoice = cp.ch1RouteChoice;
    }

    const kind = cp.checkpointKind || 'route';
    if (kind === 'flightStart') {
      // Already seated in Dornier 228 cockpit at Chisamba for Chapter 5 launch
      this.stripConfirmedByPlayer = Boolean(cp.stripConfirmedByPlayer);
      this.emitRadio(
        'Checkpoint Restored',
        `Resumed Chapter ${cp.level} from ${cp.labelEn}!`,
        `Mwayambiranso Mutu ${cp.level} kuchokera ku ${cp.labelEn}!`,
        'info',
      );
      this.emitTelemetry();
      return;
    }

    if (kind === 'postLandingStop') {
      const siteId = cp.selectedLandingSite || 'lakeside';
      const site = LANDING_SITES[siteId];
      this.selectedLandingSite = siteId;
      this.stripConfirmedByPlayer = cp.stripConfirmedByPlayer ?? true;
      this.flightShieldState = cp.flightShieldState || 'none';
      this.flightShieldActive = this.flightShieldState === 'ready';
      this.shieldAbsorbedAirHit = Boolean(cp.shieldAbsorbedAirHit);
      this.tookAirFireHit = Boolean(cp.tookAirFireHit);
      this.unshieldedAirHits = cp.unshieldedAirHits ?? 0;
      this.controlledTouchdownAchieved = Boolean(cp.controlledTouchdownAchieved);
      this.getawayCollisions = cp.getawayCollisions ?? 0;
      this.heavyCollisionAfterLanding = this.getawayCollisions > 0;
      this.groundResponseActive = Boolean(cp.groundResponseActive);
      this.groundResponseTimerSec =
        cp.groundResponseTimerSec !== undefined ? cp.groundResponseTimerSec : site.responseTimerSec;

      this.vehicleMode = 'dornier228';
      this.wasAirborneThisFlight = true;
      this.wasOnDestinationRunway = true;
      this.dornierEscapeMode = true;
      this.activeAirMission = 'escapeLanding';
      this.escapeStage = 'landedOnFoot';
      this.aircraftEngineState.dornier228 = 'running';
      this.aircraftEngineProgress.dornier228 = 1;
      this.clearSkyRings();

      this.playerX = cp.x;
      this.playerY = site.elevationY;
      this.playerZ = cp.z;
      this.prevPlayerX = this.playerX;
      this.prevPlayerY = this.playerY;
      this.prevPlayerZ = this.playerZ;
      this.playerHeading = cp.heading;
      this.prevPlayerHeading = cp.heading;
      this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, 0.016, this.graphicsPreset, this.timeOfDay, {
        altitudeM: this.playerY,
        instant: true,
      });
      this.rebalanceTrafficForDistrict(true);
      this.playerSpeed = 0;

      const fs = this.flightStates.dornier228;
      fs.x = this.playerX;
      fs.y = this.playerY;
      fs.z = this.playerZ;
      fs.heading = this.playerHeading;
      fs.vx = 0;
      fs.vz = 0;
      fs.vy = 0;
      fs.grounded = true;

      this.dornierPos = { x: this.playerX, y: this.playerY, z: this.playerZ, h: this.playerHeading };
      this.dornierRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.dornierRig.root.rotation.set(0, this.playerHeading, 0);
      this.dornierRig.pilotSeatMount.add(this.playerChar.root);
      this.playerChar.root.position.set(0, 0, 0);
      this.playerChar.root.rotation.set(0, 0, 0);
      posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);

      this.getawayCarRig.root.position.set(site.getawayCar.x, site.elevationY, site.getawayCar.z);
      this.getawayCarRig.root.rotation.set(0, site.getawayCar.heading, 0);
      this.getawayCarRig.root.visible = true;
      this.getawayObstacleMesh.position.set(site.obstacle.x, site.elevationY, site.obstacle.z);
      this.getawayObstacleMesh.rotation.set(0, site.obstacle.heading, 0);
      this.getawayObstacleMesh.visible = true;
      this.checkpointArchMesh.position.set(site.checkpoint.x, site.elevationY, site.checkpoint.z);
      this.checkpointArchMesh.rotation.set(0, site.checkpoint.heading, 0);
      this.checkpointArchMesh.visible = true;

      this.emitRadio(
        'Checkpoint Restored',
        `Resumed Chapter 5 on ${site.nameEn}! Shut down engines [F], exit [E], and drive to the witness gate.`,
        `Mwayambiranso Mutu 5 pa ${site.nameNy}! Zimitsani injini [F] ndi kutuluka [E]!`,
        'info',
      );
      this.emitTelemetry();
      return;
    }

    this.playerX = cp.x;
    this.playerZ = cp.z;
    this.playerY = groundHeightAt(cp.x, cp.z);
    this.prevPlayerX = cp.x;
    this.prevPlayerY = this.playerY;
    this.prevPlayerZ = cp.z;
    this.playerHeading = cp.heading;
    this.prevPlayerHeading = cp.heading;
    this.vehicleMode = 'car';
    this.parkedCarX = cp.x;
    this.parkedCarZ = cp.z;
    this.vehicleStability = createVehicleStabilityState();
    resetVehiclePowertrainState(this.vehiclePowertrain);
    resetVehicleTurningState(this.vehicleTurning);
    resetVehicleSuspensionState(this.vehicleSuspension, this.playerY);
    this.lastSlideIntensity = 0;
    this.playerLateralSpeed = 0;
    this.crashDamage.resetAll(this.playerY);
    this.crashDamage.syncExternalVehicleHealth(this.playerHealth);
    this.playerCar.root.scale.set(1, 1, 1);
    this.playerTruck.root.scale.set(1, 1, 1);
    const rig = this.getActiveGroundRig();
    const charRig = this.getActiveCharRig();
    rig.seatMount.add(charRig.root);
    charRig.root.position.set(0, 0, 0);
    charRig.root.rotation.set(0, 0, 0);
    rig.root.position.set(this.playerX, this.playerY, this.playerZ);
    rig.root.rotation.set(0, this.playerHeading, 0);
    this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, 0.016, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      instant: true,
    });
    this.rebalanceTrafficForDistrict(true);
    this.emitRadio(
      'Checkpoint Restored',
      `Resumed Chapter ${cp.level} from ${cp.labelEn}!`,
      `Mwayambiranso Mutu ${cp.level} kuchokera ku ${cp.labelEn}!`,
      'info',
    );
    this.emitTelemetry();
  }

  public resolveStoryChoice(choice: StoryChoiceId): void {
    if (!this.storyChoices.includes(choice)) {
      this.storyChoices.push(choice);
    }
    if (choice === 'help_joe') {
      this.joeTrust += 1;
      this.playerSpeed *= 0.2;
      this.emitRadio('Bambo Joe', STORY_REACTION_LINES.helpJoeLater.en, STORY_REACTION_LINES.helpJoeLater.ny, 'info');
    } else if (choice === 'keep_lead') {
      this.joeTrust -= 1;
      this.emitRadio('Bambo Joe', STORY_REACTION_LINES.skipJoeLater.en, STORY_REACTION_LINES.skipJoeLater.ny, 'warning');
    } else if (choice === 'share_page') {
      this.kachingweTrust += 1;
      this.emitRadio('Insp. Kachingwe', STORY_REACTION_LINES.kachingweDoubt.en, STORY_REACTION_LINES.kachingweDoubt.ny, 'info');
    } else if (choice === 'hide_page') {
      this.kachingweTrust -= 1;
    }
  }

  private getUpgradeMultipliers() {
    return getEffectiveUpgradeMultipliers(this.upgrades, this.coopModeKind === 'onlinePursuit');
  }

  private setAlertReason(reason: string, durationSec = 4.2): void {
    this.alertReasonBanner = reason;
    this.alertReasonTimer = durationSec;
  }

  private hasRocketClearance(): boolean {
    if (
      this.paused ||
      this.gameMode !== 'freeRoam' ||
      this.playerRole !== 'driver' ||
      (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') ||
      this.currentCarDisabled ||
      !this.rocketUnlocked ||
      this.rocketCharges <= 0 ||
      this.rocketActive
    ) {
      return false;
    }
    if (this.resolveStaticColliders(this.playerX, this.playerZ, 2.6).hit) return false;
    const underHangar =
      this.playerX > -56 && this.playerX < -28 && this.playerZ > -475 && this.playerZ < -435;
    if (underHangar) return false;
    if (Math.abs(this.playerX) > 135) return false;
    return true;
  }

  public activateRocketFlight(): boolean {
    if (!this.hasRocketClearance()) {
      return false;
    }
    this.rocketCharges--;
    this.rocketActive = true;
    this.rocketTimeLeftSec = 10.0;
    this.rocketVy = 9.5;
    this.rocketLandNowAlerted = false;
    this.playerSpeed = Math.max(this.playerSpeed, 28);
    soundEngine.playEngineStart('dornier228');
    this.vibrate([40, 25, 60]);
    this.emitRadio(
      'Rocket Flight Active',
      '10s Rocket Flight engaged! Simplified steering [A/D], Space climb — prepare to land before countdown ends!',
      'Rocket Flight yayamba kwa masekondi 10! Konzekerani kutera nthawi isanathe!',
      'info',
    );
    this.emitTelemetry();
    return true;
  }

  private pollGamepadPauseButton(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }
    try {
      const pads = navigator.getGamepads();
      const pad = pads ? Array.from(pads).find((p) => p && p.connected) || null : null;
      if (!pad) {
        this.gamepadStartPrev = false;
        return;
      }
      this.gamepadConnected = true;
      const pauseIdx = this.getGamepadBindings().pauseButton;
      const startPressed = Boolean(pad.buttons[pauseIdx]?.pressed);
      if (startPressed && !this.gamepadStartPrev) {
        this.callbacks.onTogglePause?.();
      }
      this.gamepadStartPrev = startPressed;
    } catch {
      // Ignore gamepad poll errors
    }
  }

  private pollGamepad(): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      this.gamepadConnected = false;
      return;
    }
    try {
      const pads = navigator.getGamepads();
      const pad = pads ? Array.from(pads).find((p) => p && p.connected) || null : null;
      if (!pad) {
        this.gamepadConnected = false;
        this.gamepadAxes = { lx: 0, ly: 0, triggerAccel: 0, triggerBrake: 0, climb: false, descend: false, boost: false };
        this.gamepadInteractPrev = false;
        this.gamepadRocketPrev = false;
        this.gamepadEnginePrev = false;
        this.gamepadTrimUpPrev = false;
        this.gamepadTrimDownPrev = false;
        this.gamepadRolePPrev = false;
        this.gamepadRoleVPrev = false;
        this.gamepadRoleXPrev = false;
        return;
      }
      this.gamepadConnected = true;
      const gp = this.getGamepadBindings();
      const stick = applyRadialDeadzone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, 0.18);
      const lx = responseCurve(stick.x, 1.6);
      const ly = stick.y;
      const rt = pad.buttons[7]?.value ?? 0;
      const lt = pad.buttons[6]?.value ?? 0;
      const isAirGp = isAirVehicleMode(this.vehicleMode);
      // Keep bound boostButton (default LB=4) as Boost across vehicles; use airDescendButton (default B=1) for air descend
      const boostBtn = Boolean(pad.buttons[gp.boostButton]?.pressed || (!isAirGp && pad.buttons[gp.brakeButton]?.pressed));
      const climbBtn = Boolean(pad.buttons[0]?.pressed && (isAirGp || this.rocketActive));
      const descendBtn = Boolean(isAirGp && pad.buttons[gp.airDescendButton]?.pressed);

      this.gamepadAxes = {
        lx,
        ly,
        triggerAccel: rt > 0.12 ? rt : Math.max(0, -ly),
        triggerBrake: lt > 0.12 ? lt : Math.max(0, ly),
        climb: climbBtn,
        descend: descendBtn,
        boost: boostBtn,
      };

      const interactPressed = Boolean(
        pad.buttons[gp.interactButton]?.pressed || (pad.buttons[0]?.pressed && !this.rocketActive && !isAirGp),
      );
      if (interactPressed && !this.gamepadInteractPrev) {
        this.exitOrEnterVehicle();
      }
      this.gamepadInteractPrev = interactPressed;

      // Face button Y (buttons[3]): Driver triggers Rocket Flight; Police/Directorate execute primary role action
      const rocketOrRolePressed = Boolean(pad.buttons[3]?.pressed);
      if (rocketOrRolePressed && !this.gamepadRocketPrev && !this.storyInputLocked) {
        if (this.playerRole === 'police') {
          if (this.triggerPolicePullOver()) {
            this.callbacks.onGamepadRoleAction?.('policePullOver');
          }
        } else if (this.playerRole === 'directorate') {
          if (this.scanTargetPlate && this.scanProgressPct >= 35) {
            this.confirmScanPlate();
          } else if (this.plateConfirmed && !this.handoffSent) {
            const pos = this.sendPoliceHandoffPing();
            if (pos) this.callbacks.onGamepadRoleAction?.('directorateHandoff', pos);
          }
        } else {
          this.activateRocketFlight();
        }
      }
      this.gamepadRocketPrev = rocketOrRolePressed;

      // D-pad Up/Down: Fixed-wing Pitch Trim
      const isFixedWingGp = isAirGp && isFixedWingKind(this.vehicleMode as AircraftKind);
      const trimUpPressed = Boolean(isFixedWingGp && pad.buttons[12]?.pressed);
      const trimDownPressed = Boolean(isFixedWingGp && pad.buttons[13]?.pressed);
      if (trimUpPressed && !this.gamepadTrimUpPrev) {
        this.adjustPitchTrim(-0.025);
      }
      if (trimDownPressed && !this.gamepadTrimDownPrev) {
        this.adjustPitchTrim(0.025);
      }
      this.gamepadTrimUpPrev = trimUpPressed;
      this.gamepadTrimDownPrev = trimDownPressed;

      // Ground pullOverButton / D-pad Down/Left/Right -> P / V / X (Pull Over, Handoff 990, Confirm Plate, Dismiss Decoy)
      const rolePPressed = Boolean(!isAirGp && !this.storyInputLocked && pad.buttons[gp.pullOverButton]?.pressed);
      if (rolePPressed && !this.gamepadRolePPrev) {
        if (this.playerRole === 'police') {
          if (this.triggerPolicePullOver()) {
            this.callbacks.onGamepadRoleAction?.('policePullOver');
          }
        } else if (this.playerRole === 'directorate') {
          const pos = this.sendPoliceHandoffPing();
          if (pos) this.callbacks.onGamepadRoleAction?.('directorateHandoff', pos);
        } else {
          this.triggerPullOver();
        }
      }
      this.gamepadRolePPrev = rolePPressed;

      const roleVPressed = Boolean(!isAirGp && !this.storyInputLocked && pad.buttons[14]?.pressed);
      if (roleVPressed && !this.gamepadRoleVPrev && this.playerRole === 'directorate') {
        this.confirmScanPlate();
      }
      this.gamepadRoleVPrev = roleVPressed;

      const roleXPressed = Boolean(!isAirGp && !this.storyInputLocked && pad.buttons[15]?.pressed);
      if (roleXPressed && !this.gamepadRoleXPrev && this.playerRole === 'directorate') {
        this.dismissScanPlate();
      }
      this.gamepadRoleXPrev = roleXPressed;

      const enginePressed = Boolean(pad.buttons[5]?.pressed);
      if (enginePressed && !this.gamepadEnginePrev) {
        if (!this.startAircraftEngine()) {
          this.shutDownAircraftEngine();
        }
      }
      this.gamepadEnginePrev = enginePressed;
    } catch {
      this.gamepadConnected = false;
    }
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.hapticsEnabled) return;
    const { hapticIntensity, reducedMotion } = getHapticSettings();
    if (hapticIntensity <= 0) return;
    const arr = Array.isArray(pattern) ? pattern : [pattern];
    if (reducedMotion && Math.max(...arr) < 60) return;
    const scaled = scaleHapticPattern(arr, hapticIntensity);
    if (scaled.length === 0) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(scaled);
      }
    } catch {
      // Ignore vibration errors
    }
  }

  private setHandlingStatus(kind: HandlingStatusKind, durationSec = 2.0): void {
    this.handlingStatus = kind;
    this.handlingStatusTimer = durationSec;
  }

  private breakCombo(): void {
    if (this.ringCombo > 0) {
      this.ringCombo = 0;
      this.setHandlingStatus('comboBroken', 2.0);
    }
    if (this.stylePendingPts > 0 || this.styleMultiplier > 1) {
      this.stylePendingPts = 0;
      this.styleMultiplier = 1;
      this.styleComboTimerSec = 0;
      this.styleLastTagEn = 'COMBO LOST';
      this.styleLastTagNy = 'MFUNDO ZATHA';
      this.styleLastTagTimer = 1.8;
    }
  }

  private addStylePoints(basePts: number, tagEn: string, tagNy: string, bumpMultiplier = false): void {
    if (this.showcaseActive || !this.running || this.paused) return;
    if (bumpMultiplier) {
      this.styleMultiplier = Math.min(8, this.styleMultiplier + 1);
    }
    const pts = Math.round(basePts * this.styleMultiplier);
    this.stylePendingPts += pts;
    this.styleComboTimerSec = this.styleComboMaxSec;
    this.styleLastTagEn = `${tagEn} +${pts}`;
    this.styleLastTagNy = `${tagNy} +${pts}`;
    this.styleLastTagTimer = 2.4;
  }

  private bankStylePoints(reasonEn?: string): void {
    if (this.stylePendingPts <= 0) {
      this.styleMultiplier = 1;
      this.styleComboTimerSec = 0;
      return;
    }
    const banked = this.stylePendingPts;
    this.styleScore += banked;
    this.styleBankedToastEn = `+${banked.toLocaleString()} PTS${reasonEn ? ` · ${reasonEn}` : ''}`;
    this.styleBankedToastTimer = 2.4;
    this.stylePendingPts = 0;
    this.styleMultiplier = 1;
    this.styleComboTimerSec = 0;
    soundEngine.playChime('success');
  }

  private finalizeRunStyleBonus(): { styleScore: number; styleCashBonus: number; nearMissCount: number } {
    if (this.stylePendingPts > 0) {
      this.styleScore += this.stylePendingPts;
      this.stylePendingPts = 0;
    }
    this.styleMultiplier = 1;
    this.styleComboTimerSec = 0;
    const styleCashBonus = Math.min(25000, Math.round(this.styleScore * 0.8));
    return {
      styleScore: this.styleScore,
      styleCashBonus,
      nearMissCount: this.runNearMissCount,
    };
  }

  private stepArcadeChasePoints(dt: number): void {
    if (this.styleLastTagTimer > 0) {
      this.styleLastTagTimer = Math.max(0, this.styleLastTagTimer - dt);
      if (this.styleLastTagTimer <= 0) {
        this.styleLastTagEn = null;
        this.styleLastTagNy = null;
      }
    }
    if (this.styleBankedToastTimer > 0) {
      this.styleBankedToastTimer = Math.max(0, this.styleBankedToastTimer - dt);
      if (this.styleBankedToastTimer <= 0) {
        this.styleBankedToastEn = null;
      }
    }

    const isGroundCar = this.vehicleMode === 'car' || this.vehicleMode === 'truck';
    if (isGroundCar && !this.rocketActive && !this.currentCarDisabled) {
      const speedAbs = Math.abs(this.playerSpeed);
      // 1. Traffic & Pursuit Near-Miss detection (fast pass within ~2.3m bumper clearance)
      if (speedAbs >= 16.5) {
        const pColSpec = getPlayerCarCollisionSpec(
          this.cosmetics.carModel,
          this.vehicleMode === 'truck',
          Boolean(this.getActiveHoverBikeRig()),
        );
        for (let idx = 0; idx < this.trafficActors.length; idx++) {
          const t = this.trafficActors[idx];
          if (!t.active || !t.mesh.visible) continue;
          const tSpec = VEHICLE_BOX_SPECS[t.kind];
          const hitRadius = (pColSpec.halfW + tSpec.halfW) * 0.78 + (t.kind === 'bicycle' ? 0.4 : 0.7);
          const nearOuter = hitRadius + 2.35;
          const dx = this.playerX - t.x;
          const dz = this.playerZ - t.z;
          const dSq = dx * dx + dz * dz;
          if (dSq > hitRadius * hitRadius && dSq <= nearOuter * nearOuter && t.hitCooldown <= 0) {
            const key = `tr_${idx}`;
            const until = this.nearMissCooldowns.get(key) ?? 0;
            if (this.elapsed >= until) {
              this.nearMissCooldowns.set(key, this.elapsed + 2.4);
              this.runNearMissCount++;
              this.recentNearMissTimestamps.push(this.elapsed);
              this.nearMissFovPulseTimer = 0.25;
              this.addStylePoints(120, 'NEAR MISS', 'WAPULUMUKA PANG’ONO', true);
              soundEngine.playRing('blue', Math.min(8, this.styleMultiplier));
              this.vibrate(14);
            }
          }
        }
        // Law unit close-shave bonus when driver slices past patrolling/pursuing 990 or 040 MG
        if (this.playerRole === 'driver') {
          for (let i = 0; i < this.policeActors.length; i++) {
            const p = this.policeActors[i];
            if (!p.rig.root.visible || p.hitCooldown > 0) continue;
            const dx = this.playerX - p.x;
            const dz = this.playerZ - p.z;
            const dSq = dx * dx + dz * dz;
            if (dSq > 5.2 && dSq <= 16.5) {
              const key = `pol_${i}`;
              const until = this.nearMissCooldowns.get(key) ?? 0;
              if (this.elapsed >= until) {
                this.nearMissCooldowns.set(key, this.elapsed + 3.0);
                this.runNearMissCount++;
                this.nearMissFovPulseTimer = 0.25;
                this.addStylePoints(180, '990 SHAVE', 'KUDUTSA APOLISI 990', true);
                soundEngine.playRing('gold', Math.min(8, this.styleMultiplier));
              }
            }
          }
        }
      }

      // 2. Oncoming Lane Dare (driving left-hand Malawi road in opposing lane >= 18 m/s)
      const fwdZ = -Math.cos(this.playerHeading);
      if (speedAbs >= 18.0 && Math.abs(fwdZ) > 0.5) {
        const roadX = roadCenterX(this.playerZ);
        const inOncoming =
          fwdZ < -0.5
            ? this.playerX > roadX + 1.15 && this.playerX < roadX + 7.8
            : this.playerX < roadX - 1.15 && this.playerX > roadX - 7.8;
        if (inOncoming) {
          this.styleOncomingAccum += dt;
          if (this.styleOncomingAccum >= 0.85) {
            this.styleOncomingAccum = 0;
            this.addStylePoints(95, 'ONCOMING DARE', 'MSEWU WOTSUTSA', false);
          }
        } else {
          this.styleOncomingAccum = 0;
        }
      } else {
        this.styleOncomingAccum = 0;
      }

      // 3. Drift / High-Speed Cornering Flow
      if (speedAbs >= 14.5 && Math.abs(this.steerSmoothed) >= 0.48) {
        this.styleDriftAccum += dt;
        if (this.styleDriftAccum >= 0.85) {
          this.styleDriftAccum = 0;
          this.addStylePoints(90, 'DRIFT FLOW', 'KUTEMBENUKA MWAUKADAULO', false);
        }
      } else {
        this.styleDriftAccum = 0;
      }
    }

    // 3B. Continuous Proximity Skimming (Wingsuit/Becoming Games adrenaline loop) + Slipstream Streaks
    let targetProximityRush = 0;
    const isAir = isAirVehicleMode(this.vehicleMode);
    if (isGroundCar && !this.currentCarDisabled) {
      const speedAbs = Math.abs(this.playerSpeed);
      if (speedAbs >= 18.5) {
        // Wall / building close-skim along urban blocks
        let minEdgeDist = 999;
        for (let i = 0; i < this.staticColliders.length; i++) {
          const c = this.staticColliders[i];
          const cx = Math.max(c.minX, Math.min(this.playerX, c.maxX));
          const cz = Math.max(c.minZ, Math.min(this.playerZ, c.maxZ));
          const d = Math.hypot(this.playerX - cx, this.playerZ - cz);
          if (d < minEdgeDist) minEdgeDist = d;
        }
        if (minEdgeDist >= 1.25 && minEdgeDist <= 4.1) {
          targetProximityRush = Math.max(targetProximityRush, THREE.MathUtils.clamp((4.1 - minEdgeDist) / 2.6, 0.35, 1));
          this.styleWallSkimAccum += dt;
          if (this.styleWallSkimAccum >= 0.72) {
            this.styleWallSkimAccum = 0;
            this.addStylePoints(115, 'WALL SKIM', 'KUDUTSA PAFUPI NDI KHOMA', false);
          }
        } else {
          this.styleWallSkimAccum = 0;
        }
      } else {
        this.styleWallSkimAccum = 0;
      }

      // Thread-the-Needle detection: >= 2 traffic/police passes within 1.1s window
      for (let idx = 0; idx < this.trafficActors.length; idx++) {
        const t = this.trafficActors[idx];
        if (!t.active || !t.mesh.visible) continue;
        const d = Math.hypot(this.playerX - t.x, this.playerZ - t.z);
        if (d < 5.6 && speedAbs >= 16) {
          targetProximityRush = Math.max(targetProximityRush, THREE.MathUtils.clamp((5.6 - d) / 3.4, 0.3, 1));
        }
      }
      if (this.boosting) {
        targetProximityRush = Math.max(targetProximityRush, 0.55);
      }
    } else if (isAir) {
      const airFs = this.flightStates[this.vehicleMode as AircraftKind];
      const airSpeed = airFs ? airFs.airspeedMs : Math.abs(this.playerSpeed);
      const agl = Math.max(0, this.playerY - Math.max(0, groundHeightAt(this.playerX, this.playerZ)));
      if (airSpeed >= 22 && agl >= 1.8 && agl <= 17.5) {
        targetProximityRush = Math.max(targetProximityRush, THREE.MathUtils.clamp((17.5 - agl) / 14.0, 0.3, 1));
        this.styleTerrainSkimAccum += dt;
        if (this.styleTerrainSkimAccum >= 0.78) {
          this.styleTerrainSkimAccum = 0;
          this.addStylePoints(145, 'TERRAIN SKIM', 'KUWULUKA PAFUPI NDI MTHAKA', true);
          soundEngine.playRing('blue', Math.min(8, this.styleMultiplier));
        }
      } else if (airSpeed >= 22 && agl <= 44) {
        // Lateral tower/building thread in low-altitude city flight
        let minEdgeDist = 999;
        for (let i = 0; i < this.staticColliders.length; i++) {
          const c = this.staticColliders[i];
          const cx = Math.max(c.minX, Math.min(this.playerX, c.maxX));
          const cz = Math.max(c.minZ, Math.min(this.playerZ, c.maxZ));
          const d = Math.hypot(this.playerX - cx, this.playerZ - cz);
          if (d < minEdgeDist) minEdgeDist = d;
        }
        if (minEdgeDist <= 15.5) {
          targetProximityRush = Math.max(targetProximityRush, THREE.MathUtils.clamp((15.5 - minEdgeDist) / 12, 0.35, 1));
          this.styleTerrainSkimAccum += dt;
          if (this.styleTerrainSkimAccum >= 0.8) {
            this.styleTerrainSkimAccum = 0;
            this.addStylePoints(175, 'TOWER THREAD', 'KUDUTSA PAKATI PA NYUMBA', true);
          }
        } else {
          this.styleTerrainSkimAccum = 0;
        }
      } else {
        this.styleTerrainSkimAccum = 0;
      }
    }

    // Track rapid near-miss chain for THREAD THE GAP bonus
    while (this.recentNearMissTimestamps.length > 0 && this.elapsed - this.recentNearMissTimestamps[0] > 1.15) {
      this.recentNearMissTimestamps.shift();
    }
    if (this.recentNearMissTimestamps.length >= 2) {
      this.recentNearMissTimestamps.length = 0;
      this.addStylePoints(240, 'THREAD THE GAP', 'WAPYOLA PAKATI', true);
      soundEngine.playRing('purple', Math.min(8, this.styleMultiplier));
      targetProximityRush = 1;
    }

    this.proximityRushIntensity = THREE.MathUtils.damp(this.proximityRushIntensity, targetProximityRush, 6.5, dt);

    // Emit pooled 3D slipstream wind streaks past vehicle/aircraft periphery at high speed or proximity rush
    const activeSpeedAbs = isAir
      ? (this.flightStates[this.vehicleMode as AircraftKind]?.airspeedMs ?? Math.abs(this.playerSpeed))
      : Math.abs(this.playerSpeed);
    if (!this.assistSettings.reducedMotion && this.vehicleMode !== 'onFoot' && (activeSpeedAbs >= 20 || this.proximityRushIntensity > 0.28 || this.boosting)) {
      this.slipstreamTimer += dt * (12 + activeSpeedAbs * 0.55 + this.proximityRushIntensity * 18);
      while (this.slipstreamTimer >= 1) {
        this.slipstreamTimer -= 1;
        const backX = Math.sin(this.playerHeading);
        const backZ = Math.cos(this.playerHeading);
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        const sideSpread = (isAir ? 4.8 : 2.2) * (Math.random() > 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.8);
        const heightOff = isAir ? (Math.random() - 0.3) * 2.4 : 0.45 + Math.random() * 1.45;
        const fwdOff = isAir ? 8.5 : 5.2;
        const col = this.boosting || this.proximityRushIntensity > 0.55 ? 0x38bdf8 : 0xfef3c7;
        this.vfx.emitSlipstreamStreak(
          this.playerX - backX * fwdOff + rightX * sideSpread,
          this.playerY + heightOff,
          this.playerZ - backZ * fwdOff + rightZ * sideSpread,
          backX,
          -Math.sin(this.playerPitch) * 0.4,
          backZ,
          this.playerHeading,
          this.playerPitch,
          activeSpeedAbs,
          col,
        );
      }
    }

    // 4. Risk-Reward Combo Timer Decay & Auto-Banking
    if (this.stylePendingPts > 0) {
      this.styleComboTimerSec = Math.max(0, this.styleComboTimerSec - dt);
      if (this.styleComboTimerSec <= 0) {
        this.bankStylePoints();
      }
    }
  }

  public setFlightThrottle(pct: number | null): void {
    this.manualThrottleTarget = pct === null ? null : THREE.MathUtils.clamp(pct, 0, 100);
    soundEngine.unlock();
  }

  public setFlightCollective(pct: number | null): void {
    this.manualCollectiveTarget = pct === null ? null : THREE.MathUtils.clamp(pct, 0, 100);
    soundEngine.unlock();
  }

  public toggleYawAssist(): void {
    this.yawAssist = !this.yawAssist;
    this.emitTelemetry();
  }

  public toggleHoverAssist(): void {
    this.hoverAssist = !this.hoverAssist;
    this.emitTelemetry();
  }

  public adjustPitchTrim(deltaRad: number, reset = false): void {
    const kind: AircraftKind =
      isAirVehicleMode(this.vehicleMode) && isFixedWingKind(this.vehicleMode)
        ? this.vehicleMode
        : 'dornier228';
    const fs = this.flightStates[kind];
    const maxTrim = AIRCRAFT_PROFILES[kind].trimMaxRad;
    fs.pitchTrimRad = reset
      ? 0
      : THREE.MathUtils.clamp(fs.pitchTrimRad + deltaRad, -maxTrim, maxTrim);
    this.emitTelemetry();
  }

  public togglePumaCargoLoad(): void {
    const fs = this.flightStates.puma;
    const groundY = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
    if (this.vehicleMode === 'puma' && (this.playerY > groundY + 0.6 || Math.abs(this.playerSpeed) > 3)) {
      this.emitRadio(
        'Loadmaster',
        'Land and stop the Puma before loading or unloading external/cabin cargo!',
        'Terani ndi kuimika Puma musanasinthe katundu!',
        'warning',
      );
      return;
    }
    fs.cargoLoadKg = fs.cargoLoadKg > 0 ? 0 : 1800;
    this.pumaRig.cargoCrateGroup.visible = fs.cargoLoadKg > 0;
    soundEngine.playChime('radio');
    this.emitRadio(
      'Loadmaster',
      fs.cargoLoadKg > 0
        ? 'Puma cargo loaded: 1,800 kg (heavier inertia & slower climb response).'
        : 'Puma unloaded: 0 kg (lighter, faster climb & quicker deceleration).',
      fs.cargoLoadKg > 0
        ? 'Katundu wa 1,800 kg walowa m’Puma (kulemera kwakula).'
        : 'Katundu wachotsedwa m’Puma (ndege yapepuka).',
      'info',
    );
    this.emitTelemetry();
  }

  public setLandingSite(site: LandingSiteId): void {
    this.stripConfirmedByPlayer = true;
    if (this.selectedLandingSite === site) {
      this.updateApproachGateVisuals();
      this.emitTelemetry();
      return;
    }
    this.selectedLandingSite = site;
    this.updateApproachGateVisuals();
    const cfg = LANDING_SITES[site];
    soundEngine.playChime('radio');
    this.emitRadio(
      'Flight Nav',
      `Destination set to ${cfg.nameEn} (${cfg.runwayLengthM}m ${cfg.difficulty === 'easy' ? 'wide runway, 88m car run' : 'highland strip, 26m car run'}).`,
      `Mwasankha ${cfg.nameNy}.`,
      'info',
    );
    this.emitTelemetry();
  }

  public triggerGoAround(): void {
    if (!isAirVehicleMode(this.vehicleMode) || this.paused) return;
    const kind = this.vehicleMode;
    if (this.aircraftEngineState[kind] !== 'running') return;
    const fs = this.flightStates[kind];
    this.playerVertVel = Math.max(this.playerVertVel, 11.5);
    this.playerY += 1.2;
    this.playerSpeed = Math.max(this.playerSpeed, 32);
    this.playerPitch = Math.max(this.playerPitch, 0.16);
    this.playerRoll = 0;
    fs.y = this.playerY;
    fs.vy = Math.max(fs.vy, 11.5);
    fs.pitch = this.playerPitch;
    fs.roll = 0;
    fs.rollRate = 0;
    fs.grounded = false;
    fs.stallRatio = 0;
    fs.stallWarning = false;
    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);
    fs.vx = fwdX * this.playerSpeed;
    fs.vz = fwdZ * this.playerSpeed;
    if (isFixedWingKind(kind)) {
      this.manualThrottleTarget = 85;
      fs.throttlePct = 85;
    } else {
      this.manualCollectiveTarget = 85;
      fs.collectivePct = 85;
    }
    this.wasOnDestinationRunway = false;
    this.goAroundRecommended = false;
    this.landingWarningActive = false;
    soundEngine.playChime('radio');
    this.emitRadio(
      'Flight Deck',
      'Go Around executed! Climbing out to line up a slower, steadier final approach.',
      'Mukukweranso m’mwamba kuti mulondolere bwino msewu wa ndege!',
      'info',
    );
    this.emitTelemetry();
  }

  private getAudioAircraftMode(kind: AircraftKind): 'dornier228' | 'gazelle' | 'puma' {
    if (isFixedWingKind(kind)) return 'dornier228';
    return kind === 'puma' || kind === 'medevacHeli' ? 'puma' : 'gazelle';
  }

  public startAircraftEngine(): boolean {
    if (this.paused || this.transitionKind !== 'none') return false;
    if (!isAirVehicleMode(this.vehicleMode)) {
      return false;
    }
    const kind = this.vehicleMode;
    if (this.aircraftEngineState[kind] !== 'off') return false;
    this.aircraftEngineState[kind] = 'starting';
    this.aircraftReadyBannerTimer = 0;
    this.manualThrottleTarget = null;
    this.manualCollectiveTarget = null;
    this.throttlePct = 0;
    this.flightStates[kind].throttlePct = 0;
    this.flightStates[kind].collectivePct = 0;
    soundEngine.unlock();
    soundEngine.playEngineStart(this.getAudioAircraftMode(kind));
    const label = AIRCRAFT_PROFILES[kind].label;
    this.emitRadio(
      'Flight Deck',
      isFixedWingKind(kind)
        ? `Starting ${label} engines…`
        : `Starting ${label} main & tail rotors…`,
      'Injini ikuyamba kugwira ntchito…',
      'info',
    );
    this.emitTelemetry();
    return true;
  }

  public shutDownAircraftEngine(): boolean {
    if (this.paused || this.transitionKind !== 'none') return false;
    if (!isAirVehicleMode(this.vehicleMode)) {
      return false;
    }
    const kind = this.vehicleMode;
    if (this.aircraftEngineState[kind] !== 'running') return false;
    const groundY = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
    const fs = this.flightStates[kind];
    const speedKmh = fs.airspeedMs * 3.6;
    if (this.playerY > groundY + 0.55 || speedKmh > 6) {
      this.emitRadio(
        'Flight Safety',
        'Land and bring the aircraft to a complete stop before shutting down engines!',
        'Terani ndikuyimitsa ndege kaye musanazimitse injini!',
        'warning',
      );
      return false;
    }
    this.aircraftEngineState[kind] = 'shuttingDown';
    this.aircraftReadyBannerTimer = 0;
    this.manualThrottleTarget = null;
    this.manualCollectiveTarget = null;
    this.throttlePct = 0;
    this.playerSpeed = 0;
    fs.throttlePct = 0;
    fs.collectivePct = 0;
    fs.vx = 0;
    fs.vz = 0;
    fs.vy = 0;
    soundEngine.playEngineShutdown(this.getAudioAircraftMode(kind));
    this.emitRadio(
      'Flight Deck',
      'Fuel cut — propellers/rotors spinning down… Wait for full stop before exiting.',
      'Injini yazimitsidwa — dikirani kuti mapropela aime musanatuluke.',
      'info',
    );
    this.emitTelemetry();
    return true;
  }

  public toggleFlightAssist(): void {
    this.flightAssist = !this.flightAssist;
    this.emitTelemetry();
  }

  public setVirtualControl(
    action: 'accel' | 'brake' | 'left' | 'right' | 'boost' | 'climb' | 'descend' | 'yawLeft' | 'yawRight',
    active: boolean,
  ): void {
    const map: Record<typeof action, string> = {
      accel: 'KeyW',
      brake: 'KeyS',
      left: 'KeyA',
      right: 'KeyD',
      boost: 'ShiftLeft',
      climb: 'Space',
      descend: 'KeyC',
      yawLeft: 'KeyQ',
      yawRight: 'KeyZ',
    };
    const code = map[action];
    if (active && !this.storyInputLocked) {
      this.virtualKeys.add(code);
      if (action === 'accel' || action === 'brake') {
        this.manualThrottleTarget = null;
      }
      if (action === 'climb' || action === 'descend') {
        this.manualCollectiveTarget = null;
      }
      soundEngine.unlock();
    } else {
      this.virtualKeys.delete(code);
    }
  }

  public setTouchJoystick(nx: number, ny: number): void {
    if (this.storyInputLocked) {
      this.touchJoyX = 0;
      this.touchJoyY = 0;
      return;
    }
    this.touchJoyX = THREE.MathUtils.clamp(nx, -1, 1);
    this.touchJoyY = THREE.MathUtils.clamp(ny, -1, 1);
  }

  private hasInput(code: string): boolean {
    if (this.storyInputLocked) return false;
    if (this.keys.has(code) || this.virtualKeys.has(code)) return true;
    const kb = this.getKeyBindings();
    if (code === 'KeyW') return this.keys.has(kb.accelerate);
    if (code === 'KeyS') return this.keys.has(kb.brake);
    if (code === 'KeyA') return this.keys.has(kb.steerLeft);
    if (code === 'KeyD') return this.keys.has(kb.steerRight);
    if (code === 'ShiftLeft') return this.keys.has(kb.boost);
    if (code === 'Space') return this.keys.has(kb.flightClimb);
    if (code === 'KeyC') return this.keys.has(kb.flightDescend);
    if (code === 'KeyQ') return this.keys.has(kb.yawLeft);
    if (code === 'KeyZ') return this.keys.has(kb.yawRight);
    return false;
  }

  private getActiveCharRig(): PlayerCharacterRig {
    if (this.playerRole === 'police') return this.policeOfficerChar;
    if (this.playerRole === 'directorate') return this.directorateOfficerChar;
    return this.playerChar;
  }

  private isPlayerHoverBike(): boolean {
    return (this.playerRole === 'police' || this.playerRole === 'directorate') && this.lawVehicleChoice === 'hoverBike';
  }

  private getActiveHoverBikeRig(): HoverBikeRig | null {
    if (this.playerRole === 'police' && this.lawVehicleChoice === 'hoverBike') return this.playerPoliceHoverRig;
    if (this.playerRole === 'directorate' && this.lawVehicleChoice === 'hoverBike') return this.playerDirectorateHoverRig;
    return null;
  }

  private getActiveGroundRig(): PlayerCarRig | PoliceCarRig | DirectorateCarRig {
    if (this.inGetawayCar) return this.getawayCarRig;
    if (this.playerRole === 'police') return this.playerPoliceRig;
    if (this.playerRole === 'directorate') return this.playerDirectorateRigs[this.directorateFleetId];
    return this.groundBodyChoice === 'truck' ? this.playerTruck : this.playerCar;
  }

  public cycleWeather(): void {
    if (this.gameMode === 'career') return;
    const order: WeatherMode[] = ['clear', 'rain', 'fog'];
    this.weather = order[(order.indexOf(this.weather) + 1) % order.length];
    this.weatherController.onAtmosphereChanged(this.weather, this.timeOfDay, false);
    this.applyAtmosphere();
    if (this.weather === 'rain') {
      this.gripAlertEn = 'Rain: Reduced tyre grip';
      this.gripAlertNy = 'Mvula: Msewu woterera';
    } else if (this.weather === 'fog') {
      this.gripAlertEn = 'Highland Mist: Short sightlines';
      this.gripAlertNy = 'Chifunga: Maonekedwe achepa';
    } else {
      this.gripAlertEn = 'Clear Dry Tarmac: Full grip';
      this.gripAlertNy = 'Msewu wouma: Kugwira bwino';
    }
    this.gripAlertTimer = 3.5;
    this.emitTelemetry();
  }

  public cycleTimeOfDay(): void {
    if (this.gameMode === 'career') return;
    const next = this.trafficDensityManager.cycleToNextWindow();
    this.timeOfDay = next.timeOfDay;
    this.weatherController.onAtmosphereChanged(this.weather, this.timeOfDay, false);
    this.applyAtmosphere();
    this.emitTelemetry();
  }

  public setAtmosphere(weather: WeatherMode, time: TimeOfDay): void {
    this.weather = weather;
    this.timeOfDay = time;
    this.trafficDensityManager.syncToTimeOfDay(time);
    this.weatherController.onAtmosphereChanged(this.weather, this.timeOfDay, false);
    this.applyAtmosphere();
    this.emitTelemetry();
  }

  public triggerWeatherEvent(
    event: DynamicWeatherEvent,
    durationSec?: number,
    instant = false,
  ): void {
    this.weatherController.triggerEvent(event, durationSec, instant);
    const mods = this.weatherController.getVisualModifiers(
      this.weather,
      this.timeOfDay,
      this.assistSettings.reducedMotion,
    );
    this.applyDynamicAtmosphereFrame(mods);
    this.emitTelemetry();
  }

  public cycleWeatherEvent(): void {
    if (this.gameMode === 'career') return;
    if (this.weather === 'fog') {
      this.weatherController.onAtmosphereChanged(this.weather, this.timeOfDay, false);
      this.applyAtmosphere();
      this.emitTelemetry();
      return;
    }
    const eligible = DYNAMIC_WEATHER_CYCLE_ORDER.filter(
      (ev) => ev === 'none' || ev === 'lakeBreeze' || ev === 'highlandMist' || isWeatherEventCompatible(ev, this.weather, this.timeOfDay),
    );
    const cur = this.weatherController.getStateSnapshot().targetEvent;
    const nextIdx = (eligible.indexOf(cur) + 1) % eligible.length;
    this.triggerWeatherEvent(eligible[nextIdx], 32, false);
  }

  public getWeatherState(): {
    baseWeather: WeatherMode;
    timeOfDay: TimeOfDay;
    activeEvent: DynamicWeatherEvent;
    eventIntensity: number;
    eventRemainingSec: number;
    windSpeedMs: number;
    visibilityFactor: number;
    heatHazeStrength: number;
  } {
    const snap = this.weatherController.getStateSnapshot();
    const mods = this.weatherController.getVisualModifiers(
      this.weather,
      this.timeOfDay,
      this.assistSettings.reducedMotion,
    );
    return {
      baseWeather: this.weather,
      timeOfDay: this.timeOfDay,
      activeEvent: mods.activeEvent,
      eventIntensity: mods.intensity,
      eventRemainingSec: Number(snap.remainingSec.toFixed(1)),
      windSpeedMs: Number(mods.windSpeedMs.toFixed(1)),
      visibilityFactor: mods.visibilityFactor,
      heatHazeStrength: Number(mods.heatHazeStrength.toFixed(2)),
    };
  }

  public advanceTutorial(): void {
    if (this.tutorialStep === 0) return;
    this.tutorialStep = this.tutorialStep >= 4 ? 0 : this.tutorialStep + 1;
    this.emitTelemetry();
  }

  public dismissTutorial(): void {
    this.tutorialStep = 0;
    this.emitTelemetry();
  }

  public syncExternalProgress(cash: number, flightLicenseUnlocked: boolean, airEscapeCount: number): void {
    this.cash = cash;
    this.flightLicenseUnlocked = flightLicenseUnlocked;
    this.airEscapeCount = airEscapeCount;
    this.resetCreditWallet(cash);
  }

  public startCoopMatch(
    room: CoopRoomState,
    mySlot: 1 | 2 | 3,
    cash: number,
    airEscapeCount: number,
  ): void {
    this.coopModeKind = room.mode;
    this.coopSlot = mySlot;
    const me = room.players.find((p) => p.slot === mySlot);
    this.coopRole = me ? me.role : mySlot === 1 ? 'driverPilot' : 'navigatorCopilot';
    this.coopDriverPilotSlot = room.driverPilotSlot;

    let role: PlayerRole = 'driver';
    let fleetId: DirectorateFleetId = '040 MG 001';
    if (room.mode === 'onlinePursuit' && me) {
      if (me.role === 'police') role = 'police';
      else if (me.role === 'directorate') {
        role = 'directorate';
        fleetId = me.directorateFleetId || '040 MG 001';
      } else {
        role = 'driver';
      }
    }
    this.startGame(room.mode, cash, true, airEscapeCount, role, fleetId);
    this.lastCoopWorldSeed = room.worldSeed || 2063;
    this.businessPedRng = createSeededRng(this.lastCoopWorldSeed);
    this.seenCoopChaosIds.clear();
    this.activeChaosEvents = [];
    this.rebalanceBusinessPedestrians(true);
    this.applyCoopRoomState(room, mySlot);
  }

  public applyCoopRoomState(room: CoopRoomState, mySlot: 1 | 2 | 3): void {
    if (this.coopModeKind !== room.mode) return;
    this.coopSlot = mySlot;
    this.coopDriverPilotSlot = room.driverPilotSlot;
    this.coopSoloAssist = room.soloAssistActive;

    if (room.worldSeed && room.worldSeed !== this.lastCoopWorldSeed) {
      this.lastCoopWorldSeed = room.worldSeed;
      this.businessPedRng = createSeededRng(room.worldSeed);
      this.seenCoopChaosIds.clear();
      this.rebalanceBusinessPedestrians(true);
    }

    if (room.worldEvents && room.worldEvents.length > 0) {
      for (let i = 0; i < room.worldEvents.length; i++) {
        const ev = room.worldEvents[i];
        if (!this.seenCoopChaosIds.has(ev.id)) {
          this.seenCoopChaosIds.add(ev.id);
          this.pushPedestrianChaosEvent(ev.kind, ev.x, ev.z, ev.radius, ev.intensity, false);
        }
      }
    }

    const myVisibilityFilter =
      room.mode === 'onlinePursuit' ? (this.playerRole === 'driver' ? 'driver' : 'law') : 'all';
    const visiblePings = room.pings.filter((pg) => {
      if (myVisibilityFilter === 'driver') return pg.visibility !== 'law';
      if (myVisibilityFilter === 'law') return pg.visibility !== 'driver';
      return true;
    });
    this.coopPings = visiblePings;

    const me = room.players.find((p) => p.slot === mySlot);
    const others = room.players.filter((p) => p.slot !== mySlot);
    this.onlineRemotePlayers = others;
    const partner = others[0];
    if (me) this.coopRole = me.role;

    // Cross-player capture alert / handoff notifications in Online Pursuit
    if (room.mode === 'onlinePursuit') {
      const driverRemote = room.players.find((p) => p.role === 'driver');
      const policeRemote = room.players.find((p) => p.role === 'police');
      const dirRemote = room.players.find((p) => p.role === 'directorate');

      if (this.playerRole === 'driver' && policeRemote && policeRemote.attemptingCapture) {
        this.onFootCaptureTimer = Math.max(
          this.onFootCaptureTimer,
          (policeRemote.captureProgress / 100) * 1.6,
        );
      }
      if (this.playerRole === 'police' && dirRemote?.handoffSent && !this.handoffSent) {
        this.handoffSent = true;
        soundEngine.playHandoffPing();
        this.emitRadio(
          `Directorate ${dirRemote.directorateFleetId || '040 MG'} Handoff`,
          `Target plate ${WANTED_PLATE} confirmed! Pursuit waypoint locked onto Driver.`,
          `Nambala ${WANTED_PLATE} yatsimikiziridwa! Pitani kukamugwira!`,
          'alert',
        );
      }
      if (driverRemote && driverRemote.ringsEarned > this.ringsEarnedBySlot[driverRemote.slot]) {
        this.ringsEarnedBySlot[driverRemote.slot] = driverRemote.ringsEarned;
      }
    }

    if (partner) {
      this.coopPartnerConnected = partner.connected;
      this.coopPartnerMode = partner.vehicleMode;
      this.coopPartnerBoarded = partner.boardedDornier;
      this.coopPartnerArrived = partner.arrivedConvoy;
      this.coopPartnerInGetawayCar = Boolean(partner.inGetawayCar);
      this.coopPartnerPos = {
        x: partner.x,
        y: partner.y,
        z: partner.z,
        h: partner.heading,
        speed: partner.speed,
        steer: partner.steer,
        sprinting: partner.sprinting,
        health: partner.health,
      };
    }

    if (room.selectedLandingSite && room.selectedLandingSite !== this.selectedLandingSite) {
      this.selectedLandingSite = room.selectedLandingSite;
    }

    if (
      room.lastHazardCallout &&
      room.lastHazardCallout.id !== this.lastCalloutIdSeen &&
      room.lastHazardCallout.senderSlot !== mySlot
    ) {
      this.lastCalloutIdSeen = room.lastHazardCallout.id;
      const callMap: Record<string, [string, string]> = {
        roadblock: ['Partner warns: M1 Police Roadblock ahead!', 'Mnzanu akuchenjeza: Chotsekera msewu patsogolo!'],
        patrol990: ['Partner warns: 990 Rapid Response closing in!', 'Mnzanu akuchenjeza: Apolisi 990 akubwera!'],
        directorate040: ['Partner spots: 040 MG Road Traffic Patrol sedan!', 'Mnzanu waona: Galimoto ya 040 MG Patrol!'],
        airFire: ['Co-Pilot warns: Incoming anti-air fire — bank now!', 'Wothandiza: Zipolopolo zikubwera — pendekerani!'],
        runwayAligned: ['Co-Pilot confirms: Runway aligned — flare & brake [S]!', 'Wothandiza: Msewu wa ndege wakonzeka — imikani ndi [S]!'],
        potholeGravel: ['Navigator warns: Pothole / deep gravel ahead — watch speed!', 'Woyang’anira: Dzenje kapena mchenga patsogolo!'],
        barrierParked: ['Navigator warns: Parked car / barrier ahead — take open lane!', 'Woyang’anira: Galimoto yoima / chotsekera patsogolo!'],
        plateConfirmed: ['Directorate confirms plate LL 402 MW! Units closing in!', 'Road Traffic yatsimikizira nambala LL 402 MW!'],
        pullOverOrder: ['Malawi Police 990 orders immediate pull-over!', 'Apolisi 990 akulamula kuti muime tsopano!'],
      };
      const pair = callMap[room.lastHazardCallout.kind] || callMap.roadblock;
      soundEngine.playChime('warning');
      this.emitRadio('Partner Callout', pair[0], pair[1], 'warning');
    }

    // Update 3D ping pillars (respecting visibility isolation)
    for (let i = 0; i < this.pingPillars.length; i++) {
      const p = visiblePings[i];
      if (p) {
        this.pingPillars[i].visible = true;
        this.pingPillars[i].position.set(p.x, 21, p.z);
        const mat = this.pingPillars[i].material as THREE.MeshBasicMaterial;
        mat.color.setHex(
          p.kind === 'hazard' || p.kind === 'plateConfirm'
            ? 0xef4444
            : p.kind === 'runway'
              ? 0x22c55e
              : p.kind === 'ringRoute'
                ? 0xc084fc
                : p.kind === 'dispatch' || p.kind === 'lastKnown'
                  ? 0xfacc15
                  : 0x38bdf8,
        );
      } else {
        this.pingPillars[i].visible = false;
      }
    }

    // Sync shared car/aircraft when local player is Navigator / Co-Pilot (non-owner in Co-op Escape)
    const isOwner = this.isCoopControlOwner();
    if (room.mode === 'coopEscape' && !isOwner && this.transitionKind === 'none') {
      if (room.getawayCar?.active && this.inGetawayCar) {
        this.playerX = room.getawayCar.x;
        this.playerY = room.getawayCar.y;
        this.playerZ = room.getawayCar.z;
        this.playerHeading = room.getawayCar.heading;
        this.playerSpeed = room.getawayCar.speed;
        this.steerSmoothed = room.getawayCar.steer;
        this.playerHealth = room.getawayCar.health;
      } else if (this.vehicleMode === 'onFoot') {
        this.parkedCarX = room.sharedCar.x;
        this.parkedCarY = room.sharedCar.y;
        this.parkedCarZ = room.sharedCar.z;
        this.parkedCarHeading = room.sharedCar.heading;
        const activeRig = this.groundBodyChoice === 'truck' ? this.playerTruck : this.playerCar;
        activeRig.root.position.set(room.sharedCar.x, room.sharedCar.y, room.sharedCar.z);
        activeRig.root.rotation.set(0, room.sharedCar.heading, 0);
      } else if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
        this.playerX = room.sharedCar.x;
        this.playerY = room.sharedCar.y;
        this.playerZ = room.sharedCar.z;
        this.playerHeading = room.sharedCar.heading;
        this.playerSpeed = room.sharedCar.speed;
        this.steerSmoothed = room.sharedCar.steer;
        this.boostCharge = room.sharedCar.boostCharge;
        this.boosting = room.sharedCar.boosting;
        this.playerHealth = room.sharedCar.health;
      } else if (this.vehicleMode === 'dornier228') {
        this.playerX = room.sharedAircraft.x;
        this.playerY = room.sharedAircraft.y;
        this.playerZ = room.sharedAircraft.z;
        this.playerHeading = room.sharedAircraft.heading;
        this.playerSpeed = room.sharedAircraft.speed;
        this.playerPitch = room.sharedAircraft.pitch;
        this.playerRoll = room.sharedAircraft.roll;
        this.playerHealth = room.sharedAircraft.health;
        this.tookAirFireHit = room.sharedAircraft.tookAirFireHit;
        this.enemyAirHitCount = room.sharedAircraft.enemyAirHitCount;
      }
    }
  }

  public claimPilotSeat(): void {
    if (this.coopModeKind !== 'coopEscape' || !this.coopSlot) return;
    this.coopDriverPilotSlot = this.coopSlot;
    this.coopRole = 'driverPilot';
    soundEngine.playChime('radio');
    this.emitRadio(
      'Flight Deck',
      'You have taken the Dornier 228 Pilot Seat! Control takeoff, bank & runway braking.',
      'Mwatenga mpando wa Woulutsa Dornier 228!',
      'info',
    );
  }

  private isCoopControlOwner(): boolean {
    if (!this.coopModeKind || this.coopModeKind === 'coopConvoy' || this.coopModeKind === 'onlinePursuit') return true;
    if (this.coopSoloAssist) return true;
    return this.coopSlot === this.coopDriverPilotSlot;
  }

  public startGame(
    mode: GameMode,
    cash: number,
    flightLicenseUnlocked: boolean,
    airEscapeCount: number,
    role: PlayerRole = 'driver',
    fleetId: DirectorateFleetId = '040 MG 001',
    careerLevel?: CareerLevelId,
  ): void {
    this.gameMode = mode;
    this.playerRole = role;
    this.directorateFleetId = fleetId;
    if (careerLevel !== undefined) {
      this.careerLevel = careerLevel;
    } else if (mode !== 'career') {
      this.careerLevel = 5;
    }
    if (mode !== 'coopEscape' && mode !== 'coopConvoy' && mode !== 'onlinePursuit') {
      this.coopModeKind = null;
      this.coopSlot = null;
      this.coopRole = null;
      this.coopSoloAssist = false;
      this.onlineRemotePlayers = [];
    }
    this.cash = cash;
    this.resetCreditWallet(cash);
    this.reportedAmbushId = null;
    this.flightLicenseUnlocked = true; // Dornier 228 playable right from Mission 1
    void flightLicenseUnlocked;
    this.airEscapeCount = airEscapeCount;
    this.runSessionId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    this.showcaseActive = false;
    this.applyShowcaseVisibility();
    this.titleOrbit = false;
    this.running = true;
    this.paused = false;
    this.physicsAccum = 0;
    this.lastTime = performance.now();
    this.clearAllInputs();
    this.vehicleWear = createVehicleWearState();
    this.resetWorldPositions();
    this.ambushSystem?.reset(true);
    this.ambushPursuitSuppressSec = 0;
    this.syncAmbushVisualPools();

    const lvl = LEVEL_DEFS[this.careerLevel];
    if (this.playerRole === 'police') {
      this.pursuitLevel = 1;
      this.emitRadio(
        'MPS 990 Dispatch',
        mode === 'onlinePursuit'
          ? `Online Pursuit — Malawi Police 990 live! Intercept ${WANTED_PLATE}, order pull-over [P], or arrest on foot [E]!`
          : `Malawi Police 990 patrol active! Track suspect ${WANTED_PLATE}, issue pull-over [P] or exit & arrest on foot [E] before Chisamba!`,
        `Apolisi 990 wayamba! Gwirani ${WANTED_PLATE} musanafike ku Chisamba!`,
        'alert',
      );
    } else if (this.playerRole === 'directorate') {
      this.plateAlertActive = true;
      this.plateAlertRemainingSec = 180;
      this.emitRadio(
        `Road Traffic ${this.directorateFleetId}`,
        `Directorate Patrol ${this.directorateFleetId} active! Match plate + body + colour for ${CLONED_PLATE_INTEL.targetPlate} (${CLONED_PLATE_INTEL.tadalaVehicle.colour} ${CLONED_PLATE_INTEL.tadalaVehicle.bodyType}), confirm [V] / dismiss decoys [X], then send Handoff [P]!`,
        `Patrol ${this.directorateFleetId} yayamba! Unikani nambala ndi mtundu wa ${WANTED_PLATE} ndikutumiza Police Handoff [P]!`,
        'warning',
      );
    } else if (mode === 'pursuitChallenge' || mode === 'onlinePursuit') {
      this.assignJob(SIGNATURE_MISSIONS[0]);
      this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'Capital Centre crossroads', false);
      this.pursuitLevel = mode === 'onlinePursuit' ? 1 : 2;
      this.plateRecorded = true;
      if (mode === 'pursuitChallenge') this.spawnRoadblockAhead();
      this.emitRadio(
        mode === 'onlinePursuit' ? 'Online Pursuit' : 'MPS 990 Dispatch',
        mode === 'onlinePursuit'
          ? '3-Player Online Pursuit live! Enter your car [E], hit rings for points & fine discounts, swap cars if wrecked, and fly out on Dornier 228!'
          : 'Pursuit Challenge active! Enter car [E], evade 990 pickups & 040 MG sedans & board Dornier 228 at Chisamba!',
        'Mpikisano wayamba! Lowani m’galimoto [E], thawani kupita ku Chisamba!',
        'alert',
      );
    } else if (mode === 'coopEscape') {
      this.assignJob(SIGNATURE_MISSIONS[0]);
      this.recordOffence('speeding', 120, 'Capital Market Exit', false);
      this.pursuitLevel = 1;
      this.plateRecorded = true;
      this.emitRadio(
        'Co-op Dispatch',
        '2P Co-op Escape live! Open car doors [E], drive together to Chisamba & both board the Dornier 228.',
        'Kuthawa kwa awiri kwayamba! Lowani m’galimoto [E], pitani ku Chisamba ndipo onse akwere Dornier 228.',
        'alert',
      );
    } else if (mode === 'coopConvoy') {
      this.assignJob(SIGNATURE_MISSIONS[0]);
      this.emitRadio(
        'Convoy Dispatch',
        'Convoy Contract active! Drive both vehicles safely from Capital Market to Chisamba Airstrip.',
        'Ntchito ya Magulu Awiri yayamba! Yendetsani bwino kupita ku Chisamba.',
        'info',
      );
    } else if (mode === 'career') {
      if (this.careerLevel === 1) {
        this.jobBeacon.visible = true;
        this.jobBeacon.position.set(
          DRIVER_HOME.carBay.x,
          groundHeightAt(DRIVER_HOME.carBay.x, DRIVER_HOME.carBay.z),
          DRIVER_HOME.carBay.z,
        );
      } else if (this.careerLevel === 5) {
        this.callbacks.onCheckpointReached?.({
          level: 5,
          hardMode: this.hardMode,
          labelEn: 'Chisamba Dornier 228 Cockpit',
          labelNy: 'Mkati mwa Dornier 228 ku Chisamba',
          runSessionId: this.runSessionId,
          checkpointKind: 'flightStart',
          x: LANDMARKS.dornierPad.x,
          y: 0,
          z: LANDMARKS.dornierPad.z,
          heading: LANDMARKS.dornierPad.heading,
          cashAtSave: this.cash,
          ringPoints: this.ringPoints,
          health: 100,
          elapsedSec: 0,
          uniqueRings: [],
          storyChoices: {},
          hasDeliveryReceipt: true,
          receiptSubmitted: true,
          duplicateConfirmed: true,
          hasLedger: true,
          witnessRendezvousConfirmed: true,
          savedAt: Date.now(),
        });
        this.persistAmbushAtCheckpoint();
      } else if (lvl.spawnRoadblock) {
        this.spawnRoadblockAhead(lvl.checkpoint?.z ?? null);
      }
      this.emitRadio(
        lvl.titleEn,
        lvl.subtitleEn,
        lvl.subtitleNy,
        'info',
      );
      const chap = CAMPAIGN_CHAPTERS[this.careerLevel];
      if (chap) {
        this.miniObjectiveLabel = chap.miniObjectiveEn;
        if (chap.introBeats.length > 0 && !this.triggeredStoryBeats.has(chap.introBeats[0].id)) {
          this.triggeredStoryBeats.add(chap.introBeats[0].id);
          this.callbacks.onStoryTrigger?.(chap.introBeats[0]);
        }
      }
      if (this.careerLevel === 1) {
        this.triggerOneTimeHint(
          'ch1_m1_flow',
          'Step down the driveway to your car [E], drive out the gate and head north to the M1 ANPR scanner',
          'Tsikani ku galimoto yanu [E], tulukani pa geti kupita ku kamera ya M1',
          6.5,
        );
      } else if (this.careerLevel === 2) {
        this.triggerOneTimeHint(
          'ch2_outfit_swap',
          'On foot you can swap outfits [C] to drop patrol suspicion',
          'Pamene mukuyenda pansi mukhoza kusintha zovala [C]',
          5.5,
        );
      } else if (this.careerLevel === 3) {
        this.triggerOneTimeHint(
          'ch3_canopy',
          'Duck under dense tree canopies to break Aerial Spotter lock',
          'Bisalani pansi pa mitengo kuti helikopita isakuwoneni',
          5.5,
        );
      }
    } else {
      const homeMsgEn =
        this.playerRole === 'driver'
          ? 'Start from your Area 43 home! Walk down the driveway to your car, press [E] to board, and pull out onto the road. [J] for missions.'
          : 'Free Roam active! Left-hand traffic in effect. Press [E] to enter/exit car or board aircraft, [J] for missions.';
      const homeMsgNy =
        this.playerRole === 'driver'
          ? 'Yambirani panyumba panu ku Area 43! Yendani ku galimoto yanu, dinikizani [E] kulowa, ndikutuluka pamsewu. [J] pa ntchito.'
          : 'Ulendo Waufulu! Yendani kumanzere. Dinikizani [E] kulowa/kutuluka, [J] pa ntchito.';
      this.emitRadio('Radio Malawi 1', homeMsgEn, homeMsgNy, 'info');
    }
    if (this.glbBundle && this.gameMode === 'career' && this.careerLevel >= 4) {
      void this.ensureAircraftGlbs(['dornier228']);
    }
    this.setCosmeticLoadout(this.cosmetics);
    this.emitTelemetry();
  }

  public quickRestart(): void {
    this.startGame(
      this.gameMode,
      this.cash,
      this.flightLicenseUnlocked,
      this.airEscapeCount,
      this.playerRole,
      this.directorateFleetId,
      this.careerLevel,
    );
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    this.physicsAccum = 0;
    this.lastTime = performance.now();
    if (p) {
      this.clearAllInputs();
      soundEngine.silenceContinuous();
      stopHaptics();
    }
  }

  public setStoryInputLocked(locked: boolean): void {
    this.storyInputLocked = locked;
    if (locked) {
      this.clearAllInputs();
    }
  }

  public setActiveStoryBeat(beat: StoryBeatPayload | null): void {
    this.activeStoryBeat = beat;
    if (!beat) {
      for (const rig of [this.playerChar, this.mercyNpc, this.policeOfficerChar, this.directorateOfficerChar]) {
        if (!rig) continue;
        playCharacterClip(rig, null);
        setCharacterExpression(rig, 'neutral');
      }
      return;
    }
    const sp = (beat.speaker || '').toLowerCase();
    const isMercy = sp.includes('mercy') || sp.includes('auntie');
    const isLaw = sp.includes('990') || sp.includes('040') || sp.includes('officer') || sp.includes('kachingwe');
    if (isMercy && this.mercyNpc) {
      playCharacterClip(this.mercyNpc, 'talk', 0.14);
      setCharacterExpression(this.mercyNpc, beat.choices && beat.choices.length > 0 ? 'alert' : 'smile');
      if (this.playerChar) setCharacterExpression(this.playerChar, 'determined');
    } else if (isLaw) {
      if (this.playerChar) setCharacterExpression(this.playerChar, 'alert');
      if (this.policeOfficerChar) setCharacterExpression(this.policeOfficerChar, 'determined');
    } else if (this.playerChar) {
      setCharacterExpression(this.playerChar, 'determined');
      if (this.vehicleMode === 'onFoot') {
        playCharacterClip(this.playerChar, 'talk', 0.14);
      }
    }
  }

  public returnToTitle(): void {
    this.showcaseActive = false;
    this.applyShowcaseVisibility();
    this.titleOrbit = true;
    this.running = false;
    this.paused = true;
    this.physicsAccum = 0;
    this.coopModeKind = null;
    this.playerRole = 'driver';
    this.clearAllInputs();
    this.resetWorldPositions();
    this.ambushSystem?.reset(true);
    this.ambushPursuitSuppressSec = 0;
    this.syncAmbushVisualPools();
    soundEngine.silenceContinuous();
  }

  // --- Before / After Interactive Comparison Mode ---

  public enterShowcaseMode(
    variant: ShowcaseVariant = 'after',
    preset: ShowcaseCameraPreset = 'marketWalk',
  ): void {
    this.showcaseActive = true;
    this.showcaseVariant = variant;
    this.showcasePreset = preset;
    this.titleOrbit = false;
    this.running = true;
    this.paused = false;
    this.coopModeKind = null;
    this.playerRole = 'driver';
    this.gameMode = 'freeRoam';
    this.resetWorldPositions();

    // Place character standing on the shaded market pavement beside shops & parked player car
    this.vehicleMode = 'onFoot';
    this.parkedCarX = -3.5;
    this.parkedCarY = 0;
    this.parkedCarZ = 376;
    this.parkedCarHeading = 0;
    this.playerCar.root.position.set(this.parkedCarX, 0, this.parkedCarZ);
    this.playerCar.root.rotation.set(0, 0, 0);
    this.legacyPlayerCar.root.position.set(this.parkedCarX, 0, this.parkedCarZ);
    this.legacyPlayerCar.root.rotation.set(0, 0, 0);

    this.playerX = -9.6;
    this.playerZ = 374;
    this.playerY = this.marketPavementFloorY(this.playerX, this.playerZ);
    this.playerHeading = -Math.PI * 0.35;
    this.scene.add(this.playerChar.root);
    this.playerChar.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerChar.root.rotation.set(0, this.playerHeading, 0);
    this.playerChar.root.visible = true;
    posePlayerCharacter(this.playerChar, 'stand', 0, 0, false);

    // Park static Police 990 and Directorate 040 MG on the market street for instant side-by-side inspection
    this.showcasePolice990.root.position.set(3.5, 0, 362);
    this.showcasePolice990.root.rotation.set(0, Math.PI, 0);
    this.legacyShowcasePolice990.root.position.set(3.5, 0, 362);
    this.legacyShowcasePolice990.root.rotation.set(0, Math.PI, 0);

    this.showcaseDirectorate040.root.position.set(-3.5, 0, 350);
    this.showcaseDirectorate040.root.rotation.set(0, 0.16, 0);
    this.legacyShowcaseDirectorate040.root.position.set(-3.5, 0, 350);
    this.legacyShowcaseDirectorate040.root.rotation.set(0, 0.16, 0);

    this.applyShowcaseVisibility();
    this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, 0.016, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      instant: true,
    });
    this.snapShowcaseCamera();
    this.emitTelemetry();
  }

  public setShowcaseVariant(variant: ShowcaseVariant): void {
    this.showcaseVariant = variant;
    if (!this.showcaseActive) return;
    this.applyShowcaseVisibility();
  }

  public setShowcasePreset(preset: ShowcaseCameraPreset): void {
    this.showcasePreset = preset;
    if (!this.showcaseActive) return;
    if (preset === 'driving' && this.vehicleMode === 'onFoot') {
      this.vehicleMode = 'car';
      this.playerX = this.parkedCarX;
      this.playerY = this.parkedCarY;
      this.playerZ = this.parkedCarZ;
      this.playerHeading = this.parkedCarHeading;
      this.playerSpeed = 0;
      this.playerCar.seatMount.add(this.playerChar.root);
      this.playerChar.root.position.set(0, 0, 0);
      this.playerChar.root.rotation.set(0, 0, 0);
      posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);
    } else if (preset === 'marketWalk' && this.vehicleMode !== 'onFoot') {
      this.parkedCarX = this.playerX;
      this.parkedCarY = this.playerY;
      this.parkedCarZ = this.playerZ;
      this.parkedCarHeading = this.playerHeading;
      this.vehicleMode = 'onFoot';
      this.playerSpeed = 0;
      this.playerX = -9.6;
      this.playerZ = 374;
      this.playerY = this.marketPavementFloorY(this.playerX, this.playerZ);
      this.playerHeading = -Math.PI * 0.35;
      this.scene.add(this.playerChar.root);
      this.playerChar.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerChar.root.rotation.set(0, this.playerHeading, 0);
      posePlayerCharacter(this.playerChar, 'stand', 0, 0, false);
    }
    this.applyShowcaseVisibility();
    this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, 0.016, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      instant: true,
    });
    this.snapShowcaseCamera();
  }

  public exitShowcaseMode(): void {
    this.returnToTitle();
  }

  private applyShowcaseVisibility(): void {
    const isBefore = this.showcaseActive && this.showcaseVariant === 'before';
    this.upgradedMarketGroup.visible = !isBefore;
    this.legacyMarketGroup.visible = isBefore;

    if (this.mainRoadMesh) {
      this.mainRoadMesh.material = isBefore ? this.mainRoadAsphaltMat : this.mainRoadMarketMat;
    }

    if (this.showcaseActive) {
      this.playerCar.root.visible = !isBefore && this.groundBodyChoice === 'car';
      this.legacyPlayerCar.root.visible = isBefore && this.groundBodyChoice === 'car';
      this.showcasePolice990.root.visible = !isBefore;
      this.legacyShowcasePolice990.root.visible = isBefore;
      this.showcaseDirectorate040.root.visible = !isBefore;
      this.legacyShowcaseDirectorate040.root.visible = isBefore;

      if (this.vehicleMode === 'car') {
        const seat = isBefore ? this.legacyPlayerCar.seatMount : this.playerCar.seatMount;
        if (this.playerChar.root.parent !== seat) {
          seat.add(this.playerChar.root);
          this.playerChar.root.position.set(0, 0, 0);
          this.playerChar.root.rotation.set(0, 0, 0);
        }
      }
    } else {
      this.playerCar.root.visible = this.playerRole === 'driver' && this.groundBodyChoice === 'car';
      this.legacyPlayerCar.root.visible = false;
      this.showcasePolice990.root.visible = false;
      this.legacyShowcasePolice990.root.visible = false;
      this.showcaseDirectorate040.root.visible = false;
      this.legacyShowcaseDirectorate040.root.visible = false;
    }
    if (this.mercyNpc) {
      this.mercyNpc.root.visible = !this.showcaseActive;
    }
    this.applyAtmosphere();
    this.updateSunShadowTarget(this.playerX, this.playerZ);
  }

  private snapShowcaseCamera(): void {
    if (this.showcasePreset === 'free') return;
    if (this.showcasePreset === 'marketWalk') {
      this.camera.position.set(-4.2, 2.35, 381.8);
      this.currentTelemetryCameraLook.set(-14.2, 1.9, 369.5);
    } else if (this.showcasePreset === 'driving') {
      this.camera.position.set(-3.5, 4.2, 386.2);
      this.currentTelemetryCameraLook.set(-3.5, 1.35, 364.0);
    } else if (this.showcasePreset === 'police990') {
      this.camera.position.set(-2.6, 2.35, 367.2);
      this.currentTelemetryCameraLook.set(3.5, 1.15, 362.0);
    } else if (this.showcasePreset === 'directorate040') {
      this.camera.position.set(2.4, 2.15, 344.2);
      this.currentTelemetryCameraLook.set(-3.5, 1.0, 350.0);
    }
    this.camera.lookAt(this.currentTelemetryCameraLook);
  }

  public resetWorldPositions(): void {
    this.groundBodyChoice =
      this.coopModeKind === 'coopConvoy' && this.coopRole === 'cargoLeader' ? 'truck' : 'car';
    const ch5CockpitStart =
      this.gameMode === 'career' && this.careerLevel === 5 && this.playerRole === 'driver';
    const ch1Start = this.gameMode === 'career' && this.careerLevel === 1 && this.playerRole === 'driver';
    const driverHomeStart =
      !ch5CockpitStart &&
      this.playerRole === 'driver' &&
      (this.gameMode === 'freeRoam' || ch1Start);
    const startBesideCar =
      !ch5CockpitStart &&
      this.playerRole === 'driver' &&
      (driverHomeStart ||
        this.gameMode === 'career' ||
        this.gameMode === 'coopEscape' ||
        this.gameMode === 'pursuitChallenge' ||
        this.gameMode === 'onlinePursuit');
    this.vehicleMode = ch5CockpitStart ? 'dornier228' : startBesideCar ? 'onFoot' : this.groundBodyChoice;

    const spawnOffsetX = this.coopModeKind === 'coopConvoy' && this.coopSlot === 2 ? -5.0 : 0;
    const spawnOffsetZ = this.coopModeKind === 'coopConvoy' && this.coopSlot === 2 ? -8.0 : 0;
    if (this.playerRole === 'police') {
      this.parkedCarX = roadCenterX(245) - 3.5;
      this.parkedCarZ = 245;
    } else if (this.playerRole === 'directorate') {
      this.parkedCarX = roadCenterX(195) + 3.5;
      this.parkedCarZ = 195;
    } else if (driverHomeStart) {
      this.parkedCarX = DRIVER_HOME.carBay.x + spawnOffsetX;
      this.parkedCarZ = DRIVER_HOME.carBay.z + spawnOffsetZ;
    } else {
      this.parkedCarX = LANDMARKS.townSpawn.x + spawnOffsetX;
      this.parkedCarZ = LANDMARKS.townSpawn.z + spawnOffsetZ;
    }
    this.parkedCarY = groundHeightAt(this.parkedCarX, this.parkedCarZ);
    this.parkedCarHeading = driverHomeStart ? DRIVER_HOME.carBay.heading : 0;

    if (ch5CockpitStart) {
      this.playerX = LANDMARKS.dornierPad.x;
      this.playerY = 0;
      this.playerZ = LANDMARKS.dornierPad.z;
      this.playerHeading = LANDMARKS.dornierPad.heading;
    } else if (driverHomeStart) {
      this.playerX = DRIVER_HOME.porchSpawn.x;
      this.playerZ = DRIVER_HOME.porchSpawn.z;
      this.playerY = 0;
      this.playerHeading = Math.atan2(
        -(this.parkedCarX - this.playerX),
        -(this.parkedCarZ - this.playerZ),
      );
    } else if (startBesideCar) {
      const sideOffset = this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner() ? -2.25 : 2.25;
      this.playerX = this.parkedCarX + sideOffset;
      this.playerY = 0;
      this.playerZ = this.parkedCarZ + 0.35;
      this.playerHeading = sideOffset > 0 ? Math.PI * 0.42 : -Math.PI * 0.42;
    } else {
      this.playerX = this.parkedCarX;
      this.playerY = this.parkedCarY;
      this.playerZ = this.parkedCarZ;
      this.playerHeading = 0;
    }
    this.prevPlayerX = this.playerX;
    this.prevPlayerY = this.playerY;
    this.prevPlayerZ = this.playerZ;
    this.prevPlayerHeading = this.playerHeading;
    this.smoothedCamHeading = this.playerHeading;
    for (const ped of this.pedestrians) ped.stepAsideTimer = 0;
    this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, 0.016, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      instant: true,
    });
    this.playerSpeed = 0;
    this.playerVertVel = 0;
    this.playerRoll = 0;
    this.prevPlayerRoll = 0;
    this.playerPitch = 0;
    this.prevPlayerPitch = 0;
    this.vfx?.clearSkidMarks();
    this.playerHealth = 100;
    this.vehicleDamage = createVehicleDamageState();
    this.wheelIntegrity = createWheelIntegrityState();
    this.vehicleStability = createVehicleStabilityState();
    resetVehiclePowertrainState(this.vehiclePowertrain);
    resetVehicleTurningState(this.vehicleTurning);
    resetVehicleSuspensionState(this.vehicleSuspension, this.playerY);
    this.lastSlideIntensity = 0;
    this.playerLateralSpeed = 0;
    this.crashDamage.resetAll(this.playerY);
    this.crashDamage.resetWorldEntities();
    this.playerCar.root.scale.set(1, 1, 1);
    this.playerTruck.root.scale.set(1, 1, 1);
    if (this.playerChar.shadowDisc) this.playerChar.shadowDisc.visible = true;
    this.cargoIntegrity = 100;
    this.steerSmoothed = 0;
    this.walkAnimPhase = 0;
    this.stopHoldTimer = 0;

    this.stamina = 100;
    this.sprintExhausted = false;
    this.onFootGait = 'run';
    this.touchJoyX = 0;
    this.touchJoyY = 0;
    this.currentCarDisabled = false;
    this.transitionTargetSpareId = null;
    this.disabledCarHullVisible = false;
    this.disabledCarHull.root.visible = false;

    this.policePullOverSent = false;
    this.policeObjectiveTarget = null;
    this.policeCollisions = 0;
    this.localCaptureProgress = 0;
    this.captureAttempting = false;
    this.captureSoundAccum = 0;
    this.scanTargetPlate = null;
    this.scanTargetIsSuspect = false;
    this.scanProgressPct = 0;
    this.plateConfirmed = false;
    this.handoffSent = false;
    this.handoffInterceptTimer = 0;
    this.directorateScore = 0;
    this.wrongConfirmCount = 0;
    this.officerOnFootDistM = null;

    this.boostCharge = 100;
    this.boosting = false;
    this.boostCooldownTimer = 0;
    this.boostWasReady = true;
    this.throttlePct = 0;
    this.manualThrottleTarget = null;
    this.manualCollectiveTarget = null;

    for (const kind of AIRCRAFT_KIND_ORDER) {
      this.aircraftEngineState[kind] = 'off';
      this.aircraftEngineProgress[kind] = 0;
    }
    this.aircraftReadyBannerTimer = 0;

    this.transitionKind = 'none';
    this.transitionTimer = 0;
    this.transitionTargetGetaway = false;

    this.escapeStage = ch5CockpitStart ? 'takeoff' : startBesideCar ? 'onFoot' : 'market';
    this.totalDistanceM = 0;
    this.onFootCaptureTimer = 0;
    this.tookAirFireHit = false;
    this.enemyAirHitCount = 0;
    this.wasAirborneThisFlight = false;
    this.wasOnDestinationRunway = false;
    this.dornierEscapeMode = ch5CockpitStart;

    const careerEvLv = this.gameMode === 'career' && this.playerRole === 'driver' ? this.careerLevel : 5;
    this.hasDeliveryReceipt = careerEvLv >= 2;
    this.receiptSubmitted = careerEvLv >= 3;
    this.duplicateConfirmed = careerEvLv >= 3;
    this.hasLedger = true;
    this.witnessRendezvousConfirmed = careerEvLv >= 4;
    this.witnessAuthenticated = false;
    this.stripConfirmedByPlayer = false;
    this.policeObjectiveStage = 'stopVerify';
    this.shieldAbsorbedAirHit = false;
    this.heavyCollisionAfterLanding = false;
    this.waitingForPartnerCheckpoint = false;
    this.ch4BoardingHintSent = false;
    this.ch1Beat = 'leaveGarage';
    this.ch1RouteChoice = null;
    this.anprScanOverlayTimer = 0;
    this.anprScanOverlayPayload = null;
    this.storyChoices = [];
    this.kachingweTrust = 0;
    this.joeTrust = 0;
    this.roadblockTelegraphTimer = 0;
    this.slowMoTimer = 0;
    this.spotlightLocked = false;
    this.spotlightAlertCooldown = 0;
    this.pitCalloutCooldown = 0;
    this.takedownCount = 0;
    for (const p of this.policeActors) p.spinVel = 0;
    for (const d of this.directorateActors) d.spinVel = 0;
    this.nearMissFovPulseTimer = 0;
    this.pickupToast = null;
    this.pickupToastTimer = 0;
    this.gripAlertEn = null;
    this.gripAlertNy = null;
    this.gripAlertTimer = 0;
    this.mercyCalloutEn = null;
    this.mercyCalloutNy = null;
    this.mercyCalloutCooldown = 0;
    this.mercyCalloutTimer = 0;
    this.lastMercyCalloutText = '';
    this.flapsDeployed = false;
    this.gearDown = true;
    this.gearManualOverride = null;
    this.outfitSwappedCount = 0;
    this.outfitSwapCooldown = 0;
    this.oneTimeHintId = null;
    this.oneTimeHintEn = null;
    this.oneTimeHintNy = null;
    this.oneTimeHintTimer = 0;
    this.currentSurfaceType = 'tarmac';
    if (this.escapeRouteLine) this.escapeRouteLine.visible = false;
    if (this.approachGateGroup) this.approachGateGroup.visible = ch5CockpitStart;

    this.selectedLandingSite = 'lakeside';
    this.flightShieldActive = false;
    this.flightShieldState = 'none';
    this.flightRingStreak = 0;
    this.unshieldedAirHits = 0;
    this.airAttackPhase = 'cooldown';
    this.airAttackTimer = 4.2;
    this.airAttackAlternator = 0;
    this.mgBurstWarning = false;
    this.samWarningActive = false;
    this.samCountdownSec = 0;
    this.samDangerX = null;
    this.samDangerZ = null;
    this.samTickSecondLast = 99;
    this.goAroundRecommended = false;
    this.airborneAttackSuppressed = false;
    this.lastTouchdownVertVel = 0;
    this.lastTouchdownSpeedKmh = 0;
    this.controlledTouchdownAchieved = false;
    this.groundResponseTimerSec = null;
    this.groundResponseActive = false;
    this.getawayCarRevealed = false;
    this.inGetawayCar = false;
    this.coopPartnerInGetawayCar = false;
    this.getawayCollisions = 0;
    this.getawayObstacleCooldown = 0;

    this.coopBoardedLocal = false;
    this.coopLocalArrived = false;
    this.coopPartnerArrived = false;

    this.gazellePos = { x: LANDMARKS.gazellePad.x, y: 0, z: LANDMARKS.gazellePad.z, h: 0.25 };
    this.pumaPos = { x: LANDMARKS.pumaPad.x, y: 0, z: LANDMARKS.pumaPad.z, h: -0.25 };
    this.dornierPos = {
      x: LANDMARKS.dornierPad.x,
      y: 0,
      z: LANDMARKS.dornierPad.z,
      h: LANDMARKS.dornierPad.heading,
    };

    for (const kind of AIRCRAFT_KIND_ORDER) {
      const spot = AIRCRAFT_PARKING_SPOTS[kind];
      this.aircraftPositions[kind] = { x: spot.x, y: 0, z: spot.z, h: spot.heading };
      const fs = createInitialFlightState(spot.x, 0, spot.z, spot.heading);
      if (kind === 'puma') fs.cargoLoadKg = 1800;
      this.flightStates[kind] = fs;
      const extraRig = this.extraAircraftRigs.get(kind);
      if (extraRig) {
        extraRig.root.position.set(spot.x, 0, spot.z);
        extraRig.root.rotation.set(0, spot.heading, 0);
        extraRig.bodyTilt.rotation.set(0, 0, 0);
        extraRig.shieldBubble.visible = false;
        if (extraRig.aileronL) extraRig.aileronL.rotation.x = 0;
        if (extraRig.aileronR) extraRig.aileronR.rotation.x = 0;
        if (extraRig.elevator) extraRig.elevator.rotation.x = 0;
        if (extraRig.rudder) extraRig.rudder.rotation.y = 0;
      }
    }

    this.gazelleRig.root.position.set(this.gazellePos.x, 0, this.gazellePos.z);
    this.gazelleRig.root.rotation.set(0, this.gazellePos.h, 0);
    this.gazelleRig.bodyTilt.rotation.set(0, 0, 0);
    this.gazelleRig.cabinDoorPivot.rotation.y = 0;
    this.pumaRig.root.position.set(this.pumaPos.x, 0, this.pumaPos.z);
    this.pumaRig.root.rotation.set(0, this.pumaPos.h, 0);
    this.pumaRig.bodyTilt.rotation.set(0, 0, 0);
    this.pumaRig.cabinDoorPivot.rotation.y = 0;
    this.pumaRig.cargoCrateGroup.visible = true;
    this.dornierRig.root.position.set(this.dornierPos.x, 0, this.dornierPos.z);
    this.dornierRig.root.rotation.set(0, this.dornierPos.h, 0);
    this.dornierRig.bodyTilt.rotation.set(0, 0, 0);
    this.dornierRig.gearGroup.position.y = 0;
    this.dornierRig.cabinDoorPivot.rotation.y = 0;
    this.dornierRig.shieldBubble.visible = false;
    this.dornierRig.aileronL.rotation.x = 0;
    this.dornierRig.aileronR.rotation.x = 0;
    this.dornierRig.elevator.rotation.x = 0;
    this.dornierRig.rudder.rotation.y = 0;

    this.getawayCarRig.root.visible = false;
    this.getawayCarRig.driverDoorPivot.rotation.y = 0;
    this.getawayCarRig.passengerDoorPivot.rotation.y = 0;
    this.getawayBeacon.visible = false;
    this.getawayObstacleMesh.visible = false;
    this.checkpointArchMesh.visible = false;
    this.samDangerMesh.visible = false;

    // Hide all role-owned vehicles first, then activate the chosen role rig
    this.playerCar.root.visible = false;
    this.playerTruck.root.visible = false;
    this.playerPoliceRig.root.visible = false;
    this.playerPoliceHoverRig.root.visible = false;
    for (const dr of Object.values(this.playerDirectorateRigs)) dr.root.visible = false;
    this.playerDirectorateHoverRig.root.visible = false;
    this.playerChar.root.visible = false;
    this.policeOfficerChar.root.visible = false;
    this.directorateOfficerChar.root.visible = false;

    const hoverRig = this.getActiveHoverBikeRig();
    const activeRig = this.getActiveGroundRig();
    if (hoverRig) {
      hoverRig.root.visible = true;
      hoverRig.root.position.set(this.parkedCarX, this.parkedCarY, this.parkedCarZ);
      hoverRig.root.rotation.set(0, this.parkedCarHeading, 0);
      hoverRig.chassisTilt.rotation.set(0, 0, 0);
    } else {
      activeRig.root.visible = true;
      activeRig.root.position.set(this.parkedCarX, this.parkedCarY, this.parkedCarZ);
      activeRig.root.rotation.set(0, this.parkedCarHeading, 0);
      activeRig.driverDoorPivot.rotation.y = 0;
    }
    this.playerCar.passengerDoorPivot.rotation.y = 0;
    for (const f of this.playerCar.boostFlames) f.visible = false;
    for (const f of this.playerTruck.boostFlames) f.visible = false;

    const activeChar = this.getActiveCharRig();
    if (ch5CockpitStart) {
      this.dornierRig.pilotSeatMount.add(activeChar.root);
      activeChar.root.position.set(0, 0, 0);
      activeChar.root.rotation.set(0, 0, 0);
      activeChar.root.visible = true;
      posePlayerCharacter(activeChar, 'sit', 0, 0, false);
      const backX = Math.sin(this.playerHeading) * 24;
      const backZ = Math.cos(this.playerHeading) * 24;
      this.camera.position.set(this.playerX + backX, 9.5, this.playerZ + backZ);
      this.currentTelemetryCameraLook.set(
        this.playerX - Math.sin(this.playerHeading) * 16,
        1.5,
        this.playerZ - Math.cos(this.playerHeading) * 16,
      );
      this.camera.lookAt(this.currentTelemetryCameraLook);
    } else if (startBesideCar) {
      this.scene.add(activeChar.root);
      activeChar.root.position.set(this.playerX, this.playerY, this.playerZ);
      activeChar.root.rotation.set(0, this.playerHeading, 0);
      activeChar.root.visible = true;
      posePlayerCharacter(activeChar, 'stand', 0, 0, false);
    } else if (hoverRig) {
      // Hover bike has its own integrated helmeted rider inside chassisTilt
      activeChar.root.visible = false;
      hoverRig.rider.root.visible = true;
    } else {
      const mySeat =
        this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner() && 'passengerSeatMount' in activeRig
          ? activeRig.passengerSeatMount
          : activeRig.seatMount;
      mySeat.add(activeChar.root);
      activeChar.root.position.set(0, 0, 0);
      activeChar.root.rotation.set(0, 0, 0);
      activeChar.root.visible = true;
      posePlayerCharacter(activeChar, 'sit', 0, 0, false);
    }

    // Reset 4 usable Spare Cars along the route
    const showSpares = this.playerRole === 'driver' && this.coopModeKind !== 'coopConvoy';
    for (const sc of this.spareCarActors) {
      sc.taken = false;
      sc.rig.root.visible = showSpares;
      sc.ring.visible = false;
      const sy = groundHeightAt(sc.def.x, sc.def.z);
      sc.rig.root.position.set(sc.def.x, sy, sc.def.z);
      sc.rig.root.rotation.set(0, sc.def.heading, 0);
      sc.rig.driverDoorPivot.rotation.y = 0;
    }

    // Reset Police & Directorate On-Foot Chasers & Capture Zone Ring
    for (const fc of this.policeFootChasers) {
      fc.active = false;
      fc.sourceIndex = undefined;
      fc.rig.root.visible = false;
      fc.prevX = fc.x;
      fc.prevZ = fc.z;
      fc.prevHeading = fc.heading;
      fc.walkPhase = 0;
      fc.pulseAccum = 0;
    }
    for (const fc of this.directorateFootChasers) {
      fc.active = false;
      fc.sourceIndex = undefined;
      fc.rig.root.visible = false;
      fc.prevX = fc.x;
      fc.prevZ = fc.z;
      fc.prevHeading = fc.heading;
      fc.walkPhase = 0;
      fc.pulseAccum = 0;
    }
    this.footChaseSirenActive = false;
    this.containmentActive = false;
    this.containmentBoxedInTimer = 0;
    this.containmentIntersectionZ = null;
    this.containmentCalloutCooldown = 0;
    this.captureZoneRing.visible = false;

    // Solo AI Suspect & Civilian Decoy Sedans for Police / Directorate roles
    const useAiSuspect = this.playerRole !== 'driver' && this.coopModeKind !== 'onlinePursuit';
    this.aiSuspect = {
      x: roadCenterX(352) - 3.5,
      z: 352,
      heading: 0,
      speed: 20,
      active: useAiSuspect,
      pulledOver: false,
      stoppedCleanTimer: 0,
      onFoot: false,
      disabled: false,
      airborne: false,
    };
    this.aiSuspectRig.visible = useAiSuspect;
    this.aiSuspectRig.position.set(this.aiSuspect.x, groundHeightAt(this.aiSuspect.x, this.aiSuspect.z), this.aiSuspect.z);
    this.aiSuspectChar.root.visible = false;

    const showDecoys = this.playerRole === 'directorate';
    for (const ds of this.decoySedans) {
      ds.dismissed = false;
      ds.mesh.visible = showDecoys;
      const baseX = ds.route === 'hills' ? hillsLoopX(ds.z) : roadCenterX(ds.z);
      ds.x = baseX + (ds.dir === -1 ? -3.5 : 3.5);
      ds.mesh.position.set(ds.x, groundHeightAt(ds.x, ds.z), ds.z);
      ds.mesh.rotation.y = ds.dir === -1 ? 0 : Math.PI;
    }

    // Remote online rigs
    this.remoteDriverCar.root.visible = false;
    this.remoteDriverChar.root.visible = false;
    this.remotePoliceRig.root.visible = false;
    this.remoteDirectorateRig.root.visible = false;

    // Partner rig visibility (Co-op Escape & Convoy)
    if (this.coopModeKind === 'coopEscape') {
      if (startBesideCar) {
        this.scene.add(this.partnerChar.root);
        const pSide = this.isCoopControlOwner() ? -2.25 : 2.25;
        this.partnerChar.root.position.set(this.parkedCarX + pSide, 0, this.parkedCarZ + 0.35);
        this.partnerChar.root.rotation.set(0, 0, 0);
        this.partnerChar.root.visible = true;
        posePlayerCharacter(this.partnerChar, 'stand', 0, 0, false);
      } else {
        const pSeat =
          this.isCoopControlOwner() && 'passengerSeatMount' in activeRig
            ? activeRig.passengerSeatMount
            : activeRig.seatMount;
        pSeat.add(this.partnerChar.root);
        this.partnerChar.root.position.set(0, 0, 0);
        this.partnerChar.root.rotation.set(0, 0, 0);
        this.partnerChar.root.visible = true;
        posePlayerCharacter(this.partnerChar, 'sit', 0, 0, false);
      }
      this.partnerCar.root.visible = false;
    } else if (this.coopModeKind === 'coopConvoy') {
      this.partnerCar.root.visible = true;
      this.partnerCar.passengerSeatMount.remove(this.partnerChar.root);
      this.partnerCar.seatMount.add(this.partnerChar.root);
      this.partnerChar.root.position.set(0, 0, 0);
      this.partnerChar.root.rotation.set(0, 0, 0);
      this.partnerChar.root.visible = true;
      posePlayerCharacter(this.partnerChar, 'sit', 0, 0, false);
    } else {
      this.partnerChar.root.visible = false;
      this.partnerCar.root.visible = false;
    }

    for (const p of this.pingPillars) p.visible = false;

    this.aircraftMarkerRing.visible = this.playerRole === 'driver';
    this.gunshipActive = false;
    this.gunshipRig.root.visible = false;
    this.shotWarningMesh.visible = false;

    this.pursuitLevel = 0;
    this.pursuitTimer = 0;
    this.pursuitEscapeProgress = 0;
    this.witnessReportPursuitTimer = 0;
    this.plateRecorded = false;
    this.plateAlertActive = false;
    this.plateAlertRemainingSec = 0;
    this.directorateScanTimer = 0;
    this.directorateScanningPlate = null;

    this.militaryPursuitActive = false;
    this.militaryEscapeProgress = 0;
    this.militaryEscapedReadyToLand = false;
    this.incomingShotTimer = 0;
    this.incomingFireWarning = false;

    this.roadblockActive = false;
    this.roadblockGroup.visible = false;
    this.roadblockBreached = false;
    this.roadblockStopTimer = 0;
    this.roadblockClearedBannerTimer = 0;

    this.pullOverGraceTimer = 0;
    this.pullOverReason = null;
    this.pullOverOriginX = 0;
    this.pullOverOriginZ = 0;
    this.sustainedSpeedingTimer = 0;

    this.offences = [];
    this.activeJob = null;
    this.jobStopIndex = 0;
    this.jobTimeRemainingSec = 0;
    this.cleanBonusMultiplier = 1.5;

    this.flightLessonActive = false;
    this.activeAirMission = ch5CockpitStart ? 'escapeLanding' : 'none';
    this.extendedPlayActive = false;
    this.clearSkyRings();
    if (ch5CockpitStart) {
      const corridorPts = [
        { x: 0, y: 20, z: -420, isShieldRoute: false },
        { x: 65, y: 30, z: -310, isShieldRoute: false },
        { x: LANDMARKS.lakeshoreStrip.x, y: 16, z: -285, isShieldRoute: false },
      ];
      const shieldPts = FLIGHT_SHIELD_RINGS.map((pt) => ({ ...pt, isShieldRoute: true }));
      this.spawnSkyRings([...corridorPts, ...shieldPts], 0x38bdf8);
    }

    // Reset Driving Rings (visible only to Driver role), Upgrades, Rocket Flight & Active Pursuit Cap
    this.collectedRingIds.clear();
    this.ringPoints = 0;
    this.ringCombo = 0;
    this.ringBestCombo = 0;
    this.bonusBranchUnlocked = false;
    this.ringsEarnedBySlot = { 1: 0, 2: 0, 3: 0 };
    this.lastRepairRingMilestone = 0;
    this.ringSpeedUpgradePct = 0;
    this.ringMilestoneBanner = null;
    this.ringMilestoneBannerTimer = 0;
    this.rocketUnlocked = false;
    this.courierMasteryAwarded = false;
    this.playerVehicleDirt = 0;
    this.playerVehicleWetness = 0;
    this.rocketCharges = 0;
    this.rocketActive = false;
    this.rocketTimeLeftSec = 0;
    this.rocketVy = 0;
    this.rocketLandNowAlerted = false;
    if (this.playerCar.rocketPods) this.playerCar.rocketPods.visible = false;
    if (this.playerTruck.rocketPods) this.playerTruck.rocketPods.visible = false;
    this.activeSpeedingIncidentId = null;
    this.levelCheckpointWarnCooldown = 0;
    this.wildlifeSystem?.reroll();
    this.wildlifeSystem?.update(
      0.016,
      this.elapsed,
      this.playerX,
      this.playerZ,
      this.graphicsPreset,
      this.showcaseActive && this.showcaseVariant === 'before',
    );
    this.cityWorld?.rerollCapitalVendors();

    // Reset campaign run metrics, set pieces, mini-objectives, spike strips & ghost recording
    this.runElapsedSec = 0;
    this.runPursuitCount = 0;
    this.runNearMissCount = 0;
    this.runCanopyBreakCount = 0;
    this.runSpikeDodgeCount = 0;
    this.runSamDodgeCount = 0;
    this.runMaxSpeedKmh = 0;
    this.runRoadblockBayCleared = false;
    this.styleScore = 0;
    this.stylePendingPts = 0;
    this.styleMultiplier = 1;
    this.styleComboTimerSec = 0;
    this.styleLastTagEn = null;
    this.styleLastTagNy = null;
    this.styleLastTagTimer = 0;
    this.styleBankedToastEn = null;
    this.styleBankedToastTimer = 0;
    this.styleOncomingAccum = 0;
    this.styleDriftAccum = 0;
    this.nearMissCooldowns.clear();
    this.miniObjectiveStatus = 'active';
    this.miniObjectiveLabel =
      this.gameMode === 'career' && this.playerRole === 'driver'
        ? CAMPAIGN_CHAPTERS[this.careerLevel].miniObjectiveEn
        : '';
    this.miniObjectiveFaults = 0;
    this.setPieceBanner = null;
    this.setPieceBannerTimer = 0;
    this.triggeredSetPieces.clear();
    this.triggeredCheckpoints.clear();
    this.triggeredStoryBeats.clear();
    this.alertReasonBanner = null;
    this.alertReasonTimer = 0;
    this.recordedGhostSamples = [];
    this.ghostRecordAccum = 0;
    this.spikeCooldown = 4.0;
    this.heliSpotterActive = false;
    this.inCanopyCover = false;
    resetBeliefGrid32(this.beliefGrid);
    this.evidenceConf = createInitialEvidenceConfidence();
    this.awarenessState = 'unaware';
    this.beliefStepAccum = 0;
    this.beliefTopPeaks = [];
    this.evadedBannerTimer = 0;
    this.spotterBlockedByCover = false;
    this.activeUnitRoles = { chasers: 0, blockers: 0, spotters: 0 };
    this.usedVehicleSwapInRun = false;
    computeAdaptiveModifiers(this.adaptiveDiff);
    for (const sp of this.spikeStrips) {
      sp.active = false;
      sp.ttl = 0;
      sp.dodged = false;
      sp.mesh.visible = false;
    }
    for (const o of this.roadObstacles) {
      o.x = o.baseX;
      o.z = o.baseZ;
      o.y = groundHeightAt(o.baseX, o.baseZ);
      o.scattered = false;
      o.triggered = false;
      o.cooldown = 0;
      if (o.randomCrossing) {
        o.crossingState = undefined;
        o.mesh.visible = false;
      }
      o.mesh.position.set(o.x, o.y, o.z);
    }
    this.unexpectedCrossingTimer = 22;
    for (const ca of this.collectibleActors) {
      const has = this.collectedIds.has(ca.item.id);
      ca.collected = has;
      ca.mesh.visible = !has;
    }
    if (this.ghostCarRig) {
      this.ghostCarRig.visible =
        this.playbackGhostSamples.length > 1 && this.gameMode === 'career' && this.playerRole === 'driver';
    }
    if (this.ghostTrailLine) {
      this.ghostTrailLine.visible =
        this.playbackGhostSamples.length > 1 && this.gameMode === 'career' && this.playerRole === 'driver';
    }
    this.proximityRushIntensity = 0;
    this.camBankRoll = 0;
    this.recentNearMissTimestamps.length = 0;

    const lvl = this.gameMode === 'career' && this.playerRole === 'driver' ? LEVEL_DEFS[this.careerLevel] : LEVEL_DEFS[5];
    const hardBonus = this.hardMode ? 1 : 0;
    this.activePoliceLimit = Math.min(5, lvl.activePoliceCount + hardBonus);
    this.activeDirectorateLimit = Math.min(LANDMARKS.directorateZones.length, lvl.activeDirectorateCount + hardBonus);
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      p.curSpeed = p.speed;
      p.stunTimer = 0;
      p.hitCooldown = 0;
    }
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      d.curSpeed = d.speed;
      d.stunTimer = 0;
      d.hitCooldown = 0;
    }
    for (let i = 0; i < this.hoverBikeActors.length; i++) {
      const hb = this.hoverBikeActors[i];
      hb.curSpeed = hb.speed;
      hb.stunTimer = 0;
      hb.hitCooldown = 0;
    }
    this.rerollRandomChecksAndPatrols(true, 75);
    this.trafficActors.forEach((t, idx) => {
      t.prevX = t.x;
      t.prevZ = t.z;
      t.prevHeading = t.heading;
      t.speed = t.baseSpeed;
      t.curSpeed = t.baseSpeed;
      t.stunTimer = 0;
      t.hitCooldown = 0;
      t.laneSlot = (idx % 2) as 0 | 1;
    });
    this.businessPedRng = createSeededRng(2063 + this.careerLevel * 97);
    this.activeChaosEvents = [];
    this.seenCoopChaosIds.clear();
    this.lastPedSirenBroadcastSec = -10;
    this.lastPedCrashBroadcastSec = -10;
    for (const ped of this.pedestrians) {
      ped.stepAsideTimer = 0;
      if (ped.crosswalk) {
        ped.x = ped.baseX;
        ped.z = ped.baseZ;
      }
    }
    this.rebalanceBusinessPedestrians(true);
    if (lvl.checkpoint) {
      const cy = groundHeightAt(lvl.checkpoint.x, lvl.checkpoint.z);
      this.checkpointArchMesh.position.set(lvl.checkpoint.x, cy, lvl.checkpoint.z);
      this.checkpointArchMesh.rotation.set(0, 0, 0);
      this.checkpointArchMesh.visible = true;
    }

    for (const dr of this.drivingRings) {
      dr.collected = false;
      dr.missed = false;
      dr.rig.root.visible = this.playerRole === 'driver' && dr.def.type !== 'purple';
    }

    this.wobbleTimer = 0;
    this.reducedGripTimer = 0;
    this.steeringDamaged = false;
    this.steeringDamagePull = 0;
    this.steeringRecoveryTimer = 0;
    this.handlingStatus = 'none';
    this.handlingStatusTimer = 0;
    for (const o of this.roadObstacles) {
      o.x = o.def.x;
      o.z = o.def.z;
      o.y = groundHeightAt(o.x, o.z);
      o.heading = o.def.heading ?? roadTangentAngle(o.z);
      o.scattered = false;
      o.vx = 0;
      o.vy = 0;
      o.vz = 0;
      o.rotSpeed = 0;
      o.cooldown = 0;
      if (o.randomCrossing) {
        o.crossingState = undefined;
        o.mesh.visible = false;
      }
      o.mesh.position.set(o.x, o.y, o.z);
      o.mesh.rotation.set(0, o.heading, 0);
    }
    this.unexpectedCrossingTimer = 22;

    this.weatherController.reset('clear', 'day');
    this.setAtmosphere('clear', 'day');

    this.jobBeacon.visible = true;
    if (this.gameMode === 'career' && this.careerLevel === 1 && this.playerRole === 'driver') {
      this.jobBeacon.position.set(
        DRIVER_HOME.carBay.x,
        groundHeightAt(DRIVER_HOME.carBay.x, DRIVER_HOME.carBay.z),
        DRIVER_HOME.carBay.z,
      );
      this.checkpointArchMesh.position.set(
        CH1_LOCATIONS.northGarageReturn.x,
        groundHeightAt(CH1_LOCATIONS.northGarageReturn.x, CH1_LOCATIONS.northGarageReturn.z),
        CH1_LOCATIONS.northGarageReturn.z,
      );
      this.checkpointArchMesh.rotation.set(0, 0, 0);
      this.checkpointArchMesh.visible = false;
    } else {
      this.jobBeacon.position.set(LANDMARKS.marketDepot.x, 0, LANDMARKS.marketDepot.z);
    }

    this.camera.position.set(this.playerX, 8, this.playerZ + 14);
    this.currentTelemetryCameraLook.set(this.playerX, 1.5, this.playerZ - 10);
  }

  private getActiveDriverUniqueRings(): number {
    if (this.coopModeKind === 'coopEscape') {
      return this.ringsEarnedBySlot[this.coopDriverPilotSlot];
    }
    return this.collectedRingIds.size;
  }

  private computeFineBreakdown(surrendered: boolean): FineBreakdown {
    const uniqueRings = this.getActiveDriverUniqueRings();
    const driverSlot = this.coopModeKind ? this.coopDriverPilotSlot : null;
    return calculateFineBreakdown(this.offences, surrendered, uniqueRings, driverSlot);
  }

  public triggerPullOver(): boolean {
    if (
      (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') ||
      (this.pursuitLevel === 0 && !this.plateAlertActive && this.pullOverGraceTimer <= 0) ||
      this.coopModeKind !== null
    ) {
      return false;
    }
    this.pullOverGraceTimer = 0;
    this.pullOverReason = null;
    this.sustainedSpeedingTimer = 0;
    this.playerSpeed = 0;
    this.paused = true;
    soundEngine.silenceContinuous();
    if (this.offences.length === 0) {
      this.recordOffence('speeding', 250, 'M1 Patrol Check', false);
    }
    this.callbacks.onCaughtOrPullOver([...this.offences], true, this.computeFineBreakdown(true));
    return true;
  }

  public resolveFineAndResume(paidAmount: number): void {
    this.cash = Math.max(0, this.cash - paidAmount);
    this.ambushSystem?.ledger.payFines(
      paidAmount,
      'Paid traffic fine modal',
      this.ambushSystem.clock.getElapsedSec(),
    );
    this.persistAmbushAtCheckpoint();
    this.gameMode = 'freeRoam';
    this.offences = [];
    this.pursuitLevel = 0;
    this.pursuitTimer = 0;
    this.pursuitEscapeProgress = 0;
    this.plateRecorded = false;
    this.plateAlertActive = false;
    this.plateAlertRemainingSec = 0;
    this.directorateScanTimer = 0;
    this.directorateScanningPlate = null;
    this.roadblockActive = false;
    this.roadblockGroup.visible = false;
    this.paused = false;
    if (this.tutorialStep === 1) this.tutorialStep = 2;
    soundEngine.playChime('success');
    this.emitRadio(
      'MPS 990 Control',
      'Mobile money receipt verified. Fine settled — returning to Free Roam on the left.',
      'Risiti yatsimikiziridwa. Mlandu wachotsedwa — bwererani ku Ulendo Waufulu.',
      'info',
    );
    this.emitTelemetry();
  }

  public startEmergencyFineJob(): void {
    this.pursuitLevel = 0;
    this.roadblockActive = false;
    this.roadblockGroup.visible = false;
    this.paused = false;
    this.assignJob(FINE_RECOVERY_JOB);
  }

  public startMissionById(id: string): void {
    const found = SIGNATURE_MISSIONS.find((m) => m.id === id);
    if (found) this.assignJob(found);
  }

  public startNextDrivingJob(): void {
    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') return;
    const job = SIGNATURE_MISSIONS[this.nextJobIndex % SIGNATURE_MISSIONS.length];
    this.nextJobIndex++;
    this.assignJob(job);
  }

  private assignJob(job: DrivingJob): void {
    this.activeJob = job;
    this.jobStopIndex = 0;
    this.jobTimeRemainingSec = job.timeLimitSec;
    this.cargoIntegrity = 100;

    if (job.requiredWeather) this.weather = job.requiredWeather;
    if (job.requiredTime) {
      this.timeOfDay = job.requiredTime;
      this.trafficDensityManager.syncToTimeOfDay(job.requiredTime);
    }
    if (job.requiredWeather || job.requiredTime) this.applyAtmosphere();

    const first = job.stops[0];
    this.jobBeacon.visible = true;
    this.jobBeacon.position.set(first.x, groundHeightAt(first.x, first.z), first.z);
    soundEngine.playChime('radio');
    if (job.id === 'mission_ridge_clearance') {
      this.emitRadio(
        'Auntie Mercy',
        'Ridge Clearance is live. The cloned-plate network is using this highland camp as a logistics node. Fly the Gazelle from Chisamba, identify the HQ, fuel yard and aircraft pad, then extract at the Highland Strip. Keep moving and watch your remaining time.',
        'Ntchito ya Ridge Clearance yayamba. Gwiritsani ntchito Gazelle kuchokera ku Chisamba, pezani likulu, malo amafuta ndi bwalo la ndege, kenako mubwerere ku Highland Strip.',
        'alert',
      );
    } else {
      this.emitRadio(
        'Malawi Dispatch',
        `${job.titleEn}: Head to ${first.label}.`,
        `${job.titleNy}: Pitani ku ${first.label}.`,
        'info',
      );
    }
    this.emitTelemetry();
  }

  private getSuspectWorldState(): {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    onFoot: boolean;
    disabled: boolean;
    airborne: boolean;
  } | null {
    if (this.coopModeKind === 'onlinePursuit') {
      const drv = this.onlineRemotePlayers.find((p) => p.role === 'driver' && p.connected);
      if (!drv) return null;
      return {
        x: drv.x,
        y: drv.y,
        z: drv.z,
        heading: drv.heading,
        speed: drv.speed,
        onFoot: drv.vehicleMode === 'onFoot',
        disabled: Boolean(drv.vehicleDisabled),
        airborne: drv.vehicleMode === 'dornier228' && drv.y > 4.5,
      };
    }
    if (this.aiSuspect.active) {
      return {
        x: this.aiSuspect.x,
        y: groundHeightAt(this.aiSuspect.x, this.aiSuspect.z),
        z: this.aiSuspect.z,
        heading: this.aiSuspect.heading,
        speed: this.aiSuspect.speed,
        onFoot: this.aiSuspect.onFoot,
        disabled: this.aiSuspect.disabled,
        airborne: this.aiSuspect.airborne,
      };
    }
    return null;
  }

  public dispatchPoliceOperation(operationTitle: string, objective?: { x: number; z: number }): void {
    if (this.playerRole !== 'police' || this.paused) return;
    const suspect = this.getSuspectWorldState();
    this.policeObjectiveTarget = {
      x: objective?.x ?? suspect?.x ?? this.playerX,
      z: objective?.z ?? suspect?.z ?? this.playerZ,
      title: operationTitle.slice(0, 72),
    };
    const safeTitle = operationTitle.slice(0, 72);
    this.emitRadio(
      'MPS 990 Dispatch',
      `Unit 990 dispatched: ${safeTitle}. Follow the objective marker and maintain safe road speed.`,
      `Apolisi 990 atumizidwa: ${safeTitle}. Tsatirani chizindikiro cha ntchito ndipo yendetsani mosamala.`,
      'info',
    );
    this.emitTelemetry();
  }

  public clearPoliceObjective(): void {
    this.policeObjectiveTarget = null;
    this.emitTelemetry();
  }

  public triggerPolicePullOver(): boolean {
    if (this.playerRole !== 'police' || this.paused) return false;
    const sus = this.getSuspectWorldState();
    if (!sus || sus.airborne) return false;
    const dist = Math.hypot(sus.x - this.playerX, sus.z - this.playerZ);
    if (dist > 48) {
      this.emitRadio(
        'MPS 990 Siren',
        `Close within 48m of ${WANTED_PLATE} before ordering pull-over (${Math.round(dist)}m away).`,
        `Yandikirani pansi pa 48m kwa ${WANTED_PLATE} musanalamule kuima.`,
        'warning',
      );
      return false;
    }
    this.policePullOverSent = true;
    soundEngine.playChime('warning');
    this.emitRadio(
      'MPS 990 Loudhailer',
      `Pull-over order issued to ${WANTED_PLATE}! Box them in (< 26m) or exit on foot [E] to capture!`,
      `Lamulo la kuima laperekedwa kwa ${WANTED_PLATE}!`,
      'info',
    );
    if (this.aiSuspect.active && dist <= 28) {
      this.aiSuspect.pulledOver = true;
    }
    this.emitTelemetry();
    return true;
  }

  public attemptSuspectCapture(): boolean {
    if (this.playerRole !== 'police' || this.vehicleMode !== 'onFoot' || this.paused) return false;
    const sus = this.getSuspectWorldState();
    if (!sus || sus.airborne) return false;
    const dist = Math.hypot(sus.x - this.playerX, sus.z - this.playerZ);
    if (dist > 5.2) return false;
    this.captureAttempting = true;
    this.localCaptureProgress = Math.min(100, this.localCaptureProgress + 24);
    soundEngine.playCaptureAttempt();
    if (this.localCaptureProgress >= 100) {
      this.winAsLaw('captured', 'policeOnFoot');
    }
    this.emitTelemetry();
    return true;
  }

  public confirmScanPlate(): boolean {
    if (this.playerRole !== 'directorate' || this.paused || !this.scanTargetPlate || this.scanProgressPct < 35) {
      return false;
    }
    if (this.scanTargetIsSuspect) {
      this.plateConfirmed = true;
      this.directorateScore += 500;
      soundEngine.playPlateScan(true);
      this.emitRadio(
        `Patrol ${this.directorateFleetId}`,
        `CONFIRMED WANTED PLATE ${WANTED_PLATE} (+500 pts)! Press [P] to send Police Handoff Ping!`,
        `Nambala ${WANTED_PLATE} YATSIMIKIZIRIDWA (+500 pts)! Dinikizani [P] kutumiza Police Handoff!`,
        'info',
      );
      this.emitTelemetry();
      return true;
    }

    // Wrong civilian decoy confirmation penalty
    this.directorateScore = Math.max(0, this.directorateScore - 200);
    this.wrongConfirmCount++;
    soundEngine.playPlateScan(false);
    const badPlate = this.scanTargetPlate;
    const decoy = this.decoySedans.find((d) => d.plate === badPlate);
    if (decoy) decoy.dismissed = true;
    this.scanTargetPlate = null;
    this.scanProgressPct = 0;

    if (this.wrongConfirmCount >= 3) {
      this.endRunWithResult('directorateMisidentified');
      return false;
    }

    this.emitRadio(
      `Patrol ${this.directorateFleetId}`,
      `Misidentified civilian ${badPlate} (-200 pts, ${3 - this.wrongConfirmCount} warnings left). Look for ${WANTED_PLATE}!`,
      `Mwalakwitsa ${badPlate} (-200 pts). Yang'anani ${WANTED_PLATE}!`,
      'warning',
    );
    this.emitTelemetry();
    return true;
  }

  public dismissScanPlate(): boolean {
    if (this.playerRole !== 'directorate' || this.paused || !this.scanTargetPlate) return false;
    const plate = this.scanTargetPlate;
    if (!this.scanTargetIsSuspect) {
      this.directorateScore += 100;
      const decoy = this.decoySedans.find((d) => d.plate === plate);
      if (decoy) decoy.dismissed = true;
      soundEngine.playChime('radio');
      this.emitRadio(
        `Patrol ${this.directorateFleetId}`,
        `Cleared civilian ${plate} (+100 pts). Continuing ANPR sweep for ${WANTED_PLATE}.`,
        `Civilian ${plate} yachotsedwa (+100 pts).`,
        'info',
      );
    } else {
      this.directorateScore = Math.max(0, this.directorateScore - 50);
      soundEngine.playPlateScan(false);
      this.emitRadio(
        `Patrol ${this.directorateFleetId}`,
        `Warning: ${plate} IS the wanted suspect — confirm with [V]!`,
        `Chenjezo: ${plate} ndi galimoto yofunidwa — tsimikizirani ndi [V]!`,
        'warning',
      );
    }
    this.scanTargetPlate = null;
    this.scanProgressPct = 0;
    this.emitTelemetry();
    return true;
  }

  public sendPoliceHandoffPing(): { x: number; z: number } | null {
    if (this.playerRole !== 'directorate' || !this.plateConfirmed || this.paused) return null;
    const sus = this.getSuspectWorldState();
    const target = sus ? { x: sus.x, z: sus.z } : { x: this.playerX, z: this.playerZ - 60 };
    this.handoffSent = true;
    soundEngine.playHandoffPing();
    this.emitRadio(
      `Patrol ${this.directorateFleetId}`,
      this.coopModeKind === 'onlinePursuit'
        ? `Police Handoff transmitted for ${WANTED_PLATE}! MPS 990 vectored to intercept.`
        : `Police Handoff transmitted! MPS 990 rapid units closing in on ${WANTED_PLATE}.`,
      `Police Handoff yatumizidwa! Apolisi 990 akubwera kugwira ${WANTED_PLATE}.`,
      'alert',
    );
    if (this.coopModeKind !== 'onlinePursuit') {
      this.handoffInterceptTimer = 3.2;
    }
    this.emitTelemetry();
    return target;
  }

  private respawnFreeRoamSuspect(escaped: boolean): void {
    this.aiSuspect = {
      x: roadCenterX(352) - 3.5,
      z: 352,
      heading: 0,
      speed: 20,
      active: true,
      pulledOver: false,
      stoppedCleanTimer: 0,
      onFoot: false,
      disabled: false,
      airborne: false,
    };
    this.aiSuspectRig.visible = true;
    this.aiSuspectRig.position.set(
      this.aiSuspect.x,
      groundHeightAt(this.aiSuspect.x, this.aiSuspect.z),
      this.aiSuspect.z,
    );
    this.aiSuspectChar.root.visible = false;
    this.policePullOverSent = false;
    this.handoffSent = false;
    this.handoffInterceptTimer = 0;
    this.localCaptureProgress = 0;
    this.captureAttempting = false;
    this.captureZoneRing.visible = false;
    if (this.playerRole === 'directorate') {
      for (const ds of this.decoySedans) {
        ds.dismissed = false;
        ds.mesh.visible = true;
      }
    }
    this.emitRadio(
      this.playerRole === 'police' ? 'MPS 990 Dispatch' : `Road Traffic ${this.directorateFleetId}`,
      escaped
        ? `Target slipped past Chisamba! Fresh Free Roam APB dispatched on M1 (${WANTED_PLATE}).`
        : `Free Roam Patrol shift cleared! Fresh M1 APB active for ${WANTED_PLATE}.`,
      escaped
        ? `Wothawayo wadutsa Chisamba! Ulendo watsopano pa M1 wayamba (${WANTED_PLATE}).`
        : `Mwapambana! Ulendo watsopano pa M1 wayamba (${WANTED_PLATE}).`,
      escaped ? 'warning' : 'info',
    );
  }

  private winAsLaw(reason: 'captured' | 'stoppedClean', captureMethod: string): void {
    soundEngine.playChime('success');

    const cleanBonus = this.playerRole === 'police' && this.policeCollisions === 0 ? 15000 : 0;
    const dirBonus = this.playerRole === 'directorate' ? Math.max(0, this.directorateScore * 20) : 0;
    const reward = 35000 + cleanBonus + dirBonus;
    this.cash += reward;

    if (this.gameMode === 'freeRoam' && !this.coopModeKind) {
      this.policeCollisions = 0;
      this.plateConfirmed = false;
      this.respawnFreeRoamSuspect(false);
      this.emitTelemetry();
      return;
    }

    this.paused = true;
    soundEngine.silenceContinuous();

    const uniqueRings = this.collectedRingIds.size;
    const fineDiscountPct = Math.min(50, Math.floor(uniqueRings / 3) * 5);
    const details: RunResultDetails = {
      reason,
      stageReached: this.escapeStage,
      distanceM: Math.round(this.totalDistanceM),
      enemyHits: this.enemyAirHitCount,
      ringScore: this.ringPoints,
      uniqueRings,
      bestRingCombo: this.ringBestCombo,
      fineDiscountPct,
      winnerFaction: 'law',
      playerRole: this.playerRole,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      offenceCount: this.offences.length,
      cleanStopBonus: cleanBonus,
      directorateScore: this.directorateScore,
      captureMethod,
    };

    if (this.coopModeKind && this.callbacks.onCoopOutcomeReport) {
      this.emitCoopOutcomeReport({
        status: 'victory',
        winnerFaction: 'law',
        reason,
        stageReached: this.escapeStage,
        distanceM: Math.round(this.totalDistanceM),
        enemyHits: this.enemyAirHitCount,
        driverRingScore: this.ringPoints,
        driverUniqueRings: uniqueRings,
        captureMethod,
      });
    }
    this.callbacks.onGameOver(reason, details);
  }

  /**
   * [E] Context action: Exit stopped car/truck -> On Foot, Enter Car, Swap Spare Car, Capture Suspect, or Board Aircraft!
   */
  public exitOrEnterVehicle(): void {
    if (this.transitionKind !== 'none' || this.paused) return;
    if (this.ridgeState.active && this.ridgeState.phase !== 'debrief') {
      this.emitRadio(
        'Mercy',
        'Cannot bail out mid-operation — finish targets or use Abort in Pause.',
        'Simungatuluke pakati pa ntchito — malizani kapena siyani mu Pause.',
        'warning',
      );
      return;
    }

    const charRig = this.getActiveCharRig();
    const activeRig = this.getActiveGroundRig();

    const hoverRig = this.getActiveHoverBikeRig();

    if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
      const speedKmh = Math.abs(this.playerSpeed) * 3.6;
      const limit = this.currentCarDisabled ? 22 : 14;
      if (speedKmh > limit) {
        this.emitRadio(
          'Driver Alert',
          'Slow down to a stop (< 14 km/h) before opening the door to exit!',
          'Chepetsani liwiro musanatsegule chitseko kuti mutuluke!',
          'warning',
        );
        return;
      }

      this.playerSpeed = 0;
      this.boosting = false;
      this.parkedCarX = this.playerX;
      this.parkedCarY = this.playerY;
      this.parkedCarZ = this.playerZ;
      this.parkedCarHeading = this.playerHeading;
      this.clearAllInputs();

      const worldPos = new THREE.Vector3();
      if (hoverRig) {
        hoverRig.rider.root.visible = false;
        worldPos.set(this.parkedCarX, this.parkedCarY + 0.72, this.parkedCarZ);
        this.scene.add(charRig.root);
        charRig.root.position.copy(worldPos);
        charRig.root.rotation.set(0, this.playerHeading, 0);
        charRig.root.visible = true;
      } else {
        charRig.root.getWorldPosition(worldPos);
        this.scene.add(charRig.root);
        charRig.root.position.copy(worldPos);
        charRig.root.rotation.set(0, this.playerHeading, 0);
      }

      // Step out to driver's right (or passenger's left if co-op passenger!) with static collider & water checks
      const isDriverSide = this.coopModeKind !== 'coopEscape' || this.isCoopControlOwner();
      const sideSign: 1 | -1 = isDriverSide ? 1 : -1;
      const safeExit = findSafeExitPosition(
        this.parkedCarX,
        this.parkedCarZ,
        this.playerHeading,
        sideSign,
        hoverRig ? 1.45 : 1.9,
        0.45,
        this.showcaseActive && this.showcaseVariant === 'before' ? [] : this.staticColliders,
        groundHeightAt,
      );

      this.transitionKind = 'exitingCar';
      this.transitionTimer = 0;
      this.transitionDuration = hoverRig ? 0.55 : 0.8;
      this.transitionStartPos.copy(worldPos);
      this.transitionEndPos.set(safeExit.x, this.marketPavementFloorY(safeExit.x, safeExit.z), safeExit.z);
      soundEngine.playChime('radio');
      this.emitTelemetry();
      return;
    }

    // Universal Aircraft Exit (all 14 planes & helicopters): grounded + stopped + engine off + props/rotors stopped!
    if (isAirVehicleMode(this.vehicleMode)) {
      const kind = this.vehicleMode;
      const groundY = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
      const speedKmh = Math.abs(this.playerSpeed) * 3.6;

      if (this.playerY > groundY + 0.55 || speedKmh > 6) {
        this.emitRadio(
          'Flight Safety',
          'Land and brake/settle to a complete stop before shutting down and exiting!',
          'Terani ndikuyimitsa ndege kaye musanatuluke!',
          'warning',
        );
        return;
      }
      if (this.aircraftEngineState[kind] !== 'off' || this.aircraftEngineProgress[kind] > 0.02) {
        this.emitRadio(
          'Flight Safety',
          this.aircraftEngineState[kind] === 'running'
            ? 'Hold Shut Down Engine [F] until power cuts off and blades stop spinning!'
            : 'Wait for propellers/rotors to come to a full stop before exiting!',
          'Zimitsani injini ndikudikira kuti mapropela aime musanatuluke!',
          'warning',
        );
        return;
      }

      this.playerSpeed = 0;
      this.playerVertVel = 0;
      this.playerRoll = 0;
      this.playerPitch = 0;
      this.throttlePct = 0;
      this.manualThrottleTarget = null;
      this.manualCollectiveTarget = null;

      const fs = this.flightStates[kind];
      fs.x = this.playerX;
      fs.y = this.playerY;
      fs.z = this.playerZ;
      fs.heading = this.playerHeading;
      fs.vx = 0;
      fs.vy = 0;
      fs.vz = 0;
      fs.pitch = 0;
      fs.roll = 0;
      fs.pitchRate = 0;
      fs.rollRate = 0;
      fs.yawRate = 0;
      fs.throttlePct = 0;
      fs.collectivePct = 0;
      fs.airspeedMs = 0;
      fs.forwardSpeedMs = 0;
      fs.verticalSpeedMs = 0;
      fs.hoverDriftMs = 0;
      fs.stallRatio = 0;
      fs.stallWarning = false;
      fs.descentRateWarning = false;
      fs.grounded = true;

      // Save parked transform
      const savedPos = { x: this.playerX, y: this.playerY, z: this.playerZ, h: this.playerHeading };
      this.aircraftPositions[kind] = savedPos;
      if (kind === 'dornier228') this.dornierPos = { ...savedPos };
      else if (kind === 'gazelle') this.gazellePos = { ...savedPos };
      else if (kind === 'puma') this.pumaPos = { ...savedPos };

      // Clear any held flight controls before handing back on-foot controls
      this.clearAllInputs();

      const worldPos = new THREE.Vector3();
      this.playerChar.root.getWorldPosition(worldPos);
      this.scene.add(this.playerChar.root);
      this.playerChar.root.position.copy(worldPos);
      this.playerChar.root.rotation.set(0, this.playerHeading, 0);

      // Find unobstructed exit beside fuselage
      const sideDist = isFixedWingKind(kind) ? 3.4 : 2.8;
      const safeExit = findSafeExitPosition(
        this.playerX,
        this.playerZ,
        this.playerHeading,
        1,
        sideDist,
        0.45,
        this.showcaseActive && this.showcaseVariant === 'before' ? [] : this.staticColliders,
        groundHeightAt,
      );

      this.transitionKind = 'exitingAircraft';
      this.transitionTargetAircraft = kind;
      this.transitionTimer = 0;
      this.transitionDuration = 0.8;
      this.transitionStartPos.copy(worldPos);
      this.transitionEndPos.set(safeExit.x, Math.max(0, groundHeightAt(safeExit.x, safeExit.z)), safeExit.z);
      soundEngine.playChime('radio');
      this.emitTelemetry();
      return;
    }

    if (this.vehicleMode === 'onFoot') {
      // Police on-foot arrest / capture check first
      if (this.playerRole === 'police' && this.attemptSuspectCapture()) {
        return;
      }

      // Check boarding nearby Getaway Car (revealed after Dornier landing!)
      if (this.playerRole === 'driver' && this.getawayCarRevealed) {
        const site = LANDING_SITES[this.selectedLandingSite];
        if (Math.hypot(this.playerX - site.getawayCar.x, this.playerZ - site.getawayCar.z) < 6.8) {
          this.clearAllInputs();
          this.transitionKind = 'enteringCar';
          this.transitionTimer = 0;
          this.transitionDuration = 0.75;
          this.transitionTargetSpareId = null;
          this.transitionTargetGetaway = true;
          this.transitionStartPos.set(this.playerX, this.playerY, this.playerZ);
          const isDriverSide = this.coopModeKind !== 'coopEscape' || this.isCoopControlOwner();
          const seat = isDriverSide ? this.getawayCarRig.seatMount : this.getawayCarRig.passengerSeatMount;
          seat.getWorldPosition(this.transitionEndPos);
          soundEngine.playChime('success');
          this.emitTelemetry();
          return;
        }
      }

      // Driver aircraft boarding across all 14 Chisamba aircraft (allowed even if car was disabled!)
      if (this.playerRole === 'driver') {
        const target = this.findNearestBoardableAircraft();

        if (target) {
          if (
            target === 'dornier228' &&
            this.gameMode === 'career' &&
            this.careerLevel === 4 &&
            (this.pursuitLevel > 0 || this.plateAlertActive)
          ) {
            soundEngine.playChime('warning');
            this.emitRadio(
              'Chisamba Air Tower',
              'Clear active pursuit / plate alert before boarding the Dornier 228!',
              'Thawani apolisi / chenjezo la nambala musanakwere Dornier 228!',
              'warning',
            );
            return;
          }
          this.clearAllInputs();
          this.transitionKind = 'boardingAircraft';
          this.transitionTimer = 0;
          this.transitionDuration = 0.85;
          this.transitionTargetAircraft = target;
          this.transitionTargetGetaway = false;
          this.transitionStartPos.set(this.playerX, this.playerY, this.playerZ);

          const mount = this.getAircraftSeatMount(target);
          mount.getWorldPosition(this.transitionEndPos);
          soundEngine.playChime('success');
          this.emitTelemetry();
          return;
        }

        // Check nearby usable Spare Car (carries over pursuit, offences, rings, fine discount & boost!)
        if (this.coopModeKind !== 'coopConvoy') {
          let bestSpare: SpareCarActor | null = null;
          let bestDist = 6.5;
          for (const sc of this.spareCarActors) {
            if (sc.taken) continue;
            const d = Math.hypot(this.playerX - sc.def.x, this.playerZ - sc.def.z);
            if (d < bestDist) {
              bestDist = d;
              bestSpare = sc;
            }
          }
          if (bestSpare) {
            this.clearAllInputs();
            this.transitionKind = 'enteringCar';
            this.transitionTimer = 0;
            this.transitionDuration = 0.75;
            this.transitionTargetSpareId = bestSpare.def.id;
            this.transitionTargetGetaway = false;
            this.transitionStartPos.set(this.playerX, this.playerY, this.playerZ);
            bestSpare.rig.seatMount.getWorldPosition(this.transitionEndPos);
            soundEngine.playChime('radio');
            this.emitTelemetry();
            return;
          }
        }
      }

      // Otherwise check re-entering parked car
      if (!this.inGetawayCar && Math.hypot(this.playerX - this.parkedCarX, this.playerZ - this.parkedCarZ) < 6.5) {
        if (this.currentCarDisabled) {
          this.emitRadio(
            'Vehicle Disabled',
            'Your car is disabled! Sprint to a green-marked Spare Car or reach Chisamba Dornier 228 on foot.',
            'Galimoto yaonongeka! Pezani galimoto ina yobiriwira kapena Dornier 228.',
            'warning',
          );
          return;
        }
        this.clearAllInputs();
        this.transitionKind = 'enteringCar';
        this.transitionTimer = 0;
        this.transitionDuration = hoverRig ? 0.55 : 0.75;
        this.transitionTargetSpareId = null;
        this.transitionTargetGetaway = false;
        this.transitionStartPos.set(this.playerX, this.playerY, this.playerZ);
        if (hoverRig) {
          this.transitionEndPos.set(this.parkedCarX, this.parkedCarY + 0.72, this.parkedCarZ);
        } else {
          const seat =
            this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner() && 'passengerSeatMount' in activeRig
              ? activeRig.passengerSeatMount
              : activeRig.seatMount;
          seat.getWorldPosition(this.transitionEndPos);
        }
        soundEngine.playChime('radio');
        this.emitTelemetry();
      }
    }
  }

  private getAircraftRigAny(kind: AircraftKind): DornierRig | GazelleRig | PumaRig | GenericAircraftRig | undefined {
    if (kind === 'dornier228') return this.dornierRig;
    if (kind === 'gazelle') return this.gazelleRig;
    if (kind === 'puma') return this.pumaRig;
    return this.extraAircraftRigs.get(kind);
  }

  private getAircraftSeatMount(kind: AircraftKind): THREE.Group {
    if (kind === 'dornier228') {
      return this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner()
        ? this.dornierRig.copilotSeatMount
        : this.dornierRig.pilotSeatMount;
    }
    const rig = this.getAircraftRigAny(kind);
    return rig ? rig.pilotSeatMount : this.dornierRig.pilotSeatMount;
  }

  private findNearestBoardableAircraft(): AircraftKind | null {
    let best: AircraftKind | null = null;
    let bestDist = Infinity;
    for (const kind of AIRCRAFT_KIND_ORDER) {
      const pos = this.aircraftPositions[kind];
      const radius = AIRCRAFT_PARKING_SPOTS[kind].boardRadius;
      const d = Math.hypot(this.playerX - pos.x, this.playerZ - pos.z);
      if (d < radius && d < bestDist) {
        best = kind;
        bestDist = d;
      }
    }
    return best;
  }

  public quickBoardAircraft(kind: AircraftKind): void {
    if (this.paused || this.transitionKind !== 'none' || this.playerRole !== 'driver') return;
    if (
      kind === 'dornier228' &&
      this.gameMode === 'career' &&
      this.careerLevel === 4 &&
      (this.pursuitLevel > 0 || this.plateAlertActive)
    ) {
      soundEngine.playChime('warning');
      this.emitRadio(
        'Chisamba Air Tower',
        'Clear active pursuit / plate alert before boarding the Dornier 228!',
        'Thawani apolisi / chenjezo la nambala musanakwere Dornier 228!',
        'warning',
      );
      return;
    }
    if (isAirVehicleMode(this.vehicleMode)) {
      const curGroundY = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
      if (this.playerY > curGroundY + 0.65 || Math.abs(this.playerSpeed) * 3.6 > 10) {
        this.emitRadio(
          'Flight Safety',
          'Land and stop before switching to another aircraft in the fleet!',
          'Terani ndikuyimitsa kaye musanasinthe ndege!',
          'warning',
        );
        return;
      }
      const curKind = this.vehicleMode;
      if (this.aircraftEngineState[curKind] !== 'off') {
        this.aircraftEngineState[curKind] = 'off';
        this.aircraftEngineProgress[curKind] = 0;
      }
      const saved = { x: this.playerX, y: this.playerY, z: this.playerZ, h: this.playerHeading };
      this.aircraftPositions[curKind] = saved;
      if (curKind === 'dornier228') this.dornierPos = { ...saved };
      else if (curKind === 'gazelle') this.gazellePos = { ...saved };
      else if (curKind === 'puma') this.pumaPos = { ...saved };
    } else if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
      this.parkedCarX = this.playerX;
      this.parkedCarY = this.playerY;
      this.parkedCarZ = this.playerZ;
      this.parkedCarHeading = this.playerHeading;
    }

    this.clearAllInputs();
    if (this.glbBundle && !this.glbBundle.scenes[AIRCRAFT_GLB_SPECS[kind].sceneKey]) {
      void this.ensureAircraftGlbs([kind]);
    }
    this.boardAircraft(kind);
    const backX = Math.sin(this.playerHeading) * 20;
    const backZ = Math.cos(this.playerHeading) * 20;
    this.camera.position.set(this.playerX + backX, this.playerY + 8.5, this.playerZ + backZ);
    this.currentTelemetryCameraLook.set(this.playerX, this.playerY + 1.5, this.playerZ);
    this.camera.lookAt(this.currentTelemetryCameraLook);
  }

  /**
   * [G] Garage swap, flight Go Around, or fallback context interaction.
   */
  public tryInteractContext(): void {
    const isAir = isAirVehicleMode(this.vehicleMode);
    if (isAir && this.goAroundRecommended) {
      this.triggerGoAround();
      return;
    }
    if (
      this.playerRole === 'driver' &&
      !this.currentCarDisabled &&
      (this.vehicleMode === 'car' || this.vehicleMode === 'truck')
    ) {
      const nearGarage = LANDMARKS.garages.some(
        (g) => Math.hypot(this.playerX - g.x, this.playerZ - g.z) < 15,
      );
      if (nearGarage) {
        this.groundBodyChoice = this.groundBodyChoice === 'car' ? 'truck' : 'car';
        this.vehicleMode = this.groundBodyChoice;
        this.playerCar.root.visible = this.groundBodyChoice === 'car';
        this.playerTruck.root.visible = this.groundBodyChoice === 'truck';
        const activeRig = this.groundBodyChoice === 'truck' ? this.playerTruck : this.playerCar;
        activeRig.seatMount.add(this.playerChar.root);
        this.playerChar.root.position.set(0, 0, 0);
        this.playerChar.root.rotation.set(0, 0, 0);
        posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);

        soundEngine.playChime('success');
        this.emitRadio(
          'Garage Chief',
          this.groundBodyChoice === 'truck'
            ? 'Switched to Heavy Cargo Truck (higher load pay, slower on steep hillside grades).'
            : 'Switched to Light Rally Car (agile on gravel shore connectors).',
          this.groundBodyChoice === 'truck'
            ? 'Mwasintha kupita ku Galimoto ya Katundu.'
            : 'Mwasintha kupita ku Galimoto Yopepuka.',
          'info',
        );
        this.emitTelemetry();
        return;
      }
    }
    this.exitOrEnterVehicle();
  }

  private boardAircraft(kind: AircraftKind): void {
    this.vehicleMode = kind;
    this.aircraftMarkerRing.visible = false;
    this.playerSpeed = 0;
    this.playerVertVel = 0;
    this.playerRoll = 0;
    this.playerPitch = 0;
    this.manualThrottleTarget = null;
    this.manualCollectiveTarget = null;
    this.throttlePct = 0;
    this.playerHealth = 100;

    // Reset flight mission state when boarding fresh
    const isFreshDornierBoard =
      kind === 'dornier228' && this.escapeStage !== 'landedOnFoot' && this.escapeStage !== 'getawayDrive';
    if (kind !== 'dornier228' || isFreshDornierBoard) {
      this.wasAirborneThisFlight = false;
    }
    if (isFreshDornierBoard) {
      this.wasOnDestinationRunway = false;
      this.tookAirFireHit = false;
      this.enemyAirHitCount = 0;
      this.unshieldedAirHits = 0;
      this.flightShieldActive = false;
      this.flightRingStreak = 0;
      this.dornierRig.shieldBubble.visible = false;
      this.mgBurstWarning = false;
      this.samWarningActive = false;
      this.samCountdownSec = 0;
      this.samDangerX = null;
      this.samDangerZ = null;
      this.samDangerMesh.visible = false;
      this.goAroundRecommended = false;
      this.airborneAttackSuppressed = false;
    }

    const pos = this.aircraftPositions[kind];
    if (kind === 'gazelle') this.gazellePos = { ...pos };
    else if (kind === 'puma') this.pumaPos = { ...pos };
    else if (kind === 'dornier228') this.dornierPos = { ...pos };

    this.playerX = pos.x;
    this.playerY = pos.y;
    this.playerZ = pos.z;
    this.playerHeading = pos.h;

    const fs = this.flightStates[kind];
    fs.x = pos.x;
    fs.y = pos.y;
    fs.z = pos.z;
    fs.heading = pos.h;
    fs.vx = 0;
    fs.vy = 0;
    fs.vz = 0;
    fs.pitch = 0;
    fs.roll = 0;
    fs.pitchRate = 0;
    fs.rollRate = 0;
    fs.yawRate = 0;
    fs.throttlePct = 0;
    fs.collectivePct = 0;
    fs.stallRatio = 0;
    fs.stallWarning = false;
    fs.descentRateWarning = false;
    fs.lastTouchdownSinkMs = 0;
    fs.grounded = true;
    this.gearDown = true;
    this.gearManualOverride = null;
    if (kind === 'puma') {
      if (this.activeAirMission !== 'pumaSupply' && fs.cargoLoadKg === 0) {
        fs.cargoLoadKg = 1800;
      }
      this.pumaRig.cargoCrateGroup.visible = fs.cargoLoadKg > 0;
    }

    const mount = this.getAircraftSeatMount(kind);
    mount.add(this.playerChar.root);
    this.playerChar.root.position.set(0, 0, 0);
    this.playerChar.root.rotation.set(0, 0, 0);
    this.playerChar.root.visible = true;
    posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);

    if (kind === 'dornier228') {
      if (this.gameMode === 'career' && this.careerLevel === 4 && this.playerRole === 'driver') {
        const lvl = LEVEL_DEFS[4];
        this.witnessRendezvousConfirmed = true;
        this.escapeStage = 'completed';
        this.paused = true;
        soundEngine.silenceContinuous();
        soundEngine.playChime('success');

        const baseReward = lvl.baseReward;
        const lowDamageBonus = this.playerHealth >= 75 ? 10000 : 0;
        const ringBonus = this.collectedRingIds.size * 500;
        const styleFinal = this.finalizeRunStyleBonus();
        const totalCashReward = baseReward + lowDamageBonus + ringBonus + styleFinal.styleCashBonus;
        this.cash += totalCashReward;

        const summary: AirEscapeSummary = {
          runId: this.runSessionId,
          baseReward,
          cleanLandingBonus: ringBonus,
          lowDamageBonus,
          completedLevel: 4,
          levelTitleEn: lvl.titleEn,
          levelTitleNy: lvl.titleNy,
          repeatCapFactor: 1,
          totalCashReward,
          damageTaken: 100 - this.playerHealth,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      enemyHits: this.enemyAirHitCount,
      offenceCount: this.offences.length,
          evidenceVerified:
            this.hasDeliveryReceipt &&
            this.receiptSubmitted &&
            this.duplicateConfirmed &&
            this.hasLedger,
          styleScore: styleFinal.styleScore,
          styleCashBonus: styleFinal.styleCashBonus,
          nearMissCount: styleFinal.nearMissCount,
        };

        const ch4 = CAMPAIGN_CHAPTERS[4];
        if (!this.triggeredStoryBeats.has(ch4.outroBeat.id)) {
          this.triggeredStoryBeats.add(ch4.outroBeat.id);
          this.callbacks.onStoryTrigger?.(ch4.outroBeat);
        }
        this.emitRunMetricsSnapshot(true);
        this.callbacks.onAirEscapeVictory(summary);
        return;
      }

      this.coopBoardedLocal = true;
      if (isFreshDornierBoard) {
        const isEscapeContext =
          this.gameMode === 'pursuitChallenge' ||
          this.gameMode === 'onlinePursuit' ||
          this.gameMode === 'coopEscape' ||
          (this.gameMode === 'career' && this.careerLevel >= 5) ||
          this.pursuitLevel > 0 ||
          this.plateAlertActive ||
          this.activeJob !== null;

        this.pursuitLevel = 0;
        this.plateAlertActive = false;

        if (isEscapeContext) {
          this.dornierEscapeMode = true;
          this.activeAirMission = 'escapeLanding';
          this.escapeStage = 'takeoff';
        } else {
          this.dornierEscapeMode = false;
          this.activeAirMission = 'none';
        }

        // Guide corridor rings + longer optional 3-ring shield route
        const corridorPts = [
          { x: 0, y: 20, z: -420, isShieldRoute: false },
          { x: 65, y: 30, z: -310, isShieldRoute: false },
          { x: LANDMARKS.lakeshoreStrip.x, y: 16, z: -285, isShieldRoute: false },
        ];
        const shieldPts = FLIGHT_SHIELD_RINGS.map((pt) => ({ ...pt, isShieldRoute: true }));
        this.spawnSkyRings([...corridorPts, ...shieldPts], 0x38bdf8);
      }

      this.emitRadio(
        'Chisamba Tower',
        this.aircraftEngineState.dornier228 === 'off'
          ? 'Dornier 228 boarded! Tap Start Engine [F] to spool twin turboprops (or Exit [E] while parked off).'
          : 'Dornier 228 Ready to Fly! Use throttle & stick to take off.',
        this.aircraftEngineState.dornier228 === 'off'
          ? 'Mwakwera Dornier 228! Dinikizani Start Engine [F] kuti injini iyambike!'
          : 'Dornier 228 yakonzeka kuuluka!',
        'info',
      );
      soundEngine.playChime('success');
      this.emitTelemetry();
      return;
    }

    if (kind === 'gazelle') {
      if (this.activeAirMission !== 'gazellePrecision') {
        this.activeAirMission = 'gazellePrecision';
        this.flightLessonActive = true;
        this.spawnSkyRings(
          [
            { x: 24, y: 22, z: -340 },
            { x: -10, y: 28, z: -245 },
            { x: 28, y: 24, z: -155 },
            { x: 34, y: 18, z: -380 },
          ],
          0x22c55e,
        );
      }
      this.emitRadio(
        'Chisamba Tower',
        this.aircraftEngineState.gazelle === 'off'
          ? 'Gazelle boarded! Tap Start Engine [F] to spool rotors (or Exit [E] while parked off).'
          : 'Gazelle airborne! Clear the 4 helipad precision checkpoints and land on Chisamba Pad.',
        'Mwakwera Gazelle! Yambitsani injini [F] kuti muuluke!',
        'info',
      );
    } else if (kind === 'puma') {
      if (this.activeAirMission !== 'pumaSupply') {
        this.activeAirMission = 'pumaSupply';
        if (fs.cargoLoadKg === 0) {
          fs.cargoLoadKg = 1800;
        }
        this.pumaRig.cargoCrateGroup.visible = fs.cargoLoadKg > 0;
        this.spawnSkyRings(
          [
            { x: -98, y: 34, z: -165 },
            { x: 116, y: 26, z: -120 },
          ],
          0xf97316,
        );
      }
      this.emitRadio(
        'Chisamba Ops',
        this.aircraftEngineState.puma === 'off'
          ? 'Puma boarded! Tap Start Engine [F] to spool heavy rotors (or Exit [E] while parked off).'
          : 'Puma Heavy Lift ready! Airlift supplies to Hillside Saddle ELZ & Lakeshore ELZ.',
        'Mwakwera Puma! Yambitsani injini [F] kuti muuluke!',
        'info',
      );
    } else {
      const label = AIRCRAFT_PROFILES[kind].label;
      this.dornierEscapeMode = false;
      this.emitRadio(
        'Chisamba Tower',
        this.aircraftEngineState[kind] === 'off'
          ? `${label} boarded! Tap Start Engine [F] to spool up (or Exit [E] while parked off).`
          : `${label} cleared for takeoff from Chisamba Airfield!`,
        `Mwakwera ${label}! Dinikizani Start Engine [F] kuti muyambike.`,
        'info',
      );
    }

    soundEngine.playChime('success');
    this.emitTelemetry();
  }

  public startFlightLesson(): void {
    this.clearAllInputs();
    this.flightLicenseUnlocked = true;
    this.paused = false;
    this.pursuitLevel = 0;
    this.plateAlertActive = false;
    this.militaryPursuitActive = false;
    this.dornierEscapeMode = false;
    this.gunshipActive = false;
    this.gunshipRig.root.visible = false;
    this.aircraftEngineState.gazelle = 'running';
    this.aircraftEngineProgress.gazelle = 1;
    this.boardAircraft('gazelle');
    this.wasAirborneThisFlight = true;
    this.playerY = 8;
    this.playerSpeed = 12;
    const fs = this.flightStates.gazelle;
    fs.y = 8;
    fs.grounded = false;
    fs.lastTouchdownSinkMs = 0;
    fs.collectivePct = AIRCRAFT_PROFILES.gazelle.hoverCollectivePct;
    fs.vx = -Math.sin(fs.heading) * 12;
    fs.vz = -Math.cos(fs.heading) * 12;
  }

  public startExtendedAerialPlay(): void {
    this.clearAllInputs();
    this.paused = false;
    this.vehicleMode = 'gazelle';
    this.flightLessonActive = false;
    this.activeAirMission = 'none';
    this.dornierEscapeMode = false;
    this.wasAirborneThisFlight = true;
    this.aircraftEngineState.gazelle = 'running';
    this.aircraftEngineProgress.gazelle = 1;
    this.playerY = 14;
    this.playerSpeed = 18;
    this.playerHealth = 100;
    const fs = this.flightStates.gazelle;
    fs.x = this.playerX;
    fs.y = 14;
    fs.z = this.playerZ;
    fs.heading = this.playerHeading;
    fs.grounded = false;
    fs.collectivePct = AIRCRAFT_PROFILES.gazelle.hoverCollectivePct;
    fs.vx = -Math.sin(fs.heading) * 18;
    fs.vz = -Math.cos(fs.heading) * 18;
    fs.vy = 0;
    fs.pitch = 0;
    fs.roll = 0;
    fs.pitchRate = 0;
    fs.rollRate = 0;
    fs.yawRate = 0;
    fs.stallRatio = 0;
    fs.stallWarning = false;
    fs.descentRateWarning = false;
    fs.lastTouchdownSinkMs = 0;
    this.militaryPursuitActive = false;
    this.militaryEscapedReadyToLand = false;
    this.gunshipActive = false;
    this.gunshipRig.root.visible = false;
    this.extendedPlayActive = true;
    this.extendedPlayTimeSec = 55;
    this.gazelleRig.pilotSeatMount.add(this.playerChar.root);
    this.playerChar.root.position.set(0, 0, 0);
    posePlayerCharacter(this.playerChar, 'sit', 0, 0, false);
    this.spawnSkyRings(
      [
        { x: 65, y: 26, z: -310 },
        { x: 108, y: 22, z: -160 },
        { x: 40, y: 32, z: -20 },
        { x: -55, y: 34, z: -140 },
        { x: -30, y: 26, z: -290 },
      ],
      0xf59e0b,
    );
    this.emitTelemetry();
  }

  public resumeFromModal(): void {
    this.paused = false;
    this.emitTelemetry();
  }

  private createOrderLabelSprite(order: 1 | 2 | 3): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = 'rgba(12, 19, 23, 0.9)';
      ctx.beginPath();
      ctx.arc(64, 64, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 68px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(order), 64, 68);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(5.5, 5.5, 1);
    return sprite;
  }

  private spawnSkyRings(
    points: Array<{ x: number; y: number; z: number; isShieldRoute?: boolean; order?: 1 | 2 | 3 }>,
    color: number,
  ): void {
    this.clearSkyRings();
    for (const pt of points) {
      const ringColor = pt.isShieldRoute ? 0xfacc15 : color;
      const mesh = createSkyRing(ringColor);
      mesh.position.set(pt.x, pt.y, pt.z);
      this.scene.add(mesh);
      let labelSprite: THREE.Sprite | undefined;
      if (pt.order) {
        labelSprite = this.createOrderLabelSprite(pt.order);
        labelSprite.position.set(pt.x, pt.y + 12.2, pt.z);
        this.scene.add(labelSprite);
      }
      this.skyRings.push({
        mesh,
        labelSprite,
        x: pt.x,
        y: pt.y,
        z: pt.z,
        order: pt.order,
        collected: false,
        isShieldRoute: pt.isShieldRoute,
      });
    }
  }

  private clearSkyRings(): void {
    for (const r of this.skyRings) {
      this.scene.remove(r.mesh);
      r.mesh.geometry.dispose();
      if (r.labelSprite) {
        this.scene.remove(r.labelSprite);
        r.labelSprite.material.map?.dispose();
        r.labelSprite.material.dispose();
      }
    }
    this.skyRings = [];
  }

  private startMilitaryPursuit(): void {
    this.pursuitLevel = 0;
    this.plateAlertActive = false;
    this.militaryPursuitActive = true;
    this.militaryEscapeProgress = 0;
    this.militaryEscapedReadyToLand = false;
    this.incomingShotTimer = 4.2;
    this.incomingFireWarning = false;
    this.airAttackPhase = 'cooldown';
    this.airAttackTimer = 3.8;
    this.airAttackAlternator = 0;
    this.mgBurstWarning = false;
    this.samWarningActive = false;
    this.samCountdownSec = 0;
    this.samDangerMesh.visible = false;

    this.gunshipActive = true;
    this.gunshipX = this.playerX - 85;
    this.gunshipY = 44;
    this.gunshipZ = this.playerZ - 105;
    this.gunshipHeading = 0;
    this.prevGunshipX = this.gunshipX;
    this.prevGunshipY = this.gunshipY;
    this.prevGunshipZ = this.gunshipZ;
    this.prevGunshipHeading = 0;
    this.gunshipRig.root.visible = true;

    soundEngine.playChime('warning');
    this.emitRadio(
      'Air Defence Pursuit',
      'Pursuing aircraft & SAM radar active! Dodge MG bursts [A/D/Climb], clear red SAM zones, or collect 3 sky rings for an Arcade Shield!',
      'Ndege ya adani ndi mizinga ya SAM yayambika! Pewani malowo!',
      'alert',
    );
  }

  private spawnRoadblockAhead(maxAheadZ: number | null = null): void {
    const aheadDir = Math.cos(this.playerHeading) >= 0 ? -1 : 1;
    const candidates = SUITABLE_ROADBLOCK_ZS.filter((z) => {
      const ahead = aheadDir === -1 ? z < this.playerZ - 55 : z > this.playerZ + 55;
      if (!ahead) return false;
      if (maxAheadZ !== null && z <= maxAheadZ + 30) return false;
      if (isPointInsideAnyTunnel(roadCenterX(z), z, 28)) return false;
      return true;
    });
    const pool =
      candidates.length > 0
        ? candidates
        : SUITABLE_ROADBLOCK_ZS.filter(
            (z) => z < this.playerZ - 40 && !isPointInsideAnyTunnel(roadCenterX(z), z, 28),
          );
    const picked =
      pool.length > 0
        ? pool[Math.floor(Math.random() * pool.length)]
        : THREE.MathUtils.clamp(this.playerZ + aheadDir * 120, -305, 195);
    this.roadblockZ = picked;
    const bias = this.adaptiveDiff.roadblockBiasRoute;
    this.roadblockX =
      bias === 'service' && picked > -20 && picked < 280
        ? resolveCorridorCenterX(-75, picked)
        : bias === 'market' && picked > -20 && picked < 265
          ? resolveCorridorCenterX(75, picked)
          : roadCenterX(picked);
    this.roadblockGroup.position.set(this.roadblockX, groundHeightAt(this.roadblockX, this.roadblockZ), this.roadblockZ);
    this.roadblockGroup.rotation.y = roadTangentAngle(picked);
    this.roadblockGroup.visible = false;
    this.roadblockActive = true;
    this.roadblockBreached = false;
    this.roadblockStopTimer = 0;
    this.roadblockTelegraphTimer = GAME_CONFIG.pursuit.roadblockTelegraphSec;
  }

  private resetCreditWallet(balance: number): void {
    const startBal = Math.max(0, Math.round(Number.isFinite(balance) ? balance : DEFAULT_ECONOMY_CONFIG.startingCredits));
    this.creditWallet = new CreditWallet(this.getEconomyClockMs(), {
      ...DEFAULT_ECONOMY_CONFIG,
      startingCredits: startBal,
    });
  }

  private getEconomyClockMs(): number {
    return Math.max(0, Math.round(this.elapsed * 1000));
  }

  private ensureWalletBalanceMatchesCash(): void {
    if (this.creditWallet.heist) return;
    const target = Math.max(0, Math.round(this.cash));
    if (this.creditWallet.balance === target) return;
    const snap = this.creditWallet.toSnapshot();
    snap.balance = target;
    this.creditWallet = new CreditWallet(this.getEconomyClockMs(), DEFAULT_ECONOMY_CONFIG, snap);
  }

  private mapToCreditOffence(type: OffenceType): CreditOffenceType | null {
    switch (type) {
      case 'speeding':
        return 'speeding';
      case 'redLight':
        return 'redLight';
      case 'failureToStop':
        return 'fleePolice';
      case 'roadblockBreach':
        return 'reckless';
      default:
        return null;
    }
  }

  private nearestActivePoliceDistanceM(): number {
    let best = Infinity;
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < best) best = d;
    }
    return best;
  }

  private tryResolvePlaneHeistLanding(sinkRateMs: number): void {
    if (!this.creditWallet.heist) return;
    const outcome = this.creditWallet.resolveLanding(
      {
        onGround: true,
        sinkRate: Math.max(0, sinkRateMs),
        nearestPoliceDistance: this.nearestActivePoliceDistanceM(),
        stillWanted: this.pursuitLevel > 0 || this.militaryPursuitActive,
        destroyed: this.playerHealth <= 0,
      },
      this.getEconomyClockMs(),
    );
    if (outcome.result === 'escaped') {
      this.cash += outcome.payout;
      soundEngine.playChime('success');
      this.emitRadio(
        'ZERO40 Heist Payout',
        `Clean aircraft escape! +MK ${outcome.payout.toLocaleString()} (5× stake) credited.`,
        `Mwathawa bwino ndi ndege! +MK ${outcome.payout.toLocaleString()}.`,
        'info',
      );
    } else if (outcome.result === 'forfeited') {
      soundEngine.playChime('crash');
      this.emitRadio(
        'ZERO40 Heist Lost',
        `Rough landing forfeited your MK ${outcome.lost.toLocaleString()} aircraft stake.`,
        `Kutera koyipa kwataya MK ${outcome.lost.toLocaleString()}.`,
        'alert',
      );
    }
  }

  public getCreditLedger(): readonly LedgerEntry[] {
    return this.creditWallet.ledger;
  }

  public getCreditWalletSnapshot(): EconomySnapshot {
    return this.creditWallet.toSnapshot();
  }

  private recordOffence(
    type: OffenceType,
    fineAmount: number,
    location: string,
    playSound = true,
    overLimitKmh = 0,
  ): void {
    const timestamp = new Date().toTimeString().slice(0, 8);
    this.offences.push({
      id: `${type}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      fineAmount,
      location,
      timestamp,
    });
    this.cleanBonusMultiplier = Math.max(1.0, this.cleanBonusMultiplier - 0.15);
    const creditType = this.mapToCreditOffence(type);
    if (creditType) {
      this.ensureWalletBalanceMatchesCash();
      const charged = this.creditWallet.commitOffence(creditType, this.getEconomyClockMs(), overLimitKmh);
      if (charged > 0) {
        this.cash = Math.max(0, this.cash - charged);
      }
    }
    this.ambushSystem?.ledger.recordFine(
      fineAmount,
      `${type}: ${location}`,
      this.ambushSystem.clock.getElapsedSec(),
    );
    this.persistAmbushAtCheckpoint();
    if (playSound) soundEngine.playChime('offence');
  }

  private emitRadio(channel: string, textEn: string, textNy: string, tone: 'info' | 'warning' | 'alert'): void {
    this.callbacks.onRadio({
      id: this.radioCounter++,
      channel,
      textEn,
      textNy,
      tone,
    });
  }

  private endRunWithResult(reason: GameOverReason, landingSpeedKmh?: number): void {
    this.paused = true;
    soundEngine.silenceContinuous();
    soundEngine.playChime('crash');
    const effectiveReason: GameOverReason =
      reason === 'captured' && this.gameMode === 'career' && this.careerLevel >= 3 && !this.hasLedger
        ? 'silenced'
        : reason;
    if (this.creditWallet.heist) {
      this.creditWallet.forfeitHeist(this.getEconomyClockMs(), effectiveReason);
    }
    const uniqueRings = this.collectedRingIds.size;
    const fineDiscountPct = Math.min(50, Math.floor(uniqueRings / 3) * 5);
    const styleFinal = this.finalizeRunStyleBonus();
    this.emitRunMetricsSnapshot(false);
    const details: RunResultDetails = {
      reason: effectiveReason,
      stageReached: this.escapeStage,
      distanceM: Math.round(this.totalDistanceM),
      enemyHits: this.enemyAirHitCount,
      landingSpeedKmh,
      ringScore: this.ringPoints,
      uniqueRings,
      bestRingCombo: this.ringBestCombo,
      fineDiscountPct,
      winnerFaction: this.playerRole === 'driver' ? 'law' : 'driver',
      playerRole: this.playerRole,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      offenceCount: this.offences.length,
      directorateScore: this.playerRole === 'directorate' ? this.directorateScore : undefined,
      styleScore: styleFinal.styleScore,
      styleCashBonus: 0,
      nearMissCount: styleFinal.nearMissCount,
      pursuitsTriggeredCount: this.runPursuitCount,
      peacefulRun: this.runPursuitCount === 0 && this.offences.length === 0,
      notoriety: this.notorietyScore,
      kachingweTrust: this.kachingweTrust,
    };
    if (this.coopModeKind && this.callbacks.onCoopOutcomeReport) {
      this.emitCoopOutcomeReport({
        status: 'failed',
        winnerFaction: this.playerRole === 'driver' ? 'law' : 'driver',
        reason: effectiveReason,
        stageReached: this.escapeStage,
        distanceM: Math.round(this.totalDistanceM),
        enemyHits: this.enemyAirHitCount,
        landingSpeedKmh,
        driverRingScore: this.ringPoints,
        driverUniqueRings: uniqueRings,
      });
    }
    this.callbacks.onGameOver(effectiveReason, details);
  }

  private emitCoopOutcomeReport(
    payload: Parameters<NonNullable<EngineCallbacks['onCoopOutcomeReport']>>[0],
  ): void {
    try {
      this.callbacks.onCoopOutcomeReport?.(payload);
    } catch (error) {
      console.error('[ZERO40] Co-op outcome callback failed; simulation continues.', error);
    }
  }

  private emitCoopSyncOut(
    payload: Parameters<NonNullable<EngineCallbacks['onCoopSyncOut']>>[0],
  ): void {
    try {
      this.callbacks.onCoopSyncOut?.(payload);
    } catch (error) {
      console.error('[ZERO40] Co-op sync callback failed; simulation continues.', error);
    }
  }

  private emitRunMetricsSnapshot(won: boolean): void {
    const passed = won && this.miniObjectiveStatus !== 'failed';
    if (passed && this.miniObjectiveStatus === 'active') {
      this.miniObjectiveStatus = 'done';
    }
    this.callbacks.onRunMetrics?.({
      elapsedSec: Number(this.runElapsedSec.toFixed(1)),
      pursuitCount: this.runPursuitCount,
      miniObjectivePassed: passed,
      ringCount: this.collectedRingIds.size,
      ghostSamples: [...this.recordedGhostSamples],
      hardMode: this.hardMode,
      nearMissCount: this.runNearMissCount,
      canopyBreakCount: this.runCanopyBreakCount,
      spikeDodgeCount: this.runSpikeDodgeCount,
      samDodgeCount: this.runSamDodgeCount,
      maxSpeedKmh: Math.round(this.runMaxSpeedKmh),
      roadblockBayCleared: this.runRoadblockBayCleared,
    });
  }

  // --- Loop & Simulation ---

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || !gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    if (this.webglContextLost) {
      this.scheduleNextTick();
      return;
    }
    const now = performance.now();

    // Respect 30 FPS preset when selected on mobile/low devices
    if (!this.isSoftwareGl && this.targetFps === 30 && now - this.lastRenderMs < 31) {
      this.scheduleNextTick();
      return;
    }
    this.lastRenderMs = now;

    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const FIXED_STEP = 1 / (this.targetFps === 30 ? 30 : 60);
    const MAX_FRAME_DT = 0.085;
    const MAX_PHYSICS_STEPS = this.launchPerfProfile.maxPhysicsStepsPerFrame;

    // Drop huge jumps caused by backgrounding/tab sleep without teleporting entities
    const frameDt = rawDt > 0.25 ? FIXED_STEP : Math.min(Math.max(rawDt, 0.001), MAX_FRAME_DT);
    this.foliageWindTime.value = this.elapsed + frameDt;

    if (this.running && !this.titleOrbit && !this.showcaseActive) {
      this.pollGamepadPauseButton();
    }

    const cpuT0 = performance.now();
    let interpAlpha = 1;
    if (this.photoModeActive && this.running) {
      const targetY = this.playerY + 1.2;
      const cx = this.playerX + Math.sin(this.photoOrbitAngle) * Math.cos(this.photoOrbitPitch) * this.photoOrbitDist;
      const cy = Math.max(groundHeightAt(cx, this.playerZ) + 0.8, targetY + Math.sin(this.photoOrbitPitch) * this.photoOrbitDist);
      const cz = this.playerZ + Math.cos(this.photoOrbitAngle) * Math.cos(this.photoOrbitPitch) * this.photoOrbitDist;
      this.camera.position.set(cx, cy, cz);
      this.camera.fov = this.photoFov;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.playerX, targetY, this.playerZ);
      this.updateSunShadowTarget(this.playerX, this.playerZ);
    } else if (this.titleOrbit) {
      this.elapsed += frameDt;
      this.updateTitleCamera(frameDt);
      this.updateTrafficLight(frameDt);
      this.updateTrafficAndPeds(frameDt);
      this.cityWorld?.update(0, 355, this.elapsed, frameDt, this.graphicsPreset, this.timeOfDay, {
        altitudeM: 6,
      });
      this.scorchersStadium?.update(frameDt, this.elapsed, this.stadiumState.match);
      this.wildlifeSystem?.update(frameDt, this.elapsed, 0, 355, this.graphicsPreset, false);
      this.vfx.update(frameDt, this.camera.quaternion);
      this.updateSunShadowTarget(0, 355);
    } else if (this.running && !this.paused) {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - frameDt);
        this.physicsAccum = 0;
        this.applyRenderInterpolation(1);
        this.updateChaseCamera(frameDt);
        this.updateSunShadowTarget(this.playerX, this.playerZ);
      } else {
        if (this.slowMoTimer > 0) {
          this.slowMoTimer = Math.max(0, this.slowMoTimer - frameDt);
        }
        const dtScale = this.slowMoTimer > 0 ? GAME_CONFIG.feel.roadblockGapSlowMoTimeScale : 1;
        const fixedStepResult = advanceFixedSteps(
          this.physicsAccum,
          frameDt,
          FIXED_STEP,
          MAX_PHYSICS_STEPS,
          (stepDt) => {
            this.elapsed += stepDt * dtScale;
            this.stepSimulation(stepDt * dtScale);
            return this.paused || this.hitstopTimer > 0;
          },
        );
        this.physicsAccum = fixedStepResult.accumulator;
        interpAlpha =
          this.paused || this.hitstopTimer > 0 || this.transitionKind !== 'none'
            ? 1
            : fixedStepResult.interpolationAlpha;
        const pose = this.applyRenderInterpolation(interpAlpha);
        if (this.showcaseActive && this.showcasePreset !== 'free') {
          this.snapShowcaseCamera();
        } else {
          this.updateChaseCamera(frameDt, pose.x, pose.y, pose.z, pose.heading, pose.pitch, pose.roll);
        }
        this.updateSunShadowTarget(pose.x, pose.z);
      }
    }
    const cpuUpdateMs = performance.now() - cpuT0;

    const activeGameplay = this.running && !this.paused && !this.titleOrbit;
    if (
      activeGameplay &&
      this.launchPerfProfile.enableAdaptiveQuality &&
      !this.isSoftwareGl &&
      !this.renderPipeline.governor.getSnapshot().locked
    ) {
      const prevTier = this.frameBudget.tier;
      const nextTier = tickFrameBudget(this.frameBudget, frameDt, this.getFrameBudgetConfig());
      if (nextTier !== prevTier) {
        this.applyFrameBudgetMultipliers(true);
      }
    }

    const renderRes = this.renderPipeline.render(
      frameDt,
      this.targetFps,
      activeGameplay,
      cpuUpdateMs,
    );
    if (!this.isSoftwareGl) {
      const allowShadows = this.graphicsPreset !== 'low' && renderRes.allowShadows;
      if (this.renderer.shadowMap.enabled !== allowShadows) {
        this.renderer.shadowMap.enabled = allowShadows;
        this.sunLight.castShadow = allowShadows;
      }
    }
    this.scheduleNextTick();
  };

  private updateTitleCamera(dt: number): void {
    // Sweeping 36s multi-district aerial tour inspired by Becoming Games' vast open-world showcase:
    // Old Town M1 avenue -> Capital Centre towers -> Eastbank Lake Malawi bridge -> Chisamba highland ridge
    const cycle = (this.elapsed * 0.042) % 1;
    const waypoints = [
      { cx: -7, cy: 7.5, cz: 388, lx: 1.5, ly: 2.2, lz: 325, bank: -0.025 },
      { cx: -28, cy: 26, cz: 210, lx: 18, ly: 8, lz: 110, bank: 0.045 },
      { cx: 145, cy: 38, cz: 45, lx: 310, ly: 2, lz: -140, bank: 0.035 },
      { cx: 42, cy: 52, cz: -285, lx: -25, ly: 10, lz: -540, bank: -0.04 },
      { cx: -55, cy: 22, cz: 155, lx: 0, ly: 4, lz: 315, bank: -0.02 },
    ];
    const scaled = cycle * (waypoints.length - 1);
    const i0 = Math.floor(scaled) % (waypoints.length - 1);
    const i1 = i0 + 1;
    const rawF = scaled - Math.floor(scaled);
    // Smoothstep S-curve for fluid cinema easing
    const f = rawF * rawF * (3 - 2 * rawF);
    const a = waypoints[i0];
    const b = waypoints[i1];
    const camX = THREE.MathUtils.lerp(a.cx, b.cx, f);
    const camY = THREE.MathUtils.lerp(a.cy, b.cy, f) + Math.sin(this.elapsed * 0.55) * 1.15;
    const camZ = THREE.MathUtils.lerp(a.cz, b.cz, f);
    const lookX = THREE.MathUtils.lerp(a.lx, b.lx, f);
    const lookY = THREE.MathUtils.lerp(a.ly, b.ly, f);
    const lookZ = THREE.MathUtils.lerp(a.lz, b.lz, f);
    this.camera.position.set(camX, camY, camZ);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 64, 4, dt);
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(lookX, lookY, lookZ);
    this.camera.rotation.z += THREE.MathUtils.lerp(a.bank, b.bank, f);
    this.gazelleRig.mainRotor.rotation.y += dt * 1.4;
    this.pumaRig.mainRotor.rotation.y += dt * 0.9;
  }

  private marketPavementFloorY(x: number, z: number): number {
    if (this.showcaseActive && this.showcaseVariant === 'before') {
      return groundHeightAt(x, z);
    }
    const absX = Math.abs(x);
    if (absX >= 8.75 && absX <= 12.65) {
      const inNorthWest = x < 0 && z >= 342 && z <= 404;
      const inNorthEast = x > 0 && z >= 354 && z <= 404;
      const inMid = z >= 274 && z <= 316;
      const inSouth = z >= 214 && z <= 246;
      if (inNorthWest || inNorthEast || inMid || inSouth) {
        return 0.16;
      }
    }
    return groundHeightAt(x, z);
  }

  private resolveStaticColliders(
    x: number,
    z: number,
    radius: number,
    elevation = 0,
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    if (this.showcaseActive && this.showcaseVariant === 'before') {
      return { x, z, hit: false, nx: 0, nz: 0 };
    }
    return resolveCircleStaticColliders(x, z, radius, this.staticColliders, elevation, 0.9);
  }

  private sweepStaticColliders(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    radius: number,
    elevation = 0,
    elevationEnd = elevation,
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    if (this.showcaseActive && this.showcaseVariant === 'before') {
      return { x: x1, z: z1, hit: false, nx: 0, nz: 0 };
    }
    return sweepCircleStaticColliders(x0, z0, x1, z1, radius, this.staticColliders, elevation, 0.9, elevationEnd);
  }

  private registerContinuousSimulationSystems(): void {
    this.continuousSimulation.register({ id: 'traffic-and-pedestrians', update: (dt) => this.updateTrafficAndPeds(dt) });
    this.continuousSimulation.register({ id: 'dynamic-weather', update: (dt) => this.updateDynamicWeather(dt) });
    this.continuousSimulation.register({ id: 'rain', update: (dt) => this.updateRain(dt) });
    this.continuousSimulation.register({ id: 'visual-effects', update: (dt) => this.vfx.update(dt, this.camera.quaternion) });
    this.continuousSimulation.register({ id: 'partner-visuals', update: (dt) => this.updatePartnerVisuals(dt) });
    this.continuousSimulation.register({ id: 'scorchers-stadium', update: (dt) => this.updateScorchersStadium(dt) });
    this.continuousSimulation.register({ id: 'haptic-signals', update: () => this.updatePursuitHaptics() });
  }

  private updatePursuitHaptics(): void {
    const anprActive = this.anprScanOverlayTimer > 0;
    const wantedDelta = this.pursuitLevel - this.prevHapticPursuitLevel;
    hapticFromGameSignal({
      boostingStart: this.boosting && !this.prevHapticBoosting,
      absActive: this.lastAbsActive,
      wantedDelta: wantedDelta !== 0 ? wantedDelta : undefined,
      plateAlertStart: this.plateAlertActive && !this.prevHapticPlateAlert,
      anprPhase: anprActive && !this.prevHapticAnprActive ? 'hit' : 'none',
    });
    this.prevHapticBoosting = this.boosting;
    this.prevHapticPursuitLevel = this.pursuitLevel;
    this.prevHapticPlateAlert = this.plateAlertActive;
    this.prevHapticAnprActive = anprActive;
  }

  private updateScorchersStadium(dt: number): void {
    const pursuitActive = this.pursuitLevel > 0 || this.plateAlertActive;
    const ev = stepStadiumState(this.stadiumState, dt, this.playerX, this.playerZ, pursuitActive);
    this.scorchersStadium?.update(dt, this.elapsed, this.stadiumState.match);

    if (ev.enteredStadium) {
      soundEngine.playChime('radio');
      this.emitRadio(
        'Bingu National Stadium',
        'Live match: Malawi Scorchers vs Argentina! Watch from the stands or lie low inside.',
        'Masewero ali mkati: Malawi Scorchers vs Argentina! Onerani kapena bisalani.',
        'info',
      );
    }
    if (ev.searchStarted) {
      soundEngine.playChime('warning');
      this.emitRadio(
        'Police Dispatch 990',
        'Suspect vanished near Bingu Stadium! Units searching perimeter — wait out the timeout.',
        'Apolisi akufufuza kunja kwa Stadium — dikirani mpaka nthawi ithe.',
        'warning',
      );
    }
    if (ev.timeoutCompleted) {
      this.pursuitLevel = 0;
      this.plateAlertActive = false;
      this.pursuitEscapeProgress = 0;
      this.awarenessState = 'evaded';
      this.evadedBannerTimer = 4.0;
      this.incomingFireWarning = false;
      this.shotWarningMesh.visible = false;
      this.addStylePoints(750, 'STADIUM ESCAPE', 'MWAPULUMUKA PA STADIUM', true);
      this.bankStylePoints('STADIUM_TIMEOUT');
      soundEngine.playChime('success');
      this.emitRadio(
        'Stadium Control',
        'Police search timed out! Exit the West or South Gate now and grab a fresh getaway car!',
        'Apolisi achoka! Tulukani pa chipata cha Stadium ndikunyamula galimoto ina!',
        'info',
      );
    }
    if (ev.goalScoredBy) {
      this.openWorldActivities?.triggerStadiumFireworks(ev.goalScoredBy === 'malawi' ? 7 : 4);
      this.spatialCityAudio.playCue('firework');
    }
    if (ev.goalScoredBy && this.stadiumState.insideStadium) {
      soundEngine.playChime('success');
      if (ev.goalScoredBy === 'malawi') {
        this.emitRadio(
          'Stadium Commentary',
          'GOAL!! Malawi Scorchers score! The crowd erupts in red, green, and black!',
          'GOOLO!! Malawi Scorchers achita goolo!',
          'info',
        );
      } else {
        this.emitRadio(
          'Stadium Commentary',
          'GOAL! Argentina find the net — what a match in Lilongwe!',
          'GOOLO! Argentina achita goolo ku Lilongwe!',
          'info',
        );
      }
    }
  }

  public toggleStadiumWatch(): void {
    if (!this.stadiumState.insideStadium) return;
    this.stadiumState.watchingMatch = !this.stadiumState.watchingMatch;
    soundEngine.playChime('radio');
    this.emitTelemetry();
  }

  public playOnlineInteractionChime(kind: string): void {
    soundEngine.playChime(kind === 'race' || kind === 'honk' ? 'warning' : 'radio');
  }

  private stepSimulation(dt: number): void {
    this.prevPlayerX = this.playerX;
    this.prevPlayerY = this.playerY;
    this.prevPlayerZ = this.playerZ;
    this.prevPlayerHeading = this.playerHeading;
    this.prevPlayerPitch = this.playerPitch;
    this.prevPlayerRoll = this.playerRoll;
    this.pollGamepad();
    this.redLightCrossCooldown = Math.max(0, this.redLightCrossCooldown - dt);
    this.speedCameraCooldown = Math.max(0, this.speedCameraCooldown - dt);
    this.levelCheckpointWarnCooldown = Math.max(0, this.levelCheckpointWarnCooldown - dt);
    if (this.ambushPursuitSuppressSec > 0) {
      this.ambushPursuitSuppressSec = Math.max(0, this.ambushPursuitSuppressSec - dt);
    }
    if (this.nearMissFovPulseTimer > 0) this.nearMissFovPulseTimer = Math.max(0, this.nearMissFovPulseTimer - dt);
    if (this.outfitSwapCooldown > 0) this.outfitSwapCooldown = Math.max(0, this.outfitSwapCooldown - dt);
    if (this.pickupToastTimer > 0) {
      this.pickupToastTimer = Math.max(0, this.pickupToastTimer - dt);
      if (this.pickupToastTimer <= 0) this.pickupToast = null;
    }
    if (this.gripAlertTimer > 0) {
      this.gripAlertTimer = Math.max(0, this.gripAlertTimer - dt);
      if (this.gripAlertTimer <= 0) {
        this.gripAlertEn = null;
        this.gripAlertNy = null;
      }
    }
    if (this.oneTimeHintTimer > 0) {
      this.oneTimeHintTimer = Math.max(0, this.oneTimeHintTimer - dt);
      if (this.oneTimeHintTimer <= 0) {
        this.oneTimeHintId = null;
        this.oneTimeHintEn = null;
        this.oneTimeHintNy = null;
      }
    }
    if (this.mercyCalloutCooldown > 0) this.mercyCalloutCooldown = Math.max(0, this.mercyCalloutCooldown - dt);
    if (this.mercyCalloutTimer > 0) {
      this.mercyCalloutTimer = Math.max(0, this.mercyCalloutTimer - dt);
      if (this.mercyCalloutTimer <= 0) {
        this.mercyCalloutEn = null;
        this.mercyCalloutNy = null;
      }
    }
    if (this.roadblockTelegraphTimer > 0) {
      this.roadblockTelegraphTimer = Math.max(0, this.roadblockTelegraphTimer - dt);
      if (this.roadblockTelegraphTimer <= 0 && this.roadblockActive && !this.roadblockBreached) {
        this.roadblockGroup.visible = true;
      }
    }

    // Pulse visible random roadside check beacons & periodically rotate check spots away from player
    const checkFlash = Math.floor(this.elapsed * 7) % 2 === 0;
    for (const rp of this.randomCheckProps) {
      if (!rp.group.visible) continue;
      const beacons = rp.group.userData.beacons as THREE.Mesh[] | undefined;
      if (beacons) {
        for (const b of beacons) {
          const mat = b.material as THREE.MeshStandardMaterial;
          if (mat) mat.emissiveIntensity = checkFlash ? 2.8 : 0.45;
        }
      }
    }
    for (const chk of this.activeRandomRoadChecks) {
      if (chk.clearedCooldownSec > 0) {
        chk.clearedCooldownSec = Math.max(0, chk.clearedCooldownSec - dt);
      }
    }
    if (
      !this.showcaseActive &&
      this.playerRole === 'driver' &&
      this.pursuitLevel === 0 &&
      this.pullOverGraceTimer <= 0 &&
      !isAirVehicleMode(this.vehicleMode)
    ) {
      this.randomCheckRotationTimer -= dt;
      if (this.randomCheckRotationTimer <= 0) {
        this.rerollRandomChecksAndPatrols(false, 140);
      }
    }

    this.updateTrafficLight(dt);
    this.continuousSimulation.update(dt);
    if (this.playerZ < -260 && !this.aircraftGlbStreamed && this.glbBundle) {
      void this.ensureAircraftGlbs();
    }

    if (this.showcaseActive) {
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      this.showcasePolice990.blueBeaconL.emissiveIntensity = flash ? 3.0 : 0.4;
      this.showcasePolice990.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.0;
      this.legacyShowcasePolice990.blueBeaconL.emissiveIntensity = flash ? 3.0 : 0.4;
      this.legacyShowcasePolice990.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.0;
      this.showcaseDirectorate040.blueBeacon.emissiveIntensity = flash ? 2.6 : 0.5;
      if (this.showcaseDirectorate040.amberBeacon) {
        this.showcaseDirectorate040.amberBeacon.emissiveIntensity = flash ? 0.5 : 2.8;
      }
      this.legacyShowcaseDirectorate040.blueBeacon.emissiveIntensity = flash ? 2.6 : 0.5;
    }

    this.stepRoleActorsAndScans(dt);
    this.stepAircraftEngines(dt);

    if (this.roadblockClearedBannerTimer > 0) {
      this.roadblockClearedBannerTimer = Math.max(0, this.roadblockClearedBannerTimer - dt);
    }
    if (this.ringMilestoneBannerTimer > 0) {
      this.ringMilestoneBannerTimer = Math.max(0, this.ringMilestoneBannerTimer - dt);
      if (this.ringMilestoneBannerTimer <= 0) {
        this.ringMilestoneBanner = null;
      }
    }

    if (this.handlingStatusTimer > 0) {
      this.handlingStatusTimer -= dt;
      if (this.handlingStatusTimer <= 0) {
        this.handlingStatus = this.steeringDamaged
          ? 'steeringDamaged'
          : this.reducedGripTimer > 0
            ? 'reducedGrip'
            : 'none';
      }
    }

    if (this.transitionKind !== 'none') {
      this.stepTransitions(dt);
      if (!this.showcaseActive && this.transitionKind === 'exitingCar') {
        this.stepPoliceAndDirectorate(dt);
      }
    } else if (this.vehicleMode === 'onFoot') {
      this.stepOnFootPhysics(dt);
      if (!this.showcaseActive) this.stepPoliceAndDirectorate(dt);
    } else if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
      this.stepGroundPhysics(dt);
      if (this.inGetawayCar) {
        this.stepGetawayDrive(dt);
      }
      if (!this.showcaseActive) {
        this.stepDrivingRings(dt);
        this.stepRoadObstacles(dt);
        if (this.playerRole === 'driver' && !this.inGetawayCar) {
          this.stepTrafficViolations(dt);
        }
        this.stepPoliceAndDirectorate(dt);
      }
    } else {
      this.stepFlightPhysics(dt);
      this.stepMilitaryPursuit(dt);
      this.stepSkyRings(dt);
    }

    if (!this.showcaseActive) {
      this.stepArcadeChasePoints(dt);
    }

    if (!this.showcaseActive && (this.escapeStage === 'landedOnFoot' || this.escapeStage === 'getawayDrive')) {
      this.stepGroundResponseTimer(dt);
    }

    if (this.showcaseActive && this.showcaseVariant === 'before') {
      this.legacyPlayerCar.root.position.copy(this.playerCar.root.position);
      this.legacyPlayerCar.root.rotation.copy(this.playerCar.root.rotation);
      const ws = (this.playerSpeed * dt) / 0.42;
      for (const w of this.legacyPlayerCar.wheels) {
        w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      }
      this.legacyPlayerCar.steeringWheel.rotation.z = this.steerSmoothed * 0.6;
    }

    if (!this.showcaseActive && this.playerRole === 'driver') {
      this.stepJobs(dt);
      this.stepCareerLevelCheckpoint();
      this.stepCampaignFeatures(dt);
    }
    if (!this.showcaseActive) {
      this.stepAmbientRadio(dt);
      const zone = getZoneInfo(this.playerX, this.playerZ);
      soundEngine.updateDistrictAmbience(zone.districtId, this.timeOfDay, this.playerY);
      if (this.dynamicRadioSwitchCooldown > 0) {
        this.dynamicRadioSwitchCooldown = Math.max(0, this.dynamicRadioSwitchCooldown - dt);
      }
      if (this.dynamicRadioEnabled && this.radioTrack !== 'off' && this.dynamicRadioSwitchCooldown <= 0) {
        const targetTrack = resolveDynamicRadioTrack(zone.id, zone.districtId);
        if (targetTrack !== this.radioTrack) {
          this.radioTrack = targetTrack;
          this.dynamicRadioSwitchCooldown = 4.0;
          soundEngine.setRadioTrack(targetTrack);
          this.callbacks.onDynamicRadioStationChange?.(targetTrack, zone.nameEn, zone.nameNy);
          const meta = getRadioTrackMeta(targetTrack);
          this.emitRadio(
            `${meta.freqLabel} · Dynamic Radio`,
            `Entering ${zone.nameEn} — tuned to ${meta.titleEn} (${meta.genreEn}).`,
            `Mwalowa m’dera la ${zone.nameNy} — wailesi yasinthira ku ${meta.titleNy} (${meta.genreNy}).`,
            'info',
          );
        }
      }
    }
    this.updateLakeBoats();
    const rainWetness =
      this.weather === 'rain' ? Math.max(0.65, this.lastAppliedWeatherMods.intensity) : 0;
    const nightFactor = this.timeOfDay === 'night' ? 1 : this.timeOfDay === 'dawn' ? 0.35 : 0;
    const goldenFactor = this.goldenHourEnabled ? 1 : this.timeOfDay === 'dawn' ? 0.45 : 0;
    const surfaceNow = getDrivableSurfaceDetail(this.playerX, this.playerZ);
    const drivingCarNow = this.vehicleMode === 'car';
    const nearServiceBay = ALL_FUEL_AND_WASH_STOPS.some(
      (s) => Math.hypot(this.playerX - s.x, this.playerZ - s.z) < 8.5,
    );

    // Living characters: crowd props, rain umbrellas, blinking, head-tracking & reactions
    this.characterLife.update({
      dt,
      elapsed: this.elapsed,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerSpeedMs: this.playerSpeed,
      isRaining: this.weather === 'rain',
      sirenNearby: this.pursuitLevel > 0 || (this.playerRole !== 'driver' && this.boosting),
      stadiumGoalTeam:
        this.stadiumState.match.lastGoalTimerSec > 0 ? this.stadiumState.match.lastGoalTeam : null,
      stadiumCenterX: SCORCHERS_STADIUM_CENTER.x,
      stadiumCenterZ: SCORCHERS_STADIUM_CENTER.z,
      getPos: (idx) => {
        const ped = this.pedestrians[idx];
        return ped
          ? {
              x: ped.x,
              y: ped.mesh.position.y,
              z: ped.z,
              heading: ped.mesh.rotation.y,
              visible: ped.active && ped.mesh.visible,
            }
          : { x: 0, y: 0, z: 0, heading: 0, visible: false };
      },
    });

    // Vehicle interior glow, fuel economy, mud/dust buildup & fuel/wash bay service
    const wearEv = stepVehicleWear(this.vehicleWear, {
      dt,
      speedMs: this.playerSpeed,
      surface: surfaceNow,
      isRaining: this.weather === 'rain',
      drivingCar: drivingCarNow,
      boosting: this.boosting,
      nearFuelStation: nearServiceBay,
    });
    if (wearEv.fuelCostKw > 0 && this.cash >= wearEv.fuelCostKw) {
      this.cash -= wearEv.fuelCostKw;
    }
    if (wearEv.completedRefuel) {
      this.spatialCityAudio.playCue('fuel');
      this.emitRadio('Service Bay', 'Tank topped up! Safe travels across Lilongwe.', 'Mafuta adzala! Yendani bwino.', 'info');
    }
    if (wearEv.completedWash) {
      this.spatialCityAudio.playCue('wash');
      this.emitRadio('Car Wash Complete', 'All mountain dust and mud washed spotless!', 'Galimoto yanu yayera kwambiri!', 'info');
    }
    if (this.playerCarInterior) {
      applyVehicleInteriorAndWearVisuals(this.playerCarInterior, this.vehicleWear, {
        nightFactor,
        goldenFactor,
        playerSpeedMs: this.playerSpeed,
      });
    }

    // Atmosphere FX: slanted rain streaks, wet-road tire spray, gravel dust plumes & night windows
    this.atmosphereFX?.update({
      dt,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      playerSpeedMs: this.playerSpeed,
      isRaining: this.weather === 'rain',
      roadWetness: Math.max(rainWetness, this.roadWetnessLevel),
      surface: surfaceNow,
      nightFactor,
      goldenFactor,
      windX: this.lastAppliedWeatherMods.activeEvent === 'lakeBreeze' ? -6.5 : -1.8,
      windZ: 0.9,
      drivingCar: drivingCarNow,
    });

    // Open-world activities: passenger fares, mountain pass time trial + ghost car, stadium fireworks
    if (this.openWorldActivities && !this.showcaseActive) {
      this.lastActivitiesTelemetry = this.openWorldActivities.update({
        dt,
        elapsed: this.elapsed,
        playerX: this.playerX,
        playerY: this.playerY,
        playerZ: this.playerZ,
        playerHeading: this.playerHeading,
        playerSpeedMs: this.playerSpeed,
        drivingCar: drivingCarNow,
        onCashAward: (amountKw, title, msg) => {
          if (amountKw > 0) this.cash += amountKw;
          this.emitRadio(title, msg, msg, 'info');
        },
        onEventCue: (cue) => {
          this.spatialCityAudio.playCue(cue);
        },
      });
    }

    // Mountain tunnel zone detection & pooled ceiling lights (<= 4 active lights total)
    const tunnelSample = sampleTunnelAt(this.playerX, this.playerY, this.playerZ);
    this.inTunnel = tunnelSample.inTunnel;
    this.activeTunnelCode = tunnelSample.inTunnel && tunnelSample.tunnel ? tunnelSample.tunnel.code : null;
    this.activeTunnelWet = Boolean(tunnelSample.inTunnel && tunnelSample.tunnel?.wet);
    this.tunnelGripMult = getTunnelSurfaceGrip(tunnelSample);
    this.tunnelLightPool?.update(this.playerX, this.playerZ);

    // Spatial ambient audio & surface-specific tire audio
    this.spatialCityAudio.setMuted(soundEngine.isMuted());
    if (this.running && !this.paused && !soundEngine.isMuted()) {
      this.spatialCityAudio.unlock();
    }
    this.spatialCityAudio.update({
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerSpeedMs: this.playerSpeed,
      surface: Math.max(rainWetness, this.roadWetnessLevel) > 0.35 ? 'wet' : surfaceNow,
      drivingCar: drivingCarNow,
      nightFactor,
      paused: this.paused || !this.running,
      goalSurge: this.stadiumState.match.lastGoalTimerSec > 0 || this.lastActivitiesTelemetry.honkWaveActive,
      inTunnel: this.inTunnel,
      tunnelWet: this.activeTunnelWet,
    });

    // Lake Malawi sailing dhows & dynamic civic/match-day/weather highway billboards
    this.malawiLandmarks?.update({
      elapsed: this.elapsed,
      malawiGoals: this.stadiumState.match.malawiGoals,
      argentinaGoals: this.stadiumState.match.argentinaGoals,
      matchMinute: this.stadiumState.match.minute,
      weather: this.weather,
      activeWeatherEvent: this.lastAppliedWeatherMods.activeEvent,
      nightFactor,
    });

    this.cityWorld?.update(this.playerX, this.playerZ, this.elapsed, dt, this.graphicsPreset, this.timeOfDay, {
      altitudeM: this.playerY,
      rainWetness,
    });
    this.wildlifeSystem?.update(
      dt,
      this.elapsed,
      this.playerX,
      this.playerZ,
      this.graphicsPreset,
      this.showcaseActive && this.showcaseVariant === 'before',
    );
    this.updateEscapeStage();

    const isAirMode = isAirVehicleMode(this.vehicleMode);
    const airEngineRunning = isAirMode && this.aircraftEngineState[this.vehicleMode as AircraftKind] === 'running';
    const audioMode: 'car' | 'dornier228' | 'gazelle' | 'puma' = isAirMode
      ? this.getAudioAircraftMode(this.vehicleMode as AircraftKind)
      : 'car';
    const lawVehicleSiren =
      (this.playerRole === 'police' || this.playerRole === 'directorate') &&
      this.vehicleMode !== 'onFoot' &&
      (this.boosting ||
        this.policePullOverSent ||
        Boolean(this.directorateScanningPlate) ||
        Boolean(this.scanTargetPlate) ||
        this.handoffInterceptTimer > 0);
    if (
      !this.showcaseActive &&
      this.playerRole === 'driver' &&
      !isAirMode &&
      this.mercyCalloutCooldown <= 0 &&
      (this.pursuitLevel > 0 || this.roadblockTelegraphTimer > 0)
    ) {
      const unitsForCallout: Array<{ x: number; z: number }> = [];
      for (let i = 0; i < this.policeActors.length; i++) {
        if (this.isPoliceActive(i, this.policeActors[i])) {
          unitsForCallout.push({ x: this.policeActors[i].x, z: this.policeActors[i].z });
        }
      }
      for (let i = 0; i < this.directorateActors.length; i++) {
        if (this.isDirectorateActive(i, this.directorateActors[i])) {
          unitsForCallout.push({ x: this.directorateActors[i].x, z: this.directorateActors[i].z });
        }
      }
      const rbDistM =
        this.roadblockActive && !this.roadblockBreached
          ? Math.round(Math.hypot(this.roadblockX - this.playerX, this.roadblockZ - this.playerZ))
          : null;
      const callout = buildMercyTacticalCallout({
        playerX: this.playerX,
        playerZ: this.playerZ,
        playerHeading: this.playerHeading,
        units: unitsForCallout,
        roadblockAheadDistM: rbDistM,
        roadblockTelegraphActive: this.roadblockTelegraphTimer > 0,
      });
      if (callout && callout.en !== this.lastMercyCalloutText) {
        this.lastMercyCalloutText = callout.en;
        this.mercyCalloutEn = callout.en;
        this.mercyCalloutNy = callout.ny;
        this.mercyCalloutTimer = 3.0;
        this.mercyCalloutCooldown = 10.0;
        this.emitRadio('Auntie Mercy', callout.en, callout.ny, 'warning');
      }
    }

    let sirenPan = 0;
    let sirenDoppler = 1;
    let nearestSirenSq = Infinity;
    const rightX = Math.cos(this.playerHeading);
    const rightZ = -Math.sin(this.playerHeading);
    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      const dx = p.x - this.playerX;
      const dz = p.z - this.playerZ;
      const dSq = dx * dx + dz * dz;
      if (dSq < nearestSirenSq) {
        nearestSirenSq = dSq;
        const d = Math.max(1, Math.sqrt(dSq));
        sirenPan = THREE.MathUtils.clamp((dx * rightX + dz * rightZ) / d, -1, 1);
        const relSpd = p.curSpeed - this.playerSpeed * ((fwdX * (-dx / d)) + (fwdZ * (-dz / d)));
        sirenDoppler = THREE.MathUtils.clamp(1 + relSpd / 180, 0.88, 1.14);
      }
    }
    const tyreScrub =
      !isAirMode && this.vehicleMode !== 'onFoot' && !this.rocketActive
        ? THREE.MathUtils.clamp(
            Math.max(
              this.lastSlideIntensity,
              this.hasInput('Space') && Math.abs(this.playerSpeed) > 6 ? 0.55 : 0,
            ),
            0,
            1,
          )
        : 0;

    soundEngine.updateContinuous({
      active: !this.showcaseActive && this.vehicleMode !== 'onFoot' && !this.currentCarDisabled && (!isAirMode || airEngineRunning),
      mode: audioMode,
      speedRatio: isAirMode ? Math.max(0.2, Math.min(1.15, Math.abs(this.playerSpeed) / 36)) : Math.min(1.15, Math.abs(this.playerSpeed) / 36),
      pursuitLevel: this.pursuitLevel,
      altitudeM: this.playerY,
      cargoRatio: this.vehicleMode === 'puma' ? this.flightStates.puma.cargoLoadKg / AIRCRAFT_PROFILES.puma.maxCargoKg : 0,
      sirenActive: !this.showcaseActive && (this.pursuitLevel > 0 || this.plateAlertActive || this.footChaseSirenActive || lawVehicleSiren),
      sirenPan,
      sirenDoppler,
      tyreScrub,
      surfaceType: isAirMode ? 'air' : this.currentSurfaceType,
      proximityRush: this.showcaseActive ? 0 : this.proximityRushIntensity,
      rainWetness: this.roadWetnessLevel,
    });

    // Dynamic wet-asphalt puddle coverage & volumetric vehicle/pursuer lighting
    const isBefore = this.showcaseActive && this.showcaseVariant === 'before';
    const targetRoadWet = isBefore
      ? 0
      : this.weather === 'rain'
        ? Math.max(0.75, this.lastAppliedWeatherMods.intensity)
        : 0;
    this.roadWetnessLevel = THREE.MathUtils.damp(
      this.roadWetnessLevel,
      targetRoadWet,
      this.weather === 'rain' ? 0.55 : 0.14,
      dt,
    );
    this.wetRoadUniforms.uRoadWetness.value = isBefore ? 0 : this.roadWetnessLevel;
    this.wetRoadUniforms.uRoadTime.value = this.elapsed;
    this.wetRoadUniforms.uRainDropIntensity.value =
      !isBefore && this.weather === 'rain' ? Math.max(0.6, this.lastAppliedWeatherMods.intensity) : 0;

    for (let i = 0; i < this.pursuitSpillBuffer.length; i++) {
      this.pursuitSpillPool.release(this.pursuitSpillBuffer[i]);
    }
    this.pursuitSpillBuffer.length = 0;
    if (!isBefore && (this.pursuitLevel > 0 || this.timeOfDay === 'night' || this.weather === 'rain' || this.weather === 'fog')) {
      let best1DistSq = Infinity;
      let best1X = 0;
      let best1Z = 0;
      let best1Heading = 0;
      let best1Kind: 'police' | 'directorate' = 'police';
      let best2DistSq = Infinity;
      let best2X = 0;
      let best2Z = 0;
      let best2Heading = 0;
      let best2Kind: 'police' | 'directorate' = 'police';

      const consider = (dSq: number, x: number, z: number, heading: number, kind: 'police' | 'directorate') => {
        if (dSq >= 6400) return;
        if (dSq < best1DistSq) {
          best2DistSq = best1DistSq;
          best2X = best1X;
          best2Z = best1Z;
          best2Heading = best1Heading;
          best2Kind = best1Kind;
          best1DistSq = dSq;
          best1X = x;
          best1Z = z;
          best1Heading = heading;
          best1Kind = kind;
        } else if (dSq < best2DistSq) {
          best2DistSq = dSq;
          best2X = x;
          best2Z = z;
          best2Heading = heading;
          best2Kind = kind;
        }
      };

      for (let i = 0; i < this.policeActors.length; i++) {
        const p = this.policeActors[i];
        if (!this.isPoliceActive(i, p)) continue;
        consider((p.x - this.playerX) ** 2 + (p.z - this.playerZ) ** 2, p.x, p.z, p.heading, 'police');
      }
      for (let i = 0; i < this.directorateActors.length; i++) {
        const d = this.directorateActors[i];
        if (!this.isDirectorateActive(i, d)) continue;
        consider((d.x - this.playerX) ** 2 + (d.z - this.playerZ) ** 2, d.x, d.z, d.heading, 'directorate');
      }

      if (best1DistSq < Infinity) {
        const slot = this.pursuitSpillPool.acquire();
        slot.x = best1X;
        slot.y = groundHeightAt(best1X, best1Z);
        slot.z = best1Z;
        slot.heading = best1Heading;
        slot.kind = best1Kind;
        this.pursuitSpillBuffer.push(slot);
      }
      if (best2DistSq < Infinity) {
        const slot = this.pursuitSpillPool.acquire();
        slot.x = best2X;
        slot.y = groundHeightAt(best2X, best2Z);
        slot.z = best2Z;
        slot.heading = best2Heading;
        slot.kind = best2Kind;
        this.pursuitSpillBuffer.push(slot);
      }
    }
    const isGroundCar = !isAirMode && this.vehicleMode !== 'onFoot' && !this.currentCarDisabled;
    this.vehicleLighting.update(
      {
        visible: isGroundCar,
        x: this.playerX,
        y: this.playerY,
        z: this.playerZ,
        pitch: this.playerPitch,
        heading: this.playerHeading,
        roll: this.playerRoll,
        timeOfDay: this.timeOfDay,
        weather: this.weather,
        lightsHealthPct: this.vehicleDamage.lights,
        braking: this.lastPlayerBraking,
        boosting: this.boosting,
        emergencyKind:
          this.playerRole === 'police'
            ? 'police'
            : this.playerRole === 'directorate'
              ? 'directorate'
              : 'none',
        sirenActive: lawVehicleSiren,
        elapsed: this.elapsed,
        isTruck: this.vehicleMode === 'truck' && this.playerRole === 'driver',
        beforeVariant: isBefore,
      },
      this.pursuitSpillBuffer,
    );
    this.vehicleLighting.updateStreetlampPools(this.timeOfDay, this.weather, isBefore);
    const useSpotterOrbit = !this.gunshipActive && this.heliSpotterActive && !isAirMode;
    const spotOriginX = useSpotterOrbit ? this.playerX + Math.sin(this.elapsed * 0.45) * 28 : this.gunshipX;
    const spotOriginY = useSpotterOrbit ? groundHeightAt(this.playerX, this.playerZ) + 34 : this.gunshipY;
    const spotOriginZ = useSpotterOrbit ? this.playerZ + Math.cos(this.elapsed * 0.45) * 28 : this.gunshipZ;
    const spotOriginHeading = useSpotterOrbit
      ? Math.atan2(-(this.playerX - spotOriginX), -(this.playerZ - spotOriginZ))
      : this.gunshipHeading;
    const searchlightRes = this.vehicleLighting.updateGunshipSearchlight({
      active: (this.gunshipActive && this.gunshipRig.root.visible) || useSpotterOrbit,
      x: spotOriginX,
      y: spotOriginY,
      z: spotOriginZ,
      heading: spotOriginHeading,
      targetX: this.playerX,
      targetY: groundHeightAt(this.playerX, this.playerZ),
      targetZ: this.playerZ,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      elapsed: this.elapsed,
      beforeVariant: isBefore,
    });
    this.spotlightLocked = searchlightRes.locked && !isInSpotterCover(this.playerX, this.playerZ);
    if (this.spotlightAlertCooldown > 0) this.spotlightAlertCooldown = Math.max(0, this.spotlightAlertCooldown - dt);
    if (this.pitCalloutCooldown > 0) this.pitCalloutCooldown = Math.max(0, this.pitCalloutCooldown - dt);

    // Hide seated character body cleanly in 1st-person RHD cockpit view so head/shoulders never block glass
    const hideCockpitDriver =
      this.playerCameraMode === 'cockpit' &&
      !isAirMode &&
      this.vehicleMode !== 'onFoot' &&
      this.transitionKind === 'none' &&
      !this.showcaseActive &&
      !this.activeStoryBeat;
    const activeChar = this.getActiveCharRig();
    if (hideCockpitDriver) {
      activeChar.root.visible = false;
    } else if (this.vehicleMode !== 'onFoot' || this.transitionKind !== 'none') {
      activeChar.root.visible = true;
    }

    if (this.coopModeKind && this.callbacks.onCoopSyncOut) {
      this.coopSyncAccum += dt;
      if (this.coopSyncAccum >= 0.065) {
        this.coopSyncAccum = 0;
        const isOwner = this.isCoopControlOwner();
        const isAir = this.vehicleMode === 'dornier228';
        this.emitCoopSyncOut({
          sharedCar:
            isOwner && this.coopModeKind !== 'onlinePursuit' && !this.inGetawayCar && (this.vehicleMode === 'car' || this.vehicleMode === 'truck')
              ? {
                  x: this.playerX,
                  y: this.playerY,
                  z: this.playerZ,
                  heading: this.playerHeading,
                  speed: this.playerSpeed,
                  steer: this.steerSmoothed,
                  boostCharge: this.boostCharge,
                  boosting: this.boosting,
                  health: this.playerHealth,
                }
              : undefined,
          sharedAircraft:
            isOwner && this.coopModeKind !== 'onlinePursuit' && isAir
              ? {
                  x: this.playerX,
                  y: this.playerY,
                  z: this.playerZ,
                  heading: this.playerHeading,
                  speed: this.playerSpeed,
                  pitch: this.playerPitch,
                  roll: this.playerRoll,
                  health: this.playerHealth,
                  airborne: this.wasAirborneThisFlight,
                  tookAirFireHit: this.tookAirFireHit,
                  enemyAirHitCount: this.enemyAirHitCount,
                }
              : undefined,
          getawayCar:
            isOwner && this.coopModeKind === 'coopEscape' && this.inGetawayCar
              ? {
                  x: this.playerX,
                  y: this.playerY,
                  z: this.playerZ,
                  heading: this.playerHeading,
                  speed: this.playerSpeed,
                  steer: this.steerSmoothed,
                  health: this.playerHealth,
                  active: true,
                }
              : undefined,
          selectedLandingSite:
            isOwner && this.coopModeKind === 'coopEscape' ? this.selectedLandingSite : undefined,
          playerState: {
            vehicleMode: this.vehicleMode,
            boardedDornier: this.coopBoardedLocal,
            inGetawayCar: this.inGetawayCar,
            x: this.playerX,
            y: this.playerY,
            z: this.playerZ,
            heading: this.playerHeading,
            speed: this.playerSpeed,
            steer: this.steerSmoothed,
            sprinting: this.onFootGait === 'sprint',
            onFootGait: this.onFootGait,
            stamina: Math.round(this.stamina),
            vehicleDisabled: this.currentCarDisabled,
            plateConfirmed: this.plateConfirmed,
            handoffSent: this.handoffSent,
            attemptingCapture: this.captureAttempting,
            captureProgress: Math.round(this.localCaptureProgress),
            directorateFleetId: this.playerRole === 'directorate' ? this.directorateFleetId : undefined,
            doorOpen: this.transitionKind !== 'none',
            health: this.playerHealth,
            cargoIntegrity: this.cargoIntegrity,
            arrivedConvoy: this.coopLocalArrived,
            ringsEarned: this.coopSlot ? this.ringsEarnedBySlot[this.coopSlot] : this.collectedRingIds.size,
          },
        });
      }
    }

    if (!this.showcaseActive) {
      this.stepAmbushSystem(dt);
    }
    if (this.ridgeState.active) {
      this.stepRidgeClearanceSystem(dt);
    }

    this.telemetryAccum += dt;
    if (this.telemetryAccum >= 0.075) {
      this.telemetryAccum = 0;
      this.emitTelemetry();
    }
  }

  private updatePartnerVisuals(dt: number): void {
    if (!this.coopModeKind) return;

    if (this.coopModeKind === 'onlinePursuit') {
      const remDriver = this.onlineRemotePlayers.find((p) => p.role === 'driver' && p.connected);
      const remPolice = this.onlineRemotePlayers.find((p) => p.role === 'police' && p.connected);
      const remDir = this.onlineRemotePlayers.find((p) => p.role === 'directorate' && p.connected);

      if (remDriver) {
        if (remDriver.vehicleMode === 'onFoot') {
          this.remoteDriverCar.root.visible = false;
          this.remoteDriverChar.root.visible = true;
          this.remoteDriverChar.root.position.set(
            THREE.MathUtils.damp(this.remoteDriverChar.root.position.x, remDriver.x, 12, dt),
            remDriver.y,
            THREE.MathUtils.damp(this.remoteDriverChar.root.position.z, remDriver.z, 12, dt),
          );
          this.remoteDriverChar.root.rotation.set(0, remDriver.heading, 0);
          const moving = Math.abs(remDriver.speed) > 0.35;
          posePlayerCharacter(
            this.remoteDriverChar,
            moving ? 'walk' : 'stand',
            this.elapsed * (remDriver.onFootGait === 'sprint' ? 11 : 7),
            0,
            remDriver.onFootGait === 'sprint',
          );
        } else if (remDriver.vehicleMode === 'dornier228') {
          this.remoteDriverCar.root.visible = false;
          this.remoteDriverChar.root.visible = false;
          if (this.playerRole !== 'driver') {
            this.dornierRig.root.position.set(remDriver.x, remDriver.y, remDriver.z);
            this.dornierRig.root.rotation.set(0, remDriver.heading, 0);
            this.dornierRig.propL.rotation.z += dt * 32;
            this.dornierRig.propR.rotation.z -= dt * 32;
          }
        } else {
          this.remoteDriverCar.root.visible = true;
          this.remoteDriverChar.root.visible = false;
          this.remoteDriverCar.root.position.set(
            THREE.MathUtils.damp(this.remoteDriverCar.root.position.x, remDriver.x, 11, dt),
            remDriver.y,
            THREE.MathUtils.damp(this.remoteDriverCar.root.position.z, remDriver.z, 11, dt),
          );
          this.remoteDriverCar.root.rotation.y = remDriver.heading;
          const ws = (remDriver.speed * dt) / 0.42;
          for (const w of this.remoteDriverCar.wheels) {
            w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
          }
        }
      } else {
        this.remoteDriverCar.root.visible = false;
        this.remoteDriverChar.root.visible = false;
      }

      if (remPolice) {
        this.remotePoliceRig.root.visible = true;
        this.remotePoliceRig.root.position.set(
          THREE.MathUtils.damp(this.remotePoliceRig.root.position.x, remPolice.x, 11, dt),
          remPolice.y,
          THREE.MathUtils.damp(this.remotePoliceRig.root.position.z, remPolice.z, 11, dt),
        );
        this.remotePoliceRig.root.rotation.y = remPolice.heading;
        const flash = Math.floor(this.elapsed * 9) % 2 === 0;
        this.remotePoliceRig.blueBeaconL.emissiveIntensity = flash ? 3.0 : 0.4;
        this.remotePoliceRig.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.0;
      } else {
        this.remotePoliceRig.root.visible = false;
      }

      if (remDir) {
        this.remoteDirectorateRig.root.visible = true;
        this.remoteDirectorateRig.root.position.set(
          THREE.MathUtils.damp(this.remoteDirectorateRig.root.position.x, remDir.x, 11, dt),
          remDir.y,
          THREE.MathUtils.damp(this.remoteDirectorateRig.root.position.z, remDir.z, 11, dt),
        );
        this.remoteDirectorateRig.root.rotation.y = remDir.heading;
      } else {
        this.remoteDirectorateRig.root.visible = false;
      }
      return;
    }

    if (this.coopModeKind === 'coopConvoy') {
      this.partnerCar.root.visible = true;
      this.partnerCar.root.position.set(
        THREE.MathUtils.damp(this.partnerCar.root.position.x, this.coopPartnerPos.x, 10, dt),
        this.coopPartnerPos.y,
        THREE.MathUtils.damp(this.partnerCar.root.position.z, this.coopPartnerPos.z, 10, dt),
      );
      this.partnerCar.root.rotation.y = this.coopPartnerPos.h;
      const wheelSpin = (this.coopPartnerPos.speed * dt) / 0.42;
      for (const w of this.partnerCar.wheels) {
        w.rotation.x -= wheelSpin * ((w.userData.wheelSpinSign as number) ?? 1);
      }
      posePlayerCharacter(this.partnerChar, 'sit', this.elapsed, this.coopPartnerPos.steer, false);
      return;
    }

    // Co-op Escape: show partner inside car, on foot at airstrip, or in Dornier cockpit!
    const activeRig = this.groundBodyChoice === 'truck' ? this.playerTruck : this.playerCar;
    if (this.coopPartnerMode === 'onFoot') {
      if (this.partnerChar.root.parent !== this.scene) {
        this.scene.add(this.partnerChar.root);
      }
      this.partnerChar.root.visible = true;
      this.partnerChar.root.position.set(
        THREE.MathUtils.damp(this.partnerChar.root.position.x, this.coopPartnerPos.x, 12, dt),
        this.coopPartnerPos.y,
        THREE.MathUtils.damp(this.partnerChar.root.position.z, this.coopPartnerPos.z, 12, dt),
      );
      this.partnerChar.root.rotation.set(0, this.coopPartnerPos.h, 0);
      const moving = Math.abs(this.coopPartnerPos.speed) > 0.3;
      posePlayerCharacter(
        this.partnerChar,
        moving ? 'walk' : 'stand',
        this.elapsed * (this.coopPartnerPos.sprinting ? 11 : 7),
        0,
        this.coopPartnerPos.sprinting,
      );
    } else if (this.coopPartnerMode === 'dornier228') {
      const mount =
        this.coopDriverPilotSlot !== this.coopSlot
          ? this.dornierRig.pilotSeatMount
          : this.dornierRig.copilotSeatMount;
      if (this.partnerChar.root.parent !== mount) {
        mount.add(this.partnerChar.root);
      }
      this.partnerChar.root.position.set(0, 0, 0);
      this.partnerChar.root.rotation.set(0, 0, 0);
      this.partnerChar.root.visible = true;
      posePlayerCharacter(this.partnerChar, 'sit', this.elapsed, 0, false);
    } else {
      const seat =
        this.coopDriverPilotSlot !== this.coopSlot
          ? activeRig.seatMount
          : activeRig.passengerSeatMount;
      if (this.partnerChar.root.parent !== seat) {
        seat.add(this.partnerChar.root);
      }
      this.partnerChar.root.position.set(0, 0, 0);
      this.partnerChar.root.rotation.set(0, 0, 0);
      this.partnerChar.root.visible = true;
      posePlayerCharacter(this.partnerChar, 'sit', this.elapsed, this.steerSmoothed, false);
    }
  }

  private lerpAngle(a: number, b: number, t: number): number {
    const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
    return a + diff * t;
  }

  private applyRenderInterpolation(alpha: number): {
    x: number;
    y: number;
    z: number;
    heading: number;
    pitch: number;
    roll: number;
  } {
    const t = Math.min(1, Math.max(0, alpha));
    const ix = this.prevPlayerX + (this.playerX - this.prevPlayerX) * t;
    const iy = this.prevPlayerY + (this.playerY - this.prevPlayerY) * t;
    const iz = this.prevPlayerZ + (this.playerZ - this.prevPlayerZ) * t;
    const ih = this.lerpAngle(this.prevPlayerHeading, this.playerHeading, t);
    const ipitch = this.prevPlayerPitch + (this.playerPitch - this.prevPlayerPitch) * t;
    const iroll = this.prevPlayerRoll + (this.playerRoll - this.prevPlayerRoll) * t;

    if (this.transitionKind === 'none') {
      if (this.vehicleMode === 'onFoot') {
        const charRig = this.getActiveCharRig();
        charRig.root.position.set(ix, iy, iz);
        charRig.root.rotation.set(0, ih, 0);
      } else if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
        const hoverRig = this.getActiveHoverBikeRig();
        if (hoverRig) {
          hoverRig.root.position.set(ix, iy, iz);
          hoverRig.root.rotation.set(ipitch, ih, 0);
          hoverRig.chassisTilt.rotation.z = iroll;
        } else {
          const rig = this.getActiveGroundRig();
          rig.root.position.set(ix, iy, iz);
          rig.root.rotation.set(ipitch, ih, iroll);
        }
      } else if (this.vehicleMode === 'dornier228') {
        this.dornierRig.root.position.set(ix, iy, iz);
        this.dornierRig.root.rotation.set(0, ih, 0);
        this.dornierRig.bodyTilt.rotation.set(ipitch, 0, iroll);
      } else if (this.vehicleMode === 'gazelle') {
        this.gazelleRig.root.position.set(ix, iy, iz);
        this.gazelleRig.root.rotation.set(0, ih, 0);
        this.gazelleRig.bodyTilt.rotation.set(ipitch, 0, iroll);
      } else if (this.vehicleMode === 'puma') {
        this.pumaRig.root.position.set(ix, iy, iz);
        this.pumaRig.root.rotation.set(0, ih, 0);
        this.pumaRig.bodyTilt.rotation.set(ipitch, 0, iroll);
      } else if (isAirVehicleMode(this.vehicleMode)) {
        const extraRig = this.extraAircraftRigs.get(this.vehicleMode);
        if (extraRig) {
          extraRig.root.position.set(ix, iy, iz);
          extraRig.root.rotation.set(0, ih, 0);
          extraRig.bodyTilt.rotation.set(ipitch, 0, iroll);
        }
      }
    }

    for (const tr of this.trafficActors) {
      if (!tr.active || !tr.mesh.visible) continue;
      const tx = tr.prevX + (tr.x - tr.prevX) * t;
      const tz = tr.prevZ + (tr.z - tr.prevZ) * t;
      const th = this.lerpAngle(tr.prevHeading, tr.heading, t);
      tr.mesh.position.set(tx, groundHeightAt(tx, tz), tz);
      tr.mesh.rotation.y = th;
    }

    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      const px = p.prevX + (p.x - p.prevX) * t;
      const pz = p.prevZ + (p.z - p.prevZ) * t;
      const ph = this.lerpAngle(p.prevHeading, p.heading, t);
      p.rig.root.position.set(px, groundHeightAt(px, pz), pz);
      p.rig.root.rotation.y = ph;
    }

    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (!this.isDirectorateActive(i, d)) continue;
      const dx = d.prevX + (d.x - d.prevX) * t;
      const dz = d.prevZ + (d.z - d.prevZ) * t;
      const dh = this.lerpAngle(d.prevHeading, d.heading, t);
      d.rig.root.position.set(dx, groundHeightAt(dx, dz), dz);
      d.rig.root.rotation.y = dh;
    }

    for (const hb of this.hoverBikeActors) {
      const hx = hb.prevX + (hb.x - hb.prevX) * t;
      const hz = hb.prevZ + (hb.z - hb.prevZ) * t;
      const hh = this.lerpAngle(hb.prevHeading, hb.heading, t);
      hb.rig.root.position.set(hx, groundHeightAt(hx, hz), hz);
      hb.rig.root.rotation.y = hh;
    }

    for (const fc of this.policeFootChasers) {
      if (!fc.active) continue;
      const fx = fc.prevX + (fc.x - fc.prevX) * t;
      const fz = fc.prevZ + (fc.z - fc.prevZ) * t;
      const fh = this.lerpAngle(fc.prevHeading, fc.heading, t);
      fc.rig.root.position.set(fx, groundHeightAt(fx, fz), fz);
      fc.rig.root.rotation.set(0, fh, 0);
    }

    for (const fc of this.directorateFootChasers) {
      if (!fc.active) continue;
      const fx = fc.prevX + (fc.x - fc.prevX) * t;
      const fz = fc.prevZ + (fc.z - fc.prevZ) * t;
      const fh = this.lerpAngle(fc.prevHeading, fc.heading, t);
      fc.rig.root.position.set(fx, groundHeightAt(fx, fz), fz);
      fc.rig.root.rotation.set(0, fh, 0);
    }

    if (this.gunshipActive) {
      const gx = this.prevGunshipX + (this.gunshipX - this.prevGunshipX) * t;
      const gy = this.prevGunshipY + (this.gunshipY - this.prevGunshipY) * t;
      const gz = this.prevGunshipZ + (this.gunshipZ - this.prevGunshipZ) * t;
      const gh = this.lerpAngle(this.prevGunshipHeading, this.gunshipHeading, t);
      this.gunshipRig.root.position.set(gx, gy, gz);
      this.gunshipRig.root.rotation.y = gh;
    }

    return { x: ix, y: iy, z: iz, heading: ih, pitch: ipitch, roll: iroll };
  }

  private stepAircraftEngines(dt: number): void {
    if (this.aircraftReadyBannerTimer > 0) {
      this.aircraftReadyBannerTimer = Math.max(0, this.aircraftReadyBannerTimer - dt);
    }
    for (const kind of AIRCRAFT_KIND_ORDER) {
      const state = this.aircraftEngineState[kind];
      if (state === 'starting') {
        this.aircraftEngineProgress[kind] = Math.min(1, this.aircraftEngineProgress[kind] + dt / 1.55);
        if (this.aircraftEngineProgress[kind] >= 1) {
          this.aircraftEngineProgress[kind] = 1;
          this.aircraftEngineState[kind] = 'running';
          this.aircraftReadyBannerTimer = 2.8;
          soundEngine.playChime('success');
          if (this.vehicleMode === kind) {
            this.emitRadio(
              'Flight Deck',
              'Ready to Fly! Advance throttle / collective to taxi and lift off.',
              'Ndege yakonzeka kuuluka! Kankhirani throttle kuti muyende.',
              'info',
            );
          }
        }
      } else if (state === 'running') {
        this.aircraftEngineProgress[kind] = 1;
      } else if (state === 'shuttingDown') {
        this.aircraftEngineProgress[kind] = Math.max(0, this.aircraftEngineProgress[kind] - dt / 1.5);
        if (this.aircraftEngineProgress[kind] <= 0) {
          this.aircraftEngineProgress[kind] = 0;
          this.aircraftEngineState[kind] = 'off';
          soundEngine.playChime('radio');
          if (this.vehicleMode === kind) {
            this.emitRadio(
              'Flight Deck',
              'Engine Off — propellers/rotors stopped. Press [E] or tap Exit Aircraft!',
              'Injini yazimitsidwa — mapropela aima. Dinikizani [E] kuti mutuluke!',
              'info',
            );
          }
        }
      } else {
        this.aircraftEngineProgress[kind] = 0;
      }

      const spin = this.aircraftEngineProgress[kind];
      if (spin > 0.001) {
        if (kind === 'dornier228') {
          const speedBoost = this.vehicleMode === 'dornier228' ? Math.abs(this.playerSpeed) * 0.45 : 0;
          const propOmega = spin * (28 + speedBoost);
          this.dornierRig.propL.rotation.z += propOmega * dt;
          this.dornierRig.propR.rotation.z -= propOmega * dt;
        } else if (kind === 'gazelle') {
          this.gazelleRig.mainRotor.rotation.y += spin * 28 * dt;
          this.gazelleRig.tailRotor.rotation.x += spin * 36 * dt;
        } else if (kind === 'puma') {
          this.pumaRig.mainRotor.rotation.y += spin * 22 * dt;
          this.pumaRig.tailRotor.rotation.x += spin * 30 * dt;
        } else {
          const extraRig = this.extraAircraftRigs.get(kind);
          if (extraRig) {
            const axis = AIRCRAFT_GLB_SPECS[kind].propSpinAxis;
            const speedBoost = this.vehicleMode === kind ? Math.abs(this.playerSpeed) * 0.45 : 0;
            const propOmega = spin * (28 + speedBoost);
            for (const prop of extraRig.propellers) {
              prop.rotation[axis] += propOmega * dt;
            }
            for (const mr of extraRig.mainRotors) {
              mr.rotation.y += spin * 26 * dt;
            }
            for (const tr of extraRig.tailRotors) {
              tr.rotation.x += spin * 34 * dt;
            }
          }
        }
      }

      const bodyTilt =
        kind === 'dornier228'
          ? this.dornierRig.bodyTilt
          : kind === 'gazelle'
            ? this.gazelleRig.bodyTilt
            : kind === 'puma'
              ? this.pumaRig.bodyTilt
              : this.extraAircraftRigs.get(kind)?.bodyTilt;
      if (bodyTilt) {
        const fs = this.flightStates[kind];
        const gY = Math.max(0, groundHeightAt(fs.x, fs.z));
        updateAircraftVisualState(bodyTilt, {
          elapsedSec: this.elapsed,
          engineProgress: spin,
          throttlePct: fs.throttlePct,
          airspeedMs: fs.airspeedMs,
          forwardSpeedMs: fs.forwardSpeedMs,
          grounded: fs.grounded,
          aglM: Math.max(0, fs.y - gY),
          timeOfDay: this.timeOfDay,
          weather: this.weather,
          dt,
          gearRetractFraction: isFixedWingKind(kind)
            ? kind === this.vehicleMode
              ? this.gearDown
                ? 0
                : 1
              : 0
            : undefined,
        });
      }
    }

    if (this.controlTowerRadar) {
      this.controlTowerRadar.rotation.y += dt * 1.15;
    }
    for (let i = 0; i < this.airfieldAnimHooks.windsockPivots.length; i++) {
      const pivot = this.airfieldAnimHooks.windsockPivots[i];
      const cone = this.airfieldAnimHooks.windsockCones[i];
      const gust = Math.sin(this.elapsed * 2.1 + i * 1.3) * 0.14 + Math.sin(this.elapsed * 5.4 + i) * 0.05;
      pivot.rotation.y = 0.55 + gust;
      if (cone) {
        cone.rotation.x = 0.14 + Math.cos(this.elapsed * 3.8 + i) * 0.06;
      }
    }

    if (this.getawayBeacon.visible) {
      this.getawayBeacon.rotation.y += dt * 1.4;
    }
    if (this.checkpointArchMesh.visible) {
      this.checkpointArchMesh.children[3].rotation.y += dt * 1.2;
    }
    if (this.samDangerMesh.visible) {
      const pulse = 1 + Math.sin(this.elapsed * 9) * 0.05;
      this.samDangerMesh.scale.set(this.samDangerRadius * pulse, 1, this.samDangerRadius * pulse);
    }
  }

  private updateEscapeStage(): void {
    if (this.escapeStage === 'completed') return;
    if (this.inGetawayCar || this.escapeStage === 'getawayDrive') {
      this.escapeStage = 'getawayDrive';
      return;
    }
    if (this.escapeStage === 'landedOnFoot') {
      return;
    }
    if (this.vehicleMode === 'dornier228') {
      this.escapeStage = this.playerY > 4.5 || this.wasAirborneThisFlight ? 'airborne' : 'takeoff';
    } else if (this.vehicleMode === 'onFoot') {
      this.escapeStage = 'onFoot';
    } else if (this.playerZ <= -335) {
      this.escapeStage = 'airstripCar';
    } else if (this.playerZ <= 195) {
      this.escapeStage = 'highway';
    } else {
      this.escapeStage = 'market';
    }
  }

  private stepTransitions(dt: number): void {
    this.transitionTimer += dt;
    const t = Math.min(1, this.transitionTimer / this.transitionDuration);
    const charRig = this.getActiveCharRig();
    const activeRig = this.transitionTargetGetaway ? this.getawayCarRig : this.getActiveGroundRig();
    const targetSpare = this.transitionTargetSpareId
      ? this.spareCarActors.find((s) => s.def.id === this.transitionTargetSpareId) || null
      : null;

    const hoverRig = this.getActiveHoverBikeRig();
    const isDriverSide = this.coopModeKind !== 'coopEscape' || this.isCoopControlOwner();
    const doorRig = targetSpare ? targetSpare.rig : activeRig;
    const doorPivot =
      hoverRig && !this.transitionTargetGetaway && !targetSpare
        ? null
        : !isDriverSide && 'passengerDoorPivot' in doorRig
          ? doorRig.passengerDoorPivot
          : doorRig.driverDoorPivot;
    const openAngle = isDriverSide ? -1.05 : 1.05;

    if (this.transitionKind === 'exitingCar') {
      const openFrac = THREE.MathUtils.smoothstep(t, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 1));
      const doorAngle = openFrac * openAngle;
      if (doorPivot) doorPivot.rotation.y = doorAngle;

      const moveT = THREE.MathUtils.clamp((t - 0.15) / 0.7, 0, 1);
      const easeT = moveT * moveT * (3 - 2 * moveT);
      charRig.root.position.lerpVectors(this.transitionStartPos, this.transitionEndPos, easeT);
      posePlayerCharacter(charRig, moveT > 0.1 && moveT < 0.9 ? 'walk' : 'stand', moveT * 6, 0, false);
      if (t < 0.72) playCharacterClip(charRig, 'enterExit', 0.1);
      else playCharacterClip(charRig, null, 0.14);

      if (t >= 1) {
        if (doorPivot) doorPivot.rotation.y = 0;
        this.transitionKind = 'none';
        this.vehicleMode = 'onFoot';
        this.inGetawayCar = false;
        this.playerX = this.transitionEndPos.x;
        this.playerY = this.transitionEndPos.y;
        this.playerZ = this.transitionEndPos.z;
        playCharacterClip(charRig, null, 0.12);
        posePlayerCharacter(charRig, 'stand', 0, 0, false);
        this.emitRadio(
          this.playerRole === 'police' ? 'On-Foot Intercept' : 'On Foot',
          this.playerRole === 'police'
            ? hoverRig
              ? 'Dismounted Hover Bike! Sprint [Shift] toward the suspect & press/hold [E] to capture!'
              : 'Out of patrol pickup! Sprint [Shift] toward the suspect & press/hold [E] to capture!'
            : this.currentCarDisabled
              ? 'Escaped disabled car! Sprint to a green Spare Car [E] or reach Chisamba Dornier 228!'
              : 'On foot! Walk [Alt], Run [WASD], Sprint [Shift] — enter a Spare Car or board the Dornier 228 [E]!',
          this.playerRole === 'police'
            ? 'Mwatuluka m’galimoto! Thamangirani wothawayo ndikudina [E] kumugwira!'
            : 'Muli pansi! Pezani galimoto yobiriwira kapena Dornier 228 ndikudina [E]!',
          'info',
        );
        this.emitTelemetry();
      }
    } else if (this.transitionKind === 'enteringCar') {
      const openFrac = THREE.MathUtils.smoothstep(t, 0, 0.35) * (1 - THREE.MathUtils.smoothstep(t, 0.72, 1));
      const doorAngle = openFrac * openAngle;
      if (doorPivot) doorPivot.rotation.y = doorAngle;

      const moveT = THREE.MathUtils.clamp((t - 0.1) / 0.72, 0, 1);
      const easeT = moveT * moveT * (3 - 2 * moveT);
      charRig.root.position.lerpVectors(this.transitionStartPos, this.transitionEndPos, easeT);
      if (t > 0.28) playCharacterClip(charRig, 'enterExit', 0.12);
      else posePlayerCharacter(charRig, 'walk', moveT * 6, 0, false);
      if (t >= 1) playCharacterClip(charRig, null, 0.1);

      if (t >= 1) {
        if (doorPivot) doorPivot.rotation.y = 0;
        this.transitionKind = 'none';

        if (this.transitionTargetGetaway) {
          this.transitionTargetGetaway = false;
          this.inGetawayCar = true;
          this.escapeStage = 'getawayDrive';
          this.vehicleMode = 'car';
          this.currentCarDisabled = false;
          this.playerHealth = 100;
          this.boostCharge = 100;
          this.steeringDamaged = false;
          this.steeringDamagePull = 0;
          this.handlingStatus = 'none';
          this.getawayBeacon.visible = false;

          const site = LANDING_SITES[this.selectedLandingSite];
          this.parkedCarX = site.getawayCar.x;
          this.parkedCarY = site.elevationY;
          this.parkedCarZ = site.getawayCar.z;
          this.parkedCarHeading = site.getawayCar.heading;
          this.getawayCarRig.root.position.set(this.parkedCarX, this.parkedCarY, this.parkedCarZ);
          this.getawayCarRig.root.rotation.set(0, this.parkedCarHeading, 0);

          const seat = isDriverSide ? this.getawayCarRig.seatMount : this.getawayCarRig.passengerSeatMount;
          seat.add(charRig.root);
          charRig.root.position.set(0, 0, 0);
          charRig.root.rotation.set(0, 0, 0);
          posePlayerCharacter(charRig, 'sit', 0, 0, false);

          this.playerX = this.parkedCarX;
          this.playerY = this.parkedCarY;
          this.playerZ = this.parkedCarZ;
          this.playerHeading = this.parkedCarHeading;
          onVehicleDisguiseSwap(this.evidenceConf, false);
          this.usedVehicleSwapInRun = true;
          soundEngine.playChime('success');
          this.emitRadio(
            'Getaway Escape',
            'In the Getaway Car! Dodge the road barrier and race through the green Exit Checkpoint!',
            'Mwakwera galimoto yopulumukira! Pewani chotsekera ndikufika ku Exit Checkpoint!',
            'info',
          );
          this.emitTelemetry();
          return;
        }

        if (targetSpare) {
          // Swap into Spare Car, leave old wrecked shell if needed, and preserve pursuit/offences/rings/boost!
          if (this.currentCarDisabled) {
            this.disabledCarHullVisible = true;
            this.disabledCarHull.root.visible = true;
            this.disabledCarHull.root.position.set(this.parkedCarX, this.parkedCarY, this.parkedCarZ);
            this.disabledCarHull.root.rotation.set(0, this.parkedCarHeading, 0);
          }
          targetSpare.taken = true;
          targetSpare.rig.root.visible = false;
          targetSpare.ring.visible = false;
          this.groundBodyChoice = 'car';
          this.vehicleMode = 'car';
          this.currentCarDisabled = false;
          this.playerHealth = 100;
          this.vehicleStability = createVehicleStabilityState();
          resetVehiclePowertrainState(this.vehiclePowertrain);
          resetVehicleTurningState(this.vehicleTurning);
          resetVehicleSuspensionState(this.vehicleSuspension, groundHeightAt(targetSpare.def.x, targetSpare.def.z));
          this.lastSlideIntensity = 0;
          this.playerLateralSpeed = 0;
          this.crashDamage.resetAll(groundHeightAt(targetSpare.def.x, targetSpare.def.z));
          this.playerCar.root.scale.set(1, 1, 1);
          this.steeringDamaged = false;
          this.steeringDamagePull = 0;
          this.handlingStatus = 'none';
          this.playerTruck.root.visible = false;
          this.playerCar.root.visible = true;

          const sy = groundHeightAt(targetSpare.def.x, targetSpare.def.z);
          this.parkedCarX = targetSpare.def.x;
          this.parkedCarY = sy;
          this.parkedCarZ = targetSpare.def.z;
          this.parkedCarHeading = targetSpare.def.heading;
          this.playerCar.root.position.set(this.parkedCarX, this.parkedCarY, this.parkedCarZ);
          this.playerCar.root.rotation.set(0, this.parkedCarHeading, 0);

          this.playerCar.seatMount.add(charRig.root);
          charRig.root.position.set(0, 0, 0);
          charRig.root.rotation.set(0, 0, 0);
          posePlayerCharacter(charRig, 'sit', 0, 0, false);

          this.playerX = this.parkedCarX;
          this.playerY = this.parkedCarY;
          this.playerZ = this.parkedCarZ;
          this.playerHeading = this.parkedCarHeading;
          this.transitionTargetSpareId = null;
          onVehicleDisguiseSwap(this.evidenceConf, false);
          this.usedVehicleSwapInRun = true;
          if (this.pursuitLevel > 0 && this.evidenceConf.overall < RECOGNITION_THRESHOLD) {
            this.pursuitEscapeProgress = Math.max(this.pursuitEscapeProgress, 0.32);
          }

          soundEngine.playChime('success');
          this.emitRadio(
            'Vehicle Swap',
            `Entered ${targetSpare.def.label}! Vehicle confidence dropped to ${this.evidenceConf.vehicle}% — break sight to evade!`,
            `Mwakwera ${targetSpare.def.label}! Umboni wa galimoto watsika kufika ${this.evidenceConf.vehicle}%!`,
            'info',
          );
          this.emitTelemetry();
          return;
        }

        this.vehicleMode = this.groundBodyChoice;
        if (hoverRig) {
          charRig.root.visible = false;
          hoverRig.rider.root.visible = true;
        } else {
          const seat =
            !isDriverSide && 'passengerSeatMount' in activeRig ? activeRig.passengerSeatMount : activeRig.seatMount;
          seat.add(charRig.root);
          charRig.root.position.set(0, 0, 0);
          charRig.root.rotation.set(0, 0, 0);
          charRig.root.visible = true;
          posePlayerCharacter(charRig, 'sit', 0, 0, false);
        }
        this.playerX = this.parkedCarX;
        this.playerY = this.parkedCarY;
        this.playerZ = this.parkedCarZ;
        this.playerHeading = this.parkedCarHeading;
        this.emitTelemetry();
      }
    } else if (this.transitionKind === 'boardingAircraft' || this.transitionKind === 'exitingAircraft') {
      const aircraftRig = this.getAircraftRigAny(this.transitionTargetAircraft);
      const doorAngle = t < 0.35 ? (t / 0.35) * 1.15 : t > 0.75 ? ((1 - t) / 0.25) * 1.15 : 1.15;
      if (aircraftRig && 'cabinDoorPivot' in aircraftRig) {
        aircraftRig.cabinDoorPivot.rotation.y = doorAngle;
      }

      const moveT = THREE.MathUtils.clamp((t - 0.1) / 0.75, 0, 1);
      const easeT = moveT * moveT * (3 - 2 * moveT);
      charRig.root.position.lerpVectors(this.transitionStartPos, this.transitionEndPos, easeT);
      posePlayerCharacter(charRig, 'walk', moveT * 7, 0, true);

      if (t >= 1) {
        if (aircraftRig && 'cabinDoorPivot' in aircraftRig) {
          aircraftRig.cabinDoorPivot.rotation.y = 0;
        }
        const kind = this.transitionKind;
        this.transitionKind = 'none';
        if (kind === 'boardingAircraft') {
          this.boardAircraft(this.transitionTargetAircraft);
        } else {
          this.vehicleMode = 'onFoot';
          this.playerX = this.transitionEndPos.x;
          this.playerY = this.transitionEndPos.y;
          this.playerZ = this.transitionEndPos.z;
          this.playerSpeed = 0;
          this.playerVertVel = 0;
          this.keys.clear();
          this.virtualKeys.clear();
          this.touchJoyX = 0;
          this.touchJoyY = 0;
          posePlayerCharacter(charRig, 'stand', 0, 0, false);

          if (this.escapeStage === 'landedOnFoot' && !this.getawayCarRevealed) {
            this.getawayCarRevealed = true;
            const site = LANDING_SITES[this.selectedLandingSite];
            this.getawayBeacon.visible = true;
            this.getawayBeacon.position.set(site.getawayCar.x, site.elevationY, site.getawayCar.z);
            const distM = Math.round(Math.hypot(site.getawayCar.x - this.playerX, site.getawayCar.z - this.playerZ));
            soundEngine.playChime('success');
            this.emitRadio(
              'Escape Intel',
              `Getaway Car revealed ${distM}m away at the yellow beacon! Sprint [Shift] to reach it before ground units arrive!`,
              `Galimoto yopulumukira yaoneka pamtunda wa ${distM}m! Thamangirani ku kuwala kwachikasu!`,
              'info',
            );
          } else {
            this.emitRadio(
              'On Foot',
              `Exited ${this.transitionTargetAircraft === 'dornier228' ? 'Dornier 228' : this.transitionTargetAircraft === 'gazelle' ? 'Gazelle' : 'Puma'}. Walk, run, sprint, or reboard [E] anytime.`,
              'Mwatuluka m’ndege. Mutha kuyenda kapena kukweranso ndi [E].',
              'info',
            );
          }
          this.emitTelemetry();
        }
      }
    }
  }

  private stepOnFootPhysics(dt: number): void {
    const charRig = this.getActiveCharRig();
    const joyMag = Math.min(1, Math.hypot(this.touchJoyX, this.touchJoyY));
    const hasTouchJoy = joyMag > 0.08;

    const kbdFwd =
      (this.hasInput('KeyW') || this.hasInput('ArrowUp') ? 1 : 0) -
      (this.hasInput('KeyS') || this.hasInput('ArrowDown') ? 1 : 0);
    const kbdTurn =
      (this.hasInput('KeyA') || this.hasInput('ArrowLeft') ? 1 : 0) -
      (this.hasInput('KeyD') || this.hasInput('ArrowRight') ? 1 : 0);

    const fwd = hasTouchJoy ? this.touchJoyY : kbdFwd;
    const turn = hasTouchJoy ? -this.touchJoyX : kbdTurn;

    const wantsSprint = this.hasInput('ShiftLeft') || this.hasInput('ShiftRight');
    const wantsWalk =
      this.hasInput('AltLeft') || this.hasInput('AltRight') || (hasTouchJoy && joyMag < 0.55 && !wantsSprint);
    const movingIntent = Math.abs(fwd) > 0.08 || (hasTouchJoy && joyMag > 0.12);

    let activeSprint = false;
    if (wantsSprint && movingIntent && !this.sprintExhausted && this.stamina > 2) {
      activeSprint = true;
      this.stamina = Math.max(0, this.stamina - 28 * dt);
      if (this.stamina <= 0.1) {
        this.sprintExhausted = true;
      }
    } else {
      this.stamina = Math.min(100, this.stamina + 18 * dt);
      if (this.stamina >= 22) {
        this.sprintExhausted = false;
      }
    }

    this.onFootGait = activeSprint ? 'sprint' : wantsWalk ? 'walk' : 'run';
    const gaitSpeed = activeSprint ? 11.6 : wantsWalk ? 3.4 : 6.6;

    this.playerHeading += turn * 2.5 * dt;
    const targetSpeed = fwd * gaitSpeed;
    this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 11, dt);

    const vx = -Math.sin(this.playerHeading) * this.playerSpeed;
    const vz = -Math.cos(this.playerHeading) * this.playerSpeed;
    const clampedX = THREE.MathUtils.clamp(this.playerX + vx * dt, WORLD_BOUNDS.minX + 12, WORLD_BOUNDS.maxX - 18);
    const clampedZ = THREE.MathUtils.clamp(this.playerZ + vz * dt, WORLD_BOUNDS.minZ + 18, WORLD_BOUNDS.maxZ - 20);
    if (isInLakeMalawiWater(clampedX, clampedZ)) {
      this.playerSpeed = 0;
    } else {
      const footTargetSurface = resolveGradeSeparatedSurfaceElevation(
        clampedX,
        clampedZ,
        this.playerY,
        this.marketPavementFloorY(clampedX, clampedZ),
      );
      const resolved = this.sweepStaticColliders(
        this.playerX,
        this.playerZ,
        clampedX,
        clampedZ,
        0.42,
        this.playerY + 0.9,
        footTargetSurface.elevation + 0.9,
      );
      this.playerX = resolved.x;
      this.playerZ = resolved.z;
    }
    const pavementY = this.marketPavementFloorY(this.playerX, this.playerZ);
    const footFallRes = this.crashDamage.stepOnFootFall(
      dt,
      this.prevPlayerX,
      this.prevPlayerY,
      this.prevPlayerZ,
      this.playerX,
      this.playerZ,
      vx,
      vz,
      (sx, sz, ry) => resolveGradeSeparatedSurfaceElevation(sx, sz, ry, this.marketPavementFloorY(sx, sz)).elevation,
    );
    this.playerY = footFallRes.y;
    this.playerVertVel = this.crashDamage.onFootFall.vy;
    if (footFallRes.hitKillZone && !this.showcaseActive) {
      this.endRunWithResult('wrecked');
      return;
    }
    if (Math.abs(this.playerY - pavementY) < 0.1 && this.crashDamage.onFootFall.grounded) {
      this.playerVertVel = 0;
    }
    this.totalDistanceM += Math.abs(this.playerSpeed) * dt;

    charRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    charRig.root.rotation.order = 'YXZ';
    charRig.root.rotation.set(0, this.playerHeading, 0);

    const moving = Math.abs(this.playerSpeed) > 0.35;
    if (moving) {
      const animRate = activeSprint ? 11.5 : wantsWalk ? 4.4 : 7.4;
      this.walkAnimPhase += dt * animRate;
      posePlayerCharacter(charRig, 'walk', this.walkAnimPhase, 0, activeSprint);
    } else {
      posePlayerCharacter(charRig, 'stand', this.elapsed * 2, 0, false);
    }
  }

  private updateDynamicWeather(dt: number): void {
    const districtId = getDistrictAt(this.playerX, this.playerZ).id;
    const res = this.weatherController.update(dt, {
      weather: this.weather,
      timeOfDay: this.timeOfDay,
      districtId,
      reducedMotion: this.assistSettings.reducedMotion,
      activeGameplay: this.running && !this.paused && !this.showcaseActive,
    });

    if (res.intensity > 0.005 || res.eventChanged || this.lastAppliedWeatherMods.intensity > 0.005) {
      this.applyDynamicAtmosphereFrame(res);
    }

    if (res.eventChanged && res.targetEvent !== 'none' && this.running && !this.paused && !this.showcaseActive) {
      const spec = WEATHER_EVENT_SPECS[res.targetEvent];
      this.gripAlertEn = spec.labelEn;
      this.gripAlertNy = spec.labelNy;
      this.gripAlertTimer = 4.0;
      if (spec.radioHintEn) {
        this.emitRadio('Malawi Met Service', spec.radioHintEn, spec.radioHintNy, 'info');
      }
    }

    // Spawn ambient weather particles around the player (zero-GC pooled InstancedMesh)
    if (res.intensity > 0.25 && !this.assistSettings.reducedMotion) {
      const baseRateScale = this.graphicsPreset === 'high' ? 1.0 : this.graphicsPreset === 'medium' ? 0.72 : 0.4;
      const rateScale = baseRateScale * this.getFrameBudgetMultipliers().particleRate;
      this.weatherVfxAccum += dt * rateScale * res.intensity;
      const windVx = Math.cos(res.breezeDirRad) * res.windSpeedMs;
      const windVz = Math.sin(res.breezeDirRad) * res.windSpeedMs;

      if (res.activeEvent === 'lakeBreeze' && this.weatherVfxAccum >= 0.085) {
        this.weatherVfxAccum = 0;
        const px = this.playerX + (Math.random() - 0.5) * 32 - windVx * 1.4;
        const pz = this.playerZ + (Math.random() - 0.5) * 32 - windVz * 1.4;
        const py = Math.max(groundHeightAt(px, pz) + 0.35, this.playerY + Math.random() * 4.5);
        this.vfx.emitWindDustStreak(
          px,
          py,
          pz,
          windVx * 1.45,
          windVz * 1.45,
          Math.random() > 0.35 ? 0xc9936a : 0x8ea67c,
        );
      } else if (res.activeEvent === 'highlandMist' && this.weatherVfxAccum >= 0.24) {
        this.weatherVfxAccum = 0;
        const px = this.playerX + (Math.random() - 0.5) * 36;
        const pz = this.playerZ + (Math.random() - 0.5) * 36;
        const py = Math.max(groundHeightAt(px, pz) + 1.1, this.playerY + 0.6 + Math.random() * 2.5);
        this.vfx.emitMistWisp(
          px,
          py,
          pz,
          windVx * 0.35,
          windVz * 0.35,
          this.timeOfDay === 'night' ? 0x3b4d5e : 0xdce4ea,
        );
      } else if (res.activeEvent === 'heatHaze' && this.weatherVfxAccum >= 0.16) {
        this.weatherVfxAccum = 0;
        const px = this.playerX + (Math.random() - 0.5) * 26;
        const pz = this.playerZ + (Math.random() - 0.5) * 26;
        const py = groundHeightAt(px, pz) + 0.25;
        this.vfx.emitHeatShimmerDust(px, py, pz);
      }
    }
  }

  private updateRain(dt: number): void {
    if (!this.rainPoints.visible) return;
    this.rainPoints.position.set(this.playerX, this.playerY, this.playerZ);
    const windDriftX =
      this.lastAppliedWeatherMods.activeEvent === 'lakeBreeze'
        ? Math.cos(this.weatherController.getVisualModifiers(this.weather, this.timeOfDay).windMultiplier) *
          -6.5 *
          this.lastAppliedWeatherMods.intensity
        : -2.0;
    const pos = this.rainPoints.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      let ry = pos.getY(i) - 34 * dt;
      let rx = pos.getX(i) + windDriftX * dt;
      if (ry < 0) {
        ry = 38;
        rx = (Math.random() - 0.5) * 90;
      }
      if (rx < -45) rx += 90;
      else if (rx > 45) rx -= 90;
      pos.setX(i, rx);
      pos.setY(i, ry);
    }
    pos.needsUpdate = true;
  }

  private updateTrafficLight(dt: number): void {
    this.lightTimer += dt;
    // The rendered Old Town signal uses the same controller as every connected junction.
    this.lightState = this.cityTrafficControl.getSignalAspect('sig_old_town', 'northSouth');
    this.crossLightState = this.cityTrafficControl.getSignalAspect('sig_old_town', 'eastWest');

    const applyAspect = (rig: TrafficLightRig, state: 'green' | 'amber' | 'red') => {
      rig.greenMat.emissiveIntensity = state === 'green' ? 2.8 : 0;
      rig.amberMat.emissiveIntensity = state === 'amber' ? 2.8 : 0;
      rig.redMat.emissiveIntensity = state === 'red' ? 2.8 : 0;
    };
    applyAspect(this.trafficLightRig, this.lightState);
    applyAspect(this.crossTrafficLightRig, this.crossLightState);
    const capitalOffset = this.cityTrafficControl.getCoordinatedSignalOffset('sig_capital_centre');
    this.capitalLightState = this.cityTrafficControl.getSignalAspect('sig_capital_centre', 'northSouth', capitalOffset);
    this.capitalCrossLightState = this.cityTrafficControl.getSignalAspect('sig_capital_centre', 'eastWest', capitalOffset);
    applyAspect(this.capitalTrafficLightRig, this.capitalLightState);
    applyAspect(this.capitalSouthTrafficLightRig, this.capitalLightState);
    applyAspect(this.capitalCrossTrafficLightRig, this.capitalCrossLightState);
    applyAspect(this.capitalEastTrafficLightRig, this.capitalCrossLightState);
  }

  private stepGroundPhysics(dt: number): void {
    const isTruck = this.vehicleMode === 'truck' && this.playerRole === 'driver';
    const hoverRig = this.getActiveHoverBikeRig();
    const rig = this.getActiveGroundRig();
    const charRig = this.getActiveCharRig();

    // Flash beacons for player-controlled Police 990 / Directorate 040 (SUV or Hover Bike)
    if (hoverRig) {
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      hoverRig.blueBeaconL.emissiveIntensity = flash ? 3.2 : 0.4;
      hoverRig.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.2;
      if (hoverRig.amberBeacon) {
        hoverRig.amberBeacon.emissiveIntensity = flash ? 0.4 : 3.3;
      }
    } else if ('blueBeaconL' in rig) {
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      rig.blueBeaconL.emissiveIntensity = flash ? 3.0 : 0.4;
      rig.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.0;
    } else if ('blueBeacon' in rig) {
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      rig.blueBeacon.emissiveIntensity = flash ? 2.9 : 0.4;
      if (rig.amberBeacon) {
        rig.amberBeacon.emissiveIntensity = flash ? 0.4 : 3.1;
      }
    }

    // If Co-op Escape Navigator (non-driver), keep camera & passenger seated in shared car!
    if (this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner()) {
      rig.root.position.set(this.playerX, this.playerY, this.playerZ);
      rig.root.rotation.set(0, this.playerHeading, this.playerRoll);
      rig.steeringWheel.rotation.z = this.steerSmoothed * 0.6;
      if ('boostFlames' in rig) {
        for (const f of rig.boostFlames) f.visible = this.boosting;
      }
      const wheelSpin = (this.playerSpeed * dt) / (isTruck ? 0.48 : 0.42);
      for (const w of rig.wheels) {
        w.rotation.x -= wheelSpin * ((w.userData.wheelSpinSign as number) ?? 1);
      }
      posePlayerCharacter(charRig, 'sit', this.elapsed, this.steerSmoothed, false);
      return;
    }

    this.crashDamage.setVehicleClass(isTruck);
    this.crashDamage.stepTimers(dt);

    if (this.crashDamage.explosionBurstRemainingSec > 0 && Math.random() < 0.85) {
      this.vfx.emitFireFlame(this.parkedCarX, this.parkedCarY + 0.65, this.parkedCarZ);
      if (this.elapsed - this.lastPedCrashBroadcastSec > 2.5) {
        this.lastPedCrashBroadcastSec = this.elapsed;
        this.pushPedestrianChaosEvent('explosion', this.parkedCarX, this.parkedCarZ, 48, 1.0);
      }
    }

    // Ejected occupant ragdoll physics (on lethal / destroyed non-killZone crash)
    if (this.crashDamage.ejectedRagdoll.active) {
      if (charRig.root.parent !== this.scene) {
        this.scene.add(charRig.root);
      }
      const ragRes = this.crashDamage.stepEjectedRagdoll(dt, (sx, sz, ry) =>
        resolveGradeSeparatedSurfaceElevation(sx, sz, ry, groundHeightAt(sx, sz)).elevation,
      );
      const rag = this.crashDamage.ejectedRagdoll;
      this.playerX = rag.x;
      this.playerY = rag.y;
      this.playerZ = rag.z;
      this.playerSpeed = Math.hypot(rag.vx, rag.vz);
      poseRagdollCharacterRig(charRig, rag, this.elapsed);

      if (!hoverRig && this.crashDamage.getTelemetrySummary().fireActive && Math.random() < 0.5) {
        this.vfx.emitFireFlame(this.parkedCarX, this.parkedCarY + 0.65, this.parkedCarZ);
      } else if (!hoverRig && Math.random() < 0.25) {
        this.vfx.emitTyreSpray(this.parkedCarX, this.parkedCarY + 0.75, this.parkedCarZ, 0x374151);
      }

      if (ragRes.hitKillZone) {
        rag.active = false;
        this.endRunWithResult('wrecked');
        return;
      }
      if (ragRes.settled) {
        rag.active = false;
        if (charRig.shadowDisc) charRig.shadowDisc.visible = true;
        if (this.crashDamage.playerOccupant.isDestroyed) {
          this.endRunWithResult('wrecked');
          return;
        }
        this.vehicleMode = 'onFoot';
        this.playerSpeed = 0;
        this.playerVertVel = 0;
        charRig.root.rotation.order = 'YXZ';
        charRig.root.rotation.set(0, this.playerHeading, 0);
        this.emitRadio(
          'Ejected From Wreck',
          'You survived the ejection! Move on foot [WASD] & find a green Spare Car.',
          'Mwapulumuka pangozi! Yendani ndi kupeza galimoto yobiriwira!',
          'alert',
        );
      }
      return;
    }

    // Disabled car cannot accelerate — flash hazard lights & emit engine smoke/fire until player exits [E]
    if (this.currentCarDisabled) {
      this.boosting = false;
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 5.5, dt);
      if (!hoverRig) {
        rig.brakeLights.emissiveIntensity = Math.floor(this.elapsed * 4) % 2 === 0 ? 2.6 : 0.25;
      }
      if (!hoverRig && this.crashDamage.getTelemetrySummary().fireActive && Math.random() < 0.45) {
        this.vfx.emitFireFlame(
          this.playerX - Math.sin(this.playerHeading) * 1.4,
          this.playerY + 0.72,
          this.playerZ - Math.cos(this.playerHeading) * 1.4,
        );
      } else if (Math.random() < 0.25) {
        this.vfx.emitTyreSpray(
          this.playerX - Math.sin(this.playerHeading) * 1.4,
          this.playerY + 0.7,
          this.playerZ - Math.cos(this.playerHeading) * 1.4,
          0x6b7280,
        );
      }
      if (!hoverRig && 'boostFlames' in rig) {
        for (const f of rig.boostFlames) f.visible = false;
      }
      if (!hoverRig) posePlayerCharacter(charRig, 'sit', this.elapsed, 0, false);
      return;
    }

    const surfaceDetail = getDrivableSurfaceDetail(this.playerX, this.playerZ);
    const surface = getRoadSurfaceAt(this.playerX, this.playerZ);
    this.currentSurfaceType = surface;
    const weatherGripScale = this.lastAppliedWeatherMods.drivingGripScale;
    const rainSlip = (this.weather === 'rain' ? 0.72 : 1.0) * weatherGripScale;

    // Combine Keyboard/Touch + Bluetooth Gamepad + Rocket Flight mode
    const gamepadActive = this.gamepadConnected && !this.storyInputLocked;
    const kbdAccel =
      (this.hasInput('KeyW') || this.hasInput('ArrowUp') ? 1 : 0) -
      (this.hasInput('KeyS') || this.hasInput('ArrowDown') ? 1 : 0);
    const gpAccel = gamepadActive
      ? this.gamepadAxes.triggerAccel - this.gamepadAxes.triggerBrake
      : 0;
    const oneThumbTouching =
      this.accessibility.oneThumbTouch &&
      !this.storyInputLocked &&
      Math.hypot(this.touchJoyX, this.touchJoyY) > 0.08;
    const oneThumbAccel = oneThumbTouching ? (this.touchJoyY > 0.38 ? -1 : 0.9) : 0;
    const accelInput = kbdAccel !== 0 ? kbdAccel : gpAccel !== 0 ? gpAccel : oneThumbAccel;

    const kbdSteer =
      (this.hasInput('KeyA') || this.hasInput('ArrowLeft') ? 1 : 0) -
      (this.hasInput('KeyD') || this.hasInput('ArrowRight') ? 1 : 0);
    this.digitalSteerShaped = rampDigitalInput(this.digitalSteerShaped, kbdSteer, dt, 6.5, 9.0);
    const touchStick = !this.storyInputLocked
      ? applyRadialDeadzone(this.touchJoyX, this.touchJoyY, 0.08)
      : { x: 0, y: 0 };
    const touchSteer = Math.abs(touchStick.x) > 0 ? responseCurve(-touchStick.x, 1.45) : 0;
    const rawSteerInput =
      kbdSteer !== 0
        ? responseCurve(this.digitalSteerShaped, 1.35)
        : touchSteer !== 0
          ? touchSteer
          : gamepadActive && Math.abs(this.gamepadAxes.lx) > 0
            ? -this.gamepadAxes.lx
            : responseCurve(this.digitalSteerShaped, 1.35);

    // Rocket Flight Car Mode (unlocked at 18 unique rings in Lv4/Lv5; 10s airborne flight)
    if (this.rocketActive) {
      this.rocketTimeLeftSec = Math.max(0, this.rocketTimeLeftSec - dt);
      if (this.rocketTimeLeftSec <= 3.0 && this.rocketTimeLeftSec > 0 && !this.rocketLandNowAlerted) {
        this.rocketLandNowAlerted = true;
        soundEngine.playChime('warning');
        this.emitRadio(
          'Rocket Flight · Land Now',
          'Rocket fuel almost spent (3s)! Align with open tarmac & land safely!',
          'Mafuta a Rocket atha (3s)! Terani pamsewu wabwino!',
          'warning',
        );
      }
      const groundBelow = groundHeightAt(this.playerX, this.playerZ);
      const targetCruiseY = groundBelow + 18;
      if (this.rocketTimeLeftSec > 0) {
        const climbInput = this.hasInput('Space') || this.gamepadAxes.climb ? 1 : 0;
        const targetVy = climbInput > 0 ? 11.5 : (targetCruiseY - this.playerY) * 1.4;
        this.rocketVy = THREE.MathUtils.damp(this.rocketVy, THREE.MathUtils.clamp(targetVy, -6, 12), 4.5, dt);
        this.playerSpeed = THREE.MathUtils.damp(
          this.playerSpeed,
          accelInput < 0 ? 22 : 39 * (1 + this.ringSpeedUpgradePct / 100),
          3.0,
          dt,
        );
      } else {
        this.rocketVy = Math.max(-13, this.rocketVy - 11.5 * dt);
        this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 28, 2.2, dt);
      }

      const flightSpeedScale = speedSensitiveSteerScale(this.playerSpeed, 16, 0.52, 46);
      const steerFlight = rawSteerInput * flightSpeedScale * (this.assistSettings.steeringAssist ? 0.72 : 0.92);
      this.steerSmoothed = THREE.MathUtils.damp(this.steerSmoothed, steerFlight, 8, dt);
      this.playerHeading += steerFlight * 1.15 * dt;

      const fx = -Math.sin(this.playerHeading) * this.playerSpeed;
      const fz = -Math.cos(this.playerHeading) * this.playerSpeed;
      const nextX = THREE.MathUtils.clamp(this.playerX + fx * dt, WORLD_BOUNDS.minX + 18, WORLD_BOUNDS.maxX - 18);
      const nextZ = THREE.MathUtils.clamp(this.playerZ + fz * dt, WORLD_BOUNDS.minZ + 30, WORLD_BOUNDS.maxZ - 20);
      this.totalDistanceM += Math.hypot(nextX - this.playerX, nextZ - this.playerZ);
      this.playerX = nextX;
      this.playerZ = nextZ;
      this.prevPlayerY = this.playerY;
      this.playerY += this.rocketVy * dt;

      const landGroundY = groundHeightAt(this.playerX, this.playerZ);
      if (this.playerY <= landGroundY) {
        this.playerY = landGroundY;
        this.rocketActive = false;
        this.rocketTimeLeftSec = 0;
        this.rocketLandNowAlerted = false;
        const roughSurface = getRoadSurfaceAt(this.playerX, this.playerZ) === 'gravel';
        if (this.rocketVy < -7.5 || roughSurface) {
          this.applyDamage(10);
          this.wobbleTimer = 0.7;
          this.setHandlingStatus('wobble', 1.5);
          this.emitRadio(
            'Rocket Touchdown',
            'Mild rough touchdown after Rocket Flight (-10% integrity).',
            'Kutera movutikira pambuyo pa Rocket Flight (-10% integrity).',
            'warning',
          );
        } else {
          soundEngine.playChime('success');
        }
        this.rocketVy = 0;
      }

      if ('boostFlames' in rig) {
        for (const f of rig.boostFlames) {
          f.visible = true;
          f.scale.set(1.2, 1.2, 1.15 + Math.random() * 0.45);
        }
      }
      if (Math.random() < 0.8) {
        const rearX = this.playerX + Math.sin(this.playerHeading) * 1.75;
        const rearZ = this.playerZ + Math.cos(this.playerHeading) * 1.75;
        this.vfx.emitBoostSparks(rearX, this.playerY + 0.35, rearZ, Math.sin(this.playerHeading), Math.cos(this.playerHeading));
      }
      this.playerRoll = THREE.MathUtils.damp(this.playerRoll, steerFlight * 0.34, 8, dt);
      this.playerPitch = THREE.MathUtils.damp(this.playerPitch, THREE.MathUtils.clamp(this.rocketVy * 0.03, -0.25, 0.25), 8, dt);
      rig.root.position.set(this.playerX, this.playerY, this.playerZ);
      rig.root.rotation.order = 'YXZ';
      rig.root.rotation.set(this.playerPitch, this.playerHeading, this.playerRoll);
      posePlayerCharacter(charRig, 'sit', this.elapsed, this.steerSmoothed, false);
      return;
    }
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, 0, 10, dt);

    let braking = this.storyInputLocked || this.hasInput('Space');
    // Auto-Brake Assist: gently slow before red traffic lights or upcoming barriers when player is not actively boosting
    if (
      this.assistSettings.autoBrake &&
      !this.boosting &&
      this.playerSpeed > 12 &&
      accelInput <= 0.2
    ) {
      const oldTownRedAhead =
        this.lightState === 'red' &&
        Math.abs(this.playerX) < 12 &&
        this.playerZ > LANDMARKS.townCrossroadsZ &&
        this.playerZ - LANDMARKS.townCrossroadsZ < 24;
      const playerForwardX = -Math.sin(this.playerHeading);
      const playerForwardZ = -Math.cos(this.playerHeading);
      const capitalDistanceAhead = -this.playerX * playerForwardX + (260 - this.playerZ) * playerForwardZ;
      const capitalNorthSouthRedAhead = this.capitalLightState === 'red' &&
        Math.abs(playerForwardZ) > 0.5 && Math.abs(this.playerX) < 12 &&
        capitalDistanceAhead > 0 && capitalDistanceAhead < 24;
      const capitalEastWestRedAhead = this.capitalCrossLightState === 'red' &&
        Math.abs(playerForwardX) > 0.5 && Math.abs(this.playerZ - 260) < 12 &&
        capitalDistanceAhead > 0 && capitalDistanceAhead < 24;
      const redAhead = oldTownRedAhead || capitalNorthSouthRedAhead || capitalEastWestRedAhead;
      const roadblockNear =
        this.roadblockActive &&
        !this.roadblockBreached &&
        Math.hypot(this.playerX - this.roadblockX, this.playerZ - this.roadblockZ) < 22;
      if (redAhead || roadblockNear) {
        braking = true;
      }
    }

    let steerInput = rawSteerInput;
    if (this.assistSettings.steeringAssist && Math.abs(rawSteerInput) < 0.04 && Math.abs(this.playerSpeed) > 8) {
      const desiredAngle = roadTangentAngle(this.playerZ);
      const angleDiff = Math.atan2(Math.sin(desiredAngle - this.playerHeading), Math.cos(desiredAngle - this.playerHeading));
      if (Math.abs(this.playerX - roadCenterX(this.playerZ)) < 9 && Math.abs(angleDiff) < 0.16) {
        steerInput = THREE.MathUtils.clamp(angleDiff * 0.25, -0.1, 0.1);
      }
    }

    const mult = this.getUpgradeMultipliers();
    const wantsBoost =
      !this.storyInputLocked &&
      (this.hasInput('ShiftLeft') || this.hasInput('ShiftRight') || (gamepadActive && this.gamepadAxes.boost)) &&
      accelInput > 0 &&
      !braking;
    const canEngageBoost = this.boosting ? this.boostCharge > 1 : this.boostCooldownTimer <= 0 && this.boostCharge >= 20;

    const wasBoosting = this.boosting;
    if (wantsBoost && canEngageBoost) {
      this.boosting = true;
      if (!wasBoosting) {
        soundEngine.playBackfirePop();
        const backX = Math.sin(this.playerHeading);
        const backZ = Math.cos(this.playerHeading);
        this.vfx.emitExhaustBackfire(
          this.playerX + backX * 1.9,
          this.playerY,
          this.playerZ + backZ * 1.9,
          backX,
          backZ,
        );
      }
      this.boostCharge = Math.max(0, this.boostCharge - (36 / Math.max(1, mult.boostChargeMult * 0.9)) * dt);
      this.boostCooldownTimer = 2.4;
      this.boostWasReady = false;
    } else {
      this.boosting = false;
      this.boostCooldownTimer = Math.max(0, this.boostCooldownTimer - dt * mult.boostChargeMult);
      if (this.boostCooldownTimer <= 0) {
        this.boostCharge = Math.min(100, this.boostCharge + 15 * mult.boostChargeMult * dt);
        if (!this.boostWasReady && this.boostCharge >= 20) {
          this.boostWasReady = true;
          soundEngine.playChime('radio');
        }
      }
    }

    if ('boostFlames' in rig) {
      for (const f of rig.boostFlames) {
        f.visible = this.boosting;
        if (this.boosting) {
          f.scale.set(1, 1, 0.8 + Math.random() * 0.45);
        }
      }
    }

    // Apply Ring Speed Upgrade (+5% at 6 rings, +10% at 12 rings) + Garage Upgrades + Selected Player Car Specs
    const carSpec =
      this.playerRole === 'driver' && !isTruck && !this.inGetawayCar
        ? getPlayerCarSpec(this.cosmetics.carModel ?? 'car_gt3')
        : null;
    const pColSpec = getPlayerCarCollisionSpec(
      this.cosmetics.carModel,
      isTruck,
      Boolean(hoverRig),
    );
    const upgradeMult = (1 + this.ringSpeedUpgradePct / 100) * mult.topSpeedMult;
    const healthRatio = this.playerHealth / 100;
    const damageMods = getVehicleDamageModifiers(this.vehicleDamage);
    const wheelMods = getWheelIntegrityModifiers(this.wheelIntegrity);
    const damageSpeedFactor = THREE.MathUtils.clamp(0.68 + 0.32 * healthRatio, 0.68, 1.0) * damageMods.enginePower;
    const damageAccelFactor = THREE.MathUtils.clamp(0.58 + 0.42 * healthRatio, 0.58, 1.0) * damageMods.enginePower;
    let maxSpeed =
      (hoverRig
        ? 45
        : isTruck
          ? 27
          : this.playerRole === 'police'
            ? 41
            : this.playerRole === 'directorate'
              ? 38
              : 37 * (carSpec ? carSpec.topSpeedMult : 1.0)) *
      upgradeMult *
      damageSpeedFactor;
    if (!hoverRig && surface === 'gravel' && isTruck) maxSpeed = 17 * upgradeMult * damageSpeedFactor;
    if (!hoverRig && surfaceDetail === 'mountainGravel') {
      maxSpeed *= 0.92;
    }
    if (this.boosting) {
      maxSpeed = (hoverRig ? 57 : isTruck ? 38 : 52 * (carSpec ? carSpec.topSpeedMult : 1.0)) * upgradeMult * damageSpeedFactor;
    }
    const ambushFx = !hoverRig ? this.lastAmbushTickOutput?.drivingEffects : undefined;
    if (ambushFx) {
      maxSpeed *= ambushFx.topSpeedMult;
      const isStandardCar =
        !isTruck &&
        this.playerRole === 'driver' &&
        !this.inGetawayCar &&
        (!hoverRig);
      maxSpeed = clampAmbushTopSpeedMs(maxSpeed, isStandardCar);
    }
    const ptRates = pursuitLongitudinalRates({
      isTruck,
      isHover: Boolean(hoverRig),
      boosting: this.boosting,
    });
    const baseAccelMs2 = hoverRig
      ? ptRates.baseAccelMs2
      : isTruck
        ? ptRates.baseAccelMs2
        : this.playerRole === 'police'
          ? ptRates.baseAccelMs2 * 1.08
          : ptRates.baseAccelMs2 * (carSpec ? carSpec.accelMult : 1.0) * mult.accelMult;

    const slope = (this.playerY - this.prevPlayerY) / Math.max(0.05, Math.abs(this.playerSpeed) * dt + 0.05);
    const gradeDrag = hoverRig ? 0 : isTruck ? Math.max(0, slope) * 10 : Math.max(0, slope) * 2.5;
    const airborne = !hoverRig && this.crashDamage.vehicleFall.airborne;

    const surfaceGripMult =
      (surface === 'gravel'
        ? mult.gravelGripMult * (carSpec ? carSpec.gravelGripMult : 1.0) * (surfaceDetail === 'mountainGravel' ? 1.06 : 1.0)
        : mult.tarmacGripMult * (carSpec ? carSpec.tarmacGripMult : 1.0)) *
      (carSpec ? carSpec.steerMult : 1.0) * damageMods.tyreGrip * wheelMods.grip * this.tunnelGripMult;
    const surfaceMuBase = hoverRig ? 1.0 : pursuitSurfaceGrip(surface === 'gravel' ? 'gravel' : 'tarmac', false);

    const longitudinal = stepVehiclePowertrain(this.vehiclePowertrain, {
      speed: this.playerSpeed,
      dt,
      braking,
      accelInput,
      maxSpeed,
      baseAccelMs2,
      gradeDrag,
      surfaceGripMult: hoverRig ? 1.0 : surfaceGripMult * rainSlip * surfaceMuBase,
      brakePowerMult: mult.brakeMult * pColSpec.brakeMult * damageMods.brakePower,
      engineHealthMult: damageAccelFactor,
      wheelBrakingStability: hoverRig ? 1.0 : wheelMods.brakingStability,
      boosting: this.boosting,
      isTruck,
      isHover: Boolean(hoverRig),
      reverseLimit: hoverRig ? -14 : -10,
      airborne,
    });
    this.playerSpeed = longitudinal.speed;
    this.lastAbsActive = !hoverRig && !airborne && longitudinal.absActive;
    this.lastTcsActive = !hoverRig && !airborne && longitudinal.brakeLocked;
    this.lastPlayerBraking = longitudinal.mode === 'brake' || braking;
    if (!hoverRig && longitudinal.mode !== 'reverse') {
      const baseTail =
        longitudinal.mode === 'brake' ? 2.4 : longitudinal.mode === 'engine-brake' ? 2.1 : 0.65;
      rig.brakeLights.emissiveIntensity = this.boosting ? Math.max(baseTail, 2.8) : baseTail;
    }

    if (this.wobbleTimer > 0) this.wobbleTimer = Math.max(0, this.wobbleTimer - dt);
    if (this.reducedGripTimer > 0) this.reducedGripTimer = Math.max(0, this.reducedGripTimer - dt);

    const speedFactor = Math.min(1, Math.abs(this.playerSpeed) / 7);
    const wobbleScale = (this.assistSettings.steeringAssist ? 0.35 : 1.0) / mult.wobbleDampen;
    const steeringEffects = computeVehicleSteeringEffects({
      elapsed: this.elapsed,
      speed: this.playerSpeed,
      tyreInstability: hoverRig ? 0 : damageMods.tyreInstability,
      steeringAssist: this.assistSettings.steeringAssist,
      wheelSteeringPull: hoverRig ? 0 : wheelMods.steeringPull,
      wobbleTimer: this.wobbleTimer,
      wobbleScale,
      steeringDamaged: this.steeringDamaged,
      steeringDamagePull: this.steeringDamagePull,
    });
    const wobbleYaw = steeringEffects.wobbleYaw;
    const damagePull = steeringEffects.damagePull;
    const ambushPull = ambushFx ? ambushFx.steeringPullRadPerSec * speedFactor : 0;
    const breezeCrosswindYaw =
      this.lastAppliedWeatherMods.activeEvent === 'lakeBreeze' && Math.abs(this.playerSpeed) > 19
        ? Math.sin(this.elapsed * 1.45) *
          0.035 *
          this.lastAppliedWeatherMods.intensity *
          (this.assistSettings.steeringAssist ? 0.35 : 1.0)
        : 0;

    const turningSpec = getVehicleTurningSpec({
      carId: this.playerRole === 'driver' && !this.inGetawayCar ? this.cosmetics.carModel : undefined,
      isTruck,
      isHover: Boolean(hoverRig),
      role: this.playerRole,
    });
    const reducedGripPenalty = this.reducedGripTimer > 0 ? (this.assistSettings.steeringAssist ? 0.82 : 0.64) : 1.0;
    const damageSteerPenalty =
      (this.steeringDamaged ? (this.assistSettings.steeringAssist ? 0.88 : 0.76) : 1.0) * damageMods.steeringControl;
    const turningGripMult = hoverRig
      ? 1.12
      : surfaceGripMult *
        reducedGripPenalty *
        damageSteerPenalty *
        (ambushFx ? ambushFx.gripMult : 1.0);

    const turnResult = stepVehicleTurning(this.vehicleTurning, {
      dt,
      steerInput,
      forwardSpeedMs: this.playerSpeed,
      lateralSpeedMs: this.playerLateralSpeed,
      longAccelMs2: longitudinal.longAccelMs2,
      braking,
      boosting: this.boosting,
      accelInput,
      surface: surface === 'gravel' ? 'gravel' : 'tarmac',
      rainSlip: hoverRig ? 1.0 : rainSlip,
      gripMult: turningGripMult,
      steerDisturbanceYawRadPerSec: wobbleYaw + damagePull + ambushPull + breezeCrosswindYaw,
      steeringAssist: this.assistSettings.steeringAssist,
      airborne,
      spec: turningSpec,
    });

    this.steerSmoothed = THREE.MathUtils.damp(this.steerSmoothed, turnResult.normalizedSteer, 14, dt);
    this.lastSlideIntensity = hoverRig || airborne ? 0 : turnResult.slideIntensity;
    this.lastIsSliding = !hoverRig && !airborne && turnResult.isSliding;
    this.lastEspActive =
      !hoverRig &&
      !airborne &&
      (Math.abs(turnResult.slipAngleRad) > 0.14 || (this.assistSettings.steeringAssist && turnResult.isSliding));

    // Continuous drift scoring wired into the live style combo system
    if (!hoverRig && !airborne && turnResult.isSliding && Math.abs(this.playerSpeed) > 10.5 && !braking) {
      const tickPts = dt * (52 + turnResult.slideIntensity * 145 + Math.abs(this.playerSpeed) * 2.4);
      this.driftLivePts += tickPts;
      this.driftScoreTimer += dt;
      if (this.driftScoreTimer >= 0.42) {
        this.driftScoreTimer = 0;
        this.addStylePoints(
          Math.max(18, Math.round(44 * turnResult.slideIntensity + Math.abs(this.playerSpeed) * 0.9)),
          turnResult.slideIntensity > 0.6 ? 'GREAT DRIFT' : 'DRIFT',
          'KUTERERA',
          this.driftLivePts > 180 && this.styleMultiplier < 4,
        );
      }
    } else if (this.driftScoreTimer > 0 || this.driftLivePts > 0) {
      this.driftScoreTimer = 0;
      this.driftLivePts = 0;
    }

    const stabilityResult = hoverRig ? null : stepVehicleStability(this.vehicleStability, {
      dt,
      speedMs: turnResult.nextForwardSpeedMs,
      yawRateRadPerSec: turnResult.yawRateRadPerSec,
      grip: surfaceGripMult * rainSlip,
      suspensionHealthPct: this.vehicleDamage.suspension,
      wheelIntegrity: this.wheelIntegrity,
      airborne,
      isTruck,
    });
    this.playerHeading += turnResult.nextHeadingDeltaRad * (stabilityResult?.steeringGripScale ?? 1);
    this.playerSpeed = turnResult.nextForwardSpeedMs;
    this.playerLateralSpeed = turnResult.nextLateralSpeedMs;
    if (stabilityResult) {
      const stabilitySpeedCap = maxSpeed * stabilityResult.tractionScale;
      this.playerSpeed = Math.sign(this.playerSpeed) * Math.min(Math.abs(this.playerSpeed), stabilitySpeedCap);
    }
    if (stabilityResult && !stabilityResult.canDrive) {
      this.playerSpeed = 0;
      this.playerLateralSpeed = 0;
      this.boosting = false;
      this.lastSlideIntensity = 0;
      resetVehiclePowertrainState(this.vehiclePowertrain);
      resetVehicleTurningState(this.vehicleTurning);
    }

    // Steering damage recovery: pass through any Garage or come to a clean stop in open space for 1.6s
    if (this.steeringDamaged) {
      const speedKmh = Math.abs(this.playerSpeed) * 3.6;
      const nearGarage = LANDMARKS.garages.some((g) => Math.hypot(this.playerX - g.x, this.playerZ - g.z) < 15);
      if (nearGarage) {
        this.steeringRecoveryTimer = 1.6;
      } else if (speedKmh < 4.0) {
        this.steeringRecoveryTimer = Math.min(1.6, this.steeringRecoveryTimer + dt);
      } else {
        this.steeringRecoveryTimer = Math.max(0, this.steeringRecoveryTimer - dt * 0.45);
      }
      if (this.steeringRecoveryTimer >= 1.6) {
        this.steeringDamaged = false;
        this.steeringDamagePull = 0;
        this.steeringRecoveryTimer = 0;
        this.setHandlingStatus('steeringRecovered', 2.2);
        soundEngine.playImpact('recover');
      }
    }

    const planarMotion = computeVehiclePlanarMotion({
      x: this.playerX,
      z: this.playerZ,
      heading: this.playerHeading,
      speed: this.playerSpeed,
      lateralSpeed: this.playerLateralSpeed,
      dt,
      minX: WORLD_BOUNDS.minX + 18,
      maxX: WORLD_BOUNDS.maxX - 18,
      minZ: WORLD_BOUNDS.minZ + 30,
      maxZ: WORLD_BOUNDS.maxZ - 20,
    });
    const { forwardX: fwdX, forwardZ: fwdZ, velocityX: vx, velocityZ: vz, nextX, nextZ } = planarMotion;

    if (isInLakeMalawiWater(nextX, nextZ)) {
      this.playerSpeed = 0;
      this.playerLateralSpeed = 0;
      this.vehicleTurning.yawRateRadPerSec = 0;
      this.lastSlideIntensity = 0;
    } else {
      const nextSurface = resolveGradeSeparatedSurfaceElevation(nextX, nextZ, this.playerY, groundHeightAt(nextX, nextZ));
      const resolved = this.sweepStaticColliders(
        this.playerX,
        this.playerZ,
        nextX,
        nextZ,
        pColSpec.sweptRadius,
        this.playerY + 0.9,
        nextSurface.elevation + 0.9,
      );
      if (resolved.hit) {
        const normalImpactMs = computeNormalImpactSpeed(
          { x: vx, y: 0, z: vz },
          { x: resolved.nx, y: 0, z: resolved.nz },
        );
        const impactSpeedKmh = normalImpactMs * 3.6;
        const planarSpeed = Math.hypot(vx, vz);
        const intoWall = planarSpeed > 1e-6
          ? Math.max(0, -(vx * resolved.nx + vz * resolved.nz) / planarSpeed)
          : 0;
        this.applyVehicleImpactRoll(normalImpactMs, resolved.nx, resolved.nz);
        const wallImpact = this.crashDamage.applyPlayerVehicleImpact({
          impactSpeedMs: normalImpactMs,
          normal: { x: resolved.nx, y: 0, z: resolved.nz },
          point: { x: this.playerX, y: this.playerY + 0.55, z: this.playerZ },
          source: 'wall',
        });

        const response = computeWallCollisionResponse({ impactSpeedKmh, intoWall });
        const impulse = resolvePlanarVehicleCollision({
          velocityX: vx,
          velocityZ: vz,
          normalX: resolved.nx,
          normalZ: resolved.nz,
          restitution: response.kind === 'direct' ? 0.045 : 0.08,
          friction: response.kind === 'direct' ? 0.48 : 0.34,
        });
        const responseScale = response.kind === 'glancing' ? response.speedMultiplier : 1;
        const postVx = impulse.velocityX * responseScale;
        const postVz = impulse.velocityZ * responseScale;
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        this.playerSpeed = postVx * fwdX + postVz * fwdZ;
        this.playerLateralSpeed = postVx * rightX + postVz * rightZ;

        if (response.kind === 'direct') {
          // A direct hit removes most normal velocity while retaining physically plausible tangential motion.
          this.boosting = false;
          this.vehicleTurning.yawRateRadPerSec *= 0.25;
          this.vehiclePowertrain.longAccelMs2 = Math.min(this.vehiclePowertrain.longAccelMs2, -8);
          this.boostCooldownTimer = Math.max(this.boostCooldownTimer, response.boostCooldownSec);
          this.shakeIntensity = Math.min(response.shakeCap, this.shakeIntensity + response.shakeIncrease);
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.55, this.playerZ, response.sparks);
          if (wallImpact.tier === 'moderate' || wallImpact.tier === 'severe' || wallImpact.tier === 'lethal') {
            this.breakCombo();
            soundEngine.playImpact('hard');
            this.vibrate(55);
          } else {
            soundEngine.playImpact('scrape');
          }
        } else {
          // A glancing hit sheds speed through contact friction and leaves a decaying lateral slide.
          this.shakeIntensity = Math.min(response.shakeCap, this.shakeIntensity + response.shakeIncrease);
          if (response.sparks > 0) {
            this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.5, this.playerZ, response.sparks);
            soundEngine.playImpact('scrape');
          }
        }
        this.playerX = resolved.x + resolved.nx * 0.08;
        this.playerZ = resolved.z + resolved.nz * 0.08;
      } else {
        this.totalDistanceM += Math.hypot(resolved.x - this.playerX, resolved.z - this.playerZ);
        this.playerX = resolved.x;
        this.playerZ = resolved.z;
      }

      // Spline-aligned mountain tunnel wall sliding & safe-fail anti-softlock respawn
      const tSlide = resolveTunnelWallSlide(
        this.playerX,
        this.playerY,
        this.playerZ,
        vx,
        vz,
        pColSpec.sweptRadius,
      );
      if (tSlide.hit) {
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        this.playerX = tSlide.x;
        this.playerZ = tSlide.z;
        this.playerSpeed = tSlide.vx * fwdX + tSlide.vz * fwdZ;
        this.playerLateralSpeed = tSlide.vx * rightX + tSlide.vz * rightZ;
        if (tSlide.impactSpeedMs > 1.8) {
          this.shakeIntensity = Math.min(0.22, this.shakeIntensity + Math.min(0.12, tSlide.impactSpeedMs * 0.015));
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.52, this.playerZ, 3);
          soundEngine.playImpact('scrape');
        }
      }
      if (this.inTunnel && Math.abs(this.playerSpeed) < 0.8 && accelInput > 0.25) {
        this.tunnelStuckTimer += dt;
        if (this.tunnelStuckTimer >= 2.8) {
          const ts = sampleTunnelAt(this.playerX, this.playerY, this.playerZ);
          if (ts.tunnel) {
            const safe = getTunnelRespawnPose(ts.tunnel, ts.distAlongM);
            this.playerX = safe.x;
            this.playerY = safe.y + 0.05;
            this.playerZ = safe.z;
            this.playerHeading = safe.headingRad;
            this.playerSpeed = 0;
            this.playerLateralSpeed = 0;
          }
          this.tunnelStuckTimer = 0;
        }
      } else {
        this.tunnelStuckTimer = 0;
      }
    }

    this.prevPlayerY = this.playerY;
    const vehFallRes = this.crashDamage.stepVehicleFall(
      dt,
      this.prevPlayerX,
      this.prevPlayerY,
      this.prevPlayerZ,
      this.playerX,
      this.playerZ,
      vx,
      vz,
      (sx, sz, ry) => resolveGradeSeparatedSurfaceElevation(sx, sz, ry, groundHeightAt(sx, sz)).elevation,
    );
    this.playerY = vehFallRes.y;
    this.playerVertVel = this.crashDamage.vehicleFall.vy;
    if (vehFallRes.hitKillZone) {
      return;
    }

    // Sample terrain pitch & roll along vehicle axes so climbs & mountain switchbacks look grounded
    const rightX = Math.cos(this.playerHeading);
    const rightZ = -Math.sin(this.playerHeading);
    const hFwd = groundHeightAt(this.playerX + fwdX * 1.8, this.playerZ + fwdZ * 1.8);
    const hBack = groundHeightAt(this.playerX - fwdX * 1.8, this.playerZ - fwdZ * 1.8);
    const hRight = groundHeightAt(this.playerX + rightX * 1.1, this.playerZ + rightZ * 1.1);
    const hLeft = groundHeightAt(this.playerX - rightX * 1.1, this.playerZ - rightZ * 1.1);
    const slopePitch = THREE.MathUtils.clamp(Math.atan2(hFwd - hBack, 3.6), -0.28, 0.28);
    const slopeRoll = THREE.MathUtils.clamp(Math.atan2(hRight - hLeft, 2.2), -0.24, 0.24);
    if (!hoverRig && Math.abs(this.playerSpeed) > 0.2) {
      this.playerSpeed -= Math.sin(slopePitch) * 5.6 * dt;
    }

    if (!hoverRig && surfaceDetail === 'mountainGravel' && Math.abs(this.playerSpeed) > 6 && Math.random() < 0.35) {
      this.vfx.emitTyreSpray(
        this.playerX - fwdX * 1.5,
        this.playerY + 0.12,
        this.playerZ - fwdZ * 1.5,
        0xcf8e4e,
      );
    }

    const wobbleRoll = this.wobbleTimer > 0 ? Math.sin(this.elapsed * 24) * 0.06 * this.wobbleTimer : 0;
    if (hoverRig) {
      this.playerRoll = THREE.MathUtils.damp(this.playerRoll, steerInput * speedFactor * 0.34 + wobbleRoll, 9, dt);
      const hoverBob = Math.sin(this.elapsed * 5.2) * 0.085;
      hoverRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      hoverRig.root.rotation.order = 'YXZ';
      hoverRig.root.rotation.set(slopePitch * 0.65, this.playerHeading, 0);
      hoverRig.chassisTilt.position.y = hoverBob;
      hoverRig.chassisTilt.rotation.set(
        THREE.MathUtils.clamp(-accelInput * 0.055, -0.08, 0.08),
        0,
        this.playerRoll,
      );
      const thrusterPulse = (this.boosting ? 1.55 : 0.85 + speedFactor * 0.45) + Math.sin(this.elapsed * 28) * 0.08;
      for (const cone of hoverRig.thrusterCones) {
        cone.scale.set(1, 1, thrusterPulse);
      }
      const repPulse = 0.94 + Math.sin(this.elapsed * 14) * 0.06;
      for (const ring of hoverRig.repulsorRings) {
        ring.scale.set(repPulse, repPulse, 1);
      }
    } else {
      this.prevGroundSpeed = this.playerSpeed;
      const targetSquatPitch = airborne
        ? THREE.MathUtils.clamp(
            Math.atan2(this.playerVertVel, Math.max(8, Math.abs(this.playerSpeed))) * 0.45,
            -0.65,
            0.38,
          )
        : slopePitch +
          THREE.MathUtils.clamp(-turnResult.weightTransferLong * 0.095 + (this.boosting ? 0.022 : 0), -0.068, 0.055);
      const suspRes = stepVehicleSuspension(this.vehicleSuspension, {
        dt,
        groundY: this.playerY,
        targetPitchRad: targetSquatPitch,
        suspensionHealthPct: this.vehicleDamage.suspension,
        airborne,
        speedAbsMs: Math.abs(this.playerSpeed),
        isTruck,
      });
      this.playerPitch = suspRes.pitchRad;
      const rawCornerRoll =
        stabilityResult?.rollAngleRad ??
        THREE.MathUtils.clamp(Math.sign(turnResult.yawRateRadPerSec) * turnResult.lateralG * 0.075, -0.11, 0.11);
      // Negate visual roll so a left turn (+yawRate) leans the chassis subtly OUTWARD (right, -rotation.z) like a real 4-wheel car
      const cornerRoll = THREE.MathUtils.clamp(-rawCornerRoll * (isTruck ? 0.82 : 0.62), -0.095, 0.095);
      this.playerRoll = THREE.MathUtils.damp(
        this.playerRoll,
        airborne ? wobbleRoll : slopeRoll + cornerRoll + wobbleRoll,
        10,
        dt,
      );
      const suspHeaveY = airborne ? 0 : suspRes.heaveOffsetM;
      const crumple = this.crashDamage.playerVehicle.crumpleLevel;
      rig.root.scale.set(1 + crumple * 0.04, 1 - crumple * 0.14, 1 - crumple * 0.08);
      if (!isTruck) {
        applyPlayerCarCrumpleVisual(this.playerCar, crumple, this.crashDamage.lastImpactNormal, this.playerHeading);
        applyPlayerCarComponentDamageVisual(this.playerCar, this.vehicleDamage.tyres, this.vehicleDamage.suspension, this.vehicleDamage.body);
        let blownLeft = 0;
        let blownRight = 0;
        this.playerCar.wheels.forEach((wheel, index) => {
          const corner = (['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const)[index];
          if (!corner) return;
          const integrity = this.wheelIntegrity[corner] / 100;
          const base = wheel.userData.damageBaseScale as [number, number, number] | undefined;
          if (!base) wheel.userData.damageBaseScale = wheel.scale.toArray();
          const original = (wheel.userData.damageBaseScale as [number, number, number]);
          wheel.scale.set(original[0], original[1] * (0.62 + integrity * 0.38), original[2]);
          wheel.visible = integrity > 0.015;
          if (integrity < 0.25) {
            if (index === 0 || index === 2) blownLeft++;
            else blownRight++;
          }
        });
        // Asymmetric suspension sag & continuous metal rim-scraping sparks when driving on blown corners
        const cornerSagRoll = (blownLeft - blownRight) * 0.045;
        this.playerRoll += cornerSagRoll;

        this.rimScrapeAudioCooldown = Math.max(0, this.rimScrapeAudioCooldown - dt);
        if ((blownLeft > 0 || blownRight > 0) && !airborne && Math.abs(this.playerSpeed) > 6.5) {
          const cosH = Math.cos(this.playerHeading);
          const sinH = Math.sin(this.playerHeading);
          const wheelOffsets: Array<[number, number, 'frontLeft' | 'frontRight' | 'rearLeft' | 'rearRight']> = [
            [-0.98, -1.35, 'frontLeft'],
            [0.98, -1.35, 'frontRight'],
            [-0.98, 1.35, 'rearLeft'],
            [0.98, 1.35, 'rearRight'],
          ];
          for (const [lx, lz, corner] of wheelOffsets) {
            if (this.wheelIntegrity[corner] >= 25 || Math.random() > 0.55) continue;
            const wx = this.playerX + lx * cosH + lz * sinH;
            const wz = this.playerZ - lx * sinH + lz * cosH;
            this.vfx.emitCollisionSparks(wx, this.playerY + 0.14, wz, 2);
          }
          if (this.rimScrapeAudioCooldown <= 0) {
            soundEngine.playImpact('scrape');
            this.rimScrapeAudioCooldown = 0.24;
          }
        }

        // Animated rain windshield wipers (cadenced double sweep in rain, smoothly parked when dry)
        const activeCarRig = this.inGetawayCar ? this.getawayCarRig : this.playerCar;
        if (activeCarRig.wipers && activeCarRig.wipers.length > 0) {
          const targetPark = 0.08;
          if (this.weather === 'rain' && this.vehicleDamage.lights > 5) {
            this.wiperPhase += dt * 4.4;
            const sweep = 0.08 + Math.pow(0.5 - 0.5 * Math.cos(this.wiperPhase), 1.35) * 1.18;
            for (const w of activeCarRig.wipers) {
              w.rotation.z = sweep;
            }
          } else {
            this.wiperPhase = 0;
            for (const w of activeCarRig.wipers) {
              w.rotation.z = THREE.MathUtils.damp(w.rotation.z, targetPark, 8, dt);
            }
          }
        }

        // Cherry-orange hot brake rotor thermal glow under hard braking at speed
        if (activeCarRig.brakeRotorMat) {
          const hardBrakeHeat = braking && Math.abs(this.playerSpeed) > 12 ? Math.min(1, Math.abs(this.playerSpeed) / 36) : 0;
          this.brakeRotorGlow = THREE.MathUtils.damp(
            this.brakeRotorGlow,
            hardBrakeHeat,
            hardBrakeHeat > this.brakeRotorGlow ? 5.5 : 1.4,
            dt,
          );
          activeCarRig.brakeRotorMat.emissiveIntensity = this.brakeRotorGlow * 2.2;
        }
      }
      rig.root.position.set(this.playerX, this.playerY + suspHeaveY, this.playerZ);
      rig.root.rotation.order = 'YXZ';
      rig.root.rotation.set(this.playerPitch, this.playerHeading, this.playerRoll);

      // Animated steering wheel, true Ackermann front steer pivots, spinning wheels & seated character pose
      rig.steeringWheel.rotation.z = this.steerSmoothed * 0.6;
      posePlayerCharacter(charRig, 'sit', this.elapsed, this.steerSmoothed, false);
      if ('frontSteerPivots' in rig) {
        for (const p of rig.frontSteerPivots) {
          p.rotation.y =
            p.position.x < 0
              ? turnResult.frontWheelLeftAngleRad
              : turnResult.frontWheelRightAngleRad;
        }
      }
      const wheelSpin = (this.playerSpeed * dt) / (isTruck ? 0.48 : 0.42);
      for (const w of rig.wheels) {
        w.rotation.x -= wheelSpin * ((w.userData.wheelSpinSign as number) ?? 1);
      }
    }

    // Update boost underglow ground wash & upcoming curve-guide chevrons
    this.updateBoostUnderglowAndChevrons(dt, Boolean(hoverRig), airborne);

    // Vehicle rain wetness / red-earth dirt shader uniforms, headlights & visible damage smoke
    this.playerVehicleWetness = THREE.MathUtils.damp(
      this.playerVehicleWetness,
      this.weather === 'rain' ? Math.max(0.7, this.lastAppliedWeatherMods.intensity) : 0,
      this.weather === 'rain' ? 1.8 : 0.35,
      dt,
    );
    if (surface === 'gravel' && Math.abs(this.playerSpeed) > 6) {
      this.playerVehicleDirt = Math.min(1, this.playerVehicleDirt + dt * 0.085);
    } else if (this.weather === 'rain') {
      this.playerVehicleDirt = Math.max(0, this.playerVehicleDirt - dt * 0.14);
    }
    const vehUniforms = rig.root.userData.weatherUniforms as
      | { uWetness: { value: number }; uDirt: { value: number }; uDamage?: { value: number } }
      | undefined;
    if (vehUniforms) {
      vehUniforms.uWetness.value = this.playerVehicleWetness;
      vehUniforms.uDirt.value = this.playerVehicleDirt;
      if (vehUniforms.uDamage) {
        // Combine hull condition with component wear so accumulated damage is visible,
        // even when the vehicle still has enough health to remain drivable.
        const hullDamage = (100 - this.playerHealth) / 100;
        const bodyDamage = (100 - this.vehicleDamage.body) / 100;
        const engineDamage = (100 - this.vehicleDamage.engine) / 100;
        vehUniforms.uDamage.value = THREE.MathUtils.clamp(
          Math.max(hullDamage, bodyDamage * 0.92, engineDamage * 0.72),
          0,
          1,
        );
      }
    }
    const headlightMat = rig.root.userData.headlightMat as THREE.MeshStandardMaterial | undefined;
    if (headlightMat) {
      const baseHeadlightIntensity =
        this.inTunnel || this.timeOfDay === 'night' || this.weather === 'rain' || this.weather === 'fog'
          ? 2.2
          : this.timeOfDay === 'dawn'
            ? 1.55
            : 0.45;
      // Damaged lighting circuits visibly reduce the headlamp output; a fully
      // failed lighting system no longer appears to illuminate the road.
      const lightingHealth = THREE.MathUtils.clamp(this.vehicleDamage.lights / 100, 0, 1);
      headlightMat.emissiveIntensity = baseHeadlightIntensity * (0.025 + lightingHealth * 0.975);
    }
    if (!hoverRig && this.crashDamage.getTelemetrySummary().fireActive && Math.random() < 0.45) {
      const hoodX = this.playerX - Math.sin(this.playerHeading) * 1.45;
      const hoodZ = this.playerZ - Math.cos(this.playerHeading) * 1.45;
      this.vfx.emitFireFlame(hoodX, this.playerY + 0.72, hoodZ);
    } else if (!hoverRig) {
      const engineWear = 1 - THREE.MathUtils.clamp(this.vehicleDamage.engine / 100, 0, 1);
      const hullWear = 1 - THREE.MathUtils.clamp(this.playerHealth / 100, 0, 1);
      const smokeSeverity = Math.max(engineWear, hullWear * 0.65);
      const smokeChance = smokeSeverity > 0.35 ? 0.08 + smokeSeverity * 0.42 : 0;
      if (smokeChance > 0 && Math.random() < smokeChance) {
        const hoodX = this.playerX - Math.sin(this.playerHeading) * 1.45;
        const hoodZ = this.playerZ - Math.cos(this.playerHeading) * 1.45;
        const smokeColor = engineWear > 0.68 ? 0x374151 : 0x9ca3af;
        this.vfx.emitTyreSpray(hoodX, this.playerY + 0.72, hoodZ, smokeColor);
      }
    }

    // Pooled VFX: boost exhaust sparks, gravel red-earth dust, rain tyre spray & persistent tyre skid marks
    if (this.boosting && Math.random() < 0.75) {
      const rearX = this.playerX + Math.sin(this.playerHeading) * 1.75;
      const rearZ = this.playerZ + Math.cos(this.playerHeading) * 1.75;
      this.vfx.emitBoostSparks(rearX, this.playerY + 0.35, rearZ, Math.sin(this.playerHeading), Math.cos(this.playerHeading));
    }
    if (Math.abs(this.playerSpeed) > 6 && (surface === 'gravel' || this.weather === 'rain' || this.roadWetnessLevel > 0.28)) {
      const rearX = this.playerX + Math.sin(this.playerHeading) * 1.65;
      const rearZ = this.playerZ + Math.cos(this.playerHeading) * 1.65;
      if (this.weather === 'rain' || this.roadWetnessLevel > 0.28) {
        if (Math.random() < 0.72) {
          this.vfx.emitWaterSplash(rearX, this.playerY, rearZ, -Math.sin(this.playerHeading) * this.playerSpeed, -Math.cos(this.playerHeading) * this.playerSpeed);
        }
      } else if (Math.random() < 0.65) {
        this.vfx.emitTyreSpray(rearX, this.playerY, rearZ, 0xb97a56);
      }
    }
    const sliding =
      !hoverRig &&
      !airborne &&
      (turnResult.isSliding || (Math.abs(this.playerSpeed) > 9 && braking));
    if (sliding && Math.random() < Math.max(0.35, turnResult.slideIntensity * 0.95)) {
      this.vfx.emitSkidMark(this.playerX, this.playerY, this.playerZ, this.playerHeading, surface === 'gravel');
    }
    if (
      !hoverRig &&
      !airborne &&
      turnResult.slideIntensity > 0.32 &&
      surface !== 'gravel' &&
      this.weather !== 'rain' &&
      this.roadWetnessLevel <= 0.28 &&
      Math.random() < turnResult.slideIntensity * 0.65
    ) {
      const rearX = this.playerX + Math.sin(this.playerHeading) * 1.65;
      const rearZ = this.playerZ + Math.cos(this.playerHeading) * 1.65;
      this.vfx.emitTyreSpray(rearX, this.playerY, rearZ, 0xd9dde2);
    }

    // Roadblock fairness: flash beacons, check clean inspection stop in green bay vs breach
    if (this.roadblockActive && this.roadblockGroup.visible) {
      const beacons = this.roadblockGroup.userData.beacons as THREE.Mesh[] | undefined;
      if (beacons) {
        const flash = Math.floor(this.elapsed * 7) % 2 === 0;
        for (const b of beacons) {
          const mat = b.material as THREE.MeshStandardMaterial;
          if (mat) mat.emissiveIntensity = flash ? 3.2 : 0.35;
        }
      }
    }
    if (this.playerRole === 'driver' && this.roadblockActive && !this.roadblockBreached) {
      const dx = Math.abs(this.playerX - this.roadblockX);
      const dz = Math.abs(this.playerZ - this.roadblockZ);
      const speedKmh = Math.abs(this.playerSpeed) * 3.6;

      // Stopping cleanly inside either green stopping bay clears roadblock without chase!
      if (dx <= 7.8 && dz >= 4.5 && dz <= 23.0 && speedKmh < 12) {
        this.roadblockStopTimer += dt;
        if (this.roadblockStopTimer >= 1.0) {
          this.roadblockBreached = true;
          this.roadblockActive = false;
          this.roadblockGroup.visible = false;
          this.roadblockStopTimer = 0;
          this.roadblockClearedBannerTimer = 3.2;
          this.runRoadblockBayCleared = true;
          this.addStylePoints(350, 'INSPECTION CLEAN', 'KUFUFUZA BWINO', true);
          this.bankStylePoints('CHECKPOINT');
          if (this.careerLevel === 3) this.miniObjectiveStatus = 'done';
          soundEngine.playChime('success');
          this.emitRadio(
            'Roadblock Inspection',
            'Vehicle checked cleanly — proceed safely with no pursuit!',
            'Kuyang’anira kwatha bwino — pitirizani ulendo wanu!',
            'info',
          );
        }
      } else {
        this.roadblockStopTimer = Math.max(0, this.roadblockStopTimer - dt * 0.8);
      }

      if (dz < 2.2) {
        if (dx < 7.4) {
          this.roadblockBreached = true;
          const smashingThrough = speedKmh >= 95 || this.boosting;
          this.boosting = false;
          if (smashingThrough) {
            // High-speed / Boosted blockade smash: cinematic slow-mo punch through barrier!
            this.slowMoTimer = Math.max(this.slowMoTimer, 0.28);
            this.playerSpeed *= 0.68;
            this.roadblockGroup.visible = false;
            this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.7, this.playerZ, 18);
            this.applyDamage(12);
            this.showPickupToast('combo', 'Blockade Smashed!', 'Chotsekera Chaphwanyika!', '+400');
            this.addStylePoints(400, 'BLOCKADE SMASH', 'KUPHWANYA CHOTSEKERA', true);
            soundEngine.playImpact('hard');
            this.vibrate(75);
          } else {
            this.playerSpeed = 0;
            this.playerZ = this.playerZ >= this.roadblockZ ? this.roadblockZ + 2.6 : this.roadblockZ - 2.6;
            this.breakCombo();
            this.applyDamage(20);
            soundEngine.playImpact('hard');
          }
          this.recordOffence('roadblockBreach', OFFENCE_FINES.roadblockBreach, 'M1 Police Roadblock');
          this.triggerPolicePursuit(
            'Breached M1 Police Roadblock! 990 Rapid Response pursuing!',
            'Mwaphwanya chotsekera msewu! Apolisi 990 akukulondozani!',
          );
          this.escalateToLevel3();
        } else if (dx < 14) {
          this.roadblockBreached = true;
          if (Math.abs(this.playerSpeed) * 3.6 > 65) {
            this.slowMoTimer = GAME_CONFIG.feel.roadblockGapSlowMoSec;
            this.showPickupToast('combo', 'Roadblock Gap!', 'Mpata Wodziwika!', '+Gap');
            this.addStylePoints(220, 'GAP ESCAPE', 'MPATA WODZIWIKA', true);
          }
          this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'M1 Police Roadblock');
          this.triggerPolicePursuit(
            'Bypassed Police Roadblock without stopping! 990 pursuing!',
            'Mwadutsa chotsekera msewu mosaima! Apolisi 990 akukulondozani!',
          );
        }
      }
    }

    // Convoy Contract arrival check at Chisamba Airstrip
    if (
      this.coopModeKind === 'coopConvoy' &&
      !this.coopLocalArrived &&
      this.playerZ <= -430 &&
      Math.abs(this.playerX) < 55 &&
      Math.abs(this.playerSpeed) < 15
    ) {
      this.coopLocalArrived = true;
      soundEngine.playChime('success');
      this.emitRadio(
        'Chisamba Convoy Control',
        this.coopPartnerArrived
          ? 'Both convoy vehicles arrived safely!'
          : 'You reached Chisamba Airstrip! Waiting for convoy partner.',
        this.coopPartnerArrived
          ? 'Magulu onse afika bwino ku Chisamba!'
          : 'Mwafika ku Chisamba! Dikirirani mnzanu.',
        'info',
      );
    }

    this.gazelleRig.mainRotor.rotation.y += dt * 0.6;
    this.pumaRig.mainRotor.rotation.y += dt * 0.4;
  }

  private stepDrivingRings(dt: number): void {
    if (this.playerRole !== 'driver') return;
    const canCollect = !this.coopModeKind || this.coopModeKind !== 'coopEscape' || this.isCoopControlOwner();
    const activeSlot: 1 | 2 | 3 =
      this.coopModeKind === 'coopEscape' ? this.coopDriverPilotSlot : this.coopSlot || 1;

    for (const dr of this.drivingRings) {
      if (dr.collected || !dr.rig.root.visible) continue;
      dr.rig.beaconMesh.rotation.y += dt * 2.4;
      dr.rig.beaconMesh.position.y = 2.35 + Math.sin(this.elapsed * 3.5 + dr.def.z * 0.05) * 0.16;

      if (!canCollect) continue;

      const dist = Math.hypot(this.playerX - dr.def.x, this.playerZ - dr.def.z);
      if (dist < 4.4) {
        dr.collected = true;
        dr.rig.root.visible = false;
        if (!this.collectedRingIds.has(dr.def.id)) {
          this.collectedRingIds.add(dr.def.id);
          const ringCredit = this.creditWallet.collectRing(this.getEconomyClockMs());
          this.cash += ringCredit;
          if (this.creditWallet.totalRings % DEFAULT_ECONOMY_CONFIG.rings.milestoneEvery === 0) {
            this.emitRadio(
              'Ring Milestone',
              `${this.creditWallet.totalRings} rings collected! +MK ${DEFAULT_ECONOMY_CONFIG.rings.milestoneBonus} milestone bonus!`,
              `Zingwe ${this.creditWallet.totalRings}! +MK ${DEFAULT_ECONOMY_CONFIG.rings.milestoneBonus}!`,
              'info',
            );
          }
          this.ringsEarnedBySlot[activeSlot] = (this.ringsEarnedBySlot[activeSlot] || 0) + 1;
          const uniqueCount = this.collectedRingIds.size;

          // Every 3 unique road rings restores +15 percentage points of current vehicle condition (capped at 100%, one-shot)
          const milestone = Math.floor(uniqueCount / 3) * 3;
          if (milestone >= 3 && milestone > this.lastRepairRingMilestone) {
            this.lastRepairRingMilestone = milestone;
            const prevHp = Math.round(this.playerHealth);
            this.repairVehicle(15);
            const gained = Math.max(0, Math.round(this.playerHealth) - prevHp);
            this.ringMilestoneBanner = gained > 0 ? `Vehicle Repaired +${gained}%` : 'Vehicle Repaired (100%)';
            this.ringMilestoneBannerTimer = 3.2;
            this.emitRadio(
              `Vehicle Repaired +${gained}%`,
              `${uniqueCount} unique rings! +${gained}% vehicle condition restored (${Math.round(this.playerHealth)}%).`,
              `Zingwe ${uniqueCount}! Galimoto yakonzedwa +${gained}%.`,
              'info',
            );
          }

          // 6 unique -> +5% top speed; 12 unique -> +10% top speed
          if (uniqueCount >= 12 && this.ringSpeedUpgradePct < 10) {
            this.ringSpeedUpgradePct = 10;
            this.ringMilestoneBanner = 'Speed Upgrade II (+10%)';
            this.ringMilestoneBannerTimer = 3.5;
            this.emitRadio(
              'Speed Upgrade II (+10%)',
              '12 unique rings collected! +10% base top speed active (speed limits still apply!).',
              'Zingwe 12! Liwiro la galimoto lakwera +10%.',
              'info',
            );
          } else if (uniqueCount >= 6 && this.ringSpeedUpgradePct < 5) {
            this.ringSpeedUpgradePct = 5;
            this.ringMilestoneBanner = 'Speed Upgrade I (+5%)';
            this.ringMilestoneBannerTimer = 3.5;
            this.emitRadio(
              'Speed Upgrade I (+5%)',
              '6 unique rings collected! +5% base top speed active (speed limits still apply!).',
              'Zingwe 6! Liwiro la galimoto lakwera +5%.',
              'info',
            );
          }

          // 18 unique rings: Free Roam fits Rocket Pods; Campaign / Pursuit Challenge awards Courier Mastery Bonus
          if (uniqueCount >= 18) {
            if (this.gameMode === 'freeRoam' && !this.rocketUnlocked) {
              this.rocketUnlocked = true;
              this.rocketCharges = 1;
              if (this.playerCar.rocketPods) this.playerCar.rocketPods.visible = true;
              if (this.playerTruck.rocketPods) this.playerTruck.rocketPods.visible = true;
              this.ringMilestoneBanner = 'Rocket Pods Fitted · Launch Ready';
              this.ringMilestoneBannerTimer = 4.0;
              soundEngine.playShieldGain();
              this.emitRadio(
                'Rocket Pods Fitted [B]',
                '18 unique rings! Rocket Pods fitted for 10s Rocket Flight — press [B] or tap Launch when clear!',
                'Zingwe 18! Rocket Pods zaikidwa — dinikizani [B] pamalo otseguka!',
                'info',
              );
            } else if (this.gameMode !== 'freeRoam' && !this.courierMasteryAwarded) {
              this.courierMasteryAwarded = true;
              this.cash += 15000;
              this.boostCharge = 100;
              this.repairVehicle(25);
              this.ringMilestoneBanner = 'Courier Mastery · +MK 15,000 + Full Boost';
              this.ringMilestoneBannerTimer = 4.0;
              soundEngine.playShieldGain();
              this.emitRadio(
                'Courier Mastery Bonus',
                '18 unique rings! +MK 15,000, Full Boost & +25% Armor Repair awarded.',
                'Zingwe 18! Mwalandira +MK 15,000, Boost yonse & kukonza galimoto +25%.',
                'info',
              );
            }
          }
        }
        this.ringCombo++;
        this.ringBestCombo = Math.max(this.ringBestCombo, this.ringCombo);
        // Three consecutive rings activate a x2 multiplier for subsequent rings (4th ring onward while chain >= 3)
        const mult = this.ringCombo >= 4 ? 2 : 1;
        this.ringPoints += dr.def.points * mult;
        this.addStylePoints(dr.def.points, 'ROUTE RING', 'MZINGA WA NJIRA', this.ringCombo >= 3);
        this.showPickupToast('ring', 'Route Ring', 'Mzinga wa Njira', `+${dr.def.points * mult}`);
        soundEngine.playRing(dr.def.type, this.ringCombo);
        this.vibrate(dr.def.type === 'purple' ? 45 : 22);

        if (this.ringCombo === 3) {
          this.emitRadio(
            'Route Streak ×2',
            '3 consecutive rings! ×2 multiplier activated for all subsequent rings.',
            'Zingwe zitatu zotsatizana! Mphotho yachulukitsidwa ×2.',
            'info',
          );
        }
        if (!this.bonusBranchUnlocked && this.ringCombo >= 5) {
          this.bonusBranchUnlocked = true;
          for (const pr of this.drivingRings) {
            if (pr.def.type === 'purple' && !pr.collected) {
              pr.rig.root.visible = true;
            }
          }
          soundEngine.playChime('success');
          this.emitRadio(
            'Bonus Branch Unlocked',
            '5-ring streak! Purple Bonus Branch (+50 pts/ring) now open in Southern Highlands!',
            'Zingwe zisanu! Njira Yofiirira (+50 pts) yatsegulidwa!',
            'info',
          );
        }
        continue;
      }

      // Detect missed ring only along the corridor the player is actively driving
      if (!dr.missed) {
        const laneThreshold = dr.def.corridor === 'main' ? 28 : 24;
        const passedZ = dr.def.corridor === 'main' ? dr.def.z - 22 : dr.def.z - 20;
        if (this.playerZ < passedZ && Math.abs(this.playerX - dr.def.x) < laneThreshold) {
          dr.missed = true;
          if (this.ringCombo > 0) {
            this.ringCombo = 0;
            this.setHandlingStatus('comboBroken', 1.8);
            soundEngine.playRingMiss();
          }
        }
      }
    }
  }

  private stepRuralAmbientCollisions(canCollide: boolean, dt: number): void {
    if (!canCollide || (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck')) return;
    const speedKmh = Math.abs(this.playerSpeed) * 3.6;
    if (speedKmh < 1) return;

    // Native wildlife uses the same continuous relative-motion sweep and witness-reporting
    // pathway as rural livestock and traders. A single impact starts a recovery/flight state.
    const wildlifeActors = this.wildlifeSystem?.getActors() ?? [];
    for (const animal of wildlifeActors) {
      if (animal.collisionCooldown > 0) continue;
      const radius = animal.species === 'kudu' ? 1.75 : animal.species === 'guineafowl' ? 0.72 : 1.25;
      const hit = sweptRuralActorHit(
        this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ,
        animal.x, animal.z, radius, animal.previousX, animal.previousZ,
      );
      if (!hit) continue;

      const impactMs = Math.abs(this.playerSpeed);
      const awayX = animal.x - hit.x;
      const awayZ = animal.z - hit.z;
      const awayLength = Math.hypot(awayX, awayZ) || 1;
      const normalX = awayX / awayLength;
      const normalZ = awayZ / awayLength;
      this.wildlifeSystem?.registerImpact(animal, normalX, normalZ, impactMs);
      this.playerSpeed *= impactMs * 3.6 > 55 ? 0.12 : 0.34;
      this.boosting = false;
      this.breakCombo();
      this.miniObjectiveFaults++;
      this.ringPoints = Math.max(0, this.ringPoints - 100);

      const entityType = animal.species === 'kudu' ? 'largeAnimal' : 'smallAnimal';
      this.crashDamage.applyVehicleToEntityImpact(
        `wildlife_${animal.species}_${Math.round(animal.homeX)}_${Math.round(animal.homeZ)}`,
        entityType,
        impactMs,
        { x: normalX, y: 0, z: normalZ },
        { x: animal.x, y: animal.y, z: animal.z },
        'vehicleCollision',
      );
      this.applyVehicleImpactRoll(impactMs, -normalX, -normalZ);
      this.crashDamage.applyPlayerVehicleImpact({
        impactSpeedMs: impactMs * (entityType === 'largeAnimal' ? 0.72 : 0.38),
        normal: { x: -normalX, y: 0, z: -normalZ },
        point: { x: this.playerX, y: this.playerY + 0.4, z: this.playerZ },
        source: 'animal',
      });
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
      this.shakeIntensity = Math.min(1.5, this.shakeIntensity + 0.3);
      soundEngine.playImpact('hard');
      this.vibrate([65, 35, 65]);

      const witnesses = this.pedestrians.filter((ped) =>
        ped.active && Math.hypot(ped.x - animal.x, ped.z - animal.z) < 48,
      ).length + this.regionalAmbientGroups.reduce((count, group) => {
        const nearby = (group.userData.ruralAmbientActors ?? []) as RuralAmbientActorState[];
        return count + nearby.filter((other) =>
          other.kind === 'trader' && Math.hypot(other.x - animal.x, other.z - animal.z) < 48,
        ).length;
      }, 0);
      const settlementNearby = REGIONAL_SETTLEMENTS.some((settlement) =>
        Math.hypot(settlement.x - animal.x, settlement.z - animal.z) < 85,
      );
      if (this.playerRole === 'driver' && this.pursuitLevel === 0 && !this.plateAlertActive &&
          shouldDispatchWitnessReport(witnesses, settlementNearby)) {
        this.triggerPolicePursuit(
          'Roadside witnesses reported a vehicle striking wildlife! Malawi Police 990 units are searching for the vehicle.',
          'Anthu a m’mphepete mwa msewu anena za galimoto kugunda nyama zakutchire! Apolisi 990 akufufuza galimotoyo.',
        );
        this.plateRecorded = false;
        this.witnessReportPursuitTimer = 8.5;
      } else {
        this.setAlertReason('Wildlife collision — slow down and check the roadside!', 4.5);
      }
      return;
    }

    for (const group of this.regionalAmbientGroups) {
      const actors = (group.userData.ruralAmbientActors ?? []) as RuralAmbientActorState[];
      for (const actor of actors) {
        actor.collisionCooldown = Math.max(0, (actor.collisionCooldown ?? 0) - dt);
        if (actor.collisionCooldown > 0) continue;
        const radius = actor.kind === 'livestock' ? 1.65 : 1.35;
        const hit = sweptRuralActorHit(
          this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ,
          actor.x, actor.z, radius,
          actor.previousX ?? actor.x, actor.previousZ ?? actor.z,
        );
        if (!hit) continue;

        actor.collisionCooldown = 2.8;
        // Preserve the true pre-response impact velocity for entity and vehicle damage.
        // Player speed is reduced below as the post-impact response, not the collision input.
        const impactMs = Math.abs(this.playerSpeed);
        const awayX = actor.x - hit.x;
        const awayZ = actor.z - hit.z;
        const awayLength = Math.hypot(awayX, awayZ) || 1;
        actor.impactVelocityX = (awayX / awayLength) * (actor.kind === 'livestock' ? 4.8 : 3.6);
        actor.impactVelocityZ = (awayZ / awayLength) * (actor.kind === 'livestock' ? 4.8 : 3.6);
        actor.impactRemaining = actor.kind === 'livestock' ? 0.72 : 0.58;
        actor.startleHeading = Math.atan2(-awayX, -awayZ);
        actor.startleRemaining = actor.kind === 'livestock' ? 1.5 : 1.1;
        actor.pauseRemaining = 0;

        this.miniObjectiveFaults++;
        this.playerSpeed *= speedKmh > 55 ? 0.12 : 0.34;
        this.boosting = false;
        this.ringPoints = Math.max(0, this.ringPoints - 100);
        this.breakCombo();
        const actorDamageType =
          actor.kind === 'trader'
            ? 'person'
            : actor.animalSpecies === 'cattle'
              ? 'largeAnimal'
              : 'smallAnimal';
        this.crashDamage.applyVehicleToEntityImpact(
          `rural_${actor.kind}_${Math.round(actor.anchorX)}_${Math.round(actor.anchorZ)}`,
          actorDamageType,
          impactMs,
          { x: awayX / awayLength, y: 0, z: awayZ / awayLength },
          { x: actor.x, y: this.playerY, z: actor.z },
          'vehicleCollision',
        );
        this.applyVehicleImpactRoll(impactMs, -awayX / awayLength, -awayZ / awayLength);
        this.crashDamage.applyPlayerVehicleImpact({
          impactSpeedMs: impactMs * (actorDamageType === 'largeAnimal' ? 0.85 : 0.45),
          normal: { x: -awayX / awayLength, y: 0, z: -awayZ / awayLength },
          point: { x: this.playerX, y: this.playerY + 0.4, z: this.playerZ },
          source: actorDamageType === 'person' ? 'pedestrian' : 'animal',
        });
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
        this.shakeIntensity = Math.min(1.5, this.shakeIntensity + 0.32);
        this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.35, this.playerZ, 8);
        soundEngine.playImpact('hard');
        this.vibrate([65, 35, 65]);

        const witnesses = this.pedestrians.filter((ped) =>
          ped.active && Math.hypot(ped.x - actor.x, ped.z - actor.z) < 48,
        ).length + actors.filter((other) =>
          other !== actor && other.kind === 'trader' && Math.hypot(other.x - actor.x, other.z - actor.z) < 48,
        ).length;
        const settlementNearby = REGIONAL_SETTLEMENTS.some((settlement) =>
          Math.hypot(settlement.x - actor.x, settlement.z - actor.z) < 85,
        );
        if (this.playerRole === 'driver' && this.pursuitLevel === 0 && !this.plateAlertActive &&
            shouldDispatchWitnessReport(witnesses, settlementNearby)) {
          const startsWitnessPursuit = this.pursuitLevel === 0 && !this.plateAlertActive;
          this.triggerPolicePursuit(
            actor.kind === 'livestock'
              ? 'Roadside witnesses reported a vehicle striking livestock! Malawi Police 990 units are searching for the vehicle.'
              : 'Rural witnesses reported a vehicle striking a pedestrian! Malawi Police 990 units are searching for the vehicle.',
            actor.kind === 'livestock'
              ? 'Anthu a m’mphepete mwa msewu anena za galimoto kugunda ziweto! Apolisi 990 akufufuza galimotoyo.'
              : 'Anthu a m’mphepete mwa msewu anena za galimoto kugunda munthu! Apolisi 990 akufufuza galimotoyo.',
          );
          if (startsWitnessPursuit) {
            this.plateRecorded = false;
            this.witnessReportPursuitTimer = 8.5;
          }
        } else {
          this.setAlertReason(
            actor.kind === 'livestock'
              ? 'Livestock collision — slow down and check the roadside!'
              : 'Pedestrian collision — stop and check the scene!',
            4.5,
          );
        }
        return;
      }
    }
  }

  private stepRoadObstacles(dt: number): void {
    const canCollide = !this.coopModeKind || this.coopModeKind === 'coopConvoy' || this.isCoopControlOwner();
    const fwdX = -Math.sin(this.playerHeading);
    const fwdZ = -Math.cos(this.playerHeading);
    const mult = this.getUpgradeMultipliers();
    this.stepRuralAmbientCollisions(canCollide, dt);

    // Active police spike strips
    for (const sp of this.spikeStrips) {
      if (!sp.active) continue;
      sp.ttl -= dt;
      if (sp.ttl <= 0) {
        sp.active = false;
        sp.mesh.visible = false;
        continue;
      }
      if (!canCollide) continue;
      const sd = Math.hypot(this.playerX - sp.x, this.playerZ - sp.z);
      if (sd < 3.4) {
        sp.active = false;
        sp.mesh.visible = false;
        this.reducedGripTimer = Math.max(this.reducedGripTimer, 3.2);
        this.steeringDamaged = true;
        const hitRightSide = Math.random() > 0.5;
        this.steeringDamagePull = (hitRightSide ? 1 : -1) * 0.24;
        this.wheelIntegrity = damageWheelIntegrity(
          this.wheelIntegrity,
          Math.max(19, Math.abs(this.playerSpeed)),
          hitRightSide ? 1 : -1,
          0,
        );
        this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.22, this.playerZ, 12);
        this.playerSpeed *= 0.48;
        this.setHandlingStatus('steeringDamaged', 3.2);
        this.setAlertReason('Spike strip punctured tyres — hold steady or pass a Garage to repair!', 4.2);
        soundEngine.playImpact('hard');
        this.vibrate([70, 30, 70]);
      } else if (!sp.dodged && this.playerZ < sp.z - 8 && Math.abs(this.playerX - sp.x) < 16) {
        sp.dodged = true;
        this.runSpikeDodgeCount++;
      }
    }

    this.unexpectedCrossingTimer = Math.max(0, this.unexpectedCrossingTimer - dt);
    if (this.unexpectedCrossingTimer <= 0) {
      this.tryStartUnexpectedRoadCrossing();
      this.unexpectedCrossingTimer = 19 + this.businessPedRng() * 24;
    }

    for (const o of this.roadObstacles) {
      if (o.cooldown > 0) o.cooldown = Math.max(0, o.cooldown - dt);
      if (o.randomCrossing) {
        const crossing = o.crossingState;
        if (!crossing?.active) {
          o.mesh.visible = false;
          continue;
        }
        stepRoadCrossing(crossing, dt);
        o.x = crossing.x;
        o.z = crossing.z;
        o.y = groundHeightAt(o.x, o.z);
        o.mesh.position.set(o.x, o.y, o.z);
        o.mesh.rotation.y = headingFromVelocityXZ(crossing.endX - crossing.startX, crossing.endZ - crossing.startZ);
        if (crossing.kind === 'person') {
          const pedestrianRig = o.mesh.userData.charRig as PlayerCharacterRig | undefined;
          if (pedestrianRig) posePlayerCharacter(pedestrianRig, 'walk', this.elapsed * 3.2, 0, true);
        }
        if (!crossing.active) {
          o.mesh.visible = false;
          o.cooldown = 18;
          continue;
        }
      } else if (!o.scattered) {
        if (o.def.kind === 'livestock') {
          o.x = o.baseX + Math.sin(this.elapsed * 0.85 + o.phase) * 3.8;
          o.y = groundHeightAt(o.x, o.z);
          o.mesh.position.set(o.x, o.y, o.z);
          o.mesh.rotation.y = Math.cos(this.elapsed * 0.85 + o.phase) >= 0 ? Math.PI / 2 : -Math.PI / 2;
        } else if (o.def.kind === 'minibusPullout') {
          const distToPlayer = Math.hypot(this.playerX - o.x, this.playerZ - o.z);
          if (!o.triggered && distToPlayer < 52 && this.playerZ > o.z) {
            o.triggered = true;
            this.setAlertReason('Minibus pulling out ahead — watch left lane!', 3.0);
          }
          if (o.triggered) {
            const targetX = roadCenterX(o.z) - 3.2;
            o.x = THREE.MathUtils.damp(o.x, targetX, 2.2, dt);
            o.z -= 6.5 * dt;
            o.y = groundHeightAt(o.x, o.z);
            o.mesh.position.set(o.x, o.y, o.z);
          }
        } else if (o.def.kind === 'tobaccoConvoy' || o.def.kind === 'procession') {
          const convoySpeed = o.def.kind === 'tobaccoConvoy' ? 5.2 : 3.4;
          o.z -= convoySpeed * dt;
          if (o.z < -290) o.z = 320;
          o.x = (o.z < 50 && o.z > -180 && o.baseX < -40 ? hillsLoopX(o.z) : roadCenterX(o.z)) + (o.baseX >= 0 ? 3.5 : -3.5);
          o.y = groundHeightAt(o.x, o.z);
          o.mesh.position.set(o.x, o.y, o.z);
          o.mesh.rotation.y = roadTangentAngle(o.z);
        }
      }

      if (o.scattered) {
        o.vy -= 18 * dt;
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        o.z += o.vz * dt;
        const floorY = groundHeightAt(o.x, o.z);
        if (o.y <= floorY) {
          o.y = floorY;
          o.vy = Math.abs(o.vy) * 0.28;
          o.vx *= 0.72;
          o.vz *= 0.72;
          o.rotSpeed *= 0.65;
          if (Math.hypot(o.vx, o.vz) < 0.4) {
            o.scattered = false;
            o.vx = 0;
            o.vy = 0;
            o.vz = 0;
            o.rotSpeed = 0;
          }
        }
        o.mesh.position.set(o.x, o.y, o.z);
        o.mesh.rotation.x += o.rotSpeed * dt;
        o.mesh.rotation.z += o.rotSpeed * 0.6 * dt;
      }

      if (!canCollide || o.cooldown > 0) continue;

      const hitRadius = o.def.radius + 1.15;
      const seg = closestPointOnSegmentXZ(this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, o.x, o.z);
      const sweptCrossingHit = o.randomCrossing && sweptRoadCrossingHit(
        this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, o.x, o.z, hitRadius,
      );
      if (!sweptCrossingHit && seg.distSq >= hitRadius * hitRadius) {
        // Near miss tracking at speed!
        if (!o.triggered && seg.distSq < (hitRadius + 2.4) * (hitRadius + 2.4) && Math.abs(this.playerSpeed) > 22) {
          this.runNearMissCount++;
        }
        continue;
      }

      const hitX = seg.x;
      const hitZ = seg.z;
      const dx = hitX - o.x;
      const dz = hitZ - o.z;
      const dist = Math.hypot(dx, dz);
      const speedKmh = Math.abs(this.playerSpeed) * 3.6;
      const toX = (o.x - hitX) / Math.max(0.1, dist);
      const toZ = (o.z - hitZ) / Math.max(0.1, dist);
      const headOnFactor = Math.max(0, fwdX * toX + fwdZ * toZ);

      if (o.randomCrossing) {
        o.cooldown = 24;
        if (o.crossingState) o.crossingState.active = false;
        o.mesh.visible = false;
        this.miniObjectiveFaults++;
        // Capture collision speed before applying the post-impact speed response.
        const crossingSpeedMs = Math.abs(this.playerSpeed);
        this.playerSpeed *= speedKmh > 55 ? 0.12 : 0.34;
        this.boosting = false;
        this.breakCombo();
        const crossingEntityType = o.def.kind === 'marketCrowd' ? 'person' : 'smallAnimal';
        this.crashDamage.applyVehicleToEntityImpact(
          `crossing_${o.def.kind}_${Math.round(o.x)}_${Math.round(o.z)}`,
          crossingEntityType,
          crossingSpeedMs,
          { x: toX, y: 0, z: toZ },
          { x: o.x, y: o.y, z: o.z },
          'vehicleCollision',
        );
        this.applyVehicleImpactRoll(crossingSpeedMs, -toX, -toZ);
        this.crashDamage.applyPlayerVehicleImpact({
          impactSpeedMs: crossingSpeedMs * 0.5,
          normal: { x: -toX, y: 0, z: -toZ },
          point: { x: hitX, y: this.playerY + 0.4, z: hitZ },
          source: crossingEntityType === 'person' ? 'pedestrian' : 'animal',
        });
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.06);
        soundEngine.playImpact('hard');
        this.vibrate([65, 35, 65]);
        const witnesses = this.pedestrians.filter((ped) =>
          ped.active && Math.hypot(ped.x - o.x, ped.z - o.z) < 48,
        ).length;
        const settlementNearby = REGIONAL_SETTLEMENTS.some((settlement) =>
          Math.hypot(settlement.x - o.x, settlement.z - o.z) < 85,
        );
        if (this.playerRole === 'driver' && shouldDispatchWitnessReport(witnesses, settlementNearby)) {
          const startsWitnessPursuit = this.pursuitLevel === 0 && !this.plateAlertActive;
          this.triggerPolicePursuit(
            o.def.kind === 'marketCrowd'
              ? 'Witnesses reported a vehicle striking a pedestrian! Malawi Police 990 units are searching for the vehicle.'
              : 'Roadside witnesses reported a vehicle striking livestock! Malawi Police 990 are searching for the vehicle.',
            o.def.kind === 'marketCrowd'
              ? 'Anthu aona galimoto ikugunda munthu! Apolisi 990 akufufuza galimotoyo.'
              : 'Anthu aona galimoto ikugunda ziweto! Apolisi 990 akufufuza galimotoyo.',
          );
          if (startsWitnessPursuit) {
            // This is a short witness-led search, not a plate-recorded long-term alert.
            this.plateRecorded = false;
            this.witnessReportPursuitTimer = 8.5;
          }
        } else {
          this.setAlertReason(o.def.kind === 'marketCrowd' ? 'Pedestrian collision — stop and check the scene!' : 'Livestock collision — slow down and check the roadside!', 4.5);
        }
      } else if (o.def.kind === 'cone' || o.def.kind === 'crate') {
        o.scattered = true;
        o.cooldown = 3.0;
        if (this.careerLevel === 2) this.miniObjectiveFaults++;
        const kick = Math.max(8, Math.abs(this.playerSpeed) * 1.15);
        const latSign = dx >= 0 ? -1 : 1;
        o.vx = fwdX * kick + latSign * 4.5;
        o.vy = 5.5 + Math.min(6, speedKmh * 0.06);
        o.vz = fwdZ * kick;
        o.rotSpeed = (Math.random() > 0.5 ? 1 : -1) * (8 + Math.random() * 6);

        this.wobbleTimer = Math.max(this.wobbleTimer, 0.45 / mult.wobbleDampen);
        this.playerSpeed *= 0.94;
        this.shakeIntensity = Math.min(1.5, this.shakeIntensity + 0.16);
        soundEngine.playImpact('cone');
        this.vibrate(25);
        this.setHandlingStatus('wobble', 1.4);
      } else if (o.def.kind === 'pothole' || o.def.kind === 'deepGravel' || o.def.kind === 'wetShoulder' || o.def.kind === 'washout' || o.def.kind === 'floodedRoad') {
        o.cooldown = 1.6;
        const harsh = speedKmh > 65 || this.boosting;
        const joltFactor = o.def.kind === 'washout' ? 1.35 / mult.wobbleDampen : 1.0 / mult.wobbleDampen;
        this.reducedGripTimer = Math.max(this.reducedGripTimer, harsh ? 1.85 : 1.05);
        this.wobbleTimer = Math.max(this.wobbleTimer, (harsh ? 0.65 : 0.3) * joltFactor);
        this.playerSpeed *= harsh ? 0.82 : 0.9;
        if (harsh) {
          this.playerHeading += (Math.random() > 0.5 ? 1 : -1) * (this.boosting ? 0.14 : 0.07) / mult.wobbleDampen;
        }
        const isWet = o.def.kind === 'wetShoulder' || o.def.kind === 'floodedRoad';
        const puffCol = isWet ? 0x93c5fd : 0x9c5838;
        this.vfx.emitTyreSpray(o.x, o.y, o.z, puffCol);
        this.vfx.emitTyreSpray(this.playerX, this.playerY, this.playerZ, puffCol);
        soundEngine.playImpact(isWet ? 'splash' : 'pothole');
        this.vibrate(harsh ? 55 : 28);
        this.setHandlingStatus('reducedGrip', this.reducedGripTimer);
        if (o.def.kind === 'floodedRoad') this.setAlertReason('Flooded road surface — hydroplaning grip loss!', 2.6);
        else if (o.def.kind === 'washout') this.setAlertReason('Road washout — suspension rattled!', 2.6);
      } else if (o.def.kind === 'livestock' || o.def.kind === 'marketCrowd') {
        o.cooldown = 2.8;
        this.miniObjectiveFaults++;
        this.playerSpeed *= 0.52;
        this.boosting = false;
        this.ringPoints = Math.max(0, this.ringPoints - 100);
        this.breakCombo();
        soundEngine.playChime('warning');
        this.vibrate(45);
        if (o.def.kind === 'marketCrowd') {
          this.applyDamage(8);
          this.setAlertReason('Market crowd near-miss — slow down near stalls (-100 pts)!', 3.5);
          if (this.playerRole === 'driver' && this.pursuitLevel === 0 && !this.plateAlertActive && this.offences.length === 0) {
            this.triggerPolicePursuit(
              'Market witnesses reported a vehicle striking pedestrians! Malawi Police 990 are searching for the vehicle.',
              'Anthu a pamsika anena za galimoto yomwe yagunda anthu! Apolisi 990 akufufuza galimotoyo.',
            );
            this.plateRecorded = false;
            this.witnessReportPursuitTimer = 8.5;
          }
        } else {
          this.applyDamage(12);
          this.setAlertReason('Livestock crossing — goats scattered safely (-100 pts)!', 3.5);
          const witnesses = this.pedestrians.filter((ped) =>
            ped.active && Math.hypot(ped.x - o.x, ped.z - o.z) < 48,
          ).length;
          const settlementNearby = REGIONAL_SETTLEMENTS.some((settlement) =>
            Math.hypot(settlement.x - o.x, settlement.z - o.z) < 85,
          );
          if (this.playerRole === 'driver' && this.pursuitLevel === 0 && !this.plateAlertActive &&
              this.offences.length === 0 && shouldDispatchWitnessReport(witnesses, settlementNearby)) {
            this.triggerPolicePursuit(
              'Roadside witnesses reported a vehicle striking livestock! Malawi Police 990 are searching for the vehicle.',
              'Anthu aona galimoto ikugunda ziweto! Apolisi 990 akufufuza galimotoyo.',
            );
            this.plateRecorded = false;
            this.witnessReportPursuitTimer = 8.5;
          }
        }
      } else {
        // Parked sedan, solid concrete barrier, minibus pullout, tobacco convoy, or procession
        o.cooldown = 0.85;
        this.miniObjectiveFaults++;
        const pushDist = o.def.radius + 1.25 - dist;
        if (pushDist > 0 && dist > 0.01) {
          this.playerX = hitX + (dx / dist) * pushDist;
          this.playerZ = hitZ + (dz / dist) * pushDist;
        } else {
          this.playerX = hitX;
          this.playerZ = hitZ;
        }

        if (this.playerRole === 'police') this.policeCollisions++;

        if (headOnFactor < 0.5 && speedKmh < 48) {
          this.playerSpeed *= 0.62;
          this.playerHeading += (dx >= 0 ? -1 : 1) * 0.06;
          this.shakeIntensity = Math.min(1.3, this.shakeIntensity + 0.28);
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.3, this.playerZ, 6);
          soundEngine.playImpact('scrape');
          this.vibrate(32);
          this.setHandlingStatus('wobble', 1.4);
          this.applyDamage(Math.max(4, Math.min(12, Math.round(speedKmh * 0.14))));
        } else {
          this.boosting = false;
          this.boostCooldownTimer = Math.max(this.boostCooldownTimer, 2.8);
          this.breakCombo();
          this.playerSpeed = 0;
          this.hitstopTimer = 0.055;
          if (speedKmh >= 42) {
            this.steeringDamaged = true;
            this.steeringDamagePull = (dx >= 0 ? -1 : 1) * 0.22;
            this.steeringRecoveryTimer = 0;
            this.setHandlingStatus('steeringDamaged', 3.5);
          } else {
            this.setHandlingStatus('wobble', 1.4);
          }
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.4, this.playerZ, 12);
          soundEngine.playImpact('hard');
          this.vibrate([70, 30, 70]);
          const scaledDmg = Math.round(THREE.MathUtils.clamp(speedKmh * 0.32, 8, 42));
          this.cargoIntegrity = Math.max(15, this.cargoIntegrity - Math.round(scaledDmg * 0.7));
          this.applyDamage(scaledDmg);
        }
      }
    }
  }

  private getAircraftDamageTier(): AircraftDamageTier {
    if (this.playerHealth <= 0) return 'critical';
    if (this.playerHealth <= 40) return 'heavy';
    if (this.playerHealth <= 75) return 'light';
    return 'none';
  }

  private stepFlightPhysics(dt: number): void {
    const kind = (isAirVehicleMode(this.vehicleMode) ? this.vehicleMode : 'gazelle') as AircraftKind;
    const isDornier = kind === 'dornier228';
    const isFixedWing = isFixedWingKind(kind);
    const engineRunning = this.aircraftEngineState[kind] === 'running';
    const fs = this.flightStates[kind];
    const profile = AIRCRAFT_PROFILES[kind];

    // Co-op Escape Co-Pilot rides in copilotSeatMount watching pilot & aircraft move smoothly
    if (isDornier && this.coopModeKind === 'coopEscape' && !this.isCoopControlOwner()) {
      fs.x = this.playerX;
      fs.y = this.playerY;
      fs.z = this.playerZ;
      fs.heading = this.playerHeading;
      fs.pitch = this.playerPitch;
      fs.roll = this.playerRoll;
      this.dornierPos = { x: this.playerX, y: this.playerY, z: this.playerZ, h: this.playerHeading };
      this.aircraftPositions.dornier228 = { ...this.dornierPos };
      this.dornierRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.dornierRig.root.rotation.set(0, this.playerHeading, 0);
      this.dornierRig.bodyTilt.rotation.set(this.playerPitch, 0, this.playerRoll);
      posePlayerCharacter(this.playerChar, 'sit', this.elapsed, 0, false);
      if (this.playerY > 5) {
        this.wasAirborneThisFlight = true;
        if (this.activeAirMission === 'escapeLanding' && !this.militaryPursuitActive && !this.militaryEscapedReadyToLand) {
          this.startMilitaryPursuit();
        }
      }
      return;
    }

    const kbdPitchWs =
      (this.hasInput('KeyW') || this.hasInput('ArrowUp') ? 1 : 0) -
      (this.hasInput('KeyS') || this.hasInput('ArrowDown') ? 1 : 0);
    const kbdRoll =
      (this.hasInput('KeyA') || this.hasInput('ArrowLeft') ? 1 : 0) -
      (this.hasInput('KeyD') || this.hasInput('ArrowRight') ? 1 : 0);
    const kbdYawPedal =
      (this.hasInput('KeyQ') ? 1 : 0) -
      (this.hasInput('KeyZ') ? 1 : 0);
    const ascend = this.hasInput('Space') || (this.gamepadConnected && this.gamepadAxes.climb);
    const descend =
      this.hasInput('ShiftLeft') ||
      this.hasInput('ShiftRight') ||
      this.hasInput('KeyC') ||
      (this.gamepadConnected && this.gamepadAxes.descend);
    const kbdPitchClimb = (ascend ? 1 : 0) - (descend ? 1 : 0);

    const hasJoy = Math.hypot(this.touchJoyX, this.touchJoyY) > 0.08;
    const gpRoll = this.gamepadConnected ? -this.gamepadAxes.lx : 0;
    const gpPitch = this.gamepadConnected ? this.gamepadAxes.ly : 0;
    const rollInput = hasJoy ? -this.touchJoyX : kbdRoll !== 0 ? kbdRoll : gpRoll;
    // Fixed-wing: pull stick back (ny > 0) or Space climbs (+pitchInput); Heli: push stick up (-ny > 0) or W moves forward
    const pitchInput = isFixedWing
      ? hasJoy
        ? Math.abs(this.touchJoyY) > 0.15
          ? this.touchJoyY
          : kbdPitchClimb
        : kbdPitchClimb !== 0
          ? kbdPitchClimb
          : gpPitch
      : hasJoy
        ? -this.touchJoyY
        : kbdPitchWs !== 0
          ? kbdPitchWs
          : -gpPitch;

    const damageTier = this.getAircraftDamageTier();
    const damageHandlingFactor = damageTier === 'heavy' ? 0.62 : damageTier === 'light' ? 0.8 : 1.0;

    const groundY = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
    if (damageTier === 'heavy' && this.playerY > groundY + 2) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.06);
    }

    const waitingPartner =
      isDornier &&
      this.coopModeKind === 'coopEscape' &&
      !this.coopSoloAssist &&
      !this.coopPartnerBoarded;

    const lakeCfg = LANDING_SITES.lakeside;
    const highCfg = LANDING_SITES.highland;
    const distLakeside = Math.hypot(fs.x - lakeCfg.x, fs.z - lakeCfg.z);
    const distHighland = Math.hypot(fs.x - highCfg.x, fs.z - highCfg.z);
    const nearestSite = distHighland < distLakeside ? highCfg : lakeCfg;
    const distToNearestSite = Math.min(distLakeside, distHighland);
    const effectiveEngineRunning = engineRunning && !(waitingPartner && fs.grounded);

    const gpThrottleDelta =
      this.gamepadConnected && (this.gamepadAxes.triggerAccel > 0.25 || this.gamepadAxes.triggerBrake > 0.25)
        ? (this.gamepadAxes.triggerAccel > 0.25 ? 1 : 0) - (this.gamepadAxes.triggerBrake > 0.25 ? 1 : 0)
        : 0;
    const throttleInputDelta = kbdPitchWs !== 0 ? kbdPitchWs : gpThrottleDelta;

    // Wheel brake: S / ArrowDown / Brake button when grounded, OR touch throttle slider pulled to 0-5% after airborne touchdown
    const wheelBrakeHeld = isFixedWing
      ? fs.grounded &&
        (throttleInputDelta < 0 ||
          (this.wasAirborneThisFlight && this.manualThrottleTarget !== null && this.manualThrottleTarget <= 5))
      : throttleInputDelta < 0 && fs.grounded;

    const prevX = fs.x;
    const prevZ = fs.z;

    stepRigidBodyFlight(
      fs,
      profile,
      {
        engineRunning: effectiveEngineRunning,
        pitchInput,
        rollInput,
        yawInput: kbdYawPedal,
        throttleDelta: isFixedWing ? throttleInputDelta : 0,
        collectiveDelta: isFixedWing ? 0 : (ascend ? 1 : 0) - (descend ? 1 : 0),
        manualThrottlePct: isFixedWing ? (waitingPartner && fs.grounded ? 0 : this.manualThrottleTarget) : null,
        manualCollectivePct: isFixedWing ? null : this.manualCollectiveTarget,
        wheelBrakeHeld,
        yawAssist: this.yawAssist,
        hoverAssist: isFixedWing ? false : this.hoverAssist,
        landingAssist: this.flightAssist,
        damageHandlingFactor,
      },
      {
        groundY,
        timeSec: this.elapsed,
        weather: this.weather,
        windMultiplier: this.lastAppliedWeatherMods.windMultiplier,
        runwayTargetX: isDornier ? nearestSite.x : undefined,
        runwayTargetZ: isDornier ? nearestSite.z : undefined,
        distToRunwayM: isDornier ? distToNearestSite : undefined,
      },
      dt,
    );

    if (waitingPartner && fs.grounded) {
      fs.vx = 0;
      fs.vz = 0;
      fs.throttlePct = 0;
    }

    // Clamp world bounds cleanly without trapping movement
    if (fs.x < WORLD_BOUNDS.minX + 10) {
      fs.x = WORLD_BOUNDS.minX + 10;
      if (fs.vx < 0) fs.vx = 0;
    } else if (fs.x > WORLD_BOUNDS.maxX - 10) {
      fs.x = WORLD_BOUNDS.maxX - 10;
      if (fs.vx > 0) fs.vx = 0;
    }
    if (fs.z < WORLD_BOUNDS.minZ + 10) {
      fs.z = WORLD_BOUNDS.minZ + 10;
      if (fs.vz < 0) fs.vz = 0;
    } else if (fs.z > WORLD_BOUNDS.maxZ - 10) {
      fs.z = WORLD_BOUNDS.maxZ - 10;
      if (fs.vz > 0) fs.vz = 0;
    }
    if (fs.y > 105) {
      fs.y = 105;
      if (fs.vy > 0) fs.vy = 0;
    }

    this.totalDistanceM += Math.hypot(fs.x - prevX, fs.z - prevZ);

    this.playerX = fs.x;
    this.playerY = fs.y;
    this.playerZ = fs.z;
    this.playerHeading = fs.heading;
    this.playerSpeed = fs.forwardSpeedMs;
    this.playerVertVel = fs.verticalSpeedMs;
    this.playerPitch = fs.pitch;
    this.playerRoll = fs.roll;
    this.throttlePct = Math.round(fs.throttlePct);

    const savedPos = { x: fs.x, y: fs.y, z: fs.z, h: fs.heading };
    this.aircraftPositions[kind] = savedPos;

    if (isFixedWing && fs.stallWarning) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.045 * fs.stallRatio);
    }

    if (isFixedWing) {
      if (engineRunning && fs.y > groundY + 5.0) {
        this.wasAirborneThisFlight = true;
        if (
          isDornier &&
          this.dornierEscapeMode &&
          this.activeAirMission === 'escapeLanding' &&
          !this.militaryPursuitActive &&
          !this.militaryEscapedReadyToLand
        ) {
          this.startMilitaryPursuit();
        }
      }

      const agl = Math.max(0, fs.y - groundY);
      const speedKmh = fs.airspeedMs * 3.6;
      if (fs.grounded) {
        this.gearDown = true;
        this.gearManualOverride = null;
      } else {
        this.gearDown = this.gearManualOverride !== null ? this.gearManualOverride : agl < 14;
      }
      if (this.approachGateGroup) {
        this.approachGateGroup.visible =
          isDornier && engineRunning && fs.y > groundY + 4 && distToNearestSite < 550;
      }
      const landingCheck = isFixedWing && engineRunning && !fs.grounded
        ? shouldGoAroundFixedWing({
            distanceM: distToNearestSite,
            altitudeAglM: agl,
            speedKmh,
            descentRateMs: fs.verticalSpeedMs,
            crossTrackM: fs.x - nearestSite.x,
            runwayHalfWidthM: nearestSite.halfW,
            gearDown: this.gearDown,
          })
        : false;
      this.goAroundRecommended = engineRunning && !fs.grounded && (
        landingCheck ||
        (isDornier && this.activeAirMission === 'escapeLanding' &&
          distToNearestSite < 155 && (speedKmh > 136 || (agl > 22 && distToNearestSite < 72) || fs.verticalSpeedMs < -8.0))
      );
      if (this.goAroundRecommended && !this.landingWarningActive) {
        this.emitRadio('Flight Safety', getLandingProcedureCue(true, true, distToNearestSite, agl),
          'Flight Safety: Yambiraninso ndege kuti mukonze njira yotera.', 'warning');
      }
      this.landingWarningActive = this.goAroundRecommended;

      const surfaceRoll = rollInput;
      const surfacePitch = pitchInput + fs.pitchTrimRad * 1.4;
      const surfaceYaw = kbdYawPedal + (this.yawAssist ? fs.roll * 0.65 : 0);

      if (isDornier) {
        this.dornierPos = { ...savedPos };
        this.dornierRig.root.position.set(fs.x, fs.y, fs.z);
        this.dornierRig.root.rotation.set(0, fs.heading, 0);
        this.dornierRig.bodyTilt.rotation.set(fs.pitch, 0, fs.roll);
        this.dornierRig.gearGroup.position.y = fs.gearCompression * 0.22;

        this.dornierRig.aileronL.rotation.x = THREE.MathUtils.damp(this.dornierRig.aileronL.rotation.x, surfaceRoll * 0.42, 8, dt);
        this.dornierRig.aileronR.rotation.x = THREE.MathUtils.damp(this.dornierRig.aileronR.rotation.x, -surfaceRoll * 0.42, 8, dt);
        this.dornierRig.elevator.rotation.x = THREE.MathUtils.damp(this.dornierRig.elevator.rotation.x, -surfacePitch * 0.35, 8, dt);
        this.dornierRig.rudder.rotation.y = THREE.MathUtils.damp(this.dornierRig.rudder.rotation.y, surfaceYaw * 0.35, 8, dt);
        const dAnim = this.dornierRig.bodyTilt.userData.aircraftAnim as GenericAircraftRig | undefined;
        if (dAnim) {
          for (const al of dAnim.aileronsL) {
            if (al !== this.dornierRig.aileronL) al.rotation.x = THREE.MathUtils.damp(al.rotation.x, surfaceRoll * 0.42, 8, dt);
          }
          for (const ar of dAnim.aileronsR) {
            if (ar !== this.dornierRig.aileronR) ar.rotation.x = THREE.MathUtils.damp(ar.rotation.x, -surfaceRoll * 0.42, 8, dt);
          }
          for (const el of dAnim.elevators) {
            if (el !== this.dornierRig.elevator) el.rotation.x = THREE.MathUtils.damp(el.rotation.x, -surfacePitch * 0.35, 8, dt);
          }
          for (const rd of dAnim.rudders) {
            if (rd !== this.dornierRig.rudder) rd.rotation.y = THREE.MathUtils.damp(rd.rotation.y, surfaceYaw * 0.35, 8, dt);
          }
        }
      } else {
        const extraRig = this.extraAircraftRigs.get(kind);
        if (extraRig) {
          extraRig.root.position.set(fs.x, fs.y, fs.z);
          extraRig.root.rotation.set(0, fs.heading, 0);
          extraRig.bodyTilt.rotation.set(fs.pitch, 0, fs.roll);
          for (const al of extraRig.aileronsL) {
            al.rotation.x = THREE.MathUtils.damp(al.rotation.x, surfaceRoll * 0.42, 8, dt);
          }
          for (const ar of extraRig.aileronsR) {
            ar.rotation.x = THREE.MathUtils.damp(ar.rotation.x, -surfaceRoll * 0.42, 8, dt);
          }
          for (const el of extraRig.elevators) {
            el.rotation.x = THREE.MathUtils.damp(el.rotation.x, -surfacePitch * 0.35, 8, dt);
          }
          for (const rd of extraRig.rudders) {
            rd.rotation.y = THREE.MathUtils.damp(rd.rotation.y, surfaceYaw * 0.35, 8, dt);
          }
        }
      }

      posePlayerCharacter(this.playerChar, 'sit', this.elapsed, surfaceRoll, false);
      if (isDornier) {
        this.stepDornierLanding(groundY);
      } else {
        this.stepGenericFixedWingLanding(kind, groundY);
      }
      return;
    }

    // Trigger unauthorized takeoff pursuit for helicopters/eVTOL ONLY once lifted off while wanted
    if (engineRunning && fs.y > groundY + 2.5) {
      this.wasAirborneThisFlight = true;
    }
    if (
      engineRunning &&
      fs.y > groundY + 3.5 &&
      !this.militaryPursuitActive &&
      !this.militaryEscapedReadyToLand &&
      (this.pursuitLevel > 0 || this.plateAlertActive)
    ) {
      this.recordOffence('unauthorizedTakeoff', OFFENCE_FINES.unauthorizedTakeoff, 'Chisamba MDF Airfield', false);
      this.ensureWalletBalanceMatchesCash();
      const heist = this.creditWallet.stealPlane(this.getEconomyClockMs());
      if (heist) {
        this.cash = 0;
        this.emitRadio(
          'ZERO40 Aircraft Heist',
          `All-in stake MK ${heist.stake.toLocaleString()} locked! Lose police and land safely for 5× payout.`,
          `Ndalama MK ${heist.stake.toLocaleString()} zaikidwa! Thawani apolisi ndipo terani bwino.`,
          'alert',
        );
      }
      this.startMilitaryPursuit();
    }

    const heliDistance = Math.min(distLakeside, distHighland);
    const heliApproach = engineRunning && !fs.grounded && shouldAbortHelicopterLanding({
      distanceM: heliDistance,
      altitudeAglM: Math.max(0, fs.y - groundY),
      descentRateMs: fs.verticalSpeedMs,
      hoverDriftMs: fs.hoverDriftMs,
    });
    this.goAroundRecommended = heliApproach;
    if (heliApproach && !this.landingWarningActive) {
      this.emitRadio('Flight Safety', getLandingProcedureCue(false, true, heliDistance, Math.max(0, fs.y - groundY)),
        'Flight Safety: Kwezani collective ndipo muchepetse kuyendayenda.', 'warning');
    }
    this.landingWarningActive = heliApproach;

    if (kind === 'gazelle') {
      this.gazellePos = { ...savedPos };
      this.gazelleRig.root.position.set(fs.x, fs.y, fs.z);
      this.gazelleRig.root.rotation.set(0, fs.heading, 0);
      this.gazelleRig.bodyTilt.rotation.set(fs.pitch, 0, fs.roll);
      if (engineRunning && fs.y - groundY < 12 && Math.random() < 0.7) {
        this.vfx.emitRotorWash(fs.x, groundY, fs.z, 0.95);
      }
    } else if (kind === 'puma') {
      this.pumaPos = { ...savedPos };
      this.pumaRig.root.position.set(fs.x, fs.y, fs.z);
      this.pumaRig.root.rotation.set(0, fs.heading, 0);
      this.pumaRig.bodyTilt.rotation.set(fs.pitch, 0, fs.roll);
      this.pumaRig.cargoCrateGroup.visible = fs.cargoLoadKg > 0;
      if (engineRunning && fs.y - groundY < 12 && Math.random() < 0.7) {
        this.vfx.emitRotorWash(fs.x, groundY, fs.z, 1.35);
      }
    } else {
      const extraRig = this.extraAircraftRigs.get(kind);
      if (extraRig) {
        extraRig.root.position.set(fs.x, fs.y, fs.z);
        extraRig.root.rotation.set(0, fs.heading, 0);
        extraRig.bodyTilt.rotation.set(fs.pitch, 0, fs.roll);
        if (engineRunning && fs.y - groundY < 12 && Math.random() < 0.7) {
          this.vfx.emitRotorWash(fs.x, groundY, fs.z, kind === 'medevacHeli' ? 1.15 : 0.9);
        }
      }
    }
    posePlayerCharacter(this.playerChar, 'sit', this.elapsed, rollInput + kbdYawPedal * 0.5, false);
    this.stepHelicopterTouchdown(kind, groundY);
  }

  private stepGenericFixedWingLanding(kind: AircraftKind, groundY: number): void {
    if (!this.wasAirborneThisFlight) return;
    const fs = this.flightStates[kind];
    const speedKmh = Math.round(fs.airspeedMs * 3.6);
    const rawGroundY = groundHeightAt(this.playerX, this.playerZ);
    const touchedDown = this.playerY <= groundY + 0.45;
    if (!touchedDown) return;

    const sink = fs.lastTouchdownSinkMs;
    fs.lastTouchdownSinkMs = 0;

    if (rawGroundY < -0.5 || sink > 13.5 || this.playerVertVel < -13.5 || Math.abs(this.playerRoll) > 0.52) {
      this.endRunWithResult('crash', speedKmh);
      return;
    }
    if (speedKmh <= 6) {
      this.wasAirborneThisFlight = false;
    }
  }

  private stepHelicopterTouchdown(kind: AircraftKind, groundY: number): void {
    const fs = this.flightStates[kind];
    const profile = AIRCRAFT_PROFILES[kind];
    const speedKmh = Math.round(fs.airspeedMs * 3.6);
    const rawGroundY = groundHeightAt(this.playerX, this.playerZ);

    if (fs.grounded && (this.wasAirborneThisFlight || fs.lastTouchdownSinkMs > 0)) {
      if (rawGroundY < -0.5) {
        fs.lastTouchdownSinkMs = 0;
        if (this.ridgeState.active && this.ridgeState.phase !== 'debrief') {
          this.handleRidgeOutcome(finishRidgeClearance(this.ridgeState, 'fail'));
          return;
        }
        this.endRunWithResult('crash', speedKmh);
        return;
      }
      const sink = fs.lastTouchdownSinkMs;
      fs.lastTouchdownSinkMs = 0;
      if (sink > profile.safeTouchdownSinkMs * 2.5) {
        if (this.ridgeState.active && this.ridgeState.phase !== 'debrief') {
          this.handleRidgeOutcome(finishRidgeClearance(this.ridgeState, 'fail'));
          return;
        }
        this.endRunWithResult('crash', speedKmh);
        return;
      }
      if (sink > profile.safeTouchdownSinkMs * 1.45) {
        this.applyDamage(30);
        this.emitRadio(
          'Flight Safety',
          `Hard ${profile.label} touchdown (${sink.toFixed(1)} m/s sink)! Cushion descent with collective before skids touch.`,
          'Mwatera mwamphamvu! Gwiritsani ntchito collective pang’ono.',
          'warning',
        );
      } else if (sink > profile.safeTouchdownSinkMs) {
        this.applyDamage(12);
      }
      if (speedKmh <= 6 && fs.y <= groundY + 0.55) {
        this.tryResolvePlaneHeistLanding(sink);
        this.wasAirborneThisFlight = false;
      }
    }
  }

  private isInsideLandingSite(siteId: LandingSiteId, x: number, z: number): boolean {
    const s = LANDING_SITES[siteId];
    return Math.abs(x - s.x) <= s.halfW && Math.abs(z - s.z) <= s.halfL;
  }

  private isInsideDestinationRunway(x: number, z: number): boolean {
    return this.isInsideLandingSite(this.selectedLandingSite, x, z);
  }

  private stepDornierLanding(groundY: number): void {
    if (!this.wasAirborneThisFlight) return;

    const fs = this.flightStates.dornier228;
    const speedKmh = Math.round(fs.airspeedMs * 3.6);
    const rawGroundY = groundHeightAt(this.playerX, this.playerZ);
    const touchedDown = this.playerY <= groundY + 0.45;
    if (!touchedDown) return;

    const sink = fs.lastTouchdownSinkMs;
    fs.lastTouchdownSinkMs = 0;

    // Crash if slammed into water or landed far too hard / banked over
    if (rawGroundY < -0.5 || sink > 12.5 || this.playerVertVel < -12.5 || Math.abs(this.playerRoll) > 0.5) {
      this.endRunWithResult('crash', speedKmh);
      return;
    }

    if (!this.dornierEscapeMode || this.activeAirMission !== 'escapeLanding') {
      // Free-roam / non-escape Dornier flights can safely land and stop anywhere on flat ground
      if (speedKmh <= 6) {
        this.tryResolvePlaneHeistLanding(sink);
        this.wasAirborneThisFlight = false;
      }
      return;
    }

    const landedSiteId: LandingSiteId | null = this.isInsideLandingSite('lakeside', this.playerX, this.playerZ)
      ? 'lakeside'
      : this.isInsideLandingSite('highland', this.playerX, this.playerZ)
        ? 'highland'
        : null;

    if (landedSiteId) {
      if (!this.wasOnDestinationRunway) {
        this.wasOnDestinationRunway = true;
        this.lastTouchdownVertVel = this.playerVertVel;
        this.lastTouchdownSpeedKmh = speedKmh;
      }
      this.selectedLandingSite = landedSiteId;

      if (speedKmh <= 6) {
        // Post-landing phase begins! Do NOT award victory or fail on air-fire hit yet.
        this.playerSpeed = 0;
        fs.vx = 0;
        fs.vz = 0;
        fs.vy = 0;
        this.goAroundRecommended = false;
        this.activeAirMission = 'none';
        this.escapeStage = 'landedOnFoot';
        this.militaryPursuitActive = false;
        this.gunshipActive = false;
        this.gunshipRig.root.visible = false;
        this.mgBurstWarning = false;
        this.samWarningActive = false;
        this.shotWarningMesh.visible = false;
        this.samDangerMesh.visible = false;

        this.controlledTouchdownAchieved =
          Math.abs(this.lastTouchdownVertVel) <= 7.5 && this.lastTouchdownSpeedKmh <= 120;

        const site = LANDING_SITES[landedSiteId];
        this.groundResponseTimerSec = site.responseTimerSec + (this.assistSettings.extraGroundTime ? 12 : 0);
        this.groundResponseActive = false;

        // Place getaway car, single placed obstacle (with wide clear right lane), and final exit checkpoint!
        this.getawayCarRig.root.position.set(site.getawayCar.x, site.elevationY, site.getawayCar.z);
        this.getawayCarRig.root.rotation.set(0, site.getawayCar.heading, 0);
        this.getawayCarRig.root.visible = true;

        this.getawayObstacleMesh.position.set(site.obstacle.x, site.elevationY, site.obstacle.z);
        this.getawayObstacleMesh.rotation.set(0, site.obstacle.heading, 0);
        this.getawayObstacleMesh.visible = true;

        this.checkpointArchMesh.position.set(site.checkpoint.x, site.elevationY, site.checkpoint.z);
        this.checkpointArchMesh.rotation.set(0, site.checkpoint.heading, 0);
        this.checkpointArchMesh.visible = true;

        soundEngine.playChime('success');
        this.emitRadio(
          site.nameEn,
          `Touchdown at ${site.nameEn}! Hold Shut Down Engine [F], wait for props to stop, then Exit [E] — ${site.responseTimerSec}s until ground patrol arrives!`,
          `Mwafika pa ${site.nameNy}! Zimitsani injini [F] ndikutuluka [E] muli ndi masekondi ${site.responseTimerSec}!`,
          'info',
        );
        if (this.gameMode === 'career' && this.playerRole === 'driver' && !this.triggeredCheckpoints.has('cp_postLanding')) {
          this.triggeredCheckpoints.add('cp_postLanding');
          const choiceRecord: Partial<Record<CareerLevelId, StoryChoiceId>> = {};
          if (this.storyChoices.includes('help_joe')) choiceRecord[2] = 'help_joe';
          else if (this.storyChoices.includes('keep_lead')) choiceRecord[2] = 'keep_lead';
          if (this.storyChoices.includes('share_page')) choiceRecord[3] = 'share_page';
          else if (this.storyChoices.includes('hide_page')) choiceRecord[3] = 'hide_page';
          this.callbacks.onCheckpointReached?.({
            level: this.careerLevel,
            hardMode: this.hardMode,
            labelEn: `${site.nameEn} Runway Stop`,
            labelNy: `${site.nameNy}`,
            runSessionId: this.runSessionId,
            checkpointKind: 'postLandingStop',
            x: this.playerX,
            y: this.playerY,
            z: this.playerZ,
            heading: this.playerHeading,
            cashAtSave: this.cash,
            ringPoints: this.ringPoints,
            health: this.playerHealth,
            elapsedSec: Number(this.runElapsedSec.toFixed(1)),
            uniqueRings: Array.from(this.collectedRingIds),
            storyChoices: choiceRecord,
            hasDeliveryReceipt: this.hasDeliveryReceipt,
            receiptSubmitted: this.receiptSubmitted,
            duplicateConfirmed: this.duplicateConfirmed,
            hasLedger: this.hasLedger,
            witnessRendezvousConfirmed: this.witnessRendezvousConfirmed,
            selectedLandingSite: landedSiteId,
            stripConfirmedByPlayer: true,
            flightShieldState: this.flightShieldState,
            shieldAbsorbedAirHit: this.shieldAbsorbedAirHit,
            tookAirFireHit: this.tookAirFireHit,
            unshieldedAirHits: this.unshieldedAirHits,
            controlledTouchdownAchieved: this.controlledTouchdownAchieved,
            groundResponseTimerSec: this.groundResponseTimerSec,
            groundResponseActive: this.groundResponseActive,
            getawayCollisions: this.getawayCollisions,
            savedAt: Date.now(),
          });
          this.persistAmbushAtCheckpoint();
        }
        this.emitTelemetry();
      }
      return;
    }

    // Rolled off destination runway too fast -> overshoot failure
    if (this.wasOnDestinationRunway && speedKmh > 14) {
      this.endRunWithResult('runwayOvershoot', speedKmh);
      return;
    }

    // Approach apron tolerance: don't instant-fail if wheels touch down 1-20m short before rolling onto the strip
    const onApproachApron = (['lakeside', 'highland'] as LandingSiteId[]).some((id) => {
      const s = LANDING_SITES[id];
      return Math.abs(this.playerX - s.x) <= s.halfW + 10 && Math.abs(this.playerZ - s.z) <= s.halfL + 24;
    });
    const awayFromDeparture =
      Math.hypot(this.playerX - LANDMARKS.dornierPad.x, this.playerZ - LANDMARKS.dornierPad.z) > 165;
    if (awayFromDeparture && (!onApproachApron || speedKmh <= 12)) {
      this.endRunWithResult('runwayOvershoot', speedKmh);
    }
  }

  private stepGroundResponseTimer(dt: number): void {
    if (this.groundResponseTimerSec === null || this.groundResponseActive) return;
    this.groundResponseTimerSec = Math.max(0, this.groundResponseTimerSec - dt);
    if (this.groundResponseTimerSec <= 0) {
      this.groundResponseActive = true;
      this.pursuitLevel = 3;
      this.plateRecorded = true;
      const site = LANDING_SITES[this.selectedLandingSite];
      // Deploy police patrol & foot unit toward the getaway road
      if (this.policeActors.length > 0) {
        const cruiser =
          this.policeActors.find((p, idx) => this.isPoliceActive(idx, p)) ?? this.policeActors[0];
        cruiser.active = true;
        cruiser.rig.root.visible = true;
        cruiser.x = site.checkpoint.x + 18;
        cruiser.z = site.checkpoint.z + 45;
        cruiser.prevX = cruiser.x;
        cruiser.prevZ = cruiser.z;
        cruiser.speed = 24;
      }
      if (this.policeFootChasers.length > 0) {
        const chaser = this.policeFootChasers[0];
        chaser.active = true;
        chaser.x = site.getawayCar.x + 28;
        chaser.z = site.getawayCar.z + 18;
        chaser.prevX = chaser.x;
        chaser.prevZ = chaser.z;
        chaser.rig.root.position.set(chaser.x, groundHeightAt(chaser.x, chaser.z), chaser.z);
        chaser.rig.root.visible = true;
      }
      soundEngine.playChime('warning');
      this.emitRadio(
        'Ground Response',
        'Ground patrol response has arrived! Reach your getaway car and break through the Exit Checkpoint!',
        'Apolisi afika pa bwalo! Kwani m’galimoto ndipo pitani ku Exit Checkpoint!',
        'alert',
      );
    }
  }

  private stepGetawayDrive(dt: number): void {
    if (!this.inGetawayCar || this.paused) return;
    if (this.getawayObstacleCooldown > 0) {
      this.getawayObstacleCooldown = Math.max(0, this.getawayObstacleCooldown - dt);
    }

    const site = LANDING_SITES[this.selectedLandingSite];
    // 1. Single placed obstacle with swept segment collision & normal pushout
    const obsSeg = closestPointOnSegmentXZ(
      this.prevPlayerX,
      this.prevPlayerZ,
      this.playerX,
      this.playerZ,
      site.obstacle.x,
      site.obstacle.z,
    );
    const obsHitR = site.obstacle.radius + 0.85;
    if (obsSeg.distSq < obsHitR * obsHitR && this.getawayObstacleCooldown <= 0) {
      const dx = obsSeg.x - site.obstacle.x;
      const dz = obsSeg.z - site.obstacle.z;
      const d = Math.max(0.1, Math.hypot(dx, dz));
      const push = obsHitR + 0.35 - d;
      this.playerX = obsSeg.x + (dx / d) * push;
      this.playerZ = obsSeg.z + (dz / d) * push;
      this.getawayCollisions++;
      this.heavyCollisionAfterLanding = true;
      this.getawayObstacleCooldown = 1.6;
      this.boosting = false;
      this.playerSpeed *= 0.42;
      this.shakeIntensity = Math.min(1.0, this.shakeIntensity + 0.55);
      soundEngine.playImpact('hard');
      this.vibrate([70, 30, 70]);
      this.applyDamage(14);
      this.emitRadio(
        'Getaway Alert',
        'Clipped road barrier! Clean-getaway bonus lost — take the open line to the Exit Checkpoint!',
        'Mwagunda chotsekera! Tengani njira ina kupita ku Exit Checkpoint!',
        'warning',
      );
    }

    // 2. Final Exit Checkpoint swept victory trigger
    const chkSeg = closestPointOnSegmentXZ(
      this.prevPlayerX,
      this.prevPlayerZ,
      this.playerX,
      this.playerZ,
      site.checkpoint.x,
      site.checkpoint.z,
    );
    if (chkSeg.distSq <= site.checkpoint.radius * site.checkpoint.radius) {
      const partnerNearCheckpoint =
        Math.hypot(this.coopPartnerPos.x - site.checkpoint.x, this.coopPartnerPos.z - site.checkpoint.z) <=
        site.checkpoint.radius + 6;
      if (
        this.coopModeKind === 'coopEscape' &&
        !this.coopSoloAssist &&
        this.coopPartnerConnected &&
        !this.coopPartnerInGetawayCar &&
        !partnerNearCheckpoint
      ) {
        if (!this.waitingForPartnerCheckpoint) {
          this.waitingForPartnerCheckpoint = true;
          this.emitRadio(
            'Co-op Checkpoint',
            'At Witness Exit Gate! Wait for your co-op partner to reach the getaway car or checkpoint.',
            'Mwafika ku Chipata! Dikirirani mnzanu afike.',
            'info',
          );
        }
        return;
      }

      this.waitingForPartnerCheckpoint = false;
      this.witnessAuthenticated = true;
      this.escapeStage = 'completed';
      this.inGetawayCar = false;
      this.paused = true;
      soundEngine.silenceContinuous();
      soundEngine.playChime('success');

      const repeatCapFactor = Math.max(0.4, 1 - this.airEscapeCount * 0.2);
      const baseReward = 55000;
      const zeroHitFlightBonus = this.unshieldedAirHits === 0 ? 20000 : 0;
      const controlledTouchdownBonus = this.controlledTouchdownAchieved ? 15000 : 0;
      const collisionFreeGetawayBonus = this.getawayCollisions === 0 ? 15000 : 0;
      const cleanLandingBonus = controlledTouchdownBonus;
      const lowDamageBonus = zeroHitFlightBonus;
      const totalCashRewardBase = Math.round(
        (baseReward + zeroHitFlightBonus + controlledTouchdownBonus + collisionFreeGetawayBonus) * repeatCapFactor,
      );
      const styleFinal = this.finalizeRunStyleBonus();
      const totalCashReward = totalCashRewardBase + styleFinal.styleCashBonus;
      this.airEscapeCount++;
      this.cash += totalCashReward;

      const evidenceVerified =
        this.hasDeliveryReceipt &&
        this.receiptSubmitted &&
        this.duplicateConfirmed &&
        this.hasLedger &&
        this.witnessRendezvousConfirmed &&
        this.witnessAuthenticated;

      const summary: AirEscapeSummary = {
        runId: this.runSessionId,
        baseReward,
        cleanLandingBonus,
        lowDamageBonus,
        zeroHitFlightBonus,
        controlledTouchdownBonus,
        collisionFreeGetawayBonus,
        completedLevel: this.gameMode === 'career' ? this.careerLevel : undefined,
        levelTitleEn: this.gameMode === 'career' ? LEVEL_DEFS[this.careerLevel].titleEn : undefined,
        levelTitleNy: this.gameMode === 'career' ? LEVEL_DEFS[this.careerLevel].titleNy : undefined,
        landingSiteUsed: this.selectedLandingSite,
        touchdownSpeedKmh: this.lastTouchdownSpeedKmh,
        getawayCollisions: this.getawayCollisions,
        repeatCapFactor,
        totalCashReward,
        damageTaken: 100 - this.playerHealth,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      enemyHits: this.enemyAirHitCount,
      offenceCount: this.offences.length,
        evidenceVerified,
        shieldAbsorbedAirHit: this.shieldAbsorbedAirHit,
        heavyCollisionAfterLanding: this.heavyCollisionAfterLanding,
        styleScore: styleFinal.styleScore,
        styleCashBonus: styleFinal.styleCashBonus,
        nearMissCount: styleFinal.nearMissCount,
        pursuitsTriggeredCount: this.runPursuitCount,
        peacefulRun: this.runPursuitCount === 0 && this.offences.length === 0,
        notoriety: this.notorietyScore,
        kachingweTrust: this.kachingweTrust,
        joeTrust: this.joeTrust,
      };

      if (this.gameMode === 'career' && this.careerLevel === 5) {
        const ch5 = CAMPAIGN_CHAPTERS[5];
        if (!this.triggeredStoryBeats.has(ch5.outroBeat.id)) {
          this.triggeredStoryBeats.add(ch5.outroBeat.id);
          this.callbacks.onStoryTrigger?.(ch5.outroBeat);
        }
      }
      this.emitRunMetricsSnapshot(true);

      if (this.coopModeKind && this.callbacks.onCoopOutcomeReport) {
        this.emitCoopOutcomeReport({
          status: 'victory',
          stageReached: 'completed',
          distanceM: Math.round(this.totalDistanceM),
          enemyHits: this.unshieldedAirHits,
          landingSpeedKmh: this.lastTouchdownSpeedKmh,
          summary,
        });
      }
      this.callbacks.onAirEscapeVictory(summary);
    } else {
      this.waitingForPartnerCheckpoint = false;
    }
  }

  private stepTrafficViolations(dt: number): void {
    const zone = getZoneInfo(this.playerX, this.playerZ);
    const speedKmh = Math.abs(this.playerSpeed) * 3.6;

    // Active Pull-Over Grace Countdown: stopping cleanly avoids pursuit; fleeing triggers Police 990 chase!
    if (this.pullOverGraceTimer > 0) {
      if (this.pursuitLevel > 0) {
        this.pullOverGraceTimer = 0;
        this.pullOverReason = null;
      } else {
        this.pullOverGraceTimer = Math.max(0, this.pullOverGraceTimer - dt);
        const movedAway = Math.hypot(this.playerX - this.pullOverOriginX, this.playerZ - this.pullOverOriginZ);
        if (speedKmh < 7 && movedAway < 110) {
          this.triggerPullOver();
          return;
        }
        if (this.pullOverGraceTimer <= 0 || movedAway >= 110) {
          this.pullOverGraceTimer = 0;
          this.pullOverReason = null;
          this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, zone.nameEn);
          this.triggerPolicePursuit(
            'Ignored Pull-Over instruction! Malawi Police 990 Rapid Response pursuing!',
            'Mwakana kuima! Apolisi 990 Rapid Response akukulondozani!',
          );
        }
      }
    }

    const ranOldTownRed = this.lightState === 'red' &&
      Math.abs(this.playerZ - LANDMARKS.townCrossroadsZ) < 4.5 && Math.abs(this.playerX) < 12;
    const ranCapitalNorthSouthRed = this.capitalLightState === 'red' &&
      Math.abs(this.playerZ - 260) < 4.5 && Math.abs(this.playerX) < 12;
    const ranCapitalEastWestRed = this.capitalCrossLightState === 'red' &&
      Math.abs(this.playerX) < 4.5 && Math.abs(this.playerZ - 260) < 12;
    if (
      (ranOldTownRed || ranCapitalNorthSouthRed || ranCapitalEastWestRed) &&
      this.redLightCrossCooldown <= 0 && speedKmh > 16
    ) {
      this.redLightCrossCooldown = 9;
      this.recordOffence('redLight', OFFENCE_FINES.redLight, 'Capital Crossroads');
      if (this.pursuitLevel === 0) {
        this.pullOverGraceTimer = 7.5;
        this.pullOverReason = 'redLight';
        this.pullOverOriginX = this.playerX;
        this.pullOverOriginZ = this.playerZ;
        soundEngine.playChime('warning');
        this.emitRadio(
          'Traffic Control · Pull Over',
          'Red light offence detected! Stop or press [P] within 7.5s for 40% discount (no chase).',
          'Mwadutsa nyali yofiira! Imani kapena dinikizani [P] mwa masekondi 7.5!',
          'warning',
        );
      }
    }

    const activePoliceUnits: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (this.isPoliceActive(i, p)) activePoliceUnits.push({ x: p.x, z: p.z });
    }
    const activeDirectorateUnits: Array<{ x: number; z: number }> = [];
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (this.isDirectorateActive(i, d)) activeDirectorateUnits.push({ x: d.x, z: d.z });
    }

    const checkEval = evaluateRoadCheckEnforcement({
      playerX: this.playerX,
      playerZ: this.playerZ,
      speedKmh,
      speedLimitKmh: zone.speedLimitKmh,
      activeChecks: this.activeRandomRoadChecks.map((c) => c.spot),
      activePoliceUnits,
      activeDirectorateUnits,
    });

    this.nearestRoadCheckTelemetry =
      checkEval.nearestActiveCheck && checkEval.nearestActiveCheck.distM <= 115
        ? {
            kind: checkEval.nearestActiveCheck.kind,
            distM: checkEval.nearestActiveCheck.distM,
            labelEn: checkEval.nearestActiveCheck.labelEn,
            labelNy: checkEval.nearestActiveCheck.labelNy,
          }
        : null;

    const overKmh = checkEval.overKmh;
    const nearDirectorate040 = checkEval.nearTrafficCheck || checkEval.nearDirectoratePatrol;

    // Passing cleanly through an active random roadside check within speed limit clears it
    if (
      !checkEval.isOverLimit &&
      checkEval.matchedCheckId &&
      this.pursuitLevel === 0 &&
      !this.plateAlertActive &&
      speedKmh > 12
    ) {
      const activeEntry = this.activeRandomRoadChecks.find((c) => c.spot.id === checkEval.matchedCheckId);
      if (activeEntry && activeEntry.clearedCooldownSec <= 0) {
        activeEntry.clearedCooldownSec = 30;
        this.showPickupToast(
          'combo',
          activeEntry.spot.kind === 'police' ? '990 Check Cleared' : '040 Check Clear',
          activeEntry.spot.kind === 'police' ? 'Apolisi 990 Akumasula' : '040 Yatsimikiza Bwino',
          'Legal',
        );
      }
    }

    // Drivers are ONLY penalized for speeding when encountering a random police/traffic check or active patrol unit
    if (checkEval.canTriggerSpeedOffence && this.speedCameraCooldown <= 0) {
      const rate = nearDirectorate040 ? dt * 1.65 : dt;
      this.sustainedSpeedingTimer += rate;
      if (this.sustainedSpeedingTimer >= 1.2) {
        this.sustainedSpeedingTimer = 0;
        this.speedCameraCooldown = nearDirectorate040 ? 6.5 : 9;
        const speedFine = calculateSpeedingFine(overKmh);
        const existingIncident = this.activeSpeedingIncidentId
          ? this.offences.find((o) => o.id === this.activeSpeedingIncidentId)
          : undefined;
        if (existingIncident) {
          if (speedFine > existingIncident.fineAmount) {
            existingIncident.fineAmount = speedFine;
            existingIncident.location = `${zone.nameEn} (+${overKmh} km/h)`;
          }
        } else {
          this.recordOffence('speeding', speedFine, `${zone.nameEn} (+${overKmh} km/h)`, true, overKmh);
          this.activeSpeedingIncidentId = this.offences[this.offences.length - 1]?.id ?? null;
        }
        // Road Traffic Directorate 040 (mobile radar check or SUV patrol) reacts aggressively to speeding nearby
        if (nearDirectorate040 && overKmh >= 10) {
          this.plateRecorded = true;
          this.plateAlertActive = true;
          this.plateAlertRemainingSec = Math.max(this.plateAlertRemainingSec, 28);
          if (overKmh >= 22 && this.pursuitLevel === 0) {
            this.triggerPolicePursuit(
              checkEval.nearTrafficCheck
                ? 'Random 040 Road Traffic radar caught high-speed offender! Units converging!'
                : '040 MG Land Rover intercepted high-speed offender! Containment tactics active!',
              'Galimoto ya 040 MG ikutsatirani chifukwa cha liwiro lalikulu!',
            );
          } else {
            soundEngine.playChime('warning');
            this.emitRadio(
              checkEval.nearTrafficCheck ? 'Random 040 Traffic Check' : '040 MG Interceptor',
              `040 traffic check locked speeding (+${overKmh} km/h)! Stop immediately or risk box-in!`,
              `040 yakugwirani liwiro (+${overKmh} km/h)! Imani msanga!`,
              'warning',
            );
          }
        } else if (this.pursuitLevel === 0 && this.pullOverGraceTimer <= 0) {
          this.pullOverGraceTimer = 7.5;
          this.pullOverReason = 'speeding';
          this.pullOverOriginX = this.playerX;
          this.pullOverOriginZ = this.playerZ;
          soundEngine.playChime('warning');
          this.emitRadio(
            checkEval.nearPoliceCheck ? 'Random 990 Police Check' : 'Traffic Patrol · Pull Over',
            `Speeding caught at check (+${overKmh} km/h · MK ${speedFine})! Stop or press [P] within 7.5s to avoid pursuit.`,
            `Kuthamanga kwambiri (+${overKmh} km/h · MK ${speedFine})! Imani kapena dinikizani [P]!`,
            'warning',
          );
        }
      }
    } else {
      this.sustainedSpeedingTimer = Math.max(0, this.sustainedSpeedingTimer - dt * 1.5);
    }
  }

  /** Occasionally release a pedestrian or animal from a roadside verge onto a live road. */
  private tryStartUnexpectedRoadCrossing(): void {
    if (
      !this.running || this.paused || this.showcaseActive || this.rocketActive ||
      this.playerRole !== 'driver' ||
      (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') ||
      this.currentCarDisabled || this.pursuitLevel > 0 || this.plateAlertActive || this.offences.length > 0
    ) return;
    if (this.unexpectedCrossingActors.some((actor) => actor.crossingState?.active)) return;

    const forwardX = -Math.sin(this.playerHeading);
    const forwardZ = -Math.cos(this.playerHeading);
    const lookX = this.playerX + forwardX * 32;
    const lookZ = this.playerZ + forwardZ * 32;
    let centerX = 0;
    let centerZ = 0;
    let normalX = 1;
    let normalZ = 0;
    let roadWidth = 10;
    let nearestDistance = Infinity;

    for (const segment of REGIONAL_ROAD_SEGMENTS) {
      if (!segment.start || !segment.end) continue;
      const dx = segment.end.x - segment.start.x;
      const dz = segment.end.z - segment.start.z;
      const lengthSq = dx * dx + dz * dz || 1;
      const t = THREE.MathUtils.clamp(((lookX - segment.start.x) * dx + (lookZ - segment.start.z) * dz) / lengthSq, 0, 1);
      const px = segment.start.x + dx * t;
      const pz = segment.start.z + dz * t;
      const distance = Math.hypot(lookX - px, lookZ - pz);
      if (distance < nearestDistance) {
        nearestDistance = distance;
        centerX = px;
        centerZ = pz;
        const length = Math.sqrt(lengthSq);
        normalX = -dz / length;
        normalZ = dx / length;
        roadWidth = segment.width;
      }
    }

    // The central M1 and its loops are not part of the regional settlement graph.
    const mainRoadX = roadCenterX(lookZ);
    const mainRoadDistance = Math.abs(lookX - mainRoadX);
    if (mainRoadDistance < nearestDistance && mainRoadDistance < 38) {
      nearestDistance = mainRoadDistance;
      centerX = mainRoadX;
      centerZ = lookZ;
      const tangent = roadTangentAngle(lookZ);
      normalX = Math.cos(tangent);
      normalZ = -Math.sin(tangent);
      roadWidth = 12;
    }
    if (nearestDistance > 34 || Math.hypot(centerX - this.playerX, centerZ - this.playerZ) < 13) return;

    const settlementNearby = REGIONAL_SETTLEMENTS.some((settlement) =>
      Math.hypot(settlement.x - centerX, settlement.z - centerZ) < 165,
    );
    const kind: 'person' | 'livestock' =
      (settlementNearby && this.businessPedRng() < 0.58) || this.businessPedRng() < 0.22 ? 'livestock' : 'person';
    const actor = this.unexpectedCrossingActors.find((candidate) =>
      candidate.def.kind === (kind === 'person' ? 'marketCrowd' : 'livestock') &&
      !candidate.crossingState?.active && candidate.cooldown <= 0,
    );
    if (!actor) return;

    actor.crossingState = createRoadCrossing(
      centerX,
      centerZ,
      normalX,
      normalZ,
      roadWidth,
      kind,
      this.businessPedRng() < 0.5 ? -1 : 1,
      kind === 'person' ? 6.5 + this.businessPedRng() * 2.0 : 6.0 + this.businessPedRng() * 2.5,
    );
    actor.x = actor.crossingState.x;
    actor.z = actor.crossingState.z;
    actor.y = groundHeightAt(actor.x, actor.z);
    actor.mesh.position.set(actor.x, actor.y, actor.z);
    actor.mesh.visible = true;
    actor.triggered = false;
  }

  private triggerPolicePursuit(msgEn: string, msgNy: string): void {
    this.plateRecorded = true;
    this.pullOverGraceTimer = 0;
    this.pullOverReason = null;
    this.evadedBannerTimer = 0;
    spikeBeliefAt(this.beliefGrid, this.playerX, this.playerZ, 1.0, 1);
    applySightingEvidence(this.evidenceConf, {
      source: 'camera',
      onFoot: this.vehicleMode === 'onFoot',
      distM: 18,
      dt: 0.5,
    });
    if (this.pursuitLevel === 0) {
      this.pursuitLevel = 1;
      this.pursuitTimer = 0;
      this.pursuitEscapeProgress = 0;
      this.runPursuitCount++;
      this.notorietyScore += 35;
      this.setAlertReason(msgEn, 4.5);
      this.emitRadio('MPS 990 Rapid Response', msgEn, msgNy, 'alert');
      this.triggerOneTimeHint(
        'lose_pursuit',
        'Break sight or cut alleys to turn HUNTED -> LOST',
        'Chokani pamaso pa apolisi kuti muthawe',
        5.5,
      );
    }
  }

  private escalateToLevel3(): void {
    this.pursuitLevel = 3;
    this.incomingShotTimer = 4.2;
    soundEngine.triggerWarningDuck();
    this.emitRadio(
      'MPS 990 Tactical',
      'Level 3 escalation! Armed response authorized — watch for incoming fire!',
      'Chitetezo chakula! Pewani zipolopolo!',
      'alert',
    );
  }

  private stepRoleActorsAndScans(dt: number): void {
    if (this.witnessReportPursuitTimer > 0) {
      const searchStep = stepWitnessSearchTimer(this.witnessReportPursuitTimer, dt);
      this.witnessReportPursuitTimer = searchStep.remainingSec;
      if (searchStep.shouldStandDown && shouldStandDownWitnessSearch(this.pursuitLevel)) {
        this.pursuitLevel = 0;
        this.pursuitTimer = 0;
        this.pursuitEscapeProgress = 0;
        this.plateRecorded = false;
        this.plateAlertActive = false;
        this.plateAlertRemainingSec = 0;
        this.evidenceConf = createInitialEvidenceConfidence();
        resetBeliefGrid32(this.beliefGrid);
        this.beliefTopPeaks = [];
        this.awarenessState = 'unaware';
        this.evadedBannerTimer = 2.6;
        this.emitRadio(
          'MPS 990 Dispatch',
          'Witness search stood down. The temporary incident alert has returned to zero.',
          'Apolisi ayimitsa kusaka. Chenjezo la kanthawi labwerera pa zero.',
          'info',
        );
      }
    }

    // 1. Update visible Spare Car green ground rings while Driver is on foot
    const showSpareRings =
      this.playerRole === 'driver' && this.vehicleMode === 'onFoot' && this.coopModeKind !== 'coopConvoy';
    for (const sc of this.spareCarActors) {
      if (sc.taken) {
        sc.ring.visible = false;
        continue;
      }
      sc.ring.visible = showSpareRings;
      if (showSpareRings) {
        const s = 1 + Math.sin(this.elapsed * 4.5) * 0.06;
        sc.ring.scale.set(s, s, 1);
      }
    }

    // 2. Online Pursuit: remote Driver capture progress / Police arrest / Directorate scanner
    if (this.coopModeKind === 'onlinePursuit' && this.playerRole === 'police') {
      const sus = this.getSuspectWorldState();
      if (sus && sus.airborne) {
        this.endRunWithResult('suspectEscaped');
        return;
      }
      if (sus && this.vehicleMode === 'onFoot') {
        const d = Math.hypot(sus.x - this.playerX, sus.z - this.playerZ);
        if (d <= 5.2 && (this.captureAttempting || this.hasInput('KeyE'))) {
          this.captureAttempting = true;
          this.localCaptureProgress = Math.min(100, this.localCaptureProgress + (100 / 0.95) * dt);
          this.captureSoundAccum += dt;
          if (this.captureSoundAccum >= 0.45) {
            this.captureSoundAccum = 0;
            soundEngine.playCaptureAttempt();
          }
          this.captureZoneRing.visible = true;
          this.captureZoneRing.position.set(sus.x, groundHeightAt(sus.x, sus.z) + 0.14, sus.z);
          if (this.localCaptureProgress >= 100) {
            this.winAsLaw('captured', 'policeOnFoot');
            return;
          }
        } else {
          this.captureAttempting = false;
          this.localCaptureProgress = Math.max(0, this.localCaptureProgress - 55 * dt);
          this.captureZoneRing.visible = false;
        }
      } else {
        this.captureAttempting = false;
        this.localCaptureProgress = Math.max(0, this.localCaptureProgress - 55 * dt);
        this.captureZoneRing.visible = false;
      }
    }

    // Police Solo & Online transition from Stop & Verify -> Protect Witness Route once duplicate plate verified
    if (
      this.playerRole === 'police' &&
      this.policeObjectiveStage === 'stopVerify' &&
      (this.handoffSent || (!this.coopModeKind && this.runElapsedSec >= 22))
    ) {
      this.policeObjectiveStage = 'protectWitness';
      soundEngine.playHandoffPing();
      this.emitRadio(
        'MPS 990 Dispatch',
        `040 MG confirmed cloned plate on ${CLONED_PLATE_INTEL.clonedVehicle.colour} ${CLONED_PLATE_INTEL.clonedVehicle.bodyType}! Priority shift: PROTECT WITNESS ROUTE & verify ${WANTED_PLATE} cleanly!`,
        `040 MG yatsimikizira nambala yofanana! Tsopano tetezani njira ya mboni ndi ${WANTED_PLATE}!`,
        'info',
      );
    }

    // 3. Solo AI Suspect & Civilian Decoy Sedans
    if (this.playerRole !== 'driver' && this.aiSuspect.active) {
      const s = this.aiSuspect;
      if (s.pulledOver) {
        s.speed = THREE.MathUtils.damp(s.speed, 0, 2.8, dt);
        s.x = THREE.MathUtils.damp(s.x, roadCenterX(s.z) - 6.2, 2.2, dt);
        if (Math.abs(s.speed) < 1.2) {
          s.stoppedCleanTimer += dt;
          if (s.stoppedCleanTimer >= 1.4 && this.playerRole === 'police') {
            this.winAsLaw('stoppedClean', 'cleanPullOver');
            return;
          }
        }
      } else {
        const desiredSpeed = this.policePullOverSent ? 25.5 : 20.5;
        s.speed = THREE.MathUtils.damp(s.speed, desiredSpeed, 2.5, dt);
        s.z -= s.speed * dt;
        const targetX = roadCenterX(s.z) - 3.5;
        s.x = THREE.MathUtils.damp(s.x, targetX, 4.5, dt);
        s.heading = roadTangentAngle(s.z);
      }
      const sy = groundHeightAt(s.x, s.z);
      this.aiSuspectRig.position.set(s.x, sy, s.z);
      this.aiSuspectRig.rotation.y = s.heading;

      // Police Solo capture on foot beside stopped/boxed suspect
      if (this.playerRole === 'police' && this.vehicleMode === 'onFoot') {
        const dist = Math.hypot(s.x - this.playerX, s.z - this.playerZ);
        if (dist <= 5.2 && (this.captureAttempting || this.hasInput('KeyE'))) {
          this.captureAttempting = true;
          this.localCaptureProgress = Math.min(100, this.localCaptureProgress + (100 / 0.95) * dt);
          this.captureZoneRing.visible = true;
          this.captureZoneRing.position.set(s.x, sy + 0.14, s.z);
          if (this.localCaptureProgress >= 100) {
            this.winAsLaw('captured', 'policeOnFoot');
            return;
          }
        } else {
          this.captureAttempting = false;
          this.localCaptureProgress = Math.max(0, this.localCaptureProgress - 55 * dt);
          this.captureZoneRing.visible = false;
        }
      }

      // If suspect reaches Chisamba Airstrip uncaptured -> escapes airborne (or resets patrol in Free Roam)
      if (s.z <= -438) {
        if (this.gameMode === 'freeRoam' && !this.coopModeKind) {
          this.respawnFreeRoamSuspect(true);
          return;
        }
        s.airborne = true;
        this.endRunWithResult('suspectEscaped');
        return;
      }

      // Solo Directorate handoff intercept timer
      if (this.playerRole === 'directorate' && this.handoffInterceptTimer > 0) {
        this.handoffInterceptTimer -= dt;
        if (this.handoffInterceptTimer <= 0) {
          this.winAsLaw('stoppedClean', 'directorateHandoff');
          return;
        }
      }
    }

    // 4. Directorate ANPR Scanner + Decoy Sedans
    if (this.playerRole === 'directorate') {
      for (const ds of this.decoySedans) {
        if (ds.dismissed) {
          ds.mesh.visible = false;
          continue;
        }
        ds.mesh.visible = true;
        ds.z += ds.dir * ds.speed * dt;
        if (ds.z < ds.minZ) ds.dir = 1;
        if (ds.z > ds.maxZ) ds.dir = -1;
        const baseX = ds.route === 'hills' ? hillsLoopX(ds.z) : roadCenterX(ds.z);
        ds.x = baseX + (ds.dir === -1 ? -3.5 : 3.5);
        ds.heading = ds.dir === -1 ? 0 : Math.PI;
        ds.mesh.position.set(ds.x, groundHeightAt(ds.x, ds.z), ds.z);
        ds.mesh.rotation.y = ds.heading;
      }

      // Find nearest scannable plate within 44m
      let bestPlate: string | null = null;
      let bestIsSuspect = false;
      let bestDist = 44;

      const sus = this.getSuspectWorldState();
      if (sus && !sus.airborne) {
        const d = Math.hypot(sus.x - this.playerX, sus.z - this.playerZ);
        if (d < bestDist) {
          bestDist = d;
          bestPlate = WANTED_PLATE;
          bestIsSuspect = true;
        }
      }
      for (const ds of this.decoySedans) {
        if (ds.dismissed) continue;
        const d = Math.hypot(ds.x - this.playerX, ds.z - this.playerZ);
        if (d < bestDist) {
          bestDist = d;
          bestPlate = ds.plate;
          bestIsSuspect = false;
        }
      }

      if (bestPlate) {
        if (this.scanTargetPlate !== bestPlate) {
          this.scanTargetPlate = bestPlate;
          this.scanTargetIsSuspect = bestIsSuspect;
          this.scanProgressPct = 18;
        } else {
          this.scanProgressPct = Math.min(100, this.scanProgressPct + 55 * dt);
        }
      } else {
        this.scanProgressPct = Math.max(0, this.scanProgressPct - 38 * dt);
        if (this.scanProgressPct <= 0.1) {
          this.scanTargetPlate = null;
          this.scanTargetIsSuspect = false;
        }
      }
    }
  }

  private stepPoliceAndDirectorate(dt: number): void {
    const onFoot = this.vehicleMode === 'onFoot';

    // When player IS Law (Police or Directorate), AI units & Hover Bikes patrol cleanly rather than chasing the player
    if (this.playerRole !== 'driver') {
      this.officerOnFootDistM = null;
      this.footChaseSirenActive = false;
      const flash = Math.floor(this.elapsed * 9) % 2 === 0;
      for (let i = 0; i < this.policeActors.length; i++) {
        const p = this.policeActors[i];
        if (!this.isPoliceActive(i, p)) continue;
        p.prevX = p.x;
        p.prevZ = p.z;
        p.prevHeading = p.heading;
        p.rig.blueBeaconL.emissiveIntensity = 1.1;
        p.rig.blueBeaconR.emissiveIntensity = 1.1;
        const isXAxis = (p.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? p.x : p.z) + p.patrolDir * p.speed * dt;
        if (nextAlong < p.patrolMinZ) {
          p.patrolDir = 1;
          nextAlong = p.patrolMinZ;
        }
        if (nextAlong > p.patrolMaxZ) {
          p.patrolDir = -1;
          nextAlong = p.patrolMaxZ;
        }
        const pose = this.computePatrolPose(p.route, nextAlong, p.patrolDir, 3.5);
        p.x = pose.x;
        p.z = pose.z;
        p.heading = pose.heading;
        p.rig.root.position.set(p.x, groundHeightAt(p.x, p.z), p.z);
        p.rig.root.rotation.y = p.heading;
        const steerHint = isXAxis ? 0 : THREE.MathUtils.clamp(roadTangentAngle(p.z) * 0.6, -0.35, 0.35);
        for (const piv of p.rig.frontSteerPivots) piv.rotation.y = steerHint;
        const ws = (p.speed * dt) / 0.42;
        for (const w of p.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      }
      for (let i = 0; i < this.directorateActors.length; i++) {
        const d = this.directorateActors[i];
        if (!this.isDirectorateActive(i, d)) continue;
        d.prevX = d.x;
        d.prevZ = d.z;
        d.prevHeading = d.heading;
        d.rig.blueBeacon.emissiveIntensity = flash ? 2.2 : 0.6;
        if (d.rig.amberBeacon) d.rig.amberBeacon.emissiveIntensity = flash ? 0.6 : 2.2;
        const isXAxis = (d.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? d.x : d.z) + d.patrolDir * d.speed * dt;
        if (nextAlong < d.minZ) {
          d.patrolDir = 1;
          nextAlong = d.minZ;
        }
        if (nextAlong > d.maxZ) {
          d.patrolDir = -1;
          nextAlong = d.maxZ;
        }
        const pose = this.computePatrolPose(d.route, nextAlong, d.patrolDir, 3.5);
        d.x = pose.x;
        d.z = pose.z;
        d.heading = pose.heading;
        d.rig.root.position.set(d.x, groundHeightAt(d.x, d.z), d.z);
        d.rig.root.rotation.y = d.heading;
        const steerHint = isXAxis ? 0 : THREE.MathUtils.clamp(roadTangentAngle(d.z) * 0.6, -0.35, 0.35);
        for (const piv of d.rig.frontSteerPivots) piv.rotation.y = steerHint;
        const ws = (d.speed * dt) / 0.4;
        for (const w of d.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      }
      for (const hb of this.hoverBikeActors) {
        if (!this.isHoverBikeActive(hb)) continue;
        hb.prevX = hb.x;
        hb.prevZ = hb.z;
        hb.prevHeading = hb.heading;
        const isXAxis = (hb.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? hb.x : hb.z) + hb.patrolDir * hb.speed * dt;
        if (nextAlong < hb.minZ) {
          hb.patrolDir = 1;
          nextAlong = hb.minZ;
        }
        if (nextAlong > hb.maxZ) {
          hb.patrolDir = -1;
          nextAlong = hb.maxZ;
        }
        const pose = this.computePatrolPose(hb.route, nextAlong, hb.patrolDir, 4.8);
        hb.x = pose.x;
        hb.z = pose.z;
        const turnD = shortestAngleDelta(pose.heading, hb.heading);
        hb.heading = pose.heading;
        hb.bankRoll = THREE.MathUtils.damp(hb.bankRoll, THREE.MathUtils.clamp(turnD * 2.2, -0.25, 0.25), 7, dt);
        hb.rig.blueBeaconL.emissiveIntensity = flash ? 2.6 : 0.5;
        hb.rig.blueBeaconR.emissiveIntensity = flash ? 0.5 : 2.6;
        if (hb.rig.amberBeacon) hb.rig.amberBeacon.emissiveIntensity = flash ? 0.5 : 2.6;
        hb.rig.root.position.set(hb.x, groundHeightAt(hb.x, hb.z), hb.z);
        hb.rig.root.rotation.y = hb.heading;
        hb.rig.chassisTilt.position.y = Math.sin(this.elapsed * 5 + hb.phase) * 0.08;
        hb.rig.chassisTilt.rotation.z = hb.bankRoll;
      }
      return;
    }

    const flash = Math.floor(this.elapsed * 9) % 2 === 0;
    let minPoliceDist = Infinity;
    let minDirDist = Infinity;
    if (this.containmentCalloutCooldown > 0) {
      this.containmentCalloutCooldown = Math.max(0, this.containmentCalloutCooldown - dt);
    }

    // If driver exits car with un-cleared offences, plate alert, or active pursuit near any 990, 040, or Hover Bike unit, trigger dual on-foot chase!
    if (
      (onFoot || this.transitionKind === 'exitingCar') &&
      (this.pursuitLevel > 0 || this.plateAlertActive || this.offences.length > 0) &&
      this.playerZ > -355
    ) {
      let nearUnit = false;
      for (let i = 0; i < this.policeActors.length; i++) {
        const p = this.policeActors[i];
        if (!this.isPoliceActive(i, p)) continue;
        if (Math.hypot(p.x - this.playerX, p.z - this.playerZ) < 65) {
          nearUnit = true;
          break;
        }
      }
      if (!nearUnit) {
        for (let i = 0; i < this.directorateActors.length; i++) {
          const d = this.directorateActors[i];
          if (!this.isDirectorateActive(i, d)) continue;
          if (Math.hypot(d.x - this.playerX, d.z - this.playerZ) < 65) {
            nearUnit = true;
            break;
          }
        }
      }
      if (!nearUnit) {
        for (const hb of this.hoverBikeActors) {
          if (!this.isHoverBikeActive(hb)) continue;
          if (Math.hypot(hb.x - this.playerX, hb.z - this.playerZ) < 70) {
            nearUnit = true;
            break;
          }
        }
      }
      if (nearUnit && this.pursuitLevel === 0) {
        this.pursuitLevel = 1;
        this.pursuitTimer = 0;
        this.emitRadio(
          'Patrol Dispatch',
          'Suspect exited vehicle! Police 990 & 040 Road Traffic officers pursuing on foot!',
          'Woyendetsa galimoto watuluka! Apolisi 990 ndi a 040 akumuthamangitsa pansi!',
          'alert',
        );
      }
    }

    // Road Traffic Directorate (040) engages more aggressively & earlier than Police 990
    const dirAlertActive =
      this.pursuitLevel > 0 ||
      this.plateAlertActive ||
      (this.offences.length > 0 && this.pullOverGraceTimer <= 0);

    // Build coordinated containment inputs across Police 990, 040 Land Rovers & Hover Bikes
    if (this.evadedBannerTimer > 0) {
      this.evadedBannerTimer = Math.max(0, this.evadedBannerTimer - dt);
    }
    const spotterCoverNow = isInSpotterCover(this.playerX, this.playerZ);
    this.inCanopyCover = isPositionUnderCanopy(this.playerX, this.playerZ);
    this.spotterBlockedByCover = spotterCoverNow;

    const stealthDetectMult = this.getUpgradeMultipliers().stealthDetectMult;
    const mistSightScale =
      this.lastAppliedWeatherMods.activeEvent === 'highlandMist'
        ? GAME_CONFIG.weather.highlandMistSightScale
        : 1.0;
    const sensorRange =
      (spotterCoverNow ? 48 : 96) *
      (1 + this.adaptiveDiff.sensorCapBoost) *
      stealthDetectMult *
      mistSightScale;
    let nearestUnitDist = Infinity;
    let hasGroundSight = false;

    for (let i = 0; i < this.pursuitUnitInputsScratch.length; i++) {
      this.pursuitUnitInputPool.release(this.pursuitUnitInputsScratch[i]);
    }
    this.pursuitUnitInputsScratch.length = 0;
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < nearestUnitDist) nearestUnitDist = d;
      if (d < sensorRange) hasGroundSight = true;
      const chasing = p.regionalPatrol
        ? this.pursuitLevel > 0 && d < 260
        : this.pursuitLevel > 0 && (i <= 1 || this.pursuitLevel >= 2);
      const unit = this.pursuitUnitInputPool.acquire();
      unit.id = `pol_${i}`;
      unit.kind = 'police';
      unit.x = p.x;
      unit.z = p.z;
      unit.chasing = chasing;
      unit.isHoverBike = false;
      this.pursuitUnitInputsScratch.push(unit);
    }
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (!this.isDirectorateActive(i, d)) continue;
      const distToPlayer = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (distToPlayer < nearestUnitDist) nearestUnitDist = distToPlayer;
      if (distToPlayer < sensorRange * 1.1) hasGroundSight = true;
      const chasing = d.regionalPatrol
        ? dirAlertActive && distToPlayer < 260
        : dirAlertActive && (distToPlayer < 240 || this.pursuitLevel >= 1);
      const unit = this.pursuitUnitInputPool.acquire();
      unit.id = `dir_${i}`;
      unit.kind = 'directorate';
      unit.x = d.x;
      unit.z = d.z;
      unit.chasing = chasing;
      unit.isHoverBike = false;
      this.pursuitUnitInputsScratch.push(unit);
    }
    for (let i = 0; i < this.hoverBikeActors.length; i++) {
      const hb = this.hoverBikeActors[i];
      if (!this.isHoverBikeActive(hb)) continue;
      const distToPlayer = Math.hypot(hb.x - this.playerX, hb.z - this.playerZ);
      if (distToPlayer < nearestUnitDist) nearestUnitDist = distToPlayer;
      if (distToPlayer < sensorRange * 1.05) hasGroundSight = true;
      const chasing =
        hb.faction === 'directorate'
          ? dirAlertActive && (distToPlayer < 280 || this.pursuitLevel >= 1)
          : this.pursuitLevel > 0 && (distToPlayer < 250 || this.pursuitLevel >= 2);
      const unit = this.pursuitUnitInputPool.acquire();
      unit.id = `hb_${i}`;
      unit.kind = hb.faction;
      unit.x = hb.x;
      unit.z = hb.z;
      unit.chasing = chasing;
      unit.isHoverBike = true;
      this.pursuitUnitInputsScratch.push(unit);
    }

    const hasHeliSpotterSight = (this.heliSpotterActive && !spotterCoverNow) || this.spotlightLocked;
    const hasLiveSight = hasGroundSight || hasHeliSpotterSight;

    if (hasLiveSight && (this.pursuitLevel > 0 || dirAlertActive || this.offences.length > 0)) {
      spikeBeliefAt(this.beliefGrid, this.playerX, this.playerZ, this.spotlightLocked ? 0.99 : hasHeliSpotterSight ? 0.96 : 0.92, 1);
      applySightingEvidence(this.evidenceConf, {
        source: hasHeliSpotterSight && !hasGroundSight ? 'spotter' : 'cruiser',
        onFoot,
        distM: Number.isFinite(nearestUnitDist) ? nearestUnitDist : 65,
        dt,
      });
    } else {
      // Civilian witness check on active pursuit or high speed
      let witnessSaw = false;
      if (this.pursuitLevel > 0) {
        for (let i = 0; i < this.pedestrians.length; i++) {
          const ped = this.pedestrians[i];
          if (!ped.active || !ped.mesh.visible) continue;
          if (Math.hypot(ped.x - this.playerX, ped.z - this.playerZ) < 22) {
            witnessSaw = true;
            break;
          }
        }
      }
      if (witnessSaw) {
        spikeBeliefAt(this.beliefGrid, this.playerX, this.playerZ, 0.55, 1);
        applySightingEvidence(this.evidenceConf, {
          source: 'witness',
          onFoot,
          distM: 18,
          dt,
        });
      } else {
        decayEvidenceOutOfSight(this.evidenceConf, dt, spotterCoverNow, onFoot);
      }
    }

    this.beliefStepAccum += dt;
    if (this.beliefStepAccum >= 0.18) {
      stepBeliefGrid(this.beliefGrid, this.beliefStepAccum, spotterCoverNow ? 0.12 : 0.075);
      this.beliefStepAccum = 0;
      this.beliefTopPeaks = getTopBeliefCells(this.beliefGrid, 4);
    }

    this.awarenessState = computeAwarenessState({
      current: this.awarenessState,
      pursuitLevel: this.pursuitLevel,
      plateAlertActive: this.plateAlertActive,
      evidenceOverall: this.evidenceConf.overall,
      hasLiveSight,
      peakBeliefProb: this.beliefGrid.maxProb,
      evadedTimerSec: this.evadedBannerTimer,
      minorAlertActive: this.pullOverGraceTimer > 0 || this.offences.length > 0,
    });

    const containment = computeContainmentAssignments({
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      playerSpeed: this.playerSpeed,
      onFoot,
      pursuitLevel: this.pursuitLevel,
      plateAlertActive: this.plateAlertActive,
      units: this.pursuitUnitInputsScratch,
      awarenessState: this.awarenessState,
      searchPeaks: this.beliefTopPeaks,
      adaptiveHabit: this.adaptiveDiff.dominantHabit,
      speedCapBoost: this.adaptiveDiff.speedCapBoost,
    });
    this.activeUnitRoles = {
      chasers: containment.roleCounts.chasers,
      blockers: containment.roleCounts.blockers,
      spotters: containment.roleCounts.spotters + (hasHeliSpotterSight ? 1 : 0),
    };

    this.containmentAssignMap.clear();
    for (let i = 0; i < containment.assignments.length; i++) {
      const a = containment.assignments[i];
      this.containmentAssignMap.set(a.id, a);
    }

    this.containmentActive = !onFoot && (containment.blockerAssigned || containment.boxedInUnitsNearby >= 2);
    this.containmentIntersectionZ = containment.intersectionZ;

    if (
      this.containmentActive &&
      containment.assignments.length >= 2 &&
      this.containmentCalloutCooldown <= 0 &&
      Math.abs(this.playerSpeed) > 6 &&
      this.pursuitLevel > 0
    ) {
      this.containmentCalloutCooldown = 14;
      this.emitRadio(
        '040 Tactical Containment',
        '040 Land Rovers, Hover Bikes & MPS 990 moving ahead to box intersection!',
        'Magalimoto a 040, njinga zowuluka ndi apolisi 990 akudula mphambano!',
        'alert',
      );
    }

    if (containment.isBoxedIn && this.playerZ > -330 && !this.coopModeKind) {
      this.containmentBoxedInTimer += dt;
      if (this.containmentBoxedInTimer >= 1.25) {
        this.containmentBoxedInTimer = 0;
        this.paused = true;
        soundEngine.silenceContinuous();
        this.callbacks.onCaughtOrPullOver([...this.offences], false, this.computeFineBreakdown(false));
        return;
      }
    } else {
      this.containmentBoxedInTimer = Math.max(0, this.containmentBoxedInTimer - dt * 1.4);
    }

    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      p.prevX = p.x;
      p.prevZ = p.z;
      p.prevHeading = p.heading;
      p.rig.root.visible = true;
      if (p.hitCooldown > 0) p.hitCooldown = Math.max(0, p.hitCooldown - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);

      const spinNow = p.spinVel ?? 0;
      if (Math.abs(spinNow) > 0.05) {
        p.heading += spinNow * dt;
        p.spinVel = THREE.MathUtils.damp(spinNow, 0, 3.0, dt);
        if (Math.abs(p.spinVel) > 2.2) {
          this.vfx.emitSkidMark(p.x, p.rig.root.position.y || groundHeightAt(p.x, p.z), p.z, p.heading, false);
          if (Math.random() < 0.65) {
            this.vfx.emitTyreSpray(p.x, p.rig.root.position.y || groundHeightAt(p.x, p.z), p.z, 0xd8dee6);
          }
        }
      }

      const d = Math.hypot(p.x - this.playerX, p.z - this.playerZ);
      if (d < minPoliceDist) minPoliceDist = d;

      const assign = this.containmentAssignMap.get(`pol_${i}`);
      if (assign) {
        p.rig.blueBeaconL.emissiveIntensity = flash ? 3.0 : 0.4;
        p.rig.blueBeaconR.emissiveIntensity = flash ? 0.4 : 3.0;

        const inOpeningDistrict =
          this.playerZ >= 35 && Math.abs(this.playerX) <= 130 && p.z >= 35 && Math.abs(p.x) <= 130;
        const directDist = Math.hypot(assign.targetX - p.x, assign.targetZ - p.z);
        const wp =
          inOpeningDistrict && directDist > 18
            ? getNextGraphWaypoint(p.x, p.z, assign.targetX, assign.targetZ)
            : { x: assign.targetX, z: assign.targetZ };
        const dx = wp.x - p.x;
        const dz = wp.z - p.z;
        const distToTarget = Math.max(0.1, directDist);
        const targetHeading = distToTarget > 6.5 ? Math.atan2(-dx, -dz) : assign.desiredHeading;
        const turnDelta = shortestAngleDelta(targetHeading, p.heading);
        if (Math.abs(p.spinVel ?? 0) <= 0.65) {
          p.heading += turnDelta * Math.min(1, dt * 4.5);
        }

        p.curSpeed =
          p.stunTimer > 0
            ? THREE.MathUtils.damp(p.curSpeed, 3.5, 4, dt)
            : THREE.MathUtils.damp(p.curSpeed, assign.targetSpeed, 3.6, dt);
        const stopRadius = onFoot ? 11.5 : assign.role === 'blockerFront' ? 2.5 : 4.2;

        if (distToTarget > stopRadius) {
          const nextPx = p.x + -Math.sin(p.heading) * p.curSpeed * dt;
          const nextPz = p.z + -Math.cos(p.heading) * p.curSpeed * dt;
          const pElev = p.rig.root.position.y || groundHeightAt(p.x, p.z);
          const nextPElev = resolveGradeSeparatedSurfaceElevation(nextPx, nextPz, pElev, groundHeightAt(nextPx, nextPz)).elevation;
          const resP = this.sweepStaticColliders(p.x, p.z, nextPx, nextPz, 1.3, pElev + 0.9, nextPElev + 0.9);
          p.x = resP.x;
          p.z = resP.z;
          if (resP.hit) {
            p.curSpeed = 0;
            p.stunTimer = Math.max(p.stunTimer, 0.9);
          }
          // AI Police check against road obstacles
          for (const o of this.roadObstacles) {
            if (o.scattered || o.cooldown > 0) continue;
            const od = Math.hypot(p.x - o.x, p.z - o.z);
            if (od < o.def.radius + 1.25) {
              if (o.def.kind === 'cone' || o.def.kind === 'crate') {
                o.scattered = true;
                o.cooldown = 3.0;
                o.vx = -Math.sin(p.heading) * 10;
                o.vy = 5.5;
                o.vz = -Math.cos(p.heading) * 10;
                o.rotSpeed = 9;
                p.curSpeed *= 0.85;
              } else if (o.def.kind === 'parkedSedan' || o.def.kind === 'solidBarrier') {
                p.curSpeed = 0;
                p.stunTimer = 1.2;
                const push = (o.def.radius + 1.3 - od) / Math.max(0.1, od);
                p.x += (p.x - o.x) * push;
                p.z += (p.z - o.z) * push;
              }
            }
          }
        } else if (!onFoot && this.pursuitTimer > 8 && Math.abs(this.playerSpeed) < 3.0 && this.playerZ > -330 && !this.coopModeKind) {
          this.paused = true;
          soundEngine.silenceContinuous();
          this.callbacks.onCaughtOrPullOver([...this.offences], false, this.computeFineBreakdown(false));
          return;
        }
        const steerHint = THREE.MathUtils.clamp(turnDelta * 0.9, -0.42, 0.42);
        for (const piv of p.rig.frontSteerPivots) piv.rotation.y = steerHint;
        const ws = (p.curSpeed * dt) / 0.48;
        for (const w of p.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      } else {
        p.rig.blueBeaconL.emissiveIntensity = 1.0;
        p.rig.blueBeaconR.emissiveIntensity = 1.0;
        p.curSpeed = p.stunTimer > 0 ? THREE.MathUtils.damp(p.curSpeed, 3, 4, dt) : p.speed;
        const isXAxis = (p.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? p.x : p.z) + p.patrolDir * p.curSpeed * dt;
        if (nextAlong < p.patrolMinZ) {
          p.patrolDir = 1;
          nextAlong = p.patrolMinZ;
        }
        if (nextAlong > p.patrolMaxZ) {
          p.patrolDir = -1;
          nextAlong = p.patrolMaxZ;
        }
        const pose = this.computePatrolPose(p.route, nextAlong, p.patrolDir, 3.5);
        p.x = pose.x;
        p.z = pose.z;
        p.heading = pose.heading;
        const ws = (p.curSpeed * dt) / 0.48;
        for (const w of p.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      }

      // Solid swept player-vs-police car collision
      const polSeg = closestPointOnSegmentXZ(this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, p.x, p.z);
      const polSurfY = resolveGradeSeparatedSurfaceElevation(
        p.x,
        p.z,
        p.rig.root.position.y || groundHeightAt(p.x, p.z),
        groundHeightAt(p.x, p.z),
      ).elevation;
      if (!onFoot && !this.rocketActive && p.hitCooldown <= 0 && Math.abs(this.playerY - polSurfY) < 1.8 && polSeg.distSq < 2.65 * 2.65) {
        const dx = polSeg.x - p.x;
        const dz = polSeg.z - p.z;
        const dist = Math.max(0.1, Math.hypot(dx, dz));
        const push = (2.7 - dist) / dist;
        this.playerX = polSeg.x + dx * push * 0.65;
        this.playerZ = polSeg.z + dz * push * 0.65;
        p.x -= dx * push * 0.35;
        p.z -= dz * push * 0.35;
        const relKmh = Math.abs(this.playerSpeed) * 3.6;
        const fwdX = -Math.sin(this.playerHeading);
        const fwdZ = -Math.cos(this.playerHeading);
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        const uFwdX = -Math.sin(p.heading);
        const uFwdZ = -Math.cos(p.heading);
        const intoPol = fwdX * ((p.x - polSeg.x) / dist) + fwdZ * ((p.z - polSeg.z) / dist);
        const onPolRear = -((dx * uFwdX + dz * uFwdZ) / dist);
        const enemyPitHit = p.curSpeed > 18 && intoPol < -0.15;
        const playerTakedown = (onPolRear > 0.22 && Math.abs(this.playerSpeed) > 15) || (intoPol > 0.45 && Math.abs(this.playerSpeed) > 22);

        p.hitCooldown = 0.72;
        if (playerTakedown) {
          const sideSign = (rightX * (p.x - polSeg.x) + rightZ * (p.z - polSeg.z)) >= 0 ? -1 : 1;
          p.spinVel = sideSign * (6.2 + Math.min(3.5, Math.abs(this.playerSpeed) * 0.1));
          p.stunTimer = 2.6;
          p.curSpeed *= 0.2;
          this.slowMoTimer = Math.max(this.slowMoTimer, 0.24);
          this.playerSpeed *= 0.78;
          this.takedownCount++;
          this.vfx.emitCollisionSparks(polSeg.x, this.playerY + 0.55, polSeg.z, 16);
          this.applyDamage(Math.round(THREE.MathUtils.clamp(relKmh * 0.11, 5, 14)));
          this.addStylePoints(300, '990 TAKEDOWN', 'KUGWETSA 990', true);
          this.showPickupToast('combo', '990 Spinout Takedown!', 'Apolisi 990 Agubuduka!', '+300');
          soundEngine.playImpact('hard');
          this.vibrate([50, 25, 65]);
        } else {
          p.stunTimer = 1.1;
          p.curSpeed = 0;
          this.boosting = false;
          this.playerSpeed = intoPol > 0.55 ? 0 : this.playerSpeed * 0.55;
          if (enemyPitHit) {
            const pitSide = (rightX * -dx + rightZ * -dz) >= 0 ? 1 : -1;
            this.playerHeading += pitSide * 0.24;
            this.wobbleTimer = Math.max(this.wobbleTimer, 1.35);
            this.setHandlingStatus('wobble', 1.4);
            this.vfx.emitSkidMark(this.playerX, this.playerY, this.playerZ, this.playerHeading, false);
            if (this.pitCalloutCooldown <= 0) {
              this.pitCalloutCooldown = 8;
              this.mercyCalloutEn = '990 clipped your rear quarter — countersteer!';
              this.mercyCalloutNy = 'Apolisi 990 akugundani kumbuyo — gwilitsani chiwongolero!';
              this.mercyCalloutTimer = 2.8;
            }
          } else {
            this.breakCombo();
          }
          this.applyDamage(Math.round(THREE.MathUtils.clamp(relKmh * 0.22, 8, 28)));
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.55, this.playerZ, 10);
          soundEngine.playImpact('hard');
          this.vibrate(55);
        }
      }

      p.rig.root.position.set(p.x, polSurfY, p.z);
      p.rig.root.rotation.y = p.heading;
    }

    // Road Traffic Directorate Land Rovers (040 MG): more aggressive, faster, heavier ramming, priority intersection cutoffs & continuous sirens
    let scanningPlate: string | null = null;
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (!this.isDirectorateActive(i, d)) continue;
      d.prevX = d.x;
      d.prevZ = d.z;
      d.prevHeading = d.heading;
      d.rig.root.visible = true;
      if (d.hitCooldown > 0) d.hitCooldown = Math.max(0, d.hitCooldown - dt);
      if (d.stunTimer > 0) d.stunTimer = Math.max(0, d.stunTimer - dt);

      const dSpin = d.spinVel ?? 0;
      if (Math.abs(dSpin) > 0.05) {
        d.heading += dSpin * dt;
        d.spinVel = THREE.MathUtils.damp(dSpin, 0, 2.8, dt);
        if (Math.abs(d.spinVel) > 2.0) {
          this.vfx.emitSkidMark(d.x, d.rig.root.position.y || groundHeightAt(d.x, d.z), d.z, d.heading, false);
          if (Math.random() < 0.65) {
            this.vfx.emitTyreSpray(d.x, d.rig.root.position.y || groundHeightAt(d.x, d.z), d.z, 0xd8dee6);
          }
        }
      }

      const distToPlayer = Math.hypot(d.x - this.playerX, d.z - this.playerZ);
      if (distToPlayer < minDirDist) minDirDist = distToPlayer;

      const assign = this.containmentAssignMap.get(`dir_${i}`);
      if (dirAlertActive) {
        d.rig.blueBeacon.emissiveIntensity = flash ? 3.4 : 0.4;
        if (d.rig.amberBeacon) d.rig.amberBeacon.emissiveIntensity = flash ? 0.4 : 3.4;
      } else {
        d.rig.blueBeacon.emissiveIntensity = 1.1;
        if (d.rig.amberBeacon) d.rig.amberBeacon.emissiveIntensity = 1.1;
      }

      if (assign) {
        const inOpeningDistrict =
          this.playerZ >= 35 && Math.abs(this.playerX) <= 130 && d.z >= 35 && Math.abs(d.x) <= 130;
        const directDist = Math.hypot(assign.targetX - d.x, assign.targetZ - d.z);
        const wp =
          inOpeningDistrict && directDist > 18
            ? getNextGraphWaypoint(d.x, d.z, assign.targetX, assign.targetZ)
            : { x: assign.targetX, z: assign.targetZ };
        const dx = wp.x - d.x;
        const dz = wp.z - d.z;
        const distToTarget = Math.max(0.1, directDist);
        const targetHeading = distToTarget > 6.0 ? Math.atan2(-dx, -dz) : assign.desiredHeading;
        const turnDelta = shortestAngleDelta(targetHeading, d.heading);
        if (Math.abs(d.spinVel ?? 0) <= 0.65) {
          d.heading += turnDelta * Math.min(1, dt * 6.2);
        }

        d.curSpeed =
          d.stunTimer > 0
            ? THREE.MathUtils.damp(d.curSpeed, 6.5, 6.0, dt)
            : THREE.MathUtils.damp(d.curSpeed, assign.targetSpeed, 5.6, dt);
        const stopRadius = onFoot ? 10.5 : assign.role === 'blockerFront' ? 2.2 : 3.6;

        if (distToTarget > stopRadius) {
          const nextDx = d.x + -Math.sin(d.heading) * d.curSpeed * dt;
          const nextDz = d.z + -Math.cos(d.heading) * d.curSpeed * dt;
          const dElev = d.rig.root.position.y || groundHeightAt(d.x, d.z);
          const nextDElev = resolveGradeSeparatedSurfaceElevation(nextDx, nextDz, dElev, groundHeightAt(nextDx, nextDz)).elevation;
          const resD = this.sweepStaticColliders(d.x, d.z, nextDx, nextDz, 1.3, dElev + 0.9, nextDElev + 0.9);
          d.x = resD.x;
          d.z = resD.z;
          if (resD.hit) {
            d.curSpeed *= 0.25;
            d.stunTimer = Math.max(d.stunTimer, 0.5);
          }
          // Heavy 040 Land Rovers barrel through light cones/crates cleanly
          for (const o of this.roadObstacles) {
            if (o.scattered || o.cooldown > 0) continue;
            const od = Math.hypot(d.x - o.x, d.z - o.z);
            if (od < o.def.radius + 1.3) {
              if (o.def.kind === 'cone' || o.def.kind === 'crate') {
                o.scattered = true;
                o.cooldown = 3.0;
                o.vx = -Math.sin(d.heading) * 13;
                o.vy = 6.5;
                o.vz = -Math.cos(d.heading) * 13;
                o.rotSpeed = 11;
                d.curSpeed *= 0.95;
              } else if (o.def.kind === 'parkedSedan' || o.def.kind === 'solidBarrier') {
                d.curSpeed = 0;
                d.stunTimer = 0.65;
                const push = (o.def.radius + 1.3 - od) / Math.max(0.1, od);
                d.x += (d.x - o.x) * push;
                d.z += (d.z - o.z) * push;
              }
            }
          }
        }
        const steerHint = THREE.MathUtils.clamp(turnDelta * 0.95, -0.45, 0.45);
        for (const piv of d.rig.frontSteerPivots) piv.rotation.y = steerHint;
        const ws = (d.curSpeed * dt) / 0.46;
        for (const w of d.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      } else {
        d.curSpeed = d.stunTimer > 0 ? THREE.MathUtils.damp(d.curSpeed, 4, 5, dt) : THREE.MathUtils.damp(d.curSpeed, d.speed, 3.4, dt);
        const isXAxis = (d.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? d.x : d.z) + d.patrolDir * d.curSpeed * dt;
        if (nextAlong < d.minZ) {
          d.patrolDir = 1;
          nextAlong = d.minZ;
        }
        if (nextAlong > d.maxZ) {
          d.patrolDir = -1;
          nextAlong = d.maxZ;
        }
        const pose = this.computePatrolPose(d.route, nextAlong, d.patrolDir, 3.5);
        d.x = pose.x;
        d.z = pose.z;
        d.heading = pose.heading;
        const ws = (d.curSpeed * dt) / 0.46;
        for (const w of d.rig.wheels) w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
      }

      const dirSurfY = resolveGradeSeparatedSurfaceElevation(
        d.x,
        d.z,
        d.rig.root.position.y || groundHeightAt(d.x, d.z),
        groundHeightAt(d.x, d.z),
      ).elevation;
      d.rig.root.position.set(d.x, dirSurfY, d.z);
      d.rig.root.rotation.y = d.heading;

      // Aggressive swept collision with Road Traffic Directorate 040 Land Rover SUV
      const dirSeg = closestPointOnSegmentXZ(this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, d.x, d.z);
      if (!onFoot && !this.rocketActive && d.hitCooldown <= 0 && Math.abs(this.playerY - dirSurfY) < 1.8 && dirSeg.distSq < 2.75 * 2.75) {
        d.hitCooldown = 0.5;
        const ddx = dirSeg.x - d.x;
        const ddz = dirSeg.z - d.z;
        const ddist = Math.max(0.1, Math.hypot(ddx, ddz));
        const dpush = (2.8 - ddist) / ddist;
        this.playerX = dirSeg.x + ddx * dpush * 0.72;
        this.playerZ = dirSeg.z + ddz * dpush * 0.72;
        d.x -= ddx * dpush * 0.28;
        d.z -= ddz * dpush * 0.28;
        const relKmh = Math.abs(this.playerSpeed) * 3.6;
        const fwdX = -Math.sin(this.playerHeading);
        const fwdZ = -Math.cos(this.playerHeading);
        const rightX = Math.cos(this.playerHeading);
        const rightZ = -Math.sin(this.playerHeading);
        const dFwdX = -Math.sin(d.heading);
        const dFwdZ = -Math.cos(d.heading);
        const intoDir = fwdX * ((d.x - dirSeg.x) / ddist) + fwdZ * ((d.z - dirSeg.z) / ddist);
        const onDirRear = -((ddx * dFwdX + ddz * dFwdZ) / ddist);
        const dirPitHit = d.curSpeed > 18 && intoDir < -0.15;
        const playerDirTakedown = (onDirRear > 0.22 && Math.abs(this.playerSpeed) > 16.5) || (intoDir > 0.5 && Math.abs(this.playerSpeed) > 24);

        if (playerDirTakedown) {
          const sideSign = (rightX * (d.x - dirSeg.x) + rightZ * (d.z - dirSeg.z)) >= 0 ? -1 : 1;
          d.spinVel = sideSign * (5.6 + Math.min(3.2, Math.abs(this.playerSpeed) * 0.09));
          d.stunTimer = 2.4;
          d.curSpeed *= 0.22;
          this.slowMoTimer = Math.max(this.slowMoTimer, 0.24);
          this.playerSpeed *= 0.72;
          this.takedownCount++;
          this.vfx.emitCollisionSparks(dirSeg.x, this.playerY + 0.6, dirSeg.z, 18);
          this.applyDamage(Math.round(THREE.MathUtils.clamp(10 + relKmh * 0.1, 10, 18)));
          this.addStylePoints(400, '040 TAKEDOWN', 'KUGWETSA 040', true);
          this.showPickupToast('combo', '040 Rover Spun Out!', 'Galimoto ya 040 Yagubuduka!', '+400');
          soundEngine.playImpact('hard');
          this.vibrate([65, 25, 80]);
        } else {
          d.stunTimer = 0.65;
          d.curSpeed *= 0.25;
          this.boosting = false;
          this.playerSpeed *= 0.38;
          if (dirPitHit) {
            const pitSide = (rightX * -ddx + rightZ * -ddz) >= 0 ? 1 : -1;
            this.playerHeading += pitSide * 0.28;
            this.wobbleTimer = Math.max(this.wobbleTimer, 1.55);
            this.setHandlingStatus('wobble', 1.6);
            this.vfx.emitSkidMark(this.playerX, this.playerY, this.playerZ, this.playerHeading, false);
            if (this.pitCalloutCooldown <= 0) {
              this.pitCalloutCooldown = 8;
              this.mercyCalloutEn = '040 Land Rover PIT maneuver — countersteer hard!';
              this.mercyCalloutNy = '040 akugundani kumbuyo — tembenuzirani mbali ina!';
              this.mercyCalloutTimer = 3.0;
            }
          } else {
            this.breakCombo();
          }
          this.applyDamage(Math.round(THREE.MathUtils.clamp(16 + relKmh * 0.14, 16, 26)));
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.6, this.playerZ, 12);
          soundEngine.playImpact('hard');
          this.vibrate(75);
        }
      }

      if (this.plateAlertActive && Math.hypot(d.x - this.playerX, d.z - this.playerZ) < 48) {
        scanningPlate = d.rig.plate;
      }
    }

    // Futuristic Police 990 & Road Traffic 040 Hover Bikes (high-speed agile pursuit & interception)
    for (let i = 0; i < this.hoverBikeActors.length; i++) {
      const hb = this.hoverBikeActors[i];
      if (!this.isHoverBikeActive(hb)) continue;
      hb.prevX = hb.x;
      hb.prevZ = hb.z;
      hb.prevHeading = hb.heading;
      if (hb.hitCooldown > 0) hb.hitCooldown = Math.max(0, hb.hitCooldown - dt);
      if (hb.stunTimer > 0) hb.stunTimer = Math.max(0, hb.stunTimer - dt);

      const distToPlayer = Math.hypot(hb.x - this.playerX, hb.z - this.playerZ);
      if (hb.faction === 'police' && distToPlayer < minPoliceDist) minPoliceDist = distToPlayer;
      if (hb.faction === 'directorate' && distToPlayer < minDirDist) minDirDist = distToPlayer;

      const assign = this.containmentAssignMap.get(`hb_${i}`);
      const engaging = Boolean(assign);
      hb.rig.blueBeaconL.emissiveIntensity = engaging ? (flash ? 3.4 : 0.45) : 1.1;
      hb.rig.blueBeaconR.emissiveIntensity = engaging ? (flash ? 0.45 : 3.4) : 1.1;
      if (hb.rig.amberBeacon) {
        hb.rig.amberBeacon.emissiveIntensity = engaging ? (flash ? 0.45 : 3.5) : 1.1;
      }

      if (assign) {
        const dx = assign.targetX - hb.x;
        const dz = assign.targetZ - hb.z;
        const distToTarget = Math.max(0.1, Math.hypot(dx, dz));
        const targetHeading = distToTarget > 5.0 ? Math.atan2(-dx, -dz) : assign.desiredHeading;
        const turnDelta = shortestAngleDelta(targetHeading, hb.heading);
        hb.heading += turnDelta * Math.min(1, dt * 7.6);
        const fastTarget = Math.min(46, assign.targetSpeed * 1.18);
        hb.curSpeed =
          hb.stunTimer > 0
            ? THREE.MathUtils.damp(hb.curSpeed, 8, 5, dt)
            : THREE.MathUtils.damp(hb.curSpeed, fastTarget, 5.4, dt);
        if (distToTarget > (onFoot ? 9.5 : 2.6)) {
          const nextHx = hb.x + -Math.sin(hb.heading) * hb.curSpeed * dt;
          const nextHz = hb.z + -Math.cos(hb.heading) * hb.curSpeed * dt;
          const hbElev = hb.rig.root.position.y || groundHeightAt(hb.x, hb.z);
          const nextHbElev = resolveGradeSeparatedSurfaceElevation(nextHx, nextHz, hbElev, groundHeightAt(nextHx, nextHz)).elevation;
          const resH = this.sweepStaticColliders(hb.x, hb.z, nextHx, nextHz, 0.72, hbElev + 0.9, nextHbElev + 0.9);
          hb.x = resH.x;
          hb.z = resH.z;
          if (resH.hit) {
            hb.curSpeed *= 0.35;
            hb.stunTimer = Math.max(hb.stunTimer, 0.45);
          }
        }
        hb.bankRoll = THREE.MathUtils.damp(hb.bankRoll, THREE.MathUtils.clamp(turnDelta * 1.15, -0.44, 0.44), 9, dt);
      } else {
        hb.curSpeed = hb.stunTimer > 0 ? THREE.MathUtils.damp(hb.curSpeed, 6, 4, dt) : THREE.MathUtils.damp(hb.curSpeed, hb.speed, 3.5, dt);
        const isXAxis = (hb.axis ?? 'z') === 'x';
        let nextAlong = (isXAxis ? hb.x : hb.z) + hb.patrolDir * hb.curSpeed * dt;
        if (nextAlong < hb.minZ) {
          hb.patrolDir = 1;
          nextAlong = hb.minZ;
        }
        if (nextAlong > hb.maxZ) {
          hb.patrolDir = -1;
          nextAlong = hb.maxZ;
        }
        const pose = this.computePatrolPose(hb.route, nextAlong, hb.patrolDir, 4.8);
        hb.x = pose.x;
        hb.z = pose.z;
        const turnD = shortestAngleDelta(pose.heading, hb.heading);
        hb.heading = pose.heading;
        hb.bankRoll = THREE.MathUtils.damp(hb.bankRoll, THREE.MathUtils.clamp(turnD * 2.0, -0.25, 0.25), 7, dt);
      }

      // Hover animation
      const hbSurfY = resolveGradeSeparatedSurfaceElevation(
        hb.x,
        hb.z,
        hb.rig.root.position.y || groundHeightAt(hb.x, hb.z),
        groundHeightAt(hb.x, hb.z),
      ).elevation;
      hb.rig.root.position.set(hb.x, hbSurfY, hb.z);
      hb.rig.root.rotation.y = hb.heading;
      hb.rig.chassisTilt.position.y = Math.sin(this.elapsed * 5.2 + hb.phase) * 0.085;
      hb.rig.chassisTilt.rotation.z = hb.bankRoll;
      const thrustScale = (engaging ? 1.45 : 0.92) + Math.sin(this.elapsed * 24 + hb.phase) * 0.08;
      for (const cone of hb.rig.thrusterCones) cone.scale.set(1, 1, thrustScale);

      // Swept Hover Bike collision with player vehicle
      const hbSeg = closestPointOnSegmentXZ(this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, hb.x, hb.z);
      if (!onFoot && !this.rocketActive && hb.hitCooldown <= 0 && Math.abs(this.playerY - hbSurfY) < 1.8 && hbSeg.distSq < 2.15 * 2.15) {
        hb.hitCooldown = 0.6;
        hb.stunTimer = 0.8;
        hb.curSpeed *= 0.35;
        const hdx = hbSeg.x - hb.x;
        const hdz = hbSeg.z - hb.z;
        const hdist = Math.max(0.1, Math.hypot(hdx, hdz));
        const hpush = (2.2 - hdist) / hdist;
        this.playerX = hbSeg.x + hdx * hpush * 0.45;
        this.playerZ = hbSeg.z + hdz * hpush * 0.45;
        hb.x -= hdx * hpush * 0.55;
        hb.z -= hdz * hpush * 0.55;
        this.playerSpeed *= 0.72;
        this.breakCombo();
        this.applyDamage(hb.faction === 'directorate' ? 14 : 10);
        this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.65, this.playerZ, 8);
        soundEngine.playImpact('hard');
        this.vibrate(45);
      }

      if (hb.faction === 'directorate' && hb.plate && this.plateAlertActive && distToPlayer < 48) {
        scanningPlate = hb.plate;
      }
    }

    // Unified On-Foot Chasers: BOTH Police 990 officers AND Road Traffic Directorate (040 MG) officers sprint after driver on foot!
    const footChaseCondition = (dirAlertActive || this.pursuitLevel > 0) && (onFoot || this.transitionKind === 'exitingCar');
    if (footChaseCondition) {
      let minFootDist = Infinity;
      let anyFootActive = false;

      const stepFootPool = <T extends { x: number; z: number; heading: number }>(
        chasers: FootChaserActor[],
        vehicles: T[],
        isUnitActive: (index: number, unit: T) => boolean,
        sprintSpeed: number,
      ) => {
        for (let vi = 0; vi < vehicles.length; vi++) {
          const cruiser = vehicles[vi];
          if (!isUnitActive(vi, cruiser)) continue;
          const cruiserDist = Math.hypot(cruiser.x - this.playerX, cruiser.z - this.playerZ);
          if (cruiserDist >= 65) continue;
          const alreadySpawned = chasers.some((f) => f.active && f.sourceIndex === vi);
          if (alreadySpawned) continue;
          const freeSlot = chasers.find((f) => !f.active);
          if (!freeSlot) break;
          freeSlot.active = true;
          freeSlot.sourceIndex = vi;
          const exitPos = findSafeExitPosition(
            cruiser.x,
            cruiser.z,
            cruiser.heading,
            1,
            2.1,
            0.42,
            this.staticColliders,
            groundHeightAt,
          );
          freeSlot.x = exitPos.x;
          freeSlot.z = exitPos.z;
          freeSlot.prevX = freeSlot.x;
          freeSlot.prevZ = freeSlot.z;
          freeSlot.heading = cruiser.heading;
          freeSlot.prevHeading = freeSlot.heading;
          freeSlot.rig.root.visible = true;
        }

        for (let i = 0; i < chasers.length; i++) {
          const fc = chasers[i];
          if (!fc.active) continue;
          anyFootActive = true;
          fc.prevX = fc.x;
          fc.prevZ = fc.z;
          fc.prevHeading = fc.heading;
          const dx = this.playerX - fc.x;
          const dz = this.playerZ - fc.z;
          const fDist = Math.max(0.1, Math.hypot(dx, dz));
          fc.heading = Math.atan2(-dx, -dz);
          if (fDist > 1.75) {
            const nextFx = fc.x + -Math.sin(fc.heading) * sprintSpeed * dt;
            const nextFz = fc.z + -Math.cos(fc.heading) * sprintSpeed * dt;
            const fcElev = fc.rig.root.position.y || groundHeightAt(fc.x, fc.z);
            const nextFcElev = resolveGradeSeparatedSurfaceElevation(nextFx, nextFz, fcElev, groundHeightAt(nextFx, nextFz)).elevation;
            const resFoot = this.sweepStaticColliders(fc.x, fc.z, nextFx, nextFz, 0.42, fcElev + 0.9, nextFcElev + 0.9);
            fc.x = resFoot.x;
            fc.z = resFoot.z;
            fc.walkPhase += dt * (sprintSpeed * 1.24);
            playCharacterClip(fc.rig, null, 0.12);
            posePlayerCharacter(fc.rig, 'walk', fc.walkPhase, 0, true);
          } else {
            if (onFoot) playCharacterClip(fc.rig, 'arrest', 0.14);
            posePlayerCharacter(fc.rig, 'stand', this.elapsed * 2, 0, false);
          }
          const fcSurfY = resolveGradeSeparatedSurfaceElevation(
            fc.x,
            fc.z,
            fc.rig.root.position.y || groundHeightAt(fc.x, fc.z),
            groundHeightAt(fc.x, fc.z),
          ).elevation;
          fc.rig.root.position.set(fc.x, fcSurfY, fc.z);
          fc.rig.root.rotation.set(0, fc.heading, 0);
          if (fDist < minFootDist) minFootDist = fDist;
        }
      };

      stepFootPool(this.policeFootChasers, this.policeActors, (i, p) => this.isPoliceActive(i, p), 8.4);
      stepFootPool(this.directorateFootChasers, this.directorateActors, (i, d) => this.isDirectorateActive(i, d), 9.2);
      this.footChaseSirenActive = anyFootActive || dirAlertActive;

      const nearestFallback = Math.min(minPoliceDist, minDirDist);
      this.officerOnFootDistM = minFootDist < Infinity ? Math.round(minFootDist) : Math.round(nearestFallback);

      if (minFootDist <= 4.8 && onFoot) {
        this.onFootCaptureTimer = Math.min(1.6, this.onFootCaptureTimer + dt);
        this.captureZoneRing.visible = true;
        this.captureZoneRing.position.set(this.playerX, this.playerY + 0.14, this.playerZ);
        const ringScale = 0.72 + (this.onFootCaptureTimer / 1.6) * 0.45;
        this.captureZoneRing.scale.set(ringScale, ringScale, 1);
        this.captureSoundAccum += dt;
        if (this.captureSoundAccum >= 0.48) {
          this.captureSoundAccum = 0;
          soundEngine.playCaptureAttempt();
        }
        if (this.onFootCaptureTimer >= 1.6) {
          this.onFootCaptureTimer = 0;
          this.captureZoneRing.visible = false;
          this.endRunWithResult('captured');
          return;
        }
      } else {
        if (minFootDist > 5.5) {
          this.onFootCaptureTimer = Math.max(0, this.onFootCaptureTimer - dt * 0.9);
        }
        if (this.onFootCaptureTimer <= 0.02) {
          this.captureZoneRing.visible = false;
        }
      }
    } else {
      this.footChaseSirenActive = false;
      this.officerOnFootDistM = null;
      this.onFootCaptureTimer = 0;
      this.captureZoneRing.visible = false;
      for (const fc of this.policeFootChasers) {
        fc.active = false;
        fc.sourceIndex = undefined;
        fc.rig.root.visible = false;
      }
      for (const fc of this.directorateFootChasers) {
        fc.active = false;
        fc.sourceIndex = undefined;
        fc.rig.root.visible = false;
      }
    }

    if (this.pursuitLevel > 0) {
      this.pursuitTimer += dt;
      this.inCanopyCover = isPositionUnderCanopy(this.playerX, this.playerZ);
      this.heliSpotterActive = this.pursuitLevel >= 2 || (this.hardMode && this.pursuitLevel >= 1);

      // SpikeLayer pursuit unit (unit 1) deploys a spike strip ahead when chasing closely
      if (this.pursuitLevel >= 2 && !onFoot && this.activePoliceLimit >= 2) {
        this.spikeCooldown = Math.max(0, this.spikeCooldown - dt);
        if (this.spikeCooldown <= 0) {
          const freeStrip = this.spikeStrips.find((s) => !s.active);
          if (freeStrip) {
            const kachingweDelay = this.storyChoices.includes('share_page') && this.careerLevel === 4 ? 5 : 0;
            this.spikeCooldown = (this.hardMode ? 12 : 17) + kachingweDelay;
            const sz = THREE.MathUtils.clamp(this.playerZ - 54, -330, 340);
            const sx = roadCenterX(sz) - 3.2;
            if (!isPointInsideAnyTunnel(sx, sz, 22)) {
              freeStrip.x = sx;
              freeStrip.z = sz;
              freeStrip.ttl = 14;
              freeStrip.dodged = false;
              freeStrip.active = true;
              freeStrip.mesh.position.set(sx, groundHeightAt(sx, sz) + 0.04, sz);
              freeStrip.mesh.rotation.y = roadTangentAngle(sz);
              freeStrip.mesh.visible = true;
              this.setAlertReason('Police deployed a spike strip ahead on the left lane!', 3.8);
            }
          }
        }
      }

      if (this.pursuitLevel === 1 && this.pursuitTimer > 13) {
        this.pursuitLevel = 2;
        this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'M1 Corridor');
        if (!this.roadblockActive && this.activePoliceLimit >= 2) {
          const lvl = this.gameMode === 'career' ? LEVEL_DEFS[this.careerLevel] : LEVEL_DEFS[5];
          this.spawnRoadblockAhead(lvl.checkpoint?.z ?? null);
        }
        this.emitRadio(
          'MPS 990 Dispatch',
          'Backup units & Heli Spotter dispatched ahead on M1! Duck under tree canopies to lose sight faster.',
          'Apolisi 990 ena ndi helikopita akubwera! Bisalani pansi pa mitengo!',
          'alert',
        );
      } else if (this.pursuitLevel === 2 && this.pursuitTimer > 28) {
        this.escalateToLevel3();
      }

      if (this.pursuitLevel === 3 && !onFoot) {
        this.incomingShotTimer -= dt;
        if (this.incomingShotTimer <= 1.8 && this.incomingShotTimer > 0) {
          this.incomingFireWarning = true;
          this.shotWarningMesh.visible = true;
          this.shotWarningMesh.position.set(this.playerX, this.playerY + 0.15, this.playerZ);
        } else if (this.incomingShotTimer <= 0) {
          this.incomingFireWarning = false;
          this.shotWarningMesh.visible = false;
          this.incomingShotTimer = this.assistSettings.slowerHazards ? 6.0 : 4.5;
          soundEngine.playChime('shot');
          const dodging = Math.abs(this.playerRoll) > 0.04 || Math.abs(this.playerSpeed) > 27;
          if (!dodging && minPoliceDist < 95) this.applyDamage(16);
        }
      } else {
        this.incomingFireWarning = false;
        this.shotWarningMesh.visible = false;
      }

      const canopyFactor = this.inCanopyCover || spotterCoverNow ? 2.2 : 1.0;
      const routeSightlineMod = getRouteSightlineModifier(this.playerX, this.playerZ);
      const disguiseDecayBoost = this.evidenceConf.overall < RECOGNITION_THRESHOLD ? 1.35 : 1.0;
      const stealthCooldownMult = this.getUpgradeMultipliers().stealthCooldownMult;
      if (this.spotlightLocked && !this.inCanopyCover && !spotterCoverNow) {
        this.pursuitEscapeProgress = Math.max(0, this.pursuitEscapeProgress - dt * 0.22);
        if (this.spotlightAlertCooldown <= 0) {
          this.spotlightAlertCooldown = 12;
          this.setAlertReason('Chopper searchlight lock! Duck under trees or an overpass to break sight!', 3.6);
        }
      } else if (!onFoot && (minPoliceDist > 105 || ((this.inCanopyCover || spotterCoverNow) && minPoliceDist > 52))) {
        this.pursuitEscapeProgress = Math.min(
          1,
          this.pursuitEscapeProgress + (dt * canopyFactor * routeSightlineMod * disguiseDecayBoost * stealthCooldownMult) / 6.0,
        );
        if (this.pursuitEscapeProgress >= 1) {
          if (this.inCanopyCover) this.runCanopyBreakCount++;
          this.notorietyScore += 25;
          const habit = inferEscapeHabit(this.playerX, this.playerZ, this.usedVehicleSwapInRun);
          recordEscapeHabit(this.adaptiveDiff, habit);
          this.evadedBannerTimer = 3.5;
          this.awarenessState = 'evaded';
          this.pursuitLevel = 0;
          this.addStylePoints(500, 'PURSUIT SHAKEN', 'APOLISI ATHAWIDWA', true);
          this.bankStylePoints('EVASION');
          this.heliSpotterActive = false;
          this.inCanopyCover = false;
          this.pursuitEscapeProgress = 0;
          this.activeSpeedingIncidentId = null;
          this.incomingFireWarning = false;
          this.shotWarningMesh.visible = false;
          if (this.plateRecorded && this.activeDirectorateLimit > 0) {
            this.plateAlertActive = true;
            this.plateAlertRemainingSec = 32;
            if (this.tutorialStep === 2) this.tutorialStep = 3;
            this.emitRadio(
              'Road Traffic Directorate',
              'Number-Plate Alert! ROAD TRAFFIC PATROL sedans (040 MG 001–003) are scanning M1 & Hillside roads.',
              'Chenjezo la nambala! Galimoto za ROAD TRAFFIC PATROL (040 MG 001–003) zikufufuza msewu.',
              'warning',
            );
          }
        }
      } else {
        this.pursuitEscapeProgress = Math.max(0, this.pursuitEscapeProgress - dt * 0.25);
      }
    } else {
      this.heliSpotterActive = false;
      this.inCanopyCover = isPositionUnderCanopy(this.playerX, this.playerZ);
    }

    // Directorate scanning countdown handled above in unified patrol/pursuit loop

    if (this.plateAlertActive) {
      if (scanningPlate) {
        this.directorateScanningPlate = scanningPlate;
        this.directorateScanTimer += dt;
        if (this.directorateScanTimer >= 2.6) {
          this.directorateScanTimer = 0;
          this.directorateScanningPlate = null;
          this.plateAlertActive = false;
          this.pursuitLevel = 2;
          this.pursuitTimer = 14;
          if (this.policeActors.length > 0) {
            const pIdx = this.policeActors.findIndex((p, idx) => this.isPoliceActive(idx, p));
            const targetIdx = pIdx >= 0 ? pIdx : 0;
            this.policeActors[targetIdx].active = true;
            this.policeActors[targetIdx].rig.root.visible = true;
            this.policeActors[targetIdx].z = this.playerZ + 115;
            this.policeActors[targetIdx].prevZ = this.policeActors[targetIdx].z;
          }
          soundEngine.playChime('warning');
          this.emitRadio(
            `Road Traffic Patrol ${scanningPlate}`,
            `Plate confirmed by ${scanningPlate}! Dispatching 990 Rapid Response backup!`,
            `Nambala yatsimikiziridwa ndi ${scanningPlate}! Apolisi 990 akubwera!`,
            'alert',
          );
        }
      } else {
        this.directorateScanningPlate = null;
        this.directorateScanTimer = Math.max(0, this.directorateScanTimer - dt * 1.4);
      }

      this.plateAlertRemainingSec -= dt;
      if (this.plateAlertRemainingSec <= 0) {
        this.plateAlertActive = false;
        this.plateAlertRemainingSec = 0;
        this.directorateScanTimer = 0;
        this.directorateScanningPlate = null;
        this.activeSpeedingIncidentId = null;
        soundEngine.playChime('success');
        this.callbacks.onPlateAlertCleared();
        this.emitRadio(
          'Road Traffic Directorate',
          'Number-Plate Alert cleared! Road Traffic Patrol units standing down.',
          'Chenjezo la nambala lachotsedwa!',
          'info',
        );
      }
    }
  }

  private resolveIncomingAirHit(): void {
    if (this.flightShieldActive) {
      this.flightShieldActive = false;
      this.flightShieldState = 'used';
      this.shieldAbsorbedAirHit = true;
      this.flightRingStreak = 0;
      this.dornierRig.shieldBubble.visible = false;
      soundEngine.playShieldBreak();
      this.emitRadio(
        'Shield Used',
        'Arcade Shield absorbed the hit! Airframe intact — fly cleanly to landing!',
        'Chishango chinateteza ndege! Pitirizani kufika bwino!',
        'info',
      );
      return;
    }

    this.tookAirFireHit = true;
    this.enemyAirHitCount++;
    this.unshieldedAirHits++;
    this.flightRingStreak = 0;
    const airArmor = this.getUpgradeMultipliers().airArmorMult;
    this.applyDamage(Math.round(35 / airArmor));
    if (!this.paused) {
      soundEngine.triggerWarningDuck();
      const tier = this.getAircraftDamageTier();
      this.emitRadio(
        'Airframe Damage',
        tier === 'heavy'
          ? 'HEAVY DAMAGE — LAND SOON! Controls sluggish — touch down on Lakeside or Highland strip!'
          : 'LIGHT DAMAGE — Handling slightly reduced! Dodge incoming fire & land safely!',
        tier === 'heavy'
          ? 'NDEGE YAONONGEKA KWAMBIRI — TERANI TSOPANO!'
          : 'Ndege yakhudzidwa pang’ono — pewani ndikuterera bwino!',
        'alert',
      );
    }
  }

  private stepMilitaryPursuit(dt: number): void {
    if (!this.militaryPursuitActive || !this.gunshipActive) return;

    this.prevGunshipX = this.gunshipX;
    this.prevGunshipY = this.gunshipY;
    this.prevGunshipZ = this.gunshipZ;
    this.prevGunshipHeading = this.gunshipHeading;

    const dx = this.playerX - this.gunshipX;
    const dz = this.playerZ - this.gunshipZ;
    const dist = Math.max(0.1, Math.hypot(dx, dz));
    const desiredHeading = Math.atan2(-dx, -dz);
    this.gunshipHeading = desiredHeading;

    const gunshipSpeed = 30;
    if (dist > 34) {
      this.gunshipX += (dx / dist) * gunshipSpeed * dt;
      this.gunshipZ += (dz / dist) * gunshipSpeed * dt;
    }
    this.gunshipY = THREE.MathUtils.damp(this.gunshipY, Math.max(24, this.playerY + 10), 2.5, dt);
    this.gunshipRig.root.position.set(this.gunshipX, this.gunshipY, this.gunshipZ);
    this.gunshipRig.root.rotation.y = desiredHeading;
    this.gunshipRig.mainRotor.rotation.y += dt * 24;
    this.gunshipRig.tailRotor.rotation.x += dt * 32;

    if (!this.dornierEscapeMode) {
      const overRidgeOrLake = this.playerX < -95 || this.playerX > 110;
      const lowTerrainCover = this.playerY < 16 && dist > 95;
      if (dist > 145 || (overRidgeOrLake && dist > 85) || lowTerrainCover) {
        this.militaryEscapeProgress = Math.min(1, this.militaryEscapeProgress + dt / 9.0);
        if (this.militaryEscapeProgress >= 1) {
          this.militaryPursuitActive = false;
          this.militaryEscapedReadyToLand = true;
          this.gunshipActive = false;
          this.gunshipRig.root.visible = false;
          this.incomingFireWarning = false;
          this.shotWarningMesh.visible = false;
          soundEngine.playChime('success');
          this.emitRadio(
            'MDF Air Defence',
            'Radar contact lost! Touch down at any green ELZ or Chisamba Pad.',
            'Tinakusowani pa radar! Terani pa ELZ obiriwara.',
            'info',
          );
        }
      } else {
        this.militaryEscapeProgress = Math.max(0, this.militaryEscapeProgress - dt * 0.18);
      }

      this.incomingShotTimer -= dt;
      if (this.incomingShotTimer <= 1.9 && this.incomingShotTimer > 0 && dist < 160) {
        this.incomingFireWarning = true;
        this.shotWarningMesh.visible = true;
        this.shotWarningMesh.position.set(this.playerX, Math.max(0.2, this.playerY - 1.2), this.playerZ);
      } else if (this.incomingShotTimer <= 0) {
        this.incomingFireWarning = false;
        this.shotWarningMesh.visible = false;
        this.incomingShotTimer = 4.6;
        if (dist < 160) {
          soundEngine.playChime('shot');
          const evading = Math.abs(this.playerRoll) > 0.14 || Math.abs(this.playerVertVel) > 5.5;
          if (!evading) {
            this.tookAirFireHit = true;
            this.enemyAirHitCount++;
            this.applyDamage(35);
          }
        }
      }
      return;
    }

    // Dornier Escape: Spaced Machine-Gun Bursts & Surface-to-Air Missile Zones, suppressed on final approach to either strip!
    const distLakeside = Math.hypot(this.playerX - LANDING_SITES.lakeside.x, this.playerZ - LANDING_SITES.lakeside.z);
    const distHighland = Math.hypot(this.playerX - LANDING_SITES.highland.x, this.playerZ - LANDING_SITES.highland.z);
    const distToNearestStrip = Math.min(distLakeside, distHighland);
    const agl = Math.max(0, this.playerY - groundHeightAt(this.playerX, this.playerZ));
    const onFinalApproach = distToNearestStrip < 195 && agl < 42;
    this.airborneAttackSuppressed = onFinalApproach;

    if (onFinalApproach) {
      this.mgBurstWarning = false;
      this.samWarningActive = false;
      this.samCountdownSec = 0;
      this.samDangerX = null;
      this.samDangerZ = null;
      this.incomingFireWarning = false;
      this.shotWarningMesh.visible = false;
      this.samDangerMesh.visible = false;
      return;
    }

    const hazardScale = this.assistSettings.slowerHazards ? 1.35 : 1.0;
    this.airAttackTimer -= dt;
    if (this.airAttackPhase === 'cooldown') {
      if (this.airAttackTimer <= 0) {
        if (this.airAttackAlternator % 2 === 0) {
          this.airAttackPhase = 'mgWarn';
          this.airAttackTimer = 2.1 * hazardScale;
          this.mgBurstWarning = true;
          this.incomingFireWarning = true;
          soundEngine.playMgWarning();
        } else {
          this.airAttackPhase = 'samWarn';
          this.airAttackTimer = 3.4 * hazardScale;
          this.samWarningActive = true;
          this.samCountdownSec = 3.4 * hazardScale;
          this.samTickSecondLast = 6;
          const leadX = THREE.MathUtils.clamp(this.playerX - Math.sin(this.playerHeading) * 30, WORLD_BOUNDS.minX + 35, WORLD_BOUNDS.maxX - 35);
          const leadZ = THREE.MathUtils.clamp(this.playerZ - Math.cos(this.playerHeading) * 30, WORLD_BOUNDS.minZ + 35, WORLD_BOUNDS.maxZ - 35);
          this.samDangerX = leadX;
          this.samDangerZ = leadZ;
          this.samDangerMesh.position.set(leadX, Math.max(0, groundHeightAt(leadX, leadZ)), leadZ);
          this.samDangerMesh.visible = true;
        }
        this.airAttackAlternator++;
      }
    } else if (this.airAttackPhase === 'mgWarn') {
      this.shotWarningMesh.visible = true;
      this.shotWarningMesh.position.set(this.playerX, Math.max(0.2, this.playerY - 1.2), this.playerZ);
      if (this.airAttackTimer <= 0) {
        this.mgBurstWarning = false;
        this.incomingFireWarning = false;
        this.shotWarningMesh.visible = false;
        this.airAttackPhase = 'cooldown';
        this.airAttackTimer = 4.6 * hazardScale;
        soundEngine.playChime('shot');
        const evading = Math.abs(this.playerRoll) > 0.14 || Math.abs(this.playerVertVel) > 4.6;
        if (!evading) {
          this.resolveIncomingAirHit();
        }
      }
    } else if (this.airAttackPhase === 'samWarn') {
      this.samCountdownSec = Math.max(0, this.airAttackTimer);
      const ceilSec = Math.ceil(this.samCountdownSec);
      if (ceilSec < this.samTickSecondLast && ceilSec > 0) {
        this.samTickSecondLast = ceilSec;
        soundEngine.playSamLockTick(this.samCountdownSec);
      }
      if (this.airAttackTimer <= 0) {
        const hitX = this.samDangerX ?? this.playerX;
        const hitZ = this.samDangerZ ?? this.playerZ;
        const samHitRadius =
          this.getUpgradeMultipliers().samMarginBonusSec > 0
            ? this.samDangerRadius * 0.75
            : this.samDangerRadius;
        const inZone =
          Math.hypot(this.playerX - hitX, this.playerZ - hitZ) <= samHitRadius &&
          this.playerY < groundHeightAt(hitX, hitZ) + 65;

        this.samWarningActive = false;
        this.samCountdownSec = 0;
        this.samDangerX = null;
        this.samDangerZ = null;
        this.samDangerMesh.visible = false;
        this.airAttackPhase = 'cooldown';
        this.airAttackTimer = 4.8 * hazardScale;
        soundEngine.playSamLaunch();
        if (inZone) {
          this.resolveIncomingAirHit();
        } else {
          this.runSamDodgeCount++;
          this.addStylePoints(400, 'SAM EVADED', 'MZINGA WAPEWEDWA', true);
          this.emitRadio(
            'SAM Evaded',
            'Missile detonated clear of your wing! Stay agile on approach.',
            'Mwathawa mzinga wa SAM! Pitirizani kuyendetsa bwino.',
            'info',
          );
        }
      }
    }
  }

  private stepSkyRings(dt: number): void {
    const lowEnoughToLand = this.playerY <= groundHeightAt(this.playerX, this.playerZ) + 2.6;
    const isFixed = isAirVehicleMode(this.vehicleMode) && isFixedWingKind(this.vehicleMode);
    const slowEnoughToLand = Math.abs(this.playerSpeed) < (isFixed ? 24 : 12);

    if (this.militaryEscapedReadyToLand && !this.dornierEscapeMode && lowEnoughToLand && slowEnoughToLand) {
      const onPad = LANDMARKS.elzPads.some(
        (pad) => Math.hypot(this.playerX - pad.x, this.playerZ - pad.z) <= pad.radius + 6,
      );
      if (onPad) {
        this.militaryEscapedReadyToLand = false;
        this.paused = true;
        soundEngine.silenceContinuous();
        soundEngine.playChime('success');

        const repeatCapFactor = Math.max(0.4, 1 - this.airEscapeCount * 0.2);
        const baseReward = 45000;
        const cleanLandingBonus = Math.round(15000 * (this.cleanBonusMultiplier - 0.5));
        const lowDamageBonus = this.playerHealth >= 80 ? 15000 : this.playerHealth >= 50 ? 7500 : 0;
        const styleFinal = this.finalizeRunStyleBonus();
        const totalCashReward =
          Math.round((baseReward + cleanLandingBonus + lowDamageBonus) * repeatCapFactor) + styleFinal.styleCashBonus;
        this.airEscapeCount++;
        this.cash += totalCashReward;

        this.callbacks.onAirEscapeVictory({
          baseReward,
          cleanLandingBonus,
          lowDamageBonus,
          repeatCapFactor,
          totalCashReward,
          damageTaken: 100 - this.playerHealth,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      enemyHits: this.enemyAirHitCount,
      offenceCount: this.offences.length,
          styleScore: styleFinal.styleScore,
          styleCashBonus: styleFinal.styleCashBonus,
          nearMissCount: styleFinal.nearMissCount,
        });
        return;
      }
    }

    if (this.skyRings.length > 0) {
      if (this.extendedPlayActive) {
        this.extendedPlayTimeSec -= dt;
        if (this.extendedPlayTimeSec <= 0) {
          this.extendedPlayActive = false;
          this.clearSkyRings();
          return;
        }
      }

      let remaining = 0;
      for (const r of this.skyRings) {
        if (r.collected) continue;
        r.mesh.rotation.y += dt * 1.6;
        const ringSeg = closestPointOnSegment3D(
          this.prevPlayerX,
          this.prevPlayerY,
          this.prevPlayerZ,
          this.playerX,
          this.playerY,
          this.playerZ,
          r.x,
          r.y,
          r.z,
        );
        if (ringSeg.distSq < 16.0 * 16.0) {
          r.collected = true;
          r.mesh.visible = false;
          if (r.labelSprite) r.labelSprite.visible = false;
          const skyRingCredit = this.creditWallet.collectRing(this.getEconomyClockMs());
          this.cash += skyRingCredit;
          if (this.creditWallet.totalRings % DEFAULT_ECONOMY_CONFIG.rings.milestoneEvery === 0) {
            this.emitRadio(
              'Ring Milestone',
              `${this.creditWallet.totalRings} rings collected! +MK ${DEFAULT_ECONOMY_CONFIG.rings.milestoneBonus} milestone bonus!`,
              `Zingwe ${this.creditWallet.totalRings}! +MK ${DEFAULT_ECONOMY_CONFIG.rings.milestoneBonus}!`,
              'info',
            );
          }
          if (this.dornierEscapeMode && r.isShieldRoute && r.order) {
            if (this.flightShieldState === 'none') {
              if (r.order === this.flightRingStreak + 1) {
                this.flightRingStreak++;
                if (this.flightRingStreak >= 3) {
                  this.flightShieldActive = true;
                  this.flightShieldState = 'ready';
                  this.dornierRig.shieldBubble.visible = true;
                  soundEngine.playShieldGain();
                  this.emitRadio(
                    'Shield Ready',
                    'Rings 1 -> 2 -> 3 cleared in order! Shield Ready — absorbs 1 incoming enemy hit!',
                    'Mizinga 1 -> 2 -> 3 mwandandanda! Chishango chakonzeka!',
                    'info',
                  );
                } else {
                  soundEngine.playChime('success');
                  this.emitRadio(
                    'Shield Route',
                    `Shield Ring ${r.order}/3 cleared! Next target: Ring ${r.order + 1}.`,
                    `Mzinga ${r.order}/3 wadutsa! Pitani ku ${r.order + 1}.`,
                    'info',
                  );
                }
              } else {
                this.flightRingStreak = 0;
                soundEngine.playRingMiss();
                this.emitRadio(
                  'Shield Route',
                  `Collected Ring ${r.order} out of sequence — collect 1 -> 2 -> 3 strictly in order for Shield Ready!`,
                  `Mwadutsa ${r.order} mosalondola — tengani 1 -> 2 -> 3 motsatizana!`,
                  'warning',
                );
              }
            } else {
              soundEngine.playChime('success');
            }
          } else {
            soundEngine.playChime('success');
          }
        } else {
          remaining++;
        }
      }

      if (remaining === 0 && this.flightLessonActive) {
        if (
          lowEnoughToLand &&
          slowEnoughToLand &&
          Math.hypot(this.playerX - LANDMARKS.gazellePad.x, this.playerZ - LANDMARKS.gazellePad.z) < 22
        ) {
          this.clearSkyRings();
          this.flightLessonActive = false;
          this.activeAirMission = 'none';
          this.tutorialStep = 0;
          const bonus = 25000;
          this.cash += bonus;
          soundEngine.playChime('success');
          this.callbacks.onFlightLessonComplete(bonus);
          this.emitRadio(
            'Chisamba Tower',
            'Gazelle training flight & helipad landing complete! +MK 25,000 awarded.',
            'Phunziro la Gazelle ndi kutera pa helipad zatha bwino! +MK 25,000.',
            'info',
          );
        }
      } else if (remaining === 0 && this.activeAirMission === 'pumaSupply') {
        const atValidPumaPad = LANDMARKS.elzPads.some(
          (pad) =>
            (pad.id === 'pumaPad' || pad.id === 'lakeshore' || pad.id === 'ridge') &&
            Math.hypot(this.playerX - pad.x, this.playerZ - pad.z) <= pad.radius + 8,
        );
        if (lowEnoughToLand && slowEnoughToLand && atValidPumaPad) {
          const deliveredKg = this.flightStates.puma.cargoLoadKg;
          this.flightStates.puma.cargoLoadKg = 0;
          this.pumaRig.cargoCrateGroup.visible = false;
          this.clearSkyRings();
          this.activeAirMission = 'none';
          const bonus = deliveredKg > 0 ? 35000 : 22000;
          this.cash += bonus;
          soundEngine.playChime('success');
          this.callbacks.onAirMissionComplete('Puma Supply Lift', bonus);
          this.emitRadio(
            'Chisamba Ops',
            deliveredKg > 0
              ? `Puma Supply Lift complete — ${deliveredKg.toLocaleString()} kg delivered to ELZ! +MK 35,000.`
              : 'Puma landing on ELZ complete! +MK 22,000.',
            'Katundu wa Puma wafika bwino pa ELZ!',
            'info',
          );
        }
      } else if (remaining === 0 && this.extendedPlayActive) {
        this.clearSkyRings();
        this.extendedPlayActive = false;
        const bonus = 35000;
        this.cash += bonus;
        soundEngine.playChime('success');
        this.callbacks.onExtendedPlayComplete(bonus);
      }
    }
  }

  private stepJobs(dt: number): void {
    if (this.gameMode === 'career' && this.playerRole === 'driver') {
      if (this.careerLevel === 1 || this.careerLevel === 5) return;
    }

    if (!this.activeJob && (this.vehicleMode === 'car' || this.vehicleMode === 'truck')) {
      const d = Math.hypot(this.playerX - LANDMARKS.marketDepot.x, this.playerZ - LANDMARKS.marketDepot.z);
      if (d < 5.5) this.startNextDrivingJob();
      return;
    }

    if (!this.activeJob) return;

    this.jobTimeRemainingSec -= dt;
    if (this.jobTimeRemainingSec <= 0) {
      this.emitRadio(
        'Malawi Dispatch',
        'Delivery timer expired. Return to Capital Market to restart mission.',
        'Nthawi yatha. Bwererani ku Msika kuti muyambirenso.',
        'warning',
      );
      this.activeJob = null;
      this.jobStopIndex = 0;
      this.jobBeacon.position.set(LANDMARKS.marketDepot.x, 0, LANDMARKS.marketDepot.z);
      return;
    }

    const stop = this.activeJob.stops[this.jobStopIndex];
    const d = Math.hypot(this.playerX - stop.x, this.playerZ - stop.z);
    if (d < 11.5 && Math.abs(this.playerSpeed) < 22) {
      if (this.jobStopIndex < this.activeJob.stops.length - 1) {
        this.jobStopIndex++;
        const nextStop = this.activeJob.stops[this.jobStopIndex];
        this.jobBeacon.position.set(nextStop.x, groundHeightAt(nextStop.x, nextStop.z), nextStop.z);
        soundEngine.playChime('radio');
        this.emitRadio(
          'Malawi Dispatch',
          `Checkpoint reached! Head to ${nextStop.label}.`,
          `Mwafika! Pitani ku ${nextStop.label}.`,
          'info',
        );
      } else {
        const finished = this.activeJob;
        const truckBonus = this.vehicleMode === 'truck' && finished.preferHeavyTruck ? 1.25 : 1.0;
        const cargoFactor = this.cargoIntegrity / 100;
        const payout = Math.round(finished.basePay * this.cleanBonusMultiplier * truckBonus * cargoFactor);
        this.cash += payout;
        this.activeJob = null;
        this.jobStopIndex = 0;
        this.jobBeacon.visible = false;
        this.showPickupToast('cash', 'Contract Paid', 'Malipiro', `+MK ${payout.toLocaleString()}`);
        soundEngine.playChime('success');
        this.callbacks.onJobCompleted(finished, payout, this.cleanBonusMultiplier);

        if (finished.id === 'mission_runway_escape') {
          this.emitRadio(
            'Chisamba Airstrip',
            'At Chisamba Apron! Slow to a stop, press [E] to exit your car, sprint to the Dornier 228 & press [E] to board!',
            'Mwafika ku Chisamba! Imikani galimoto, dinikizani [E] kutuluka ndikukwera Dornier 228!',
            'info',
          );
          if (this.tutorialStep > 0) this.tutorialStep = 3;
        } else {
          this.emitRadio(
            'Malawi Dispatch',
            `${finished.titleEn} complete! Earned MK ${payout.toLocaleString()}.`,
            `${finished.titleNy} yatha! Mwalandira MK ${payout.toLocaleString()}.`,
            'info',
          );
        }
      }
    }
  }

  private stepCareerLevelCheckpoint(): void {
    if (this.gameMode !== 'career' || this.careerLevel >= 5 || this.paused) return;
    if (this.careerLevel === 1) return;
    const lvl = LEVEL_DEFS[this.careerLevel];
    if (!lvl.checkpoint) return;

    // Chapter 4 clears strictly by exiting on foot and boarding the Dornier 228 cleanly
    if (this.careerLevel === 4) {
      const dApron = Math.hypot(this.playerX - lvl.checkpoint.x, this.playerZ - lvl.checkpoint.z);
      if (dApron <= 45 && !this.ch4BoardingHintSent && (this.vehicleMode === 'car' || this.vehicleMode === 'truck')) {
        this.ch4BoardingHintSent = true;
        this.emitRadio(
          'Chisamba Air Tower',
          'At Chisamba Dornier Apron! Slow down, press [E] to exit car, and board the Dornier 228 [E] with zero pursuit!',
          'Mwafika ku Chisamba Apron! Imikani galimoto, tulukani [E], ndikukwera Dornier 228 [E]!',
          'info',
        );
      }
      return;
    }

    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') return;

    const d = Math.hypot(this.playerX - lvl.checkpoint.x, this.playerZ - lvl.checkpoint.z);
    if (d > lvl.checkpoint.radius) return;

    if (this.pursuitLevel > 0 || this.plateAlertActive) {
      if (this.levelCheckpointWarnCooldown <= 0) {
        this.levelCheckpointWarnCooldown = 3.5;
        soundEngine.playChime('warning');
        this.emitRadio(
          lvl.titleEn,
          'Clear active pursuit / plate alert before crossing the level checkpoint!',
          'Thawani apolisi / chenjezo la nambala musanadutse chipata!',
          'warning',
        );
      }
      return;
    }

    if (this.careerLevel === 2) {
      this.receiptSubmitted = true;
      this.duplicateConfirmed = true;
    } else if (this.careerLevel === 3) {
      this.witnessRendezvousConfirmed = true;
    }

    const evidenceOk =
      this.hasDeliveryReceipt &&
      this.hasLedger &&
      (this.careerLevel < 2 || (this.receiptSubmitted && this.duplicateConfirmed)) &&
      (this.careerLevel < 3 || this.witnessRendezvousConfirmed);
    this.completeCareerChapter(this.careerLevel, evidenceOk);
  }

  private completeCareerChapter(level: CareerLevelId, evidenceVerified: boolean): void {
    const lvl = LEVEL_DEFS[level];
    this.escapeStage = 'completed';
    this.paused = true;
    this.anprScanOverlayTimer = 0;
    this.anprScanOverlayPayload = null;
    soundEngine.silenceContinuous();
    soundEngine.playChime('success');

    const baseReward = lvl.baseReward;
    const lowDamageBonus = this.playerHealth >= 75 ? 10000 : 0;
    const ringBonus = this.collectedRingIds.size * 500;
    const styleFinal = this.finalizeRunStyleBonus();
    const totalCashReward = baseReward + lowDamageBonus + ringBonus + styleFinal.styleCashBonus;
    this.cash += totalCashReward;

    const summary: AirEscapeSummary = {
      runId: this.runSessionId,
      baseReward,
      cleanLandingBonus: ringBonus,
      lowDamageBonus,
      completedLevel: level,
      levelTitleEn: lvl.titleEn,
      levelTitleNy: lvl.titleNy,
      repeatCapFactor: 1,
      totalCashReward,
      damageTaken: 100 - this.playerHealth,
      vehicleConditionPct: Math.round(this.playerHealth),
      vehicleComponents: { ...this.vehicleDamage },
      enemyHits: this.enemyAirHitCount,
      offenceCount: this.offences.length,
      evidenceVerified,
      styleScore: styleFinal.styleScore,
      styleCashBonus: styleFinal.styleCashBonus,
      nearMissCount: styleFinal.nearMissCount,
      pursuitsTriggeredCount: this.runPursuitCount,
      peacefulRun: this.runPursuitCount === 0 && this.offences.length === 0,
      notoriety: this.notorietyScore,
      kachingweTrust: this.kachingweTrust,
      joeTrust: this.joeTrust,
    };

    if (this.gameMode === 'career') {
      const ch = CAMPAIGN_CHAPTERS[level];
      if (!this.triggeredStoryBeats.has(ch.outroBeat.id)) {
        this.triggeredStoryBeats.add(ch.outroBeat.id);
        this.callbacks.onStoryTrigger?.(ch.outroBeat);
      }
    }
    this.emitRunMetricsSnapshot(true);
    this.callbacks.onAirEscapeVictory(summary);
  }

  private stepCampaignFeatures(dt: number): void {
    if (this.paused || !this.running) return;
    this.runElapsedSec += dt;
    const speedKmh = Math.abs(this.playerSpeed) * 3.6;
    if (speedKmh > this.runMaxSpeedKmh) this.runMaxSpeedKmh = speedKmh;

    if (this.alertReasonTimer > 0) {
      this.alertReasonTimer = Math.max(0, this.alertReasonTimer - dt);
      if (this.alertReasonTimer <= 0) this.alertReasonBanner = null;
    }
    if (this.setPieceBannerTimer > 0) {
      this.setPieceBannerTimer = Math.max(0, this.setPieceBannerTimer - dt);
      if (this.setPieceBannerTimer <= 0) this.setPieceBanner = null;
    }
    if (this.anprScanOverlayTimer > 0) {
      this.anprScanOverlayTimer = Math.max(0, this.anprScanOverlayTimer - dt);
      if (this.anprScanOverlayTimer <= 0) {
        this.anprScanOverlayPayload = null;
      } else if (this.anprScanOverlayPayload) {
        this.anprScanOverlayPayload = {
          ...this.anprScanOverlayPayload,
          remainingSec: Number(this.anprScanOverlayTimer.toFixed(1)),
        };
      }
    }

    // Chapter 1 · The Duplicate 5-beat mission loop
    if (this.gameMode === 'career' && this.careerLevel === 1 && this.playerRole === 'driver') {
      const ch1Res = evaluateCh1Beat({
        currentBeat: this.ch1Beat,
        currentRoute: this.ch1RouteChoice,
        playerX: this.playerX,
        playerZ: this.playerZ,
        inVehicle: this.vehicleMode === 'car' || this.vehicleMode === 'truck',
        onFoot: this.vehicleMode === 'onFoot',
        hasEvidence: this.hasDeliveryReceipt,
        pursuitLevel: this.pursuitLevel,
      });
      this.ch1Beat = ch1Res.beat;
      this.ch1RouteChoice = ch1Res.routeChoice;

      if (this.ch1Beat === 'leaveGarage') {
        this.jobBeacon.visible = true;
        this.jobBeacon.position.set(
          DRIVER_HOME.carBay.x,
          groundHeightAt(DRIVER_HOME.carBay.x, DRIVER_HOME.carBay.z),
          DRIVER_HOME.carBay.z,
        );
      } else if (this.ch1Beat === 'passScanner') {
        this.jobBeacon.visible = true;
        this.jobBeacon.position.set(
          CH1_LOCATIONS.anprGantry.x,
          groundHeightAt(CH1_LOCATIONS.anprGantry.x, CH1_LOCATIONS.anprGantry.z),
          CH1_LOCATIONS.anprGantry.z,
        );
      } else if (this.ch1Beat === 'chooseRoute' || this.ch1Beat === 'recoverEvidence') {
        this.jobBeacon.visible = true;
        this.jobBeacon.position.set(
          CH1_LOCATIONS.courierTerminal.x,
          groundHeightAt(CH1_LOCATIONS.courierTerminal.x, CH1_LOCATIONS.courierTerminal.z),
          CH1_LOCATIONS.courierTerminal.z,
        );
      } else {
        this.jobBeacon.visible = true;
        this.jobBeacon.position.set(
          CH1_LOCATIONS.northGarageReturn.x,
          groundHeightAt(CH1_LOCATIONS.northGarageReturn.x, CH1_LOCATIONS.northGarageReturn.z),
          CH1_LOCATIONS.northGarageReturn.z,
        );
        this.checkpointArchMesh.visible = true;
        this.checkpointArchMesh.position.set(
          CH1_LOCATIONS.northGarageReturn.x,
          groundHeightAt(CH1_LOCATIONS.northGarageReturn.x, CH1_LOCATIONS.northGarageReturn.z),
          CH1_LOCATIONS.northGarageReturn.z,
        );
      }

      if (ch1Res.triggerAnprScan) {
        this.anprScanOverlayTimer = 4.0;
        this.anprScanOverlayPayload = buildAnprOverlayPayload(this.cosmetics.carModel ?? 'car_gt3', 4.0);
        this.plateRecorded = true;
        this.plateAlertActive = true;
        this.plateAlertRemainingSec = Math.max(this.plateAlertRemainingSec, 32);
        spikeBeliefAt(this.beliefGrid, this.playerX, this.playerZ, 1.0, 1);
        applySightingEvidence(this.evidenceConf, {
          source: 'camera',
          onFoot: this.vehicleMode === 'onFoot',
          distM: 12,
          dt: 1,
        });
        if (this.pursuitLevel === 0) {
          this.triggerPolicePursuit(
            'Capital ANPR flagged plate LL 402 MW! Break sightlines via Boulevard, Market Street, or West Rail Service Road!',
            'Kamera ya ANPR yaimba nambala LL 402 MW! Chotsani chidwi ku Courier Service Yard!',
          );
        }
        this.callbacks.onCheckpointReached?.({
          level: 1,
          hardMode: this.hardMode,
          labelEn: 'M1 ANPR Gantry',
          labelNy: 'Kamera ya M1 ANPR',
          runSessionId: this.runSessionId,
          checkpointKind: 'route',
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          heading: this.playerHeading,
          cashAtSave: this.cash,
          ringPoints: this.ringPoints,
          health: this.playerHealth,
          elapsedSec: Number(this.runElapsedSec.toFixed(1)),
          uniqueRings: Array.from(this.collectedRingIds),
          storyChoices: {},
          hasDeliveryReceipt: this.hasDeliveryReceipt,
          hasLedger: this.hasLedger,
          ch1Beat: 'chooseRoute',
          ch1RouteChoice: this.ch1RouteChoice,
          savedAt: Date.now(),
        });
        this.persistAmbushAtCheckpoint();
      }

      if (ch1Res.triggerEvidencePickup) {
        this.hasDeliveryReceipt = true;
        soundEngine.playChime('success');
        this.emitRadio(
          'Auntie Mercy · Zero40',
          'Courier dispatch log secured! Get back in your car and return to North Garage Entrance (32, 324) with zero pursuit.',
          'Umboni watengedwa! Bwererani ku North Garage Entrance (32, 324) popanda apolisi!',
          'info',
        );
        this.callbacks.onCheckpointReached?.({
          level: 1,
          hardMode: this.hardMode,
          labelEn: 'Courier Service Terminal',
          labelNy: 'Ofesi ya Courier Service Yard',
          runSessionId: this.runSessionId,
          checkpointKind: 'route',
          x: this.playerX,
          y: this.playerY,
          z: this.playerZ,
          heading: this.playerHeading,
          cashAtSave: this.cash,
          ringPoints: this.ringPoints,
          health: this.playerHealth,
          elapsedSec: Number(this.runElapsedSec.toFixed(1)),
          uniqueRings: Array.from(this.collectedRingIds),
          storyChoices: {},
          hasDeliveryReceipt: true,
          hasLedger: this.hasLedger,
          ch1Beat: 'returnToMercy',
          ch1RouteChoice: this.ch1RouteChoice,
          savedAt: Date.now(),
        });
        this.persistAmbushAtCheckpoint();
      }

      if (ch1Res.blockedByPursuitAtReturn && this.levelCheckpointWarnCooldown <= 0) {
        this.levelCheckpointWarnCooldown = 3.5;
        soundEngine.playChime('warning');
        this.emitRadio(
          'Auntie Mercy · Zero40',
          'Shake Police 990 down West Rail Service Road or Market alleys before pulling into North Garage Entrance!',
          'Chotsani apolisi 990 kaye musanalowe ku North Garage Entrance!',
          'warning',
        );
      }

      if (ch1Res.triggerChapterClear) {
        this.completeCareerChapter(1, this.hasDeliveryReceipt && this.hasLedger);
        return;
      }
    }

    // Chapter 1 & 2 Mini-Objective checks
    if (this.gameMode === 'career' && this.playerRole === 'driver' && this.miniObjectiveStatus === 'active') {
      if (this.careerLevel === 1 && (this.offences.length > 0 || this.playerHealth < 82)) {
        this.miniObjectiveStatus = 'failed';
      } else if (this.careerLevel === 2 && this.playerZ <= 125 && this.playerHealth < 86) {
        this.miniObjectiveStatus = 'failed';
      }
    }

    // Collectibles spin & pickup
    this.activeCollectibleNearby = null;
    for (const ca of this.collectibleActors) {
      if (ca.collected) continue;
      ca.mesh.rotation.y += dt * 1.85;
      const dist = Math.hypot(this.playerX - ca.item.x, this.playerZ - ca.item.z);
      if (dist < 28) {
        this.activeCollectibleNearby = ca.item.titleEn;
      }
      if (dist < 4.5 && Math.abs(this.playerY - ca.item.y) < 5.5) {
        ca.collected = true;
        ca.mesh.visible = false;
        this.collectedIds.add(ca.item.id);
        soundEngine.playUnlockChime();
        this.callbacks.onCollectibleFound?.(ca.item);
      }
    }

    // Ghost recording (every 0.35s) & personal-best playback
    if (this.gameMode === 'career' && this.playerRole === 'driver') {
      this.ghostRecordAccum += dt;
      if (this.ghostRecordAccum >= 0.35 && this.recordedGhostSamples.length < 900) {
        this.ghostRecordAccum = 0;
        this.recordedGhostSamples.push({
          t: Number(this.runElapsedSec.toFixed(2)),
          x: Number(this.playerX.toFixed(2)),
          y: Number(this.playerY.toFixed(2)),
          z: Number(this.playerZ.toFixed(2)),
          h: Number(this.playerHeading.toFixed(3)),
        });
      }

      if (this.ghostCarRig && this.playbackGhostSamples.length > 1) {
        this.ghostCarRig.visible = true;
        const samples = this.playbackGhostSamples;
        let idx = 0;
        while (idx < samples.length - 2 && samples[idx + 1].t < this.runElapsedSec) idx++;
        const a = samples[idx];
        const b = samples[Math.min(samples.length - 1, idx + 1)];
        const span = Math.max(0.01, b.t - a.t);
        const f = THREE.MathUtils.clamp((this.runElapsedSec - a.t) / span, 0, 1);
        const gx = THREE.MathUtils.lerp(a.x, b.x, f);
        const gy = THREE.MathUtils.lerp(a.y, b.y, f);
        const gz = THREE.MathUtils.lerp(a.z, b.z, f);
        this.ghostCarRig.position.set(gx, gy + 0.04, gz);
        this.ghostCarRig.rotation.set(0, THREE.MathUtils.lerp(a.h, b.h, f), 0);

        if (this.ghostTrailLine && this.ghostTrailPositions) {
          this.ghostTrailLine.visible = true;
          let count = 0;
          this.ghostTrailPositions[0] = gx;
          this.ghostTrailPositions[1] = gy + 0.62;
          this.ghostTrailPositions[2] = gz;
          count = 1;
          for (let j = idx + 1; j < samples.length && count < 36; j++) {
            const sp = samples[j];
            this.ghostTrailPositions[count * 3] = sp.x;
            this.ghostTrailPositions[count * 3 + 1] = sp.y + 0.62;
            this.ghostTrailPositions[count * 3 + 2] = sp.z;
            count++;
          }
          const trailGeo = this.ghostTrailLine.geometry;
          trailGeo.setDrawRange(0, count);
          (trailGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
        }
      }
    }

    // Set pieces, choice triggers & mid-run checkpoints along career route
    if (this.gameMode === 'career' && this.playerRole === 'driver') {
      const ch = CAMPAIGN_CHAPTERS[this.careerLevel];
      if (this.careerLevel === 1) {
        if (this.playerZ <= 278 && !this.triggeredSetPieces.has('ch1_sp')) {
          this.triggeredSetPieces.add('ch1_sp');
          this.setPieceBanner = ch.setPieceTitleEn;
          this.setPieceBannerTimer = 4.5;
        }
        if (this.anprScanOverlayTimer > 0 && this.anprScanOverlayTimer <= 3.6 && ch.midBeat && !this.triggeredStoryBeats.has(ch.midBeat.id)) {
          this.triggeredStoryBeats.add(ch.midBeat.id);
          this.callbacks.onStoryTrigger?.(ch.midBeat);
        }
      } else if (this.careerLevel === 2) {
        if (this.playerZ <= 210 && ch.choiceBeat && !this.triggeredStoryBeats.has(ch.choiceBeat.id)) {
          this.triggeredStoryBeats.add(ch.choiceBeat.id);
          this.callbacks.onStoryTrigger?.(ch.choiceBeat);
        }
        if (this.playerZ <= 145 && !this.triggeredSetPieces.has('ch2_sp')) {
          this.triggeredSetPieces.add('ch2_sp');
          this.setPieceBanner = ch.setPieceTitleEn;
          this.setPieceBannerTimer = 4.5;
        }
      } else if (this.careerLevel === 3) {
        if (this.playerZ <= 105 && !this.triggeredSetPieces.has('ch3_sp')) {
          this.triggeredSetPieces.add('ch3_sp');
          this.setPieceBanner = ch.setPieceTitleEn;
          this.setPieceBannerTimer = 4.5;
        }
        if (this.playerZ <= 20 && ch.choiceBeat && !this.triggeredStoryBeats.has(ch.choiceBeat.id)) {
          this.triggeredStoryBeats.add(ch.choiceBeat.id);
          this.callbacks.onStoryTrigger?.(ch.choiceBeat);
        }
      } else if (this.careerLevel === 4) {
        if (this.playerZ <= -180 && !this.triggeredSetPieces.has('ch4_sp')) {
          this.triggeredSetPieces.add('ch4_sp');
          this.setPieceBanner = ch.setPieceTitleEn;
          this.setPieceBannerTimer = 4.5;
        }
        if (this.playerZ <= -285 && ch.midBeat && !this.triggeredStoryBeats.has(ch.midBeat.id)) {
          this.triggeredStoryBeats.add(ch.midBeat.id);
          this.callbacks.onStoryTrigger?.(ch.midBeat);
        }
      } else if (this.careerLevel === 5 && this.vehicleMode === 'dornier228' && !this.triggeredSetPieces.has('ch5_sp')) {
        this.triggeredSetPieces.add('ch5_sp');
        this.setPieceBanner = ch.setPieceTitleEn;
        this.setPieceBannerTimer = 5.0;
      }

      const cpDefs: Array<{ id: string; z: number; labelEn: string; labelNy: string }> = [
        { id: 'cp_m1', z: 195, labelEn: 'M1 Northbound', labelNy: 'M1 Kumpoto' },
        { id: 'cp_hills', z: 0, labelEn: 'Central Ridge', labelNy: 'Pakati pa M1' },
        { id: 'cp_chisamba', z: -340, labelEn: 'Chisamba Approach', labelNy: 'Ku Chisamba' },
      ];
      for (const cp of cpDefs) {
        if (this.playerZ <= cp.z && !this.triggeredCheckpoints.has(cp.id)) {
          this.triggeredCheckpoints.add(cp.id);
          this.callbacks.onCheckpointReached?.({
            level: this.careerLevel,
            hardMode: this.hardMode,
            labelEn: cp.labelEn,
            labelNy: cp.labelNy,
            x: this.playerX,
            y: this.playerY,
            z: this.playerZ,
            heading: this.playerHeading,
            cashAtSave: this.cash,
            ringPoints: this.ringPoints,
            health: this.playerHealth,
            elapsedSec: Number(this.runElapsedSec.toFixed(1)),
            uniqueRings: Array.from(this.collectedRingIds),
            storyChoices: {},
            savedAt: Date.now(),
          });
          this.persistAmbushAtCheckpoint();
        }
      }
    }
  }

  private updateTrafficAndPeds(dt: number): void {
    this.cityTrafficControl.step(dt);
    // Publish nearby moving-vehicle threats to streamed rural traders and livestock.
    // Actors react to closing traffic, while the same actor positions feed traffic yielding below.
    const ruralVehicleThreats: Array<{ x: number; z: number; velocityX: number; velocityZ: number }> = [];
    if ((this.vehicleMode === 'car' || this.vehicleMode === 'truck') && this.playerRole === 'driver' && Math.abs(this.playerSpeed) > 1.5) {
      ruralVehicleThreats.push({
        x: this.playerX, z: this.playerZ,
        velocityX: -Math.sin(this.playerHeading) * this.playerSpeed,
        velocityZ: -Math.cos(this.playerHeading) * this.playerSpeed,
      });
    }
    for (const traffic of this.trafficActors) {
      if (!traffic.active || Math.abs(traffic.curSpeed) < 1.5) continue;
      ruralVehicleThreats.push({
        x: traffic.x, z: traffic.z,
        velocityX: -Math.sin(traffic.heading) * traffic.curSpeed,
        velocityZ: -Math.cos(traffic.heading) * traffic.curSpeed,
      });
    }
    for (const group of this.regionalAmbientGroups) {
      const cx = group.userData.ruralSettlementX as number;
      const cz = group.userData.ruralSettlementZ as number;
      group.userData.ruralVehicleThreats = ruralVehicleThreats.filter((vehicle) =>
        Math.hypot(vehicle.x - cx, vehicle.z - cz) < 58,
      );
      if (Math.hypot(cx - this.playerX, cz - this.playerZ) < 320) {
        stepRegionalAmbientGroup(group, dt);
      }
    }
    this.trafficNetworkLoadTimer -= dt;
    if (this.trafficNetworkLoadTimer <= 0) {
      this.cityTrafficControl.updateCongestionFromBodies(this.trafficActors.filter((actor) => actor.active).map((actor) => ({
        x: actor.x, z: actor.z, heading: actor.heading, speed: actor.curSpeed,
      })));
      this.trafficNetworkLoadTimer = 2.0;
    }
    if (this.roadblockActive && !this.roadblockBreached) {
      this.cityTrafficControl.setRoadClosureNear(this.roadblockX, this.roadblockZ, 22, 2.5);
    }
    const hazardSlowFactor = this.assistSettings.slowerHazards ? 0.78 : 1.0;
    const playerDistrict = getDistrictAt(this.playerX, this.playerZ).id;
    const steppedTimeOfDay = this.trafficDensityManager.step(
      dt,
      this.running && !this.paused && !this.showcaseActive,
    );
    if (steppedTimeOfDay && steppedTimeOfDay !== this.timeOfDay) {
      this.timeOfDay = steppedTimeOfDay;
      this.weatherController.onAtmosphereChanged(this.weather, this.timeOfDay, false);
      this.applyDynamicAtmosphereFrame(
        this.weatherController.getVisualModifiers(
          this.weather,
          this.timeOfDay,
          this.assistSettings.reducedMotion,
        ),
      );
    }
    this.trafficRebalanceTimer -= dt;
    if (playerDistrict !== this.currentTrafficDistrict || this.trafficRebalanceTimer <= 0) {
      this.rebalanceTrafficForDistrict(false);
    }
    const activeProfile = DISTRICT_TRAFFIC_PROFILES[this.currentTrafficDistrict];

    // 1. Gather active road obstacles for multi-lane avoidance
    this.laneObstacleScratch.length = 0;
    for (const o of this.roadObstacles) {
      if (o.scattered || o.cooldown > 0) continue;
      if (o.def.kind === 'cone' || o.def.kind === 'crate') continue;
      this.laneObstacleScratch.push({
        x: o.x,
        z: o.z,
        radius: o.def.radius,
        blocksLane: o.def.kind === 'solidBarrier' || o.def.kind === 'parkedSedan' || o.def.kind === 'livestock' || o.def.kind === 'marketCrowd',
      });
    }
    // Static world colliders (buildings, walls, stalls, barriers and fixed props) are
    // also traffic hazards. Previously AI vehicles only planned around the small
    // road-obstacle list and could drive straight through much of the city geometry.
    for (const collider of this.staticColliders) {
      // Elevated guardrails must not appear as ground-level lane obstacles.
      if ((collider.minY ?? 0) > 2.0) continue;
      const width = collider.maxX - collider.minX;
      const depth = collider.maxZ - collider.minZ;
      if (width <= 0 || depth <= 0 || width > 80 || depth > 80) continue;
      this.laneObstacleScratch.push({
        x: (collider.minX + collider.maxX) * 0.5,
        z: (collider.minZ + collider.maxZ) * 0.5,
        radius: Math.min(18, Math.hypot(width, depth) * 0.5),
        blocksLane: true,
      });
    }
    if (this.roadblockActive && !this.roadblockBreached) {
      this.laneObstacleScratch.push({
        x: this.roadblockX,
        z: this.roadblockZ,
        radius: 6.2,
        blocksLane: true,
      });
    }

    // 2. Snapshot all solid vehicle bodies (Traffic, Police, Directorate, Hover Bikes & Ground Player)
    this.solidObbScratch.length = 0;
    this.trafficObbIdx.length = this.trafficActors.length;
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      const t = this.trafficActors[idx];
      if (!t.active) {
        this.trafficObbIdx[idx] = -1;
        continue;
      }
      this.trafficObbIdx[idx] = this.solidObbScratch.length;
      this.solidObbScratch.push({
        id: `tr_${idx}`,
        kind: t.kind,
        x: t.x,
        z: t.z,
        heading: t.heading,
        speed: t.curSpeed,
        dir: t.dir,
        corridor: t.corridor ?? 'main',
        laneOffset: t.laneOffset,
        elevation: (t.flyoverId
          ? (getGradeSeparatedRoadSample(t.x, t.z)?.elevation ?? groundHeightAt(t.x, t.z))
          : groundHeightAt(t.x, t.z)) + 0.9,
        halfHeight: 0.9,
      });
    }
    this.policeObbIdx.length = this.policeActors.length;
    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) {
        this.policeObbIdx[i] = -1;
        continue;
      }
      this.policeObbIdx[i] = this.solidObbScratch.length;
      this.solidObbScratch.push({
        id: `pol_${i}`,
        kind: 'police',
        x: p.x,
        z: p.z,
        heading: p.heading,
        speed: p.curSpeed,
        elevation: (p.rig.root.position.y || groundHeightAt(p.x, p.z)) + 0.9,
        halfHeight: 0.9,
      });
    }
    this.dirObbIdx.length = this.directorateActors.length;
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (!this.isDirectorateActive(i, d)) {
        this.dirObbIdx[i] = -1;
        continue;
      }
      this.dirObbIdx[i] = this.solidObbScratch.length;
      this.solidObbScratch.push({
        id: `dir_${i}`,
        kind: 'directorate',
        x: d.x,
        z: d.z,
        heading: d.heading,
        speed: d.curSpeed,
        elevation: (d.rig.root.position.y || groundHeightAt(d.x, d.z)) + 0.9,
        halfHeight: 0.9,
      });
    }
    this.hbObbIdx.length = this.hoverBikeActors.length;
    for (let i = 0; i < this.hoverBikeActors.length; i++) {
      const hb = this.hoverBikeActors[i];
      if (!this.isHoverBikeActive(hb)) {
        this.hbObbIdx[i] = -1;
        continue;
      }
      this.hbObbIdx[i] = this.solidObbScratch.length;
      this.solidObbScratch.push({
        id: `hb_${i}`,
        kind: hb.faction === 'police' ? 'policeHoverBike' : 'directorateHoverBike',
        x: hb.x,
        z: hb.z,
        heading: hb.heading,
        speed: hb.curSpeed,
        elevation: (hb.rig.root.position.y || groundHeightAt(hb.x, hb.z)) + 0.9,
        halfHeight: 0.9,
      });
    }
    const pColSpec = getPlayerCarCollisionSpec(
      this.cosmetics.carModel,
      this.vehicleMode === 'truck',
      Boolean(this.getActiveHoverBikeRig()),
    );
    let playerBodyIndex = -1;
    if (this.vehicleMode === 'car' || this.vehicleMode === 'truck') {
      playerBodyIndex = this.solidObbScratch.length;
      this.solidObbScratch.push({
        id: 'player',
        kind: this.vehicleMode === 'truck' ? 'playerTruck' : 'playerCar',
        x: this.playerX,
        z: this.playerZ,
        heading: this.playerHeading,
        speed: Math.abs(this.playerSpeed),
        customHalfW: pColSpec.halfW,
        customHalfL: pColSpec.halfL,
        elevation: this.playerY + 0.9,
        halfHeight: 0.9,
      });
    }

    const activePedestrianHazards = [
      ...this.pedestrians
        .filter((pedestrian) => pedestrian.active)
        .map((pedestrian) => ({ x: pedestrian.x, z: pedestrian.z, active: pedestrian.active })),
      ...this.unexpectedCrossingActors
        .filter((actor) => actor.crossingState?.active)
        .map((actor) => ({ x: actor.x, z: actor.z, active: true })),
      ...this.regionalAmbientGroups.flatMap((group) =>
        ((group.userData.ruralAmbientActors ?? []) as RuralAmbientActorState[])
          .map((actor) => ({ x: actor.x, z: actor.z, active: true })),
      ),
    ];

    // 3. Step traffic multi-lane planner, overtaking, forward velocity headings & wheel spins
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      const t = this.trafficActors[idx];
      if (!t.active) continue;
      t.prevX = t.x;
      t.prevZ = t.z;
      t.prevHeading = t.heading;
      if (t.hitCooldown > 0) t.hitCooldown = Math.max(0, t.hitCooldown - dt);
      if (t.stunTimer > 0) t.stunTimer = Math.max(0, t.stunTimer - dt);
      if (t.stopPauseTimer && t.stopPauseTimer > 0) {
        t.stopPauseTimer = Math.max(0, t.stopPauseTimer - dt);
      }
      if (t.laneChangeCooldown && t.laneChangeCooldown > 0) {
        t.laneChangeCooldown = Math.max(0, t.laneChangeCooldown - dt);
      }
      if (t.regionalPath) {
        const path = t.regionalPath;
        const dx = path.toX - path.fromX;
        const dz = path.toZ - path.fromZ;
        const nx = -dz / path.length;
        const nz = dx / path.length;
        if ((t.dir > 0 && path.progress >= 0.94) || (t.dir < 0 && path.progress <= 0.06)) {
          t.dir = t.dir === 1 ? -1 : 1;
          path.laneSide = path.laneSide === 1 ? -1 : 1;
          t.laneOffset = path.laneSide * path.laneOffset;
        }
        const forwardX = dx / path.length * t.dir;
        const forwardZ = dz / path.length * t.dir;
        let targetSpeed = t.stunTimer > 0 ? 0 : Math.min(path.speedLimit, t.speed);
        for (let bodyIndex = 0; bodyIndex < this.solidObbScratch.length; bodyIndex++) {
          if (bodyIndex === this.trafficObbIdx[idx]) continue;
          const body = this.solidObbScratch[bodyIndex];
          const rx = body.x - t.x;
          const rz = body.z - t.z;
          const ahead = rx * forwardX + rz * forwardZ;
          const lateral = Math.abs(rx * -forwardZ + rz * forwardX);
          if (ahead > 0 && ahead < 15 && lateral < 2.7) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (ahead - 5) * 0.75));
          }
        }
        for (const obstacle of this.laneObstacleScratch) {
          const rx = obstacle.x - t.x;
          const rz = obstacle.z - t.z;
          const ahead = rx * forwardX + rz * forwardZ;
          const lateral = Math.abs(rx * -forwardZ + rz * forwardX);
          if (obstacle.blocksLane && ahead > 0 && ahead < 12 && lateral < obstacle.radius + 1.1) {
            targetSpeed = 0;
            break;
          }
        }
        for (const pedestrian of activePedestrianHazards) {
          const rx = pedestrian.x - t.x;
          const rz = pedestrian.z - t.z;
          const ahead = rx * forwardX + rz * forwardZ;
          const lateral = Math.abs(rx * -forwardZ + rz * forwardX);
          if (ahead > 0 && ahead < 9 && lateral < 2.2) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, (ahead - 2.2) * 0.8));
          }
        }
        t.curSpeed = THREE.MathUtils.damp(t.curSpeed, targetSpeed, 2.4, dt);
        path.progress = THREE.MathUtils.clamp(path.progress + (t.curSpeed * dt / path.length) * t.dir, 0.06, 0.94);
        const lane = path.laneSide * path.laneOffset;
        t.x = path.fromX + dx * path.progress + nx * lane;
        t.z = path.fromZ + dz * path.progress + nz * lane;
        t.heading = headingFromVelocityXZ(forwardX * Math.max(2.5, t.curSpeed), forwardZ * Math.max(2.5, t.curSpeed));
        const radius = Math.hypot(VEHICLE_BOX_SPECS[t.kind].halfW, VEHICLE_BOX_SPECS[t.kind].halfL) * 0.84;
        const staticHit = this.sweepStaticColliders(
          t.prevX, t.prevZ, t.x, t.z, radius,
          groundHeightAt(t.prevX, t.prevZ) + 0.9, groundHeightAt(t.x, t.z) + 0.9,
        );
        if (staticHit.hit) {
          t.x = staticHit.x + staticHit.nx * 0.08;
          t.z = staticHit.z + staticHit.nz * 0.08;
          t.curSpeed = 0;
          t.stunTimer = Math.max(t.stunTimer, 0.65);
        }
        const bodyIndex = this.trafficObbIdx[idx];
        if (bodyIndex >= 0) {
          const body = this.solidObbScratch[bodyIndex];
          body.previousX = t.prevX; body.previousZ = t.prevZ;
          body.x = t.x; body.z = t.z; body.heading = t.heading; body.speed = t.curSpeed;
          body.dir = t.dir; body.elevation = groundHeightAt(t.x, t.z) + 0.9; body.halfHeight = 0.9;
        }
        continue;
      }

      const reversePathClear = isTrafficReversePathClear(
        this.trafficObbIdx[idx],
        (t.axis ?? (this.isRouteXAxis(t.corridor ?? 'main') ? 'x' : 'z')) === 'x' ? 'x' : 'z',
        t.x, t.z, t.dir, this.solidObbScratch, this.laneObstacleScratch, 8,
      );
      const reverseStep = advanceTrafficReverse(t.recoveryState, dt, reversePathClear);
      t.recoveryState = reverseStep.state;
      const performingSafeReverse = reverseStep.reversing;
      if (performingSafeReverse) t.curSpeed = 0;
      if (!t.cityRoute || t.cityRouteRevision !== this.cityTrafficControl.getRouteRevision()) this.refreshTrafficActorRoute(t);

      if (t.flyoverId) {
        // Flyover traffic follows a dedicated X-axis lane at the deck's actual
        // elevation. It bypasses ground-level signals, obstacles and corridor wrapping.
        const profile = t.flyoverId === 'northern-gateway-flyover'
          ? { minX: -102, maxX: 102, centerZ: 45 }
          : { minX: -96, maxX: 88, centerZ: 185 };
        const previousDeckSample = getGradeSeparatedRoadSample(t.x, t.z);
        t.curSpeed = THREE.MathUtils.damp(t.curSpeed, t.speed, 2.2, dt);
        if ((t.laneChangeCooldown ?? 0) <= 0) {
          const outerLane = t.flyoverId === 'northern-gateway-flyover' ? 4.8 : 4.2;
          const innerLane = t.flyoverId === 'northern-gateway-flyover' ? 1.7 : 1.5;
          const homeLane = -t.dir * (t.laneSlot === 1 ? outerLane : innerLane);
          const passingLane = -t.dir * (t.laneSlot === 1 ? innerLane : outerLane);
          let leaderGap = Infinity;
          let passingLaneClear = true;
          for (const other of this.trafficActors) {
            if (other === t || !other.active || other.flyoverId !== t.flyoverId || other.dir !== t.dir) continue;
            const gap = (other.x - t.x) * t.dir;
            if (gap > 0 && gap < 28 && Math.abs(other.laneOffset - t.laneOffset) < 1.25) leaderGap = Math.min(leaderGap, gap);
            if (Math.abs(other.laneOffset - passingLane) < 1.25 && Math.abs(gap) < 24) passingLaneClear = false;
          }
          if (leaderGap < 24 && passingLaneClear) {
            t.targetLaneOffset = passingLane;
            t.laneChangeCooldown = 4.8;
          } else if (Math.abs(t.laneOffset - homeLane) > 0.7 && leaderGap > 36) {
            t.targetLaneOffset = homeLane;
            t.laneChangeCooldown = 3.2;
          }
        }
        const previousFlyoverLane = t.laneOffset;
        t.laneOffset = THREE.MathUtils.damp(t.laneOffset, t.targetLaneOffset ?? t.laneOffset, 2.8, dt);
        const lateralVelocity = (t.laneOffset - previousFlyoverLane) / Math.max(0.004, dt);
        t.x += t.dir * t.curSpeed * dt;
        const reachedRampEnd = (t.dir > 0 && t.x > profile.maxX - 3) || (t.dir < 0 && t.x < profile.minX + 3);
        if (reachedRampEnd) {
          // Leave the elevated deck onto the matching side corridor instead of
          // teleporting back to the opposite end of the same flyover.
          const exitCorridor: TrafficCorridorId = t.dir > 0 ? 'eastbank' : 'westRail';
          const exitDir: 1 | -1 = t.flyoverId === 'northern-gateway-flyover' ? 1 : -1;
          const exitAlong = profile.centerZ;
          const exitLane = this.resolveTrafficLaneOffset(t.kind, exitDir, exitCorridor, t.laneSlot, activeProfile);
          t.flyoverId = undefined;
          t.flyoverCenterZ = undefined;
          t.corridor = exitCorridor;
          t.axis = 'z';
          t.dir = exitDir;
          t.laneOffset = exitLane;
          t.targetLaneOffset = exitLane;
          t.x = this.corridorCenterX(exitCorridor, exitAlong) + exitLane;
          t.z = exitAlong;
          t.heading = headingFromVelocityXZ(0, exitDir * Math.max(2.5, t.curSpeed));
          t.prevX = t.x;
          t.prevZ = t.z;
          t.overtaking = false;
          t.laneChangeCooldown = 0;
          const exitBodyIndex = this.trafficObbIdx[idx];
          if (exitBodyIndex >= 0) {
            const body = this.solidObbScratch[exitBodyIndex];
            body.x = t.x;
            body.z = t.z;
            body.heading = t.heading;
            body.speed = t.curSpeed;
            body.dir = exitDir;
            body.corridor = exitCorridor;
            body.laneOffset = exitLane;
            const collisionGroundY = groundHeightAt(t.x, t.z);
        const collisionDeckY = t.flyoverId ? getGradeSeparatedRoadSample(t.x, t.z)?.elevation : undefined;
        body.elevation = getTrafficCollisionCenterElevation(collisionGroundY, collisionDeckY);
            body.halfHeight = 0.9;
          }
          continue;
        }
        t.z = profile.centerZ + t.laneOffset;
        t.heading = headingFromVelocityXZ(t.dir * Math.max(2.5, t.curSpeed), lateralVelocity);
        let deckSample = getGradeSeparatedRoadSample(t.x, t.z);
        const flyoverSpec = VEHICLE_BOX_SPECS[t.kind];
        const flyoverRadius = Math.hypot(flyoverSpec.halfW, flyoverSpec.halfL) * 0.84;
        const flyoverStaticHit = this.sweepStaticColliders(
          t.prevX, t.prevZ, t.x, t.z, flyoverRadius,
          (previousDeckSample?.elevation ?? 0) + 0.9,
          (deckSample?.elevation ?? 0) + 0.9,
        );
        if (flyoverStaticHit.hit) {
          t.x = flyoverStaticHit.x + flyoverStaticHit.nx * 0.06;
          t.z = flyoverStaticHit.z + flyoverStaticHit.nz * 0.06;
          t.curSpeed = 0;
          t.stunTimer = Math.max(t.stunTimer, 0.55);
          deckSample = getGradeSeparatedRoadSample(t.x, t.z);
        }
        const bodyIndex = this.trafficObbIdx[idx];
        if (bodyIndex >= 0) {
          const body = this.solidObbScratch[bodyIndex];
          body.previousX = t.prevX;
          body.previousZ = t.prevZ;
          body.x = t.x;
          body.z = t.z;
          body.heading = t.heading;
          body.speed = t.curSpeed;
          body.elevation = (deckSample?.elevation ?? groundHeightAt(t.x, t.z)) + 0.9;
          body.halfHeight = 0.9;
        }
        if (t.wheels) {
          const wheelRadius = t.kind === 'truck' || t.kind === 'shuttle' ? 0.5 : 0.42;
          const wheelStep = (t.curSpeed * dt) / wheelRadius;
          for (const wheel of t.wheels) wheel.rotation.x -= wheelStep * ((wheel.userData.wheelSpinSign as number) ?? 1);
        }
        continue;
      }

      const tCorridor = t.corridor ?? 'main';
      const isXAxis = (t.axis ?? (this.isRouteXAxis(tCorridor) ? 'x' : 'z')) === 'x';
      const alongNow = isXAxis ? t.x : t.z;
      const centerNowLat = this.corridorCenterX(tCorridor, alongNow);

      // Each connected junction has its own offset phase. Emergency units request
      // a protected all-red clearance before their approach receives priority.
      const movementLaneSign: 1 | -1 = isXAxis ? (t.dir === 1 ? -1 : 1) : t.dir;
      const junctionMovement = !t.lockedCorridor
        ? getNextJunctionMovement(t.cityRoute, t.cityWaypointState?.nodeIndex ?? 0, t.x, t.z, movementLaneSign)
        : null;
      let approachingRed = false;
      let signalSpeedLimit = Infinity;
      for (const sig of CITY_SIGNAL_JUNCTIONS) {
        if (Math.abs(t.x - sig.x) > 38 || Math.abs(t.z - sig.z) > 38) continue;
        const along = isXAxis ? t.x : t.z;
        const junctionAlong = isXAxis ? sig.x : sig.z;
        const approaching = t.dir === -1
          ? along > junctionAlong + 5 && along < junctionAlong + 42
          : along < junctionAlong - 5 && along > junctionAlong - 42;
        if (!approaching) continue;
        const movementForSignal = junctionMovement?.junctionId === sig.id ? junctionMovement : null;
        const approach = movementForSignal?.approach ?? (isXAxis ? 'eastWest' : 'northSouth');
        if (t.kind === 'emergency') this.cityTrafficControl.requestEmergencyPriority(sig.id, approach, 10);
        const aspect = this.cityTrafficControl.getMovementSignalAspect(
          sig.id,
          approach,
          movementForSignal?.movement ?? 'through',
          this.cityTrafficControl.getCoordinatedSignalOffset(sig.id),
        );
        // A green signal is not permission to enter without room to exit.
        const exitBlocked = movementForSignal
          ? isJunctionExitBlocked(t.cityRoute, movementForSignal, this.solidObbScratch, this.trafficObbIdx[idx])
          : false;
        const effectiveAspect = aspect === 'green' && exitBlocked ? 'red' : aspect;
        const directive = getJunctionSignalDirective(t.x, t.z, t.heading, t.curSpeed, effectiveAspect, sig.x, sig.z);
        const recklessSkip =
          t.recklessProfile?.reckless &&
          shouldRecklessRunSignal(t.recklessProfile, idx, this.elapsed);
        if (effectiveAspect !== 'green' && directive.distanceToStopLine > -2 && !recklessSkip) {
          approachingRed = true;
          signalSpeedLimit = Math.min(signalSpeedLimit, directive.speedLimit);
          break;
        }
      }
      // Autonomous Shuttles yield cleanly at shuttle stops
      let shuttleStopYield = (t.stopPauseTimer ?? 0) > 0;
      if (t.kind === 'shuttle') {
        for (const stop of SHUTTLE_STOPS) {
          if (t.lastStopId !== stop.id && Math.hypot(t.x - stop.x, t.z - stop.z) < 7.5) {
            t.lastStopId = stop.id;
            t.stopPauseTimer = 2.0;
            shuttleStopYield = true;
            break;
          }
        }
      }

      const roadblockStop =
        this.roadblockActive &&
        !this.roadblockBreached &&
        !t.cityWaypointState?.active &&
        Math.abs(t.z - this.roadblockZ) < 22 &&
        Math.abs(t.x - this.roadblockX) < 15;

      const laneSign: 1 | -1 = isXAxis ? (t.dir === 1 ? -1 : 1) : t.dir;
      const multiLaneCorr =
        tCorridor === 'main' || Boolean(OUTER_CORRIDOR_DEFS[tCorridor]?.multiLane);
      const joeClearFastLane =
        this.storyChoices.includes('help_joe') &&
        t.kind === 'minibus' &&
        Math.hypot(this.playerX - t.x, this.playerZ - t.z) < 42;
      const candidateLanes =
        t.kind === 'bicycle'
          ? [laneSign * (tCorridor === 'main' ? 6.3 : 5.4)]
          : t.kind === 'shuttle'
            ? [laneSign * (tCorridor === 'main' ? 8.2 : 5.2), laneSign * 3.5]
            : joeClearFastLane
              ? [laneSign * (multiLaneCorr ? 6.8 : 5.6), laneSign * 3.5]
              : [laneSign * 3.5, laneSign * (multiLaneCorr ? 6.8 : 5.6)];

      const inTunnelTraffic = isPointInsideAnyTunnel(t.x, t.z, 6);
      const desiredCruise = t.speed * hazardSlowFactor * (inTunnelTraffic ? 0.78 : 1.0);
      const plan = planTrafficLaneAndOvertake({
        selfIndex: this.trafficObbIdx[idx],
        selfKind: t.kind,
        corridor: tCorridor,
        axis: isXAxis ? 'x' : 'z',
        x: t.x,
        z: t.z,
        dir: t.dir,
        laneOffset: t.laneOffset,
        targetLaneOffset: junctionMovement && Math.hypot(t.x - junctionMovement.x, t.z - junctionMovement.z) < 52
          ? junctionMovement.targetLaneOffset
          : t.targetLaneOffset ?? t.laneOffset,
        desiredCruiseSpeed: desiredCruise,
        currentSpeed: t.curSpeed,
        laneChangeCooldown: t.laneChangeCooldown ?? 0,
        multiLaneAllowed: !inTunnelTraffic,
        roadCenterAtZ: centerNowLat,
        candidateLanes,
        vehicles: this.solidObbScratch,
        obstacles: this.laneObstacleScratch,
      });

      if (plan.laneChanged) {
        t.laneChangeCooldown = t.recklessProfile?.reckless ? 1.15 : 2.6;
      }
      const recklessSwerve =
        t.recklessProfile?.reckless && !approachingRed
          ? computeRecklessSwerveOffset(t.recklessProfile, this.elapsed, t.recklessPhase ?? idx)
          : 0;
      t.targetLaneOffset = plan.targetLaneOffset + recklessSwerve;
      t.overtaking = plan.overtaking;

      // A same-direction emergency vehicle approaching from behind triggers a
      // controlled pull-left manoeuvre. The shoulder-side lane is used only
      // after checking nearby vehicle bodies and static lane obstacles.
      let emergencyYieldDirective: ReturnType<typeof getEmergencyYieldDirective> = null;
      if (t.kind !== 'emergency') {
        for (let emergencyIndex = 0; emergencyIndex < this.trafficActors.length; emergencyIndex++) {
          const emergency = this.trafficActors[emergencyIndex];
          if (
            emergency === t || !emergency.active || emergency.kind !== 'emergency' ||
            emergency.corridor !== tCorridor || emergency.dir !== t.dir ||
            (emergency.axis ?? (this.isRouteXAxis(emergency.corridor ?? 'main') ? 'x' : 'z')) !== (isXAxis ? 'x' : 'z')
          ) continue;
          const dx = emergency.x - t.x;
          const dz = emergency.z - t.z;
          const distance = Math.hypot(dx, dz);
          if (distance > 34) continue;
          const aheadDot = dx * -Math.sin(t.heading) + dz * -Math.cos(t.heading);
          const headingDifference = shortestAngleDelta(emergency.heading, t.heading);
          const yieldLaneOffset = laneSign * (multiLaneCorr ? 6.8 : 5.4);
          const yieldCenter = this.corridorCenterX(tCorridor, alongNow);
          const targetLateral = yieldCenter + yieldLaneOffset;
          const occupiedByVehicle = this.solidObbScratch.some((body, bodyIndex) => {
            if (bodyIndex === this.trafficObbIdx[idx] || body.id === `tr_${emergencyIndex}` || body.corridor !== tCorridor) return false;
            const longitudinalGap = isXAxis ? body.x - t.x : body.z - t.z;
            const lateralGap = isXAxis ? body.z - targetLateral : body.x - targetLateral;
            return Math.abs(longitudinalGap) < 18 && Math.abs(lateralGap) < 1.9;
          });
          const blockedByObstacle = this.laneObstacleScratch.some((obstacle) => {
            if (!obstacle.blocksLane) return false;
            const longitudinalGap = isXAxis ? obstacle.x - t.x : obstacle.z - t.z;
            const lateralGap = isXAxis ? obstacle.z - targetLateral : obstacle.x - targetLateral;
            return Math.abs(longitudinalGap) < 18 && Math.abs(lateralGap) < obstacle.radius + 1.5;
          });
          emergencyYieldDirective = getEmergencyYieldDirective({
            distance,
            aheadDot,
            headingDifference,
            laneSign,
            currentLaneOffset: t.laneOffset,
            multiLane: multiLaneCorr,
            laneClear: !occupiedByVehicle && !blockedByObstacle,
            cruiseSpeed: plan.targetSpeed,
          });
          if (emergencyYieldDirective) break;
        }
      }
      if (emergencyYieldDirective) {
        t.targetLaneOffset = emergencyYieldDirective.targetLaneOffset;
        t.laneChangeCooldown = Math.max(t.laneChangeCooldown ?? 0, 1.1);
        t.overtaking = false;
      }

      const prevLaneOffset = t.laneOffset;
      t.laneOffset = THREE.MathUtils.damp(t.laneOffset, t.targetLaneOffset, 3.4, dt);
      const latVel = (t.laneOffset - prevLaneOffset) / Math.max(0.004, dt);

      const pedestrianSpeedLimit = getPedestrianApproachSpeedLimit(
        { x: t.x, z: t.z, heading: t.heading, speed: t.curSpeed },
        activePedestrianHazards,
        VEHICLE_BOX_SPECS[t.kind].halfW,
        VEHICLE_BOX_SPECS[t.kind].halfL,
        plan.targetSpeed,
      );
      const targetSpeed =
        roadblockStop || shuttleStopYield || t.stunTimer > 0
          ? 0
          : Math.min(
              approachingRed ? signalSpeedLimit : Infinity,
              emergencyYieldDirective ? emergencyYieldDirective.speedLimit : Infinity,
              pedestrianSpeedLimit,
            );
      const prevTrafficSpeed = t.curSpeed;
      t.curSpeed = THREE.MathUtils.damp(t.curSpeed, targetSpeed, targetSpeed === 0 ? 6.0 : 2.8, dt);

      const trBrakeMat = t.mesh.userData.brakeMat as THREE.MeshStandardMaterial | undefined;
      if (trBrakeMat) {
        const isBraking = targetSpeed === 0 || t.curSpeed < prevTrafficSpeed - 0.35;
        trBrakeMat.emissiveIntensity = isBraking ? 2.1 : 0.4;
      }
      const trHeadMat = t.mesh.userData.headlightMat as THREE.MeshStandardMaterial | undefined;
      if (trHeadMat) {
        trHeadMat.emissiveIntensity =
          this.timeOfDay === 'night' || this.weather === 'rain' || this.weather === 'fog'
            ? 1.9
            : this.timeOfDay === 'dawn'
              ? 1.3
              : 0.35;
      }
      const emergencyBeacons = t.mesh.userData.emergencyBeaconMats as THREE.MeshStandardMaterial[] | undefined;
      if (emergencyBeacons?.length === 2) {
        const pulse = Math.sin(this.elapsed * 13 + idx * 0.8);
        emergencyBeacons[0].emissiveIntensity = pulse > 0 ? 2.7 : 0.18;
        emergencyBeacons[1].emissiveIntensity = pulse <= 0 ? 2.7 : 0.18;
      }

      const steppedAlong = alongNow + t.dir * (performingSafeReverse ? -1.8 : t.curSpeed) * dt;
      // Side corridors feed directly onto the flyover ramps, creating two
      // continuous loops through Northern Gateway, Eastbank, West Rail and Capital Centre.
      let flyoverEntry: {
        id: 'northern-gateway-flyover' | 'capital-centre-flyover';
        direction: 1 | -1;
        startX: number;
        centerZ: number;
      } | null = null;
      if (t.lockedCorridor && tCorridor === 'eastbank' && t.dir === 1 && steppedAlong >= 185) {
        flyoverEntry = { id: 'capital-centre-flyover', direction: -1, startX: 88, centerZ: 185 };
      } else if (t.lockedCorridor && tCorridor === 'westRail' && t.dir === 1 && steppedAlong >= 185) {
        flyoverEntry = { id: 'capital-centre-flyover', direction: 1, startX: -96, centerZ: 185 };
      } else if (t.lockedCorridor && tCorridor === 'eastbank' && t.dir === -1 && steppedAlong <= 45) {
        flyoverEntry = { id: 'northern-gateway-flyover', direction: -1, startX: 102, centerZ: 45 };
      } else if (t.lockedCorridor && tCorridor === 'westRail' && t.dir === -1 && steppedAlong <= 45) {
        flyoverEntry = { id: 'northern-gateway-flyover', direction: 1, startX: -102, centerZ: 45 };
      }
      if (flyoverEntry) {
        const outerLane = flyoverEntry.id === 'northern-gateway-flyover' ? 4.8 : 4.2;
        const innerLane = flyoverEntry.id === 'northern-gateway-flyover' ? 1.7 : 1.5;
        const laneMagnitude = t.laneSlot === 1 ? outerLane : innerLane;
        const laneOffset = -flyoverEntry.direction * laneMagnitude;
        t.flyoverId = flyoverEntry.id;
        t.flyoverCenterZ = flyoverEntry.centerZ;
        t.axis = 'x';
        t.dir = flyoverEntry.direction;
        t.x = flyoverEntry.startX;
        t.z = flyoverEntry.centerZ + laneOffset;
        t.laneOffset = laneOffset;
        t.targetLaneOffset = laneOffset;
        t.heading = headingFromVelocityXZ(t.dir * Math.max(2.5, t.curSpeed), 0);
        t.prevX = t.x;
        t.prevZ = t.z;
        t.overtaking = false;
        t.laneChangeCooldown = 0;
        const entryBodyIndex = this.trafficObbIdx[idx];
        if (entryBodyIndex >= 0) {
          const body = this.solidObbScratch[entryBodyIndex];
          body.previousX = t.prevX;
          body.previousZ = t.prevZ;
          body.x = t.x;
          body.z = t.z;
          body.heading = t.heading;
          body.speed = t.curSpeed;
          body.dir = t.dir;
          body.corridor = t.corridor ?? 'main';
          body.laneOffset = laneOffset;
          body.elevation = (getGradeSeparatedRoadSample(t.x, t.z)?.elevation ?? groundHeightAt(t.x, t.z)) + 0.9;
          body.halfHeight = 0.9;
        }
        continue;
      }
      let finalAlong = steppedAlong;
      let wrapped = false;
      const { minZ: minCorridorZ, maxZ: maxCorridorZ } = this.getCorridorBoundsZ(tCorridor, activeProfile);
      const wrapCheck = computeWrappedCorridorZ({
        z: steppedAlong,
        dir: t.dir,
        minZ: minCorridorZ,
        maxZ: maxCorridorZ,
        playerZ: isXAxis ? this.playerX : this.playerZ,
        lockedCorridor: Boolean(t.lockedCorridor),
        windowRadius: 220,
      });
      if (wrapCheck.wrapped && !t.cityWaypointState?.active) {
        const routeOrigin = t.cityRoute ? this.cityTrafficControl.getNearestRouteNode(t.cityRoute, t.x, t.z) : '';
        const routeNext = t.cityRoute ? this.cityTrafficControl.getRouteNextNode(t.cityRoute, routeOrigin) : null;
        const routeCorridorHint = routeNext?.corridorHint;
        const routedCorridor: NonNullable<TrafficActor['corridor']> | null =
          routeCorridorHint && routeCorridorHint in OUTER_CORRIDOR_DEFS
            ? routeCorridorHint as NonNullable<TrafficActor['corridor']>
            : routeNext?.routeHint === 'market'
              ? 'eastbank'
              : routeNext?.routeHint === 'service'
                ? 'westRail'
                : routeNext?.routeHint === 'boulevard'
                  ? 'main'
                  : null;
        const corridorCandidate = t.lockedCorridor ? tCorridor : routedCorridor ?? this.pickTrafficCorridor(idx, activeProfile);
        // A corridor change is accepted only when its geometry shares the current
        // travel axis. Axis-changing turns are handled by connected junction nodes,
        // not by silently reinterpreting a Z coordinate as an X coordinate.
        const nextCorridor = this.isRouteXAxis(corridorCandidate) === isXAxis ? corridorCandidate : tCorridor;
        const nextIsX = this.isRouteXAxis(nextCorridor);
        const routeDirection = routeNext && this.isRouteXAxis(nextCorridor) === isXAxis
          ? this.cityTrafficControl.getRouteDirection(t.cityRoute!, routeOrigin, isXAxis ? 'x' : 'z')
          : null;
        const nextDir = routeDirection ?? t.dir;
        const nextLaneOffset = this.resolveTrafficLaneOffset(t.kind, nextDir, nextCorridor, t.laneSlot, activeProfile);
        const nextBounds = this.getCorridorBoundsZ(nextCorridor, activeProfile);
        const nextWrap = computeWrappedCorridorZ({
          z: steppedAlong,
          dir: nextDir,
          minZ: nextBounds.minZ,
          maxZ: nextBounds.maxZ,
          playerZ: nextIsX ? this.playerX : this.playerZ,
          lockedCorridor: Boolean(t.lockedCorridor),
          windowRadius: 220,
        });
        const baseWrapZ = nextWrap.baseWrapZ;
        let wrapZ = baseWrapZ;
        for (let step = 0; step < 5; step++) {
          const candidateZ = THREE.MathUtils.clamp(
            baseWrapZ - nextDir * step * 22,
            nextWrap.effMinZ,
            nextWrap.effMaxZ,
          );
          if (this.isTrafficSpawnSafe(nextCorridor, nextLaneOffset, candidateZ, 18, t)) {
            wrapZ = candidateZ;
            break;
          }
        }
        t.corridor = nextCorridor;
        t.axis = nextIsX ? 'x' : 'z';
        t.dir = nextDir;
        t.laneOffset = nextLaneOffset;
        t.targetLaneOffset = nextLaneOffset;
        t.overtaking = false;
        finalAlong = wrapZ;
        t.lastStopId = undefined;
        wrapped = true;
      }

      const activeCorridor = t.corridor ?? 'main';
      const activeIsX = (t.axis ?? (this.isRouteXAxis(activeCorridor) ? 'x' : 'z')) === 'x';
      const centerLat = this.corridorCenterX(activeCorridor, finalAlong);
      if (activeIsX) {
        t.x = finalAlong;
        t.z = centerLat + t.laneOffset;
      } else {
        t.x = centerLat + t.laneOffset;
        t.z = finalAlong;
      }

      // Near connected graph nodes, hand movement to the lane-aware waypoint
      // follower. It steers through axis-changing junctions with bounded yaw
      // rate and reduces speed for sharper turns; distant traffic retains the
      // existing corridor and flyover movement until it reaches its route.
      const waypointStep = !t.lockedCorridor && !performingSafeReverse
        ? stepTrafficWaypointNavigation(
            t.cityRoute,
            t.cityWaypointState?.active ? t.prevX : t.x,
            t.cityWaypointState?.active ? t.prevZ : t.z,
            t.heading,
            t.curSpeed,
            plan.targetSpeed,
            dt,
            t.cityWaypointState,
          )
        : null;
      if (waypointStep) {
        if (waypointStep.completed) {
          t.cityRoute = undefined;
          t.cityRouteRevision = -1;
          t.cityWaypointState = undefined;
        } else {
          t.cityWaypointState = waypointStep.state;
          t.x = waypointStep.x;
          t.z = waypointStep.z;
          t.curSpeed = Math.min(t.curSpeed, waypointStep.speedLimit);
        }
      } else if (t.cityWaypointState?.active) {
        t.cityWaypointState = undefined;
      }

      // Sweep the complete vehicle footprint against static world geometry. This
      // prevents AI traffic tunnelling through buildings, walls, stalls and roadblocks.
      const trafficSpec = VEHICLE_BOX_SPECS[t.kind];
      // The circumscribed radius covers the full vehicle length as well as its width;
      // using only half-width allowed long buses and trucks to clip their front/rear
      // corners through walls while the centre point remained clear.
      const trafficRadius = Math.hypot(trafficSpec.halfW, trafficSpec.halfL) * 0.84;
      const staticHit = this.sweepStaticColliders(
        t.prevX,
        t.prevZ,
        t.x,
        t.z,
        trafficRadius,
        groundHeightAt(t.prevX, t.prevZ) + 0.9,
        groundHeightAt(t.x, t.z) + 0.9,
      );
      if (staticHit.hit) {
        t.x = staticHit.x + staticHit.nx * 0.06;
        t.z = staticHit.z + staticHit.nz * 0.06;
        t.curSpeed = 0;
        t.stunTimer = Math.max(t.stunTimer, 0.55);
        t.targetLaneOffset = activeIsX
          ? t.z - this.corridorCenterX(activeCorridor, t.x)
          : t.x - this.corridorCenterX(activeCorridor, t.z);
        t.laneOffset = t.targetLaneOffset;
        finalAlong = activeIsX ? t.x : t.z;
      }

      const dStep = 1.0;
      const dLatRoad =
        this.corridorCenterX(activeCorridor, finalAlong + dStep) -
        this.corridorCenterX(activeCorridor, finalAlong - dStep);
      const speedScale = Math.max(2.5, t.curSpeed);
      if (activeIsX) {
        const vxTotal = t.dir * speedScale;
        const vzTotal = t.dir * (dLatRoad / (2 * dStep)) * speedScale + (wrapped ? 0 : latVel);
        t.heading = headingFromVelocityXZ(vxTotal, vzTotal);
      } else {
        const vxTotal = t.dir * (dLatRoad / (2 * dStep)) * speedScale + (wrapped ? 0 : latVel);
        const vzTotal = t.dir * speedScale;
        t.heading = headingFromVelocityXZ(vxTotal, vzTotal);
      }
      if (waypointStep && !waypointStep.completed) t.heading = waypointStep.heading;
      if (wrapped) {
        t.prevX = t.x;
        t.prevZ = t.z;
        t.prevHeading = t.heading;
      }

      // Spin traffic vehicle wheels properly forward (respecting GLB wheelSpinSign)
      if (t.wheels && t.wheels.length > 0) {
        const wRadius = t.kind === 'truck' || t.kind === 'shuttle' ? 0.5 : t.kind === 'bicycle' ? 0.34 : 0.42;
        const ws = (t.curSpeed * dt) / wRadius;
        for (const w of t.wheels) {
          w.rotation.x -= ws * ((w.userData.wheelSpinSign as number) ?? 1);
        }
      }

      // Civilian traffic interacts with obstacles too (cones scatter, solid barriers stop traffic briefly)
      for (const o of this.roadObstacles) {
        if (o.scattered || o.cooldown > 0) continue;
        const od = Math.hypot(t.x - o.x, t.z - o.z);
        if (od < o.def.radius + 1.2) {
          if (o.def.kind === 'cone' || o.def.kind === 'crate') {
            o.scattered = true;
            o.cooldown = 3.0;
            o.vx = -Math.sin(t.heading) * 8 + (Math.random() - 0.5) * 3;
            o.vy = 5;
            o.vz = -Math.cos(t.heading) * 8 + (Math.random() - 0.5) * 3;
            o.rotSpeed = 7;
            t.curSpeed *= 0.85;
          } else if (o.def.kind === 'solidBarrier' || o.def.kind === 'parkedSedan') {
            t.curSpeed = 0;
            t.stunTimer = 1.4;
          }
        }
      }

      // Persistent static obstructions are treated differently from ordinary queues:
      // after sustained immobility, close the nearest graph edge and re-route while
      // retaining the actor's destination whenever an alternate path exists.
      const recoveryStep = stepTrafficRecovery(t.recoveryState, {
        dt,
        obstructionAhead: plan.blockedByObstacle || plan.carriagewayBlocked || staticHit.hit || roadblockStop,
        // A single blocked lane should not close an entire mapped road edge.
        // Only carriageway-wide or confirmed static roadblocks justify closure.
        // A full carriageway occupied by stationary traffic may be a signal queue,
        // not a physical closure. Only static geometry/roadblocks should close the graph edge.
        roadClosureRecommended: plan.blockedByObstacle || staticHit.hit || roadblockStop,
        madeProgress: Math.hypot(t.x - t.prevX, t.z - t.prevZ) > Math.max(0.05, dt * 0.75),
        rearClear: isTrafficReversePathClear(
          this.trafficObbIdx[idx],
          activeIsX ? 'x' : 'z',
          t.x, t.z, t.dir, this.solidObbScratch, this.laneObstacleScratch, 8,
        ),
      });
      t.recoveryState = recoveryStep.state;
      if (recoveryStep.shouldReplan) {
        if (recoveryStep.shouldCloseRoad) this.cityTrafficControl.setRoadClosureNear(t.x, t.z, 38, 55);
        this.refreshTrafficActorRoute(t);
        // Give the new route/lane assignment a short settling interval; do not
        // force an unsafe reverse manoeuvre into adjacent or oncoming traffic.
        t.laneChangeCooldown = Math.max(t.laneChangeCooldown ?? 0, 1.6);
      }

      // Update scratch OBB with stepped position & velocity for exact solid pairwise solver
      const obbIdx = this.trafficObbIdx[idx];
      if (obbIdx >= 0) {
        const body = this.solidObbScratch[obbIdx];
        body.previousX = t.prevX;
        body.previousZ = t.prevZ;
        body.x = t.x;
        body.z = t.z;
        body.heading = t.heading;
        body.speed = t.curSpeed;
        body.laneOffset = t.laneOffset;
        body.elevation = (t.flyoverId
          ? (getGradeSeparatedRoadSample(t.x, t.z)?.elevation ?? groundHeightAt(t.x, t.z))
          : groundHeightAt(t.x, t.z)) + 0.9;
        body.halfHeight = 0.9;
      }
    }

    // Continuous pair detection catches high-speed crossings that endpoint OBB overlap misses.
    resolveSweptVehiclePairs(this.solidObbScratch, playerBodyIndex);
    // Resolve any remaining endpoint penetration with the established OBB solver.
    resolveSolidVehiclePairs(this.solidObbScratch, 2, playerBodyIndex);
    if (playerBodyIndex >= 0 && this.running && !this.paused && !this.rocketActive) {
      const playerPush = resolvePlayerObbPush(this.solidObbScratch, playerBodyIndex);
      if (playerPush.hitCount > 0) {
        const pBody = this.solidObbScratch[playerBodyIndex];
        const safePos = this.resolveStaticColliders(pBody.x, pBody.z, pColSpec.sweptRadius, this.playerY + 0.9);
        this.playerX = safePos.x;
        this.playerZ = safePos.z;
      }
    }

    // Dynamic pair separation can push a vehicle into a wall after its movement
    // sweep has already completed. Revalidate every AI body at its actual road/deck
    // elevation before writing positions back to the simulation agents.
    resolveVehicleBodiesAgainstStaticColliders(
      this.solidObbScratch,
      (x, z, radius, elevation) => this.resolveStaticColliders(x, z, radius, elevation),
      playerBodyIndex,
    );

    // Write back resolved non-overlapping positions & speeds and sync meshes
    for (let idx = 0; idx < this.trafficActors.length; idx++) {
      const t = this.trafficActors[idx];
      if (!t.active) continue;
      const obbIdx = this.trafficObbIdx[idx];
      if (obbIdx >= 0) {
        const body = this.solidObbScratch[obbIdx];
        t.x = body.x;
        t.z = body.z;
        t.curSpeed = body.speed;
        t.heading = body.heading;
        if (t.regionalPath) {
          const path = t.regionalPath;
          const dx = path.toX - path.fromX;
          const dz = path.toZ - path.fromZ;
          const lengthSq = dx * dx + dz * dz || 1;
          path.progress = THREE.MathUtils.clamp(
            ((t.x - path.fromX) * dx + (t.z - path.fromZ) * dz) / lengthSq,
            0.06, 0.94,
          );
        }
        if (body.staticCollisionResolved) t.stunTimer = Math.max(t.stunTimer, 0.55);
      }
      const trafficSurfaceY = t.flyoverId
        ? (getGradeSeparatedRoadSample(t.x, t.z)?.elevation ?? groundHeightAt(t.x, t.z))
        : groundHeightAt(t.x, t.z);
      t.mesh.position.set(t.x, trafficSurfaceY, t.z);
      t.mesh.rotation.y = t.heading;

      if (t.mesh.visible && this.running && !this.paused && !this.rocketActive && (this.vehicleMode === 'car' || this.vehicleMode === 'truck')) {
        const tSpec = VEHICLE_BOX_SPECS[t.kind];
        const hitRadius = (pColSpec.halfW + tSpec.halfW) * 0.78 + (t.kind === 'bicycle' ? 0.4 : 0.7);
        const verticallyOverlapping = Math.abs((this.playerY + 0.9) - (trafficSurfaceY + 0.9)) < 1.8;
        const tSeg = closestPointOnSegmentXZ(this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, t.x, t.z);
        if (verticallyOverlapping && tSeg.distSq < hitRadius * hitRadius && t.hitCooldown <= 0) {
          const dx = tSeg.x - t.x;
          const dz = tSeg.z - t.z;
          const d = Math.hypot(dx, dz);
          t.hitCooldown = 0.65;
          t.stunTimer = t.kind === 'bicycle' ? 1.8 : 2.4;
          const distSafe = Math.max(0.1, d);
          const push = hitRadius + 0.15 - distSafe;
          this.playerX = tSeg.x + (dx / distSafe) * push;
          this.playerZ = tSeg.z + (dz / distSafe) * push;

          if (this.playerRole === 'police') this.policeCollisions++;
          this.boosting = false;
          this.breakCombo();
          this.cleanBonusMultiplier = Math.max(1.0, this.cleanBonusMultiplier - 0.2);

          if (t.kind === 'bicycle') {
            t.curSpeed = 0;
            const bikeImpactMs = Math.abs(this.playerSpeed) * 0.65;
            this.playerSpeed *= 0.65;
            this.crashDamage.applyVehicleToEntityImpact(
              `traffic_bike_${Math.round(t.x)}_${Math.round(t.z)}`,
              'person',
              Math.abs(this.playerSpeed),
              { x: -dx / distSafe, y: 0, z: -dz / distSafe },
              { x: t.x, y: trafficSurfaceY, z: t.z },
              'vehicleCollision',
            );
            this.applyVehicleImpactRoll(bikeImpactMs, dx / distSafe, dz / distSafe);
            this.crashDamage.applyPlayerVehicleImpact({
              impactSpeedMs: bikeImpactMs,
              normal: { x: dx / distSafe, y: 0, z: dz / distSafe },
              point: { x: this.playerX, y: this.playerY + 0.4, z: this.playerZ },
              source: 'bicycle',
            });
            this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.4, this.playerZ, 4);
            soundEngine.playImpact('scrape');
          } else {
            const contactNormalX = (t.x - tSeg.x) / distSafe;
            const contactNormalZ = (t.z - tSeg.z) / distSafe;
            const collision = resolvePlayerTrafficCollision({
              playerHeading: this.playerHeading,
              playerSpeed: this.playerSpeed,
              playerLateralSpeed: this.playerLateralSpeed,
              playerMass: pColSpec.mass,
              trafficHeading: t.heading,
              trafficSpeed: t.curSpeed,
              trafficMass: VEHICLE_BOX_SPECS[t.kind].mass,
              normalX: contactNormalX,
              normalZ: contactNormalZ,
              restitution: 0.06,
              friction: 0.32,
            });
            if (collision.collided) {
              this.playerSpeed = collision.playerSpeed;
              this.playerLateralSpeed = collision.playerLateralSpeed;
              t.curSpeed = collision.trafficSpeed;
              t.heading = collision.trafficHeading;
              t.mesh.rotation.y = t.heading;
              const trafficObbIndex = this.trafficObbIdx[idx];
              if (trafficObbIndex >= 0) {
                const trafficBody = this.solidObbScratch[trafficObbIndex];
                trafficBody.speed = t.curSpeed;
                trafficBody.heading = t.heading;
              }
              const impactSpeed = collision.impactSpeed;
              this.applyVehicleImpactRoll(impactSpeed, dx / distSafe, dz / distSafe);
              const trafficImpact = this.crashDamage.applyPlayerVehicleImpact({
                impactSpeedMs: impactSpeed,
                normal: { x: dx / distSafe, y: 0, z: dz / distSafe },
                point: { x: this.playerX, y: this.playerY + 0.55, z: this.playerZ },
                source: 'trafficVehicle',
              });
              this.crashDamage.applyVehicleToEntityImpact(
                `traffic_${t.kind}_${t.mesh.id}`,
                t.kind === 'truck' || t.kind === 'shuttle' ? 'truck' : 'car',
                impactSpeed,
                { x: -dx / distSafe, y: 0, z: -dz / distSafe },
                { x: t.x, y: trafficSurfaceY, z: t.z },
                'vehicleCollision',
              );
              if (this.inGetawayCar) {
                this.heavyCollisionAfterLanding = true;
              }
              this.cargoIntegrity = Math.max(
                15,
                this.cargoIntegrity - Math.round(Math.max(trafficImpact.appliedDamage, impactSpeed * 3.6 * 0.16) * 0.8),
              );
              this.hitstopTimer = 0.05;
              this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.55, this.playerZ, 12);
              soundEngine.playImpact('hard');
              this.vibrate(65);
            }
          }
        }
      }
    }

    // Law-enforcement vehicles use the same swept player-contact impulse as civilian traffic.
    // Keep this separate from the OBB depenetration pass: that pass intentionally skips
    // player pairs, so these contacts need explicit momentum exchange and damage handling.
    if (playerBodyIndex >= 0 && this.running && !this.paused && !this.rocketActive &&
        (this.vehicleMode === 'car' || this.vehicleMode === 'truck')) {
      const resolveLawVehicleHit = (
        actor: PoliceActor | DirectorateActor,
        kind: 'police' | 'directorate',
        actorId: string,
      ): void => {
        if (!actor.rig.root.visible || actor.hitCooldown > 0) return;
        const actorIndex = Number(actorId);
        const actorObbIndex = kind === 'police'
          ? this.policeObbIdx[actorIndex]
          : this.dirObbIdx[actorIndex];
        const actorBody = actorObbIndex >= 0 ? this.solidObbScratch[actorObbIndex] : undefined;
        const actorX = actorBody?.x ?? actor.x;
        const actorZ = actorBody?.z ?? actor.z;
        const actorHeading = actorBody?.heading ?? actor.heading;
        const actorSpeed = actorBody?.speed ?? actor.curSpeed;
        const actorSpec = VEHICLE_BOX_SPECS[kind];
        const hitRadius = (pColSpec.halfW + actorSpec.halfW) * 0.78 + 0.7;
        const actorSurfaceY = groundHeightAt(actorX, actorZ);
        if (Math.abs((this.playerY + 0.9) - (actorSurfaceY + 0.9)) >= 1.8) return;
        const segment = closestPointOnSegmentXZ(
          this.prevPlayerX, this.prevPlayerZ, this.playerX, this.playerZ, actorX, actorZ,
        );
        if (segment.distSq >= hitRadius * hitRadius) return;
        const dx = segment.x - actor.x;
        const dz = segment.z - actor.z;
        const distance = Math.hypot(dx, dz);
        const safeDistance = Math.max(0.1, distance);
        const collision = resolvePlayerTrafficCollision({
          playerHeading: this.playerHeading,
          playerSpeed: this.playerSpeed,
          playerLateralSpeed: this.playerLateralSpeed,
          playerMass: pColSpec.mass,
          trafficHeading: actorHeading,
          trafficSpeed: actorSpeed,
          trafficMass: actorSpec.mass,
          normalX: -dx / safeDistance,
          normalZ: -dz / safeDistance,
          restitution: 0.06,
          friction: 0.32,
        });
        if (!collision.collided) return;

        actor.hitCooldown = 0.65;
        actor.stunTimer = Math.max(actor.stunTimer, 1.1);
        this.playerSpeed = collision.playerSpeed;
        this.playerLateralSpeed = collision.playerLateralSpeed;
        actor.curSpeed = collision.trafficSpeed;
        actor.heading = collision.trafficHeading;
        actor.rig.root.rotation.y = actor.heading;
        if (actorBody) {
          actorBody.speed = actor.curSpeed;
          actorBody.heading = actor.heading;
        }

        const penetrationPush = hitRadius + 0.15 - safeDistance;
        if (penetrationPush > 0) {
          this.playerX = segment.x + (dx / safeDistance) * penetrationPush;
          this.playerZ = segment.z + (dz / safeDistance) * penetrationPush;
        }
        if (this.playerRole === 'police') this.policeCollisions++;
        this.boosting = false;
        this.breakCombo();
        this.cleanBonusMultiplier = Math.max(1.0, this.cleanBonusMultiplier - 0.2);
        const impactNormal = { x: dx / safeDistance, y: 0, z: dz / safeDistance };
        this.applyVehicleImpactRoll(collision.impactSpeed, impactNormal.x, impactNormal.z);
        const impact = this.crashDamage.applyPlayerVehicleImpact({
          impactSpeedMs: collision.impactSpeed,
          normal: impactNormal,
          point: { x: this.playerX, y: this.playerY + 0.55, z: this.playerZ },
          source: kind === 'police' ? 'policeVehicle' : 'directorateVehicle',
        });
        this.crashDamage.applyVehicleToEntityImpact(
          `${kind}_${actorId}`,
          'car',
          collision.impactSpeed,
          { x: -impactNormal.x, y: 0, z: -impactNormal.z },
          { x: actorX, y: actorSurfaceY, z: actorZ },
          'vehicleCollision',
        );
        this.cargoIntegrity = Math.max(
          15,
          this.cargoIntegrity - Math.round(Math.max(impact.appliedDamage, collision.impactSpeed * 3.6 * 0.16) * 0.8),
        );
        this.hitstopTimer = 0.05;
        this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.55, this.playerZ, 12);
        soundEngine.playImpact('hard');
        this.vibrate(65);
      };

      for (let i = 0; i < this.policeActors.length; i++) {
        const actor = this.policeActors[i];
        if (this.policeObbIdx[i] >= 0) resolveLawVehicleHit(actor, 'police', String(i));
      }
      for (let i = 0; i < this.directorateActors.length; i++) {
        const actor = this.directorateActors[i];
        if (this.dirObbIdx[i] >= 0) resolveLawVehicleHit(actor, 'directorate', String(i));
      }
    }

    // Write back resolved AI Police / Directorate / Hover Bike separations too
    for (let i = 0; i < this.policeActors.length; i++) {
      const obbIdx = this.policeObbIdx[i];
      if (obbIdx < 0) continue;
      const p = this.policeActors[i];
      const b = this.solidObbScratch[obbIdx];
      if (!b) continue;
      p.x = b.x;
      p.z = b.z;
      p.curSpeed = b.speed;
      p.heading = b.heading;
      if (b.staticCollisionResolved) p.stunTimer = Math.max(p.stunTimer, 0.55);
      p.rig.root.position.set(p.x, groundHeightAt(p.x, p.z), p.z);
    }
    for (let i = 0; i < this.directorateActors.length; i++) {
      const obbIdx = this.dirObbIdx[i];
      if (obbIdx < 0) continue;
      const d = this.directorateActors[i];
      const b = this.solidObbScratch[obbIdx];
      if (!b) continue;
      d.x = b.x;
      d.z = b.z;
      d.curSpeed = b.speed;
      d.heading = b.heading;
      if (b.staticCollisionResolved) d.stunTimer = Math.max(d.stunTimer, 0.55);
      d.rig.root.position.set(d.x, groundHeightAt(d.x, d.z), d.z);
    }
    for (let i = 0; i < this.hoverBikeActors.length; i++) {
      const obbIdx = this.hbObbIdx[i];
      if (obbIdx < 0) continue;
      const hb = this.hoverBikeActors[i];
      const b = this.solidObbScratch[obbIdx];
      if (!b) continue;
      hb.x = b.x;
      hb.z = b.z;
      hb.curSpeed = b.speed;
      if (b.staticCollisionResolved) hb.stunTimer = Math.max(hb.stunTimer, 0.45);
      hb.rig.root.position.set(hb.x, groundHeightAt(hb.x, hb.z), hb.z);
    }

    // Ground Cargo Robots (yield cleanly at shared road crossings)
    for (const r of this.cargoRobots) {
      if (!r.mesh.visible) continue;
      const nearCrossing = r.crossingZ !== undefined && Math.abs(r.z - r.crossingZ) < 6;
      const playerNearCrossing = Math.hypot(this.playerX - r.x, this.playerZ - r.z) < 14;
      const yieldForTraffic = nearCrossing && (this.lightState === 'green' || playerNearCrossing);
      if (!yieldForTraffic) {
        r.z += r.dir * r.speed * dt;
        if (r.z <= r.minZ) {
          r.z = r.minZ;
          r.dir = 1;
        } else if (r.z >= r.maxZ) {
          r.z = r.maxZ;
          r.dir = -1;
        }
      }
      r.mesh.position.set(r.x, groundHeightAt(r.x, r.z), r.z);
      r.mesh.rotation.y = r.dir === -1 ? 0 : Math.PI;
    }

    // Overhead Delivery & Maintenance Drones (strictly outside Chisamba runway airspace)
    for (const d of this.cityDrones) {
      if (!d.mesh.visible) continue;
      d.phase += dt * (d.speedMs / 85);
      const t = 0.5 - 0.5 * Math.cos(d.phase);
      const dx = THREE.MathUtils.lerp(d.startX, d.endX, t);
      const dz = Math.max(DRONE_MIN_SAFE_Z, THREE.MathUtils.lerp(d.startZ, d.endZ, t));
      const dy = d.altitudeY + Math.sin(this.elapsed * 2.1 + d.phase) * 0.45;
      d.mesh.position.set(dx, dy, dz);
      const forwardSign = Math.sin(d.phase) >= 0 ? 1 : -1;
      d.mesh.rotation.y = Math.atan2(
        (d.endX - d.startX) * forwardSign,
        (d.endZ - d.startZ) * forwardSign,
      ) + Math.PI;
    }

    this.businessPedRebalanceTimer -= dt;
    const movedSincePedRebalance = Number.isFinite(this.lastPedRebalanceX)
      ? Math.hypot(this.playerX - this.lastPedRebalanceX, this.playerZ - this.lastPedRebalanceZ)
      : 999;
    if (this.businessPedRebalanceTimer <= 0 || movedSincePedRebalance > 42) {
      this.rebalanceBusinessPedestrians(false);
    }

    const canTriggerPedNearMiss =
      !this.showcaseActive &&
      this.running &&
      !this.paused &&
      !this.rocketActive &&
      (this.vehicleMode === 'car' || this.vehicleMode === 'truck');

    const sirenOrBoostActive = this.boosting || this.pursuitLevel > 0 || this.plateAlertActive;
    if ((this.pursuitLevel > 0 || this.plateAlertActive) && this.elapsed - this.lastPedSirenBroadcastSec > 2.2) {
      this.lastPedSirenBroadcastSec = this.elapsed;
      this.pushPedestrianChaosEvent('siren', this.playerX, this.playerZ, 36, 0.65);
    }
    this.activeChaosEvents = this.activeChaosEvents.filter((ev) => this.elapsed - ev.createdAtSec < 8.0);

    const frameIdx = this.pedFrameCounter++;
    stepBusinessPedestrians(this.businessPedPool, this.businessSidewalkZones, {
      dt,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerSpeed: this.playerSpeed,
      playerInVehicle: this.vehicleMode === 'car' || this.vehicleMode === 'truck',
      canTriggerNearMiss: canTriggerPedNearMiss,
      playerHeading: this.playerHeading,
      nearbyVehicles: this.solidObbScratch,
      sirenOrBoostActive,
      crossingSignals: Object.fromEntries(CITY_SIGNAL_JUNCTIONS.map((junction) => [
        junction.id,
        this.cityTrafficControl.getSignalAspect(junction.id, 'eastWest', this.cityTrafficControl.getCoordinatedSignalOffset(junction.id)),
      ])) as Record<string, 'green' | 'amber' | 'red'>,
      staticColliders: this.staticColliders,
      navGraph: this.businessNavGraph ?? undefined,
      clockHour: this.trafficDensityManager.getClockHour(),
      chaosEvents: this.activeChaosEvents,
      elapsedSec: this.elapsed,
      anchorPoints: this.getCoopSyncAnchorPoints(),
      frameIndex: frameIdx,
      enableStaggeredLod: true,
    });

    const camForward = new THREE.Vector3();
    this.camera.getWorldDirection(camForward);
    const camFwdX = camForward.x;
    const camFwdZ = camForward.z;
    const camFwdLen = Math.hypot(camFwdX, camFwdZ) || 1;
    const normCamX = camFwdX / camFwdLen;
    const normCamZ = camFwdZ / camFwdLen;
    const playerInGroundVehicle = this.vehicleMode === 'car' || this.vehicleMode === 'truck';
    const playerVehicleProbe = playerInGroundVehicle
      ? { x: this.playerX, z: this.playerZ, speed: this.playerSpeed, heading: this.playerHeading, active: true }
      : undefined;

    for (const p of this.pedestrians) {
      if (!p.crosswalk && p.poolIndex !== undefined) {
        const ag = this.businessPedPool[p.poolIndex];
        p.active = Boolean(ag && ag.active);
        if (!ag || !ag.active) {
          p.mesh.visible = false;
          continue;
        }

        p.x = ag.x;
        p.z = ag.z;
        p.stepAsideTimer = ag.stepAsideTimer;
        p.headLookYaw = ag.headLookYaw;
        p.reactionKind = ag.reactionKind;

        const dxCam = ag.x - this.camera.position.x;
        const dzCam = ag.z - this.camera.position.z;
        const camDist = Math.hypot(ag.x - this.playerX, ag.z - this.playerZ);
        const camDistLen = Math.hypot(dxCam, dzCam) || 1;
        const forwardDot = (dxCam * normCamX + dzCam * normCamZ) / camDistLen;
        const frustumCulled =
          camDist > PEDESTRIAN_CONFIG.performance.lodFarDistM ||
          (camDist > 26 && forwardDot < -0.22);

        p.mesh.visible = !frustumCulled;
        if (!frustumCulled) {
          const baseStature = (p.mesh.userData.baseStature as number) || 1;
          p.mesh.scale.setScalar(ag.statureScale * baseStature);
          p.mesh.userData.hasHeadBasket = ag.hasHeadBasket;
          const pedRig = p.mesh.userData.charRig as PlayerCharacterRig | undefined;
          if (ag.dailyState === 'ragdoll' || ag.dailyState === 'injured') {
            p.mesh.position.set(ag.ragdoll.x, ag.ragdoll.y, ag.ragdoll.z);
            p.mesh.rotation.y = ag.ragdoll.yaw;
            if (pedRig) poseRagdollCharacterRig(pedRig, ag.ragdoll, this.elapsed);
          } else {
            p.mesh.position.set(ag.x, this.marketPavementFloorY(ag.x, ag.z), ag.z);
            p.mesh.rotation.y = ag.heading;
            const farTier = camDist >= PEDESTRIAN_CONFIG.performance.lodMidDistM;
            const shouldStepPose = !farTier || ((ag.id + frameIdx) % 3 === 0);
            if (pedRig && shouldStepPose) {
              const poseName =
                ag.dailyState === 'sitting'
                  ? 'sit'
                  : ag.isMoving
                    ? 'walk'
                    : 'stand';
              posePlayerCharacter(
                pedRig,
                poseName,
                ag.stridePhase,
                0,
                ag.currentSpeed >= 2.45,
                ag.headLookYaw,
                ag.reactionKind,
                farTier ? dt * 3 : dt,
                {
                  actualSpeedMs: ag.currentSpeed,
                  turnLeanRad: ag.turnLean,
                  headLookPitch: ag.headLookPitch,
                  animStyle: ag.animStyle,
                },
              );
            }
          }
        }

        // Business-district pedestrians have physical contact response against AI traffic & player.
        if (ag.dailyState !== 'ragdoll' && ag.dailyState !== 'injured') {
          for (const traffic of this.trafficActors) {
            if (!traffic.active || traffic.curSpeed < 1.2) continue;
            const contact = Math.hypot(traffic.x - ag.x, traffic.z - ag.z);
            if (contact >= VEHICLE_BOX_SPECS[traffic.kind].halfW + 0.56) continue;
            const awayX = contact > 0.001 ? (ag.x - traffic.x) / contact : Math.sin(traffic.heading);
            const awayZ = contact > 0.001 ? (ag.z - traffic.z) / contact : Math.cos(traffic.heading);
            const tSpeed = Math.abs(traffic.curSpeed);
            traffic.curSpeed = 0;
            traffic.stunTimer = Math.max(traffic.stunTimer, 1.4);
            triggerBusinessPedestrianImpact(ag, tSpeed, awayX, awayZ);
            this.pushPedestrianChaosEvent('pedestrianHit', ag.x, ag.z, 30, 0.85);
            break;
          }
        }

        if (canTriggerPedNearMiss && ag.dailyState !== 'ragdoll' && ag.dailyState !== 'injured') {
          const contactDist = Math.hypot(this.playerX - ag.x, this.playerZ - ag.z);
          if (contactDist < 1.35 && Math.abs(this.playerSpeed) > 1.2 && ag.stepAsideTimer <= 0) {
            const impactSpeed = Math.abs(this.playerSpeed);
            const awayX = contactDist > 0.001 ? (ag.x - this.playerX) / contactDist : Math.sin(this.playerHeading);
            const awayZ = contactDist > 0.001 ? (ag.z - this.playerZ) / contactDist : Math.cos(this.playerHeading);
            triggerBusinessPedestrianImpact(ag, impactSpeed, awayX, awayZ);
            this.crashDamage.applyVehicleToEntityImpact(
              `ped_${ag.id}`,
              'person',
              impactSpeed,
              { x: awayX, y: 0, z: awayZ },
              { x: ag.x, y: groundHeightAt(ag.x, ag.z), z: ag.z },
              'pedestrianHit',
            );
            this.pushPedestrianChaosEvent('pedestrianHit', ag.x, ag.z, 34, 0.95);
            this.playerSpeed = 0;
            this.boosting = false;
            this.applyDamage(Math.min(24, Math.round(impactSpeed * 2.2)));
            this.breakCombo();
            this.cleanBonusMultiplier = 1.0;
            soundEngine.playImpact('hard');
            this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.35, this.playerZ, 4);
            this.vibrate(85);
            if (this.playerRole === 'driver') {
              this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'Pedestrian collision');
              this.triggerPolicePursuit(
                'Pedestrian collision! Stop and yield to road users. Malawi Police 990 alerted!',
                'Ngozi ndi woyenda pansi! Imani ndi kupereka njira. Apolisi 990 achenjezedwa!',
              );
            }
          }
        }

        if (ag.nearMissTriggered && canTriggerPedNearMiss) {
          this.ringPoints = Math.max(0, this.ringPoints - 150);
          this.breakCombo();
          this.cleanBonusMultiplier = 1.0;
          this.playerSpeed *= 0.42;
          this.boosting = false;
          soundEngine.playChime('warning');
          this.vibrate(45);
          if (this.playerRole === 'driver') {
            this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'Market Pedestrian Crossing');
            this.triggerPolicePursuit(
              'Pedestrian near-miss (-150 pts, bonus reset)! Malawi Police 990 alerted!',
              'Mwapanikiza woyenda pansi (-150 pts)! Apolisi 990 akubwera!',
            );
          }
        }
        continue;
      }

      if (!p.active) {
        p.mesh.visible = false;
        continue;
      }
      if (Math.abs(this.playerZ - p.z) > 125 || Math.abs(this.playerX - p.x) > 125) {
        p.mesh.visible = false;
        continue;
      }
      p.mesh.visible = true;
      p.reactionCooldown = Math.max(0, p.reactionCooldown - dt);

      // Scan nearby traffic, law, and player vehicles within awareness radius for crosswalk reactions
      let cwHasFocus = false;
      let cwFocusX = 0;
      let cwFocusZ = 0;
      let cwFocusDist = Infinity;
      let cwFocusSpeed = 0;
      let cwFocusApproaching = false;
      let cwBestScore = -1e9;
      const cwMaxRadius = sirenOrBoostActive ? 18.0 : 14.0;

      for (let v = 0; v < this.solidObbScratch.length; v++) {
        const veh = this.solidObbScratch[v];
        const dx = p.x - veh.x;
        const dz = p.z - veh.z;
        const distSq = dx * dx + dz * dz;
        if (distSq > cwMaxRadius * cwMaxRadius) continue;
        const dist = Math.sqrt(distSq);
        const absSpd = Math.abs(veh.speed);
        const sign = veh.speed >= 0 ? 1 : -1;
        const fx = -Math.sin(veh.heading) * sign;
        const fz = -Math.cos(veh.heading) * sign;
        const approaching = absSpd > 0.8 && dist > 0.01 && (dx * fx + dz * fz) / dist > 0.2;
        const score = (cwMaxRadius - dist) + (approaching ? 5 : 0) + (veh.id === 'player' ? 2 : 0);
        if (score > cwBestScore) {
          cwBestScore = score;
          cwHasFocus = true;
          cwFocusX = veh.x;
          cwFocusZ = veh.z;
          cwFocusDist = dist;
          cwFocusSpeed = absSpd;
          cwFocusApproaching = approaching;
        }
      }

      if (
        cwHasFocus &&
        p.stepAsideTimer <= 0 &&
        p.reactionTimer <= 0 &&
        p.reactionCooldown <= 0 &&
        ((cwFocusApproaching && cwFocusSpeed > 4.5 && cwFocusDist < 12.0) ||
          (playerInGroundVehicle && cwFocusDist < 6.8 && Math.abs(this.playerSpeed) <= 4.5))
      ) {
        p.reactionTimer = 1.4;
        p.reactionCooldown = 4.5;
        p.reactionKind = 'pauseWatch';
      }

      const prevPedX = p.x;
      const prevPedZ = p.z;
      let cwActualSpeed = 0;
      if (p.stepAsideTimer > 0) {
        p.stepAsideTimer = Math.max(0, p.stepAsideTimer - dt);
        const safeSideX = p.baseX >= 0 ? 10.8 : -10.8;
        p.x = THREE.MathUtils.damp(p.x, safeSideX, 6, dt);
        cwActualSpeed = Math.abs(p.x - prevPedX) / Math.max(0.001, dt);
        p.reactionKind = p.reactionTimer > 0 && p.reactionKind === 'startled' ? 'startled' : 'yieldSidewalk';
        p.reactionTimer = Math.max(0, p.reactionTimer - dt);
      } else if (p.reactionTimer > 0) {
        p.reactionTimer = Math.max(0, p.reactionTimer - dt);
        p.reactionKind = 'pauseWatch';
        if (cwHasFocus) {
          const watchHeading = Math.atan2(-(cwFocusX - p.x), -(cwFocusZ - p.z));
          p.mesh.rotation.y += shortestAngleDelta(watchHeading, p.mesh.rotation.y) * Math.min(1, dt * 3.0);
        }
      } else {
        const targetCrossX = (p.crossingSideX ?? p.baseX) >= 0 ? -8.5 : 8.5;
        const safety = evaluateCrossingVehicleSafety(
          p.x,
          p.z,
          targetCrossX,
          p.z,
          this.solidObbScratch,
          playerVehicleProbe,
        );
        const crossing = stepSignalisedCrossing(
          {
            x: p.x,
            sideX: p.crossingSideX ?? p.baseX,
            crossedThisPhase: p.crossedThisSignalPhase ?? false,
          },
          this.cityTrafficControl.getSignalAspect(
            p.crossingJunctionId ?? 'sig_old_town',
            'eastWest',
            this.cityTrafficControl.getCoordinatedSignalOffset(p.crossingJunctionId ?? 'sig_old_town'),
          ),
          dt,
          8.5,
          1.48,
          safety.safeToCross,
        );
        p.x = crossing.x;
        p.crossingSideX = crossing.sideX;
        p.crossedThisSignalPhase = crossing.crossedThisPhase;
        cwActualSpeed = crossing.speedMs;
        if (crossing.isMoving) p.phase += dt * (crossing.speedMs * 2.2);
        p.reactionKind = cwHasFocus ? 'headTurn' : 'none';
      }
      const cwFloorY = this.marketPavementFloorY(p.x, p.z);
      p.mesh.position.set(p.x, cwFloorY, p.z);

      // Crosswalk users are physical road users. If an AI car reaches one, the
      // vehicle brakes and the pedestrian recoils instead of both passing through.
      for (const traffic of this.trafficActors) {
        if (!traffic.active || traffic.curSpeed < 1.0) continue;
        const contact = Math.hypot(traffic.x - p.x, traffic.z - p.z);
        const contactRadius = VEHICLE_BOX_SPECS[traffic.kind].halfW + 0.62;
        if (contact >= contactRadius) continue;
        const awayX = contact > 0.001 ? (p.x - traffic.x) / contact : Math.sin(traffic.heading);
        const awayZ = contact > 0.001 ? (p.z - traffic.z) / contact : Math.cos(traffic.heading);
        traffic.curSpeed = 0;
        traffic.stunTimer = Math.max(traffic.stunTimer, 1.0);
        p.x += awayX * 1.1;
        p.z += awayZ * 1.1;
        p.stepAsideTimer = 4.5;
        p.reactionKind = 'startled';
        p.reactionTimer = 1.8;
        p.reactionCooldown = 5.0;
        p.mesh.position.set(p.x, this.marketPavementFloorY(p.x, p.z), p.z);
        this.pushPedestrianChaosEvent('pedestrianHit', p.x, p.z, 26, 0.8);
        break;
      }

      const pedRig = p.mesh.userData.charRig as PlayerCharacterRig | undefined;
      if (pedRig) {
        const movedDist = Math.hypot(p.x - prevPedX, p.z - prevPedZ);
        const pedMoving = movedDist > 0.002;
        if (pedMoving) {
          const travelHeading = Math.atan2(-(p.x - prevPedX), -(p.z - prevPedZ));
          p.mesh.rotation.y += shortestAngleDelta(travelHeading, p.mesh.rotation.y) * Math.min(1, dt * 6.0);
        } else {
          const waitHeading = (p.crossingSideX ?? p.baseX) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
          p.mesh.rotation.y += shortestAngleDelta(waitHeading, p.mesh.rotation.y) * Math.min(1, dt * 3.5);
        }
        if (cwHasFocus) {
          const lookHeading = Math.atan2(-(cwFocusX - p.x), -(cwFocusZ - p.z));
          const targetYaw = THREE.MathUtils.clamp(
            shortestAngleDelta(lookHeading, p.mesh.rotation.y),
            -1.05,
            1.05,
          );
          p.headLookYaw += (targetYaw - p.headLookYaw) * Math.min(1, dt * 8.5);
        } else if (!pedMoving) {
          // Look both ways while waiting at the kerb
          const scanYaw = Math.sin(this.elapsed * 2.1 + p.phase) * 0.55;
          p.headLookYaw += (scanYaw - p.headLookYaw) * Math.min(1, dt * 4.5);
        } else {
          p.headLookYaw += (0 - p.headLookYaw) * Math.min(1, dt * 6.0);
          if (Math.abs(p.headLookYaw) < 0.015) p.headLookYaw = 0;
        }
        posePlayerCharacter(
          pedRig,
          pedMoving ? 'walk' : 'stand',
          p.phase,
          0,
          false,
          p.headLookYaw,
          p.reactionKind,
          dt,
          { actualSpeedMs: cwActualSpeed },
        );
      }

      if (canTriggerPedNearMiss) {
        const d = Math.hypot(this.playerX - p.x, this.playerZ - p.z);
        if (d < 1.35 && p.stepAsideTimer <= 0 && Math.abs(this.playerSpeed) > 1.0) {
          const impactSpeed = Math.abs(this.playerSpeed);
          const awayX = d > 0.001 ? (p.x - this.playerX) / d : Math.sin(this.playerHeading);
          const awayZ = d > 0.001 ? (p.z - this.playerZ) / d : Math.cos(this.playerHeading);
          p.x += awayX * 1.15;
          p.z += awayZ * 1.15;
          p.stepAsideTimer = 4.5;
          p.reactionKind = 'startled';
          p.reactionTimer = 1.8;
          p.reactionCooldown = 5.0;
          this.pushPedestrianChaosEvent('pedestrianHit', p.x, p.z, 30, 0.9);
          this.playerSpeed = 0;
          this.boosting = false;
          this.applyDamage(Math.min(24, Math.round(impactSpeed * 2.2)));
          this.breakCombo();
          this.cleanBonusMultiplier = 1.0;
          soundEngine.playImpact('hard');
          this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.35, this.playerZ, 4);
          this.vibrate(85);
          if (this.playerRole === 'driver') {
            this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'Pedestrian collision');
            this.triggerPolicePursuit(
              'Pedestrian collision! Stop and yield to road users. Malawi Police 990 alerted!',
              'Ngozi ndi woyenda pansi! Imani ndi kupereka njira. Apolisi 990 achenjezedwa!',
            );
          }
        } else if (d < 9.0 && d >= 1.85 && Math.abs(this.playerSpeed) > 3.5 && p.stepAsideTimer <= 0) {
          p.stepAsideTimer = 2.0;
          p.reactionKind = 'yieldSidewalk';
          p.reactionTimer = 0;
        }
        if (d < 1.85 && p.stepAsideTimer <= 0) {
          p.stepAsideTimer = 4.5;
          p.reactionKind = 'startled';
          p.reactionTimer = 1.6;
          p.reactionCooldown = 4.8;
          p.x = p.x >= 0 ? 11.2 : -11.2;
          this.ringPoints = Math.max(0, this.ringPoints - 150);
          this.breakCombo();
          this.cleanBonusMultiplier = 1.0;
          this.playerSpeed *= 0.42;
          this.boosting = false;
          soundEngine.playChime('warning');
          this.vibrate(45);
          if (this.playerRole === 'driver') {
            this.recordOffence('failureToStop', OFFENCE_FINES.failureToStop, 'Market Pedestrian Crossing');
            this.triggerPolicePursuit(
              'Pedestrian near-miss (-150 pts, bonus reset)! Malawi Police 990 alerted!',
              'Mwapanikiza woyenda pansi (-150 pts)! Apolisi 990 akubwera!',
            );
          }
        }
      }
    }

    this.updatePedestrianDebugOverlay();

    if (this.mercyNpc && this.mercyNpc.root.visible) {
      const mercyTargetX =
        this.activeStoryBeat && (this.activeStoryBeat.speaker || '').toLowerCase().includes('mercy')
          ? this.camera.position.x
          : this.playerX;
      const mercyTargetZ =
        this.activeStoryBeat && (this.activeStoryBeat.speaker || '').toLowerCase().includes('mercy')
          ? this.camera.position.z
          : this.playerZ;
      const dMercy = Math.hypot(this.playerX - CH1_LOCATIONS.mercyNpc.x, this.playerZ - CH1_LOCATIONS.mercyNpc.z);
      let mercyHeadYaw = 0;
      if (dMercy < 28) {
        const targetH = Math.atan2(
          -(mercyTargetX - CH1_LOCATIONS.mercyNpc.x),
          -(mercyTargetZ - CH1_LOCATIONS.mercyNpc.z),
        );
        const delta = shortestAngleDelta(targetH, this.mercyNpc.root.rotation.y);
        this.mercyNpc.root.rotation.y += delta * Math.min(1, dt * 4);
        mercyHeadYaw = THREE.MathUtils.clamp(delta * 0.65, -0.75, 0.75);
      }
      posePlayerCharacter(this.mercyNpc, 'stand', this.elapsed * 1.8, 0, false, mercyHeadYaw, 'none', dt);
    }
  }

  private repairVehicle(amount: number): void {
    this.playerHealth = Math.min(100, this.playerHealth + amount);
    this.vehicleDamage = repairVehicleComponents(this.vehicleDamage, amount);
    this.wheelIntegrity = repairWheelIntegrity(this.wheelIntegrity, amount);
    // A major workshop repair includes a safe jack-and-recover procedure for a rolled vehicle.
    if (amount >= 50 && this.vehicleStability.rolloverPhase === 'on-side') {
      this.vehicleStability = createVehicleStabilityState();
      resetVehiclePowertrainState(this.vehiclePowertrain);
      resetVehicleTurningState(this.vehicleTurning);
      resetVehicleSuspensionState(this.vehicleSuspension, this.playerY);
      this.lastSlideIntensity = 0;
    }
    this.crashDamage.playerVehicle.heal(amount);
    this.crashDamage.playerOccupant.heal(amount * 0.5);
  }

  private applyVehicleImpactRoll(impactSpeedMs: number, normalX: number, normalZ: number): void {
    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') return;
    const rightX = Math.cos(this.playerHeading);
    const rightZ = -Math.sin(this.playerHeading);
    const lateralNormal = normalX * rightX + normalZ * rightZ;
    const previousPhase = this.vehicleStability.rolloverPhase;
    applyVehicleRolloverImpulse(this.vehicleStability, impactSpeedMs, lateralNormal);
    // Rollover-entry damage is applied once, on the stable/wheel-lift -> rolling transition,
    // rather than every frame while the chassis continues rotating.
    if (previousPhase !== 'rolling' && previousPhase !== 'on-side' && this.vehicleStability.rolloverPhase === 'rolling') {
      const damage = computeRolloverImpactDamage(impactSpeedMs);
      if (damage > 0) {
        this.vehicleDamage = applyVehicleComponentDamage(this.vehicleDamage, damage, 'side');
        this.wheelIntegrity = damageWheelIntegrity(
          this.wheelIntegrity,
          impactSpeedMs,
          lateralNormal < 0 ? -1 : 1,
          0,
        );
        this.setAlertReason('Severe rollover impact — suspension and wheels damaged. Reach a garage for repairs.', 5.2);
      }
    }
  }

  private applyDamage(amount: number): void {
    const prevHp = this.playerHealth;
    this.playerHealth = Math.max(0, this.playerHealth - amount);
    if (!isAirVehicleMode(this.vehicleMode)) {
      this.vehicleDamage = applyVehicleComponentDamage(this.vehicleDamage, amount, 'front');
    }
    if (!this.applyingCrashDamageSync) {
      this.crashDamage.syncExternalVehicleHealth(this.playerHealth);
    }
    this.shakeIntensity = Math.min(1.5, this.shakeIntensity + 0.65);
    if (amount >= 8 && !isAirVehicleMode(this.vehicleMode) && this.elapsed - this.lastPedCrashBroadcastSec > 1.8) {
      this.lastPedCrashBroadcastSec = this.elapsed;
      this.pushPedestrianChaosEvent('crash', this.playerX, this.playerZ, 30, Math.min(1, amount / 24));
    }
    soundEngine.playChime('crash');
    if (prevHp > 25 && this.playerHealth > 0 && this.playerHealth <= 25) {
      soundEngine.triggerWarningDuck();
    }

    if (this.playerHealth <= 0) {
      const isAir = isAirVehicleMode(this.vehicleMode);
      if (isAir) {
        this.endRunWithResult(this.tookAirFireHit ? 'enemyHit' : 'aircraftDown');
      } else if (this.inGetawayCar) {
        this.endRunWithResult('wrecked');
      } else if (this.playerRole === 'driver') {
        if (!this.currentCarDisabled) {
          this.currentCarDisabled = true;
          this.playerSpeed = 0;
          this.boosting = false;
          this.vibrate([90, 40, 90]);
          soundEngine.triggerWarningDuck();
          this.emitRadio(
            'Engine Disabled',
            'Car disabled! Press [E] to exit on foot, evade pursuing officers & enter a green Spare Car or board the Dornier 228!',
            'Galimoto yaonongeka! Tulukani [E], thawani ndikulowa galimoto yobiriwira kapena Dornier 228!',
            'alert',
          );
        }
      } else {
        this.endRunWithResult('wrecked');
      }
    }
  }

  private stepAmbientRadio(dt: number): void {
    this.ambientRadioTimer -= dt;
    if (this.ambientRadioTimer <= 0) {
      this.ambientRadioTimer = 24;
      const zone = getZoneInfo(this.playerX, this.playerZ);
      if (zone.id === 'lakeshore') {
        this.emitRadio(
          'Radio Malawi 1',
          'Lakeshore gravel loop open. Light cars handle gravel better than heavy trucks.',
          'Msewu wa ku Nyanja uli bwino. Galimoto zopepuka zimathamanga bwino pa mchenga.',
          'info',
        );
      } else if (zone.id === 'hills') {
        this.emitRadio(
          'Blantyre Traffic',
          'Steep hillside grades ahead. Keep cargo steady and watch for 040 MG 003.',
          'Malo okwera ali patsogolo. Samalani katundu ndi galimoto ya 040 MG 003.',
          'info',
        );
      } else if (REACTIVE_NEWS_POOL.length > 0) {
        const dispatch = REACTIVE_NEWS_POOL[this.reactiveNewsCursor % REACTIVE_NEWS_POOL.length];
        this.reactiveNewsCursor++;
        this.emitRadio(dispatch.channel, dispatch.textEn, dispatch.textNy, dispatch.tone);
      }
    }
  }

  private updateChaseCamera(
    dt: number,
    overrideX?: number,
    overrideY?: number,
    overrideZ?: number,
    overrideHeading?: number,
    overridePitch?: number,
    overrideRoll?: number,
  ): void {
    const isAir = isAirVehicleMode(this.vehicleMode);
    const isFoot = this.vehicleMode === 'onFoot' || this.transitionKind !== 'none';

    if (this.stadiumState.insideStadium && this.stadiumState.watchingMatch && !this.photoModeActive) {
      const sx = SCORCHERS_STADIUM_CENTER.x - 42 + Math.sin(this.elapsed * 0.14) * 14;
      const sy = 22 + Math.sin(this.elapsed * 0.22) * 1.6;
      const sz = SCORCHERS_STADIUM_CENTER.z + 28;
      this.camera.position.lerp(new THREE.Vector3(sx, sy, sz), Math.min(1, dt * 3.5));
      this.camera.lookAt(
        SCORCHERS_STADIUM_CENTER.x + Math.sin(this.elapsed * 0.4) * 18,
        1.5,
        SCORCHERS_STADIUM_CENTER.z,
      );
      return;
    }

    const charRig = this.getActiveCharRig();
    const storyCloseup = Boolean(this.activeStoryBeat && this.running && !isAir);
    const speedNorm = THREE.MathUtils.clamp((Math.abs(this.playerSpeed) - 8) / 38, 0, 1);

    const targetX = this.transitionKind !== 'none' ? charRig.root.position.x : (overrideX ?? this.playerX);
    const targetY = this.transitionKind !== 'none' ? charRig.root.position.y : (overrideY ?? this.playerY);
    const targetZ = this.transitionKind !== 'none' ? charRig.root.position.z : (overrideZ ?? this.playerZ);
    const pitch = overridePitch ?? this.playerPitch;
    const roll = overrideRoll ?? this.playerRoll;
    const heading = overrideHeading ?? this.playerHeading;

    const shakeMult = this.assistSettings.reducedMotion
      ? 0
      : THREE.MathUtils.clamp(this.accessibility.shakeScale ?? 1.0, 0, 1.5);
    const boostFov = (this.boosting || this.rocketActive ? 11.5 : 0) * Math.min(1.25, shakeMult);
    const nearMissFov = this.nearMissFovPulseTimer > 0 ? 3.8 * Math.min(1.2, shakeMult) : 0;
    const speedFov = this.assistSettings.reducedMotion
      ? 0
      : Math.min(14, pursuitSpeedFovAddDeg(this.playerSpeed) + this.proximityRushIntensity * 4.8);

    const lookBack = this.playerRole !== 'directorate' && this.keys.has('KeyB') && !isAir && !isFoot && !storyCloseup;
    const horizonLock = Boolean(this.accessibility.cockpitHorizonLock);
    const headBobEnabled = this.accessibility.cockpitHeadBob !== false;
    const blendStep = this.assistSettings.reducedMotion
      ? 1
      : Math.min(1, dt / Math.max(0.05, UI_CONFIG.motion.cameraBlendMs / 1000));
    this.camTransitionBlend = Math.min(1, this.camTransitionBlend + blendStep);
    const blendLambdaBoost = this.camTransitionBlend < 1 ? 1 + (1 - this.camTransitionBlend) * 1.4 : 1;

    const activeFirstPersonGround =
      !isAir && !isFoot && !storyCloseup && !lookBack && (this.playerCameraMode === 'cockpit' || this.playerCameraMode === 'hood');
    if (activeFirstPersonGround) {
      const hover = Boolean(this.getActiveHoverBikeRig());
      const isTruck = this.vehicleMode === 'truck' && this.playerRole === 'driver';
      _camEuler.set(pitch, heading, roll, 'YXZ');
      _camQuat.setFromEuler(_camEuler);

      let eyeBaseFov = 68;
      if (this.playerCameraMode === 'cockpit') {
        const eyeSpec = getCockpitEyeOffset(this.cosmetics.carModel, isTruck, hover);
        _camLocalOffset.set(eyeSpec.offset[0], eyeSpec.offset[1], eyeSpec.offset[2]);
        _camLocalLook.set(eyeSpec.look[0] + this.steerSmoothed * (isTruck ? 1.6 : 1.4), eyeSpec.look[1], eyeSpec.look[2]);
        eyeBaseFov = eyeSpec.baseFov;
      } else {
        // Bonnet / Hood cam
        if (hover) {
          _camLocalOffset.set(0, 1.22, -0.82);
          _camLocalLook.set(this.steerSmoothed * 1.5, 0.92, -20);
        } else if (isTruck) {
          _camLocalOffset.set(0, 1.75, -1.65);
          _camLocalLook.set(this.steerSmoothed * 1.6, 1.38, -22);
        } else {
          _camLocalOffset.set(0, 1.24, -1.08);
          _camLocalLook.set(this.steerSmoothed * 1.4, 0.96, -22);
        }
      }

      _camGoal.copy(_camLocalOffset).applyQuaternion(_camQuat).add(_lookGoal.set(targetX, targetY, targetZ));
      if (headBobEnabled && shakeMult > 0 && (speedNorm > 0.45 || this.shakeIntensity > 0.01)) {
        const microShake = (this.shakeIntensity * 0.4 + speedNorm * 0.012) * shakeMult;
        _camGoal.x += Math.sin(this.elapsed * 43) * microShake;
        _camGoal.y += Math.cos(this.elapsed * 37) * microShake * 0.7;
        this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
      } else {
        this.shakeIntensity = 0;
      }

      if (this.camTransitionBlend < 1) {
        const fpvLambda = 16 * blendLambdaBoost;
        this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, fpvLambda, dt);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, fpvLambda, dt);
        this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, fpvLambda, dt);
      } else {
        this.camera.position.copy(_camGoal);
      }
      _camLocalLook.applyQuaternion(_camQuat);
      this.currentTelemetryCameraLook.set(targetX + _camLocalLook.x, targetY + _camLocalLook.y, targetZ + _camLocalLook.z);
      this.camera.lookAt(this.currentTelemetryCameraLook);
      this.camBankRoll = THREE.MathUtils.damp(this.camBankRoll, horizonLock ? 0 : roll * 0.72, 10, dt);
      this.camera.rotation.z += this.camBankRoll;

      const fpvBase = clampCameraFov(this.accessibility.cameraFovDeg, eyeBaseFov);
      const targetFov = fpvBase + boostFov * 0.8 + nearMissFov + speedFov * 0.65;
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6.5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const airFollowDist =
      this.vehicleMode === 'airliner' || this.vehicleMode === 'cargoPlane'
        ? 28
        : this.vehicleMode === 'dornier228' || this.vehicleMode === 'businessJet' || this.vehicleMode === 'fighterJet'
          ? 24
          : 20.5;
    const proxHug = !this.assistSettings.reducedMotion && !storyCloseup ? this.proximityRushIntensity * 0.45 + speedNorm * 0.28 : 0;
    const isCinematic = !isFoot && !storyCloseup && this.playerCameraMode === 'cinematic';
    const isFarChase = !isAir && !isFoot && !storyCloseup && this.playerCameraMode === 'farChase';
    const followDist =
      (isAir ? airFollowDist : isFoot ? 5.6 : isCinematic ? 7.4 : isFarChase ? 13.8 : 10.2) *
      (storyCloseup ? 0.64 : 1.0 - (isAir ? 0.08 * this.proximityRushIntensity : 0));
    const pursuitDrop = !isAir && !isFoot && !storyCloseup
      ? this.boosting
        ? 0.14
        : this.pursuitLevel > 0
          ? 0.08
          : 0
      : 0;
    const followHeight =
      (isAir ? 9.5 : isFoot ? 2.5 : isCinematic ? 1.72 : isFarChase ? 5.4 : 4.1) *
      (storyCloseup ? 0.72 : 1.0 - proxHug * 0.14 - pursuitDrop);

    if (overrideHeading !== undefined) {
      this.smoothedCamHeading = overrideHeading;
    } else {
      const hDelta = shortestAngleDelta(this.playerHeading, this.smoothedCamHeading);
      this.smoothedCamHeading += hDelta * (1 - Math.exp(-(isAir ? 6 : 11.5) * dt));
    }
    const camSteerLookAhead =
      !this.assistSettings.reducedMotion && isAir && !storyCloseup && !lookBack
        ? this.steerSmoothed * speedNorm * 0.12
        : 0;
    const cinematicSweep = isCinematic && !lookBack ? Math.sin(this.elapsed * 0.48) * 0.42 : 0;
    const camHeading =
      this.smoothedCamHeading +
      (lookBack ? Math.PI : 0) +
      (storyCloseup ? 0.28 : 0) +
      camSteerLookAhead +
      cinematicSweep;

    const backX = Math.sin(camHeading) * followDist;
    const backZ = Math.cos(camHeading) * followDist;

    _camGoal.set(
      targetX + backX,
      Math.max(groundHeightAt(targetX + backX, targetZ + backZ) + (isCinematic ? 1.25 : 1.8), targetY + followHeight),
      targetZ + backZ,
    );

    // Pull camera cleanly inside tunnel walls/ceiling and subtly tighten FOV inside tunnels
    if (!isAir) {
      const camTunnel = sampleTunnelAt(_camGoal.x, _camGoal.y - 1.0, _camGoal.z);
      if (camTunnel.inTunnel && camTunnel.tunnel) {
        const maxCamLat = Math.max(2.0, camTunnel.tunnel.driveableHalfWidthM - 0.85);
        const clampedLat = THREE.MathUtils.clamp(camTunnel.lateralOffsetM, -maxCamLat, maxCamLat);
        _camGoal.x = camTunnel.nearestPoint.x + camTunnel.right.x * clampedLat;
        _camGoal.z = camTunnel.nearestPoint.z + camTunnel.right.z * clampedLat;
        _camGoal.y = Math.min(_camGoal.y, camTunnel.nearestPoint.y + camTunnel.tunnel.clearanceHeightM - 1.05);
      }
    }

    const rawBaseFov =
      (isAir ? 68 : isFoot ? 58 : isCinematic ? 54 : isFarChase ? 64 : 60) -
      (storyCloseup ? 8 : 0) -
      (this.inTunnel && !isAir ? 3.5 : 0);
    const baseFov = !isAir && !isFoot && !storyCloseup ? clampCameraFov(this.accessibility.cameraFovDeg, rawBaseFov) : rawBaseFov;
    const targetFov = baseFov + boostFov + nearMissFov + speedFov;
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5.2, dt);
    this.camera.updateProjectionMatrix();

    if (shakeMult > 0 && this.shakeIntensity > 0.005) {
      _camGoal.x += (Math.random() - 0.5) * this.shakeIntensity * shakeMult;
      _camGoal.y += (Math.random() - 0.5) * this.shakeIntensity * 0.7 * shakeMult;
      this.shakeIntensity = THREE.MathUtils.damp(this.shakeIntensity, 0, 8, dt);
    } else {
      this.shakeIntensity = 0;
    }

    // Subtle high-speed / proximity air buffet micro-motion
    if (headBobEnabled && shakeMult > 0 && !isFoot && (speedNorm > 0.65 || this.proximityRushIntensity > 0.35)) {
      const buffetAmp = (speedNorm * 0.035 + this.proximityRushIntensity * 0.055) * shakeMult;
      _camGoal.x += Math.sin(this.elapsed * 37) * buffetAmp;
      _camGoal.y += Math.cos(this.elapsed * 29) * buffetAmp * 0.65;
    }

    const posLambda = (isAir ? 5.5 : isFoot ? 7.5 : isCinematic ? 7.2 : 9) * blendLambdaBoost;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camGoal.x, lookBack ? 28 : posLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camGoal.y, lookBack ? 28 : posLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camGoal.z, lookBack ? 28 : posLambda, dt);

    const aheadDist = isAir ? 16 : isFoot ? 3.5 : isCinematic ? 6.5 : 8;
    const aheadX = -Math.sin(camHeading) * aheadDist;
    const aheadZ = -Math.cos(camHeading) * aheadDist;
    _lookGoal.set(targetX + aheadX, targetY + (isAir ? 1.5 : isCinematic ? 1.05 : 1.3), targetZ + aheadZ);
    this.currentTelemetryCameraLook.x = THREE.MathUtils.damp(this.currentTelemetryCameraLook.x, _lookGoal.x, lookBack ? 32 : 12, dt);
    this.currentTelemetryCameraLook.y = THREE.MathUtils.damp(this.currentTelemetryCameraLook.y, _lookGoal.y, lookBack ? 32 : 12, dt);
    this.currentTelemetryCameraLook.z = THREE.MathUtils.damp(this.currentTelemetryCameraLook.z, _lookGoal.z, lookBack ? 32 : 12, dt);
    this.camera.lookAt(this.currentTelemetryCameraLook);

    // Smooth horizon bank roll (gentle for road cars with no discontinuous lateral-sign snap)
    const desiredCamRoll =
      this.assistSettings.reducedMotion || horizonLock || isFoot || storyCloseup
        ? 0
        : isAir
          ? THREE.MathUtils.clamp(-this.playerRoll * 0.34, -0.22, 0.22)
          : THREE.MathUtils.clamp(-this.steerSmoothed * speedNorm * 0.016, -0.022, 0.022);
    this.camBankRoll = THREE.MathUtils.damp(this.camBankRoll, desiredCamRoll, 7.5, dt);
    this.camera.rotation.z += this.camBankRoll;
  }

  private createBoostUnderglowTexture(): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createRadialGradient(64, 108, 8, 64, 108, 82);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.52)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.14)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 192);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private updateBoostUnderglowAndChevrons(dt: number, isHover: boolean, airborne: boolean): void {
    // 1. Boost neon underglow ground wash under vehicle
    if (this.boostUnderglowMesh && this.boostUnderglowMat) {
      const targetGlow = this.boosting && this.running && !this.showcaseActive && !airborne ? 0.62 : 0;
      this.boostUnderglowIntensity = THREE.MathUtils.damp(this.boostUnderglowIntensity, targetGlow, 10, dt);
      if (this.boostUnderglowIntensity > 0.02) {
        const fx = this.cosmetics.boostFx;
        const glowColor =
          fx === 'cyan_plasma' ? 0x22d3ee : fx === 'red_earth_sparks' ? 0xfb923c : 0xc026d3;
        this.boostUnderglowMat.color.setHex(glowColor);
        this.boostUnderglowMat.opacity = this.boostUnderglowIntensity * (0.88 + Math.sin(this.elapsed * 26) * 0.12);
        this.boostUnderglowMesh.position.set(this.playerX, this.playerY + (isHover ? 0.12 : 0.06), this.playerZ);
        this.boostUnderglowMesh.rotation.set(0, this.playerHeading, 0);
        this.boostUnderglowMesh.visible = true;
      } else {
        this.boostUnderglowMesh.visible = false;
      }
    }

    // 2. Glowing electric-blue curve-guide chevrons on upcoming sharp M1 bends
    if (!this.cornerChevronGroup) return;
    const speedAbs = Math.abs(this.playerSpeed);
    const showChevrons =
      this.running &&
      !this.titleOrbit &&
      !this.showcaseActive &&
      !airborne &&
      speedAbs > 12 &&
      Math.abs(this.playerX - roadCenterX(this.playerZ)) < 18 &&
      this.playerCameraMode !== 'cockpit';
    if (!showChevrons) {
      this.cornerChevronGroup.visible = false;
      return;
    }
    const dirForward = -Math.cos(this.playerHeading) >= 0 ? 1 : -1;
    const baseAngle = roadTangentAngle(this.playerZ);
    const bendAngle = roadTangentAngle(this.playerZ + dirForward * 58) - baseAngle;
    const absBend = Math.abs(Math.atan2(Math.sin(bendAngle), Math.cos(bendAngle)));
    if (absBend < 0.075) {
      this.cornerChevronGroup.visible = false;
      return;
    }
    const curveSide = bendAngle >= 0 ? -1 : 1; // outside of corner
    const children = this.cornerChevronGroup.children;
    const intensity = THREE.MathUtils.clamp((absBend - 0.07) / 0.18, 0.25, 1.0);
    this.cornerChevronGroup.visible = true;
    for (let i = 0; i < children.length; i++) {
      const mesh = children[i] as THREE.Mesh;
      const mat = this.cornerChevronMats[i];
      const dist = 22 + i * 11;
      const sz = this.playerZ + dirForward * dist;
      const sx = roadCenterX(sz) + curveSide * 8.4;
      const sy = groundHeightAt(sx, sz) + 1.55;
      mesh.position.set(sx, sy, sz);
      // Orient chevron along road shoulder facing approaching driver
      mesh.rotation.set(0, roadTangentAngle(sz) + (curveSide > 0 ? 0 : Math.PI), 0);
      mesh.visible = true;
      const pulse = 0.32 + 0.68 * Math.max(0, Math.sin(this.elapsed * 9 - i * 0.95));
      mat.opacity = 0.58 * intensity * pulse;
    }
  }

  private emitTelemetry(): void {
    const zone = getZoneInfo(this.playerX, this.playerZ);
    const isAir = isAirVehicleMode(this.vehicleMode);
    const isGroundVehicle = this.vehicleMode === 'car' || this.vehicleMode === 'truck';
    const blips: MinimapBlip[] = [];

    for (let i = 0; i < this.policeActors.length; i++) {
      const p = this.policeActors[i];
      if (!this.isPoliceActive(i, p)) continue;
      blips.push({ x: p.x, z: p.z, kind: 'police', label: '990' });
    }
    for (let i = 0; i < this.directorateActors.length; i++) {
      const d = this.directorateActors[i];
      if (!this.isDirectorateActive(i, d)) continue;
      blips.push({ x: d.x, z: d.z, kind: 'directorate', label: d.rig.plate });
    }
    for (const hb of this.hoverBikeActors) {
      if (!this.isHoverBikeActive(hb)) continue;
      blips.push({
        x: hb.x,
        z: hb.z,
        kind: hb.faction === 'police' ? 'hoverPolice' : 'hoverDirectorate',
        label: hb.faction === 'police' ? '990-H' : '040-H',
      });
    }
    for (const chk of this.activeRandomRoadChecks) {
      if (Math.hypot(chk.spot.roadX - this.playerX, chk.spot.roadZ - this.playerZ) <= 220) {
        blips.push({
          x: chk.spot.roadX,
          z: chk.spot.roadZ,
          kind: chk.spot.kind === 'police' ? 'policeCheck' : 'trafficCheck',
          label: chk.spot.kind === 'police' ? 'CHK' : 'RDR',
        });
      }
    }
    for (const fc of this.policeFootChasers) {
      if (fc.active) blips.push({ x: fc.x, z: fc.z, kind: 'officerFoot', label: 'MPS' });
    }
    for (const fc of this.directorateFootChasers) {
      if (fc.active) blips.push({ x: fc.x, z: fc.z, kind: 'officerFoot', label: '040' });
    }
    if (this.gunshipActive) blips.push({ x: this.gunshipX, z: this.gunshipZ, kind: 'military' });
    if (this.roadblockActive && !this.roadblockBreached) {
      blips.push({ x: this.roadblockX, z: this.roadblockZ, kind: 'roadblock' });
    }

    for (const g of LANDMARKS.garages) blips.push({ x: g.x, z: g.z, kind: 'garage', label: 'G' });
    for (const f of LANDMARKS.fuelStops) blips.push({ x: f.x, z: f.z, kind: 'fuel', label: 'F' });
    for (const m of LANDMARKS.markets) blips.push({ x: m.x, z: m.z, kind: 'market', label: 'M' });
    for (const b of LANDMARKS.busStops) blips.push({ x: b.x, z: b.z, kind: 'busStop', label: 'B' });

    if (this.playerRole === 'driver' && this.coopModeKind !== 'coopConvoy') {
      for (const sc of this.spareCarActors) {
        if (!sc.taken) blips.push({ x: sc.def.x, z: sc.def.z, kind: 'spareCar', label: 'CAR' });
      }
    }

    if (this.vehicleMode === 'onFoot' && !this.currentCarDisabled) {
      blips.push({ x: this.parkedCarX, z: this.parkedCarZ, kind: 'car', label: 'C' });
    }

    // Law role suspect & decoy scan blips
    const sus = this.playerRole !== 'driver' ? this.getSuspectWorldState() : null;
    if (sus) {
      blips.push({ x: sus.x, z: sus.z, kind: 'suspect', label: WANTED_PLATE });
    }
    if (this.playerRole === 'police' && this.policeObjectiveTarget) {
      blips.push({ x: this.policeObjectiveTarget.x, z: this.policeObjectiveTarget.z, kind: 'checkpoint', label: '990' });
    }
    if (this.playerRole === 'directorate') {
      for (const ds of this.decoySedans) {
        if (!ds.dismissed) blips.push({ x: ds.x, z: ds.z, kind: 'scanTarget', label: ds.plate });
      }
    }

    if (this.coopModeKind) {
      if (this.coopModeKind === 'onlinePursuit') {
        for (const rem of this.onlineRemotePlayers) {
          if (!rem.connected) continue;
          if (rem.role === 'police') blips.push({ x: rem.x, z: rem.z, kind: 'police', label: '990' });
          else if (rem.role === 'directorate') {
            blips.push({ x: rem.x, z: rem.z, kind: 'directorate', label: rem.directorateFleetId || '040' });
          } else {
            blips.push({ x: rem.x, z: rem.z, kind: 'suspect', label: WANTED_PLATE });
          }
        }
      } else {
        blips.push({ x: this.coopPartnerPos.x, z: this.coopPartnerPos.z, kind: 'partner', label: 'P2' });
      }
      for (const pg of this.coopPings) {
        blips.push({ x: pg.x, z: pg.z, kind: 'ping', label: pg.kind === 'hazard' ? '!' : '★' });
      }
    }

    blips.push({ x: LANDMARKS.gazellePad.x, z: LANDMARKS.gazellePad.z, kind: 'airstrip', label: 'Chisamba' });
    blips.push({ x: LANDMARKS.lakeshoreStrip.x, z: LANDMARKS.lakeshoreStrip.z, kind: 'airstrip', label: 'LKE' });
    blips.push({ x: LANDMARKS.highlandStrip.x, z: LANDMARKS.highlandStrip.z, kind: 'highlandStrip', label: 'HLD' });
    for (const elz of LANDMARKS.elzPads) {
      if (elz.id !== 'airfield' && elz.id !== 'pumaPad') blips.push({ x: elz.x, z: elz.z, kind: 'elz' });
    }

    const activeSite = LANDING_SITES[this.selectedLandingSite];
    if (this.getawayCarRevealed && !this.inGetawayCar) {
      blips.push({ x: activeSite.getawayCar.x, z: activeSite.getawayCar.z, kind: 'getawayCar', label: 'CAR' });
    }
    if (this.escapeStage === 'landedOnFoot' || this.escapeStage === 'getawayDrive') {
      blips.push({ x: activeSite.checkpoint.x, z: activeSite.checkpoint.z, kind: 'checkpoint', label: 'EXIT' });
    }
    const isCh1Driver = this.gameMode === 'career' && this.careerLevel === 1 && this.playerRole === 'driver';
    const ch1Target = isCh1Driver
      ? this.ch1Beat === 'leaveGarage'
        ? DRIVER_HOME.carBay
        : this.ch1Beat === 'passScanner'
          ? CH1_LOCATIONS.anprGantry
          : this.ch1Beat === 'chooseRoute' || this.ch1Beat === 'recoverEvidence'
            ? CH1_LOCATIONS.courierTerminal
            : CH1_LOCATIONS.northGarageReturn
      : null;

    const levelCheckpoint =
      this.gameMode === 'career' && this.playerRole === 'driver' && this.careerLevel < 5
        ? isCh1Driver && ch1Target
          ? { x: ch1Target.x, z: ch1Target.z }
          : LEVEL_DEFS[this.careerLevel].checkpoint
        : null;
    if (levelCheckpoint) {
      blips.push({ x: levelCheckpoint.x, z: levelCheckpoint.z, kind: 'checkpoint', label: `L${this.careerLevel}` });
    }

    const currentStop = this.playerRole === 'driver' && this.activeJob ? this.activeJob.stops[this.jobStopIndex] : null;
    if (currentStop) {
      blips.push({ x: currentStop.x, z: currentStop.z, kind: 'job' });
    } else if (!isAir && this.playerRole === 'driver' && !this.getawayCarRevealed && !this.inGetawayCar && !isCh1Driver) {
      blips.push({ x: LANDMARKS.marketDepot.x, z: LANDMARKS.marketDepot.z, kind: 'job' });
    }
    for (const r of this.skyRings) {
      if (!r.collected) blips.push({ x: r.x, z: r.z, kind: 'ring' });
    }

    // Driving rings (ONLY visible to Driver!)
    let nextRingType: RingType | null = null;
    let nextRingDistM: number | null = null;
    if (this.playerRole === 'driver') {
      for (const dr of this.drivingRings) {
        if (dr.collected || !dr.rig.root.visible) continue;
        const ringKind =
          dr.def.type === 'purple' ? 'ringPurple' : dr.def.type === 'gold' ? 'ringGold' : 'ringBlue';
        blips.push({ x: dr.def.x, z: dr.def.z, kind: ringKind });
        const dist = Math.hypot(this.playerX - dr.def.x, this.playerZ - dr.def.z);
        if (dr.def.z <= this.playerZ + 12 && (nextRingDistM === null || dist < nextRingDistM)) {
          nextRingType = dr.def.type;
          nextRingDistM = Math.round(dist);
        }
      }
    }

    // Nearby solid / surface road obstacles on minimap + spike strips + uncollected collectibles
    for (const o of this.roadObstacles) {
      if (o.scattered) continue;
      if (o.def.kind === 'cone' || o.def.kind === 'crate') continue;
      if (Math.hypot(this.playerX - o.x, this.playerZ - o.z) < 175) {
        blips.push({ x: o.x, z: o.z, kind: 'obstacle' });
      }
    }
    for (const sp of this.spikeStrips) {
      if (sp.active) blips.push({ x: sp.x, z: sp.z, kind: 'spikeStrip', label: 'SPIKE' });
    }
    for (const ca of this.collectibleActors) {
      if (!ca.collected && Math.hypot(this.playerX - ca.item.x, this.playerZ - ca.item.z) < 220) {
        blips.push({ x: ca.item.x, z: ca.item.z, kind: 'collectible', label: '★' });
      }
    }

    const jobTargetDistM = currentStop ? Math.round(Math.hypot(this.playerX - currentStop.x, this.playerZ - currentStop.z)) : 0;
    const roadblockDist =
      this.roadblockActive && !this.roadblockBreached
        ? Math.round(Math.hypot(this.playerX - this.roadblockX, this.playerZ - this.roadblockZ))
        : null;

    let nearAircraftPrompt: VehicleMode | null = null;
    if (this.vehicleMode === 'onFoot' && this.playerRole === 'driver') {
      nearAircraftPrompt = this.findNearestBoardableAircraft();
    }

    const nearGetawayCarPrompt =
      this.playerRole === 'driver' &&
      this.vehicleMode === 'onFoot' &&
      this.getawayCarRevealed &&
      Math.hypot(this.playerX - activeSite.getawayCar.x, this.playerZ - activeSite.getawayCar.z) < 6.8;

    const nearSpareCarPrompt =
      this.playerRole === 'driver' &&
      this.vehicleMode === 'onFoot' &&
      this.coopModeKind !== 'coopConvoy' &&
      this.spareCarActors.some((sc) => !sc.taken && Math.hypot(this.playerX - sc.def.x, this.playerZ - sc.def.z) < 6.5);

    const suspectDistM = sus ? Math.round(Math.hypot(sus.x - this.playerX, sus.z - this.playerZ)) : null;
    const canAttemptCapture =
      this.playerRole === 'police' &&
      this.vehicleMode === 'onFoot' &&
      sus !== null &&
      !sus.airborne &&
      Math.hypot(sus.x - this.playerX, sus.z - this.playerZ) <= 5.2;

    const groundYHere = Math.max(0, groundHeightAt(this.playerX, this.playerZ));
    const airKind = isAir ? (this.vehicleMode as AircraftKind) : null;
    const airFs = airKind ? this.flightStates[airKind] : null;
    const speedKmh = airFs ? airFs.airspeedMs * 3.6 : Math.abs(this.playerSpeed) * 3.6;
    const aircraftEngineState: AircraftEngineState = airKind ? this.aircraftEngineState[airKind] : 'off';
    const aircraftRotorPct = airKind ? Math.round(this.aircraftEngineProgress[airKind] * 100) : 0;
    const aircraftEnginePct = aircraftRotorPct;
    const aircraftOnGround = isAir && this.playerY <= groundYHere + 0.55;
    const aircraftCanStartEngine = Boolean(airKind && aircraftEngineState === 'off' && this.transitionKind === 'none');
    const aircraftCanShutDown = Boolean(
      airKind && aircraftEngineState === 'running' && aircraftOnGround && speedKmh <= 6 && this.transitionKind === 'none',
    );
    const aircraftCanExit = Boolean(
      airKind &&
        aircraftOnGround &&
        speedKmh <= 6 &&
        aircraftEngineState === 'off' &&
        this.aircraftEngineProgress[airKind] <= 0.02 &&
        this.transitionKind === 'none',
    );

    let runwayAlignmentStatus: 'none' | 'aligned' | 'left' | 'right' = 'none';
    let runwayCrossTrackM = 0;
    if (this.vehicleMode === 'dornier228') {
      const crossErr = activeSite.x - this.playerX;
      runwayCrossTrackM = Math.round(crossErr);
      const distToStrip = Math.hypot(this.playerX - activeSite.x, this.playerZ - activeSite.z);
      if (distToStrip < 650 || !aircraftOnGround) {
        runwayAlignmentStatus =
          Math.abs(crossErr) <= activeSite.halfW * 0.85
            ? 'aligned'
            : crossErr < 0
              ? 'left'
              : 'right';
      }
    }

    const canExitVehicle =
      (isGroundVehicle && speedKmh <= (this.currentCarDisabled ? 22 : 14) && this.transitionKind === 'none') ||
      aircraftCanExit;
    const canEnterCar =
      this.vehicleMode === 'onFoot' &&
      !nearAircraftPrompt &&
      !canAttemptCapture &&
      (nearGetawayCarPrompt ||
        nearSpareCarPrompt ||
        (!this.inGetawayCar &&
          !this.currentCarDisabled &&
          Math.hypot(this.playerX - this.parkedCarX, this.playerZ - this.parkedCarZ) < 6.5));

    const nearGaragePrompt =
      this.playerRole === 'driver' &&
      !this.currentCarDisabled &&
      isGroundVehicle &&
      !this.inGetawayCar &&
      LANDMARKS.garages.some((g) => Math.hypot(this.playerX - g.x, this.playerZ - g.z) < 15);

    const onDestinationRunway =
      this.vehicleMode === 'dornier228' && this.isInsideDestinationRunway(this.playerX, this.playerZ);

    const canLandOnPad =
      isAir &&
      (this.activeAirMission === 'escapeLanding' ||
        this.militaryEscapedReadyToLand ||
        (this.flightLessonActive && this.skyRings.every((r) => r.collected)) ||
        (this.activeAirMission === 'pumaSupply' && this.skyRings.every((r) => r.collected))) &&
      (onDestinationRunway ||
        LANDMARKS.elzPads.some((p) => Math.hypot(this.playerX - p.x, this.playerZ - p.z) < 45) ||
        Math.hypot(this.playerX - activeSite.x, this.playerZ - activeSite.z) < 95);

    const landingSites = (['lakeside', 'highland'] as LandingSiteId[]).map((id) => {
      const cfg = LANDING_SITES[id];
      const rad = Math.atan2(cfg.x - this.playerX, -(cfg.z - this.playerZ));
      return {
        id,
        nameEn: cfg.nameEn,
        nameNy: cfg.nameNy,
        difficulty: cfg.difficulty,
        runwayLengthM: cfg.runwayLengthM,
        carDistM: cfg.carWalkDistM,
        distFromPlayerM: Math.round(Math.hypot(this.playerX - cfg.x, this.playerZ - cfg.z)),
        bearingDeg: (Math.round((rad * 180) / Math.PI) + 360) % 360,
        x: cfg.x,
        z: cfg.z,
      };
    });

    let landingWaypointLabel: string | null = null;
    let landingWaypointDistM: number | null = null;
    let landingWaypointBearingDeg: number | null = null;
    if (isAir) {
      let target: { label: string; x: number; z: number };
      if (this.vehicleMode === 'dornier228') {
        target = { label: activeSite.nameEn, x: activeSite.x, z: activeSite.z };
      } else {
        const nextIdx = this.skyRings.findIndex((r) => !r.collected);
        if (nextIdx >= 0) {
          const r = this.skyRings[nextIdx];
          target = { label: `Ring ${nextIdx + 1}/${this.skyRings.length}`, x: r.x, z: r.z };
        } else if (this.activeAirMission === 'pumaSupply') {
          const pumaPads = LANDMARKS.elzPads.filter(
            (p) => p.id === 'lakeshore' || p.id === 'ridge' || p.id === 'pumaPad',
          );
          let nearestPad = pumaPads[0];
          let nearestDist = Infinity;
          for (const p of pumaPads) {
            const d = Math.hypot(this.playerX - p.x, this.playerZ - p.z);
            if (d < nearestDist) {
              nearestDist = d;
              nearestPad = p;
            }
          }
          target = { label: nearestPad.label, x: nearestPad.x, z: nearestPad.z };
        } else {
          target = { label: 'Chisamba Helipad H', x: LANDMARKS.gazellePad.x, z: LANDMARKS.gazellePad.z };
        }
      }
      landingWaypointLabel = target.label;
      landingWaypointDistM = Math.round(Math.hypot(this.playerX - target.x, this.playerZ - target.z));
      const rad = Math.atan2(target.x - this.playerX, -(target.z - this.playerZ));
      landingWaypointBearingDeg = (Math.round((rad * 180) / Math.PI) + 360) % 360;
    }

    const headingDeg = (Math.round((-this.playerHeading * 180) / Math.PI) + 360) % 360;

    const partnerDistM = this.coopModeKind
      ? Math.round(Math.hypot(this.playerX - this.coopPartnerPos.x, this.playerZ - this.coopPartnerPos.z))
      : null;

    const uniqueRingsCollected = this.collectedRingIds.size;
    const fineDiscountPct = Math.min(50, Math.floor(uniqueRingsCollected / 3) * 5);
    const officerCapturePct =
      this.playerRole === 'police'
        ? Math.round(this.localCaptureProgress)
        : Math.round((this.onFootCaptureTimer / 1.6) * 100);

    const getawayCarDistM =
      this.getawayCarRevealed && !this.inGetawayCar
        ? Math.round(Math.hypot(this.playerX - activeSite.getawayCar.x, this.playerZ - activeSite.getawayCar.z))
        : null;
    const getawayCheckpointDistM =
      this.escapeStage === 'landedOnFoot' || this.escapeStage === 'getawayDrive'
        ? Math.round(Math.hypot(this.playerX - activeSite.checkpoint.x, this.playerZ - activeSite.checkpoint.z))
        : null;

    const ch5Step: Ch5Step | undefined =
      this.gameMode === 'career' && this.careerLevel === 5 && this.playerRole === 'driver'
        ? this.getCh5Step()
        : undefined;
    const scanPlateKey = this.scanTargetPlate as keyof typeof SCAN_DECOY_VEHICLES | null;
    const scanMeta = this.scanTargetIsSuspect
      ? CLONED_PLATE_INTEL.tadalaVehicle
      : scanPlateKey && SCAN_DECOY_VEHICLES[scanPlateKey]
        ? SCAN_DECOY_VEHICLES[scanPlateKey]
        : null;

    this.callbacks.onTelemetry({
      speedKmh: Math.round(speedKmh),
      speedLimitKmh: zone.speedLimitKmh,
      altitudeM: Math.max(0, Math.round(this.playerY)),
      vehicleMode: this.vehicleMode,
      surfaceType: isAir ? 'air' : getRoadSurfaceAt(this.playerX, this.playerZ),
      weather: this.weather,
      weatherEvent: this.lastAppliedWeatherMods.activeEvent,
      weatherEventIntensity: this.lastAppliedWeatherMods.intensity,
      weatherEventLabelEn:
        this.lastAppliedWeatherMods.activeEvent !== 'none'
          ? WEATHER_EVENT_SPECS[this.lastAppliedWeatherMods.activeEvent].labelEn
          : null,
      weatherEventLabelNy:
        this.lastAppliedWeatherMods.activeEvent !== 'none'
          ? WEATHER_EVENT_SPECS[this.lastAppliedWeatherMods.activeEvent].labelNy
          : null,
      timeOfDay: this.timeOfDay,
      timeClockLabel: this.lastTrafficDensitySnapshot
        ? `${this.lastTrafficDensitySnapshot.formattedTime} · ${this.lastTrafficDensitySnapshot.periodLabelEn}`
        : undefined,
      trafficPeriod: this.lastTrafficDensitySnapshot?.period,
      health: Math.round(this.playerHealth),
      cargoIntegrity: Math.round(this.cargoIntegrity),
      headingRad: this.playerHeading,
      headingDeg,
      playerX: this.playerX,
      playerZ: this.playerZ,
      zoneNameEn: zone.nameEn,
      zoneNameNy: zone.nameNy,
      trafficLightState: this.lightState,

      playerRole: this.playerRole,
      stamina: Math.round(this.stamina),
      onFootGait: this.onFootGait,
      sprintExhausted: this.sprintExhausted,
      currentCarDisabled: this.currentCarDisabled,
      nearSpareCarPrompt: nearSpareCarPrompt || nearGetawayCarPrompt,
      officerOnFootDistM: this.officerOnFootDistM,
      officerCapturePct,
      canAttemptCapture,
      suspectDistM,
      suspectOnFoot: sus ? sus.onFoot : false,
      policePullOverSent: this.policePullOverSent,
      policeCleanStopBonus: this.playerRole === 'police' && this.policeCollisions === 0 ? 15000 : 0,
      directorateFleetId: this.directorateFleetId,
      wantedPlate: WANTED_PLATE,
      scanTargetPlate: this.scanTargetPlate,
      scanTargetIsSuspect: this.scanTargetIsSuspect,
      scanProgressPct: Math.round(this.scanProgressPct),
      plateConfirmed: this.plateConfirmed,
      handoffSent: this.handoffSent,
      directorateScore: this.directorateScore,

      boostCharge: Math.round(this.boostCharge),
      boosting: this.boosting,
      boostReady: this.boostCooldownTimer <= 0 && this.boostCharge >= 20,
      boostCooldownSec: Number(this.boostCooldownTimer.toFixed(1)),
      throttlePct: isAir ? this.throttlePct : Math.round((Math.abs(this.playerSpeed) / 37) * 100),
      flightAssist: this.flightAssist,
      contextAction:
        this.transitionKind !== 'none'
          ? null
          : canAttemptCapture
            ? 'captureSuspect'
            : nearAircraftPrompt
              ? 'boardAircraft'
              : canEnterCar
                ? 'enterCar'
                : aircraftCanExit
                  ? 'exitAircraft'
                  : canExitVehicle
                    ? 'exitCar'
                    : null,
      canExitVehicle,
      canEnterCar,
      isTransitioning: this.transitionKind !== 'none',
      escapeStage: this.escapeStage,
      tookAirFireHit: this.tookAirFireHit,
      onDestinationRunway,

      aircraftEngineState,
      aircraftEnginePct,
      aircraftRotorPct,
      aircraftReadyBanner: this.aircraftReadyBannerTimer > 0 && aircraftEngineState === 'running',
      aircraftCanStartEngine,
      aircraftCanShutDown,
      aircraftCanExit,

      collectivePct: airFs ? Math.round(airFs.collectivePct) : 0,
      yawAssist: this.yawAssist,
      hoverAssist: this.hoverAssist,
      verticalSpeedMs: airFs ? Number(airFs.verticalSpeedMs.toFixed(1)) : 0,
      stallWarning: airFs ? airFs.stallWarning : false,
      stallPct: airFs ? Math.round(airFs.stallRatio * 100) : 0,
      pitchTrimDeg: airFs ? Number(((airFs.pitchTrimRad * 180) / Math.PI).toFixed(1)) : 0,
      runwayAlignmentStatus,
      runwayCrossTrackM,
      hoverDriftMs: airFs ? Number(airFs.hoverDriftMs.toFixed(1)) : 0,
      descentRateWarning: airFs ? airFs.descentRateWarning : false,
      cargoLoadKg: airFs ? Math.round(airFs.cargoLoadKg) : 0,
      maxCargoLoadKg: airKind ? AIRCRAFT_PROFILES[airKind].maxCargoKg : 0,
      gearCompressionPct: airFs ? Math.round(airFs.gearCompression * 100) : 0,
      windSpeedMs: airFs
        ? Number(airFs.windSpeedMs.toFixed(1))
        : Number(this.lastAppliedWeatherMods.windSpeedMs.toFixed(1)),

      selectedLandingSite: this.selectedLandingSite,
      landingSites,
      aircraftDamageTier: isAir ? this.getAircraftDamageTier() : 'none',
      flightShieldActive: this.flightShieldActive,
      flightShieldState: this.flightShieldState,
      flightRingStreak: this.flightRingStreak,
      unshieldedAirHits: this.unshieldedAirHits,
      mgBurstWarning: this.mgBurstWarning,
      samWarningActive: this.samWarningActive,
      samCountdownSec: Number(this.samCountdownSec.toFixed(1)),
      samDangerX: this.samDangerX,
      samDangerZ: this.samDangerZ,
      samDangerRadius: this.samDangerRadius,
      goAroundRecommended: this.goAroundRecommended,
      airborneAttackSuppressed: this.airborneAttackSuppressed,
      groundResponseTimerSec: this.groundResponseTimerSec !== null ? Math.ceil(this.groundResponseTimerSec) : null,
      groundResponseActive: this.groundResponseActive,
      getawayCarRevealed: this.getawayCarRevealed,
      getawayCarDistM,
      getawayCheckpointDistM,
      getawayCollisions: this.getawayCollisions,
      controlledTouchdownAchieved: this.controlledTouchdownAchieved,

      careerLevel: this.careerLevel,
      levelMaxPursuit: LEVEL_DEFS[this.careerLevel].maxPursuitVehicles,
      levelCheckpointDistM: levelCheckpoint
        ? Math.round(Math.hypot(this.playerX - levelCheckpoint.x, this.playerZ - levelCheckpoint.z))
        : null,
      levelPursuitCleared: this.pursuitLevel === 0 && !this.plateAlertActive,
      ringSpeedUpgradePct: this.ringSpeedUpgradePct,
      ringMilestoneBanner: this.ringMilestoneBanner,
      rocketUnlocked: this.rocketUnlocked,
      rocketCharges: this.rocketCharges,
      rocketActive: this.rocketActive,
      rocketTimeLeftSec: Number(this.rocketTimeLeftSec.toFixed(1)),
      rocketCanLaunch: this.hasRocketClearance(),
      rocketLandNowCue: this.rocketActive && this.rocketTimeLeftSec <= 3.0,
      steeringAssist: this.assistSettings.steeringAssist,
      autoBrake: this.assistSettings.autoBrake,
      slowerHazards: this.assistSettings.slowerHazards,
      extraGroundTime: this.assistSettings.extraGroundTime,
      reducedMotion: this.assistSettings.reducedMotion,
      gamepadConnected: this.gamepadConnected,

      isCoopMode: this.coopModeKind !== null,
      coopModeKind: this.coopModeKind,
      coopSlot: this.coopSlot,
      coopRole: this.coopRole,
      isControlOwner: this.isCoopControlOwner(),
      waitingForPartnerBoard:
        this.coopModeKind === 'coopEscape' &&
        this.vehicleMode === 'dornier228' &&
        !this.coopSoloAssist &&
        !this.coopPartnerBoarded,
      partnerBoardedDornier: this.coopPartnerBoarded,
      partnerMode: this.coopModeKind ? this.coopPartnerMode : null,
      partnerConnected: this.coopPartnerConnected,
      partnerDistM,
      canSwitchSeat:
        this.coopModeKind === 'coopEscape' &&
        !this.wasAirborneThisFlight &&
        this.playerZ <= -340 &&
        !this.isCoopControlOwner(),
      convoyScorePreview:
        this.coopModeKind === 'coopConvoy'
          ? Math.max(40, Math.round((this.cargoIntegrity + this.playerHealth) / 2))
          : null,
      convoyFinishedLocal: this.coopLocalArrived,
      convoyFinishedPartner: this.coopPartnerArrived,

      landingWaypointLabel,
      landingWaypointDistM,
      landingWaypointBearingDeg,
      runwayHeadingDeg: 180,

      pursuitLevel: this.pursuitLevel,
      pursuitCooldown: this.pursuitEscapeProgress,
      canPullOver:
        this.playerRole === 'driver' &&
        isGroundVehicle &&
        !this.inGetawayCar &&
        (this.pursuitLevel > 0 || this.plateAlertActive || this.pullOverGraceTimer > 0) &&
        !this.coopModeKind,
      pullOverGraceSec: this.pullOverGraceTimer > 0 ? Math.ceil(this.pullOverGraceTimer) : null,
      pullOverReason: this.pullOverReason,
      roadblockStopReady:
        this.roadblockActive &&
        !this.roadblockBreached &&
        Math.abs(this.playerX - this.roadblockX) <= 7.8 &&
        Math.abs(this.playerZ - this.roadblockZ) <= 23.0,
      roadblockClearedBanner: this.roadblockClearedBannerTimer > 0,
      activeRoadCheckKind: this.nearestRoadCheckTelemetry?.kind ?? null,
      activeRoadCheckDistM: this.nearestRoadCheckTelemetry?.distM ?? null,
      activeRoadCheckLabel: this.nearestRoadCheckTelemetry?.labelEn ?? null,
      plateAlertActive: this.plateAlertActive,
      plateAlertRemainingSec: Math.ceil(this.plateAlertRemainingSec),
      directorateScanning: this.directorateScanningPlate,
      militaryPursuitActive: this.militaryPursuitActive,
      militaryCooldown: this.militaryEscapeProgress,
      incomingFireWarning: this.incomingFireWarning,
      roadblockWarningDistM: roadblockDist !== null && roadblockDist < 160 ? roadblockDist : null,
      nearAircraftPrompt,
      nearGaragePrompt,
      canLandOnPad,
      stadium: {
        phase: this.stadiumState.phase,
        insideStadium: this.stadiumState.insideStadium,
        watchingMatch: this.stadiumState.watchingMatch,
        searchRemainingSec: Math.ceil(this.stadiumState.searchRemainingSec),
        exitWindowSec: Math.ceil(this.stadiumState.exitWindowSec),
        malawiGoals: this.stadiumState.match.malawiGoals,
        argentinaGoals: this.stadiumState.match.argentinaGoals,
        matchMinute: Math.min(90, Math.floor(this.stadiumState.match.minute)),
        lastGoalTeam: this.stadiumState.match.lastGoalTeam,
        lastGoalTimerSec: this.stadiumState.match.lastGoalTimerSec,
        nearestGetawayDistM: (() => {
          let best = Infinity;
          for (const sc of this.spareCarActors) {
            if (sc.taken || !sc.def.id.startsWith('spare-stadium')) continue;
            const d = Math.hypot(this.playerX - sc.def.x, this.playerZ - sc.def.z);
            if (d < best) best = d;
          }
          return Number.isFinite(best) ? Math.round(best) : null;
        })(),
      },
      worldLife: {
        fuelPct: Math.round(this.vehicleWear.fuelLevel),
        dirtPct: Math.round(this.vehicleWear.dirtLevel * 100),
        isRefuelling: this.vehicleWear.isRefuelling,
        isWashing: this.vehicleWear.isWashing,
        goldenHourActive: this.goldenHourEnabled,
        fareState: this.lastActivitiesTelemetry.fareState,
        fareLabel: this.lastActivitiesTelemetry.fareLabel,
        fareDistM: this.lastActivitiesTelemetry.fareDistM,
        fareRewardKw: this.lastActivitiesTelemetry.fareRewardKw,
        fareTimeLeftSec: this.lastActivitiesTelemetry.fareTimeLeftSec,
        raceActive: this.lastActivitiesTelemetry.raceActive,
        raceCheckpointIndex: this.lastActivitiesTelemetry.raceCheckpointIndex,
        raceTotalCheckpoints: this.lastActivitiesTelemetry.raceTotalCheckpoints,
        raceElapsedSec: this.lastActivitiesTelemetry.raceElapsedSec,
        raceBestSec: this.lastActivitiesTelemetry.raceBestSec,
        raceDistM: this.lastActivitiesTelemetry.raceDistM,
      },
      activeAircraftLabel: airKind ? AIRCRAFT_PROFILES[airKind].label : null,
      isFixedWing: airKind ? isFixedWingKind(airKind) : false,
      isHelicopter: airKind ? isHelicopterKind(airKind) : false,
      availableAircraftFleet:
        this.gameMode === 'freeRoam' &&
        this.playerRole === 'driver' &&
        this.playerZ <= -330 &&
        (this.vehicleMode === 'onFoot' || (isAir && aircraftOnGround && speedKmh <= 8))
          ? AIRCRAFT_KIND_ORDER.map((ak) => {
              const spot = AIRCRAFT_PARKING_SPOTS[ak];
              const pos = this.aircraftPositions[ak];
              return {
                kind: ak,
                label: AIRCRAFT_PROFILES[ak].label,
                category: spot.category,
                distM: Math.round(Math.hypot(this.playerX - pos.x, this.playerZ - pos.z)),
                running: this.aircraftEngineState[ak] === 'running',
              };
            })
          : undefined,

      cash: this.cash,
      cleanBonusMultiplier: this.cleanBonusMultiplier,
      activeJob: this.activeJob,
      jobStopIndex: this.jobStopIndex,
      jobTotalStops: this.activeJob ? this.activeJob.stops.length : 0,
      jobTimeRemainingSec: Math.max(0, Math.ceil(this.jobTimeRemainingSec)),
      jobTargetDistM,
      jobTargetLabel: currentStop ? currentStop.label : '',
      offences: [...this.offences],
      flightLicenseUnlocked: this.flightLicenseUnlocked,
      flightLessonActive: this.flightLessonActive,
      flightLessonRingsLeft: this.skyRings.filter((r) => !r.collected).length,
      activeAirMission: this.activeAirMission,
      extendedPlayActive: this.extendedPlayActive,
      extendedPlayTimeSec: Math.max(0, Math.ceil(this.extendedPlayTimeSec)),
      extendedPlayRingsLeft: this.skyRings.filter((r) => !r.collected).length,

      ringPoints: this.ringPoints,
      ringCombo: this.ringCombo,
      ringBestCombo: this.ringBestCombo,
      ringMultiplier: this.ringCombo >= 3 ? 2 : 1,
      uniqueRingsCollected,
      totalUniqueRings: DRIVING_RINGS.length,
      bonusBranchUnlocked: this.bonusBranchUnlocked,
      fineDiscountPct,
      nextRingType,
      nextRingDistM,
      handlingStatus: this.handlingStatus,
      steeringDamaged: this.steeringDamaged,
      steeringRecoveryPct: this.steeringDamaged ? Math.round((this.steeringRecoveryTimer / 1.6) * 100) : 100,
      reducedGripActive: this.reducedGripTimer > 0,
      hapticsEnabled: this.hapticsEnabled,
      absActive: this.lastAbsActive,
      tcsActive: this.lastTcsActive,
      espActive: this.lastEspActive,
      isSliding: this.lastIsSliding,
      slideIntensity: Number(this.lastSlideIntensity.toFixed(2)),
      ...(() => {
        const kmh = Math.abs(this.playerSpeed) * 3.6;
        if (!isGroundVehicle || this.playerSpeed < -0.5) {
          return {
            currentGear: this.playerSpeed < -0.5 ? ('R' as const) : ('N' as const),
            engineRpmRatio: this.playerSpeed < -0.5 ? Math.min(0.95, 0.24 + kmh / 40) : 0.14,
          };
        }
        if (kmh < 2) return { currentGear: 'N' as const, engineRpmRatio: 0.14 };
        const ranges: Array<[number, number, '1' | '2' | '3' | '4' | '5' | '6']> = [
          [0, 28, '1'],
          [28, 56, '2'],
          [56, 86, '3'],
          [86, 118, '4'],
          [118, 150, '5'],
          [150, 240, '6'],
        ];
        for (const [lo, hi, g] of ranges) {
          if (kmh <= hi || g === '6') {
            const frac = THREE.MathUtils.clamp((kmh - lo) / Math.max(1, hi - lo), 0, 1);
            return { currentGear: g, engineRpmRatio: Number((0.3 + frac * 0.67).toFixed(2)) };
          }
        }
        return { currentGear: '6' as const, engineRpmRatio: 0.9 };
      })(),
      driftActive: this.lastIsSliding && Math.abs(this.playerSpeed) > 10.5 && this.driftLivePts > 5,
      driftLivePts: Math.round(this.driftLivePts),
      cameraMode: this.playerCameraMode,
      steerRatio: Number(this.steerSmoothed.toFixed(3)),
      blownWheelCount: getWheelIntegrityModifiers(this.wheelIntegrity).failedWheelCount,
      takedownCount: this.takedownCount,
      spotlightLocked: this.spotlightLocked,

      tutorialStep: this.tutorialStep,
      blips,

      hardMode: this.hardMode,
      runElapsedSec: Number(this.runElapsedSec.toFixed(1)),
      miniObjectiveLabel: this.miniObjectiveLabel,
      miniObjectiveStatus: this.miniObjectiveStatus,
      alertReasonBanner: this.alertReasonBanner,
      setPieceBanner: this.setPieceBanner,
      kachingweTrust: this.kachingweTrust,
      joeTrust: this.joeTrust,
      kachingweDistM: (() => {
        let best: number | null = null;
        for (let i = 0; i < this.directorateActors.length; i++) {
          const d = this.directorateActors[i];
          if (!this.isDirectorateActive(i, d)) continue;
          const dist = Math.round(Math.hypot(this.playerX - d.x, this.playerZ - d.z));
          if (best === null || dist < best) best = dist;
        }
        return best;
      })(),
      spikeStripAheadDistM: (() => {
        let nearest: number | null = null;
        for (const sp of this.spikeStrips) {
          if (!sp.active || sp.z > this.playerZ + 4) continue;
          const sd = Math.round(Math.hypot(this.playerX - sp.x, this.playerZ - sp.z));
          if (sd < 120 && (nearest === null || sd < nearest)) nearest = sd;
        }
        return nearest;
      })(),
      livestockAheadDistM: (() => {
        let nearest: number | null = null;
        for (const o of this.roadObstacles) {
          if (o.def.kind !== 'livestock' && o.def.kind !== 'marketCrowd') continue;
          if (o.z > this.playerZ + 4) continue;
          const ld = Math.round(Math.hypot(this.playerX - o.x, this.playerZ - o.z));
          if (ld < 90 && (nearest === null || ld < nearest)) nearest = ld;
        }
        return nearest;
      })(),
      heliSpotterSearching: this.heliSpotterActive,
      inCanopyCover: this.inCanopyCover,
      inTunnel: this.inTunnel,
      activeTunnelCode: this.activeTunnelCode,
      activeCollectibleNearby: this.activeCollectibleNearby,
      muteSafeCueIcon:
        this.samWarningActive
          ? 'sam'
          : this.incomingFireWarning || this.mgBurstWarning
            ? 'fire'
            : this.pursuitLevel > 0
              ? 'siren'
              : this.directorateScanningPlate
                ? 'scan'
                : this.pullOverGraceTimer > 0
                  ? 'pullover'
                  : 'none',
      upgradesNormalizedPvp: this.coopModeKind === 'onlinePursuit',

      hasDeliveryReceipt: this.hasDeliveryReceipt,
      receiptSubmitted: this.receiptSubmitted,
      duplicateConfirmed: this.duplicateConfirmed,
      hasLedger: this.hasLedger,
      witnessRendezvousConfirmed: this.witnessRendezvousConfirmed,
      witnessAuthenticated: this.witnessAuthenticated,
      ch5Step,
      stripConfirmedByPlayer: this.stripConfirmedByPlayer,
      scanTargetBodyType: scanMeta ? scanMeta.bodyType : null,
      scanTargetColour: scanMeta ? scanMeta.colour : null,
      policeObjectiveStage: this.playerRole === 'police' ? this.policeObjectiveStage : undefined,
      shieldAbsorbedAirHit: this.shieldAbsorbedAirHit,
      heavyCollisionAfterLanding: this.heavyCollisionAfterLanding,
      containmentActive: this.containmentActive,
      containmentIntersectionZ: this.containmentIntersectionZ,
      waitingForPartnerCheckpoint: this.waitingForPartnerCheckpoint,
      districtId: zone.districtId,
      districtAreas: zone.districtAreas,
      roadTier: zone.roadTier,
      activeCarModel: this.cosmetics.carModel ?? 'car_gt3',
      lawVehicleChoice: this.lawVehicleChoice,
      activeRadioTrack: this.radioTrack,
      dynamicRadioActive: this.dynamicRadioEnabled,
      ch1Beat: isCh1Driver ? this.ch1Beat : null,
      ch1RouteChoice: isCh1Driver ? this.ch1RouteChoice : null,
      ch1TerminalDistM: isCh1Driver
        ? Math.round(Math.hypot(this.playerX - CH1_LOCATIONS.courierTerminal.x, this.playerZ - CH1_LOCATIONS.courierTerminal.z))
        : null,
      ch1MercyReturnDistM: isCh1Driver
        ? Math.round(Math.hypot(this.playerX - CH1_LOCATIONS.northGarageReturn.x, this.playerZ - CH1_LOCATIONS.northGarageReturn.z))
        : null,
      anprScanOverlay: this.anprScanOverlayTimer > 0 ? this.anprScanOverlayPayload : null,
      policeAwareness: this.awarenessState,
      evidenceVehiclePct: Math.round(this.evidenceConf.vehicle),
      evidenceOutfitPct: Math.round(this.evidenceConf.outfit),
      evidenceFacePct: Math.round(this.evidenceConf.face),
      evidenceOverallPct: this.evidenceConf.overall,
      spotterBlockedByCover: this.spotterBlockedByCover,
      activeUnitRoles: { ...this.activeUnitRoles },
      adaptiveCounterLabel: this.adaptiveDiff.counterLabelEn,
      beliefHotspots: this.beliefTopPeaks.map((p) => ({ x: p.x, z: p.z, prob: p.prob })),
      glbLoadingLabel: this.glbLoadingLabel,
      webglContextLost: this.webglContextLost,
      styleScore: this.styleScore,
      stylePendingPts: this.stylePendingPts,
      styleMultiplier: this.styleMultiplier,
      styleComboRatio:
        this.stylePendingPts > 0
          ? Number(Math.max(0, Math.min(1, this.styleComboTimerSec / this.styleComboMaxSec)).toFixed(2))
          : 0,
      styleLastTagEn: this.styleLastTagEn,
      styleLastTagNy: this.styleLastTagNy,
      styleBankedToastEn: this.styleBankedToastEn,
      nearMissCount: this.runNearMissCount,
      proximityRushPct: Math.round(this.proximityRushIntensity * 100),
      nextTurnCue: !isAir
        ? (() => {
            const navTarget =
              currentStop
                ? { x: currentStop.x, z: currentStop.z }
                : levelCheckpoint
                  ? { x: levelCheckpoint.x, z: levelCheckpoint.z }
                  : this.inGetawayCar
                    ? { x: activeSite.checkpoint.x, z: activeSite.checkpoint.z }
                    : { x: LANDMARKS.airstripCarPark.x, z: LANDMARKS.airstripCarPark.z };
            return computeRouteGuidance(this.playerX, this.playerZ, navTarget.x, navTarget.z, roadCenterX);
          })()
        : undefined,
      escapeGuidance: (() => {
        const guidance =
          this.playerRole === 'driver' && !isAir
            ? (() => {
                const pursuers: PursuerThreat[] = [];
                for (let i = 0; i < this.policeActors.length; i++) {
                  const p = this.policeActors[i];
                  if (this.isPoliceActive(i, p)) pursuers.push({ x: p.x, z: p.z, kind: 'police' });
                }
                for (let i = 0; i < this.directorateActors.length; i++) {
                  const d = this.directorateActors[i];
                  if (this.isDirectorateActive(i, d)) pursuers.push({ x: d.x, z: d.z, kind: 'directorate' });
                }
                for (const hb of this.hoverBikeActors) {
                  pursuers.push({
                    x: hb.x,
                    z: hb.z,
                    kind: hb.faction === 'police' ? 'hoverPolice' : 'hoverDirectorate',
                  });
                }
                for (const fc of this.policeFootChasers) {
                  if (fc.active) pursuers.push({ x: fc.x, z: fc.z, kind: 'officerFoot' });
                }
                for (const fc of this.directorateFootChasers) {
                  if (fc.active) pursuers.push({ x: fc.x, z: fc.z, kind: 'officerFoot' });
                }
                if (this.roadblockActive && !this.roadblockBreached) {
                  pursuers.push({ x: this.roadblockX, z: this.roadblockZ, kind: 'roadblock' });
                }
                if (this.gunshipActive) {
                  pursuers.push({ x: this.gunshipX, z: this.gunshipZ, kind: 'military' });
                }
                if (this.coopModeKind === 'onlinePursuit') {
                  for (const rem of this.onlineRemotePlayers) {
                    if (!rem.connected) continue;
                    if (rem.role === 'police' || rem.role === 'directorate') {
                      pursuers.push({ x: rem.x, z: rem.z, kind: rem.role });
                    }
                  }
                }
                const spareCars =
                  this.coopModeKind !== 'coopConvoy'
                    ? this.spareCarActors
                        .filter((sc) => !sc.taken)
                        .map((sc) => ({ id: sc.def.id, label: sc.def.label, x: sc.def.x, z: sc.def.z }))
                    : [];
                return computeDriverEscapePlan({
                  playerX: this.playerX,
                  playerZ: this.playerZ,
                  onFoot: this.vehicleMode === 'onFoot',
                  carDisabled: this.currentCarDisabled,
                  pursuitLevel: this.pursuitLevel,
                  plateAlertActive: this.plateAlertActive,
                  policeAwareness: this.awarenessState,
                  inCoverNow: this.inCanopyCover || this.spotterBlockedByCover,
                  pursuers,
                  beliefHotspots: this.beliefTopPeaks,
                  spareCars,
                });
              })()
            : undefined;
        this.updateEscapeRouteLine(guidance?.waypoints?.map(([x, z]) => ({ x, z })));
        return guidance;
      })(),

      ...(() => {
        const lostSecEst =
          this.pursuitLevel > 0 ? Math.max(1, Math.ceil((1 - this.pursuitEscapeProgress) * 6)) : 0;
        const resolvedPursuit = resolvePlayerPursuitHudState({
          awarenessState: this.awarenessState,
          pursuitLevel: this.pursuitLevel,
          pursuitCooldown: lostSecEst,
          plateAlertActive: this.plateAlertActive,
          plateAlertRemainingSec: this.plateAlertRemainingSec,
        });
        const distSite = Math.hypot(this.playerX - activeSite.x, this.playerZ - activeSite.z);
        const targetAlt = activeSite.elevationY + Math.min(45, distSite * 0.085);
        const glideslopeErrorM =
          isAir && this.vehicleMode === 'dornier228' && !aircraftOnGround && distSite < 650
            ? Number((this.playerY - targetAlt).toFixed(1))
            : null;
        const agl = Math.max(0, this.playerY - groundYHere);
        const landingCallout: 'tooFast' | 'flareNow' | 'aligned' | null =
          isAir && this.vehicleMode === 'dornier228' && !aircraftOnGround && distSite < 420
            ? speedKmh > 134
              ? 'tooFast'
              : agl <= 8 && distSite < 130
                ? 'flareNow'
                : runwayAlignmentStatus === 'aligned'
                  ? 'aligned'
                  : null
            : null;
        return {
          playerPursuitState: resolvedPursuit.hudState,
          lostCountdownSec: resolvedPursuit.lostCountdownSec,
          adaptationBannerEn: this.adaptiveDiff.counterLabelEn,
          adaptationBannerNy: this.adaptiveDiff.counterLabelNy,
          mercyCalloutEn: this.mercyCalloutTimer > 0 ? this.mercyCalloutEn : null,
          mercyCalloutNy: this.mercyCalloutTimer > 0 ? this.mercyCalloutNy : null,
          roadblockTelegraphSec:
            this.roadblockTelegraphTimer > 0 ? Number(this.roadblockTelegraphTimer.toFixed(1)) : null,
          roadblockTelegraphX: this.roadblockTelegraphTimer > 0 ? this.roadblockX : null,
          roadblockTelegraphZ: this.roadblockTelegraphTimer > 0 ? this.roadblockZ : null,
          pickupToast: this.pickupToastTimer > 0 ? this.pickupToast : null,
          gripAlertEn: this.gripAlertTimer > 0 ? this.gripAlertEn : null,
          gripAlertNy: this.gripAlertTimer > 0 ? this.gripAlertNy : null,
          glideslopeErrorM,
          landingCallout,
          flapsDeployed: this.flapsDeployed,
          gearDown: this.gearDown,
          onFootCanSwapOutfit: this.vehicleMode === 'onFoot' && this.outfitSwapCooldown <= 0,
          outfitSwappedCount: this.outfitSwappedCount,
          notoriety: this.notorietyScore,
          oneTimeHintId: this.oneTimeHintTimer > 0 ? this.oneTimeHintId : null,
          oneTimeHintEn: this.oneTimeHintTimer > 0 ? this.oneTimeHintEn : null,
          oneTimeHintNy: this.oneTimeHintTimer > 0 ? this.oneTimeHintNy : null,
          ambush:
            this.lastAmbushTickOutput?.telemetryState ??
            this.ambushSystem?.buildTelemetryState(this.assistSettings.steeringAssist),
          ridgeClearance: this.ridgeState.active
            ? buildRidgeTelemetry(
                this.ridgeState,
                { x: this.playerX, y: this.playerY, z: this.playerZ },
                this.playerHeading,
              )
            : null,
          crash: this.crashDamage.getTelemetrySummary(),
        };
      })(),
    });
  }

  private getCh5Step(): Ch5Step {
    if (this.inGetawayCar || this.escapeStage === 'getawayDrive' || this.escapeStage === 'completed') {
      return 'witnessGate';
    }
    if (this.escapeStage === 'landedOnFoot') {
      return this.vehicleMode === 'dornier228' ? 'shutDownExit' : 'reachSupportCar';
    }
    if (this.vehicleMode === 'dornier228') {
      if (!this.wasAirborneThisFlight && this.aircraftEngineState.dornier228 !== 'running') {
        return 'startEngine';
      }
      if (!this.wasAirborneThisFlight) {
        return 'takeoff';
      }
      if (!this.stripConfirmedByPlayer && !this.wasOnDestinationRunway) {
        return 'selectStrip';
      }
      return 'landStop';
    }
    return this.getawayCarRevealed ? 'reachSupportCar' : 'shutDownExit';
  }

  public getActiveCitySectors(): CitySectorId[] {
    return this.cityWorld ? this.cityWorld.getActiveSectorIds() : [];
  }

  public getTrafficDensityStatus(): {
    districtId: CityDistrictId;
    densityTier: TrafficDensityTier;
    activeCount: number;
    targetCount: number;
    poolSize: number;
    period: TrafficTimePeriod;
    formattedTime: string;
    rushIntensity: number;
    isMajorRoad: boolean;
    densityMultiplier: number;
    spawnRateMultiplier: number;
  } {
    let activeCount = 0;
    for (const t of this.trafficActors) {
      if (t.active) activeCount++;
    }
    const snap =
      this.lastTrafficDensitySnapshot ??
      this.trafficDensityManager.evaluate(
        this.currentTrafficDistrict,
        this.graphicsPreset,
        this.timeOfDay,
        this.assistSettings.slowerHazards,
      );
    return {
      districtId: this.currentTrafficDistrict,
      densityTier: DISTRICT_TRAFFIC_PROFILES[this.currentTrafficDistrict].densityTier,
      activeCount,
      targetCount: this.targetTrafficCount,
      poolSize: this.trafficActors.length,
      period: snap.period,
      formattedTime: snap.formattedTime,
      rushIntensity: snap.rushIntensity,
      isMajorRoad: snap.isMajorRoad,
      densityMultiplier: snap.densityMultiplier,
      spawnRateMultiplier: snap.spawnRateMultiplier,
    };
  }

  public getWildlifeStatus() {
    return this.wildlifeSystem?.getStatus() ?? null;
  }

  public getCapitalVendorStats() {
    return this.cityWorld?.getCapitalVendorStats() ?? null;
  }

  public getLawEnforcementStatus(): {
    policeVehicleCount: number;
    directorateVehicleCount: number;
    hoverBikeCount: number;
    policeFootPoolCount: number;
    directorateFootPoolCount: number;
    activePoliceFootCount: number;
    activeDirectorateFootCount: number;
    footChaseSirenActive: boolean;
  } {
    return {
      policeVehicleCount: this.policeActors.length,
      directorateVehicleCount: this.directorateActors.length,
      hoverBikeCount: this.hoverBikeActors.length,
      policeFootPoolCount: this.policeFootChasers.length,
      directorateFootPoolCount: this.directorateFootChasers.length,
      activePoliceFootCount: this.policeFootChasers.filter((f) => f.active).length,
      activeDirectorateFootCount: this.directorateFootChasers.filter((f) => f.active).length,
      footChaseSirenActive: this.footChaseSirenActive,
    };
  }

  private buildLakeMalawiFleet(): void {
    const WATER_Y = -1.15;
    this.lakeBoats = [];

    // Two timber fishing jetties running from the sandy west beach out into navigable water
    const jettyDefs: ReadonlyArray<{ x: number; z: number; length: number }> = [
      { x: 226, z: 40, length: 38 },
      { x: 226, z: -175, length: 36 },
    ];
    for (const jd of jettyDefs) {
      const jetty = createLakeJetty(jd.length);
      jetty.position.set(jd.x, -0.35, jd.z);
      this.scene.add(jetty);
    }

    const wakeGeo = new THREE.PlaneGeometry(1, 1);
    wakeGeo.rotateX(-Math.PI / 2);
    const wakeMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });

    const addBoat = (
      root: THREE.Group,
      kind: 'moored' | 'fishing' | 'sailboat' | 'ferry',
      centerX: number,
      centerZ: number,
      opts: {
        radiusX?: number;
        radiusZ?: number;
        speed?: number;
        phase?: number;
        baseYaw?: number;
        bobAmp?: number;
        rollAmp?: number;
        heelRad?: number;
        wakeW?: number;
        wakeL?: number;
        wakeZ?: number;
      } = {},
    ): void => {
      let wake: THREE.Mesh | null = null;
      if (opts.wakeW && opts.wakeL) {
        wake = new THREE.Mesh(wakeGeo, wakeMat);
        wake.scale.set(opts.wakeW, 1, opts.wakeL);
        wake.position.set(0, 0.05, opts.wakeZ ?? 7.5);
        root.add(wake);
      }
      root.position.set(centerX, WATER_Y, centerZ);
      root.rotation.y = opts.baseYaw ?? 0;
      this.scene.add(root);
      this.lakeBoats.push({
        root,
        wake,
        kind,
        centerX,
        centerZ,
        radiusX: opts.radiusX ?? 0,
        radiusZ: opts.radiusZ ?? 0,
        speed: opts.speed ?? 0,
        phase: opts.phase ?? 0,
        baseYaw: opts.baseYaw ?? 0,
        bobAmp: opts.bobAmp ?? 0.09,
        rollAmp: opts.rollAmp ?? 0.045,
        heelRad: opts.heelRad ?? 0,
        lastX: centerX,
        lastZ: centerZ,
      });
    };

    // 1. Six moored wooden fishing boats floating clearly off the jetties & sandy shoreline (x >= 264)
    const mooredSpecs: ReadonlyArray<{ x: number; z: number; yaw: number; accent: number }> = [
      { x: 266, z: 26, yaw: 0.25, accent: 0x0ea5e9 },
      { x: 270, z: 54, yaw: -0.3, accent: 0xdc2626 },
      { x: 265, z: 86, yaw: 0.55, accent: 0xf59e0b },
      { x: 266, z: -158, yaw: 0.18, accent: 0x10b981 },
      { x: 269, z: -192, yaw: -0.42, accent: 0x0284c7 },
      { x: 268, z: -260, yaw: 0.4, accent: 0xea580c },
    ];
    mooredSpecs.forEach((m, i) => {
      addBoat(createFishingBoat(m.accent), 'moored', m.x, m.z, {
        baseYaw: m.yaw,
        phase: i * 1.37,
        bobAmp: 0.1,
        rollAmp: 0.055,
      });
    });

    // 2. Five active fishing boats cruising gentle open loops in the western/mid bay
    const cruisingFishing: ReadonlyArray<{
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      speed: number;
      accent: number;
    }> = [
      { cx: 332, cz: 78, rx: 32, rz: 48, speed: 0.085, accent: 0x0ea5e9 },
      { cx: 345, cz: -75, rx: 36, rz: 54, speed: -0.072, accent: 0xf59e0b },
      { cx: 362, cz: -255, rx: 42, rz: 58, speed: 0.068, accent: 0xef4444 },
      { cx: 328, cz: -415, rx: 30, rz: 46, speed: -0.078, accent: 0x10b981 },
      { cx: 392, cz: -565, rx: 44, rz: 56, speed: 0.064, accent: 0x0284c7 },
    ];
    cruisingFishing.forEach((c, i) => {
      addBoat(createFishingBoat(c.accent), 'fishing', c.cx, c.cz, {
        radiusX: c.rx,
        radiusZ: c.rz,
        speed: c.speed,
        phase: i * 1.18,
        bobAmp: 0.11,
        rollAmp: 0.05,
        wakeW: 2.6,
        wakeL: 9.5,
        wakeZ: 8.2,
      });
    });

    // 3. Five traditional Lake Malawi lateen sailboats / dhows gliding across the bay
    const sailboatSpecs: ReadonlyArray<{
      cx: number;
      cz: number;
      rx: number;
      rz: number;
      speed: number;
      sail: number;
      accent: number;
    }> = [
      { cx: 410, cz: 52, rx: 52, rz: 66, speed: 0.06, sail: 0xfef3c7, accent: 0x0d9488 },
      { cx: 525, cz: -45, rx: 58, rz: 78, speed: -0.052, sail: 0xffffff, accent: 0xb91c1c },
      { cx: 420, cz: -290, rx: 54, rz: 74, speed: 0.048, sail: 0xfde68a, accent: 0x0369a1 },
      { cx: 545, cz: -380, rx: 52, rz: 84, speed: -0.056, sail: 0xfff7ed, accent: 0xd97706 },
      { cx: 515, cz: -610, rx: 64, rz: 62, speed: 0.05, sail: 0xfef9c3, accent: 0x0f766e },
    ];
    sailboatSpecs.forEach((s, i) => {
      addBoat(createLakeSailboat(s.sail, s.accent), 'sailboat', s.cx, s.cz, {
        radiusX: s.rx,
        radiusZ: s.rz,
        speed: s.speed,
        phase: i * 1.45,
        bobAmp: 0.14,
        rollAmp: 0.04,
        heelRad: s.speed >= 0 ? 0.09 : -0.09,
        wakeW: 3.4,
        wakeL: 13,
        wakeZ: 11.8,
      });
    });

    // 4. Flagship MV Ilala-inspired Lake Ferry cruising north-south along the deep central channel
    addBoat(createLakeFerry(), 'ferry', 465, -220, {
      radiusX: 16,
      radiusZ: 280,
      speed: 0.022,
      phase: 0.35,
      bobAmp: 0.12,
      rollAmp: 0.018,
      wakeW: 8.6,
      wakeL: 26,
      wakeZ: 26.5,
    });
  }

  private updateLakeBoats(): void {
    if (this.lakeBoats.length === 0) return;
    const t = this.elapsed;
    const WATER_Y = -1.15;
    for (let i = 0; i < this.lakeBoats.length; i++) {
      const b = this.lakeBoats[i];
      if (b.kind === 'moored') {
        b.root.position.y = WATER_Y + Math.sin(t * 1.55 + b.phase) * b.bobAmp;
        b.root.rotation.z = Math.sin(t * 1.1 + b.phase) * b.rollAmp;
        b.root.rotation.x = Math.cos(t * 0.9 + b.phase) * (b.rollAmp * 0.55);
        continue;
      }

      const ang = t * b.speed + b.phase;
      const x = b.centerX + Math.cos(ang) * b.radiusX;
      const z = b.centerZ + Math.sin(ang) * b.radiusZ;
      const dx = -Math.sin(ang) * b.radiusX * b.speed;
      const dz = Math.cos(ang) * b.radiusZ * b.speed;
      // Local bow faces -Z, so yaw = atan2(-dx, -dz)
      const yaw = Math.atan2(-dx, -dz);

      b.root.position.set(x, WATER_Y + Math.sin(t * 1.3 + b.phase) * b.bobAmp, z);
      b.root.rotation.y = yaw;
      b.root.rotation.z = b.heelRad + Math.sin(t * 1.05 + b.phase) * b.rollAmp;
      b.root.rotation.x = Math.cos(t * 0.85 + b.phase) * (b.rollAmp * 0.45);
      if (b.wake) {
        const pulse = 0.88 + Math.sin(t * 3.8 + b.phase) * 0.12;
        b.wake.scale.x = b.kind === 'ferry' ? 8.6 * pulse : b.kind === 'sailboat' ? 3.4 * pulse : 2.6 * pulse;
      }
      b.lastX = x;
      b.lastZ = z;
    }
  }

  private initAmbushSystem(): void {
    for (const unsub of this.ambushBusUnsubs) unsub();
    this.ambushBusUnsubs = [];
    this.ambushSystem = new AmbushSystem(2063);
    this.ambushSystem.init();
    const bus = this.ambushSystem.bus;

    this.ambushBusUnsubs.push(bus.on('ambush:started', (p) => {
      soundEngine.playChime('warning');
      this.pushPedestrianChaosEvent('siren', this.playerX, this.playerZ, 42, 0.78);
      this.emitRadio(
        'Road Watch · Bandit Alert',
        `Bandit roadblock ahead on ${p.corridorName}! Keep moving through the open lane, or Call 990 [${this.getKeyBindings().callPolice ?? 'KeyC'}].`,
        `Zigawenga zatseka msewu pa ${p.corridorName}! Pitani mbali yotseguka kapena imbirani 990.`,
        'alert',
      );
    }));

    this.ambushBusUnsubs.push(bus.on('ambush:resolved', (p) => {
      const allowRewards = !this.ambushSystem.controller.isForced || AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush;
      if (p.outcome === 'ESCAPED') {
        soundEngine.playChime('success');
        if (this.reportedAmbushId && allowRewards) {
          const arrestBonus = this.creditWallet.confirmArrest(
            this.reportedAmbushId,
            this.reportedAmbushThreat,
            this.getEconomyClockMs(),
          );
          if (arrestBonus > 0) {
            this.cash += arrestBonus;
            this.emitRadio(
              'MPS 990 Arrest Bonus',
              `990 confirmed arrest on your report! +MK ${arrestBonus.toLocaleString()} bonus.`,
              `Apolisi agwira zigawenga zomwe mudanena! +MK ${arrestBonus.toLocaleString()}.`,
              'info',
            );
          }
          this.reportedAmbushId = null;
        } else {
          this.reportedAmbushId = null;
        }
        this.emitRadio(
          'Road Watch',
          `Ambush evaded in ${p.durationSec}s! Repair any flat tires or fuel leak at a Garage or Fuel Stop.`,
          `Mwathawa ambush! Konzani matayala kapena mafuta ku Garage.`,
          'info',
        );
      } else if (p.outcome === 'HIJACKED') {
        soundEngine.playChime('crash');
        this.emitRadio(
          'Roadside Tow · Recovery',
          `Vehicle overwhelmed — towed ${AMBUSH_CONFIG.hijack.recoveryRespawnAheadM}m clear ahead (MK ${AMBUSH_CONFIG.hijack.recoveryFineMk} recovery fee logged).`,
          `Galimoto yathandizidwa ndikupititsidwa mtsogolo (MK ${AMBUSH_CONFIG.hijack.recoveryFineMk}).`,
          'warning',
        );
      }
      this.persistAmbushAtCheckpoint();
    }));

    this.ambushBusUnsubs.push(bus.on('bandit:telegraph', () => {
      soundEngine.playChime('warning');
    }));

    this.ambushBusUnsubs.push(bus.on('weapon:shotFired', (p) => {
      soundEngine.playChime('shot');
      this.vfx.emitCollisionSparks(p.x, p.y, p.z, 3);
      this.pushPedestrianChaosEvent('gunfire', p.x, p.z, 34, 0.92);
    }));

    this.ambushBusUnsubs.push(bus.on('vehicle:subsystemHit', (p) => {
      soundEngine.playChime('crash');
      this.shakeIntensity = Math.min(0.65, this.shakeIntensity + 0.28);
      this.vfx.emitCollisionSparks(this.playerX, this.playerY + 0.75, this.playerZ, 8);
      if (p.kind === 'fuel' && p.fuelLeaking) {
        this.emitRadio(
          'Vehicle Damage',
          'Fuel tank punctured — slow fuel leak down to 22% reserve. Visit any Garage or Fuel Stop to seal!',
          'Thanki la mafuta laboola — konzani ku Garage kapena Fuel Stop!',
          'warning',
        );
      }
    }));

    this.ambushBusUnsubs.push(bus.on('police:arrived', (p) => {
      soundEngine.playChime('success');
      this.emitRadio(
        'MPS 990 Rapid Response',
        p.waivedMk <= 0 && this.ambushSystem.controller.isForced && !AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush
          ? '990 patrol arrived! Bandits dispersed (no rewards on forced debug ambush).'
          : p.tier === 'FULL'
            ? `990 patrol arrived! Bandits dispersed — Clean Slate 100% waiver applied (-MK ${p.waivedMk.toLocaleString()}).`
            : `990 patrol arrived! Bandits dispersed — 50% waiver applied (-MK ${p.waivedMk.toLocaleString()}, MK ${p.remainingMk.toLocaleString()} due).`,
        `Apolisi 990 afika! Mlandu wachepetsedwa ndi -MK ${p.waivedMk.toLocaleString()}.`,
        'info',
      );
      this.persistAmbushAtCheckpoint();
    }));

    this.ambushBusUnsubs.push(bus.on('police:falseReport', (p) => {
      soundEngine.playChime('offence');
      this.emitRadio(
        'MPS 990 Control',
        `False 990 distress report! x2 penalty MK ${p.amountMk.toLocaleString()} added to your ledger.`,
        `Kuitana 990 popanda ngozi! Mlandu wa MK ${p.amountMk.toLocaleString()} walembedwa.`,
        'alert',
      );
      this.persistAmbushAtCheckpoint();
    }));

    // Pooled 3 bandit sedans + amber roof beacons (zero runtime allocation)
    const plates = ['BW 914 MW', 'MN 308 MW', 'ZA 622 MW'] as const;
    const colors = [0x2b2d30, 0x4a2518, 0x3a3228] as const;
    const beaconGeo = new THREE.BoxGeometry(0.46, 0.16, 0.24);
    for (let i = 0; i < AMBUSH_CONFIG.banditPool.maxPoolSize; i++) {
      const root = createPlateSedan(this.textures, plates[i % plates.length], colors[i % colors.length]);
      const beaconMat = new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 1.5,
      });
      const beacon = new THREE.Mesh(beaconGeo, beaconMat);
      beacon.position.set(0, 1.56, 0.05);
      root.add(beacon);
      root.visible = false;
      this.scene.add(root);
      this.ambushBanditMeshes.push({ root, beacon });
    }

    // Pooled tracer projectile bolts (24)
    const boltGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (let i = 0; i < AMBUSH_CONFIG.banditPool.projectilePoolSize; i++) {
      const bolt = new THREE.Mesh(boltGeo, boltMat);
      bolt.visible = false;
      this.scene.add(bolt);
      this.ambushProjectileMeshes.push(bolt);
    }

    // Pooled makeshift bandit roadblock barricade + pulsing flare (zero runtime allocation)
    const roadblockGroup = new THREE.Group();
    const drumGeo = new THREE.CylinderGeometry(0.36, 0.39, 0.96, 10);
    const stripeGeo = new THREE.CylinderGeometry(0.385, 0.385, 0.22, 10);
    const drumRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.25 });
    const drumDarkMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.75, metalness: 0.15 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.4,
    });
    const drumOffsets: readonly number[] = [-1.45, -0.1, 1.3];
    for (let i = 0; i < drumOffsets.length; i++) {
      const drum = new THREE.Mesh(drumGeo, i % 2 === 0 ? drumRedMat : drumDarkMat);
      drum.position.set(drumOffsets[i], 0.48, i === 1 ? 0.18 : 0);
      drum.castShadow = true;
      roadblockGroup.add(drum);
      const stripe = new THREE.Mesh(stripeGeo, stripeMat);
      stripe.position.set(0, 0.18, 0);
      drum.add(stripe);
    }
    const plankGeo = new THREE.BoxGeometry(3.55, 0.24, 0.12);
    const plankMat = new THREE.MeshStandardMaterial({
      color: 0xb45309,
      roughness: 0.85,
      metalness: 0.05,
    });
    const plank = new THREE.Mesh(plankGeo, plankMat);
    plank.position.set(-0.08, 0.88, 0.22);
    plank.rotation.z = 0.03;
    roadblockGroup.add(plank);

    const warnSignGeo = new THREE.BoxGeometry(2.1, 0.14, 0.14);
    const warnSignMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xb91c1c,
      emissiveIntensity: 0.9,
    });
    const warnStrip = new THREE.Mesh(warnSignGeo, warnSignMat);
    warnStrip.position.set(-0.08, 1.02, 0.25);
    roadblockGroup.add(warnStrip);

    const flareMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const flare = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), flareMat);
    flare.position.set(-1.9, 0.18, -0.55);
    roadblockGroup.add(flare);
    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff5a1f,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(new THREE.RingGeometry(0.28, 1.25, 16), haloMat);
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(-1.9, 0.06, -0.55);
    roadblockGroup.add(halo);
    roadblockGroup.visible = false;
    this.scene.add(roadblockGroup);
    this.ambushRoadblockGroup = roadblockGroup;
    this.ambushFlareMesh = flare;
    this.ambushFlareHalo = halo;

    // Pooled 2 waving foot bandits trying to wave down & stop incoming cars
    const legGeo = new THREE.BoxGeometry(0.22, 0.78, 0.22);
    const torsoGeo = new THREE.BoxGeometry(0.54, 0.7, 0.3);
    const headGeo = new THREE.SphereGeometry(0.2, 8, 8);
    const bandanaGeo = new THREE.CylinderGeometry(0.215, 0.215, 0.1, 10);
    const armGeo = new THREE.BoxGeometry(0.16, 0.58, 0.16);
    const batonGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.52, 6);
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.9 });
    const jacketMats = [
      new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 }),
      new THREE.MeshStandardMaterial({ color: 0x3b261d, roughness: 0.85 }),
    ];
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c3824, roughness: 0.78 });
    const bandanaMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0x7f1d1d,
      emissiveIntensity: 0.35,
      roughness: 0.65,
    });
    const batonMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    for (let i = 0; i < 2; i++) {
      const root = new THREE.Group();
      const leftLeg = new THREE.Mesh(legGeo, pantsMat);
      leftLeg.position.set(-0.14, 0.39, 0);
      const rightLeg = new THREE.Mesh(legGeo, pantsMat);
      rightLeg.position.set(0.14, 0.39, 0);
      const torso = new THREE.Mesh(torsoGeo, jacketMats[i]);
      torso.position.set(0, 1.12, 0);
      torso.castShadow = true;
      const head = new THREE.Mesh(headGeo, skinMat);
      head.position.set(0, 1.66, 0);
      const bandana = new THREE.Mesh(bandanaGeo, bandanaMat);
      bandana.position.set(0, 1.72, 0);
      const leftArm = new THREE.Mesh(armGeo, jacketMats[i]);
      leftArm.position.set(-0.36, 1.1, 0);
      leftArm.rotation.z = 0.22;

      const armPivot = new THREE.Group();
      armPivot.position.set(0.35, 1.38, 0);
      const rightArm = new THREE.Mesh(armGeo, jacketMats[i]);
      rightArm.position.set(0, 0.26, 0);
      const baton = new THREE.Mesh(batonGeo, batonMat);
      baton.position.set(0, 0.66, 0);
      armPivot.add(rightArm, baton);

      root.add(leftLeg, rightLeg, torso, head, bandana, leftArm, armPivot);
      root.visible = false;
      this.scene.add(root);
      this.ambushFootBandits.push({ root, armPivot, baton });
    }
  }

  private stepAmbushSystem(dt: number): void {
    if (!this.ambushSystem) return;
    if (!this.paused && this.running && Number.isFinite(dt) && dt > 0) {
      this.ambushStepClockSec += Math.min(AMBUSH_CONFIG.clock.maxDtSec, dt);
    }
    if (this.ambushStepClockSec < this.ambushStepDisabledUntilSec) return;
    try {
      this.stepAmbushSystemInner(dt);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!this.ambushLoggedErrors.has(msg)) {
        this.ambushLoggedErrors.add(msg);
        console.error(`[stepAmbushSystem] Isolated ambush fault for ${AMBUSH_CONFIG.errorIsolation.stageCooldownSec}s:`, msg);
      }
      this.ambushStepDisabledUntilSec = this.ambushStepClockSec + AMBUSH_CONFIG.errorIsolation.stageCooldownSec;
    }
  }

  private stepAmbushSystemInner(dt: number): void {
    if (this.ambushBarricadeBumpCooldown > 0) {
      this.ambushBarricadeBumpCooldown = Math.max(0, this.ambushBarricadeBumpCooldown - dt);
    }
    const isGround = this.vehicleMode === 'car' || this.vehicleMode === 'truck';
    const inCh1Intro =
      this.gameMode === 'career' &&
      this.careerLevel === 1 &&
      (this.ch1Beat === 'leaveGarage' || this.ch1Beat === 'passScanner');
    const eligible =
      (this.gameMode === 'freeRoam' ||
        this.gameMode === 'career' ||
        this.gameMode === 'pursuitChallenge') &&
      this.playerRole === 'driver' &&
      isGround &&
      !inCh1Intro &&
      !this.inGetawayCar &&
      !this.coopModeKind;

    const nearGarage = LANDMARKS.garages.some(
      (g) => Math.hypot(this.playerX - g.x, this.playerZ - g.z) < 15,
    );
    const nearFuelStop = LANDMARKS.fuelStops.some(
      (f) => Math.hypot(this.playerX - f.x, this.playerZ - f.z) < 16,
    );
    const extraExcluded: Array<{ id: string; x: number; z: number }> = [];
    if (this.roadblockActive) {
      extraExcluded.push({ id: 'activeRoadblock', x: this.roadblockX, z: this.roadblockZ });
    }

    const totalOutstanding = this.offences.reduce((sum, o) => sum + o.fineAmount, 0);
    const callFlag = this.ambushCallRequested;
    this.ambushCallRequested = false;

    const hourOfDay = this.timeOfDay === 'night' ? 21.5 : this.timeOfDay === 'dawn' ? 5.75 : 13.5;
    const output = this.ambushSystem.tick({
      rawDtSec: dt,
      paused: this.paused || !this.running,
      hourOfDay,
      eligibleMode: eligible,
      drivingGroundVehicle: isGround,
      playerX: this.playerX,
      playerY: this.playerY,
      playerZ: this.playerZ,
      playerHeading: this.playerHeading,
      playerSpeedMs: this.playerSpeed,
      playerHealth: this.playerHealth,
      pursuitActive:
        this.pursuitLevel > 0 || this.plateAlertActive || this.ambushPursuitSuppressSec > 0,
      steeringAssist: this.assistSettings.steeringAssist,
      slowerHazards: this.assistSettings.slowerHazards,
      nearGarage,
      nearFuelStop,
      externalOutstandingFineMk: totalOutstanding,
      extraExcludedPoints: extraExcluded,
      requestPoliceCall: callFlag,
    });
    this.lastAmbushTickOutput = output;

    if (output.policeCallResult) {
      this.handlePoliceCallFeedback(output.policeCallResult);
    }

    if (output.hijackRecovery) {
      const rec = output.hijackRecovery;
      this.playerX = rec.respawnX;
      this.playerY = rec.respawnY;
      this.playerZ = rec.respawnZ;
      this.playerHeading = rec.respawnHeading;
      this.playerSpeed = 14;
      this.playerHealth = Math.max(this.playerHealth, 70);
      this.recordOffence('failureToStop', rec.recoveryFineMk, 'Rural Ambush Tow', false);
    }

    if (output.policeArrival) {
      this.ambushPursuitSuppressSec = Math.max(
        this.ambushPursuitSuppressSec,
        output.policeArrival.pursuitSuppressSec,
      );
      this.pursuitLevel = 0;
      this.pursuitTimer = 0;
      this.pursuitEscapeProgress = 0;
      const allowRewards = !this.ambushSystem.controller.isForced || AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush;
      if (allowRewards) {
        if (output.policeArrival.tier === 'FULL') {
          this.offences = [];
        } else if (this.offences.length > 0) {
          this.offences = this.offences.map((o) => ({
            ...o,
            fineAmount: Math.max(10, Math.round(o.fineAmount * 0.5)),
          }));
        }
      }
    }

    this.syncAmbushVisualPools();
  }

  private handlePoliceCallFeedback(res: import('./ambush/policeReportSystem').PoliceCallResult): void {
    switch (res.reason) {
      case 'DISPATCHED': {
        soundEngine.playChime('radio');
        const activeBandits = this.ambushSystem?.agents.getPool().filter((a) => a.active).length ?? 1;
        const threat = Math.max(1, Math.min(5, activeBandits));
        const allowRewards = !this.ambushSystem?.controller.isForced || AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush;
        let reward = 0;
        if (allowRewards) {
          const banditId = `ambush_${Math.floor(this.playerX / 40)}_${Math.floor(this.playerZ / 40)}`;
          reward = this.creditWallet.reportBandit(banditId, threat, true, this.getEconomyClockMs());
          if (reward > 0) {
            this.cash += reward;
            this.reportedAmbushId = banditId;
            this.reportedAmbushThreat = threat;
          }
        }
        const rewardTag = reward > 0 ? ` (+MK ${reward.toLocaleString()} tip reward)` : '';
        this.emitRadio(
          'MPS 990 Dispatch',
          `990 Patrol dispatched! Signal ${res.signalBars}/4 — ETA ${res.etaSec}s${rewardTag}. Keep moving until patrol arrives!`,
          `Apolisi 990 akuthamangira! Adzafika mu masekondi ${res.etaSec}${rewardTag}.`,
          'info',
        );
        break;
      }
      case 'NO_SIGNAL':
        soundEngine.playChime('warning');
        this.emitRadio(
          '990 Signal Lost',
          `No cellular bars (0/4). Move toward M1 or a settlement (${res.attemptsRemaining} attempts left before 20s lockout).`,
          `Palibe netiweki (0/4). Pitani pafupi ndi msewu wa M1.`,
          'warning',
        );
        break;
      case 'LOCKED_OUT':
        soundEngine.playChime('offence');
        this.emitRadio(
          '990 Lockout',
          `Dialer locked for ${res.lockoutRemainingSec}s due to repeated zero-signal calls.`,
          `Foni yatsekedwa kwa masekondi ${res.lockoutRemainingSec}.`,
          'alert',
        );
        break;
      case 'ALREADY_DISPATCHED':
        this.emitRadio(
          'MPS 990 Dispatch',
          `Patrol already en route — ETA ${res.etaSec ?? 0}s.`,
          `Apolisi ali m’njira — masekondi ${res.etaSec ?? 0}.`,
          'info',
        );
        break;
      case 'FALSE_REPORT': {
        soundEngine.playChime('offence');
        this.ensureWalletBalanceMatchesCash();
        const nowMs = this.getEconomyClockMs();
        const penalty = this.creditWallet.reportBandit(`false_${nowMs}`, 1, false, nowMs);
        if (penalty < 0) {
          this.cash = Math.max(0, this.cash + penalty);
        }
        this.emitRadio(
          '990 False Report',
          `No active bandit threat found!${penalty < 0 ? ` MK ${Math.abs(penalty).toLocaleString()} false-report penalty.` : ''}`,
          `Palibe zigawenga zomwe zapezeka!`,
          'alert',
        );
        break;
      }
    }
  }

  private syncAmbushVisualPools(): void {
    if (!this.ambushSystem) return;
    const agentPool = this.ambushSystem.agents.getPool();
    const flash = Math.floor(this.elapsed * 8) % 2 === 0;
    let blockerState: import('./ambush/banditAgents').BanditAgentState | null = null;
    for (let i = 0; i < this.ambushBanditMeshes.length; i++) {
      const visual = this.ambushBanditMeshes[i];
      const state = agentPool[i];
      if (!state || !state.active) {
        visual.root.visible = false;
        continue;
      }
      if (state.role === 'BLOCKER') {
        blockerState = state;
      }
      visual.root.visible = true;
      visual.root.position.set(state.x, state.y, state.z);
      visual.root.rotation.set(0, state.heading, 0);
      const beaconMat = visual.beacon.material as THREE.MeshStandardMaterial;
      if (state.telegraphTimerSec > 0) {
        beaconMat.emissive.setHex(0xef4444);
        beaconMat.emissiveIntensity = flash ? 3.5 : 0.9;
      } else {
        beaconMat.emissive.setHex(0xd97706);
        beaconMat.emissiveIntensity = flash ? 2.1 : 0.45;
      }

      // Check light physical ram between player and active bandit sedan
      const d = Math.hypot(this.playerX - state.x, this.playerZ - state.z);
      if (d < 3.6 && Math.abs(this.playerSpeed) > 6 && this.running && !this.paused) {
        this.ambushSystem.agents.applyRamImpact(state.id);
      }
    }

    // Position and animate roadside barricade, flare, and 2 waving foot bandits beside the BLOCKER
    if (blockerState && this.ambushRoadblockGroup) {
      const tx = blockerState.corridorTangentX;
      const tz = blockerState.corridorTangentZ;
      const perpX = -tz;
      const perpZ = tx;
      const offX = blockerState.x - blockerState.blockerCenterX;
      const offZ = blockerState.z - blockerState.blockerCenterZ;
      const sideSign = offX * perpX + offZ * perpZ >= 0 ? 1 : -1;

      // Anchor barricade slightly behind the blocker sedan on the SAME shoulder side so the opposite lane stays clear
      const barX = blockerState.x + perpX * sideSign * 2.2 - tx * 3.8;
      const barZ = blockerState.z + perpZ * sideSign * 2.2 - tz * 3.8;
      const barY = groundHeightAt(barX, barZ);
      const barYaw = Math.atan2(tx, tz);
      this.ambushRoadblockGroup.visible = true;
      this.ambushRoadblockGroup.position.set(barX, barY, barZ);
      this.ambushRoadblockGroup.rotation.set(0, barYaw, 0);

      if (this.ambushFlareMesh) {
        const s = 0.85 + Math.sin(this.elapsed * 14) * 0.25;
        this.ambushFlareMesh.scale.setScalar(s);
      }
      if (this.ambushFlareHalo) {
        const hs = 0.8 + ((this.elapsed * 2.2) % 1) * 0.7;
        this.ambushFlareHalo.scale.setScalar(hs);
        (this.ambushFlareHalo.material as THREE.MeshBasicMaterial).opacity = flash ? 0.5 : 0.22;
      }

      // Light barricade bump if player clips the drums/plank
      const barDist = Math.hypot(this.playerX - barX, this.playerZ - barZ);
      if (
        barDist < 2.35 &&
        Math.abs(this.playerSpeed) > 5 &&
        this.ambushBarricadeBumpCooldown <= 0 &&
        this.running &&
        !this.paused
      ) {
        this.ambushBarricadeBumpCooldown = 1.4;
        this.vfx.emitCollisionSparks(barX, barY + 0.7, barZ, 10);
        this.shakeIntensity = Math.min(0.55, this.shakeIntensity + 0.22);
        soundEngine.playChime('crash');
      }

      // Place 2 waving foot bandits beside the barricade facing incoming traffic
      for (let i = 0; i < this.ambushFootBandits.length; i++) {
        const fb = this.ambushFootBandits[i];
        const latExtra = i === 0 ? -0.9 : 1.45;
        const alongExtra = i === 0 ? -2.2 : -5.4;
        const fx = blockerState.x + perpX * sideSign * (1.7 + latExtra) + tx * alongExtra;
        const fz = blockerState.z + perpZ * sideSign * (1.7 + latExtra) + tz * alongExtra;
        const fy = groundHeightAt(fx, fz);
        fb.root.visible = true;
        fb.root.position.set(fx, fy, fz);
        // Face incoming player
        const faceYaw = Math.atan2(this.playerX - fx, this.playerZ - fz);
        fb.root.rotation.set(0, faceYaw, 0);
        // Energetic waving motion with amber flash baton
        fb.armPivot.rotation.z = -0.35 + Math.sin(this.elapsed * 9.5 + i * 2.1) * 0.55;
        fb.armPivot.rotation.x = Math.cos(this.elapsed * 6.5 + i) * 0.18;
        (fb.baton.material as THREE.MeshBasicMaterial).color.setHex(
          flash && i === 0 ? 0xef4444 : 0xfbbf24,
        );
      }
    } else {
      if (this.ambushRoadblockGroup) this.ambushRoadblockGroup.visible = false;
      for (let i = 0; i < this.ambushFootBandits.length; i++) {
        this.ambushFootBandits[i].root.visible = false;
      }
    }

    const projPool = this.ambushSystem.weapons.getProjectiles();
    for (let i = 0; i < this.ambushProjectileMeshes.length; i++) {
      const mesh = this.ambushProjectileMeshes[i];
      const slot = projPool[i];
      if (!slot || !slot.active) {
        mesh.visible = false;
        continue;
      }
      mesh.visible = true;
      mesh.position.set(slot.x, slot.y, slot.z);
    }
  }

  public callPoliceForAmbush(): void {
    if (!this.ambushSystem || !this.running || this.paused) return;
    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') return;
    if (this.playerRole !== 'driver') return;
    const res = this.ambushSystem.callPolice(this.playerX, this.playerZ);
    this.handlePoliceCallFeedback(res);
    this.emitTelemetry();
  }

  public loadAmbushSaveState(state?: PersistedAmbushSaveState | null): void {
    if (!this.ambushSystem) return;
    this.ambushSystem.deserialize(state);
    this.syncAmbushVisualPools();
    this.emitTelemetry();
  }

  public debugForceAmbush(): boolean {
    if (!AMBUSH_CONFIG.debug.enabled || !this.ambushSystem) return false;
    const triggered = this.ambushSystem.forceTriggerAmbush(
      this.playerX,
      this.playerZ,
      this.playerHeading,
    );
    this.syncAmbushVisualPools();
    this.emitTelemetry();
    return triggered;
  }

  public debugResetAmbushCooldowns(): void {
    if (!AMBUSH_CONFIG.debug.enabled || !this.ambushSystem) return;
    this.ambushSystem.director.resetCooldowns();
    this.ambushSystem.police.resetAll();
    this.emitTelemetry();
  }

  public debugInjectAmbushFine(amountMk = AMBUSH_CONFIG.ledger.defaultTrafficFineMk): void {
    if (!AMBUSH_CONFIG.debug.enabled || !this.ambushSystem) return;
    this.recordOffence('speeding', amountMk, 'Debug Rural Citation', false);
    this.emitTelemetry();
  }

  public debugSetAmbushSignalOverride(bars: number | null): void {
    if (!AMBUSH_CONFIG.debug.enabled || !this.ambushSystem) return;
    this.ambushSystem.police.setSignalOverride(bars);
    this.ambushSystem.police.updateSignalSample(this.playerX, this.playerZ);
    this.emitTelemetry();
  }

  private persistAmbushAtCheckpoint(): void {
    if (!this.ambushSystem) return;
    this.callbacks.onAmbushPersist?.(this.ambushSystem.serialize());
  }

  // ==================== DEBT OF THE PLATE — OP: RIDGE CLEARANCE ====================

  public isRidgeClearanceActive(): boolean {
    return this.ridgeState.active;
  }

  public getOutstandingDebtMk(): number {
    const fineDebt = this.offences.reduce((sum, o) => sum + o.fineAmount, 0);
    const ambushDebt = this.ambushSystem?.ledger.getOutstandingMk() ?? 0;
    return fineDebt + ambushDebt;
  }

  public startRidgeClearance(
    difficulty: RidgeDifficulty,
    opts?: { autoExtract?: boolean; replayCount?: number; overrideDebtMk?: number },
  ): void {
    soundEngine.unlock();
    if (!this.ridgeScene) {
      this.ridgeScene = buildRidgeClearanceScene((x, z) => Math.max(0, groundHeightAt(x, z)));
      this.scene.add(this.ridgeScene.root);
    }
    this.ridgeSavedReturnState = {
      x: this.playerX,
      y: this.playerY,
      z: this.playerZ,
      heading: this.playerHeading,
      vehicleMode: this.vehicleMode,
    };
    const debtMk = opts?.overrideDebtMk ?? Math.max(40_000, this.getOutstandingDebtMk());
    this.ridgeState = startRidgeClearanceState({
      difficulty,
      debtMk,
      autoExtract: opts?.autoExtract ?? this.ridgeState.autoExtract,
      replayCount: opts?.replayCount ?? this.ridgeState.replayCount,
      heightAt: (x, z) => Math.max(0, groundHeightAt(x, z)),
    });
    this.ridgeOutcomeDelivered = false;
    this.ridgeGunBtnHeld = false;

    // Clear pursuit distractions so the highland op reads as a crisp set-piece
    this.pursuitLevel = 0;
    this.plateAlertActive = false;
    this.running = true;
    this.paused = false;
    this.wasAirborneThisFlight = false;

    // Stage Gazelle helicopter at forward foothold pad facing north toward camp
    const sx = RIDGE_WORLD_LAYOUT.spawnPad.x;
    const sz = RIDGE_WORLD_LAYOUT.spawnPad.z;
    const sy = Math.max(0, groundHeightAt(sx, sz)) + 16;
    const headingNorth = Math.PI; // facing -Z toward (-460, -1350)
    this.aircraftPositions.gazelle = { x: sx, y: sy, z: sz, h: headingNorth };
    this.gazellePos = { x: sx, y: sy, z: sz, h: headingNorth };
    this.boardAircraft('gazelle');
    this.aircraftEngineState.gazelle = 'running';
    const fs = this.flightStates.gazelle;
    fs.x = sx;
    fs.y = sy;
    fs.z = sz;
    fs.heading = headingNorth;
    fs.pitch = 0;
    fs.roll = 0;
    fs.vx = 0;
    fs.vy = 0;
    fs.vz = 0;
    fs.airspeedMs = 0;
    fs.grounded = false;
    fs.collectivePct = 56;
    this.playerX = sx;
    this.playerY = sy;
    this.playerZ = sz;
    this.playerHeading = headingNorth;
    this.playerHealth = 100;
    this.gazelleRig.root.position.set(sx, sy, sz);
    this.gazelleRig.root.rotation.set(0, headingNorth, 0);
    soundEngine.playEngineStart('gazelle');
    this.ridgeScene.sync(this.ridgeState, this.elapsed, 0.016);
    this.emitTelemetry();
  }

  public abortRidgeClearance(): void {
    if (!this.ridgeState.active || this.ridgeState.phase === 'debrief') return;
    const summary = finishRidgeClearance(this.ridgeState, 'abort');
    this.handleRidgeOutcome(summary);
  }

  public dismissRidgeClearanceDebrief(): void {
    if (!this.ridgeState.active) return;
    this.ridgeState.active = false;
    this.ridgeState.phase = 'idle';
    this.ridgeGunBtnHeld = false;
    if (this.ridgeScene) {
      this.ridgeScene.root.visible = false;
    }
    const ret = this.ridgeSavedReturnState;
    this.ridgeSavedReturnState = null;
    if (ret) {
      this.playerX = ret.x;
      this.playerY = ret.y;
      this.playerZ = ret.z;
      this.playerHeading = ret.heading;
      this.vehicleMode = ret.vehicleMode === 'gazelle' ? 'car' : ret.vehicleMode;
    } else {
      this.vehicleMode = 'car';
    }
    this.emitTelemetry();
  }

  public setRidgeGunHeld(held: boolean): void {
    this.ridgeGunBtnHeld = held;
  }

  public setRidgeAutoExtract(autoExtract: boolean): void {
    this.ridgeState.autoExtract = autoExtract;
  }

  private getRidgeAimDirection(): { x: number; y: number; z: number } {
    // Forward direction aligned with helicopter heading and slight nose-down pitch for ground strikes
    const sinH = Math.sin(this.playerHeading);
    const cosH = Math.cos(this.playerHeading);
    const pitch = this.playerPitch - 0.16;
    const cosP = Math.cos(pitch);
    return {
      x: sinH * cosP,
      y: Math.sin(pitch),
      z: cosH * cosP,
    };
  }

  public fireRidgeHellfireAction(): boolean {
    if (!this.ridgeState.active || this.ridgeState.phase === 'debrief') return false;
    const ok = fireRidgeHellfire(
      this.ridgeState,
      { x: this.playerX, y: this.playerY, z: this.playerZ },
      this.getRidgeAimDirection(),
    );
    if (ok) {
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.22);
      soundEngine.playChime('warning');
    }
    return ok;
  }

  public deployRidgeFlareAction(): boolean {
    if (!this.ridgeState.active || this.ridgeState.phase === 'debrief') return false;
    const ok = deployRidgeFlare(this.ridgeState);
    if (ok) {
      soundEngine.playChime('success');
      this.playerHealth = Math.min(100, Math.round((this.ridgeState.heliHp / this.ridgeState.heliMaxHp) * 100));
    }
    return ok;
  }

  private handleRidgeOutcome(summary: RidgeClearanceOutcomeSummary): void {
    if (this.ridgeOutcomeDelivered) return;
    this.ridgeOutcomeDelivered = true;
    this.ridgeGunBtnHeld = false;

    if (summary.outcome === 'clean_clear') {
      this.offences = [];
      this.pursuitLevel = 0;
      this.plateAlertActive = false;
      this.cash += summary.cashAwardMk;
    } else if (summary.outcome === 'partial') {
      this.offences = this.offences.map((o) => ({
        ...o,
        fineAmount: Math.max(0, Math.round(o.fineAmount * 0.45)),
      }));
      this.cash += summary.cashAwardMk;
    } else if (summary.penaltyMk > 0) {
      this.recordOffence('unauthorizedTakeoff', summary.penaltyMk, 'Ridge Clearance Op', false);
    }
    this.callbacks.onRidgeClearanceEnd?.(summary);
    this.emitTelemetry();
  }

  private stepRidgeClearanceSystem(dt: number): void {
    if (!this.ridgeState.active) return;

    const gunPressed =
      this.ridgeGunBtnHeld || this.keys.has('KeyF');
    if (gunPressed && this.ridgeState.phase !== 'debrief') {
      fireRidgeGun(
        this.ridgeState,
        { x: this.playerX, y: this.playerY, z: this.playerZ },
        this.getRidgeAimDirection(),
      );
    }

    const fs = this.flightStates.gazelle;
    const outcome = stepRidgeClearance(
      this.ridgeState,
      dt,
      { x: this.playerX, y: this.playerY, z: this.playerZ },
      { x: fs.vx ?? 0, y: fs.vy ?? 0, z: fs.vz ?? 0 },
      this.getRidgeAimDirection(),
      fs.grounded,
      Math.max(0, fs.airspeedMs),
      (x, z) => Math.max(0, groundHeightAt(x, z)),
    );

    // Sync playerHealth bar with helicopter hull HP
    this.playerHealth = Math.round((this.ridgeState.heliHp / this.ridgeState.heliMaxHp) * 100);

    // Drain VFX explosions
    while (this.ridgeState.pendingExplosions.length > 0) {
      const ex = this.ridgeState.pendingExplosions.shift()!;
      this.vfx.emitExplosionBurst(ex.x, ex.y, ex.z);
      if (ex.big) {
        this.vfx.emitFireFlame(ex.x, ex.y + 1, ex.z);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
      }
    }

    // Drain radio callouts
    while (this.ridgeState.pendingRadio.length > 0) {
      const r = this.ridgeState.pendingRadio.shift()!;
      this.emitRadio(r.channel, r.textEn, r.textNy, r.tone);
    }

    // Drain haptics
    while (this.ridgeState.pendingHaptics.length > 0) {
      const h = this.ridgeState.pendingHaptics.shift()!;
      haptic(h);
    }

    // Drain sound cues
    while (this.ridgeState.pendingSfx.length > 0) {
      const s = this.ridgeState.pendingSfx.shift()!;
      if (s === 'explosion' || s === 'warning') soundEngine.playChime('warning');
      else if (s === 'complete') soundEngine.playChime('success');
      else if (s === 'rocket' || s === 'flare') soundEngine.playChime('radio');
    }

    this.ridgeScene?.sync(this.ridgeState, this.elapsed, dt);

    if (outcome) {
      this.handleRidgeOutcome(outcome);
    }
  }

  private initCrashDamageSystem(): void {
    this.crashDamage.setCallbacks({
      onVehicleImpact: (payload) => {
        if (payload.impactSpeedMs >= 8 && !isAirVehicleMode(this.vehicleMode)) {
          const dx = (payload.point?.x ?? this.playerX) - this.playerX;
          const dz = (payload.point?.z ?? this.playerZ) - this.playerZ;
          const c = Math.cos(this.playerHeading);
          const s = Math.sin(this.playerHeading);
          let localX = dx * c - dz * s;
          let localZ = dx * s + dz * c;
          if (Math.hypot(localX, localZ) < 0.25 && payload.normal) {
            const nx = payload.normal.x * c - payload.normal.z * s;
            const nz = payload.normal.x * s + payload.normal.z * c;
            localX = -nx;
            localZ = -nz;
          }
          this.wheelIntegrity = damageWheelIntegrity(this.wheelIntegrity, payload.effectiveImpactSpeedMs, localX, localZ);
        }
        if (payload.tier === 'minor') {
          this.vfx?.emitCollisionSparks(this.playerX, this.playerY + 0.45, this.playerZ, 6);
          soundEngine.playImpact('scrape');
        }
      },
      onVehicleDamaged: (tier, damage, healthAfter, source) => {
        const hpRatio = Math.max(0, Math.min(100, (healthAfter / Math.max(1, this.crashDamage.playerVehicle.maxHealth)) * 100));
        const deltaPct = Math.max(0, this.playerHealth - hpRatio);
        this.applyingCrashDamageSync = true;
        try {
          if (deltaPct > 0.1) {
            this.applyDamage(deltaPct);
          } else {
            this.playerHealth = hpRatio;
          }
        } finally {
          this.applyingCrashDamageSync = false;
        }
        if (tier === 'moderate' || tier === 'severe' || tier === 'lethal') {
          this.wobbleTimer = Math.max(this.wobbleTimer, tier === 'moderate' ? 0.65 : 1.1);
          this.reducedGripTimer = Math.max(this.reducedGripTimer, tier === 'moderate' ? 1.4 : 2.6);
          if (tier === 'severe' || tier === 'lethal') {
            this.steeringDamaged = true;
            this.steeringDamagePull = (Math.random() > 0.5 ? 1 : -1) * 0.22;
            this.setHandlingStatus('steeringDamaged', 3.0);
            // A severe crash is a genuine wreck state, not merely a steering penalty.
            // Disable propulsion so the player must abandon or recover the vehicle.
            if (!this.currentCarDisabled && this.vehicleMode !== 'onFoot' && !isAirVehicleMode(this.vehicleMode)) {
              this.currentCarDisabled = true;
              this.playerSpeed = 0;
              this.boosting = false;
              this.emitRadio(
                'Vehicle Wrecked',
                'Severe crash damage has disabled the vehicle. Exit on foot [E] and find a replacement or recovery point.',
                'Galimoto yawonongeka kwambiri. Tulukani [E] ndi kupeza ina kapena malo okonzera.',
                'alert',
              );
            }
          } else {
            this.setHandlingStatus('wobble', 1.5);
          }
          if (source === 'fall') {
            this.vfx?.emitCollisionSparks(this.playerX, this.playerY + 0.35, this.playerZ, tier === 'lethal' ? 16 : 9);
            this.shakeIntensity = Math.min(1.5, this.shakeIntensity + (tier === 'lethal' ? 1.1 : 0.55));
            soundEngine.playImpact('hard');
            this.vibrate(tier === 'lethal' ? [95, 40, 95] : 60);
          }
        }
        if (damage > 0) {
          this.cargoIntegrity = Math.max(10, this.cargoIntegrity - Math.round(damage * 0.45));
        }
      },
      onVehicleDestroyed: (payload, ejectRagdoll) => {
        this.vfx?.emitExplosionBurst(this.playerX, this.playerY + 0.6, this.playerZ);
        this.vfx?.emitCollisionSparks(this.playerX, this.playerY + 0.6, this.playerZ, 18);
        this.shakeIntensity = 1.5;
        soundEngine.playImpact('hard');
        if (payload.killZone) {
          this.endRunWithResult('wrecked');
          return;
        }
        const hoverRig = this.getActiveHoverBikeRig();
        const canEject =
          ejectRagdoll &&
          !this.rocketActive &&
          !hoverRig &&
          !this.coopModeKind &&
          !this.inGetawayCar &&
          (this.vehicleMode === 'car' || this.vehicleMode === 'truck');
        if (canEject) {
          this.parkedCarX = this.playerX;
          this.parkedCarY = this.playerY;
          this.parkedCarZ = this.playerZ;
          this.parkedCarHeading = this.playerHeading;
          const fwdX = -Math.sin(this.playerHeading);
          const fwdZ = -Math.cos(this.playerHeading);
          this.crashDamage.ejectOccupantRagdoll(
            this.playerX,
            this.playerY,
            this.playerZ,
            this.playerHeading,
            fwdX * this.playerSpeed,
            this.playerVertVel,
            fwdZ * this.playerSpeed,
          );
        }
      },
      onOccupantHurt: (_dmg, occHp, tier) => {
        if (tier === 'severe' && occHp > 0 && !this.crashDamage.ejectedRagdoll.active) {
          this.setAlertReason(
            this.crashDamage.seatbeltFastened
              ? `Heavy crash! Seatbelt absorbed impact (Occupant HP ${Math.round(occHp)}%).`
              : `Severe crash without seatbelt! Press [G] to buckle up (Occupant HP ${Math.round(occHp)}%).`,
            3.8,
          );
        }
      },
      onOccupantDestroyed: () => {
        if (!this.crashDamage.ejectedRagdoll.active) {
          this.endRunWithResult('wrecked');
        }
      },
    });
  }

  public debugDropPlayerCar(heightM: number = CRASH_DAMAGE_CONFIG.debug.dropTestHeightM): boolean {
    if (!this.running || this.showcaseActive) return false;
    if (this.vehicleMode !== 'car' && this.vehicleMode !== 'truck') return false;
    const surfaceY = resolveGradeSeparatedSurfaceElevation(
      this.playerX,
      this.playerZ,
      this.playerY,
      groundHeightAt(this.playerX, this.playerZ),
    ).elevation;
    const dropY = this.crashDamage.prepareDebugDrop(surfaceY, heightM);
    this.playerY = dropY;
    this.prevPlayerY = dropY;
    this.playerVertVel = 0;
    this.paused = false;
    this.emitRadio(
      'Crash Test Drop',
      `Dropped vehicle from ${Math.round(heightM)} m!`,
      `Galimoto yagwetsedwa kuchokera pa ${Math.round(heightM)} m!`,
      heightM >= CRASH_DAMAGE_CONFIG.debug.lethalDropTestHeightM ? 'alert' : 'warning',
    );
    this.emitTelemetry();
    return true;
  }

  public toggleSeatbelt(): boolean {
    const buckled = this.crashDamage.toggleSeatbelt();
    soundEngine.playChime(buckled ? 'success' : 'warning');
    this.setAlertReason(
      buckled
        ? 'Seatbelt buckled (40% crash transfer).'
        : 'Seatbelt unbuckled (75% crash transfer)!',
      2.6,
    );
    this.emitTelemetry();
    return buckled;
  }

  public debugRepairCrashDamage(): void {
    this.currentCarDisabled = false;
    this.playerHealth = 100;
    this.vehicleDamage = createVehicleDamageState();
    this.steeringDamaged = false;
    this.steeringDamagePull = 0;
    this.handlingStatus = 'none';
    const groundY = groundHeightAt(this.playerX, this.playerZ);
    this.playerLateralSpeed = 0;
    this.crashDamage.resetAll(groundY);
    this.playerY = groundY;
    this.prevPlayerY = groundY;
    this.playerVertVel = 0;
    this.playerCar.root.scale.set(1, 1, 1);
    this.playerTruck.root.scale.set(1, 1, 1);
    if (this.vehicleMode === 'onFoot' && this.playerRole === 'driver') {
      const rig = this.getActiveGroundRig();
      const charRig = this.getActiveCharRig();
      this.vehicleMode = this.groundBodyChoice;
      rig.seatMount.add(charRig.root);
      charRig.root.position.set(0, 0, 0);
      charRig.root.rotation.set(0, 0, 0);
    }
    if (this.playerChar.shadowDisc) this.playerChar.shadowDisc.visible = true;
    this.emitTelemetry();
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    if (this.renderer?.domElement?.style) {
      this.renderer.domElement.style.filter = '';
    }
    soundEngine.silenceContinuous();
    stopHaptics();
    this.clearSkyRings();
    if (this.boostUnderglowMesh) {
      this.boostUnderglowMesh.geometry.dispose();
      this.boostUnderglowMesh = null;
    }
    if (this.boostUnderglowMat) {
      this.boostUnderglowMat.map?.dispose();
      this.boostUnderglowMat.dispose();
      this.boostUnderglowMat = null;
    }
    if (this.cornerChevronGroup) {
      const first = this.cornerChevronGroup.children[0] as THREE.Mesh | undefined;
      first?.geometry?.dispose();
      for (const m of this.cornerChevronMats) m.dispose();
      this.cornerChevronMats = [];
      this.cornerChevronGroup = null;
    }
    this.cityWorld?.dispose();
    this.cityWorld = null;
    this.scorchersStadium?.dispose();
    this.scorchersStadium = null;
    this.residentialEstates?.dispose();
    this.residentialEstates = null;
    this.ridgeScene?.dispose();
    this.ridgeScene = null;
    this.wildlifeSystem?.dispose();
    this.wildlifeSystem = null;
    this.vehicleLighting?.dispose();
    this.characterLife.dispose();
    this.atmosphereFX?.dispose();
    this.atmosphereFX = null;
    this.openWorldActivities?.dispose();
    this.openWorldActivities = null;
    this.spatialCityAudio.dispose();
    this.malawiLandmarks?.dispose();
    this.malawiLandmarks = null;
    if (this.playerCarInterior) {
      disposeVehicleInteriorAndWear(this.playerCarInterior);
      this.playerCarInterior = null;
    }
    if (this.horizonMountains) {
      this.horizonMountains.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const m = obj.material;
          if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
          else m?.dispose();
        }
      });
      this.scene.remove(this.horizonMountains);
      this.horizonMountains = null;
    }
    this.tunnelLightPool?.dispose();
    this.tunnelLightPool = null;
    this.rainDropTex?.dispose();
    this.rainDropTex = null;
    this.vfx?.dispose();
    for (const unsub of this.ambushBusUnsubs) unsub();
    this.ambushBusUnsubs = [];
    this.ambushSystem?.dispose();
    if (this.ghostTrailLine) {
      this.ghostTrailLine.geometry.dispose();
      (this.ghostTrailLine.material as THREE.Material).dispose();
      this.ghostTrailLine = null;
      this.ghostTrailPositions = null;
    }
    if (this.escapeRouteLine) {
      this.escapeRouteLine.geometry.dispose();
      (this.escapeRouteLine.material as THREE.Material).dispose();
      this.escapeRouteLine = null;
      this.escapeRoutePositions = null;
    }
    if (this.pedDebugGroup) {
      this.pedDebugGroup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh || (c as THREE.LineSegments).isLineSegments) {
          const obj = c as THREE.Mesh;
          if (!obj.userData?.sharedGeo) obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((mm) => mm.dispose());
          else obj.material?.dispose();
        }
      });
      this.pedDebugGroup = null;
      this.pedDebugLinesGeo = null;
      this.pedDebugLines = null;
      this.pedDebugPoolRings = [];
    }
    if (this.pedDebugBannerEl) {
      this.pedDebugBannerEl.remove();
      this.pedDebugBannerEl = null;
    }
    if (this.approachGateGroup) {
      this.approachGateGroup.traverse((c) => {
        if ((c as THREE.Mesh).isMesh) {
          const m = c as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mm) => mm.dispose());
          else m.material?.dispose();
        }
      });
      this.approachGateGroup = null;
    }
    this.glbBundle?.dispose();
    this.glbBundle = null;
    this.scene.environment = null;
    this.environmentTarget?.dispose();
    this.environmentTarget = null;

    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (m.geometry && !m.userData?.sharedGeo) geos.add(m.geometry);
        if (Array.isArray(m.material)) {
          for (const mat of m.material) {
            if (mat && !SHARED_VEHICLE_MATERIALS.has(mat) && !mat.userData?.sharedMat) mats.add(mat);
          }
        } else if (m.material && !SHARED_VEHICLE_MATERIALS.has(m.material) && !m.material.userData?.sharedMat) {
          mats.add(m.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((mat) => mat.dispose());
    SHARED_VEHICLE_MATERIALS.forEach((mat) => mat.dispose());
    disposeProceduralTextures(this.textures);
    this.renderPipeline?.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
