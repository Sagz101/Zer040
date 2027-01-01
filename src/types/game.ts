export type CareerLevelId = 1 | 2 | 3 | 4 | 5;
export type FlightShieldState = 'none' | 'ready' | 'used';

export interface AssistSettings {
  steeringAssist: boolean;
  autoBrake: boolean;
  slowerHazards: boolean;
  extraGroundTime: boolean;
  reducedMotion: boolean;
}

export type ColorBlindMode = 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia';

export type InputSource = 'keyboard' | 'touch' | 'gamepad';

export interface KeyBindings {
  accelerate: string;
  brake: string;
  steerLeft: string;
  steerRight: string;
  boost: string;
  interact: string;
  startEngine: string;
  swapOutfit: string;
  flightClimb: string;
  flightDescend: string;
  yawLeft: string;
  yawRight: string;
  trimUp: string;
  trimDown: string;
  pullOver: string;
  confirmPlate: string;
  dismissDecoy: string;
  handoff: string;
  callPolice?: string;
  toggleSeatbelt?: string;
  pause: string;
}

export interface GamepadBindings {
  boostButton: number;
  interactButton: number;
  brakeButton: number;
  airDescendButton: number;
  pauseButton: number;
  pullOverButton: number;
}

export type HudElementId = 'speedometer' | 'minimap' | 'pursuitBar';

export type HudAnchorPosition =
  | 'top-left'
  | 'top-center'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-center'
  | 'bottom-right';

export interface HudElementLayout {
  position: HudAnchorPosition;
  scale: number; // 0.7 to 1.4
  offsetX: number; // -160 to 160 px
  offsetY: number; // -160 to 160 px
}

export type HudLayoutPreferences = Record<HudElementId, HudElementLayout>;

export interface AccessibilitySettings {
  colorBlindMode: ColorBlindMode;
  controlScale: number; // 0.8 to 1.35
  controlOpacity?: number; // 0.45 to 1.0
  leftHandedTouch: boolean;
  oneThumbTouch?: boolean;
  textScale?: 'normal' | 'large';
  shakeScale?: number; // 0 to 1.5
  hintsDisabled?: boolean;
  subtitlesEnabled: boolean;
  reducedShake: boolean;
  muteSafeCues: boolean;
  hapticIntensity?: number; // 0 to 1
  analogDrivingSteer?: boolean;
  showFlightInstruments?: boolean;
  hudLayout?: HudLayoutPreferences;
  keyBindings?: Partial<KeyBindings>;
  gamepadBindings?: Partial<GamepadBindings>;
  cameraMode?: 'chase' | 'farChase' | 'hood' | 'cockpit' | 'cinematic';
  cameraFovDeg?: number;
  cockpitHorizonLock?: boolean;
  cockpitHeadBob?: boolean;
  cockpitVignette?: boolean;
}

export type GameMode =
  | 'career'
  | 'freeRoam'
  | 'pursuitChallenge'
  | 'coopEscape'
  | 'coopConvoy'
  | 'onlinePursuit';

export type PlayerRole = 'driver' | 'police' | 'directorate';
export type OnFootGait = 'walk' | 'run' | 'sprint';
export type DirectorateFleetId = '040 MG 001' | '040 MG 002' | '040 MG 003';

export type Language = 'en' | 'ny';

export type GraphicsPreset = 'low' | 'medium' | 'high';
export type TargetFps = 30 | 60;

export type CoopRole =
  | 'driverPilot'
  | 'navigatorCopilot'
  | 'cargoLeader'
  | 'scoutEscort'
  | 'driver'
  | 'police'
  | 'directorate';

export type RingType = 'route' | 'blue' | 'gold' | 'purple';

export type PlayerPursuitHudState = 'unseen' | 'hunted' | 'lost';

export interface PickupToastPayload {
  id: number;
  kind: 'cash' | 'ring' | 'combo' | 'swap';
  labelEn: string;
  labelNy: string;
  amountText?: string;
}

export type HandlingStatusKind =
  | 'none'
  | 'wobble'
  | 'reducedGrip'
  | 'steeringDamaged'
  | 'steeringRecovered'
  | 'comboBroken';

export type QuickChatKey =
  | 'takeRoute'
  | 'waitForMe'
  | 'readyToBoard'
  | 'runwayInSight'
  | 'incomingFire'
  | 'useBoost'
  | 'takeBonusBranch'
  | 'obstacleAhead'
  | 'plateVerified'
  | 'suspectSpotted'
  | 'pullOverNow'
  | 'handoffReady'
  | 'meetStadium'
  | 'cheerScorchers'
  | 'cheerArgentina'
  | 'raceMe';

export interface MapPing {
  id: string;
  x: number;
  z: number;
  senderSlot: 1 | 2 | 3;
  senderName: string;
  kind: 'route' | 'ringRoute' | 'hazard' | 'aircraft' | 'runway' | 'dispatch' | 'plateConfirm' | 'lastKnown';
  visibility?: 'all' | 'law' | 'driver';
  createdAt: number;
}

export interface QuickChatEvent {
  id: string;
  senderSlot: 1 | 2 | 3;
  senderName: string;
  key: QuickChatKey;
  timestamp: string;
}

export type ShowcaseVariant = 'after' | 'before';
export type ShowcaseCameraPreset =
  | 'marketWalk'
  | 'driving'
  | 'police990'
  | 'directorate040'
  | 'free';

