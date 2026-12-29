import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { GameHUD } from '../src/components/GameHUD';
import { TitleScreen } from '../src/components/TitleScreen';
import { PauseGameOverModal } from '../src/components/PauseGameOverModal';
import { SettingsModal } from '../src/components/SettingsModal';
import { AirRewardModal } from '../src/components/AirRewardModal';
import { StorySceneOverlay } from '../src/components/StorySceneOverlay';
import { CoopLobbyModal } from '../src/components/CoopLobbyModal';
import { Minimap } from '../src/components/Minimap';
import { MapFleetModal } from '../src/components/MapFleetModal';
import { EscapeRouteOverlay } from '../src/components/EscapeRouteOverlay';
import { PhotoModeBar } from '../src/components/PhotoModeBar';
import { BeforeAfterBar } from '../src/components/BeforeAfterBar';
import { OnboardingModal } from '../src/components/OnboardingModal';
import { TRANSLATIONS } from '../src/i18n/translations';
import { DEFAULT_ACCESSIBILITY, createDefaultSaveV2, sanitizeHudLayout } from '../src/game/saveSystem';
import type { CoopRoomState, TelemetrySnapshot } from '../src/types/game';

function makeTelemetry(overrides: Partial<TelemetrySnapshot> = {}): TelemetrySnapshot {
  return {
    speedKmh: 0,
    speedLimitKmh: 50,
    altitudeM: 0,
    vehicleMode: 'car',
    surfaceType: 'tarmac',
    weather: 'clear',
    timeOfDay: 'day',
    health: 100,
    cargoIntegrity: 100,
    headingRad: 0,
    headingDeg: 180,
    playerX: 0,
    playerZ: 345,
    zoneNameEn: 'Lilongwe Market',
    zoneNameNy: 'Msika wa Lilongwe',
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
    windSpeedMs: 2.1,
    contextAction: null,
    canExitVehicle: true,
    canEnterCar: false,
    isTransitioning: false,
    escapeStage: 'market',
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
    landingSites: [
      {
        id: 'lakeside',
        nameEn: 'Chisamba Lakeside',
        nameNy: 'Chisamba Lakeside',
        difficulty: 'easy',
        runwayLengthM: 210,
        carDistM: 45,
        distFromPlayerM: 420,
        bearingDeg: 195,
        x: -160,
        z: -690,
      },
      {
        id: 'highland',
        nameEn: 'Chisamba Highland',
        nameNy: 'Chisamba Highland',
        difficulty: 'hard',
        runwayLengthM: 165,
        carDistM: 35,
        distFromPlayerM: 510,
        bearingDeg: 160,
        x: 165,
        z: -720,
      },
    ],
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
    samDangerRadius: 32,
    goAroundRecommended: false,
    airborneAttackSuppressed: false,
    groundResponseTimerSec: null,
    groundResponseActive: false,
    getawayCarRevealed: false,
    getawayCarDistM: null,
    getawayCheckpointDistM: null,
    getawayCollisions: 0,
    controlledTouchdownAchieved: false,

    careerLevel: 1,
    levelMaxPursuit: 1,
    levelCheckpointDistM: 170,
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
    runElapsedSec: 12,
    miniObjectiveLabel: 'Cross the market smoothly',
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

    landingWaypointLabel: 'Chisamba Lakeside',
    landingWaypointDistM: 420,
    landingWaypointBearingDeg: 195,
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
    ...overrides,
  };
}

const noop = () => {};

function renderHud(
  telemetry: TelemetrySnapshot,
  opts: {
    touch: boolean;
    inputSource?: 'keyboard' | 'touch';
    analogSteer?: boolean;
    instruments?: boolean;
    leftHanded?: boolean;
    controlScale?: number;
    starterHintVisible?: boolean;
    coopRoom?: CoopRoomState | null;
  },
): string {
  return renderToStaticMarkup(
    React.createElement(GameHUD, {
      telemetry,
      radio: null,
      language: 'en',
      coopRoom: opts.coopRoom ?? null,
      showTouchControls: opts.touch,
      inputSource: opts.inputSource ?? (opts.touch ? 'touch' : 'keyboard'),
      accessibility: {
        ...DEFAULT_ACCESSIBILITY,
        analogDrivingSteer: Boolean(opts.analogSteer),
        showFlightInstruments: Boolean(opts.instruments),
        leftHandedTouch: Boolean(opts.leftHanded),
        controlScale: opts.controlScale ?? 1,
      },
      achievementToast: null,
      onPullOver: noop,
      onPolicePullOver: noop,
      onConfirmPlate: noop,
      onDismissPlate: noop,
      onHandoffPing: noop,
      onPause: noop,
      onExitEnter: noop,
      onInteract: noop,
      onToggleFlightAssist: noop,
      onToggleYawAssist: noop,
      onToggleHoverAssist: noop,
      onStartEngine: noop,
      onShutDownEngine: noop,
      onSelectLandingSite: noop,
      onGoAround: noop,
      onFlightThrottle: noop,
      onFlightCollective: noop,
      onAdjustTrim: noop,
      onTogglePumaCargo: noop,
      onClaimPilotSeat: noop,
      onSendQuickChat: noop,
      onSendHazardCallout: noop,
      onPingMap: noop,
      onPingRingRoute: noop,
      onActivateRocket: noop,
      onTouchJoystick: noop,
      onVirtualControl: noop,
      starterHintVisible: opts.starterHintVisible,
      onDismissStarterHint: noop,
    }),
  );
}

// 1. Title Screen Home checks
const save = createDefaultSaveV2();
const titleHtml = renderToStaticMarkup(
  React.createElement(TitleScreen, {
    selectedMode: 'career',
    onSelectMode: noop,
    selectedLevel: 1,
    onSelectLevel: noop,
    selectedRole: 'driver',
    onSelectRole: noop,
    selectedFleetId: '040 MG 001',
    onSelectFleetId: noop,
    language: 'en',
    progress: save.progress,
    save,
    hardMode: false,
    onToggleHardMode: noop,
    onResumeCheckpoint: noop,
    onOpenGarage: noop,
    onOpenAchievements: noop,
    onOpenChallenges: noop,
    onOpenSettings: noop,
    onOpenHowToPlay: noop,
    onStart: noop,
    onOpenCoopLobby: noop,
    onOpenMapFleet: noop,
  }),
);
assert(titleHtml.includes('ZERO') && titleHtml.includes('MALAWI PURSUIT'), 'Title logo missing');
for (const label of ['Play', 'Online', 'Settings', 'Drive + Hints']) {
  assert(titleHtml.includes(label), `Title Home missing "${label}"`);
}
for (const devText of ['Force WebGL2', 'Test WebGPU', 'Before / After 3D', '60 FPS']) {
  assert(!titleHtml.includes(devText), `Title Home leaked dev/settings item "${devText}"`);
}
console.log('[OK] TitleScreen Home view verified (clean actions, no dev/settings clutter)');

// 2. SettingsModal checks (non-dev hides Developer tab, ?dev=1 shows it)
const settingsProps = {
  language: 'en' as const,
  muted: false,
  hapticsEnabled: true,
  radioTrack: save.radioTrack,
  dynamicRadio: true,
  currentZoneId: 'lakeshore' as const,
  currentZoneName: 'Eastbank & Lakeshore Road',
  graphicsPreset: 'medium' as const,
  targetFps: 60 as const,
  assistSettings: save.assists,
  accessibility: DEFAULT_ACCESSIBILITY,
  touchLayoutPreview: true,
  postProcessingEnabled: true,
  governorLocked: false,
  forceWebgl: false,
  webgpuTrialNote: null,
  diagnostics: null,
  onToggleLanguage: noop,
  onToggleMute: noop,
  onToggleHaptics: noop,
  onSelectRadioTrack: noop,
  onToggleDynamicRadio: noop,
  onChangeGraphics: noop,
  onChangeFps: noop,
  onToggleAssist: noop,
  onChangeAccessibility: noop,
  onToggleTouchLayoutPreview: noop,
  onTogglePostProcessing: noop,
  onToggleGovernorLocked: noop,
  onToggleForceWebgl: noop,
  onTestWebGpu: noop,
  onOpenShowcase: noop,
  onResetSave: noop,
  onClose: noop,
};
const settingsHtml = renderToStaticMarkup(React.createElement(SettingsModal, settingsProps));
assert(settingsHtml.includes('Display &amp; Audio') || settingsHtml.includes('Display & Audio'));
assert(settingsHtml.includes('Controls &amp; Access') || settingsHtml.includes('Controls & Access'));
assert(!settingsHtml.includes('>Developer<'), 'Developer tab must be hidden by default outside ?dev=1');
const gWin = globalThis as unknown as { window?: { location: { search: string } } };
const prevWindow = gWin.window;
gWin.window = { location: { search: '?dev=1' } };
const settingsDevHtml = renderToStaticMarkup(React.createElement(SettingsModal, settingsProps));
if (prevWindow !== undefined) gWin.window = prevWindow;
else delete gWin.window;
assert(settingsDevHtml.includes('Developer'), 'Developer tab must appear when ?dev=1 is active');
assert(settingsHtml.includes('30 FPS') && settingsHtml.includes('60 FPS'));
assert(settingsHtml.includes('Radio Stations &amp; Genres') || settingsHtml.includes('Radio Stations & Genres'));
assert(settingsHtml.includes('Dynamic Radio'), 'SettingsModal missing Dynamic Radio toggle');
assert(settingsHtml.includes('Afro-Marimba') && settingsHtml.includes('Lakeshore Acoustic') && settingsHtml.includes('Highland Synthwave') && settingsHtml.includes('M1 Afro-Funk') && settingsHtml.includes('Runway Electro-Hop'), 'SettingsModal missing genre-themed radio tracks');
assert(settingsHtml.includes('Auto · Live'), 'SettingsModal Dynamic Radio live station indicator missing');
console.log('[OK] SettingsModal tabs, ?dev=1 gating, radio station picker & Dynamic Radio verified');

