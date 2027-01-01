import {
  AccessibilitySettings,
  AssistSettings,
  CampaignEndingId,
  CareerLevelId,
  CosmeticLoadout,
  DailyChallengeRecord,
  GarageUpgradesState,
  GhostSample,
  HudAnchorPosition,
  HudElementId,
  HudLayoutPreferences,
  LevelMedalRecord,
  LifetimeStats,
  MidRunCheckpoint,
  PersistedAmbushSaveState,
  PersistentProgress,
  RadioTrackId,
  StoryChoiceId,
} from '../types/game';
import {
  ACHIEVEMENTS,
  COLLECTIBLES,
  DEFAULT_COSMETICS,
  DEFAULT_UPGRADES,
  PLAYER_CARS,
  STARTER_UNLOCKED_CARS,
} from './progressionData';
import { RADIO_TRACKS } from './radioData';
import { DEFAULT_GAMEPAD_BINDINGS, DEFAULT_KEY_BINDINGS } from './gameConfig';
import { AMBUSH_CONFIG } from './ambush/ambushConfig';

export const SAVE_VERSION = AMBUSH_CONFIG.saveSchemaVersion;
export const SAVE_KEY_V2 = 'zero40_save_v2';
export const LEGACY_PROGRESS_KEY = 'malawi_pursuit_progress_v2';
export const LEGACY_CLAIMED_KEY = 'malawi_pursuit_claimed_runs_v1';
export const LEGACY_ASSISTS_KEY = 'zero40_assists_v1';
export const CORRUPT_BACKUP_KEY = 'zero40_corrupt_backup_v1';

function finiteRange(value: unknown, fallback: number, min: number, max: number): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.max(min, Math.min(max, value))
    : fallback;
}

function finiteWhole(value: unknown, fallback: number, min: number, max: number): number {
  return Math.round(finiteRange(value, fallback, min, max));
}