export type ScreenState =
  | 'title'
  | 'coopLobby'
  | 'playing'
  | 'paused'
  | 'fine'
  | 'flightSchool'
  | 'airReward'
  | 'mapFleet'
  | 'garage'
  | 'achievements'
  | 'accessibility'
  | 'challenges'
  | 'photoMode'
  | 'showcase'
  | 'gameOver';

export type PhotoFilter = 'none' | 'warm' | 'golden' | 'noir' | 'sepia' | 'cyberpunk';

export type FixedWingAircraftKind =
  | 'dornier228'
  | 'cessna'
  | 'twinProp'
  | 'businessJet'
  | 'fighterJet'
  | 'warbird'
  | 'cargoPlane'
  | 'airliner'
  | 'glider';

export type HelicopterAircraftKind =
  | 'gazelle'
  | 'puma'
  | 'medevacHeli'
  | 'evtol'
  | 'heavyDrone';

export type AircraftKind = FixedWingAircraftKind | HelicopterAircraftKind;

export type VehicleMode = 'onFoot' | 'car' | 'truck' | AircraftKind;

export type WeatherMode = 'clear' | 'rain' | 'fog';
export type DynamicWeatherEvent = 'none' | 'lakeBreeze' | 'highlandMist' | 'heatHaze';
export type TimeOfDay = 'day' | 'dawn' | 'night';

export type LandingSiteId = 'lakeside' | 'highland';
export type AircraftDamageTier = 'none' | 'light' | 'heavy' | 'critical';
export type AircraftEngineState = 'off' | 'starting' | 'running' | 'shuttingDown';

export type EscapeStage =
  | 'market'
  | 'highway'
  | 'airstripCar'
  | 'onFoot'
  | 'takeoff'
  | 'airborne'
  | 'landedOnFoot'
  | 'getawayDrive'
  | 'completed';

export type GameOverReason =
  | 'captured'
  | 'enemyHit'
  | 'runwayOvershoot'
  | 'crash'
  | 'pedestrian'
  | 'wrecked'
  | 'majorCrash'
  | 'aircraftDown'
  | 'convoyFailed'
  | 'suspectEscaped'
  | 'directorateMisidentified'
  | 'stoppedClean'
  | 'silenced';

// Story & Campaign Types
export type StoryChoiceId = 'help_joe' | 'keep_lead' | 'share_page' | 'hide_page';
export type CampaignEndingId = 'cleanEscape' | 'narrowEscape' | 'theOpenRoad';

export interface StoryBeatPayload {
  id: string;
  chapter: CareerLevelId;
  speaker: 'Tadala' | 'Auntie Mercy' | 'Bambo Joe' | 'Sgt. Banda' | 'Insp. Kachingwe' | 'Capt. Yami' | 'Dep. Dir. Nkhoma' | 'Narrator';
  speakerRoleEn: string;
  speakerRoleNy: string;
  textEn: string;
  textNy: string;
  durationSec: number;
  choices?: Array<{
    id: StoryChoiceId;
    labelEn: string;
    labelNy: string;
    subtextEn: string;
    subtextNy: string;
  }>;
  endingId?: CampaignEndingId;
}

// Garage Upgrades & Cosmetics
export type UpgradePathId = 'speed' | 'grip' | 'stealth';
export type UpgradeCategory = UpgradePathId | 'engine' | 'tyres' | 'suspension' | 'boost' | 'brakes' | 'aircraftAssist';
export type TyreCompound = 'allSeason' | 'tarmac' | 'gravel';

export interface GarageUpgradesState {
  speed: number; // 0..5
  grip: number; // 0..5
  stealth: number; // 0..5
  tyreCompound: TyreCompound;
  // Optional legacy fields for save migration compatibility
  engine?: number;
  tyres?: number;
  suspension?: number;
  boost?: number;
  brakes?: number;
  aircraftAssist?: number;
}

export type LiveryId = 'zero40_teal' | 'minibus_stripe' | 'rally_ochre' | 'police_990' | 'directorate_stealth';
export type PlateStyleId = 'standard_ll' | 'rally_yellow' | 'diplomatic_cream' | 'custom_zero40';
export type OutfitId = 'courier_jacket' | 'mercy_overalls' | 'chisamba_flight';
export type BoostFxId = 'amber_flame' | 'cyan_plasma' | 'red_earth_sparks';
export type PlayerCarId =
  | 'car_gt3'
  | 'car_muscle'
  | 'car_suv'
  | 'car_pickup'
  | 'car_sedan'
  | 'car_hatchback'
  | 'car_taxi'
  | 'car_scout_4x4'
  | 'car_ranger_4x4'
  | 'car_truck'
  | 'car_bus'
  | 'car_rally'
  | 'car_supercar'
  | 'car_sprinter_van'
  | 'car_tanker';
export type LawVehicleChoice = 'car' | 'hoverBike';

export interface CosmeticLoadout {
  livery: LiveryId;
  plateStyle: PlateStyleId;
  outfit: OutfitId;
  boostFx: BoostFxId;
  carModel?: PlayerCarId;
  lawVehicleChoice?: LawVehicleChoice;
  unlockedLiveries: LiveryId[];
  unlockedPlates: PlateStyleId[];
  unlockedOutfits: OutfitId[];
  unlockedBoostFx: BoostFxId[];
  unlockedCars?: PlayerCarId[];
}

// Achievements, Collectibles, Medals & Stats
export type MedalTier = 'none' | 'bronze' | 'silver' | 'gold';

export interface LevelMedalRecord {
  medal: MedalTier;
  bestTimeSec: number | null;
  bestScore: number;
  hardCompleted: boolean;
}