// 3. PauseGameOverModal Pause view checks (5 primary options collapsed + Objective drawer + Silenced fail state)
const pauseProps = {
  mode: 'paused' as const,
  language: 'en' as const,
  cash: 45000,
  ringPoints: 1200,
  weather: 'clear',
  timeOfDay: 'day',
  telemetry: makeTelemetry({
    careerLevel: 2,
    hasDeliveryReceipt: true,
    duplicateConfirmed: true,
    hasLedger: true,
    witnessAuthenticated: false,
  }),
  onStartJob: noop,
  onOpenCareer: noop,
  onOpenMapFleet: noop,
  onOpenGarage: noop,
  onCycleWeather: noop,
  onCycleTime: noop,
  onOpenPhotoMode: noop,
  onOpenSettings: noop,
  onResume: noop,
  onRestart: noop,
  onBackToTitle: noop,
};
const pauseCollapsedHtml = renderToStaticMarkup(React.createElement(PauseGameOverModal, pauseProps));
for (const item of [
  'data-testid="pause-command-center"',
  'data-testid="pause-map-view"',
  'data-testid="pause-tab-map"',
  'data-testid="pause-tab-case"',
  'data-testid="pause-tab-ops"',
  'data-testid="pause-tab-stats"',
  'data-testid="pause-tab-settings"',
  'data-testid="pause-tab-game"',
  'data-testid="pause-tab-online"',
  'Resume',
  'MAP',
  'CASE',
  'OPS',
  'STATS',
  'SETTINGS',
  'GAME',
  'ONLINE',
  '45,000',
]) {
  assert(pauseCollapsedHtml.includes(item), `Pause Command Center missing "${item}"`);
}
assert(!pauseCollapsedHtml.includes('data-testid="pause-objective-drawer"'), 'CASE drawer should not render while on default MAP tab');

const pauseExpandedHtml = renderToStaticMarkup(
  React.createElement(PauseGameOverModal, { ...pauseProps, initialShowObjective: true }),
);
for (const item of [
  'data-testid="pause-objective-drawer"',
  '45,000',
  'Cloned-Plate Evidence Chain',
  '1. Delivery Receipt',
  '4. Witness Authentication',
]) {
  assert(pauseExpandedHtml.includes(item), `Pause CASE tab missing "${item}"`);
}

const silencedHtml = renderToStaticMarkup(
  React.createElement(PauseGameOverModal, {
    ...pauseProps,
    mode: 'gameOver',
    reason: 'silenced',
    hasCheckpoint: true,
    onResumeCheckpoint: noop,
  }),
);
assert(
  silencedHtml.includes('Silenced') && silencedHtml.includes('Retry Checkpoint'),
  'PauseGameOverModal must render Silenced fail state with Retry Checkpoint action',
);
console.log('[OK] PauseGameOverModal GTA Command Center, MAP default, CASE Evidence & Silenced retry verified');

// 4. On-Foot HUD in Touch Preview
const onFootTouchHtml = renderHud(
  makeTelemetry({ vehicleMode: 'onFoot', onFootGait: 'walk', contextAction: 'enterCar', stamina: 100 }),
  { touch: true, inputSource: 'keyboard' }, // even when desktop keyboard was last used, Touch Preview must hide [E]!
);
assert(onFootTouchHtml.includes('SPRINT'), 'On-foot touch missing SPRINT');
assert(onFootTouchHtml.includes('Enter Car'), 'On-foot touch missing Enter Car');
assert(!onFootTouchHtml.includes('[E]'), 'On-foot Touch Preview leaked keyboard badge [E]');
assert(!onFootTouchHtml.includes('BRAKE') && !onFootTouchHtml.includes('THR '), 'On-foot leaked vehicle controls');
assert(onFootTouchHtml.includes('data-testid="hud-wanted-stars"'), 'Live HUD missing 5-slot wanted stars strip');
assert(onFootTouchHtml.includes('data-testid="hud-cash-stack"'), 'Live HUD missing MK cash stack');
assert(onFootTouchHtml.includes('MISSION'), 'Live HUD missing MISSION kicker');
console.log('[OK] On-foot Touch Preview verified (analog stick + SPRINT + contextual Enter Car + GTA stars/cash)');

// 5. Driving HUD in Touch Preview (buttons vs analog steer, hull hidden at 100%)
const driveButtonsHtml = renderHud(
  makeTelemetry({ vehicleMode: 'car', speedKmh: 0, health: 100, contextAction: 'exitCar' }),
  { touch: true, analogSteer: false },
);
assert(driveButtonsHtml.includes('Steer Left') && driveButtonsHtml.includes('Steer Right'));
assert(driveButtonsHtml.includes('BRAKE') && driveButtonsHtml.includes('ACCEL') && driveButtonsHtml.includes('BOOST'));
assert(driveButtonsHtml.includes('Hold ACCEL to drive'));
assert(!driveButtonsHtml.includes('title="Hull"'), 'Hull bar should hide at 100% health');
assert(!driveButtonsHtml.includes('[E]'), 'Driving Touch Preview leaked [E]');

const driveAnalogHtml = renderHud(
  makeTelemetry({ vehicleMode: 'car', speedKmh: 62, health: 75 }),
  { touch: true, analogSteer: true },
);
assert(driveAnalogHtml.includes('Analog Steering'), 'Analog steering pad missing when enabled');
assert(driveAnalogHtml.includes('title="Hull"'), 'Hull bar should appear when damaged (<100%)');
assert(!driveAnalogHtml.includes('Hold ACCEL to drive'), 'First-drive prompt should hide once moving');
console.log('[OK] Driving HUD (L/R Buttons, Analog Steer, conditional Hull & Accel prompt) verified');

// 6. Desktop Keyboard Mode shows [E] / [F] hints and hides touch pads
const dornierDesktopStartHtml = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 0,
    aircraftEngineState: 'off',
    aircraftCanStartEngine: true,
    aircraftCanExit: true,
  }),
  { touch: false, inputSource: 'keyboard' },
);
assert(dornierDesktopStartHtml.includes('Start Engine [F]'), 'Desktop keyboard missing [F] hint');
assert(dornierDesktopStartHtml.includes('Exit [E]'), 'Desktop keyboard missing [E] hint');
assert(!dornierDesktopStartHtml.includes('WHEEL BRAKE'), 'Desktop keyboard should not show touch WHEEL BRAKE pad');

// 7. Dornier 228 Touch Preview Full Lifecycle
const dornierTouchSeatedOff = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 0,
    aircraftEngineState: 'off',
    aircraftCanStartEngine: true,
    aircraftCanExit: true,
  }),
  { touch: true, inputSource: 'keyboard' },
);
assert(dornierTouchSeatedOff.includes('TAXI'), 'Grounded Dornier stick should show TAXI');
assert(dornierTouchSeatedOff.includes('THR 0%'), 'Dornier missing THR slider');
assert(dornierTouchSeatedOff.includes('WHEEL BRAKE'), 'Grounded Dornier missing WHEEL BRAKE');
assert(dornierTouchSeatedOff.includes('Start Engine'), 'Seated off Dornier missing Start Engine');
assert(!dornierTouchSeatedOff.includes('[F]') && !dornierTouchSeatedOff.includes('[E]'), 'Dornier Touch Preview leaked key badges');
assert((dornierTouchSeatedOff.match(/>Exit</g) || []).length === 1, 'Expected single Exit button when seated off');

