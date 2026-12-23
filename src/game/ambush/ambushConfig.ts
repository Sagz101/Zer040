/**
 * Deep-frozen centralized configuration for Rural Bandit Ambush,
 * Police 990 Dispatch, Vehicle Subsystem Damage, and FineLedger.
 * Zero magic numbers outside this file.
 */

export const AMBUSH_TICK_ORDER = [
  'Input',
  'GameClock',
  'BanditDirector',
  'AmbushController',
  'BanditAgents',
  'WeaponSystem',
  'VehicleDamageModel',
  'PoliceReportSystem',
  'FineLedger',
  'HUD/Audio',
] as const;

export type AmbushTickStage = (typeof AMBUSH_TICK_ORDER)[number];

function deepFreeze<T>(obj: T): T {
  if (obj && typeof obj === 'object') {
    Object.freeze(obj);
    for (const key of Object.keys(obj)) {
      const value = (obj as Record<string, unknown>)[key];
      if (value && typeof value === 'object' && !Object.isFrozen(value)) {
        deepFreeze(value);
      }
    }
  }
  return obj;
}

const IS_DEV_BUILD = (() => {
  try {
    const env = (import.meta as unknown as { env?: { DEV?: boolean } }).env;
    return Boolean(env?.DEV);
  } catch {
    return false;
  }
})();

const RAW_AMBUSH_CONFIG = {
  tickOrder: AMBUSH_TICK_ORDER,
  saveSchemaVersion: 3,

  debug: {
    enabled: IS_DEV_BUILD,
    allowRewardsOnForcedAmbush: false,
  },

  errorIsolation: {
    stageCooldownSec: 5.0,
  },

  rngSeeds: {
    director: 0x5242_4131,
    agents: 0x5242_4132,
    weapons: 0x5242_4133,
    police: 0x5242_4134,
    telemetry: 0x5242_4135,
  },

  clock: {
    maxDtSec: 0.1,
    fixedStepSec: 1 / 60,
    nightStartHour: 19.0,
    nightEndHour: 6.0,
    defaultHour: 15.5,
  },

  map: {
    settlementExclusionRadiusM: 300,
    hubExclusionRadiusM: 300,
    checkpointExclusionRadiusM: 300,
    airstripExclusionRadiusM: 300,
    garageExclusionRadiusM: 300,
    ruralRoadDetectionPaddingM: 8,
    minCorridorWidthM: 7.5,
    trunkSignalRangeM: 520,
    settlementSignalRangeM: 480,
    mountainAttenuationFactor: 0.45,
    hubLocations: [
      { id: 'capitalSpawn', x: -3.5, z: 378 },
      { id: 'capitalRoundabout', x: 0, z: 260 },
      { id: 'roadblockDefault', x: 0, z: 15 },
      { id: 'fishingVillage', x: 118, z: 42 },
    ],
    airstripLocations: [
      { id: 'chisambaAirstrip', x: 0, z: -480 },
      { id: 'lakeshoreStrip', x: 122, z: -195 },
      { id: 'highlandStrip', x: -148, z: -175 },
    ],
  },

  director: {
    minSpawnAheadM: 115,
    maxSpawnAheadM: 205,
    probeStepM: 25,
    minPlayerSpeedKmh: 12,
    offFrustumDotMax: 0.72,
    minTriggerDistanceM: 180,
    triggerCooldownSec: 38,
    perBandCooldownSec: 28,
    baseTriggerChancePerSec: 0.22,
    nightTriggerMultiplier: 1.55,
    maxWarningSec: 2.2,
    warningRevealDistM: 185,
    maxAmbushDurationSec: 85,
    escapeClearDistanceM: 260,
    resolutionGraceSec: 4.0,
    postAmbushCooldownSec: 22,
    maxActiveSquadSize: 3,
    defaultSquadSize: 3,
    minPlayerHealthToTrigger: 28,
    maxBanditTopSpeedBoost: 0.15,
  },

  banditPool: {
    maxPoolSize: 3,
    projectilePoolSize: 24,
  },

  agents: {
    baseChaseSpeedKmh: 92,
    blockerOffsetLateralM: 3.1,
    escapeGapMinWidthM: 4.6,
    chaserFollowDistM: 18,
    flankerLateralM: 5.2,
    shooterOptimalRangeM: 48,
    agentTurnRateRadPerSec: 2.6,
    agentAccelKmhPerSec: 34,
    ramKnockSpeedDropRatio: 0.2,
    despawnFarM: 520,
  },

  weapons: {
    fireIntervalSec: 1.35,
    telegraphDurationSec: 0.55,
    projectileSpeedMs: 78,
    projectileMaxLifeSec: 1.9,
    maxEffectiveRangeM: 115,
    evasionHighSpeedKmh: 86,
    highSpeedMissChance: 0.48,
    baseHitSpreadM: 1.35,
    subsystemWeights: {
      wheel: 0.42,
      window: 0.24,
      engine: 0.2,
      fuel: 0.14,
    },
  },

  damage: {
    wheelDamagePerHitPct: 36,
    windowDamagePerHitPct: 28,
    engineDamagePerHitPct: 22,
    fuelLeakTriggerThresholdPct: 72,
    fuelLeakDrainPerSecPct: 1.15,
    fuelFloorPct: 22,
    puncturedWheelThresholdPct: 45,
    blownWheelThresholdPct: 15,
    topSpeedFloorKmh: 84,
    minEngineMultAtZero: 0.76,
    minGripMultAtAllBlown: 0.54,
    steeringPullPerFrontDeltaRad: 0.28,
    steeringAssistPullScale: 0.35,
    windowCrackStages: [80, 50, 20] as const,
  },

  hijack: {
    stallSpeedKmh: 12,
    threatRadiusM: 14,
    gracePeriodSec: 2.5,
    fillRatePerSec: 24,
    decayRatePerSec: 18,
    meterMax: 100,
    recoveryRespawnAheadM: 120,
    recoveryFineMk: 450,
  },

  police: {
    minEtaSec: 30,
    maxEtaSec: 120,
    baseEtaSec: 46,
    etaPerMissingSignalBarSec: 14,
    maxZeroSignalAttempts: 3,
    lockoutDurationSec: 20,
    cleanSlateCooldownSec: 600,
    fullWaiverRatio: 1.0,
    partialWaiverRatio: 0.5,
    falseReportPenaltyMultiplier: 2,
    falseReportBaseFineMk: 400,
    minResolutionPursuitSuppressSec: 20,
  },

  ledger: {
    maxBalanceMk: 1_000_000_000,
    minBalanceMk: 0,
    maxAuditEntries: 200,
    defaultTrafficFineMk: 500,
  },

  telemetry: {
    maxRecentEvents: 24,
  },

  ui: {
    minTouchTargetPx: 48,
    tutorialAutoDismissSec: 9.0,
  },
} as const;

export const AMBUSH_CONFIG = deepFreeze(RAW_AMBUSH_CONFIG);
export type AmbushConfig = typeof AMBUSH_CONFIG;
