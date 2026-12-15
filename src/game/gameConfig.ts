import type {
  AircraftKind,
  GamepadBindings,
  GraphicsPreset,
  KeyBindings,
  PlayerCarId,
  TargetFps,
  UpgradePathId,
} from '../types/game';

/**
 * Single centralized tunable gameplay, pursuit, feel, fleet, and device configuration
 * for Lilongwe 2063 (Callsign Zero40).
 */
export const GAME_CONFIG = {
  brand: {
    title: 'Lilongwe 2063',
    callsign: 'Zero40',
    palette: {
      sunsetOrange: '#F59E0B',
      lakeTeal: '#0D9488',
      darkTarmac: '#0B1215',
      warmSand: '#FEF3C7',
      dangerRed: '#EF4444',
    },
  },
  scope: {
    launchCarIds: [
      'car_gt3',
      'car_hatchback',
      'car_suv',
      'car_muscle',
      'car_ranger_4x4',
    ] as PlayerCarId[],
    launchAircraftIds: ['dornier228', 'gazelle', 'glider'] as AircraftKind[],
    upgradePaths: ['speed', 'grip', 'stealth'] as UpgradePathId[],
    maxUpgradeTier: 5,
    upgradeTierCosts: [4500, 9000, 15000, 22000, 30000] as const,
  },
  pursuit: {
    recognitionThresholdPct: 55,
    adaptiveSpeedCapBoost: 0.15, // strictly capped at +15%
    adaptiveSensorCapBoost: 0.25,
    roadblockTelegraphSec: 3.0,
    beliefDecayRatePerSec: 0.085,
    outfitSwapKey: 'KeyC',
    escapeRouteHighlightWidthM: 2.2,
  },
  rings: {
    comboWindowSec: 8.0,
    nearMissComboBoostSec: 1.8,
    driftComboBoostSec: 1.5,
    baseCashRewardMk: 150,
    pickupToastDurationSec: 2.0,
  },
  weather: {
    rainDrivingGripScale: 0.72,
    highlandMistDrivingGripScale: 0.92,
    highlandMistSightScale: 0.72,
    heatHazeDrivingGripScale: 1.0, // visual distortion shimmer only, zero grip penalty
    lakeBreezeDrivingGripScale: 0.97,
  },
  feel: {
    roadblockGapSlowMoSec: 0.3,
    roadblockGapSlowMoTimeScale: 0.42,
    hitStopDurationSec: 0.055,
    boostFovPulseDeg: 8.5,
    nearMissFovPulseDeg: 3.5,
    maxShakeIntensity: 0.65,
  },
  hud: {
    minTouchTargetPx: 48,
    maxRestHudElements: 4,
  },
  flight: {
    touchShutdownHoldMs: 680,
    glideslopeDeg: 4.5,
    tooFastThresholdKmh: 148,
    flareAltitudeM: 8.5,
    approachGateCount: 5,
  },
  mobile: {
    defaultPreset: 'low' as GraphicsPreset,
    defaultTargetFps: 30 as TargetFps,
  },
} as const;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  accelerate: 'KeyW',
  brake: 'KeyS',
  steerLeft: 'KeyA',
  steerRight: 'KeyD',
  boost: 'ShiftLeft',
  interact: 'KeyE',
  startEngine: 'KeyF',
  swapOutfit: 'KeyC',
  flightClimb: 'Space',
  flightDescend: 'KeyC',
  yawLeft: 'KeyQ',
  yawRight: 'KeyZ',
  trimUp: 'BracketRight',
  trimDown: 'BracketLeft',
  pullOver: 'KeyP',
  confirmPlate: 'KeyV',
  dismissDecoy: 'KeyX',
  handoff: 'KeyB',
  callPolice: 'KeyC',
  toggleSeatbelt: 'KeyG',
  pause: 'Escape',
};

export const DEFAULT_GAMEPAD_BINDINGS: GamepadBindings = {
  boostButton: 4, // LB
  interactButton: 0, // A
  brakeButton: 2, // X
  airDescendButton: 1, // B
  pauseButton: 9, // Start
  pullOverButton: 3, // Y
};

export function detectMobileCapability(): {
  isMobileOrSmall: boolean;
  recommendedPreset: GraphicsPreset;
  recommendedFps: TargetFps;
} {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isMobileOrSmall: false, recommendedPreset: 'medium', recommendedFps: 60 };
  }
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const uaMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  const narrow = window.innerWidth > 0 && window.innerWidth <= 920;
  const lowCores = typeof navigator.hardwareConcurrency === 'number' && navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4;
  const isMobileOrSmall = Boolean(coarse || uaMobile || narrow);
  if (isMobileOrSmall) {
    return {
      isMobileOrSmall: true,
      recommendedPreset: GAME_CONFIG.mobile.defaultPreset,
      recommendedFps: GAME_CONFIG.mobile.defaultTargetFps,
    };
  }
  return {
    isMobileOrSmall: false,
    recommendedPreset: lowCores ? 'low' : 'medium',
    recommendedFps: 60,
  };
}