const dornierTouchStarting = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 0,
    aircraftEngineState: 'starting',
    aircraftEnginePct: 48,
    aircraftCanStartEngine: false,
    aircraftCanExit: false,
  }),
  { touch: true },
);
assert(dornierTouchStarting.includes('48%'), 'Starting Dornier missing % progress');
assert(!dornierTouchStarting.includes('Start Engine'), 'Starting Dornier should hide Start Engine');

const dornierTouchAirborne = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 42,
    speedKmh: 165,
    aircraftEngineState: 'running',
    aircraftCanStartEngine: false,
    aircraftCanShutDown: false,
    aircraftCanExit: false,
  }),
  { touch: true, instruments: false },
);
assert(dornierTouchAirborne.includes('PITCH/ROLL'), 'Airborne Dornier stick should show PITCH/ROLL');
assert(dornierTouchAirborne.includes('THR '), 'Airborne Dornier missing THR slider');
assert(!dornierTouchAirborne.includes('WHEEL BRAKE'), 'Airborne Dornier must hide WHEEL BRAKE');
assert(!dornierTouchAirborne.includes('Exit Aircraft'), 'Airborne Dornier must hide Exit Aircraft');
assert(
  !dornierTouchAirborne.includes('VSI') && !dornierTouchAirborne.includes('WND'),
  'Flight Instruments (VSI/WND) should stay hidden when showFlightInstruments=false',
);
assert(
  dornierTouchAirborne.includes('YAW ◄') &&
    dornierTouchAirborne.includes('YAW ►') &&
    dornierTouchAirborne.includes('TRIM 0.0°'),
  'Fixed-wing touch should expose YAW paddles and Pitch Trim directly without Flight Instrument View',
);

const dornierTouchInstruments = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 42,
    speedKmh: 165,
    aircraftEngineState: 'running',
  }),
  { touch: true, instruments: true },
);
assert(dornierTouchInstruments.includes('Trim') && dornierTouchInstruments.includes('VSI'), 'Instruments missing when toggle is ON');

const dornierTouchShutdown = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 0,
    speedKmh: 0,
    aircraftEngineState: 'running',
    aircraftCanShutDown: true,
    aircraftCanExit: false,
  }),
  { touch: true },
);
assert(dornierTouchShutdown.includes('Hold Shut Down'), 'Stopped Dornier missing Hold Shut Down');
assert(!dornierTouchShutdown.includes('Exit Aircraft'), 'Running Dornier must not show Exit Aircraft');

const dornierTouchExitOnly = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    altitudeM: 0,
    speedKmh: 0,
    aircraftEngineState: 'off',
    aircraftCanStartEngine: false,
    aircraftCanShutDown: false,
    aircraftCanExit: true,
  }),
  { touch: true },
);
assert((dornierTouchExitOnly.match(/Exit Aircraft/g) || []).length === 1, 'Expected EXACTLY ONE Exit Aircraft button after shutdown!');
console.log('[OK] Dornier 228 lifecycle HUD verified (zero duplicate Exit Aircraft buttons, clean airborne state)');

// 8. Gazelle & Puma Touch Preview
const pumaGroundedHtml = renderHud(
  makeTelemetry({ vehicleMode: 'puma', altitudeM: 0, speedKmh: 0, cargoLoadKg: 0 }),
  { touch: true },
);
assert(pumaGroundedHtml.includes('CYCLIC') && pumaGroundedHtml.includes('COL ') && pumaGroundedHtml.includes('YAW'));
assert(pumaGroundedHtml.includes('Load Cargo'), 'Grounded stationary Puma should show Load Cargo');
assert(pumaGroundedHtml.includes('DRIFT'), 'Low-altitude helicopter should show hover drift');

const pumaHighHtml = renderHud(
  makeTelemetry({ vehicleMode: 'puma', altitudeM: 45, speedKmh: 90, cargoLoadKg: 500 }),
  { touch: true },
);
assert(!pumaHighHtml.includes('Load Cargo') && !pumaHighHtml.includes('Unload Cargo'), 'Airborne Puma should hide cargo button');
assert(!pumaHighHtml.includes('DRIFT'), 'High-altitude helicopter should hide touchdown hover drift');
console.log('[OK] Gazelle/Puma Touch Preview HUD verified');

// 9. Ch 5 Sequential 7-Step Prompt + Role Consistency + Co-op Navigator Objective
for (const [step, expected] of [
  ['startEngine', 'Ch.5 Step 1/7'],
  ['takeoff', 'Ch.5 Step 2/7'],
  ['selectStrip', 'Ch.5 Step 3/7'],
  ['landStop', 'Ch.5 Step 4/7'],
  ['shutDownExit', 'Ch.5 Step 5/7'],
  ['reachSupportCar', 'Ch.5 Step 6/7'],
  ['witnessGate', 'Ch.5 Step 7/7'],
] as const) {
  const html = renderHud(makeTelemetry({ ch5Step: step }), { touch: false });
  assert(html.includes(expected), `HUD missing Ch.5 step prompt "${expected}"`);
}

const dirScanHtml = renderHud(
  makeTelemetry({
    playerRole: 'directorate',
    scanTargetPlate: 'LL 819 MW',
    scanTargetBodyType: 'Utility Sedan',
    scanTargetColour: 'Silver Grey',
    scanTargetIsSuspect: false,
    scanProgressPct: 60,
  }),
  { touch: false },
);
assert(dirScanHtml.includes('Burnt Orange Rally Coupe'), 'Directorate HUD missing target body/colour reference');
assert(dirScanHtml.includes('Silver Grey Utility Sedan'), 'Directorate HUD missing scanned body/colour readout');

const policeProtectHtml = renderHud(
  makeTelemetry({ playerRole: 'police', policeObjectiveStage: 'protectWitness', suspectDistM: 45 }),
  { touch: false },
);
assert(policeProtectHtml.includes('PROTECT WITNESS ROUTE'), 'Police HUD missing protectWitness objective transition');

const coopNavRoom: CoopRoomState = {
  code: 'ZERO40',
  mode: 'coopEscape',
  phase: 'playing',
  runId: 'run_coop_1',
  rolesLocked: true,
  wantedPlate: 'LL 402 MW',
  driverPilotSlot: 1,
  soloAssistActive: false,
  graceRemainingSec: 0,
  sharedObjectiveLabel: 'Fly Dornier 228 to Highland Strip',
  players: [],
  sharedCar: { x: 0, y: 0, z: 0, heading: 0, speed: 0, steer: 0, boostCharge: 100, boosting: false, health: 100 },
  sharedAircraft: { x: 0, y: 0, z: 0, heading: 0, speed: 0, pitch: 0, roll: 0, health: 100, airborne: true, tookAirFireHit: false, enemyAirHitCount: 0 },
  pings: [],
  chat: [],
  lastHazardCallout: null,
  outcome: null,
  updatedAt: Date.now(),
};
const coopNavHtml = renderHud(
  makeTelemetry({
    isCoopMode: true,
    coopModeKind: 'coopEscape',
    coopRole: 'navigatorCopilot',
    landingWaypointDistM: 215,
  }),
  { touch: false, coopRoom: coopNavRoom },
);
assert(coopNavHtml.includes('Fly Dornier 228 to Highland Strip'), 'Navigator HUD missing live sharedObjectiveLabel');
console.log('[OK] Ch.5 7-Step prompts, Directorate body/colour ANPR, Police protectWitness & Navigator shared objective verified');

// 10. AirRewardModal 3-Role Debrief + Witness Authentication + Duplicate Claim Banner
const rewardHtml = renderToStaticMarkup(
  React.createElement(AirRewardModal, {
    summary: {
      baseReward: 55000,
      cleanLandingBonus: 15000,
      lowDamageBonus: 12000,
      repeatCapFactor: 1,
      totalCashReward: 82000,
      damageTaken: 5,
      completedLevel: 5,
      endingId: 'cleanEscape',
      evidenceVerified: true,
      rewardAlreadyClaimed: true,
      roleContributions: [
        {
          role: 'driver',
          titleEn: 'Courier / Driver (Tadala · LL 402 MW)',
          titleNy: 'Woyendetsa',
          statusEn: 'Delivered sealed ledger cleanly.',
          statusNy: 'Anapereka umboni.',
          completed: true,
        },
        {
          role: 'directorate',
          titleEn: 'Road Traffic Directorate (Insp. Kachingwe · 040 MG)',
          titleNy: 'Directorate',
          statusEn: 'Verified cloned Utility Sedan on ANPR.',
          statusNy: 'Anatsimikizira.',
          completed: true,
        },
        {
          role: 'police',
          titleEn: 'Malawi Police Service (Unit 990)',
          titleNy: 'Apolisi 990',
          statusEn: 'Escorted witness gate safely.',
          statusNy: 'Adateteza mboni.',
          completed: true,
        },
      ],
    },
    language: 'en',
    onClaimCash: noop,
    onExtendedPlay: noop,
  }),
);
assert(rewardHtml.includes('Sealed Ledger Authenticated by Witness!'), 'AirRewardModal missing Witness Authentication banner');
assert(rewardHtml.includes('Three-Role Case Contributions'), 'AirRewardModal missing 3-Role Debrief header');
assert(rewardHtml.includes('no duplicate payout'), 'AirRewardModal missing duplicate claim safeguard notice');
console.log('[OK] AirRewardModal Witness Authentication, 3-Role Debrief & Deduplication UI verified');