export interface LifetimeStats {
  totalDistanceKm: number;
  totalPlayTimeSec: number;
  topSpeedKmh: number;
  totalRingsCollected: number;
  bestRingCombo: number;
  finesPaidTotal: number;
  cleanStopsCount: number;
  pursuitsEvadedCount: number;
  suspectsArrestedCount: number;
  platesConfirmedCount: number;
  landingsCompleted: number;
  perfectLandings: number;
  chaptersCleanCount: number;
  pvpWinsDriver: number;
  pvpWinsLaw: number;
}

export type CollectibleKind = 'postcard' | 'cassette' | 'badge';

export interface CollectibleItem {
  id: string;
  kind: CollectibleKind;
  zone: 'capital' | 'highway' | 'hills' | 'lakeshore' | 'highlands';
  x: number;
  y: number;
  z: number;
  titleEn: string;
  titleNy: string;
  descEn: string;
  descNy: string;
  unlockTrackId?: RadioTrackId;
}

export type RadioTrackId =
  | 'off'
  | 'marimba_market'
  | 'lakeshore_guitar'
  | 'highland_synth'
  | 'highway_funk'
  | 'chisamba_groove';

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
}

export type Ch5Step =
  | 'startEngine'
  | 'takeoff'
  | 'selectStrip'
  | 'landStop'
  | 'shutDownExit'
  | 'reachSupportCar'
  | 'witnessGate';

export type Ch1MissionBeat =
  | 'leaveGarage'
  | 'passScanner'
  | 'chooseRoute'
  | 'recoverEvidence'
  | 'returnToMercy';

export type Ch1EscapeRouteId = 'boulevard' | 'market' | 'service';

export interface AnprScanOverlayPayload {
  plate: string;
  playerCarLabel: string;
  clonedProfileLabelEn: string;
  clonedProfileLabelNy: string;
  gantryLabelEn: string;
  gantryLabelNy: string;
  remainingSec: number;
}

export type PoliceObjectiveStage = 'stopVerify' | 'protectWitness';

export interface EvidenceChainState {
  hasDeliveryReceipt: boolean;
  receiptSubmitted: boolean;
  duplicateConfirmed: boolean;
  hasLedger: boolean;
  witnessRendezvousConfirmed: boolean;
  witnessAuthenticated: boolean;
}

export interface RoleContributionItem {
  role: PlayerRole;
  titleEn: string;
  titleNy: string;
  statusEn: string;
  statusNy: string;
  completed: boolean;
}

export interface MidRunCheckpoint {
  level: CareerLevelId;
  hardMode: boolean;
  labelEn: string;
  labelNy: string;
  runSessionId?: string;
  checkpointKind?: 'route' | 'flightStart' | 'postLandingStop';
  x: number;
  y: number;
  z: number;
  heading: number;
  cashAtSave: number;
  ringPoints: number;
  health?: number;
  elapsedSec?: number;
  uniqueRings: string[];
  storyChoices: Partial<Record<CareerLevelId, StoryChoiceId>>;
  hasDeliveryReceipt?: boolean;
  receiptSubmitted?: boolean;
  duplicateConfirmed?: boolean;
  hasLedger?: boolean;
  witnessRendezvousConfirmed?: boolean;
  selectedLandingSite?: LandingSiteId;
  stripConfirmedByPlayer?: boolean;
  flightShieldState?: FlightShieldState;
  shieldAbsorbedAirHit?: boolean;
  tookAirFireHit?: boolean;
  unshieldedAirHits?: number;
  controlledTouchdownAchieved?: boolean;
  groundResponseTimerSec?: number | null;
  groundResponseActive?: boolean;
  getawayCollisions?: number;
  ch1Beat?: Ch1MissionBeat;
  ch1RouteChoice?: Ch1EscapeRouteId | null;
  savedAt: number;
}

export interface DailyChallengeRecord {
  dateKey: string;
  challengeId: string;
  completed: boolean;
  bestTimeSec: number | null;
}

export interface VehicleComponentHealth {
  body: number;
  engine: number;
  tyres: number;
  brakes: number;
  suspension: number;
  lights: number;
}

export interface RunResultDetails {
  reason: GameOverReason;
  stageReached: EscapeStage;
  distanceM: number;
  enemyHits: number;
  vehicleConditionPct?: number;
  vehicleComponents?: VehicleComponentHealth;
  offenceCount?: number;
  landingSpeedKmh?: number;
  bothArrived?: boolean;
  cargoSurvivedPct?: number;
  cleanDriveScore?: number;
  ringScore?: number;
  uniqueRings?: number;
  bestRingCombo?: number;
  fineDiscountPct?: number;
  winnerFaction?: 'driver' | 'law';
  playerRole?: PlayerRole;
  cleanStopBonus?: number;
  directorateScore?: number;
  captureMethod?: string;
  endingId?: CampaignEndingId;
  medalEarned?: MedalTier;
  runTimeSec?: number;
  miniObjectiveComplete?: boolean;
  pvpHighlight?: string;
  styleScore?: number;
  styleCashBonus?: number;
  nearMissCount?: number;
  pursuitsTriggeredCount?: number;
  peacefulRun?: boolean;
  notoriety?: number;
  kachingweTrust?: number;
  joeTrust?: number;
}

export type OffenceType =
  | 'redLight'
  | 'speeding'
  | 'failureToStop'
  | 'roadblockBreach'
  | 'unauthorizedTakeoff';

export interface RecordedOffence {
  id: string;
  type: OffenceType;
  fineAmount: number;
  location: string;
  timestamp: string;
}

