import type { GraphicsPreset } from '../types/game';

export type PedestrianGaitArchetype = 'relaxed' | 'hurried' | 'elderly' | 'child';

export type PedestrianDailyState =
  | 'idle'
  | 'walking'
  | 'waiting'
  | 'browsing'
  | 'chatting'
  | 'sitting'
  | 'working'
  | 'shopping'
  | 'checkingPhone'
  | 'fleeing'
  | 'takingCover'
  | 'recording'
  | 'injured'
  | 'limping'
  | 'ragdoll';

export type PedestrianRoleKind =
  | 'commuter'
  | 'shopper'
  | 'vendor'
  | 'carrier'
  | 'student'
  | 'worker';

export type PedestrianDestinationTag =
  | 'home'
  | 'workplace'
  | 'market'
  | 'shop'
  | 'shuttleStop'
  | 'park'
  | 'bench';

export type PedestrianAnimStyle =
  | 'normal'
  | 'elderly'
  | 'child'
  | 'limp'
  | 'checkPhone'
  | 'filmPhone'
  | 'crouchCover'
  | 'carryHead';

export type PedestrianChaosKind =
  | 'siren'
  | 'gunfire'
  | 'explosion'
  | 'crash'
  | 'pedestrianHit';

export interface PedestrianChaosEvent {
  id: string;
  kind: PedestrianChaosKind;
  x: number;
  z: number;
  radius: number;
  intensity: number; // 0..1
  createdAtSec: number;
}

export interface PedestrianPersonality {
  patience: number; // 0..1
  caution: number; // 0..1
  curiosity: number; // 0..1
}

export interface GaitArchetypeProfile {
  speedScale: number;
  stature: number;
  maxSpeedMultiplier: number;
}

export const PEDESTRIAN_CONFIG = {
  speeds: {
    walkMinMs: 1.2,
    walkMaxMs: 1.5,
    jogMinMs: 2.5,
    jogMaxMs: 3.0,
    runMinMs: 4.75,
    runMaxMs: 5.35,
    nominalWalkClipMs: 1.35,
    nominalRunClipMs: 4.85,
    limpFactor: 0.52,
  },
  gaitArchetypes: {
    relaxed: { speedScale: 0.94, stature: 1.0, maxSpeedMultiplier: 1.0 },
    hurried: { speedScale: 1.12, stature: 1.02, maxSpeedMultiplier: 1.1 },
    elderly: { speedScale: 0.76, stature: 0.95, maxSpeedMultiplier: 0.78 },
    child: { speedScale: 0.92, stature: 0.81, maxSpeedMultiplier: 0.96 },
  } as Record<PedestrianGaitArchetype, GaitArchetypeProfile>,
  locomotion: {
    accelRateMs2: 4.2,
    decelRateMs2: 5.8,
    emergencyDecelMs2: 12.0,
    maxTurnRateRadSec: 4.8,
    turnLeanGain: 0.14,
    maxTurnLeanRad: 0.22,
    headLookLerpRate: 7.5,
    maxHeadYawRad: 1.05,
    maxHeadPitchRad: 0.45,
  },
  navigation: {
    personalRadiusM: 0.42,
    rvoNeighborRadiusM: 4.8,
    rvoVehicleRadiusM: 22.0,
    rvoTimeHorizonSec: 1.75,
    rvoVehicleHorizonSec: 2.5,
    buildingMarginM: 0.72,
    kerbLookPauseMinSec: 0.45,
    kerbLookPauseMaxSec: 0.88,
    minSafeTtcSec: 2.6,
    stuckSpeedThresholdMs: 0.14,
    stuckTimeoutSec: 3.5,
    maxRerouteAttempts: 4,
    navLinkMaxDistM: 42,
    crosswalkSafetyMarginM: 2.2,
  },
  dailyLife: {
    groupFollowDistM: 1.25,
    chatPairRadiusM: 2.35,
    chatDurationMinSec: 3.0,
    chatDurationMaxSec: 6.5,
    phoneCheckDurationMinSec: 2.2,
    phoneCheckDurationMaxSec: 4.6,
    benchSitDurationMinSec: 4.5,
    benchSitDurationMaxSec: 9.0,
    browseDurationMinSec: 2.0,
    browseDurationMaxSec: 5.0,
    timePeriodProfiles: {
      morningRush: { crowdMultiplier: 1.05, commuteWeight: 0.56, marketWeight: 0.2, leisureWeight: 0.12, homeWeight: 0.12 },
      midday: { crowdMultiplier: 1.0, commuteWeight: 0.22, marketWeight: 0.44, leisureWeight: 0.24, homeWeight: 0.1 },
      eveningRush: { crowdMultiplier: 1.08, commuteWeight: 0.5, marketWeight: 0.24, leisureWeight: 0.12, homeWeight: 0.14 },
      nightQuiet: { crowdMultiplier: 0.65, commuteWeight: 0.18, marketWeight: 0.16, leisureWeight: 0.18, homeWeight: 0.48 },
    },
  },
  personality: {
    patienceRange: [0.15, 0.95] as readonly [number, number],
    cautionRange: [0.15, 0.95] as readonly [number, number],
    curiosityRange: [0.1, 0.9] as readonly [number, number],
  },
  reactions: {
    vehicleDetectRadiusM: 15.5,
    sirenDetectRadiusM: 24.0,
    gunfireDetectRadiusM: 48.0,
    explosionDetectRadiusM: 58.0,
    crashDetectRadiusM: 36.0,
    fearDecayPerSec: 0.11,
    fleeFearThreshold: 0.58,
    coverFearThreshold: 0.72,
    recordCuriosityThreshold: 0.62,
    playerProximityGlanceM: 6.5,
    playerStepAsideM: 2.1,
    witnessAlertRadiusM: 48.0,
  },
  damage: {
    limpHealthRatio: 0.72,
    downedHealthRatio: 0.25,
    ragdollRecoverWaitSec: 4.5,
    limpDurationSec: 14.0,
    vehicleContactRadiusM: 1.18,
  },
  performance: {
    maxActiveByPreset: {
      low: 18,
      medium: 30,
      high: 44,
    } as Record<GraphicsPreset, number>,
    lodNearDistM: 48,
    lodMidDistM: 110,
    lodFarDistM: 210,
    midUpdateDivider: 2,
    farUpdateDivider: 4,
    frustumCosHalfFov: -0.25,
  },
  debug: {
    toggleKey: 'F8',
    maxOverlayAgents: 44,
  },
} as const;

export function resolveDailyPeriodFromHour(
  clockHour: number,
): keyof typeof PEDESTRIAN_CONFIG.dailyLife.timePeriodProfiles {
  const h = ((clockHour % 24) + 24) % 24;
  if (h >= 6.0 && h < 9.5) return 'morningRush';
  if (h >= 16.5 && h < 19.75) return 'eveningRush';
  if (h >= 20.0 || h < 5.75) return 'nightQuiet';
  return 'midday';
}