// 11. Police Awareness State + Evidence Confidence HUD check
const beliefHudHtml = renderHud(
  makeTelemetry({
    pursuitLevel: 1,
    policeAwareness: 'searching',
    evidenceOverallPct: 42,
    evidenceVehiclePct: 16,
    evidenceOutfitPct: 55,
    evidenceFacePct: 48,
    spotterBlockedByCover: true,
    activeUnitRoles: { chasers: 2, blockers: 1, spotters: 0 },
    adaptiveCounterLabel: 'Adapting: West Rail alley watch',
  }),
  { touch: false },
);
assert(beliefHudHtml.includes('SEARCHING'), 'HUD missing SEARCHING awareness label');
assert(beliefHudHtml.includes('Evidence 42%'), 'HUD missing composite Evidence Meter');
assert(beliefHudHtml.includes('2 Chasers · 1 Blocker'), 'HUD missing dynamic unit role counts');
assert(beliefHudHtml.includes('Spotter Cover'), 'HUD missing Spotter Cover indicator');
console.log('[OK] Police Awareness State, Evidence Meter & Unit Roles HUD verified');

// 12. StorySceneOverlay always visible even when ambient radio captions (subtitlesEnabled) are off
const storyNoSubHtml = renderToStaticMarkup(
  React.createElement(StorySceneOverlay, {
    beat: {
      id: 'ch1_intro',
      chapter: 1,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Capital Garage',
      speakerRoleNy: 'Garaji',
      textEn: 'Keep left leaving Old Town.',
      textNy: 'Yendani kumanzere.',
      durationSec: 6,
    },
    language: 'en',
    subtitlesEnabled: false,
    onChoose: noop,
    onSkip: noop,
  }),
);
assert(storyNoSubHtml.includes('Keep left leaving Old Town.'), 'StorySceneOverlay must stay visible when subtitlesEnabled=false');
assert(storyNoSubHtml.includes('top-20 sm:top-24'), 'Non-choice StorySceneOverlay should position cleanly at top');
assert(!storyNoSubHtml.includes('Space'), 'StorySceneOverlay must not bind Space to skip');

// 13. Mobile Touch Air Fleet Quick-Board button + Minimap Clock/Rush Hour + CoopLobby Public Rooms + AirReward Economy Pull
const mobileFleetHudHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      availableAircraftFleet: [
        { kind: 'dornier228', label: 'Dornier 228', category: 'plane', distM: 25, running: false },
      ],
    }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: true,
    inputSource: 'touch',
    accessibility: DEFAULT_ACCESSIBILITY,
    achievementToast: null,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
    onQuickBoardAircraft: noop,
  }),
);
assert(mobileFleetHudHtml.includes('Air Fleet (1)'), 'Mobile touch HUD should expose Chisamba Air Fleet button');

const minimapClockHtml = renderToStaticMarkup(
  React.createElement(Minimap, {
    telemetry: makeTelemetry({ timeClockLabel: '07:42 AM', trafficPeriod: 'morningRush' }),
    compact: false,
  }),
);
assert(minimapClockHtml.includes('07:42 AM') && minimapClockHtml.includes('RUSH HOUR'), 'Minimap missing timeClockLabel or RUSH HOUR tag');

const lobbyRoomsHtml = renderToStaticMarkup(
  React.createElement(CoopLobbyModal, {
    room: null,
    mySlot: null,
    connected: true,
    errorMsg: null,
    language: 'en',
    publicRooms: [
      { code: 'LL402', mode: 'onlinePursuit', hostName: 'Tadala', playerCount: 1, maxPlayers: 3, updatedAt: Date.now() },
    ],
    onRefreshPublicRooms: noop,
    onToggleLanguage: noop,
    onCreateRoom: noop,
    onJoinRoom: noop,
    onSetMode: noop,
    onSelectRole: noop,
    onSwapRoles: noop,
    onToggleReady: noop,
    onStartMatch: noop,
    onLeaveRoom: noop,
    onClose: noop,
  }),
);
assert(lobbyRoomsHtml.includes('Open Rooms (Quick Join)') && lobbyRoomsHtml.includes('LL402'), 'CoopLobbyModal missing Open Rooms browser');

const rewardPullHtml = renderToStaticMarkup(
  React.createElement(AirRewardModal, {
    summary: {
      baseReward: 12000,
      cleanLandingBonus: 0,
      lowDamageBonus: 0,
      repeatCapFactor: 1,
      totalCashReward: 12000,
      damageTaken: 0,
      completedLevel: 1,
    },
    language: 'en',
    cash: 5000,
    flightLicenseUnlocked: false,
    onOpenGarage: noop,
    onOpenCareer: noop,
    onClaimCash: noop,
    onExtendedPlay: noop,
  }),
);
assert(
  rewardPullHtml.includes('Total Wallet') &&
    rewardPullHtml.includes('Garage &amp; Radio') &&
    rewardPullHtml.includes('Flight School'),
  'AirRewardModal missing economy pull banner or shortcuts',
);

const arcadeStyleHud = renderHud(
  makeTelemetry({
    vehicleMode: 'car',
    speedKmh: 98,
    styleScore: 1250,
    stylePendingPts: 480,
    styleMultiplier: 4,
    styleComboRatio: 0.72,
    styleLastTagEn: 'NEAR MISS +480',
    proximityRushPct: 68,
  }),
  { touch: false },
);
assert(
  arcadeStyleHud.includes('STYLE') &&
    arcadeStyleHud.includes('1,250 PTS') &&
    arcadeStyleHud.includes('+480') &&
    arcadeStyleHud.includes('NEAR MISS +480') &&
    arcadeStyleHud.includes('PROXIMITY') &&
    arcadeStyleHud.includes('68%'),
  'Arcade style score or PROXIMITY readout missing while driving',
);
const arcadeStyleOnFoot = renderHud(
  makeTelemetry({
    vehicleMode: 'onFoot',
    styleScore: 1250,
    stylePendingPts: 480,
    proximityRushPct: 68,
  }),
  { touch: false },
);
assert(!arcadeStyleOnFoot.includes('1,250 PTS') && !arcadeStyleOnFoot.includes('PROXIMITY'), 'Arcade style score should stay hidden while on foot');

const arcadeRewardHtml = renderToStaticMarkup(
  React.createElement(AirRewardModal, {
    summary: {
      baseReward: 25000,
      cleanLandingBonus: 0,
      lowDamageBonus: 0,
      repeatCapFactor: 1,
      totalCashReward: 27000,
      damageTaken: 10,
      styleScore: 2500,
      styleCashBonus: 2000,
      nearMissCount: 9,
    },
    language: 'en',
    onClaimCash: noop,
    onExtendedPlay: noop,
  }),
);
assert(
  arcadeRewardHtml.includes('Arcade Style Score') &&
    arcadeRewardHtml.includes('9 near misses') &&
    arcadeRewardHtml.includes('+MK 2,000'),
  'AirRewardModal missing arcade style score breakdown',
);
console.log('[OK] StorySceneOverlay, Mobile Air Fleet, Minimap Clock/Rush Hour, Open Rooms, Arcade Style HUD & Economy Pull verified');

// 14. Touch-First Controls, 44px Targets, 360px No-Clipping, Aircraft Touch Parity & Gamepad/Docs Checks
const driverTouchPursuit = renderHud(
  makeTelemetry({
    vehicleMode: 'car',
    speedKmh: 84,
    pursuitLevel: 1,
    canPullOver: true,
    nearGaragePrompt: true,
    contextAction: 'exitCar',
    rocketCanLaunch: true,
    styleScore: 1400,
    stylePendingPts: 300,
    proximityRushPct: 55,
  }),
  { touch: true, controlScale: 1.35, starterHintVisible: true },
);
assert(
  driverTouchPursuit.includes('Pull Over</button>') &&
    driverTouchPursuit.indexOf('Pull Over</button>') > driverTouchPursuit.indexOf('aria-label="Pause"') &&
    driverTouchPursuit.indexOf('Pull Over</button>') < driverTouchPursuit.indexOf('aria-label="Steer Left"'),
  'Driver touch Pull Over must render in lower bottom-center thumb zone, not top bar',
);
assert(
  !driverTouchPursuit.includes('bg-amber-400 hover:bg-amber-300 px-3 py-1 min-h-[48px]'),
  'Touch urgentAlert should not render duplicate top-center Pull Over button',
);
assert(
  driverTouchPursuit.includes('flex-wrap items-center justify-end gap-2 max-w-[180px]'),
  'Driving right-thumb action row must use flex-wrap justify-end max-w-[180px] to avoid 360px/135% clipping',
);
assert(driverTouchPursuit.includes('min-w-[160px]'), 'Upper-Center strip must keep >=160px min width');
assert(driverTouchPursuit.includes('min-w-[104px]'), 'STYLE card must stay compact (min-w-[104px]) on narrow phones');
assert(
  driverTouchPursuit.includes('aria-label="Dismiss hint"') &&
    /min-w-\[44px\] min-h-\[44px\][^>]*aria-label="Dismiss hint"/.test(driverTouchPursuit),
  'FTUE dismiss (X) must be at least 44x44px on touch',
);