function recordOf(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export interface OfflineLeaderboardEntry {
  id: string;
  labelEn: string;
  level: CareerLevelId | 'daily';
  timeSec: number;
  score: number;
  clean: boolean;
  recordedAt: string;
}

export interface Zero40SaveV2 {
  version: number;
  progress: PersistentProgress;
  assists: AssistSettings;
  accessibility: AccessibilitySettings;
  upgrades: GarageUpgradesState;
  cosmetics: CosmeticLoadout;
  achievements: Record<string, { progress: number; unlocked: boolean; unlockedAt?: number }>;
  collectibles: string[];
  levelMedals: Record<CareerLevelId, LevelMedalRecord>;
  levelNoPursuitCleared: Record<CareerLevelId, boolean>;
  storyChoices: Partial<Record<CareerLevelId, StoryChoiceId>>;
  endingsEarned: CampaignEndingId[];
  stats: LifetimeStats;
  claimedRunIds: string[];
  ftueCompleted: boolean;
  radioTrack: RadioTrackId;
  dynamicRadio: boolean;
  hardModeUnlocked: boolean;
  dailyChallenge: DailyChallengeRecord | null;
  weeklyChallenge: DailyChallengeRecord | null;
  personalBestGhosts: Partial<Record<CareerLevelId, GhostSample[]>>;
  offlineLeaderboard: OfflineLeaderboardEntry[];
  midRunCheckpoint: MidRunCheckpoint | null;
  notoriety: number;
  shownHints: string[];
  flipSidesUnlocked: boolean;
  ambushState?: PersistedAmbushSaveState;
  ridgeClearance?: RidgeClearanceSaveData;
}

export interface RidgeClearanceSaveData {
  completed: boolean;
  replayCount: number;
  bestOutcome: 'clean_clear' | 'partial' | 'abort' | 'fail' | 'friendly_fire_fail' | null;
  scarredInterceptorUnlocked: boolean;
  declinedCount: number;
  cooldownUntilMs: number;
  autoExtract: boolean;
  difficulty: 'easy' | 'normal' | 'hard';
  evidenceFragments: number;
}

export function createDefaultRidgeClearanceSave(): RidgeClearanceSaveData {
  return {
    completed: false,
    replayCount: 0,
    bestOutcome: null,
    scarredInterceptorUnlocked: false,
    declinedCount: 0,
    cooldownUntilMs: 0,
    autoExtract: false,
    difficulty: 'normal',
    evidenceFragments: 0,
  };
}

export function sanitizeRidgeClearanceSave(raw: unknown): RidgeClearanceSaveData {
  const def = createDefaultRidgeClearanceSave();
  const obj = recordOf(raw);
  if (Object.keys(obj).length === 0) return def;
  const bo = String(obj.bestOutcome ?? '');
  const bestOutcome: RidgeClearanceSaveData['bestOutcome'] =
    bo === 'clean_clear' ||
    bo === 'partial' ||
    bo === 'abort' ||
    bo === 'fail' ||
    bo === 'friendly_fire_fail'
      ? bo
      : null;
  const diff = String(obj.difficulty ?? 'normal');
  const difficulty: RidgeClearanceSaveData['difficulty'] =
    diff === 'easy' || diff === 'hard' ? diff : 'normal';
  return {
    completed: obj.completed === true,
    replayCount: finiteWhole(obj.replayCount, 0, 0, 10_000),
    bestOutcome,
    scarredInterceptorUnlocked: obj.scarredInterceptorUnlocked === true,
    declinedCount: finiteWhole(obj.declinedCount, 0, 0, 10_000),
    cooldownUntilMs: finiteWhole(obj.cooldownUntilMs, 0, 0, 9_999_999_999_999),
    autoExtract: obj.autoExtract === true,
    difficulty,
    evidenceFragments: finiteWhole(obj.evidenceFragments, 0, 0, 999),
  };
}

export function createDefaultAmbushState(): PersistedAmbushSaveState {
  return {
    schemaVersion: SAVE_VERSION,
    phase: 'IDLE',
    lastOutcome: 'NONE',
    damage: {
      wheelsPct: [100, 100, 100, 100],
      windowsPct: 100,
      enginePct: 100,
      fuelPct: 100,
      fuelLeaking: false,
    },
    police: {
      zeroSignalAttempts: 0,
      lockoutRemainingSec: 0,
      cleanSlateCooldownSec: 0,
      lastWaiverTier: null,
    },
    ledger: {
      outstandingMk: 0,
      totalRecordedMk: 0,
      totalWaivedMk: 0,
      totalPaidMk: 0,
      nextEntryId: 1,
      auditLog: [],
    },
    directorCooldowns: {
      lastTriggerSec: -99999,
      hasTriggeredOnce: false,
      corridors: {},
    },
    counters: {
      triggers: 0,
      escapes: 0,
      policeRescues: 0,
      hijacks: 0,
      falseReports: 0,
      fullWaivers: 0,
      partialWaivers: 0,
      shotsFired: 0,
      subsystemHits: 0,
    },
  };
}

export function sanitizeAmbushState(raw: unknown): PersistedAmbushSaveState {
  const def = createDefaultAmbushState();
  const obj = recordOf(raw);
  if (Object.keys(obj).length === 0) return def;

  const rawPhase = String(obj.phase ?? 'IDLE');
  const midAmbushSaved = rawPhase === 'WARNING' || rawPhase === 'AMBUSH';
  const phase: PersistedAmbushSaveState['phase'] = midAmbushSaved
    ? 'COOLDOWN'
    : rawPhase === 'RESOLUTION' || rawPhase === 'COOLDOWN'
      ? (rawPhase as PersistedAmbushSaveState['phase'])
      : 'IDLE';

  const rawOutcome = String(obj.lastOutcome ?? 'NONE');
  const lastOutcome: PersistedAmbushSaveState['lastOutcome'] = midAmbushSaved
    ? 'ABORTED'
    : rawOutcome === 'ESCAPED' ||
        rawOutcome === 'POLICE_RESCUED' ||
        rawOutcome === 'HIJACKED' ||
        rawOutcome === 'ABORTED'
      ? (rawOutcome as PersistedAmbushSaveState['lastOutcome'])
      : 'NONE';

  const dmgRaw = recordOf(obj.damage);
  const rawWheels = Array.isArray(dmgRaw.wheelsPct) ? dmgRaw.wheelsPct : [100, 100, 100, 100];
  const wheelsPct: [number, number, number, number] = [
    finiteRange(rawWheels[0], 100, 0, 100),
    finiteRange(rawWheels[1], 100, 0, 100),
    finiteRange(rawWheels[2], 100, 0, 100),
    finiteRange(rawWheels[3], 100, 0, 100),
  ];

  const polRaw = recordOf(obj.police);
  const ledRaw = recordOf(obj.ledger);
  const maxMk = AMBUSH_CONFIG.ledger.maxBalanceMk;
  const rawAudit = Array.isArray(ledRaw.auditLog) ? ledRaw.auditLog : [];
  const auditLog = rawAudit
    .slice(-AMBUSH_CONFIG.ledger.maxAuditEntries)
    .filter((e) => e && typeof e === 'object')
    .map((e, idx) => {
      const item = recordOf(e);
      const act = String(item.action ?? 'SYNC');
      const validAction =
        act === 'RECORD' || act === 'WAIVE_FULL' || act === 'WAIVE_PARTIAL' || act === 'PAY' || act === 'SYNC'
          ? act
          : 'SYNC';
      const deltaNum = typeof item.deltaMk === 'number' && Number.isFinite(item.deltaMk) ? Math.round(item.deltaMk) : 0;
      return {
        id: finiteWhole(item.id, idx + 1, 1, 1_000_000_000),
        action: validAction as PersistedAmbushSaveState['ledger']['auditLog'][number]['action'],
        reason: typeof item.reason === 'string' ? item.reason.slice(0, 120) : 'Sync',
        deltaMk: Math.max(-maxMk, Math.min(maxMk, deltaNum)),
        balanceAfterMk: finiteWhole(item.balanceAfterMk, 0, 0, maxMk),
        timestampSec: finiteRange(item.timestampSec, 0, 0, 100_000_000),
      };
    });

  const cdRaw = recordOf(obj.directorCooldowns);
  const rawCorridors = recordOf(cdRaw.corridors);
  const corridors: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawCorridors)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      corridors[k] = v;
    }
  }

  const cntRaw = recordOf(obj.counters);

  return {
    schemaVersion: SAVE_VERSION,
    phase,
    lastOutcome,
    damage: {
      wheelsPct,
      windowsPct: finiteRange(dmgRaw.windowsPct, 100, 0, 100),
      enginePct: finiteRange(dmgRaw.enginePct, 100, 0, 100),
      fuelPct: finiteRange(dmgRaw.fuelPct, 100, AMBUSH_CONFIG.damage.fuelFloorPct, 100),
      fuelLeaking: dmgRaw.fuelLeaking === true,
    },
    police: {
      zeroSignalAttempts: finiteWhole(polRaw.zeroSignalAttempts, 0, 0, 10),
      lockoutRemainingSec: finiteWhole(polRaw.lockoutRemainingSec, 0, 0, 600),
      cleanSlateCooldownSec: finiteWhole(polRaw.cleanSlateCooldownSec, 0, 0, 3600),
      lastWaiverTier:
        polRaw.lastWaiverTier === 'FULL' || polRaw.lastWaiverTier === 'PARTIAL'
          ? polRaw.lastWaiverTier
          : null,
    },
    ledger: {
      outstandingMk: finiteWhole(ledRaw.outstandingMk, 0, 0, maxMk),
      totalRecordedMk: finiteWhole(ledRaw.totalRecordedMk, 0, 0, maxMk),
      totalWaivedMk: finiteWhole(ledRaw.totalWaivedMk, 0, 0, maxMk),
      totalPaidMk: finiteWhole(ledRaw.totalPaidMk, 0, 0, maxMk),
      nextEntryId: finiteWhole(ledRaw.nextEntryId, 1, 1, 1_000_000_000),
      auditLog,
    },
    directorCooldowns: {
      lastTriggerSec:
        typeof cdRaw.lastTriggerSec === 'number' && Number.isFinite(cdRaw.lastTriggerSec)
          ? cdRaw.lastTriggerSec
          : -99999,
      hasTriggeredOnce: cdRaw.hasTriggeredOnce === true,
      corridors,
    },
    counters: {
      triggers: finiteWhole(cntRaw.triggers, 0, 0, 1_000_000),
      escapes: finiteWhole(cntRaw.escapes, 0, 0, 1_000_000),
      policeRescues: finiteWhole(cntRaw.policeRescues, 0, 0, 1_000_000),
      hijacks: finiteWhole(cntRaw.hijacks, 0, 0, 1_000_000),
      falseReports: finiteWhole(cntRaw.falseReports, 0, 0, 1_000_000),
      fullWaivers: finiteWhole(cntRaw.fullWaivers, 0, 0, 1_000_000),
      partialWaivers: finiteWhole(cntRaw.partialWaivers, 0, 0, 1_000_000),
      shotsFired: finiteWhole(cntRaw.shotsFired, 0, 0, 10_000_000),
      subsystemHits: finiteWhole(cntRaw.subsystemHits, 0, 0, 10_000_000),
    },
  };
}