export interface JobStop {
  label: string;
  x: number;
  z: number;
}

export interface DrivingJob {
  id: string;
  region: 'capital' | 'hills' | 'lakeshore' | 'highlands';
  titleEn: string;
  titleNy: string;
  subtitleEn: string;
  subtitleNy: string;
  stops: JobStop[];
  basePay: number;
  timeLimitSec: number;
  requiredWeather?: WeatherMode;
  requiredTime?: TimeOfDay;
  preferHeavyTruck?: boolean;
  triggersFlightStep?: boolean;
  type: 'cargo' | 'passenger' | 'fineRecovery' | 'signature';
}

export interface MinimapBlip {
  x: number;
  z: number;
  kind:
    | 'police'
    | 'directorate'
    | 'hoverPolice'
    | 'hoverDirectorate'
    | 'military'
    | 'job'
    | 'airstrip'
    | 'elz'
    | 'roadblock'
    | 'ring'
    | 'ringBlue'
    | 'ringGold'
    | 'ringPurple'
    | 'obstacle'
    | 'garage'
    | 'fuel'
    | 'market'
    | 'busStop'
    | 'car'
    | 'spareCar'
    | 'suspect'
    | 'officerFoot'
    | 'scanTarget'
    | 'partner'
    | 'ping'
    | 'getawayCar'
    | 'checkpoint'
    | 'highlandStrip'
    | 'collectible'
    | 'spikeStrip'
    | 'policeCheck'
    | 'trafficCheck';
  label?: string;
}

export interface FineBreakdown {
  originalCharges: number;
  surrenderDiscountAmount: number;
  afterSurrender: number;
  capAdjustment: number;
  cappedAmount: number;
  uniqueRings: number;
  ringDiscountPct: number;
  ringDiscountAmount: number;
  finalPayable: number;
  driverSlot: 1 | 2 | 3 | null;
}

export interface RadioMessage {
  id: number;
  channel: string;
  textEn: string;
  textNy: string;
  tone: 'info' | 'warning' | 'alert';
  speaker?: string;
}

export type EscapeCoverKind = 'canopy' | 'alley' | 'garage' | 'corridor' | 'spareCar' | 'airstrip';

export interface EscapeGuidance {
  active: boolean;
  urgency: 'evade' | 'plateAlert' | 'precaution';
  inCoverNow: boolean;
  targetX: number;
  targetZ: number;
  targetLabelEn: string;
  targetLabelNy: string;
  actionCueEn?: string;
  actionCueNy?: string;
  coverKind: EscapeCoverKind;
  distM: number;
  bearingDeg: number;
  waypoints: Array<[number, number]>;
  altWaypoints?: Array<[number, number]>;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  speedLimitKmh: number;
  altitudeM: number;
  vehicleMode: VehicleMode;
  surfaceType: 'tarmac' | 'gravel' | 'air';
  weather: WeatherMode;
  weatherEvent?: DynamicWeatherEvent;
  weatherEventIntensity?: number;
  weatherEventLabelEn?: string | null;
  weatherEventLabelNy?: string | null;
  timeOfDay: TimeOfDay;
  timeClockLabel?: string;
  trafficPeriod?: 'morningRush' | 'midday' | 'eveningRush' | 'nightQuiet';
  health: number;
  cargoIntegrity: number;
  headingRad: number;
  headingDeg: number;
  playerX: number;
  playerZ: number;
  zoneNameEn: string;
  zoneNameNy: string;
  trafficLightState: 'green' | 'amber' | 'red';

  playerRole: PlayerRole;
  stamina: number;
  onFootGait: OnFootGait;
  sprintExhausted: boolean;
  currentCarDisabled: boolean;
  nearSpareCarPrompt: boolean;
  officerOnFootDistM: number | null;
  officerCapturePct: number;
  canAttemptCapture: boolean;
  suspectDistM: number | null;
  suspectOnFoot: boolean;
  policePullOverSent: boolean;
  policeCleanStopBonus: number;
  directorateFleetId: DirectorateFleetId;
  wantedPlate: string;
  scanTargetPlate: string | null;
  scanTargetIsSuspect: boolean;
  scanProgressPct: number;
  plateConfirmed: boolean;
  handoffSent: boolean;
  directorateScore: number;

  boostCharge: number;
  boosting: boolean;
  boostReady: boolean;
  boostCooldownSec: number;
  throttlePct: number;
  collectivePct: number;
  flightAssist: boolean;
  yawAssist: boolean;
  hoverAssist: boolean;
  verticalSpeedMs: number;
  stallWarning: boolean;
  stallPct: number;
  pitchTrimDeg: number;
  runwayAlignmentStatus: 'aligned' | 'left' | 'right' | 'none';
  runwayCrossTrackM: number;
  hoverDriftMs: number;
  descentRateWarning: boolean;
  cargoLoadKg: number;
  maxCargoLoadKg: number;
  gearCompressionPct: number;
  windSpeedMs: number;
  contextAction: 'enterCar' | 'exitCar' | 'boardAircraft' | 'exitAircraft' | 'captureSuspect' | null;
  canExitVehicle: boolean;
  canEnterCar: boolean;
  isTransitioning: boolean;
  escapeStage: EscapeStage;
  tookAirFireHit: boolean;
  onDestinationRunway: boolean;

  aircraftEngineState: AircraftEngineState;
  aircraftEnginePct: number;
  aircraftRotorPct: number;
  aircraftReadyBanner: boolean;
  aircraftCanStartEngine: boolean;
  aircraftCanShutDown: boolean;
  aircraftCanExit: boolean;