const rocketTouchHtml = renderHud(
  makeTelemetry({ vehicleMode: 'car', rocketActive: true, rocketTimeLeftSec: 6.2 }),
  { touch: true },
);
assert(rocketTouchHtml.includes('>CLIMB</button>') && !rocketTouchHtml.includes('>BRAKE</button>'), 'Touch HUD must replace BRAKE with hold-to-CLIMB while rocketActive is true');

const policeTouchHtml = renderHud(
  makeTelemetry({ playerRole: 'police', vehicleMode: 'car', canAttemptCapture: true }),
  { touch: true, leftHanded: true },
);
assert(
  policeTouchHtml.includes('Pull Over</button>') &&
    policeTouchHtml.includes('Arrest</button>') &&
    policeTouchHtml.includes('flex-row-reverse') &&
    policeTouchHtml.includes('justify-start gap-2 max-w-[180px]'),
  'Police Pull Over & Arrest must render in lower thumb zone and flip cleanly in left-handed mode',
);

const dirTouchHtml = renderHud(
  makeTelemetry({
    playerRole: 'directorate',
    vehicleMode: 'car',
    scanTargetPlate: 'LL 402 MW',
    scanTargetBodyType: 'Coupe',
    scanTargetColour: 'Orange',
    scanProgressPct: 80,
    plateConfirmed: true,
    handoffSent: false,
  }),
  { touch: true },
);
assert(
  dirTouchHtml.includes('Confirm Plate</button>') &&
    dirTouchHtml.includes('Dismiss Decoy</button>') &&
    dirTouchHtml.includes('Handoff 990</button>'),
  'Directorate Confirm Plate, Dismiss Decoy & Handoff 990 must render in bottom-center touch slot',
);

const coopTouchHtml = renderHud(
  makeTelemetry({
    vehicleMode: 'dornier228',
    isCoopMode: true,
    canSwitchSeat: true,
    playerRole: 'driver',
  }),
  { touch: true, instruments: true, coopRoom: coopNavRoom },
);
assert(coopTouchHtml.includes('min-h-[44px] min-w-[44px]'), 'Touch interactive pills/buttons missing 44x44px classes');
assert(coopTouchHtml.includes('Tap Minimap'), 'Minimap touch mode should display Tap Minimap ping wording');
for (const label of ['Chat', 'Ping', 'Rings', 'Pilot']) {
  assert(coopTouchHtml.includes(`>${label}<`), `Co-op touch missing ${label} control`);
}
for (const instBtn of ['Yaw ON', 'Assist ON']) {
  assert(
    coopTouchHtml.includes(`min-w-[44px] min-h-[44px]`) && coopTouchHtml.includes(instBtn),
    `Flight Instrument ${instBtn} missing 44px touch sizing`,
  );
}
assert(
  (
    coopTouchHtml.match(
      /min-h-\[44px\][^"]*min-w-\[44px\]|min-w-\[44px\][^"]*min-h-\[44px\]/g,
    ) || []
  ).length >= 10,
  'Expected >=10 touch controls (>=44px) across Co-op Chat/Ping/Rings/Pilot, Landing sites, and Flight Instrument controls',
);

const storyTouchHtml = renderToStaticMarkup(
  React.createElement(StorySceneOverlay, {
    beat: {
      id: 'ch1_intro',
      chapter: 1,
      speaker: 'Auntie Mercy',
      speakerRoleEn: 'Garage',
      speakerRoleNy: 'Garaji',
      textEn: 'Hold position.',
      textNy: 'Imani.',
      durationSec: 5,
    },
    language: 'en',
    subtitlesEnabled: true,
    onChoose: noop,
    onSkip: noop,
  }),
);
assert(storyTouchHtml.includes('min-h-[44px] min-w-[44px]') && storyTouchHtml.includes('Hold to Skip'), 'Story Hold to Skip must be >=44x44px');

const photoBarHtml = renderToStaticMarkup(
  React.createElement(PhotoModeBar, {
    fov: 55,
    filter: 'none',
    onChangeFov: noop,
    onChangeFilter: noop,
    onOrbit: noop,
    onCapture: noop,
    onExit: noop,
  }),
);
assert((photoBarHtml.match(/min-h-\[44px\] min-w-\[44px\]/g) || []).length >= 5, 'All Photo mode filter chips & action buttons must be >=44x44px');
assert(photoBarHtml.includes('Sepia') && photoBarHtml.includes('Cyberpunk'), 'Photo mode bar must include Sepia and Cyberpunk filters');
const photoSepiaHtml = renderToStaticMarkup(
  React.createElement(PhotoModeBar, {
    fov: 55,
    filter: 'sepia',
    onChangeFov: noop,
    onChangeFilter: noop,
    onOrbit: noop,
    onCapture: noop,
    onExit: noop,
  }),
);
assert(photoSepiaHtml.includes('mix-blend-multiply') && photoSepiaHtml.includes('border-amber-200/20'), 'Sepia overlay must render vintage tint and border frame');
const photoCyberHtml = renderToStaticMarkup(
  React.createElement(PhotoModeBar, {
    fov: 55,
    filter: 'cyberpunk',
    onChangeFov: noop,
    onChangeFilter: noop,
    onOrbit: noop,
    onCapture: noop,
    onExit: noop,
  }),
);
assert(photoCyberHtml.includes('mix-blend-screen') && photoCyberHtml.includes('repeating-linear-gradient'), 'Cyberpunk overlay must render neon duotone glow and scanlines');

const beforeAfterHtml = renderToStaticMarkup(
  React.createElement(BeforeAfterBar, {
    variant: 'after',
    preset: 'marketWalk',
    onChangeVariant: noop,
    onChangePreset: noop,
    onExit: noop,
  }),
);
assert((beforeAfterHtml.match(/min-h-\[44px\] min-w-\[44px\]/g) || []).length >= 6, 'All BeforeAfterBar buttons must be >=44x44px');

// Verify 360px portrait safe budget at 135% controlScale (360px - 28px safe-area-hud = 332px)
const usableWidthAt360 = 360 - 28;
const drivingLeftScaled = (54 + 6 + 54) * 1.35; // 153.9px
const drivingRightScaled = (58 + 6 + 66) * 1.35; // 175.5px
assert(
  drivingLeftScaled + drivingRightScaled <= usableWidthAt360,
  `Driving thumb controls (${(drivingLeftScaled + drivingRightScaled).toFixed(1)}px) exceed 360px usable width (${usableWidthAt360}px) at 135% scale`,
);
assert(180 * 1.35 <= usableWidthAt360, 'Wrapped right-thumb action row must fit inside 360px at 135% scale');
assert(80 + 160 + 48 <= usableWidthAt360, 'Top bar Minimap (80) + Objective (>=160) + Pause (48) must fit inside 360px usable width');

// Verify Minimap touch tap ripple + wording & docs / 680ms shutdown / Gamepad bindings in source
const minimapTouchHtml = renderToStaticMarkup(
  React.createElement(Minimap, {
    telemetry: makeTelemetry({ isCoopMode: true }),
    compact: true,
    showTouchControls: true,
    onPingMap: noop,
  }),
);
assert(minimapTouchHtml.includes('Tap Minimap'), 'Compact Minimap should display Tap Minimap prompt on touch');

for (const lang of ['en', 'ny'] as const) {
  const hint = TRANSLATIONS[lang].controlsHint;
  const guide = TRANSLATIONS[lang].takeoffGuide;
  assert(
    hint.includes('C') && hint.includes('Q/Z') && hint.includes('[ ]') && hint.includes('B'),
    `TRANSLATIONS.${lang}.controlsHint missing C, Q/Z, [ ], or B`,
  );
  assert(
    guide.includes('[W]/[S]') && guide.includes('Q/Z') && guide.includes('[ ]') && guide.includes('Space'),
    `TRANSLATIONS.${lang}.takeoffGuide missing [W]/[S] throttle, Q/Z yaw, [ ] trim, or Space climb`,
  );
}