export const DEFAULT_ASSISTS: AssistSettings = {
  steeringAssist: false,
  autoBrake: false,
  slowerHazards: false,
  extraGroundTime: false,
  reducedMotion: false,
};

export const VALID_HUD_ANCHORS: readonly HudAnchorPosition[] = [
  'top-left',
  'top-center',
  'top-right',
  'bottom-left',
  'bottom-center',
  'bottom-right',
];

export const DEFAULT_HUD_LAYOUT: HudLayoutPreferences = {
  speedometer: { position: 'bottom-right', scale: 1, offsetX: 0, offsetY: 0 },
  minimap: { position: 'bottom-left', scale: 1, offsetX: 0, offsetY: 0 },
  pursuitBar: { position: 'top-center', scale: 1, offsetX: 0, offsetY: 0 },
};

export function createDefaultHudLayout(): HudLayoutPreferences {
  return {
    speedometer: { ...DEFAULT_HUD_LAYOUT.speedometer },
    minimap: { ...DEFAULT_HUD_LAYOUT.minimap },
    pursuitBar: { ...DEFAULT_HUD_LAYOUT.pursuitBar },
  };
}

export function sanitizeHudLayout(raw: unknown): HudLayoutPreferences {
  const src = recordOf(raw);
  const out = createDefaultHudLayout();
  for (const id of ['speedometer', 'minimap', 'pursuitBar'] as HudElementId[]) {
    const def = DEFAULT_HUD_LAYOUT[id];
    const item = recordOf(src[id]);
    const rawPos = String(item.position ?? def.position) as HudAnchorPosition;
    const position = VALID_HUD_ANCHORS.includes(rawPos) ? rawPos : def.position;
    out[id] = {
      position,
      scale: Number(finiteRange(item.scale, def.scale, 0.7, 1.4).toFixed(2)),
      offsetX: finiteWhole(item.offsetX, def.offsetX, -160, 160),
      offsetY: finiteWhole(item.offsetY, def.offsetY, -160, 160),
    };
  }
  return out;
}

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  colorBlindMode: 'off',
  controlScale: 1,
  controlOpacity: 0.9,
  leftHandedTouch: false,
  oneThumbTouch: false,
  textScale: 'normal',
  shakeScale: 1,
  hintsDisabled: false,
  subtitlesEnabled: true,
  reducedShake: false,
  muteSafeCues: true,
  hapticIntensity: 1,
  analogDrivingSteer: false,
  showFlightInstruments: false,
  hudLayout: createDefaultHudLayout(),
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
  cameraMode: 'chase',
  cockpitHorizonLock: false,
  cockpitHeadBob: true,
  cockpitVignette: true,
};

export const DEFAULT_PROGRESS: PersistentProgress = {
  cash: 25000,
  flightLicenseUnlocked: false,
  completedRuns: {
    trafficStop: false,
    plateAlert: false,
    airEscape: false,
    legalProgression: false,
    marketMorning: false,
    hillStart: false,
    firstCatch: false,
    roadToRunway: false,
  },
  completedLevels: { 1: false, 2: false, 3: false, 4: false, 5: false },
  airEscapeCount: 0,
  totalJobsCompleted: 0,
  bestCleanBonus: 1.5,
};

export const DEFAULT_STATS: LifetimeStats = {
  totalDistanceKm: 0,
  totalPlayTimeSec: 0,
  topSpeedKmh: 0,
  totalRingsCollected: 0,
  bestRingCombo: 0,
  finesPaidTotal: 0,
  cleanStopsCount: 0,
  pursuitsEvadedCount: 0,
  suspectsArrestedCount: 0,
  platesConfirmedCount: 0,
  landingsCompleted: 0,
  perfectLandings: 0,
  chaptersCleanCount: 0,
  pvpWinsDriver: 0,
  pvpWinsLaw: 0,
};

export function createDefaultSaveV2(): Zero40SaveV2 {
  const achievements: Zero40SaveV2['achievements'] = {};
  for (const def of ACHIEVEMENTS) {
    achievements[def.id] = { progress: 0, unlocked: false };
  }
  return {
    version: SAVE_VERSION,
    progress: { ...DEFAULT_PROGRESS, completedRuns: { ...DEFAULT_PROGRESS.completedRuns }, completedLevels: { ...DEFAULT_PROGRESS.completedLevels! } },
    assists: { ...DEFAULT_ASSISTS },
    accessibility: {
      ...DEFAULT_ACCESSIBILITY,
      hudLayout: createDefaultHudLayout(),
      keyBindings: { ...DEFAULT_KEY_BINDINGS },
      gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
    },
    upgrades: { ...DEFAULT_UPGRADES },
    cosmetics: {
      ...DEFAULT_COSMETICS,
      unlockedLiveries: [...DEFAULT_COSMETICS.unlockedLiveries],
      unlockedPlates: [...DEFAULT_COSMETICS.unlockedPlates],
      unlockedOutfits: [...DEFAULT_COSMETICS.unlockedOutfits],
      unlockedBoostFx: [...DEFAULT_COSMETICS.unlockedBoostFx],
      unlockedCars: [...STARTER_UNLOCKED_CARS],
    },
    achievements,
    collectibles: [],
    levelMedals: {
      1: { medal: 'none', bestTimeSec: null, bestScore: 0, hardCompleted: false },
      2: { medal: 'none', bestTimeSec: null, bestScore: 0, hardCompleted: false },
      3: { medal: 'none', bestTimeSec: null, bestScore: 0, hardCompleted: false },
      4: { medal: 'none', bestTimeSec: null, bestScore: 0, hardCompleted: false },
      5: { medal: 'none', bestTimeSec: null, bestScore: 0, hardCompleted: false },
    },
    levelNoPursuitCleared: { 1: false, 2: false, 3: false, 4: false, 5: false },
    storyChoices: {},
    endingsEarned: [],
    stats: { ...DEFAULT_STATS },
    claimedRunIds: [],
    ftueCompleted: false,
    radioTrack: 'marimba_market',
    dynamicRadio: false,
    hardModeUnlocked: false,
    dailyChallenge: null,
    weeklyChallenge: null,
    personalBestGhosts: {},
    offlineLeaderboard: [],
    midRunCheckpoint: null,
    notoriety: 0,
    shownHints: [],
    flipSidesUnlocked: false,
    ambushState: createDefaultAmbushState(),
    ridgeClearance: createDefaultRidgeClearanceSave(),
  };
}