  selectedLandingSite: LandingSiteId;
  landingSites: Array<{
    id: LandingSiteId;
    nameEn: string;
    nameNy: string;
    difficulty: 'easy' | 'hard';
    runwayLengthM: number;
    carDistM: number;
    distFromPlayerM: number;
    bearingDeg: number;
    x: number;
    z: number;
  }>;
  aircraftDamageTier: AircraftDamageTier;
  flightShieldActive: boolean;
  flightShieldState: FlightShieldState;
  flightRingStreak: number;
  unshieldedAirHits: number;
  mgBurstWarning: boolean;
  samWarningActive: boolean;
  samCountdownSec: number;
  samDangerX: number | null;
  samDangerZ: number | null;
  samDangerRadius: number;
  goAroundRecommended: boolean;
  airborneAttackSuppressed: boolean;
  groundResponseTimerSec: number | null;
  groundResponseActive: boolean;
  getawayCarRevealed: boolean;
  getawayCarDistM: number | null;
  getawayCheckpointDistM: number | null;
  getawayCollisions: number;
  controlledTouchdownAchieved: boolean;

  careerLevel: CareerLevelId;
  levelMaxPursuit: number;
  levelCheckpointDistM: number | null;
  levelPursuitCleared: boolean;
  ringSpeedUpgradePct: 0 | 5 | 10;
  ringMilestoneBanner: string | null;
  rocketUnlocked: boolean;
  rocketCharges: number;
  rocketCanLaunch: boolean;
  rocketActive: boolean;
  rocketTimeLeftSec: number;
  rocketLandNowCue: boolean;
  pullOverGraceSec: number | null;
  pullOverReason: 'speeding' | 'redLight' | null;
  roadblockStopReady: boolean;
  roadblockClearedBanner: boolean;
  activeRoadCheckKind?: 'police' | 'traffic' | null;
  activeRoadCheckDistM?: number | null;
  activeRoadCheckLabel?: string | null;
  steeringAssist: boolean;
  autoBrake: boolean;
  slowerHazards: boolean;
  extraGroundTime: boolean;
  reducedMotion: boolean;
  gamepadConnected: boolean;

  // Story, Mini-Objective, Alert Reason, Hard Mode, Ghost & Mute-Safe Cues
  hardMode: boolean;
  runElapsedSec: number;
  miniObjectiveLabel: string | null;
  miniObjectiveStatus: 'active' | 'done' | 'failed';
  alertReasonBanner: string | null;
  setPieceBanner: string | null;
  kachingweTrust: number;
  joeTrust: number;
  kachingweDistM: number | null;
  spikeStripAheadDistM: number | null;
  livestockAheadDistM: number | null;
  heliSpotterSearching: boolean;
  inCanopyCover: boolean;
  inTunnel?: boolean;
  activeTunnelCode?: string | null;
  activeCollectibleNearby: string | null;
  muteSafeCueIcon: 'none' | 'siren' | 'warning' | 'sam' | 'stall' | 'radio' | 'collectible' | 'fire' | 'scan' | 'pullover';
  upgradesNormalizedPvp: boolean;

  isCoopMode: boolean;
  coopModeKind: 'coopEscape' | 'coopConvoy' | 'onlinePursuit' | null;
  coopSlot: 1 | 2 | 3 | null;
  coopRole: CoopRole | null;
  isControlOwner: boolean;
  waitingForPartnerBoard: boolean;
  partnerBoardedDornier: boolean;
  partnerMode: VehicleMode | null;
  partnerConnected: boolean;
  partnerDistM: number | null;
  canSwitchSeat: boolean;
  convoyScorePreview: number | null;
  convoyFinishedLocal: boolean;
  convoyFinishedPartner: boolean;

  landingWaypointLabel: string | null;
  landingWaypointDistM: number | null;
  landingWaypointBearingDeg: number | null;
  runwayHeadingDeg: number;

  pursuitLevel: 0 | 1 | 2 | 3;
  pursuitCooldown: number;
  canPullOver: boolean;
  plateAlertActive: boolean;
  plateAlertRemainingSec: number;
  directorateScanning: string | null;
  militaryPursuitActive: boolean;
  militaryCooldown: number;
  incomingFireWarning: boolean;
  roadblockWarningDistM: number | null;
  nearAircraftPrompt: VehicleMode | null;
  nearGaragePrompt: boolean;
  canLandOnPad: boolean;
  stadium?: {
    phase: 'outside' | 'inside' | 'searching' | 'timeoutReady';
    insideStadium: boolean;
    watchingMatch: boolean;
    searchRemainingSec: number;
    exitWindowSec: number;
    malawiGoals: number;
    argentinaGoals: number;
    matchMinute: number;
    lastGoalTeam: 'malawi' | 'argentina' | null;
    lastGoalTimerSec: number;
    nearestGetawayDistM: number | null;
  };
  worldLife?: {
    fuelPct: number;
    dirtPct: number;
    isRefuelling: boolean;
    isWashing: boolean;
    goldenHourActive: boolean;
    fareState: 'idle' | 'pickupReady' | 'carrying';
    fareLabel: string;
    fareDistM: number;
    fareRewardKw: number;
    fareTimeLeftSec: number;
    raceActive: boolean;
    raceCheckpointIndex: number;
    raceTotalCheckpoints: number;
    raceElapsedSec: number;
    raceBestSec: number | null;
    raceDistM: number;
  };

