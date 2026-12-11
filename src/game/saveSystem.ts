import {
  AccessibilitySettings,
  AssistSettings,
  CampaignEndingId,
  CareerLevelId,
  CosmeticLoadout,
  DailyChallengeRecord,
  GarageUpgradesState,
  GhostSample,
  LevelMedalRecord,
  LifetimeStats,
  MidRunCheckpoint,
  PersistentProgress,
  RadioTrackId,
  StoryChoiceId,
} from '../types/game';
import {
  ACHIEVEMENTS,
  DEFAULT_COSMETICS,
  DEFAULT_UPGRADES,
  PLAYER_CARS,
  STARTER_UNLOCKED_CARS,
} from './progressionData';
import { RADIO_TRACKS } from './radioData';
import { DEFAULT_GAMEPAD_BINDINGS, DEFAULT_KEY_BINDINGS } from './gameConfig';

export const SAVE_VERSION = 2;
export const SAVE_KEY_V2 = 'zero40_save_v2';
export const LEGACY_PROGRESS_KEY = 'malawi_pursuit_progress_v2';
export const LEGACY_CLAIMED_KEY = 'malawi_pursuit_claimed_runs_v1';
export const LEGACY_ASSISTS_KEY = 'zero40_assists_v1';
export const CORRUPT_BACKUP_KEY = 'zero40_corrupt_backup_v1';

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
}

export const DEFAULT_ASSISTS: AssistSettings = {
  steeringAssist: false,
  autoBrake: false,
  slowerHazards: false,
  extraGroundTime: false,
  reducedMotion: false,
};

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
  analogDrivingSteer: false,
  showFlightInstruments: false,
  keyBindings: { ...DEFAULT_KEY_BINDINGS },
  gamepadBindings: { ...DEFAULT_GAMEPAD_BINDINGS },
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
    accessibility: { ...DEFAULT_ACCESSIBILITY },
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
      };
      // Ensure finite numbers for cash and stats
      if (!Number.isFinite(merged.progress.cash) || merged.progress.cash < 0) {
        merged.progress.cash = DEFAULT_PROGRESS.cash;
      }
      if (!RADIO_TRACKS.some((t) => t.id === merged.radioTrack)) {
        merged.radioTrack = base.radioTrack;
      }
      merged.dynamicRadio = Boolean(parsed.dynamicRadio);
      return { save: merged, recoveredFromCorruption: false, migratedFromV1: false };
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

  return { save: base, recoveredFromCorruption: false, migratedFromV1 };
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
    localStorage.setItem(SAVE_KEY_V2, JSON.stringify(save));
    // Mirror legacy keys cleanly so existing quick scripts remain compatible
    localStorage.setItem(LEGACY_PROGRESS_KEY, JSON.stringify(save.progress));
    localStorage.setItem(LEGACY_ASSISTS_KEY, JSON.stringify(save.assists));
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

  const cur = save.achievements[achievementId] || { progress: 0, unlocked: false };
  const nextVal =
    mode === 'increment' ? cur.progress + value : Math.max(cur.progress, value);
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