function sanitizeLoadedSave(input: Zero40SaveV2): Zero40SaveV2 {
  const base = createDefaultSaveV2();
  const progressRaw = recordOf(input.progress);
  const runsRaw = recordOf(progressRaw.completedRuns);
  const levelsRaw = recordOf(progressRaw.completedLevels);
  const completedRuns = Object.fromEntries(
    Object.keys(base.progress.completedRuns).map((key) => [key, runsRaw[key] === true]),
  ) as PersistentProgress['completedRuns'];
  const completedLevels = Object.fromEntries(
    ([1, 2, 3, 4, 5] as CareerLevelId[]).map((level) => [level, levelsRaw[level] === true]),
  ) as NonNullable<PersistentProgress['completedLevels']>;
  const progress: PersistentProgress = {
    ...base.progress,
    flightLicenseUnlocked: progressRaw.flightLicenseUnlocked === true,
    cash: finiteWhole(progressRaw.cash, DEFAULT_PROGRESS.cash, 0, 1_000_000_000),
    airEscapeCount: finiteWhole(progressRaw.airEscapeCount, 0, 0, 10_000_000),
    totalJobsCompleted: finiteWhole(progressRaw.totalJobsCompleted, 0, 0, 10_000_000),
    bestCleanBonus: finiteRange(progressRaw.bestCleanBonus, DEFAULT_PROGRESS.bestCleanBonus, 0, 10),
    completedRuns,
    completedLevels,
  };

  const upgradesRaw = recordOf(input.upgrades);
  const tyreCompound = ['allSeason', 'tarmac', 'gravel'].includes(String(upgradesRaw.tyreCompound))
    ? upgradesRaw.tyreCompound as GarageUpgradesState['tyreCompound']
    : DEFAULT_UPGRADES.tyreCompound;
  const upgrades: GarageUpgradesState = {
    speed: finiteWhole(upgradesRaw.speed, 0, 0, 5),
    grip: finiteWhole(upgradesRaw.grip, 0, 0, 5),
    stealth: finiteWhole(upgradesRaw.stealth, 0, 0, 5),
    tyreCompound,
  };

  const cosmeticsRaw = recordOf(input.cosmetics);
  const validLiveries: CosmeticLoadout['unlockedLiveries'] = ['zero40_teal', 'minibus_stripe', 'rally_ochre', 'police_990', 'directorate_stealth'];
  const validPlates: CosmeticLoadout['unlockedPlates'] = ['standard_ll', 'rally_yellow', 'diplomatic_cream', 'custom_zero40'];
  const validOutfits: CosmeticLoadout['unlockedOutfits'] = ['courier_jacket', 'mercy_overalls', 'chisamba_flight'];
  const validBoosts: CosmeticLoadout['unlockedBoostFx'] = ['amber_flame', 'cyan_plasma', 'red_earth_sparks'];
  const validCars = PLAYER_CARS.map((car) => car.id);
  const filterIds = <T extends string>(value: unknown, valid: readonly T[], fallback: readonly T[]): T[] =>
    Array.isArray(value) ? Array.from(new Set(value.filter((id): id is T => typeof id === 'string' && valid.includes(id as T)))) : [...fallback];
  const selectedCar = validCars.includes(cosmeticsRaw.carModel as typeof validCars[number])
    ? cosmeticsRaw.carModel as CosmeticLoadout['carModel']
    : DEFAULT_COSMETICS.carModel;
  const cosmetics: CosmeticLoadout = {
    ...DEFAULT_COSMETICS,
    carModel: selectedCar,
    lawVehicleChoice: cosmeticsRaw.lawVehicleChoice === 'hoverBike' ? 'hoverBike' : 'car',
    livery: validLiveries.some((id) => id === cosmeticsRaw.livery) ? cosmeticsRaw.livery as CosmeticLoadout['livery'] : DEFAULT_COSMETICS.livery,
    plateStyle: validPlates.some((id) => id === cosmeticsRaw.plateStyle) ? cosmeticsRaw.plateStyle as CosmeticLoadout['plateStyle'] : DEFAULT_COSMETICS.plateStyle,
    outfit: validOutfits.some((id) => id === cosmeticsRaw.outfit) ? cosmeticsRaw.outfit as CosmeticLoadout['outfit'] : DEFAULT_COSMETICS.outfit,
    boostFx: validBoosts.some((id) => id === cosmeticsRaw.boostFx) ? cosmeticsRaw.boostFx as CosmeticLoadout['boostFx'] : DEFAULT_COSMETICS.boostFx,
    unlockedLiveries: filterIds(cosmeticsRaw.unlockedLiveries, validLiveries, DEFAULT_COSMETICS.unlockedLiveries),
    unlockedPlates: filterIds(cosmeticsRaw.unlockedPlates, validPlates, DEFAULT_COSMETICS.unlockedPlates),
    unlockedOutfits: filterIds(cosmeticsRaw.unlockedOutfits, validOutfits, DEFAULT_COSMETICS.unlockedOutfits),
    unlockedBoostFx: filterIds(cosmeticsRaw.unlockedBoostFx, validBoosts, DEFAULT_COSMETICS.unlockedBoostFx),
    unlockedCars: Array.from(new Set([
      ...STARTER_UNLOCKED_CARS,
      ...filterIds(cosmeticsRaw.unlockedCars, validCars, STARTER_UNLOCKED_CARS),
      ...(selectedCar ? [selectedCar] : []),
    ])),
  };

  const achievementsRaw = recordOf(input.achievements);
  const achievements: Zero40SaveV2['achievements'] = {};
  for (const def of ACHIEVEMENTS) {
    const item = recordOf(achievementsRaw[def.id]);
    const progressValue = finiteWhole(item.progress, 0, 0, def.target);
    achievements[def.id] = {
      progress: progressValue,
      unlocked: item.unlocked === true || progressValue >= def.target,
      ...(typeof item.unlockedAt === 'number' && Number.isFinite(item.unlockedAt)
        ? { unlockedAt: Math.max(0, item.unlockedAt) }
        : {}),
    };
  }

  const statsRaw = recordOf(input.stats);
  const stats = Object.fromEntries(
    Object.keys(DEFAULT_STATS).map((key) => [
      key,
      finiteRange(statsRaw[key], DEFAULT_STATS[key as keyof LifetimeStats], 0, 1_000_000_000),
    ]),
  ) as unknown as LifetimeStats;

  const levelMedals = { ...base.levelMedals };
  const medalsRaw = recordOf(input.levelMedals);
  for (const level of [1, 2, 3, 4, 5] as CareerLevelId[]) {
    const item = recordOf(medalsRaw[level]);
    const medal = ['none', 'bronze', 'silver', 'gold'].includes(String(item.medal))
      ? item.medal as LevelMedalRecord['medal']
      : 'none';
    levelMedals[level] = {
      medal,
      bestTimeSec: item.bestTimeSec === null || item.bestTimeSec === undefined ? null : finiteRange(item.bestTimeSec, 0, 0, 86_400),
      bestScore: finiteWhole(item.bestScore, 0, 0, 1_000_000_000),
      hardCompleted: item.hardCompleted === true,
    };
  }

  const storyChoicesRaw = recordOf(input.storyChoices);
  const validChoices = ['help_joe', 'keep_lead', 'share_page', 'hide_page'];
  const storyChoices: Zero40SaveV2['storyChoices'] = {};
  for (const level of [1, 2, 3, 4, 5] as CareerLevelId[]) {
    const choice = storyChoicesRaw[level];
    if (validChoices.includes(String(choice))) storyChoices[level] = choice as StoryChoiceId;
  }

  const sanitizeChallenge = (value: unknown): DailyChallengeRecord | null => {
    if (value === null || value === undefined) return null;
    const item = recordOf(value);
    if (typeof item.dateKey !== 'string' || typeof item.challengeId !== 'string') return null;
    return {
      dateKey: item.dateKey.slice(0, 16),
      challengeId: item.challengeId.slice(0, 80),
      completed: item.completed === true,
      bestTimeSec: item.bestTimeSec === null || item.bestTimeSec === undefined
        ? null
        : finiteRange(item.bestTimeSec, 0, 0, 86_400),
    };
  };

  const checkpointRaw = recordOf(input.midRunCheckpoint);
  const checkpointLevel = finiteWhole(checkpointRaw.level, 1, 1, 5) as CareerLevelId;
  const checkpointKind = ['route', 'flightStart', 'postLandingStop'].includes(String(checkpointRaw.checkpointKind))
    ? checkpointRaw.checkpointKind as MidRunCheckpoint['checkpointKind']
    : 'route';
  const checkpointChoicesRaw = recordOf(checkpointRaw.storyChoices);
  const checkpointChoices: MidRunCheckpoint['storyChoices'] = {};
  for (const level of [1, 2, 3, 4, 5] as CareerLevelId[]) {
    const choice = checkpointChoicesRaw[level];
    if (validChoices.includes(String(choice))) checkpointChoices[level] = choice as StoryChoiceId;
  }
  const midRunCheckpoint: MidRunCheckpoint | null = input.midRunCheckpoint && typeof input.midRunCheckpoint === 'object'
    ? {
        ...(input.midRunCheckpoint as MidRunCheckpoint),
        level: checkpointLevel,
        hardMode: checkpointRaw.hardMode === true,
        labelEn: typeof checkpointRaw.labelEn === 'string' ? checkpointRaw.labelEn.slice(0, 100) : '',
        labelNy: typeof checkpointRaw.labelNy === 'string' ? checkpointRaw.labelNy.slice(0, 100) : '',
        x: finiteRange(checkpointRaw.x, 0, -10000, 10000),
        y: finiteRange(checkpointRaw.y, 0, -100, 5000),
        z: finiteRange(checkpointRaw.z, 0, -10000, 10000),
        heading: finiteRange(checkpointRaw.heading, 0, -Math.PI * 100, Math.PI * 100),
        cashAtSave: finiteWhole(checkpointRaw.cashAtSave, 0, 0, 1_000_000_000),
        ringPoints: finiteWhole(checkpointRaw.ringPoints, 0, 0, 1_000_000_000),
        health: checkpointRaw.health === undefined ? undefined : finiteRange(checkpointRaw.health, 100, 0, 100),
        elapsedSec: checkpointRaw.elapsedSec === undefined ? undefined : finiteRange(checkpointRaw.elapsedSec, 0, 0, 86_400),
        uniqueRings: Array.isArray(checkpointRaw.uniqueRings)
          ? checkpointRaw.uniqueRings.filter((id): id is string => typeof id === 'string' && id.length <= 100).slice(0, 500)
          : [],
        storyChoices: checkpointChoices,
        savedAt: finiteRange(checkpointRaw.savedAt, 0, 0, 9_999_999_999_999),
        checkpointKind,
        selectedLandingSite: checkpointRaw.selectedLandingSite === 'highland' ? 'highland' : 'lakeside',
      }
    : null;

  const ghostRaw = recordOf(input.personalBestGhosts);
  const personalBestGhosts: Zero40SaveV2['personalBestGhosts'] = {};
  for (const level of [1, 2, 3, 4, 5] as CareerLevelId[]) {
    const samples = ghostRaw[level];
    if (Array.isArray(samples)) {
      personalBestGhosts[level] = samples.slice(0, 5000).filter((sample): sample is GhostSample => {
        const item = recordOf(sample);
        return ['t', 'x', 'y', 'z', 'h'].every((key) => typeof item[key] === 'number' && Number.isFinite(item[key]));
      }).map((sample) => ({
        t: finiteRange(sample.t, 0, 0, 86_400),
        x: finiteRange(sample.x, 0, -10000, 10000),
        y: finiteRange(sample.y, 0, -100, 5000),
        z: finiteRange(sample.z, 0, -10000, 10000),
        h: finiteRange(sample.h, 0, -Math.PI * 100, Math.PI * 100),
      }));
    }
  }

  return {
    ...input,
    version: SAVE_VERSION,
    progress,
    assists: Object.fromEntries(Object.keys(DEFAULT_ASSISTS).map((key) => [key, recordOf(input.assists)[key] === true])) as unknown as AssistSettings,
    accessibility: {
      ...DEFAULT_ACCESSIBILITY,
      ...input.accessibility,
      controlScale: finiteRange(recordOf(input.accessibility).controlScale, 1, 0.5, 2),
      controlOpacity: finiteRange(recordOf(input.accessibility).controlOpacity, 0.9, 0.1, 1),
      shakeScale: finiteRange(recordOf(input.accessibility).shakeScale, 1, 0, 2),
      hapticIntensity: finiteRange(recordOf(input.accessibility).hapticIntensity, 1, 0, 1),
      hudLayout: sanitizeHudLayout(recordOf(input.accessibility).hudLayout),
      keyBindings: { ...DEFAULT_KEY_BINDINGS, ...recordOf(recordOf(input.accessibility).keyBindings) },
      gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS, ...recordOf(recordOf(input.accessibility).gamepadBindings) },
    },
    upgrades,
    cosmetics,
    achievements,
    collectibles: Array.isArray(input.collectibles)
      ? Array.from(new Set(input.collectibles.filter((id) => typeof id === 'string' && COLLECTIBLES.some((item) => item.id === id))))
      : [],
    levelMedals,
    levelNoPursuitCleared: Object.fromEntries(
      ([1, 2, 3, 4, 5] as CareerLevelId[]).map((level) => [level, recordOf(input.levelNoPursuitCleared)[level] === true]),
    ) as Zero40SaveV2['levelNoPursuitCleared'],
    storyChoices,
    endingsEarned: Array.isArray(input.endingsEarned)
      ? Array.from(new Set(input.endingsEarned.filter((ending): ending is CampaignEndingId =>
          ['cleanEscape', 'narrowEscape', 'theOpenRoad'].includes(String(ending)),
        )))
      : [],
    stats,
    claimedRunIds: Array.isArray(input.claimedRunIds)
      ? input.claimedRunIds.filter((id): id is string => typeof id === 'string' && id.length <= 128).slice(-40)
      : [],
    personalBestGhosts,
    dailyChallenge: sanitizeChallenge(input.dailyChallenge),
    weeklyChallenge: sanitizeChallenge(input.weeklyChallenge),
    midRunCheckpoint,
    offlineLeaderboard: Array.isArray(input.offlineLeaderboard)
      ? input.offlineLeaderboard.slice(0, 20).filter((entry) => {
          const item = recordOf(entry);
          return typeof item.id === 'string' && typeof item.labelEn === 'string' &&
            (item.level === 'daily' || [1, 2, 3, 4, 5].includes(item.level as number)) &&
            typeof item.recordedAt === 'string';
        }).map((entry) => ({
          ...entry,
          timeSec: finiteRange(entry.timeSec, 0, 0, 86_400),
          score: finiteWhole(entry.score, 0, 0, 1_000_000_000),
          clean: entry.clean === true,
        }))
      : [],
    notoriety: finiteRange(input.notoriety, 0, 0, 100),
    shownHints: Array.isArray(input.shownHints)
      ? Array.from(new Set(input.shownHints.filter((hint): hint is string => typeof hint === 'string' && hint.length <= 100))).slice(0, 500)
      : [],
    flipSidesUnlocked: input.flipSidesUnlocked === true || completedLevels[2] || completedLevels[3] || completedLevels[4] || completedLevels[5],
    ambushState: sanitizeAmbushState(input.ambushState),
    ridgeClearance: sanitizeRidgeClearanceSave(input.ridgeClearance),
  };
}