  cash: number;
  cleanBonusMultiplier: number;
  activeJob: DrivingJob | null;
  jobStopIndex: number;
  jobTotalStops: number;
  jobTimeRemainingSec: number;
  jobTargetDistM: number;
  jobTargetLabel: string;
  offences: RecordedOffence[];
  flightLicenseUnlocked: boolean;
  flightLessonActive: boolean;
  flightLessonRingsLeft: number;
  activeAirMission: 'none' | 'gazellePrecision' | 'pumaSupply' | 'dornierCargo' | 'escapeLanding';
  extendedPlayActive: boolean;
  extendedPlayTimeSec: number;
  extendedPlayRingsLeft: number;

  ringPoints: number;
  ringCombo: number;
  ringBestCombo: number;
  ringMultiplier: 1 | 2;
  uniqueRingsCollected: number;
  totalUniqueRings: number;
  bonusBranchUnlocked: boolean;
  fineDiscountPct: number;
  nextRingType: RingType | null;
  nextRingDistM: number | null;
  handlingStatus: HandlingStatusKind;
  steeringDamaged: boolean;
  steeringRecoveryPct: number;
  reducedGripActive: boolean;
  hapticsEnabled: boolean;
  absActive?: boolean;
  tcsActive?: boolean;
  espActive?: boolean;
  isSliding?: boolean;
  slideIntensity?: number;
  engineRpmRatio?: number;
  currentGear?: 'N' | 'R' | '1' | '2' | '3' | '4' | '5' | '6';
  driftActive?: boolean;
  driftLivePts?: number;

  tutorialStep: number;
  blips: MinimapBlip[];

  hasDeliveryReceipt?: boolean;
  receiptSubmitted?: boolean;
  duplicateConfirmed?: boolean;
  hasLedger?: boolean;
  witnessRendezvousConfirmed?: boolean;
  witnessAuthenticated?: boolean;
  ch5Step?: Ch5Step;
  stripConfirmedByPlayer?: boolean;
  scanTargetBodyType?: string | null;
  scanTargetColour?: string | null;
  policeObjectiveStage?: PoliceObjectiveStage;
  shieldAbsorbedAirHit?: boolean;
  heavyCollisionAfterLanding?: boolean;
  waitingForPartnerCheckpoint?: boolean;

  // Lilongwe 2063 open-world district & shared wayfinding telemetry
  districtId?: 'southgate' | 'oldTown' | 'capitalCentre' | 'westRail' | 'eastbank' | 'northernGateway' | 'chisamba';
  districtAreas?: string;
  roadTier?: 'local' | 'arterial' | 'boulevard' | 'motorway';
  nextTurnCue?: {
    direction: 'straight' | 'left' | 'right' | 'merge';
    distM: number;
    labelEn: string;
    labelNy: string;
    routeId?: string;
    routePolyline?: Array<[number, number]>;
  };
  containmentActive?: boolean;
  containmentIntersectionZ?: number | null;
  activeCarModel?: PlayerCarId;
  lawVehicleChoice?: LawVehicleChoice;
  activeAircraftLabel?: string | null;
  isFixedWing?: boolean;
  isHelicopter?: boolean;
  availableAircraftFleet?: Array<{
    kind: AircraftKind;
    label: string;
    category: 'plane' | 'helicopter';
    distM: number;
    running: boolean;
  }>;
  activeRadioTrack?: RadioTrackId;
  dynamicRadioActive?: boolean;

  // Chapter 1 · The Duplicate mission beats & ANPR gantry readout
  ch1Beat?: Ch1MissionBeat | null;
  ch1RouteChoice?: Ch1EscapeRouteId | null;
  ch1TerminalDistM?: number | null;
  ch1MercyReturnDistM?: number | null;
  anprScanOverlay?: AnprScanOverlayPayload | null;

  // Intelligent police reasoning, evidence meter & belief-grid hotspots
  policeAwareness?: 'unaware' | 'suspicious' | 'alerted' | 'searching' | 'evaded';
  evidenceVehiclePct?: number;
  evidenceOutfitPct?: number;
  evidenceFacePct?: number;
  evidenceOverallPct?: number;
  spotterBlockedByCover?: boolean;
  activeUnitRoles?: { chasers: number; blockers: number; spotters: number };
  adaptiveCounterLabel?: string | null;
  beliefHotspots?: Array<{ x: number; z: number; prob: number }>;
  glbLoadingLabel?: string | null;
  webglContextLost?: boolean;

  // Arcade Chase & Win-Points Telemetry
  styleScore?: number;
  stylePendingPts?: number;
  styleMultiplier?: number;
  styleComboRatio?: number;
  styleLastTagEn?: string | null;
  styleLastTagNy?: string | null;
  styleBankedToastEn?: string | null;
  nearMissCount?: number;
  proximityRushPct?: number;
  escapeGuidance?: EscapeGuidance;

  // Phase 2-7 Redesigned Telemetry (Readable Pursuit, Minimal HUD, Flight Approach, Weather & Hints)
  playerPursuitState?: PlayerPursuitHudState;
  lostCountdownSec?: number | null;
  adaptationBannerEn?: string | null;
  adaptationBannerNy?: string | null;
  mercyCalloutEn?: string | null;
  mercyCalloutNy?: string | null;
  roadblockTelegraphSec?: number | null;
  roadblockTelegraphX?: number | null;
  roadblockTelegraphZ?: number | null;
  pickupToast?: PickupToastPayload | null;
  gripAlertEn?: string | null;
  gripAlertNy?: string | null;
  glideslopeErrorM?: number | null;
  landingCallout?: 'tooFast' | 'flareNow' | 'aligned' | null;
  flapsDeployed?: boolean;
  gearDown?: boolean;
  onFootCanSwapOutfit?: boolean;
  outfitSwappedCount?: number;
  notoriety?: number;
  oneTimeHintId?: string | null;
  oneTimeHintEn?: string | null;
  oneTimeHintNy?: string | null;
  cameraMode?: 'chase' | 'farChase' | 'hood' | 'cockpit' | 'cinematic';
  steerRatio?: number;
  blownWheelCount?: number;
  takedownCount?: number;
  spotlightLocked?: boolean;