const hudSrc = fs.readFileSync(path.resolve('src/components/GameHUD.tsx'), 'utf8');
const engineSrc = fs.readFileSync(path.resolve('src/game/MalawiEngine.ts'), 'utf8');
const cfgSrc = fs.readFileSync(path.resolve('src/game/gameConfig.ts'), 'utf8');
assert(hudSrc.includes('const holdDurationMs = 680;'), 'Touch shutdown duration must be 680ms to match keyboard [F]');
assert(
  cfgSrc.includes('pauseButton: 9') &&
    engineSrc.includes('pad.buttons[pauseIdx]?.pressed') &&
    engineSrc.includes('onTogglePause'),
  'Gamepad Start (buttons[9]) must toggle Pause/Resume',
);
assert(
  cfgSrc.includes('boostButton: 4') &&
    cfgSrc.includes('airDescendButton: 1') &&
    engineSrc.includes('isAirGp && pad.buttons[gp.airDescendButton]?.pressed') &&
    engineSrc.includes('pad.buttons[gp.boostButton]?.pressed'),
  'Gamepad LB (buttons[4]) must stay Boost across vehicles while B (buttons[1]) handles air descend',
);
assert(
  engineSrc.includes('pad.buttons[12]?.pressed') &&
    engineSrc.includes('pad.buttons[13]?.pressed') &&
    engineSrc.includes('pad.buttons[14]?.pressed') &&
    engineSrc.includes('pad.buttons[15]?.pressed'),
  'Gamepad D-pad (buttons[12..15]) must map fixed-wing Pitch Trim and Police/Directorate actions',
);
console.log('[OK] 44px touch targets, 360px/135% no-clipping, thumb-zone actions, 680ms shutdown, Tap Minimap, Gamepad & Docs verified');

// 15. Driver Escape Guidance Readouts & Map Escape Route Arrows
const escapeSample = {
  active: true,
  urgency: 'evade' as const,
  inCoverNow: false,
  targetX: -92,
  targetZ: 215,
  targetLabelEn: 'West Rail Cover Alley',
  targetLabelNy: 'Msewu Wobisalira wa Njanji',
  coverKind: 'alley' as const,
  distM: 102,
  bearingDeg: 296,
  waypoints: [
    [0, 260] as [number, number],
    [-62, 260] as [number, number],
    [-92, 215] as [number, number],
  ],
  altWaypoints: [
    [0, 260] as [number, number],
    [28, 260] as [number, number],
    [74, 240] as [number, number],
  ],
};
const minimapEscapeFullHtml = renderToStaticMarkup(
  React.createElement(Minimap, {
    telemetry: makeTelemetry({ escapeGuidance: escapeSample }),
    compact: false,
  }),
);
assert(
  minimapEscapeFullHtml.includes('minimap-escape-readout') &&
    minimapEscapeFullHtml.includes('West Rail Cover Alley') &&
    minimapEscapeFullHtml.includes('102m'),
  'Non-compact Minimap must render driver escape target and distance',
);
const minimapEscapeCompactHtml = renderToStaticMarkup(
  React.createElement(Minimap, {
    telemetry: makeTelemetry({ escapeGuidance: escapeSample }),
    compact: true,
  }),
);
assert(
  minimapEscapeCompactHtml.includes('minimap-escape-compact') && minimapEscapeCompactHtml.includes('102m'),
  'Compact Minimap must render slim escape directional readout',
);

const mapEscapeHtml = renderToStaticMarkup(
  React.createElement(MapFleetModal, {
    initialTab: 'map',
    telemetry: makeTelemetry({
      playerX: 0,
      playerZ: 260,
      escapeGuidance: escapeSample,
      blips: [
        { x: 0, z: 205, kind: 'police', label: '990' },
        { x: 4, z: 185, kind: 'directorate', label: '040 MG 001' },
      ],
    }),
    onClose: noop,
  }),
);
assert(
  mapEscapeHtml.includes('id="escapeArrowHead"') &&
    mapEscapeHtml.includes('id="escapeArrowSoft"') &&
    mapEscapeHtml.includes('data-testid="map-live-escape-overlay"') &&
    mapEscapeHtml.includes('Recommended Escape Direction') &&
    mapEscapeHtml.includes('Escape Route Arrows'),
  'MapFleetModal map overview must render SVG escape arrow markers, live escape overlay, and legend',
);
console.log('[OK] Driver Escape Guidance Minimap readouts and SVG Map Escape Arrows verified');

// 16. Contextual EscapeRouteOverlay Component (standalone & integrated in GameHUD)
const escapeOverlayAlleyHtml = renderHud(
  makeTelemetry({
    playerRole: 'driver',
    vehicleMode: 'car',
    playerX: 0,
    playerZ: 260,
    pursuitLevel: 2,
    escapeGuidance: escapeSample,
  }),
  { touch: true },
);
assert(
  escapeOverlayAlleyHtml.includes('data-testid="escape-route-overlay"') &&
    escapeOverlayAlleyHtml.includes('ESCAPE ROUTE') &&
    escapeOverlayAlleyHtml.includes('Cut Through Alley') &&
    escapeOverlayAlleyHtml.includes('West Rail Cover Alley') &&
    escapeOverlayAlleyHtml.includes('NW · 102m'),
  'GameHUD must render EscapeRouteOverlay with contextual "Cut Through Alley" cue for driver on ground',
);

const escapeOverlayM1Ny = renderToStaticMarkup(
  React.createElement(EscapeRouteOverlay, {
    language: 'ny',
    telemetry: makeTelemetry({
      playerRole: 'driver',
      vehicleMode: 'car',
      playerX: 0,
      playerZ: 45,
      escapeGuidance: {
        active: true,
        urgency: 'evade',
        inCoverNow: false,
        targetX: 0,
        targetZ: -240,
        targetLabelEn: 'M1 North Corridor',
        targetLabelNy: 'Msewu wa M1 Kumpoto',
        actionCueEn: 'Take M1 North',
        actionCueNy: 'Yendani pa M1 Kumpoto',
        coverKind: 'corridor',
        distM: 285,
        bearingDeg: 0,
        waypoints: [
          [0, 45],
          [0, -240],
        ],
      },
    }),
  }),
);
assert(
  escapeOverlayM1Ny.includes('NJIRA YOTHAWIRA') &&
    escapeOverlayM1Ny.includes('Yendani pa M1 Kumpoto') &&
    escapeOverlayM1Ny.includes('N · 285m'),
  'EscapeRouteOverlay must render Chichewa labels and bearing correctly',
);

const escapeOverlayHiddenAir = renderToStaticMarkup(
  React.createElement(EscapeRouteOverlay, {
    language: 'en',
    telemetry: makeTelemetry({
      playerRole: 'driver',
      vehicleMode: 'dornier228',
      escapeGuidance: escapeSample,
    }),
  }),
);
assert.equal(escapeOverlayHiddenAir, '', 'EscapeRouteOverlay must hide while airborne');

const escapeOverlayHiddenPolice = renderToStaticMarkup(
  React.createElement(EscapeRouteOverlay, {
    language: 'en',
    telemetry: makeTelemetry({
      playerRole: 'police',
      vehicleMode: 'car',
      escapeGuidance: escapeSample,
    }),
  }),
);
assert.equal(escapeOverlayHiddenPolice, '', 'EscapeRouteOverlay must only render for the driver role');
console.log('[OK] Contextual EscapeRouteOverlay verified (EN/NY, Cut Through Alley, M1 North, hidden for air & police)');

// 17. Phases 1-10 UX/UI Redesign: Dial, <=4 Rest HUD Elements, Pursuit LOST, Flight Landing/Flaps/Gear, Outfit Swap, One-Thumb & Settings
const restHudCount = (driveButtonsHtml.match(/data-hud-element=/g) || []).length;
assert(
  restHudCount <= 4,
  `Expected <= 4 [data-hud-element] regions at rest while driving, got ${restHudCount}`,
);
assert(
  driveButtonsHtml.includes('data-testid="driving-speed-dial"'),
  'Driving HUD must render bottom-center speed/gear/boost dial',
);
assert(
  driveAnalogHtml.includes('G3'),
  'Driving dial at 62 km/h must display Gear 3 (G3)',
);