export function migrateRawSave(
  rawV2: string | null,
  legacyProgressRaw: string | null,
  legacyAssistsRaw: string | null,
  legacyClaimedRaw: string | null,
): { save: Zero40SaveV2; recoveredFromCorruption: boolean; migratedFromV1: boolean } {
  const base = createDefaultSaveV2();

  if (rawV2) {
    try {
      const parsed = JSON.parse(rawV2) as Partial<Zero40SaveV2>;
      if (!parsed || typeof parsed !== 'object' || typeof parsed.version !== 'number') {
        throw new Error('Malformed v2 save envelope');
      }
      const merged: Zero40SaveV2 = {
        ...base,
        ...parsed,
        version: SAVE_VERSION,
        progress: {
          ...base.progress,
          ...(parsed.progress || {}),
          completedRuns: {
            ...base.progress.completedRuns,
            ...(parsed.progress?.completedRuns || {}),
          },
          completedLevels: {
            ...base.progress.completedLevels!,
            ...(parsed.progress?.completedLevels || {}),
          },
        },
        assists: { ...base.assists, ...(parsed.assists || {}) },
        accessibility: {
          ...base.accessibility,
          ...(parsed.accessibility || {}),
          hudLayout: sanitizeHudLayout(parsed.accessibility?.hudLayout),
          keyBindings: { ...DEFAULT_KEY_BINDINGS, ...(parsed.accessibility?.keyBindings || {}) },
          gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS, ...(parsed.accessibility?.gamepadBindings || {}) },
        },
        upgrades: (() => {
          const rawU = (parsed.upgrades || {}) as Partial<GarageUpgradesState>;
          const speed =
            typeof rawU.speed === 'number'
              ? Math.max(0, Math.min(5, rawU.speed))
              : Math.min(5, Math.round(((rawU.engine ?? 0) + (rawU.boost ?? 0)) * 0.85));
          const grip =
            typeof rawU.grip === 'number'
              ? Math.max(0, Math.min(5, rawU.grip))
              : Math.min(5, Math.round(((rawU.tyres ?? 0) + (rawU.brakes ?? 0) + (rawU.suspension ?? 0)) * 0.6));
          const stealth =
            typeof rawU.stealth === 'number'
              ? Math.max(0, Math.min(5, rawU.stealth))
              : Math.min(5, Math.round((rawU.aircraftAssist ?? 0) * 1.5));
          return {
            speed,
            grip,
            stealth,
            tyreCompound: rawU.tyreCompound ?? base.upgrades.tyreCompound,
          };
        })(),
        cosmetics: {
          ...base.cosmetics,
          ...(parsed.cosmetics || {}),
          carModel: PLAYER_CARS.some((c) => c.id === parsed.cosmetics?.carModel)
            ? parsed.cosmetics!.carModel
            : base.cosmetics.carModel,
          lawVehicleChoice:
            parsed.cosmetics?.lawVehicleChoice === 'hoverBike' ? 'hoverBike' : 'car',
          unlockedLiveries: Array.isArray(parsed.cosmetics?.unlockedLiveries)
            ? parsed.cosmetics.unlockedLiveries
            : base.cosmetics.unlockedLiveries,
          unlockedPlates: Array.isArray(parsed.cosmetics?.unlockedPlates)
            ? parsed.cosmetics.unlockedPlates
            : base.cosmetics.unlockedPlates,
          unlockedOutfits: Array.isArray(parsed.cosmetics?.unlockedOutfits)
            ? parsed.cosmetics.unlockedOutfits
            : base.cosmetics.unlockedOutfits,
          unlockedBoostFx: Array.isArray(parsed.cosmetics?.unlockedBoostFx)
            ? parsed.cosmetics.unlockedBoostFx
            : base.cosmetics.unlockedBoostFx,
          unlockedCars: Array.from(
            new Set([
              ...STARTER_UNLOCKED_CARS,
              ...(Array.isArray(parsed.cosmetics?.unlockedCars) ? parsed.cosmetics.unlockedCars : []),
              ...(PLAYER_CARS.some((c) => c.id === parsed.cosmetics?.carModel)
                ? [parsed.cosmetics!.carModel!]
                : []),
            ]),
          ),
        },
        achievements: { ...base.achievements, ...(parsed.achievements || {}) },
        collectibles: Array.isArray(parsed.collectibles) ? parsed.collectibles : [],
        levelMedals: { ...base.levelMedals, ...(parsed.levelMedals || {}) },
        levelNoPursuitCleared: { ...base.levelNoPursuitCleared, ...(parsed.levelNoPursuitCleared || {}) },
        storyChoices: { ...(parsed.storyChoices || {}) },
        endingsEarned: Array.isArray(parsed.endingsEarned) ? parsed.endingsEarned : [],
        stats: { ...base.stats, ...(parsed.stats || {}) },
        claimedRunIds: Array.isArray(parsed.claimedRunIds) ? parsed.claimedRunIds.slice(-40) : [],
        personalBestGhosts: parsed.personalBestGhosts || {},
        offlineLeaderboard: Array.isArray(parsed.offlineLeaderboard) ? parsed.offlineLeaderboard.slice(0, 20) : [],
        midRunCheckpoint: parsed.midRunCheckpoint
          ? {
              ...parsed.midRunCheckpoint,
              checkpointKind:
                parsed.midRunCheckpoint.checkpointKind === 'flightStart' ||
                parsed.midRunCheckpoint.checkpointKind === 'postLandingStop' ||
                parsed.midRunCheckpoint.checkpointKind === 'route'
                  ? parsed.midRunCheckpoint.checkpointKind
                  : 'route',
              uniqueRings: Array.isArray(parsed.midRunCheckpoint.uniqueRings)
                ? parsed.midRunCheckpoint.uniqueRings
                : [],
              storyChoices: parsed.midRunCheckpoint.storyChoices || {},
            }
          : null,
        notoriety: typeof parsed.notoriety === 'number' && Number.isFinite(parsed.notoriety) ? Math.max(0, parsed.notoriety) : 0,
        shownHints: Array.isArray(parsed.shownHints) ? parsed.shownHints : [],
        flipSidesUnlocked: Boolean(
          parsed.flipSidesUnlocked ||
            parsed.progress?.completedLevels?.[2] ||
            parsed.progress?.completedLevels?.[3] ||
            parsed.progress?.completedLevels?.[4] ||
            parsed.progress?.completedLevels?.[5],
        ),
        ambushState: sanitizeAmbushState(parsed.ambushState),
        ridgeClearance: sanitizeRidgeClearanceSave(parsed.ridgeClearance),
      };
      // Ensure finite numbers for cash and stats
      if (!Number.isFinite(merged.progress.cash) || merged.progress.cash < 0) {
        merged.progress.cash = DEFAULT_PROGRESS.cash;
      }
      if (!RADIO_TRACKS.some((t) => t.id === merged.radioTrack)) {
        merged.radioTrack = base.radioTrack;
      }
      merged.dynamicRadio = Boolean(parsed.dynamicRadio);
      return { save: sanitizeLoadedSave(merged), recoveredFromCorruption: false, migratedFromV1: false };
    } catch {
      return { save: base, recoveredFromCorruption: true, migratedFromV1: false };
    }
  }

  let migratedFromV1 = false;
  if (legacyProgressRaw) {
    try {
      const parsedP = JSON.parse(legacyProgressRaw) as Partial<PersistentProgress>;
      base.progress = {
        ...base.progress,
        ...parsedP,
        completedRuns: { ...base.progress.completedRuns, ...(parsedP.completedRuns || {}) },
        completedLevels: { ...base.progress.completedLevels!, ...(parsedP.completedLevels || {}) },
      };
      migratedFromV1 = true;
    } catch {
      // ignore corrupted legacy entry
    }
  }
  if (legacyAssistsRaw) {
    try {
      base.assists = { ...base.assists, ...(JSON.parse(legacyAssistsRaw) as Partial<AssistSettings>) };
      migratedFromV1 = true;
    } catch {
      // ignore
    }
  }
  if (legacyClaimedRaw) {
    try {
      const arr = JSON.parse(legacyClaimedRaw);
      if (Array.isArray(arr)) base.claimedRunIds = arr.slice(-40);
      migratedFromV1 = true;
    } catch {
      // ignore
    }
  }

  // Backfill achievement states from migrated v1 progress
  if (migratedFromV1 && base.progress.completedLevels) {
    if (base.progress.completedLevels[1]) base.achievements.ach_ch1_clear = { progress: 1, unlocked: true };
    if (base.progress.completedLevels[2]) base.achievements.ach_ch2_clear = { progress: 1, unlocked: true };
    if (base.progress.completedLevels[3]) base.achievements.ach_ch3_clear = { progress: 1, unlocked: true };
    if (base.progress.completedLevels[4]) base.achievements.ach_ch4_clear = { progress: 1, unlocked: true };
    if (base.progress.completedLevels[5]) base.achievements.ach_ch5_clear = { progress: 1, unlocked: true };
    if (base.progress.flightLicenseUnlocked) base.achievements.ach_flight_license = { progress: 1, unlocked: true };
  }

  return { save: sanitizeLoadedSave(base), recoveredFromCorruption: false, migratedFromV1 };
}