  // Rural Bandit Ambush Telemetry
  ambush?: AmbushTelemetryState;

  // Debt of the Plate — Op: Ridge Clearance Telemetry
  ridgeClearance?: import('../game/ridgeClearance/ridgeClearanceMission').RidgeClearanceTelemetry | null;

  // Unified Crash & Fall Damage Telemetry
  crash?: {
    vehicleState: string;
    lastTier: 'none' | 'minor' | 'moderate' | 'severe' | 'lethal';
    lastImpactSpeedKmh: number;
    lastFallDropM: number;
    airborne: boolean;
    crumplePct: number;
    occupantHealth: number;
    seatbeltFastened: boolean;
    ejectedRagdollActive: boolean;
    smokeActive: boolean;
    fireActive: boolean;
    wrecked: boolean;
  };
}

export interface AmbushTelemetryState {
  phase: 'IDLE' | 'WARNING' | 'AMBUSH' | 'RESOLUTION' | 'COOLDOWN';
  outcome: 'NONE' | 'ESCAPED' | 'POLICE_RESCUED' | 'HIJACKED' | 'ABORTED';
  roadTag: string;
  corridorName: string;
  banditCount: number;
  banditPositions: Array<{ x: number; z: number; role: string }>;
  hijackMeterPct: number;
  hijackInGrace: boolean;
  signalBars: 0 | 1 | 2 | 3 | 4;
  policeStatus: 'IDLE' | 'DISPATCHED' | 'LOCKED_OUT';
  policeEtaSec: number | null;
  lockoutRemainingSec: number | null;
  cleanSlateCooldownSec: number;
  zeroSignalAttemptsRemaining: number;
  wheelsPct: [number, number, number, number];
  windowsPct: number;
  enginePct: number;
  fuelPct: number;
  fuelLeaking: boolean;
  crackStage: 0 | 1 | 2 | 3;
  puncturedWheels: number;
  ambushFineTotalMk: number;
  tutorialHint: string | null;
  counters: {
    triggers: number;
    escapes: number;
    policeRescues: number;
    hijacks: number;
    falseReports: number;
    fullWaivers: number;
    partialWaivers: number;
    shotsFired: number;
    subsystemHits: number;
  };
  lastEligibilityReason: string;
  signalOverrideBars: number | null;
}

export interface PersistedAmbushSaveState {
  schemaVersion: number;
  phase: 'IDLE' | 'WARNING' | 'AMBUSH' | 'RESOLUTION' | 'COOLDOWN';
  lastOutcome: 'NONE' | 'ESCAPED' | 'POLICE_RESCUED' | 'HIJACKED' | 'ABORTED';
  damage: {
    wheelsPct: [number, number, number, number];
    windowsPct: number;
    enginePct: number;
    fuelPct: number;
    fuelLeaking: boolean;
    crackStage?: 0 | 1 | 2 | 3;
    puncturedWheels?: number;
  };
  police: {
    zeroSignalAttempts: number;
    lockoutRemainingSec: number;
    cleanSlateCooldownSec: number;
    lastWaiverTier: 'FULL' | 'PARTIAL' | null;
  };
  ledger: {
    outstandingMk: number;
    totalRecordedMk: number;
    totalWaivedMk: number;
    totalPaidMk: number;
    nextEntryId: number;
    auditLog: Array<{
      id: number;
      action: 'RECORD' | 'WAIVE_FULL' | 'WAIVE_PARTIAL' | 'PAY' | 'SYNC';
      reason: string;
      deltaMk: number;
      balanceAfterMk: number;
      timestampSec: number;
    }>;
  };
  directorCooldowns: {
    lastTriggerSec: number;
    hasTriggeredOnce: boolean;
    corridors: Record<string, number>;
  };
  counters: AmbushTelemetryState['counters'];
}

export interface PersistentProgress {
  cash: number;
  flightLicenseUnlocked: boolean;
  completedRuns: {
    trafficStop: boolean;
    plateAlert: boolean;
    airEscape: boolean;
    legalProgression: boolean;
    marketMorning: boolean;
    hillStart: boolean;
    firstCatch: boolean;
    roadToRunway: boolean;
  };
  completedLevels?: Record<CareerLevelId, boolean>;
  airEscapeCount: number;
  totalJobsCompleted: number;
  bestCleanBonus: number;
}

export interface FineResolution {
  receiptRef: string;
  provider: 'kwachapay' | 'nyasawallet';
  amountPaid: number;
  surrenderDiscountApplied: boolean;
  paidAt: string;
}