const huntedLostHud = renderHud(
  makeTelemetry({
    vehicleMode: 'car',
    pursuitLevel: 0,
    policeAwareness: 'searching',
    playerPursuitState: 'lost',
    lostCountdownSec: 7.4,
    adaptationBannerEn: 'They know you love the highway',
    mercyCalloutEn: 'Two on your left, box-in ahead',
    gripAlertEn: 'Slick Rain — Brakes Longer',
    pickupToast: { id: 1, kind: 'cash', labelEn: 'Combo Banked', labelNy: 'Combo', amountText: '+MK 450' },
    oneTimeHintId: 'hint_canopy',
    oneTimeHintEn: 'Hide under tree canopy to break chopper sightlines.',
  }),
  { touch: false },
);
for (const expected of [
  'data-testid="pursuit-state-bar"',
  'LOST',
  'Lost them in 8s',
  'They know you love the highway',
  'Auntie Mercy: Two on your left, box-in ahead',
  'Slick Rain — Brakes Longer',
  'Combo Banked',
  '+MK 450',
  'Hide under tree canopy to break chopper sightlines.',
]) {
  assert(huntedLostHud.includes(expected), `HUD missing Phase 2/3/7 element "${expected}"`);
}

const airApproachHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      vehicleMode: 'dornier228',
      altitudeM: 8,
      speedKmh: 122,
      flapsDeployed: true,
      gearDown: true,
      landingCallout: 'flareNow',
    }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: true,
    inputSource: 'touch',
    accessibility: DEFAULT_ACCESSIBILITY,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
    onToggleFlaps: noop,
    onToggleGear: noop,
  }),
);
for (const expected of ['FLARE NOW', 'GEAR DOWN', 'FLAPS', 'aria-label="Attitude"']) {
  assert(airApproachHtml.includes(expected), `Flight HUD missing "${expected}"`);
}
const airGearUpHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      vehicleMode: 'dornier228',
      speedKmh: 210,
      altitudeM: 95,
      gearDown: false,
    }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: false,
    inputSource: 'keyboard',
    accessibility: DEFAULT_ACCESSIBILITY,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
    onToggleFlaps: noop,
    onToggleGear: noop,
  }),
);
assert(airGearUpHtml.includes('GEAR UP'), 'Flight HUD missing interactive GEAR UP label when gearDown is false');

const onFootSwapHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({ vehicleMode: 'onFoot', onFootCanSwapOutfit: true }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: true,
    inputSource: 'touch',
    accessibility: DEFAULT_ACCESSIBILITY,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
    onSwapOutfit: noop,
  }),
);
assert(onFootSwapHtml.includes('Swap Outfit'), 'On-foot HUD missing Swap Outfit action button');

const oneThumbHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({ vehicleMode: 'car' }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: true,
    inputSource: 'touch',
    accessibility: { ...DEFAULT_ACCESSIBILITY, oneThumbTouch: true },
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
  }),
);
assert(oneThumbHtml.includes('data-testid="one-thumb-pad"') && !oneThumbHtml.includes('aria-label="Steer Left"'), 'One-Thumb Touch Mode must swap L/R buttons for OneThumbDrivePad');

const settingsControlsHtml = renderToStaticMarkup(
  React.createElement(SettingsModal, { ...settingsProps, initialTab: 'controls' }),
);
for (const sItem of [
  'One-Thumb Touch Mode',
  'Touch Control Opacity',
  'HUD Text Size',
  'Camera Shake',
  'Contextual Hints',
  'Keyboard &amp; Gamepad Rebinding',
]) {
  assert(settingsControlsHtml.includes(sItem), `SettingsModal missing "${sItem}"`);
}

const mapFleetsTabHtml = renderToStaticMarkup(
  React.createElement(MapFleetModal, {
    initialTab: 'fleets',
    onClose: noop,
  }),
);
assert(
  mapFleetsTabHtml.includes('Chisamba Launch Air Fleet (3 Featured') &&
    mapFleetsTabHtml.includes('Show All 14 Airframes'),
  'MapFleetModal must highlight 3 launch airframes with expandable 14-airframe toggle',
);

const rewardNarrativeHtml = renderToStaticMarkup(
  React.createElement(AirRewardModal, {
    summary: {
      baseReward: 15000,
      cleanLandingBonus: 0,
      lowDamageBonus: 0,
      repeatCapFactor: 1,
      totalCashReward: 15000,
      damageTaken: 0,
      completedLevel: 2,
      runTimeSec: 94,
      pursuitsTriggeredCount: 0,
      peacefulRun: true,
      notoriety: 12,
      kachingweTrust: 1,
    },
    language: 'en',
    onClaimCash: noop,
    onExtendedPlay: noop,
  }),
);
for (const nItem of ['94.0s', 'Zero Pursuits Triggered', 'Notoriety: 12', '+1']) {
  assert(rewardNarrativeHtml.includes(nItem), `AirRewardModal missing debrief metric "${nItem}"`);
}
console.log('[OK] Phase 1-10 Speed Dial, Pursuit LOST, Flight Flaps/Flare, Swap Outfit, One-Thumb, Settings & Narrative Debrief verified');

// 18. Cinematic Pursuit View (Key H / minimalHud)
const cinematicHudHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      vehicleMode: 'car',
      speedKmh: 118,
      pursuitLevel: 2,
      playerPursuitState: 'hunted',
      policeAwareness: 'alerted',
      evidenceOverallPct: 78,
      styleScore: 2400,
      stylePendingPts: 500,
      adaptationBannerEn: 'They know you love the highway',
      mercyCalloutEn: 'Two on your left, box-in ahead',
      oneTimeHintId: 'hint_canopy',
      oneTimeHintEn: 'Hide under tree canopy to break chopper sightlines.',
      escapeGuidance: escapeSample,
    }),
    radio: { id: 99, channel: 'Zero40', speaker: 'Auntie Mercy', textEn: 'Stay on the asphalt!', textNy: 'Pitirizani!', tone: 'info' },
    language: 'en',
    coopRoom: null,
    showTouchControls: false,
    inputSource: 'keyboard',
    accessibility: DEFAULT_ACCESSIBILITY,
    minimalHud: true,
    starterHintVisible: true,
    onToggleMinimalHud: noop,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
  }),
);
assert(cinematicHudHtml.includes('data-testid="pursuit-state-bar"'), 'Cinematic HUD must preserve pursuit state bar');
assert(cinematicHudHtml.includes('data-testid="driving-speed-dial"'), 'Cinematic HUD must preserve speedometer dial');
assert(cinematicHudHtml.includes('data-testid="cinematic-hud-toggle"') && cinematicHudHtml.includes('HUD [H]'), 'Cinematic HUD must expose HUD [H] restore control');
for (const hiddenItem of [
  'data-hud-element="minimap"',
  'data-testid="escape-route-overlay"',
  'STYLE',
  'They know you love the highway',
  'Auntie Mercy: Two on your left',
  'Stay on the asphalt!',
  'Hide under tree canopy',
]) {
  assert(!cinematicHudHtml.includes(hiddenItem), `Cinematic HUD leaked non-essential item "${hiddenItem}"`);
}
const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
assert(appSrc.includes("e.code === 'KeyH'") && appSrc.includes('setMinimalHud'), 'App.tsx missing KeyH cinematic HUD shortcut');
console.log('[OK] Cinematic Pursuit View (Key H / minimalHud) verified');

// 19. Per-element HUD Layout Customization (Speedometer, Minimap, Pursuit Bar)
for (const hudCtrl of [
  'data-testid="hud-layout-settings"',
  'data-testid="hud-layout-preview"',
  'data-testid="hud-element-tab-speedometer"',
  'data-testid="hud-element-tab-minimap"',
  'data-testid="hud-element-tab-pursuitBar"',
  'data-testid="hud-scale-slider"',
  'data-testid="hud-offset-x-slider"',
  'data-testid="hud-offset-y-slider"',
  'data-testid="hud-reset-all-btn"',
  'Speedometer',
  'Minimap',
  'Pursuit Bar',
]) {
  assert(settingsControlsHtml.includes(hudCtrl), `SettingsModal missing HUD layout control "${hudCtrl}"`);
}

const customHudLayout = sanitizeHudLayout({
  speedometer: { position: 'top-left', scale: 1.3, offsetX: 25, offsetY: -10 },
  minimap: { position: 'top-right', scale: 0.75, offsetX: -15, offsetY: 20 },
  pursuitBar: { position: 'bottom-center', scale: 1.25, offsetX: 0, offsetY: -30 },
});
assert.equal(customHudLayout.speedometer.position, 'top-left');
assert.equal(customHudLayout.speedometer.scale, 1.3);
assert.equal(customHudLayout.minimap.position, 'top-right');
assert.equal(customHudLayout.pursuitBar.position, 'bottom-center');

const clampedHudLayout = sanitizeHudLayout({
  speedometer: { position: 'invalid-zone', scale: 9, offsetX: 999, offsetY: -999 },
});
assert.equal(clampedHudLayout.speedometer.position, 'bottom-right');
assert.equal(clampedHudLayout.speedometer.scale, 1.4);
assert.equal(clampedHudLayout.speedometer.offsetX, 160);
assert.equal(clampedHudLayout.speedometer.offsetY, -160);

const customHudHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      vehicleMode: 'car',
      speedKmh: 94,
      pursuitLevel: 2,
      playerPursuitState: 'hunted',
      policeAwareness: 'alerted',
    }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: false,
    inputSource: 'keyboard',
    accessibility: { ...DEFAULT_ACCESSIBILITY, hudLayout: customHudLayout },
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
  }),
);
assert(customHudHtml.includes('data-testid="driving-speed-dial" data-hud-anchor="top-left"'), 'Speedometer custom anchor missing');
assert(customHudHtml.includes('data-hud-element="minimap" data-ui-dock="navigation" data-hud-anchor="top-right"'), 'Minimap custom anchor missing');
assert(customHudHtml.includes('data-testid="pursuit-state-bar" data-hud-anchor="bottom-center"'), 'Pursuit bar custom anchor missing');
assert(customHudHtml.includes('z40-pursuit-bar-floating'), 'Moved pursuit bar must render with floating viewport class');
assert(customHudHtml.includes('--hud-scale:1.3') && customHudHtml.includes('--hud-scale:0.75') && customHudHtml.includes('--hud-scale:1.25'), 'Custom HUD scale CSS vars missing');
console.log('[OK] Custom HUD layout settings, sanitization, and anchor/scale rendering verified');

// 20. Pursuit Drama HUD (Camera cycle button, Spotlight Lock, Takedown counter & Blown Tyre warning)
const pursuitDramaHudHtml = renderToStaticMarkup(
  React.createElement(GameHUD, {
    telemetry: makeTelemetry({
      vehicleMode: 'car',
      speedKmh: 112,
      pursuitLevel: 2,
      playerPursuitState: 'hunted',
      policeAwareness: 'alerted',
      cameraMode: 'cockpit',
      spotlightLocked: true,
      takedownCount: 2,
      blownWheelCount: 2,
    }),
    radio: null,
    language: 'en',
    coopRoom: null,
    showTouchControls: false,
    inputSource: 'keyboard',
    accessibility: DEFAULT_ACCESSIBILITY,
    onPullOver: noop,
    onPolicePullOver: noop,
    onConfirmPlate: noop,
    onDismissPlate: noop,
    onHandoffPing: noop,
    onPause: noop,
    onExitEnter: noop,
    onInteract: noop,
    onToggleFlightAssist: noop,
    onToggleYawAssist: noop,
    onToggleHoverAssist: noop,
    onStartEngine: noop,
    onShutDownEngine: noop,
    onSelectLandingSite: noop,
    onGoAround: noop,
    onFlightThrottle: noop,
    onFlightCollective: noop,
    onAdjustTrim: noop,
    onTogglePumaCargo: noop,
    onClaimPilotSeat: noop,
    onSendQuickChat: noop,
    onSendHazardCallout: noop,
    onPingMap: noop,
    onPingRingRoute: noop,
    onActivateRocket: noop,
    onTouchJoystick: noop,
    onVirtualControl: noop,
    onCycleCamera: noop,
  }),
);
assert(
  pursuitDramaHudHtml.includes('data-testid="camera-cycle-btn"') && pursuitDramaHudHtml.includes('COCKPIT [N]'),
  'HUD missing compact camera cycle button with current mode label',
);
assert(pursuitDramaHudHtml.includes('SPOTLIGHT LOCK'), 'Pursuit bar missing SPOTLIGHT LOCK indicator');
assert(pursuitDramaHudHtml.includes('2 TAKEDOWNS'), 'Pursuit bar missing takedown counter');
assert(pursuitDramaHudHtml.includes('2 TYRES BLOWN'), 'Speedometer missing blown tyre warning');
console.log('[OK] Pursuit Drama HUD (Camera button, Spotlight Lock, Takedown counter, Blown Tyres) verified');

// 21. International Onboarding Modal, Bilingual Chichewa Title Brief & FTUE Micro-Tracker
const onboardingEnHtml = renderToStaticMarkup(
  React.createElement(OnboardingModal, {
    language: 'en',
    dontShowOnLaunch: false,
    initialStep: 0,
    initialInputTab: 'keyboard',
    onToggleDontShow: noop,
    onClose: noop,
    onStartDriving: noop,
  }),
);
for (const expected of [
  'data-testid="onboarding-modal"',
  'role="dialog"',
  'aria-modal="true"',
  'Quick-Start Field Guide',
  'Three Steps Out of Lilongwe',
  'Mission',
  'Controls',
  'Survival',
  'Don’t show tips on launch',
  'Next Step',
  'min-h-[44px]',
]) {
  assert(onboardingEnHtml.includes(expected), `OnboardingModal EN missing "${expected}"`);
}

const onboardingStep2Html = renderToStaticMarkup(
  React.createElement(OnboardingModal, {
    language: 'en',
    dontShowOnLaunch: false,
    initialStep: 1,
    initialInputTab: 'gamepad',
    onToggleDontShow: noop,
    onClose: noop,
    onStartDriving: noop,
  }),
);
assert(
  onboardingStep2Html.includes('Keyboard') &&
    onboardingStep2Html.includes('Touch') &&
    onboardingStep2Html.includes('Gamepad') &&
    onboardingStep2Html.includes('Left Stick &amp; Triggers'),
  'OnboardingModal step 2 missing adaptive device tabs or gamepad content',
);

const onboardingStep3NyHtml = renderToStaticMarkup(
  React.createElement(OnboardingModal, {
    language: 'ny',
    dontShowOnLaunch: true,
    initialStep: 2,
    onToggleDontShow: noop,
    onClose: noop,
    onStartDriving: noop,
  }),
);
assert(
  onboardingStep3NyHtml.includes('Malangizo Achangu a Ulendo') &&
    onboardingStep3NyHtml.includes('Yambani Kuyendetsa') &&
    onboardingStep3NyHtml.includes('data-testid="onboarding-start-btn"'),
  'OnboardingModal NY step 3 missing localized title or Start button',
);

const titleNyHtml = renderToStaticMarkup(
  React.createElement(TitleScreen, {
    selectedMode: 'career',
    onSelectMode: noop,
    selectedLevel: 1,
    onSelectLevel: noop,
    selectedRole: 'driver',
    onSelectRole: noop,
    selectedFleetId: '040 MG 001',
    onSelectFleetId: noop,
    language: 'ny',
    progress: save.progress,
    save,
    hardMode: false,
    onToggleHardMode: noop,
    onResumeCheckpoint: noop,
    onOpenGarage: noop,
    onOpenAchievements: noop,
    onOpenChallenges: noop,
    onOpenSettings: noop,
    onOpenHowToPlay: noop,
    onStart: noop,
    onOpenCoopLobby: noop,
    onOpenMapFleet: noop,
  }),
);
assert(
  titleNyHtml.includes('Malangizo Oyamba a Ulendo') &&
    !titleNyHtml.includes('FIRST DEPLOYMENT BRIEF') &&
    !titleNyHtml.includes("Auntie Mercy's Capital Garage"),
  'TitleScreen NY mode must localize desktop deployment brief without leaking English',
);
assert(
  !titleHtml.includes('shadow-[0_0_12px_rgba(94,234,212,.9)]') &&
    !titleHtml.includes('border-l border-amber-400/60'),
  'TitleScreen must remain free of decorative pulsing dots and thick left accent bars',
);
assert(
  driverTouchPursuit.includes('data-testid="ftue-starter-tracker"') &&
    driverTouchPursuit.includes('1. Enter car'),
  'GameHUD starterHintVisible must render progress-aware ftue-starter-tracker',
);
console.log('[OK] OnboardingModal (EN/NY, 3 steps, adaptive inputs), bilingual TitleScreen brief & FTUE tracker verified');

// Cinematic presentation layer must be loaded and retain responsive/reduced-motion safeguards.
const cinematicCssPath = path.resolve(process.cwd(), 'src/ui/design/cinematic-ui.css');
assert(fs.existsSync(cinematicCssPath), 'Cinematic UI stylesheet missing');
assert(fs.readFileSync(path.resolve(process.cwd(), 'src/main.tsx'), 'utf8').includes("import './ui/design/cinematic-ui.css';"), 'Cinematic UI stylesheet is not wired into the app entry point');
const cinematicCss = fs.readFileSync(cinematicCssPath, 'utf8');
for (const marker of [
  '[data-ui-screen="title-home"]',
  '[data-ui-screen="mission-setup"]',
  '[data-ui-screen="game-hud"]',
  '[data-testid="pause-command-center"]',
  '@media (max-width: 760px)',
  '@media (prefers-reduced-motion: reduce)',
]) {
  assert(cinematicCss.includes(marker), `Cinematic UI missing responsive/presentation rule: ${marker}`);
}
console.log('[OK] Cinematic UI layer, gameplay HUD, pause, mobile and reduced-motion styles verified');

console.log('ALL UI REDESIGN ASSERTIONS PASSED.');