export function loadSaveFromStorage(): { save: Zero40SaveV2; recovered: boolean } {
  if (typeof localStorage === 'undefined') {
    return { save: createDefaultSaveV2(), recovered: false };
  }
  const rawV2 = localStorage.getItem(SAVE_KEY_V2);
  const res = migrateRawSave(
    rawV2,
    localStorage.getItem(LEGACY_PROGRESS_KEY),
    localStorage.getItem(LEGACY_ASSISTS_KEY),
    localStorage.getItem(LEGACY_CLAIMED_KEY),
  );
  if (res.recoveredFromCorruption && rawV2) {
    try {
      localStorage.setItem(CORRUPT_BACKUP_KEY, rawV2.slice(0, 8192));
    } catch {
      // ignore
    }
  }
  if (res.migratedFromV1 || res.recoveredFromCorruption) {
    persistSaveToStorage(res.save);
  }
  return { save: res.save, recovered: res.recoveredFromCorruption };
}

export function persistSaveToStorage(save: Zero40SaveV2): void {
  if (typeof localStorage === 'undefined') return;
  try {
    const safeSave = sanitizeLoadedSave(save);
    localStorage.setItem(SAVE_KEY_V2, JSON.stringify(safeSave));
    // Mirror legacy keys cleanly so existing quick scripts remain compatible
    localStorage.setItem(LEGACY_PROGRESS_KEY, JSON.stringify(safeSave.progress));
    localStorage.setItem(LEGACY_ASSISTS_KEY, JSON.stringify(safeSave.assists));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function resetSaveInStorage(): Zero40SaveV2 {
  const fresh = createDefaultSaveV2();
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem(SAVE_KEY_V2);
      localStorage.removeItem(LEGACY_PROGRESS_KEY);
      localStorage.removeItem(LEGACY_CLAIMED_KEY);
    } catch {
      // ignore
    }
    persistSaveToStorage(fresh);
  }
  return fresh;
}