export interface AirEscapeSummary {
  vehicleConditionPct?: number;
  vehicleComponents?: VehicleComponentHealth;
  enemyHits?: number;
  offenceCount?: number;
  baseReward: number;
  cleanLandingBonus: number;
  lowDamageBonus: number;
  zeroHitFlightBonus?: number;
  controlledTouchdownBonus?: number;
  collisionFreeGetawayBonus?: number;
  landingSiteUsed?: LandingSiteId;
  touchdownSpeedKmh?: number;
  getawayCollisions?: number;
  completedLevel?: CareerLevelId;
  levelTitleEn?: string;
  levelTitleNy?: string;
  repeatCapFactor: number;
  totalCashReward: number;
  damageTaken: number;
  runId?: string;
  rewardAlreadyClaimed?: boolean;
  endingId?: CampaignEndingId;
  medalEarned?: MedalTier;
  runTimeSec?: number;
  miniObjectiveComplete?: boolean;
  hardMode?: boolean;
  evidenceVerified?: boolean;
  shieldAbsorbedAirHit?: boolean;
  heavyCollisionAfterLanding?: boolean;
  roleContributions?: RoleContributionItem[];
  convoySummary?: {
    bothArrived: boolean;
    cargoSurvivedPct: number;
    cleanDriveScore: number;
  };
  styleScore?: number;
  styleCashBonus?: number;
  nearMissCount?: number;
  pursuitsTriggeredCount?: number;
  peacefulRun?: boolean;
  notoriety?: number;
  kachingweTrust?: number;
  joeTrust?: number;
}

export interface CoopPlayerState {
  slot: 1 | 2 | 3;
  playerId: string;
  name: string;
  role: CoopRole;
  ready: boolean;
  connected: boolean;
  graceExpiresAt: number | null;
  vehicleMode: VehicleMode;
  boardedDornier: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  speed: number;
  steer: number;
  sprinting: boolean;
  doorOpen: boolean;
  health: number;
  cargoIntegrity: number;
  arrivedConvoy: boolean;
  ringsEarned: number;
  stamina: number;
  onFootGait: OnFootGait;
  vehicleDisabled: boolean;
  plateConfirmed: boolean;
  handoffSent: boolean;
  attemptingCapture: boolean;
  captureProgress: number;
  directorateFleetId?: DirectorateFleetId;
  inGetawayCar?: boolean;
  profileColor?: string;
  profileTagline?: string;
  profileTeam?: 'malawi' | 'argentina' | 'neutral';
}

export type DriverInteractionKind =
  | 'honk'
  | 'wave'
  | 'race'
  | 'stadium'
  | 'cheerScorchers'
  | 'cheerArgentina'
  | 'gg'
  | 'chat';

export interface DriverInteractionEvent {
  id: string;
  senderSlot: 1 | 2 | 3;
  senderName: string;
  accentHex?: string;
  teamSupport?: 'malawi' | 'argentina' | 'neutral';
  kind: DriverInteractionKind;
  message?: string;
  createdAt: number;
}

export interface CoopHazardCallout {
  id: string;
  senderSlot: 1 | 2 | 3;
  kind:
    | 'roadblock'
    | 'patrol990'
    | 'directorate040'
    | 'airFire'
    | 'runwayAligned'
    | 'potholeGravel'
    | 'barrierParked'
    | 'plateConfirmed'
    | 'pullOverOrder';
  createdAt: number;
}

export interface CoopRoomOutcome {
  runId: string;
  status: 'victory' | 'failed';
  winnerFaction?: 'driver' | 'law';
  reason?: GameOverReason;
  stageReached: EscapeStage;
  distanceM: number;
  enemyHits: number;
  landingSpeedKmh?: number;
  bothArrived?: boolean;
  cargoSurvivedPct?: number;
  cleanDriveScore?: number;
  driverRingScore?: number;
  driverUniqueRings?: number;
  captureMethod?: string;
  bestMomentSummary?: string;
  summary?: AirEscapeSummary;
  rewardClaimedBy: Record<string, 'cash' | 'extraMission'>;
  decidedAt: number;
}

export interface PublicRoomSummary {
  code: string;
  mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit';
  hostName: string;
  playerCount: number;
  maxPlayers: number;
  updatedAt: number;
}

export interface CoopWorldChaosEvent {
  id: string;
  kind: 'siren' | 'gunfire' | 'explosion' | 'crash' | 'pedestrianHit';
  x: number;
  z: number;
  radius: number;
  intensity: number;
  createdAt: number;
}

export interface CoopRoomState {
  code: string;
  mode: 'coopEscape' | 'coopConvoy' | 'onlinePursuit';
  phase: 'lobby' | 'playing' | 'ended';
  isPublic?: boolean;
  runId: string;
  worldSeed?: number;
  simStartEpochMs?: number;
  rolesLocked: boolean;
  wantedPlate: string;
  driverPilotSlot: 1 | 2 | 3;
  soloAssistActive: boolean;
  graceRemainingSec: number;
  sharedObjectiveLabel?: string;
  players: CoopPlayerState[];
  sharedCar: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    steer: number;
    boostCharge: number;
    boosting: boolean;
    health: number;
  };
  sharedAircraft: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    pitch: number;
    roll: number;
    health: number;
    airborne: boolean;
    tookAirFireHit: boolean;
    enemyAirHitCount: number;
  };
  selectedLandingSite?: LandingSiteId;
  getawayCar?: {
    x: number;
    y: number;
    z: number;
    heading: number;
    speed: number;
    steer: number;
    health: number;
    active: boolean;
  };
  pings: MapPing[];
  chat: QuickChatEvent[];
  driverInteractions?: DriverInteractionEvent[];
  worldEvents?: CoopWorldChaosEvent[];
  lastHazardCallout: CoopHazardCallout | null;
  outcome: CoopRoomOutcome | null;
  updatedAt: number;
}