export function advanceAchievement(
  save: Zero40SaveV2,
  achievementId: string,
  value: number,
  mode: 'setMax' | 'increment' = 'setMax',
): { save: Zero40SaveV2; newlyUnlocked: string[]; rewardCash: number } {
  const def = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!def) return { save, newlyUnlocked: [], rewardCash: 0 };

  if (!Number.isFinite(value)) return { save, newlyUnlocked: [], rewardCash: 0 };
  const stored = save.achievements[achievementId] || { progress: 0, unlocked: false };
  const cur = {
    ...stored,
    progress: finiteRange(stored.progress, 0, 0, def.target),
  };
  const safeValue = finiteRange(value, 0, 0, 1_000_000_000);
  const nextVal =
    mode === 'increment' ? cur.progress + safeValue : Math.max(cur.progress, safeValue);
  const clamped = Math.min(def.target, Math.max(0, nextVal));
  const nowUnlocked = cur.unlocked || clamped >= def.target;
  const justUnlocked = !cur.unlocked && nowUnlocked;

  const nextAchievements = {
    ...save.achievements,
    [achievementId]: {
      progress: clamped,
      unlocked: nowUnlocked,
      unlockedAt: justUnlocked ? Date.now() : cur.unlockedAt,
    },
  };
  const rewardCash = justUnlocked ? def.rewardMk : 0;
  return {
    save: {
      ...save,
      achievements: nextAchievements,
      progress: rewardCash
        ? { ...save.progress, cash: save.progress.cash + rewardCash }
        : save.progress,
    },
    newlyUnlocked: justUnlocked ? [achievementId] : [],
    rewardCash,
  };
}

export function buildShareableStatsSummary(save: Zero40SaveV2): string {
  const unlockedCount = Object.values(save.achievements).filter((a) => a.unlocked).length;
  const golds = Object.values(save.levelMedals).filter((m) => m.medal === 'gold').length;
  return [
    'ZERO40: MALAWI PURSUIT — COURIER DOSSIER',
    `Callsign: Tadala Mwale (LL 402 MW)`,
    `Balance: MK ${save.progress.cash.toLocaleString()} | Air Escapes: ${save.progress.airEscapeCount}`,
    `Medals: ${golds}/5 Gold | Achievements: ${unlockedCount}/${ACHIEVEMENTS.length} | Collectibles: ${save.collectibles.length}/18`,
    `Distance: ${save.stats.totalDistanceKm.toFixed(1)} km | Top Speed: ${Math.round(save.stats.topSpeedKmh)} km/h | Best Ring Combo: ${save.stats.bestRingCombo}x`,
    `Clean Stops: ${save.stats.cleanStopsCount} | Pursuits Evaded: ${save.stats.pursuitsEvadedCount}`,
  ].join('\n');
}
