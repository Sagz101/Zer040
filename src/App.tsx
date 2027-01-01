import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  AccessibilitySettings,
  AirEscapeSummary,
  AssistSettings,
  BoostFxId,
  CareerLevelId,
  CollectibleItem,
  CoopHazardCallout,
  CoopRoomState,
  CosmeticLoadout,
  DirectorateFleetId,
  DriverInteractionKind,
  FineBreakdown,
  FineResolution,
  GameMode,
  GameOverReason,
  GhostSample,
  GraphicsPreset,
  InputSource,
  LandingSiteId,
  Language,
  LawVehicleChoice,
  LiveryId,
  MedalTier,
  MidRunCheckpoint,
  OutfitId,
  PersistedAmbushSaveState,
  PersistentProgress,
  PhotoFilter,
  PlateStyleId,
  PlayerCarId,
  PlayerRole,
  PublicRoomSummary,
  QuickChatKey,
  RadioMessage,
  RadioTrackId,
  RecordedOffence,
  RunResultDetails,
  ScreenState,
  ShowcaseCameraPreset,
  ShowcaseVariant,
  StoryBeatPayload,
  StoryChoiceId,
  TargetFps,
  TelemetrySnapshot,
  TyreCompound,
  UpgradeCategory,
} from './types/game';
import { MalawiEngine } from './game/MalawiEngine';
import { CoopClient } from './net/coopClient';
import { soundEngine } from './audio/soundEngine';
import {
  advanceAchievement,
  loadSaveFromStorage,
  OfflineLeaderboardEntry,
  persistSaveToStorage,
  resetSaveInStorage,
  Zero40SaveV2,
} from './game/saveSystem';
import { CAMPAIGN_CHAPTERS, buildThreeRoleContributions, resolveCampaignEnding } from './game/storyData';
import { getZoneInfo, LANDMARKS } from './game/worldData';
import { resolveDynamicRadioTrack } from './game/radioData';
import { AMBUSH_CONFIG } from './game/ambush/ambushConfig';
import {
  ACHIEVEMENTS,
  COLLECTIBLES,
  computeMedalForRun,
  COSMETIC_BOOST_FX,
  COSMETIC_LIVERIES,
  COSMETIC_OUTFITS,
  COSMETIC_PLATES,
  GARAGE_UPGRADES,
  PLAYER_CARS,
  STARTER_UNLOCKED_CARS,
} from './game/progressionData';
import { ChallengeSpec } from './game/challengeSystem';
import { detectMobileCapability, GAME_CONFIG } from './game/gameConfig';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { CoopLobbyModal } from './components/CoopLobbyModal';
const FinePaymentModal = lazy(() =>
  import('./components/FinePaymentModal').then((m) => ({ default: m.FinePaymentModal })),
);
import { CareerFlightModal } from './components/CareerFlightModal';
import { AirRewardModal } from './components/AirRewardModal';
import { MapFleetModal } from './components/MapFleetModal';
import { PauseGameOverModal } from './components/PauseGameOverModal';
import { BeforeAfterBar } from './components/BeforeAfterBar';
import { StorySceneOverlay } from './components/StorySceneOverlay';
import { AnprScannerOverlay } from './components/AnprScannerOverlay';
const GarageModal = lazy(() =>
  import('./components/GarageModal').then((m) => ({ default: m.GarageModal })),
);
import { AchievementsStatsModal } from './components/AchievementsStatsModal';
import { GraphicsDiagnosticsSnapshot, SettingsModal } from './components/SettingsModal';
import { ChallengeLeaderboardModal } from './components/ChallengeLeaderboardModal';
import { PhotoModeBar } from './components/PhotoModeBar';
import { Police990Operations } from './components/Police990Operations';
import { LandingProcedureHUD } from './components/LandingProcedureHUD';
import { RidgeClearanceModal } from './components/RidgeClearanceModal';
import { RidgeClearanceHUD } from './components/RidgeClearanceHUD';
import {
  RidgeClearanceOutcomeSummary,
  RidgeDifficulty,
  shouldOfferRidgeClearance,
} from './game/ridgeClearance/ridgeClearanceMission';
const OnboardingModal = lazy(() =>
  import('./components/OnboardingModal').then((m) => ({ default: m.OnboardingModal })),
);
import {
  DirectionalAudioCaptions,
  LiveRegionAnnouncer,
  PortraitOrientationHint,
} from './ui/a11y';
import { OfflineBanner } from './components/OfflineBanner';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { StadiumMatchOverlay } from './components/StadiumMatchOverlay';
import { OnlineDriveBar } from './components/OnlineDriveBar';
import { loadGamerProfile, saveGamerProfile, type GamerProfile } from './game/playerProfile';
import { useDeviceProfile } from './hooks/useDeviceProfile';
import { useHaptics } from './hooks/useHaptics';
import { MobilePlayShell } from './ui/layout/MobilePlayShell';
import './styles/mobile-chrome.css';

interface RunMetricsPayload {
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
}

const MEDAL_RANK: Record<MedalTier, number> = {
  none: 0,
  bronze: 1,
  silver: 2,
  gold: 3,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MalawiEngine | null>(null);
  const coopClientRef = useRef<CoopClient | null>(null);
  const profile = useDeviceProfile();

  const [initialLoad] = useState<{ save: Zero40SaveV2; recovered: boolean }>(() => loadSaveFromStorage());
  const [save, setSave] = useState<Zero40SaveV2>(initialLoad.save);
  const [recoveredNotice, setRecoveredNotice] = useState<boolean>(initialLoad.recovered);
  const [starterHintVisible, setStarterHintVisible] = useState<boolean>(false);
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(false);
  const [minimalHud, setMinimalHud] = useState<boolean>(false);

  const progress = save.progress;
  const assistSettings = save.assists;
  const accessibility = save.accessibility;
  const claimedRunIds = save.claimedRunIds;

  const [screen, setScreen] = useState<ScreenState>('title');
  const [prevScreenBeforeModal, setPrevScreenBeforeModal] = useState<'title' | 'playing' | 'paused' | 'airReward'>('title');
  const [webglContextLost, setWebglContextLost] = useState<boolean>(false);
  const [selectedMode, setSelectedMode] = useState<GameMode>('career');
  const [selectedLevel, setSelectedLevel] = useState<CareerLevelId>(1);
  const [selectedRole, setSelectedRole] = useState<PlayerRole>('driver');
  const [selectedFleetId, setSelectedFleetId] = useState<DirectorateFleetId>('040 MG 001');
  const [hardMode, setHardMode] = useState<boolean>(false);
  const [language, setLanguage] = useState<Language>('en');
  const [muted, setMuted] = useState(false);

  const [graphicsPreset, setGraphicsPreset] = useState<GraphicsPreset>(() => detectMobileCapability().recommendedPreset);
  const [targetFps, setTargetFps] = useState<TargetFps>(() => detectMobileCapability().recommendedFps);
  const [postProcessingEnabled, setPostProcessingEnabled] = useState<boolean>(true);
  const [governorLocked, setGovernorLocked] = useState<boolean>(false);
  const [forceWebgl, setForceWebgl] = useState<boolean>(false);
  const [webgpuTrialNote, setWebgpuTrialNote] = useState<string | null>(null);
  const [touchControlsEnabled, setTouchControlsEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches ?? false;
  });
  const [touchLayoutPreview, setTouchLayoutPreview] = useState<boolean>(false);
  const [inputSource, setInputSource] = useState<InputSource>(() => {
    if (typeof window === 'undefined') return 'keyboard';
    return window.matchMedia?.('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  });
  const [diagnosticsSnapshot, setDiagnosticsSnapshot] = useState<GraphicsDiagnosticsSnapshot | null>(null);

  const [hapticsEnabled, setHapticsEnabled] = useState(true);
  const { haptic: triggerHaptic, stopHaptics: cancelHaptics } = useHaptics({
    hapticsEnabled,
    hapticIntensity: accessibility.hapticIntensity ?? 1,
    reducedMotion: assistSettings.reducedMotion,
  });
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [radio, setRadio] = useState<RadioMessage | null>(null);
  const [recentRadio, setRecentRadio] = useState<RadioMessage[]>([]);
  const [activeStoryBeat, setActiveStoryBeat] = useState<StoryBeatPayload | null>(null);
  const [activeChallenge, setActiveChallenge] = useState<ChallengeSpec | null>(null);
  const [achievementToast, setAchievementToast] = useState<{ title: string; rewardMk: number } | null>(null);
  const [photoFov, setPhotoFov] = useState<number>(54);
  const [photoFilter, setPhotoFilter] = useState<PhotoFilter>('none');

  const [fineData, setFineData] = useState<{
    offences: RecordedOffence[];
    surrendered: boolean;
    fineBreakdown?: FineBreakdown | null;
  }>({
    offences: [],
    surrendered: false,
    fineBreakdown: null,
  });
  const [airSummary, setAirSummary] = useState<AirEscapeSummary | null>(null);
  const [ridgeBriefingOpen, setRidgeBriefingOpen] = useState<boolean>(false);
  const [ridgeDebrief, setRidgeDebrief] = useState<RidgeClearanceOutcomeSummary | null>(null);
  const [gameOverReason, setGameOverReason] = useState<GameOverReason>('wrecked');
  const [runResultDetails, setRunResultDetails] = useState<RunResultDetails | null>(null);
  const [showcaseVariant, setShowcaseVariant] = useState<ShowcaseVariant>('after');
  const [showcasePreset, setShowcasePreset] = useState<ShowcaseCameraPreset>('marketWalk');

  // Online Co-op & Pursuit state
  const [coopRoom, setCoopRoom] = useState<CoopRoomState | null>(null);
  const [coopSlot, setCoopSlot] = useState<1 | 2 | 3 | null>(null);
  const [coopConnected, setCoopConnected] = useState(false);
  const [coopError, setCoopError] = useState<string | null>(null);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [gamerProfile, setGamerProfile] = useState<GamerProfile>(() => loadGamerProfile());
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const prevInsideStadiumRef = useRef(false);
  const prevStadiumPhaseRef = useRef<string | undefined>(undefined);

  const activeRunIdRef = useRef<string | null>(null);
  const handledOutcomeRunIdRef = useRef<string | null>(null);
  const fHoldTimerRef = useRef<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const latestMetricsRef = useRef<RunMetricsPayload | null>(null);

  const saveRef = useRef(save);
  saveRef.current = save;
  const claimedRunIdsRef = useRef(claimedRunIds);
  claimedRunIdsRef.current = claimedRunIds;
  const screenRef = useRef(screen);
  screenRef.current = screen;
  const progressRef = useRef(progress);
  progressRef.current = progress;
  const selectedModeRef = useRef(selectedMode);
  selectedModeRef.current = selectedMode;
  const selectedRoleRef = useRef(selectedRole);
  selectedRoleRef.current = selectedRole;
  const selectedFleetIdRef = useRef(selectedFleetId);
  selectedFleetIdRef.current = selectedFleetId;
  const selectedLevelRef = useRef(selectedLevel);
  selectedLevelRef.current = selectedLevel;
  const assistSettingsRef = useRef(assistSettings);
  assistSettingsRef.current = assistSettings;
  const hardModeRef = useRef(hardMode);
  hardModeRef.current = hardMode;
  const activeChallengeRef = useRef(activeChallenge);
  activeChallengeRef.current = activeChallenge;
  const languageRef = useRef(language);
  languageRef.current = language;
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;
  const coopRoomRef = useRef(coopRoom);
  coopRoomRef.current = coopRoom;
  const coopSlotRef = useRef(coopSlot);
  coopSlotRef.current = coopSlot;

  useEffect(() => {
    const st = telemetry?.stadium;
    if (!st) return;
    if (st.insideStadium && !prevInsideStadiumRef.current) {
      setGamerProfile((prev) => {
        const next = { ...prev, stats: { ...prev.stats, stadiumVisits: prev.stats.stadiumVisits + 1 } };
        return saveGamerProfile(next);
      });
    }
    if (st.phase === 'timeoutReady' && prevStadiumPhaseRef.current === 'searching') {
      setGamerProfile((prev) => {
        const next = { ...prev, stats: { ...prev.stats, stadiumEscapes: prev.stats.stadiumEscapes + 1 } };
        return saveGamerProfile(next);
      });
    }
    prevInsideStadiumRef.current = st.insideStadium;
    prevStadiumPhaseRef.current = st.phase;
  }, [telemetry?.stadium?.insideStadium, telemetry?.stadium?.phase]);

  const showToast = useCallback((title: string, rewardMk: number) => {
    setAchievementToast({ title, rewardMk });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setAchievementToast(null);
    }, 3800);
  }, []);

  const applyAchievementsOnSave = useCallback(
    (
      baseSave: Zero40SaveV2,
      updates: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }>,
    ): Zero40SaveV2 => {
      let cur = baseSave;
      const unlockedList: string[] = [];
      for (const u of updates) {
        const res = advanceAchievement(cur, u.id, u.value, u.mode ?? 'setMax');
        cur = res.save;
        unlockedList.push(...res.newlyUnlocked);
      }

      // Check five-gold meta-achievement automatically
      const goldCount = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter(
        (lvl) => cur.levelMedals[lvl]?.medal === 'gold',
      ).length;
      if (goldCount > 0) {
        const resGold = advanceAchievement(cur, 'ach_gold_all_5', goldCount, 'setMax');
        cur = resGold.save;
        unlockedList.push(...resGold.newlyUnlocked);
      }

      if (unlockedList.length > 0) {
        const lastDef = ACHIEVEMENTS.find((a) => a.id === unlockedList[unlockedList.length - 1]);
        if (lastDef) {
          soundEngine.playUnlockChime();
          const title = languageRef.current === 'en' ? lastDef.titleEn : lastDef.titleNy;
          showToast(
            unlockedList.length > 1 ? `${title} (+${unlockedList.length - 1} more)` : title,
            lastDef.rewardMk,
          );
        }
      }
      return cur;
    },
    [showToast],
  );

  // Persist SaveV2 + sync engine parameters
  useEffect(() => {
    persistSaveToStorage(save);
    engineRef.current?.setAssistSettings(save.assists);
    engineRef.current?.setAccessibilitySettings(save.accessibility);
    engineRef.current?.setGarageUpgrades(save.upgrades);
    engineRef.current?.setCosmeticLoadout(save.cosmetics);
    engineRef.current?.setCollectedIds(save.collectibles);
    engineRef.current?.setShownHints(save.shownHints || []);
    engineRef.current?.setRadioConfig(save.radioTrack, save.dynamicRadio);
    soundEngine.setRadioTrack(save.radioTrack);
  }, [save]);

  useEffect(() => {
    engineRef.current?.setHardMode(hardMode);
  }, [hardMode]);

  useEffect(() => {
    if (telemetry?.gamepadConnected) {
      setInputSource('gamepad');
    }
  }, [telemetry?.gamepadConnected]);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        setInputSource('touch');
        setTouchControlsEnabled(true);
      }
    };
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    if (screen !== 'accessibility') return;
    const refresh = () => {
      const diag = engineRef.current?.getGraphicsDiagnostics() || null;
      setDiagnosticsSnapshot(diag);
    };
    refresh();
    const id = window.setInterval(refresh, 400);
    return () => window.clearInterval(id);
  }, [screen]);

  const syncEngineStoryAndGhost = useCallback((s: Zero40SaveV2, lvl: CareerLevelId) => {
    const choices = Object.values(s.storyChoices).filter((c): c is StoryChoiceId => Boolean(c));
    const kTrust = s.storyChoices[3] === 'share_page' ? 1 : s.storyChoices[3] === 'hide_page' ? -1 : 0;
    const jTrust = s.storyChoices[2] === 'help_joe' ? 1 : s.storyChoices[2] === 'keep_lead' ? -1 : 0;
    engineRef.current?.setStoryChoices(choices, kTrust, jTrust);
    engineRef.current?.setPersonalBestGhost(s.personalBestGhosts[lvl] || []);
    engineRef.current?.setCollectedIds(s.collectibles);
    engineRef.current?.setGarageUpgrades(s.upgrades);
    engineRef.current?.setCosmeticLoadout(s.cosmetics);
    engineRef.current?.setAccessibilitySettings(s.accessibility);
  }, []);

  const applyServerCoopOutcome = useCallback(
    (room: CoopRoomState) => {
      const out = room.outcome;
      if (!out || handledOutcomeRunIdRef.current === out.runId) return;
      handledOutcomeRunIdRef.current = out.runId;
      engineRef.current?.setPaused(true);

      const myRole =
        telemetryRef.current?.playerRole ||
        (room.players.find((p) => p.slot === coopSlotRef.current)?.role as PlayerRole | undefined) ||
        'driver';

      if (out.status === 'victory' && room.mode === 'onlinePursuit') {
        if (out.winnerFaction === 'law') {
          if (myRole !== 'driver') {
            setSave((prev) => {
              const next: Zero40SaveV2 = {
                ...prev,
                stats: {
                  ...prev.stats,
                  pvpWinsLaw: prev.stats.pvpWinsLaw + 1,
                  suspectsArrestedCount: prev.stats.suspectsArrestedCount + 1,
                },
              };
              return applyAchievementsOnSave(next, [
                { id: 'ach_coop_win', value: 1, mode: 'setMax' },
                { id: 'ach_police_stop', value: 1, mode: 'setMax' },
                { id: 'ach_police_arrest_3', value: 1, mode: 'increment' },
              ]);
            });
          }
          const reason = out.reason || 'captured';
          setGameOverReason(reason);
          setRunResultDetails({
            reason,
            stageReached: out.stageReached,
            distanceM: out.distanceM,
            enemyHits: out.enemyHits,
            winnerFaction: 'law',
            playerRole: myRole,
            captureMethod: out.captureMethod,
            ringScore: out.driverRingScore,
            uniqueRings: out.driverUniqueRings,
            pvpHighlight: out.bestMomentSummary,
          });
          setScreen('gameOver');
          return;
        }

        if (myRole !== 'driver') {
          setGameOverReason('suspectEscaped');
          setRunResultDetails({
            reason: 'suspectEscaped',
            stageReached: out.stageReached,
            distanceM: out.distanceM,
            enemyHits: out.enemyHits,
            winnerFaction: 'driver',
            playerRole: myRole,
            ringScore: out.driverRingScore,
            uniqueRings: out.driverUniqueRings,
            pvpHighlight: out.bestMomentSummary,
          });
          setScreen('gameOver');
          return;
        }
      }

      if (out.status === 'victory') {
        if (myRole === 'driver' && room.mode === 'onlinePursuit') {
          setSave((prev) => ({
            ...prev,
            stats: { ...prev.stats, pvpWinsDriver: prev.stats.pvpWinsDriver + 1 },
          }));
        }
        setSave((prev) =>
          applyAchievementsOnSave(prev, [{ id: 'ach_coop_win', value: 1, mode: 'setMax' }]),
        );
        const myPid = coopClientRef.current?.playerId || '';
        const serverAlreadyClaimed = Boolean(out.rewardClaimedBy && out.rewardClaimedBy[myPid]);
        const localAlreadyClaimed = claimedRunIdsRef.current.includes(out.runId);
        const summary: AirEscapeSummary = out.summary || {
          baseReward: 40000,
          cleanLandingBonus: 15000,
          lowDamageBonus: 12000,
          repeatCapFactor: 1,
          totalCashReward: 67000,
          damageTaken: 0,
          runId: out.runId,
          rewardAlreadyClaimed: serverAlreadyClaimed || localAlreadyClaimed,
        };
        setAirSummary({
          ...summary,
          runId: out.runId,
          rewardAlreadyClaimed: serverAlreadyClaimed || localAlreadyClaimed,
        });
        setScreen('airReward');
      } else {
        const reason = out.reason || 'crash';
        setGameOverReason(reason);
        setRunResultDetails({
          reason,
          stageReached: out.stageReached,
          distanceM: out.distanceM,
          enemyHits: out.enemyHits,
          landingSpeedKmh: out.landingSpeedKmh,
          bothArrived: out.bothArrived,
          cargoSurvivedPct: out.cargoSurvivedPct,
          cleanDriveScore: out.cleanDriveScore,
          winnerFaction: out.winnerFaction,
          playerRole: myRole,
          captureMethod: out.captureMethod,
          ringScore: out.driverRingScore,
          uniqueRings: out.driverUniqueRings,
          pvpHighlight: out.bestMomentSummary,
        });
        setScreen('gameOver');
      }
    },
    [applyAchievementsOnSave],
  );

  // Initialize 3D engine
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new MalawiEngine(el, {
      onTelemetry: (snap) => setTelemetry(snap),
      onRadio: (msg) => {
        setRadio(msg);
        setRecentRadio((prev) => [msg, ...prev.filter((m) => m.id !== msg.id)].slice(0, 8));
      },
      onDynamicRadioStationChange: (track) => {
        setSave((prev) => (prev.radioTrack === track ? prev : { ...prev, radioTrack: track }));
      },
      onStoryTrigger: (beat) => {
        setActiveStoryBeat(beat);
        soundEngine.playStoryCueTone();
      },
      onCollectibleFound: (item: CollectibleItem) => {
        setSave((prev) => {
          if (prev.collectibles.includes(item.id)) return prev;
          const nextCols = [...prev.collectibles, item.id];
          const postcardCount = COLLECTIBLES.filter((c) => c.kind === 'postcard' && nextCols.includes(c.id)).length;
          const cassetteCount = COLLECTIBLES.filter((c) => c.kind === 'cassette' && nextCols.includes(c.id)).length;
          const badgeCount = COLLECTIBLES.filter((c) => c.kind === 'badge' && nextCols.includes(c.id)).length;

          const nextSave: Zero40SaveV2 = {
            ...prev,
            collectibles: nextCols,
          };
          const updated = applyAchievementsOnSave(nextSave, [
            { id: 'ach_postcards_all', value: postcardCount, mode: 'setMax' },
            { id: 'ach_cassettes_all', value: cassetteCount, mode: 'setMax' },
            { id: 'ach_badges_all', value: badgeCount, mode: 'setMax' },
          ]);
          soundEngine.playUnlockChime();
          const title = languageRef.current === 'en' ? item.titleEn : item.titleNy;
          showToast(item.unlockTrackId ? `${title} · Radio Track Unlocked!` : title, 0);
          return updated;
        });
      },
      onCheckpointReached: (cp: MidRunCheckpoint) => {
        setSave((prev) => ({
          ...prev,
          midRunCheckpoint: cp,
        }));
      },
      onRunMetrics: (m: RunMetricsPayload) => {
        latestMetricsRef.current = m;
        setSave((prev) => {
          const prevSnap = telemetryRef.current;
          const bestCombo = Math.max(prev.stats.bestRingCombo, prevSnap?.ringBestCombo ?? 0);
          const nextStats = {
            ...prev.stats,
            topSpeedKmh: Math.max(prev.stats.topSpeedKmh, Math.round(m.maxSpeedKmh)),
            bestRingCombo: bestCombo,
          };
          const updates: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }> = [
            { id: 'ach_speed_145', value: Math.round(m.maxSpeedKmh), mode: 'setMax' },
            { id: 'ach_rings_10', value: m.ringCount, mode: 'setMax' },
            { id: 'ach_combo_5', value: bestCombo, mode: 'setMax' },
          ];
          if (m.canopyBreakCount > 0) updates.push({ id: 'ach_canopy_hide', value: 1, mode: 'setMax' });
          if (m.spikeDodgeCount > 0) updates.push({ id: 'ach_spike_dodge', value: 1, mode: 'setMax' });
          if (m.samDodgeCount > 0) updates.push({ id: 'ach_sam_dodge', value: 1, mode: 'setMax' });
          if (m.roadblockBayCleared) {
            updates.push({ id: 'ach_roadblock_bay', value: 1, mode: 'setMax' });
            updates.push({ id: 'ach_clean_stops_5', value: 1, mode: 'increment' });
          }
          if (prevSnap?.bonusBranchUnlocked) updates.push({ id: 'ach_bonus_branch', value: 1, mode: 'setMax' });
          if (prevSnap?.rocketActive) updates.push({ id: 'ach_rocket_launch', value: 1, mode: 'setMax' });
          if (prevSnap?.flightShieldState === 'ready') updates.push({ id: 'ach_shield_flight', value: 1, mode: 'setMax' });

          return applyAchievementsOnSave({ ...prev, stats: nextStats }, updates);
        });
      },
      onCaughtOrPullOver: (offences, surrendered, fineBreakdown) => {
        setFineData({ offences, surrendered, fineBreakdown });
        if (surrendered) {
          setSave((prev) => {
            const next: Zero40SaveV2 = {
              ...prev,
              stats: { ...prev.stats, cleanStopsCount: prev.stats.cleanStopsCount + 1 },
            };
            return applyAchievementsOnSave(next, [
              { id: 'ach_first_pullover', value: 1, mode: 'setMax' },
              { id: 'ach_clean_stops_5', value: 1, mode: 'increment' },
            ]);
          });
        }
        setScreen('fine');
      },
      onAirEscapeVictory: (summary) => {
        if (coopRoomRef.current && coopRoomRef.current.phase === 'playing') {
          return;
        }
        const lvl = (summary.completedLevel ?? selectedLevelRef.current) as CareerLevelId;
        const ch = CAMPAIGN_CHAPTERS[lvl];
        const m = latestMetricsRef.current;
        const snap = telemetryRef.current;

        const elapsedSec = Math.max(1, Math.round(m?.elapsedSec ?? snap?.runElapsedSec ?? ch.parTimeSec));
        const pursuitCount = m?.pursuitCount ?? (snap && snap.pursuitLevel > 0 ? 1 : 0);
        const miniDone = m?.miniObjectivePassed ?? snap?.miniObjectiveStatus === 'done';
        const ringCount = m?.ringCount ?? snap?.uniqueRingsCollected ?? 0;
        const distKm = Math.max(0, 378 - (snap?.playerZ ?? 378)) / 1000;
        const offencesCount = snap?.offences.length ?? 0;
        summary.enemyHits ??= snap?.unshieldedAirHits ?? 0;
        summary.offenceCount ??= offencesCount;
        summary.vehicleConditionPct ??= Math.max(0, 100 - summary.damageTaken);

        const runId = summary.runId || `solo_${lvl}_${elapsedSec}`;
        const baseSave = saveRef.current;
        const isDuplicateClaim = Boolean(summary.runId && baseSave.claimedRunIds.includes(summary.runId));

        const nextNoPursuit = {
          ...baseSave.levelNoPursuitCleared,
          [lvl]: baseSave.levelNoPursuitCleared[lvl] || pursuitCount === 0,
        };
        const noPursuitFirstFourCount = ([1, 2, 3, 4] as CareerLevelId[]).filter((id) => nextNoPursuit[id]).length;
        const allFirstFourNoPursuit = noPursuitFirstFourCount === 4;
        const trust = snap?.kachingweTrust ?? (baseSave.storyChoices[3] === 'share_page' ? 1 : 0);
        const deliveredLedger = summary.evidenceVerified ?? true;
        const anyEnemyContactInFlight = Boolean(
          snap?.tookAirFireHit || summary.shieldAbsorbedAirHit || (snap?.unshieldedAirHits ?? 0) > 0,
        );
        const heavyCollisionAfterLanding = Boolean(
          snap?.heavyCollisionAfterLanding ||
            summary.heavyCollisionAfterLanding ||
            (summary.getawayCollisions ?? 0) > 0,
        );

        const computedEnding =
          lvl === 5
            ? resolveCampaignEnding({
                deliveredLedger,
                allFirstFourNoPursuit,
                sharedLedgerWithKachingwe: baseSave.storyChoices[3] === 'share_page',
                totalPursuitTriggersThisRun: pursuitCount,
                offencesCount,
                kachingweTrust: trust,
                anyEnemyContactInFlight,
                heavyCollisionAfterLanding,
              })
            : undefined;

        const roleContributions =
          lvl === 5
            ? buildThreeRoleContributions({
                deliveredLedger,
                duplicateConfirmed: snap?.duplicateConfirmed ?? true,
                witnessAuthenticated: snap?.witnessAuthenticated ?? true,
                kachingweTrust: trust,
                allFirstFourNoPursuit,
              })
            : undefined;

        const medalEarned = computeMedalForRun({
          timeSec: elapsedSec,
          parTimeSec: ch.parTimeSec,
          goldTimeSec: ch.goldTimeSec,
          offencesCount,
          damageTaken: summary.damageTaken,
          miniObjectiveDone: miniDone,
        });

        const chal = activeChallengeRef.current;
        let challengeBonus = 0;
        let challengeCleared = false;
        if (
          chal &&
          chal.level === lvl &&
          elapsedSec <= chal.targetTimeSec &&
          ringCount >= chal.minRings &&
          (!chal.requireNoPursuit || pursuitCount === 0)
        ) {
          challengeCleared = true;
          const alreadyDone =
            chal.kind === 'daily'
              ? baseSave.dailyChallenge?.dateKey === chal.dateKey && baseSave.dailyChallenge.completed
              : baseSave.weeklyChallenge?.dateKey === chal.dateKey && baseSave.weeklyChallenge.completed;
          if (!alreadyDone) challengeBonus = chal.rewardMk;
        }

        if (!isDuplicateClaim) {
          setSave((prev) => {
            if (prev.claimedRunIds.includes(runId)) return prev;

            const prevNoPursuit = {
              ...prev.levelNoPursuitCleared,
              [lvl]: prev.levelNoPursuitCleared[lvl] || pursuitCount === 0,
            };
            const firstFourCount = ([1, 2, 3, 4] as CareerLevelId[]).filter((id) => prevNoPursuit[id]).length;

            const prevMedal = prev.levelMedals[lvl] || {
              medal: 'none' as MedalTier,
              bestTimeSec: null,
              bestScore: 0,
              hardCompleted: false,
            };
            const keepMedal =
              MEDAL_RANK[medalEarned] >= MEDAL_RANK[prevMedal.medal] ? medalEarned : prevMedal.medal;
            const bestTimeSec =
              prevMedal.bestTimeSec === null ? elapsedSec : Math.min(prevMedal.bestTimeSec, elapsedSec);
            const score = Math.round(Math.max(100, (300 - elapsedSec) * 12 + ringCount * 150 + (miniDone ? 400 : 0)));
            const bestScore = Math.max(prevMedal.bestScore, score);

            const nextGhosts = { ...prev.personalBestGhosts };
            if (m?.ghostSamples && m.ghostSamples.length > 1 && (prevMedal.bestTimeSec === null || elapsedSec <= prevMedal.bestTimeSec)) {
              nextGhosts[lvl] = m.ghostSamples;
            }

            const lbEntry: OfflineLeaderboardEntry = {
              id: `run_${Date.now()}`,
              labelEn: `Ch ${lvl} · ${medalEarned.toUpperCase()}${m?.hardMode ? ' (Hard)' : ''}`,
              level: lvl,
              timeSec: elapsedSec,
              score,
              clean: offencesCount === 0 && pursuitCount === 0,
              recordedAt: new Date().toISOString().slice(0, 10),
            };
            const nextLb = [lbEntry, ...prev.offlineLeaderboard]
              .sort((a, b) => b.score - a.score || a.timeSec - b.timeSec)
              .slice(0, 15);

            let nextDaily = prev.dailyChallenge;
            let nextWeekly = prev.weeklyChallenge;
            if (chal && challengeCleared) {
              if (chal.kind === 'daily') {
                nextDaily = {
                  challengeId: chal.id,
                  dateKey: chal.dateKey,
                  completed: true,
                  bestTimeSec:
                    prev.dailyChallenge?.bestTimeSec != null
                      ? Math.min(prev.dailyChallenge.bestTimeSec, elapsedSec)
                      : elapsedSec,
                };
              } else {
                nextWeekly = {
                  challengeId: chal.id,
                  dateKey: chal.dateKey,
                  completed: true,
                  bestTimeSec:
                    prev.weeklyChallenge?.bestTimeSec != null
                      ? Math.min(prev.weeklyChallenge.bestTimeSec, elapsedSec)
                      : elapsedSec,
                };
              }
            }

            const nextEndings =
              computedEnding && !prev.endingsEarned.includes(computedEnding)
                ? [...prev.endingsEarned, computedEnding]
                : prev.endingsEarned;

            const totalDistKm = prev.stats.totalDistanceKm + distKm;
            const totalRings = prev.stats.totalRingsCollected + ringCount;
            const newCash = prev.progress.cash + summary.totalCashReward + challengeBonus;

            const nextMidCheckpoint: MidRunCheckpoint | null =
              lvl === 4
                ? {
                    level: 5,
                    hardMode: Boolean(m?.hardMode),
                    labelEn: 'Chisamba Dornier 228 Cockpit',
                    labelNy: 'Mkati mwa Dornier 228 ku Chisamba',
                    checkpointKind: 'flightStart',
                    x: LANDMARKS.dornierPad.x,
                    y: 0,
                    z: LANDMARKS.dornierPad.z,
                    heading: LANDMARKS.dornierPad.heading,
                    cashAtSave: newCash,
                    ringPoints: 0,
                    health: 100,
                    elapsedSec: 0,
                    uniqueRings: [],
                    storyChoices: prev.storyChoices,
                    hasDeliveryReceipt: true,
                    receiptSubmitted: true,
                    duplicateConfirmed: true,
                    hasLedger: true,
                    witnessRendezvousConfirmed: true,
                    savedAt: Date.now(),
                  }
                : null;

            const updatedSave: Zero40SaveV2 = {
              ...prev,
              claimedRunIds: [...prev.claimedRunIds, runId].slice(-40),
              progress: {
                ...prev.progress,
                cash: newCash,
                airEscapeCount: lvl === 5 ? prev.progress.airEscapeCount + 1 : prev.progress.airEscapeCount,
                completedRuns: {
                  ...prev.progress.completedRuns,
                  airEscape: lvl === 5 ? true : prev.progress.completedRuns.airEscape,
                  roadToRunway: lvl === 5 ? true : prev.progress.completedRuns.roadToRunway,
                },
                completedLevels: {
                  1: false,
                  2: false,
                  3: false,
                  4: false,
                  5: false,
                  ...(prev.progress.completedLevels || {}),
                  [lvl]: true,
                },
              },
              levelMedals: {
                ...prev.levelMedals,
                [lvl]: {
                  medal: keepMedal,
                  bestTimeSec,
                  bestScore,
                  hardCompleted: prevMedal.hardCompleted || Boolean(m?.hardMode),
                },
              },
              levelNoPursuitCleared: prevNoPursuit,
              endingsEarned: nextEndings,
              hardModeUnlocked: prev.hardModeUnlocked || lvl === 5,
              flipSidesUnlocked: prev.flipSidesUnlocked || lvl === 1,
              notoriety: snap?.notoriety ?? prev.notoriety,
              dailyChallenge: nextDaily,
              weeklyChallenge: nextWeekly,
              personalBestGhosts: nextGhosts,
              offlineLeaderboard: nextLb,
              midRunCheckpoint: nextMidCheckpoint,
              stats: {
                ...prev.stats,
                totalDistanceKm: totalDistKm,
                totalPlayTimeSec: prev.stats.totalPlayTimeSec + elapsedSec,
                totalRingsCollected: totalRings,
                chaptersCleanCount: prev.stats.chaptersCleanCount + (offencesCount === 0 ? 1 : 0),
                landingsCompleted: prev.stats.landingsCompleted + (lvl === 5 ? 1 : 0),
                perfectLandings:
                  prev.stats.perfectLandings + (lvl === 5 && summary.controlledTouchdownBonus ? 1 : 0),
              },
            };

            const achList: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }> = [
              { id: `ach_ch${lvl}_clear`, value: 1, mode: 'setMax' },
              { id: 'ach_rings_10', value: ringCount, mode: 'setMax' },
              { id: 'ach_rings_50', value: totalRings, mode: 'setMax' },
              { id: 'ach_distance_50km', value: Math.floor(totalDistKm), mode: 'setMax' },
              { id: 'ach_no_pursuit_lv1_4', value: firstFourCount, mode: 'setMax' },
            ];
            if (m?.hardMode) achList.push({ id: 'ach_hard_mode_1', value: 1, mode: 'setMax' });
            if (medalEarned === 'gold') achList.push({ id: 'ach_gold_medal_1', value: 1, mode: 'setMax' });
            if (lvl === 1 && miniDone) achList.push({ id: 'ach_smooth_market', value: 1, mode: 'setMax' });
            if (lvl === 5) {
              if (summary.getawayCollisions === 0) achList.push({ id: 'ach_getaway_zero_hit', value: 1, mode: 'setMax' });
              if (summary.landingSiteUsed === 'highland') achList.push({ id: 'ach_highland_escape', value: 1, mode: 'setMax' });
              if (summary.controlledTouchdownBonus && summary.controlledTouchdownBonus > 0) {
                achList.push({ id: 'ach_controlled_touchdown', value: 1, mode: 'setMax' });
              }
              if (computedEnding === 'cleanEscape') achList.push({ id: 'ach_ending_clean', value: 1, mode: 'setMax' });
              if (computedEnding === 'theOpenRoad') achList.push({ id: 'ach_ending_open_road', value: 1, mode: 'setMax' });
            }
            if (challengeCleared) achList.push({ id: 'ach_daily_clear', value: 1, mode: 'setMax' });

            return applyAchievementsOnSave(updatedSave, achList);
          });
        }

        setAirSummary({
          ...summary,
          runId,
          rewardAlreadyClaimed: isDuplicateClaim,
          medalEarned,
          runTimeSec: elapsedSec,
          miniObjectiveComplete: miniDone,
          hardMode: Boolean(m?.hardMode),
          endingId: computedEnding,
          roleContributions,
          shieldAbsorbedAirHit: anyEnemyContactInFlight,
          heavyCollisionAfterLanding,
          pursuitsTriggeredCount: pursuitCount,
          peacefulRun: pursuitCount === 0,
          notoriety: snap?.notoriety ?? baseSave.notoriety,
          kachingweTrust: trust,
          joeTrust: snap?.joeTrust ?? 0,
          totalCashReward: isDuplicateClaim ? 0 : summary.totalCashReward + challengeBonus,
        });
        setActiveChallenge(null);
        setScreen('airReward');
      },
      onJobCompleted: (job, payout, cleanBonus) => {
        setSave((prev) => {
          const next: Zero40SaveV2 = {
            ...prev,
            progress: {
              ...prev.progress,
              cash: prev.progress.cash + payout,
              totalJobsCompleted: prev.progress.totalJobsCompleted + 1,
              bestCleanBonus: Math.max(prev.progress.bestCleanBonus, cleanBonus),
              completedRuns: {
                ...prev.progress.completedRuns,
                marketMorning: prev.progress.completedRuns.marketMorning || job.id === 'mission_market_morning',
                hillStart: prev.progress.completedRuns.hillStart || job.id === 'mission_hill_start',
                firstCatch: prev.progress.completedRuns.firstCatch || job.id === 'mission_first_catch',
              },
            },
          };
          return applyAchievementsOnSave(next, [
            { id: 'ach_jobs_5', value: next.progress.totalJobsCompleted, mode: 'setMax' },
          ]);
        });
      },
      onFlightLessonComplete: (bonusCash) => {
        setSave((prev) => {
          const next: Zero40SaveV2 = {
            ...prev,
            progress: {
              ...prev.progress,
              cash: prev.progress.cash + bonusCash,
              flightLicenseUnlocked: true,
              completedRuns: {
                ...prev.progress.completedRuns,
                legalProgression: true,
                roadToRunway: true,
              },
            },
          };
          return applyAchievementsOnSave(next, [
            { id: 'ach_flight_license', value: 1, mode: 'setMax' },
          ]);
        });
      },
      onAirMissionComplete: (missionName, bonusCash) => {
        setSave((prev) => {
          const next: Zero40SaveV2 = {
            ...prev,
            progress: {
              ...prev.progress,
              cash: prev.progress.cash + bonusCash,
            },
          };
          const list: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }> = [];
          if (/gazelle/i.test(missionName)) list.push({ id: 'ach_gazelle_fly', value: 1, mode: 'setMax' });
          if (/puma/i.test(missionName)) list.push({ id: 'ach_puma_supply', value: 1, mode: 'setMax' });
          return applyAchievementsOnSave(next, list);
        });
      },
      onExtendedPlayComplete: (bonusCash) => {
        setSave((prev) => ({
          ...prev,
          progress: {
            ...prev.progress,
            cash: prev.progress.cash + bonusCash,
          },
        }));
      },
      onPlateAlertCleared: () => {
        setSave((prev) => {
          const next: Zero40SaveV2 = {
            ...prev,
            progress: {
              ...prev.progress,
              completedRuns: { ...prev.progress.completedRuns, plateAlert: true },
            },
            stats: {
              ...prev.stats,
              pursuitsEvadedCount: prev.stats.pursuitsEvadedCount + 1,
            },
          };
          return applyAchievementsOnSave(next, [
            { id: 'ach_evade_1', value: 1, mode: 'setMax' },
            { id: 'ach_evade_5', value: next.stats.pursuitsEvadedCount, mode: 'setMax' },
          ]);
        });
      },
      onGameOver: (reason, details) => {
        if (coopRoomRef.current && coopRoomRef.current.phase === 'playing') {
          return;
        }
        const m = latestMetricsRef.current;
        const snap = telemetryRef.current;
        const distKm = (details?.distanceM ?? Math.max(0, 378 - (snap?.playerZ ?? 378))) / 1000;
        const role = details?.playerRole ?? snap?.playerRole ?? selectedRoleRef.current;

        setSave((prev) => {
          const totalDistKm = prev.stats.totalDistanceKm + distKm;
          const totalTime = prev.stats.totalPlayTimeSec + Math.round(m?.elapsedSec ?? snap?.runElapsedSec ?? 0);
          const list: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }> = [
            { id: 'ach_distance_50km', value: Math.floor(totalDistKm), mode: 'setMax' },
          ];
          const extraStats = { ...prev.stats, totalDistanceKm: totalDistKm, totalPlayTimeSec: totalTime };

          if (role === 'police' && (reason === 'stoppedClean' || reason === 'captured') && details?.winnerFaction === 'law') {
            extraStats.suspectsArrestedCount += 1;
            list.push({ id: 'ach_police_stop', value: 1, mode: 'setMax' });
            list.push({ id: 'ach_police_arrest_3', value: extraStats.suspectsArrestedCount, mode: 'setMax' });
          } else if (role === 'directorate' && details?.winnerFaction === 'law') {
            extraStats.platesConfirmedCount += 1;
            list.push({ id: 'ach_dir_confirm', value: 1, mode: 'setMax' });
            list.push({ id: 'ach_dir_5', value: extraStats.platesConfirmedCount, mode: 'setMax' });
          }
          return applyAchievementsOnSave(
            {
              ...prev,
              notoriety: snap?.notoriety ?? prev.notoriety,
              stats: extraStats,
            },
            list,
          );
        });

        setGameOverReason(reason);
        setRunResultDetails(
          details
            ? {
                ...details,
                runTimeSec: Math.round(m?.elapsedSec ?? snap?.runElapsedSec ?? 0),
                miniObjectiveComplete: m?.miniObjectivePassed ?? snap?.miniObjectiveStatus === 'done',
                pursuitsTriggeredCount: m?.pursuitCount ?? (snap && snap.pursuitLevel > 0 ? 1 : 0),
                notoriety: snap?.notoriety,
                kachingweTrust: snap?.kachingweTrust,
                joeTrust: snap?.joeTrust,
              }
            : null,
        );
        setScreen('gameOver');
      },
      onCoopSyncOut: (payload) => {
        coopClientRef.current?.sendVehicleSync(payload);
      },
      onCoopOutcomeReport: (payload) => {
        coopClientRef.current?.reportOutcome(payload);
      },
      onCoopWorldEvent: (payload) => {
        coopClientRef.current?.sendWorldEvent(
          payload.kind,
          payload.x,
          payload.z,
          payload.radius,
          payload.intensity,
        );
      },
      onContextLostChange: (lost) => {
        setWebglContextLost(lost);
      },
      onTogglePause: () => {
        const cur = screenRef.current;
        if (cur === 'playing') {
          engineRef.current?.setPaused(true);
          setScreen('paused');
        } else if (cur === 'paused') {
          engineRef.current?.setPaused(false);
          setScreen('playing');
        }
      },
      onGamepadRoleAction: (action, pos) => {
        if (coopRoomRef.current?.mode !== 'onlinePursuit') return;
        if (action === 'policePullOver') {
          coopClientRef.current?.sendHazardCallout('pullOverOrder');
        } else if (action === 'directorateHandoff' && pos) {
          coopClientRef.current?.sendMapPing(pos.x, pos.z, 'plateConfirm');
          coopClientRef.current?.sendHazardCallout('plateConfirmed');
        }
      },
      onAmbushPersist: (ambushState: PersistedAmbushSaveState) => {
        setSave((prev) => ({
          ...prev,
          ambushState,
        }));
      },
      onRidgeClearanceEnd: (summary: RidgeClearanceOutcomeSummary) => {
        setRidgeDebrief(summary);
        setSave((prev) => {
          const prevRc = prev.ridgeClearance ?? {
            completed: false,
            replayCount: 0,
            bestOutcome: null,
            scarredInterceptorUnlocked: false,
            declinedCount: 0,
            cooldownUntilMs: 0,
            autoExtract: false,
            difficulty: 'normal' as const,
            evidenceFragments: 0,
          };
          const won = summary.outcome === 'clean_clear' || summary.outcome === 'partial';
          const bestOutcome =
            summary.outcome === 'clean_clear'
              ? 'clean_clear'
              : prevRc.bestOutcome === 'clean_clear'
                ? 'clean_clear'
                : won
                  ? 'partial'
                  : prevRc.bestOutcome ?? summary.outcome;
          return {
            ...prev,
            progress: {
              ...prev.progress,
              cash: Math.max(0, prev.progress.cash + summary.cashAwardMk),
            },
            ridgeClearance: {
              ...prevRc,
              completed: prevRc.completed || summary.outcome === 'clean_clear',
              replayCount: prevRc.replayCount + (won ? 1 : 0),
              bestOutcome,
              scarredInterceptorUnlocked:
                prevRc.scarredInterceptorUnlocked || summary.scarredInterceptorUnlocked,
              cooldownUntilMs:
                summary.outcome === 'abort' ? Date.now() + 120_000 : prevRc.cooldownUntilMs,
              difficulty: summary.difficulty,
              evidenceFragments: prevRc.evidenceFragments + (summary.evidenceFragment ? 1 : 0),
            },
          };
        });
      },
    });

    engineRef.current = engine;
    const initSave = saveRef.current;
    engine.setAssistSettings(initSave.assists);
    engine.setAccessibilitySettings(initSave.accessibility);
    engine.setGarageUpgrades(initSave.upgrades);
    engine.setCosmeticLoadout(initSave.cosmetics);
    engine.setCollectedIds(initSave.collectibles);
    engine.setShownHints(initSave.shownHints || []);
    engine.setRadioConfig(initSave.radioTrack, initSave.dynamicRadio);
    engine.loadAmbushSaveState(initSave.ambushState);
    soundEngine.setRadioTrack(initSave.radioTrack);

    setPostProcessingEnabled(engine.isPostProcessingEnabled());
    setGovernorLocked(engine.isGovernorLocked());
    setForceWebgl(engine.getForceWebgl());
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, [applyAchievementsOnSave, showToast]);

  // Initialize WebSocket Co-op client
  useEffect(() => {
    const client = new CoopClient({
      onConnectionChange: (conn) => setCoopConnected(conn),
      onRoomUpdate: (room, slot) => {
        setCoopRoom(room);
        setCoopSlot(slot);
        setCoopError(null);

        if (!room) {
          activeRunIdRef.current = null;
          handledOutcomeRunIdRef.current = null;
          return;
        }

        if (room.phase === 'lobby' && screenRef.current !== 'title') {
          engineRef.current?.returnToTitle();
          setScreen('coopLobby');
        } else if (room.phase === 'playing' && slot) {
          if (activeRunIdRef.current !== room.runId) {
            activeRunIdRef.current = room.runId;
            handledOutcomeRunIdRef.current = null;
            soundEngine.unlock();
            const p = progressRef.current;
            engineRef.current?.startCoopMatch(room, slot, p.cash, p.airEscapeCount);
            setScreen('playing');
          } else {
            engineRef.current?.applyCoopRoomState(room, slot);
          }
        } else if (room.phase === 'ended' && room.outcome) {
          applyServerCoopOutcome(room);
        }
      },
      onSyncTick: (room) => {
        setCoopRoom(room);
        const slot = coopSlotRef.current;
        if (room.phase === 'playing' && slot) {
          if (activeRunIdRef.current !== room.runId) {
            activeRunIdRef.current = room.runId;
            handledOutcomeRunIdRef.current = null;
            const p = progressRef.current;
            engineRef.current?.startCoopMatch(room, slot, p.cash, p.airEscapeCount);
            setScreen('playing');
          } else {
            engineRef.current?.applyCoopRoomState(room, slot);
          }
        } else if (room.phase === 'ended' && room.outcome) {
          applyServerCoopOutcome(room);
        }
      },
      onPublicRooms: (rooms) => {
        setPublicRooms(rooms);
      },
      onRewardResult: (res) => {
        const outRunId = coopRoomRef.current?.outcome?.runId;
        if (!res.ok) return;
        setSave((prev) => {
          const nextClaimed =
            outRunId && !prev.claimedRunIds.includes(outRunId)
              ? [...prev.claimedRunIds, outRunId].slice(-40)
              : prev.claimedRunIds;
          const addCash = !res.alreadyClaimed && res.totalCashReward > 0 ? res.totalCashReward : 0;
          return {
            ...prev,
            claimedRunIds: nextClaimed,
            progress: addCash
              ? {
                  ...prev.progress,
                  cash: prev.progress.cash + addCash,
                  airEscapeCount: prev.progress.airEscapeCount + 1,
                  completedRuns: { ...prev.progress.completedRuns, airEscape: true, roadToRunway: true },
                }
              : prev.progress,
          };
        });
        setAirSummary((prev) => (prev ? { ...prev, rewardAlreadyClaimed: true } : prev));
      },
      onError: (msg) => {
        setCoopError(msg);
      },
    });

    coopClientRef.current = client;
    if (client.getRoomCode()) {
      client.connect();
    }
    return () => {
      client.disconnect();
      coopClientRef.current = null;
    };
  }, [applyServerCoopOutcome]);

  const handleChangeGraphics = useCallback((preset: GraphicsPreset) => {
    setGraphicsPreset(preset);
    engineRef.current?.setGraphicsPreset(preset);
  }, []);

  const handleChangeFps = useCallback((fps: TargetFps) => {
    setTargetFps(fps);
    engineRef.current?.setTargetFps(fps);
  }, []);

  const handleTogglePostProcessing = useCallback(() => {
    setPostProcessingEnabled((prev) => {
      const next = !prev;
      engineRef.current?.setPostProcessingEnabled(next);
      return next;
    });
  }, []);

  const handleToggleGovernorLocked = useCallback(() => {
    setGovernorLocked((prev) => {
      const next = !prev;
      engineRef.current?.setGovernorLocked(next);
      return next;
    });
  }, []);

  const handleToggleForceWebgl = useCallback(() => {
    setForceWebgl((prev) => {
      const next = !prev;
      engineRef.current?.setForceWebgl(next);
      return next;
    });
  }, []);

  const handleTestWebGpu = useCallback(async () => {
    const engine = engineRef.current;
    if (!engine) return;
    setWebgpuTrialNote('Testing WebGPU...');
    const report = await engine.runWebGpuTrial();
    if (!report.webgpuSupported) {
      setWebgpuTrialNote(`WebGL2 Active · ${report.trialStatus}: ${report.notes}`);
    } else {
      setWebgpuTrialNote(
        `WebGPU trial ${report.trialInitMs ?? 0}ms / ${report.trialFrameMs ?? 0}ms · Active: ${report.adoptedBackend.toUpperCase()} (${report.notes})`,
      );
    }
  }, []);

  const handleStart = useCallback(() => {
    soundEngine.unlock();
    const s = saveRef.current;
    const p = s.progress;
    const role = selectedRoleRef.current;
    const mode =
      selectedModeRef.current === 'freeRoam'
        ? 'freeRoam'
        : role === 'driver'
          ? selectedModeRef.current
          : 'career';
    const startCash = mode === 'freeRoam' ? Math.max(p.cash, 60000) : p.cash;
    const lvl = mode === 'career' && role === 'driver' ? selectedLevelRef.current : 5;
    setActiveChallenge(null);
    setActiveStoryBeat(null);
    latestMetricsRef.current = null;
    engineRef.current?.setGraphicsPreset(graphicsPreset);
    engineRef.current?.setTargetFps(targetFps);
    engineRef.current?.setHapticsEnabled(hapticsEnabled);
    engineRef.current?.setAssistSettings(s.assists);
    engineRef.current?.setHardMode(hardModeRef.current);
    engineRef.current?.setPlayerCarModel(s.cosmetics.carModel ?? 'car_gt3');
    engineRef.current?.setLawVehicleChoice(s.cosmetics.lawVehicleChoice ?? 'car');
    syncEngineStoryAndGhost(s, lvl);
    engineRef.current?.startGame(
      mode,
      startCash,
      p.flightLicenseUnlocked,
      p.airEscapeCount,
      role,
      selectedFleetIdRef.current,
      lvl,
    );
    setRunResultDetails(null);
    if (!s.ftueCompleted) {
      setStarterHintVisible(true);
    }
    setScreen('playing');
  }, [graphicsPreset, hapticsEnabled, syncEngineStoryAndGhost, targetFps]);

  const handleLaunchChallenge = useCallback(
    (spec: ChallengeSpec) => {
      soundEngine.unlock();
      const s = saveRef.current;
      const p = s.progress;
      setSelectedMode('career');
      setSelectedRole('driver');
      setSelectedLevel(spec.level);
      setActiveChallenge(spec);
      setActiveStoryBeat(null);
      latestMetricsRef.current = null;
      engineRef.current?.setGraphicsPreset(graphicsPreset);
      engineRef.current?.setTargetFps(targetFps);
      engineRef.current?.setHapticsEnabled(hapticsEnabled);
      engineRef.current?.setAssistSettings(s.assists);
      engineRef.current?.setHardMode(hardModeRef.current);
      syncEngineStoryAndGhost(s, spec.level);
      engineRef.current?.startGame(
        'career',
        p.cash,
        p.flightLicenseUnlocked,
        p.airEscapeCount,
        'driver',
        selectedFleetIdRef.current,
        spec.level,
      );
      engineRef.current?.setAtmosphere(spec.weather, spec.timeOfDay);
      setRunResultDetails(null);
      setScreen('playing');
    },
    [graphicsPreset, hapticsEnabled, syncEngineStoryAndGhost, targetFps],
  );

  const handleResumeCheckpoint = useCallback(() => {
    const cp = saveRef.current.midRunCheckpoint;
    if (!cp) return;
    soundEngine.unlock();
    const s = saveRef.current;
    setSelectedMode('career');
    setSelectedRole('driver');
    setSelectedLevel(cp.level);
    syncEngineStoryAndGhost(s, cp.level);
    engineRef.current?.setGraphicsPreset(graphicsPreset);
    engineRef.current?.setTargetFps(targetFps);
    engineRef.current?.setHapticsEnabled(hapticsEnabled);
    engineRef.current?.setAssistSettings(s.assists);
    engineRef.current?.restoreFromCheckpoint(cp);
    setRunResultDetails(null);
    setScreen('playing');
  }, [graphicsPreset, hapticsEnabled, syncEngineStoryAndGhost, targetFps]);

  const handleRestart = useCallback(() => {
    if (coopRoomRef.current) return;
    soundEngine.unlock();
    setRunResultDetails(null);
    setActiveStoryBeat(null);
    latestMetricsRef.current = null;
    engineRef.current?.quickRestart();
    setScreen('playing');
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.setPaused(false);
    setScreen('playing');
  }, []);

  const handleBackToTitle = useCallback(() => {
    if (coopRoomRef.current) {
      coopClientRef.current?.disconnectAndClear();
    }
    activeRunIdRef.current = null;
    setActiveStoryBeat(null);
    setActiveChallenge(null);
    engineRef.current?.setPhotoMode(false);
    engineRef.current?.returnToTitle();
    setScreen('title');
  }, []);

  const openModalFrom = useCallback((modal: ScreenState, from: 'title' | 'playing' | 'paused' | 'airReward') => {
    setPrevScreenBeforeModal(from);
    if (from === 'playing') engineRef.current?.setPaused(true);
    setScreen(modal);
  }, []);

  const closeModalBack = useCallback(() => {
    soundEngine.stopRadioPreview();
    if (prevScreenBeforeModal === 'playing') engineRef.current?.setPaused(false);
    setScreen(prevScreenBeforeModal);
  }, [prevScreenBeforeModal]);

  const handleOpenPhotoMode = useCallback(() => {
    if (!engineRef.current) return;
    setPrevScreenBeforeModal(screenRef.current === 'paused' ? 'paused' : 'playing');
    engineRef.current.setPhotoMode(true, photoFilter, photoFov);
    setScreen('photoMode');
  }, [photoFilter, photoFov]);

  const handleExitPhotoMode = useCallback(() => {
    engineRef.current?.setPhotoMode(false);
    if (prevScreenBeforeModal === 'paused') {
      engineRef.current?.setPaused(true);
      setScreen('paused');
    } else {
      engineRef.current?.setPaused(false);
      setScreen('playing');
    }
  }, [prevScreenBeforeModal]);

  const handleCapturePhoto = useCallback(() => {
    const url = engineRef.current?.capturePhotoDataUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `zero40-malawi-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setSave((prev) => applyAchievementsOnSave(prev, [{ id: 'ach_photo_snap', value: 1, mode: 'setMax' }]));
    showToast('Snapshot saved as PNG', 0);
  }, [applyAchievementsOnSave, showToast]);

  const handleOpenShowcase = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.setGraphicsPreset(graphicsPreset);
    engineRef.current?.setTargetFps(targetFps);
    setShowcaseVariant('after');
    setShowcasePreset('marketWalk');
    engineRef.current?.enterShowcaseMode('after', 'marketWalk');
    setScreen('showcase');
  }, [graphicsPreset, targetFps]);

  const handleExitShowcase = useCallback(() => {
    engineRef.current?.exitShowcaseMode();
    setScreen('title');
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        setInputSource('keyboard');
      }
      if (e.repeat) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl && (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA')) return;

      const curScreen = screenRef.current;

      if (curScreen === 'title') {
        if (e.code === 'KeyM') {
          openModalFrom('mapFleet', 'title');
        }
        return;
      }

      if (e.code === 'Escape') {
        if (curScreen === 'playing') {
          engineRef.current?.setPaused(true);
          setScreen('paused');
        } else if (curScreen === 'paused' || curScreen === 'flightSchool') {
          engineRef.current?.setPaused(false);
          setScreen('playing');
        } else if (
          curScreen === 'mapFleet' ||
          curScreen === 'garage' ||
          curScreen === 'achievements' ||
          curScreen === 'accessibility' ||
          curScreen === 'challenges'
        ) {
          closeModalBack();
        } else if (curScreen === 'photoMode') {
          handleExitPhotoMode();
        } else if (curScreen === 'coopLobby' && !coopRoomRef.current) {
          setScreen('title');
        } else if (curScreen === 'showcase') {
          handleExitShowcase();
        }
        return;
      }

      if (curScreen === 'showcase') {
        if (e.code === 'KeyE') {
          engineRef.current?.exitOrEnterVehicle();
        }
        return;
      }

      if (
        e.code === 'KeyR' &&
        curScreen !== 'mapFleet' &&
        curScreen !== 'coopLobby' &&
        curScreen !== 'garage' &&
        curScreen !== 'achievements' &&
        curScreen !== 'accessibility' &&
        curScreen !== 'challenges' &&
        curScreen !== 'photoMode' &&
        !coopRoomRef.current &&
        !telemetryRef.current?.ridgeClearance?.active
      ) {
        handleRestart();
        return;
      }

      if (curScreen !== 'playing') return;

      if (e.code === 'KeyP') {
        const curRole = telemetryRef.current?.playerRole || selectedRoleRef.current;
        if (curRole === 'police') {
          const sent = engineRef.current?.triggerPolicePullOver();
          if (sent && coopRoomRef.current?.mode === 'onlinePursuit') {
            coopClientRef.current?.sendHazardCallout('pullOverOrder');
          }
        } else if (curRole === 'directorate') {
          const pos = engineRef.current?.sendPoliceHandoffPing();
          if (pos && coopRoomRef.current?.mode === 'onlinePursuit') {
            coopClientRef.current?.sendMapPing(pos.x, pos.z, 'plateConfirm');
            coopClientRef.current?.sendHazardCallout('plateConfirmed');
          }
        } else {
          engineRef.current?.triggerPullOver();
        }
      } else if (e.code === 'KeyV') {
        engineRef.current?.confirmScanPlate();
      } else if (e.code === 'KeyX') {
        engineRef.current?.dismissScanPlate();
      } else if (e.code === 'KeyE') {
        engineRef.current?.exitOrEnterVehicle();
      } else if (e.code === 'KeyF') {
        if (telemetryRef.current?.ridgeClearance?.active) return;
        const snap = telemetryRef.current;
        if (snap?.aircraftCanStartEngine) {
          engineRef.current?.startAircraftEngine();
        } else if (snap?.aircraftCanShutDown) {
          if (fHoldTimerRef.current !== null) window.clearTimeout(fHoldTimerRef.current);
          fHoldTimerRef.current = window.setTimeout(() => {
            fHoldTimerRef.current = null;
            if (telemetryRef.current?.aircraftCanShutDown) {
              engineRef.current?.shutDownAircraftEngine();
            }
          }, 680);
        }
      } else if (e.code === 'KeyG') {
        if (telemetryRef.current?.ridgeClearance?.active) return;
        engineRef.current?.tryInteractContext();
      } else if (e.code === 'KeyB') {
        if (telemetryRef.current?.ridgeClearance?.active) return;
        engineRef.current?.activateRocketFlight();
      } else if (e.code === 'KeyJ') {
        if (telemetryRef.current?.ridgeClearance?.active) return;
        engineRef.current?.startNextDrivingJob();
      } else if (e.code === 'KeyL' && !coopRoomRef.current) {
        engineRef.current?.setPaused(true);
        setScreen('flightSchool');
      } else if (e.code === 'KeyM') {
        openModalFrom('mapFleet', 'playing');
      } else if (e.code === 'KeyH') {
        setMinimalHud((prev) => !prev);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyF' && fHoldTimerRef.current !== null) {
        window.clearTimeout(fHoldTimerRef.current);
        fHoldTimerRef.current = null;
      }
    };

    const clearFHold = () => {
      if (fHoldTimerRef.current !== null) {
        window.clearTimeout(fHoldTimerRef.current);
        fHoldTimerRef.current = null;
      }
    };

    const onWindowBlur = () => {
      clearFHold();
      engineRef.current?.clearAllInputs();
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearFHold();
        engineRef.current?.clearAllInputs();
        if (screenRef.current === 'playing' && !coopRoomRef.current) {
          engineRef.current?.setPaused(true);
          setScreen('paused');
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      clearFHold();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [closeModalBack, handleExitPhotoMode, handleExitShowcase, handleRestart, handleStart, openModalFrom]);

  const handleToggleLanguage = () => setLanguage((prev) => (prev === 'en' ? 'ny' : 'en'));

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  const handleToggleHaptics = () => {
    const next = !hapticsEnabled;
    setHapticsEnabled(next);
    engineRef.current?.setHapticsEnabled(next);
    if (next) {
      triggerHaptic('ui_confirm', { force: true });
    } else {
      cancelHaptics();
    }
  };

  const handleToggleAssist = (key: keyof AssistSettings) => {
    setSave((prev) => ({
      ...prev,
      assists: { ...prev.assists, [key]: !prev.assists[key] },
    }));
  };

  const handleChangeAccessibility = (next: AccessibilitySettings) => {
    setSave((prev) => ({ ...prev, accessibility: next }));
  };

  const handleFinePaySuccess = (resolution: FineResolution) => {
    const baseCash = telemetry ? telemetry.cash : progress.cash;
    const newCash = Math.max(0, baseCash - resolution.amountPaid);
    setSave((prev) => {
      const next: Zero40SaveV2 = {
        ...prev,
        progress: {
          ...prev.progress,
          cash: newCash,
          completedRuns: { ...prev.progress.completedRuns, trafficStop: true },
        },
        stats: {
          ...prev.stats,
          finesPaidTotal: prev.stats.finesPaidTotal + resolution.amountPaid,
        },
      };
      return applyAchievementsOnSave(next, [
        { id: 'ach_fine_paid_kwacha', value: 1, mode: 'setMax' },
      ]);
    });
    engineRef.current?.resolveFineAndResume(resolution.amountPaid);
    setScreen('playing');
  };

  const handleUnlockAndFly = () => {
    const baseCash = telemetry ? telemetry.cash : progress.cash;
    const cost = progress.flightLicenseUnlocked ? 0 : 30000;
    if (!progress.flightLicenseUnlocked && baseCash < cost) return;
    const nextCash = baseCash - cost;
    const nextProgress: PersistentProgress = {
      ...progress,
      cash: nextCash,
      flightLicenseUnlocked: true,
      completedRuns: {
        ...progress.completedRuns,
        legalProgression: progress.totalJobsCompleted > 0 || progress.completedRuns.legalProgression,
      },
    };
    setSave((prev) =>
      applyAchievementsOnSave(
        { ...prev, progress: nextProgress },
        [{ id: 'ach_flight_license', value: 1, mode: 'setMax' }],
      ),
    );
    engineRef.current?.syncExternalProgress(nextCash, true, nextProgress.airEscapeCount);
    engineRef.current?.startFlightLesson();
    setScreen('playing');
  };

  const handleClaimCoopOrSoloCash = () => {
    if (coopRoom) {
      coopClientRef.current?.claimReward('cash');
      coopClientRef.current?.rematchLobby();
      setScreen('coopLobby');
      return;
    }
    engineRef.current?.resumeFromModal();
    setScreen('playing');
  };

  const handleBuyUpgrade = (category: UpgradeCategory) => {
    const spec = GARAGE_UPGRADES.find((g) => g.category === category);
    if (!spec) return;
    setSave((prev) => {
      const curTier = Number(prev.upgrades[category] ?? 0);
      if (curTier >= GAME_CONFIG.scope.maxUpgradeTier) return prev;
      const cost = spec.tierCosts[curTier];
      if (prev.progress.cash < cost) return prev;
      const nextTier = curTier + 1;
      soundEngine.playUnlockChime();
      const nextSave: Zero40SaveV2 = {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - cost },
        upgrades: { ...prev.upgrades, [category]: nextTier },
      };
      return nextTier === GAME_CONFIG.scope.maxUpgradeTier
        ? applyAchievementsOnSave(nextSave, [{ id: 'ach_upgrade_max', value: 1, mode: 'setMax' }])
        : nextSave;
    });
  };

  const handleSelectTyreCompound = (compound: TyreCompound) => {
    setSave((prev) => ({
      ...prev,
      upgrades: { ...prev.upgrades, tyreCompound: compound },
    }));
  };

  const handleSelectOrBuyLivery = (id: LiveryId) => {
    const spec = COSMETIC_LIVERIES.find((c) => c.id === id);
    if (!spec) return;
    setSave((prev) => {
      if (prev.cosmetics.unlockedLiveries.includes(id)) {
        return { ...prev, cosmetics: { ...prev.cosmetics, livery: id } };
      }
      if (prev.progress.cash < spec.costMk) return prev;
      soundEngine.playUnlockChime();
      return {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - spec.costMk },
        cosmetics: {
          ...prev.cosmetics,
          livery: id,
          unlockedLiveries: [...prev.cosmetics.unlockedLiveries, id],
        },
      };
    });
  };

  const handleSelectOrBuyPlate = (id: PlateStyleId) => {
    const spec = COSMETIC_PLATES.find((c) => c.id === id);
    if (!spec) return;
    setSave((prev) => {
      if (prev.cosmetics.unlockedPlates.includes(id)) {
        return { ...prev, cosmetics: { ...prev.cosmetics, plateStyle: id } };
      }
      if (prev.progress.cash < spec.costMk) return prev;
      soundEngine.playUnlockChime();
      return {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - spec.costMk },
        cosmetics: {
          ...prev.cosmetics,
          plateStyle: id,
          unlockedPlates: [...prev.cosmetics.unlockedPlates, id],
        },
      };
    });
  };

  const handleSelectOrBuyOutfit = (id: OutfitId) => {
    const spec = COSMETIC_OUTFITS.find((c) => c.id === id);
    if (!spec) return;
    setSave((prev) => {
      if (prev.cosmetics.unlockedOutfits.includes(id)) {
        return { ...prev, cosmetics: { ...prev.cosmetics, outfit: id } };
      }
      if (prev.progress.cash < spec.costMk) return prev;
      soundEngine.playUnlockChime();
      return {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - spec.costMk },
        cosmetics: {
          ...prev.cosmetics,
          outfit: id,
          unlockedOutfits: [...prev.cosmetics.unlockedOutfits, id],
        },
      };
    });
  };

  const handleSelectOrBuyBoostFx = (id: BoostFxId) => {
    const spec = COSMETIC_BOOST_FX.find((c) => c.id === id);
    if (!spec) return;
    setSave((prev) => {
      if (prev.cosmetics.unlockedBoostFx.includes(id)) {
        return { ...prev, cosmetics: { ...prev.cosmetics, boostFx: id } };
      }
      if (prev.progress.cash < spec.costMk) return prev;
      soundEngine.playUnlockChime();
      return {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - spec.costMk },
        cosmetics: {
          ...prev.cosmetics,
          boostFx: id,
          unlockedBoostFx: [...prev.cosmetics.unlockedBoostFx, id],
        },
      };
    });
  };

  const handleSelectCarModel = (carId: PlayerCarId) => {
    const spec = PLAYER_CARS.find((c) => c.id === carId);
    if (!spec) return;
    let didEquip = false;
    setSave((prev) => {
      const unlocked = prev.cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS;
      const alreadyOwned = unlocked.includes(carId) || spec.unlockCostMk === 0;
      if (alreadyOwned) {
        didEquip = true;
        return {
          ...prev,
          cosmetics: {
            ...prev.cosmetics,
            carModel: carId,
            unlockedCars: unlocked.includes(carId) ? unlocked : [...unlocked, carId],
          },
        };
      }
      const clearedCount = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter(
        (lvl) => prev.progress.completedLevels?.[lvl],
      ).length;
      const reqLevel = spec.unlockLevel ?? 1;
      if (clearedCount + 1 < reqLevel || prev.progress.cash < spec.unlockCostMk) {
        return prev;
      }
      didEquip = true;
      soundEngine.playUnlockChime();
      return {
        ...prev,
        progress: { ...prev.progress, cash: prev.progress.cash - spec.unlockCostMk },
        cosmetics: {
          ...prev.cosmetics,
          carModel: carId,
          unlockedCars: [...unlocked, carId],
        },
      };
    });
    if (didEquip) {
      engineRef.current?.setPlayerCarModel(carId);
    }
  };

  const handleSelectLawVehicle = (choice: LawVehicleChoice) => {
    setSave((prev) => ({
      ...prev,
      cosmetics: { ...prev.cosmetics, lawVehicleChoice: choice },
    }));
    engineRef.current?.setLawVehicleChoice(choice);
  };

  const handleSelectRadioTrack = (track: RadioTrackId) => {
    soundEngine.unlock();
    soundEngine.setRadioTrack(track);
    engineRef.current?.setRadioConfig(track, false);
    if (track === 'off') {
      soundEngine.stopRadioPreview();
    } else if (!muted && screen !== 'playing') {
      soundEngine.previewRadioTrack(track);
    }
    setSave((prev) => ({ ...prev, radioTrack: track, dynamicRadio: false }));
  };

  const handleToggleDynamicRadio = () => {
    soundEngine.unlock();
    const nextDynamic = !save.dynamicRadio;
    const zoneId = telemetry ? getZoneInfo(telemetry.playerX, telemetry.playerZ).id : 'capital';
    const nextTrack = nextDynamic ? resolveDynamicRadioTrack(zoneId) : save.radioTrack;
    soundEngine.setRadioTrack(nextTrack);
    engineRef.current?.setRadioConfig(nextTrack, nextDynamic);
    if (nextDynamic && !muted && screen !== 'playing') {
      soundEngine.previewRadioTrack(nextTrack);
    } else if (!nextDynamic) {
      soundEngine.stopRadioPreview();
    }
    setSave((prev) => ({
      ...prev,
      dynamicRadio: nextDynamic,
      radioTrack: nextDynamic ? nextTrack : prev.radioTrack,
    }));
  };

  const handleChooseStoryOption = (choiceId: StoryChoiceId) => {
    engineRef.current?.resolveStoryChoice(choiceId);
    setActiveStoryBeat(null);
    setSave((prev) => {
      const chapKey: CareerLevelId = choiceId === 'help_joe' || choiceId === 'keep_lead' ? 2 : 3;
      const nextSave: Zero40SaveV2 = {
        ...prev,
        storyChoices: { ...prev.storyChoices, [chapKey]: choiceId },
      };
      const updates: Array<{ id: string; value: number; mode?: 'setMax' | 'increment' }> = [];
      if (choiceId === 'help_joe') updates.push({ id: 'ach_help_joe', value: 1, mode: 'setMax' });
      if (choiceId === 'share_page') updates.push({ id: 'ach_trust_kachingwe', value: 1, mode: 'setMax' });
      return applyAchievementsOnSave(nextSave, updates);
    });
  };

  useEffect(() => {
    const isBlockingBeat = Boolean(
      screen === 'playing' && activeStoryBeat?.choices && activeStoryBeat.choices.length > 0,
    );
    engineRef.current?.setStoryInputLocked(isBlockingBeat);
    engineRef.current?.setActiveStoryBeat(screen === 'playing' ? activeStoryBeat : null);
  }, [screen, activeStoryBeat]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const cb = accessibility.colorBlindMode;
    document.documentElement.dataset.colorblind = cb && cb !== 'off' ? cb : 'none';
    document.documentElement.dataset.reduceMotion = assistSettings.reducedMotion ? 'true' : 'false';
  }, [accessibility.colorBlindMode, assistSettings.reducedMotion]);

  const hudVisible =
    telemetry !== null &&
    (screen === 'playing' ||
      screen === 'fine' ||
      screen === 'flightSchool' ||
      screen === 'airReward' ||
      screen === 'paused' ||
      screen === 'gameOver');

  const dismissStarterHint = useCallback(() => {
    setStarterHintVisible(false);
    setSave((prev) => (prev.ftueCompleted ? prev : { ...prev, ftueCompleted: true }));
  }, []);

  useEffect(() => {
    if (!starterHintVisible || screen !== 'playing') return;
    const timer = window.setTimeout(() => dismissStarterHint(), 12000);
    return () => window.clearTimeout(timer);
  }, [dismissStarterHint, screen, starterHintVisible]);

  useEffect(() => {
    if (starterHintVisible && screen === 'playing' && telemetry && telemetry.speedKmh > 10 && telemetry.runElapsedSec > 2) {
      dismissStarterHint();
    }
  }, [dismissStarterHint, screen, starterHintVisible, telemetry]);

  return (
    <MobilePlayShell
      profile={profile}
      language={language}
      className={accessibility.textScale === 'large' ? 'hud-scale-large' : ''}
    >
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {recoveredNotice && screen === 'title' && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-3 rounded-xl border border-amber-400/60 bg-[#261a07]/95 px-4 py-2 text-xs text-amber-200 shadow-xl">
          <span>Damaged save data detected & recovered cleanly (backup preserved).</span>
          <button
            onClick={() => setRecoveredNotice(false)}
            className="rounded bg-amber-400/20 px-2 py-0.5 font-bold text-amber-100 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {screen === 'title' && (
        <TitleScreen
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          selectedRole={selectedRole}
          onSelectRole={setSelectedRole}
          selectedFleetId={selectedFleetId}
          onSelectFleetId={setSelectedFleetId}
          selectedCarId={save.cosmetics.carModel ?? 'car_gt3'}
          onSelectCar={handleSelectCarModel}
          selectedLawVehicle={save.cosmetics.lawVehicleChoice ?? 'car'}
          onSelectLawVehicle={handleSelectLawVehicle}
          language={language}
          onToggleLanguage={handleToggleLanguage}
          progress={progress}
          save={save}
          hardMode={hardMode}
          onToggleHardMode={() => setHardMode((v) => !v)}
          onResumeCheckpoint={handleResumeCheckpoint}
          onOpenGarage={() => openModalFrom('garage', 'title')}
          onOpenAchievements={() => openModalFrom('achievements', 'title')}
          onOpenChallenges={() => openModalFrom('challenges', 'title')}
          onOpenSettings={() => openModalFrom('accessibility', 'title')}
          onOpenHowToPlay={() => {
            setOnboardingOpen(true);
          }}
          onStart={handleStart}
          onOpenCoopLobby={() => {
            setCoopError(null);
            coopClientRef.current?.connect();
            coopClientRef.current?.listPublicRooms();
            setScreen('coopLobby');
          }}
          onOpenMapFleet={() => openModalFrom('mapFleet', 'title')}
          profile={gamerProfile}
          onOpenProfile={() => setProfileModalOpen(true)}
        />
      )}

      {screen === 'showcase' && (
        <BeforeAfterBar
          variant={showcaseVariant}
          preset={showcasePreset}
          onChangeVariant={(v) => {
            setShowcaseVariant(v);
            engineRef.current?.setShowcaseVariant(v);
          }}
          onChangePreset={(p) => {
            setShowcasePreset(p);
            engineRef.current?.setShowcasePreset(p);
          }}
          onExit={handleExitShowcase}
        />
      )}

      {screen === 'coopLobby' && (
        <CoopLobbyModal
          room={coopRoom}
          mySlot={coopSlot}
          connected={coopConnected}
          errorMsg={coopError}
          language={language}
          defaultPlayerName={gamerProfile.displayName}
          publicRooms={publicRooms}
          onRefreshPublicRooms={() => coopClientRef.current?.listPublicRooms()}
          onToggleLanguage={handleToggleLanguage}
          onCreateRoom={(mode, name, isPublic) => {
            coopClientRef.current?.createRoom(mode, name, isPublic);
            window.setTimeout(() => {
              coopClientRef.current?.updateProfile(
                gamerProfile.displayName,
                gamerProfile.accentHex,
                gamerProfile.tagline,
                gamerProfile.teamSupport,
              );
            }, 350);
          }}
          onJoinRoom={(code, name) => {
            coopClientRef.current?.joinRoom(code, name);
            window.setTimeout(() => {
              coopClientRef.current?.updateProfile(
                gamerProfile.displayName,
                gamerProfile.accentHex,
                gamerProfile.tagline,
                gamerProfile.teamSupport,
              );
            }, 350);
          }}
          onSetMode={(mode) => coopClientRef.current?.setMode(mode)}
          onSelectRole={(role, fleetId) => coopClientRef.current?.selectRole(role, fleetId)}
          onSwapRoles={() => coopClientRef.current?.swapRoles()}
          onToggleReady={() => coopClientRef.current?.toggleReady()}
          onStartMatch={() => coopClientRef.current?.startMatch()}
          onLeaveRoom={() => {
            coopClientRef.current?.disconnectAndClear();
            setScreen('title');
          }}
          onClose={() => setScreen('title')}
        />
      )}

      {hudVisible && telemetry && (
        <GameHUD
          telemetry={telemetry}
          radio={radio}
          language={language}
          coopRoom={coopRoom}
          showTouchControls={touchControlsEnabled || touchLayoutPreview}
          inputSource={inputSource}
          accessibility={accessibility}
          deviceProfile={profile}
          achievementToast={achievementToast}
          onPullOver={() => engineRef.current?.triggerPullOver()}
          onPolicePullOver={() => {
            const sent = engineRef.current?.triggerPolicePullOver();
            if (sent && coopRoomRef.current?.mode === 'onlinePursuit') {
              coopClientRef.current?.sendHazardCallout('pullOverOrder');
            }
          }}
          onConfirmPlate={() => engineRef.current?.confirmScanPlate()}
          onDismissPlate={() => engineRef.current?.dismissScanPlate()}
          onHandoffPing={() => {
            const pos = engineRef.current?.sendPoliceHandoffPing();
            if (pos && coopRoomRef.current?.mode === 'onlinePursuit') {
              coopClientRef.current?.sendMapPing(pos.x, pos.z, 'plateConfirm');
              coopClientRef.current?.sendHazardCallout('plateConfirmed');
            }
          }}
          onPause={() => {
            cancelHaptics();
            engineRef.current?.setPaused(true);
            setScreen('paused');
          }}
          onExitEnter={() => engineRef.current?.exitOrEnterVehicle()}
          onInteract={() => engineRef.current?.tryInteractContext()}
          onToggleFlightAssist={() => engineRef.current?.toggleFlightAssist()}
          onToggleYawAssist={() => engineRef.current?.toggleYawAssist()}
          onToggleHoverAssist={() => engineRef.current?.toggleHoverAssist()}
          onStartEngine={() => engineRef.current?.startAircraftEngine()}
          onShutDownEngine={() => engineRef.current?.shutDownAircraftEngine()}
          onSelectLandingSite={(site: LandingSiteId) => engineRef.current?.setLandingSite(site)}
          onGoAround={() => engineRef.current?.triggerGoAround()}
          onFlightThrottle={(pct) => engineRef.current?.setFlightThrottle(pct)}
          onFlightCollective={(pct) => engineRef.current?.setFlightCollective(pct)}
          onAdjustTrim={(deltaRad, reset) => engineRef.current?.adjustPitchTrim(deltaRad, reset)}
          onTogglePumaCargo={() => engineRef.current?.togglePumaCargoLoad()}
          onClaimPilotSeat={() => {
            engineRef.current?.claimPilotSeat();
            coopClientRef.current?.claimPilotSeat();
          }}
          onSendQuickChat={(key: QuickChatKey) => coopClientRef.current?.sendQuickChat(key)}
          onSendHazardCallout={(kind: CoopHazardCallout['kind']) =>
            coopClientRef.current?.sendHazardCallout(kind)
          }
          onPingMap={(wx: number, wz: number) =>
            coopClientRef.current?.sendMapPing(
              wx,
              wz,
              telemetry.playerRole !== 'driver' && coopRoomRef.current?.mode === 'onlinePursuit'
                ? 'lastKnown'
                : 'route',
            )
          }
          onPingRingRoute={(wx: number, wz: number) =>
            coopClientRef.current?.sendMapPing(wx, wz, 'ringRoute')
          }
          onActivateRocket={() => engineRef.current?.activateRocketFlight()}
          onTouchJoystick={(nx, ny) => engineRef.current?.setTouchJoystick(nx, ny)}
          onVirtualControl={(action, active) => engineRef.current?.setVirtualControl(action, active)}
          onQuickBoardAircraft={(kind) => engineRef.current?.quickBoardAircraft(kind)}
          onToggleFlaps={() => engineRef.current?.toggleFlaps()}
          onToggleGear={() => engineRef.current?.toggleLandingGear()}
          onSwapOutfit={() => engineRef.current?.swapOutfitOnFoot()}
          onCallPolice={() => engineRef.current?.callPoliceForAmbush()}
          onToggleSeatbelt={() => engineRef.current?.toggleSeatbelt()}
          onDismissOneTimeHint={(hintId) =>
            setSave((prev) =>
              prev.shownHints.includes(hintId)
                ? prev
                : { ...prev, shownHints: [...prev.shownHints, hintId] },
            )
          }
          starterHintVisible={screen === 'playing' && starterHintVisible}
          minimalHud={minimalHud}
          onToggleMinimalHud={() => setMinimalHud((v) => !v)}
          onCycleCamera={() => engineRef.current?.cycleCameraMode()}
          onDismissStarterHint={dismissStarterHint}
        />
      )}

      {screen === 'playing' && telemetry && <LandingProcedureHUD telemetry={telemetry} language={language} />}

      {screen === 'playing' && telemetry?.playerRole === 'police' && (
        <Police990Operations
          telemetry={telemetry}
          language={language}
          onDispatch={(operationTitle, objective) => engineRef.current?.dispatchPoliceOperation(operationTitle, objective)}
          onVerifyPlate={() => {
            if (telemetry.scanTargetIsSuspect && telemetry.scanProgressPct >= 35) {
              engineRef.current?.confirmScanPlate();
            }
          }}
          onOrderStop={() => {
            const sent = engineRef.current?.triggerPolicePullOver();
            if (sent && coopRoomRef.current?.mode === 'onlinePursuit') {
              coopClientRef.current?.sendHazardCallout('pullOverOrder');
            }
          }}
          onClearObjective={() => engineRef.current?.clearPoliceObjective()}
        />
      )}

      {screen === 'playing' && !minimalHud && telemetry?.anprScanOverlay && (
        <AnprScannerOverlay payload={telemetry.anprScanOverlay} language={language} />
      )}

      {screen === 'playing' && telemetry?.ridgeClearance?.active && !ridgeDebrief && (
        <RidgeClearanceHUD
          telemetry={telemetry.ridgeClearance}
          language={language}
          onFireHellfire={() => engineRef.current?.fireRidgeHellfireAction()}
          onGunHold={(held) => engineRef.current?.setRidgeGunHeld(held)}
          onDeployFlare={() => engineRef.current?.deployRidgeFlareAction()}
          onAbort={() => engineRef.current?.abortRidgeClearance()}
        />
      )}

      {ridgeBriefingOpen && (
        <RidgeClearanceModal
          mode="briefing"
          language={language}
          debtMk={Math.max(
            40_000,
            (telemetry?.offences?.reduce((s, o) => s + o.fineAmount, 0) ?? 0) +
              (telemetry?.ambush?.ambushFineTotalMk ?? save.ambushState?.ledger?.outstandingMk ?? 0),
          )}
          defaultDifficulty={save.ridgeClearance?.difficulty ?? 'normal'}
          defaultAutoExtract={save.ridgeClearance?.autoExtract ?? false}
          alreadyCompleted={save.ridgeClearance?.completed ?? false}
          scarredInterceptorUnlocked={save.ridgeClearance?.scarredInterceptorUnlocked ?? false}
          onAccept={(difficulty: RidgeDifficulty, autoExtract: boolean) => {
            setRidgeBriefingOpen(false);
            setRidgeDebrief(null);
            setSave((prev) => ({
              ...prev,
              ridgeClearance: {
                ...(prev.ridgeClearance ?? {
                  completed: false,
                  replayCount: 0,
                  bestOutcome: null,
                  scarredInterceptorUnlocked: false,
                  declinedCount: 0,
                  cooldownUntilMs: 0,
                  autoExtract: false,
                  difficulty: 'normal',
                  evidenceFragments: 0,
                }),
                difficulty,
                autoExtract,
              },
            }));
            setScreen('playing');
            engineRef.current?.startRidgeClearance(difficulty, {
              autoExtract,
              replayCount: save.ridgeClearance?.replayCount ?? 0,
            });
          }}
          onDecline={() => {
            setRidgeBriefingOpen(false);
            setSave((prev) => ({
              ...prev,
              ridgeClearance: {
                ...(prev.ridgeClearance ?? {
                  completed: false,
                  replayCount: 0,
                  bestOutcome: null,
                  scarredInterceptorUnlocked: false,
                  declinedCount: 0,
                  cooldownUntilMs: 0,
                  autoExtract: false,
                  difficulty: 'normal',
                  evidenceFragments: 0,
                }),
                declinedCount: (prev.ridgeClearance?.declinedCount ?? 0) + 1,
              },
            }));
          }}
        />
      )}

      {ridgeDebrief && (
        <RidgeClearanceModal
          mode="debrief"
          language={language}
          summary={ridgeDebrief}
          onRetry={(difficulty) => {
            setRidgeDebrief(null);
            setScreen('playing');
            engineRef.current?.startRidgeClearance(difficulty, {
              autoExtract: save.ridgeClearance?.autoExtract ?? false,
              replayCount: save.ridgeClearance?.replayCount ?? 0,
            });
          }}
          onClose={() => {
            setRidgeDebrief(null);
            engineRef.current?.dismissRidgeClearanceDebrief();
            setScreen('playing');
          }}
        />
      )}

      {screen === 'playing' &&
        activeStoryBeat &&
        (!minimalHud || Boolean(activeStoryBeat.choices && activeStoryBeat.choices.length > 0)) && (
          <StorySceneOverlay
            beat={activeStoryBeat}
            language={language}
            subtitlesEnabled={accessibility.subtitlesEnabled}
            onChoose={handleChooseStoryOption}
            onSkip={() => setActiveStoryBeat(null)}
          />
        )}

      {screen === 'photoMode' && (
        <PhotoModeBar
          fov={photoFov}
          filter={photoFilter}
          onChangeFov={(fov) => {
            setPhotoFov(fov);
            engineRef.current?.setPhotoMode(true, photoFilter, fov);
          }}
          onChangeFilter={(filter) => {
            setPhotoFilter(filter);
            engineRef.current?.setPhotoMode(true, filter, photoFov);
          }}
          onOrbit={(dy, dp, dd) => engineRef.current?.nudgePhotoOrbit(dy, dp, dd)}
          onCapture={handleCapturePhoto}
          onExit={handleExitPhotoMode}
        />
      )}

      {screen === 'fine' && (
        <Suspense fallback={null}>
        <FinePaymentModal
          offences={fineData.offences}
          surrendered={fineData.surrendered}
          fineBreakdown={fineData.fineBreakdown}
          ambushFineTotalMk={telemetry?.ambush?.ambushFineTotalMk ?? save.ambushState?.ledger?.outstandingMk ?? 0}
          cash={telemetry ? telemetry.cash : progress.cash}
          language={language}
          onPaySuccess={handleFinePaySuccess}
          onAcceptEmergencyJob={() => {
            engineRef.current?.startEmergencyFineJob();
            setScreen('playing');
          }}
          ridgeOfferAvailable={shouldOfferRidgeClearance({
            unpaidFinesMk: fineData.offences.reduce((s, o) => s + o.fineAmount, 0),
            ambushDebtMk: telemetry?.ambush?.ambushFineTotalMk ?? save.ambushState?.ledger?.outstandingMk ?? 0,
            offenceCount: fineData.offences.length,
            cashMk: telemetry ? telemetry.cash : progress.cash,
            careerLevel: selectedLevel,
            cooldownRemainingSec: Math.max(
              0,
              ((save.ridgeClearance?.cooldownUntilMs ?? 0) - Date.now()) / 1000,
            ),
            completed: save.ridgeClearance?.completed,
          })}
          onOpenRidgeBriefing={() => {
            setScreen('playing');
            setRidgeBriefingOpen(true);
          }}
        />
        </Suspense>
      )}

      {screen === 'flightSchool' && (
        <CareerFlightModal
          progress={{
            ...progress,
            cash: telemetry ? telemetry.cash : progress.cash,
          }}
          language={language}
          onClose={prevScreenBeforeModal === 'airReward' ? () => setScreen('airReward') : handleResume}
          onUnlockAndFly={handleUnlockAndFly}
          onStartMission={(missionId) => {
            engineRef.current?.resumeFromModal();
            engineRef.current?.startMissionById(missionId);
            setScreen('playing');
          }}
        />
      )}

      {screen === 'mapFleet' && (
        <MapFleetModal
          collectiblesFound={save.collectibles}
          language={language}
          telemetry={telemetry}
          onClose={closeModalBack}
        />
      )}

      {screen === 'garage' && (
        <Suspense fallback={null}>
        <GarageModal
          cash={progress.cash}
          upgrades={save.upgrades}
          cosmetics={save.cosmetics}
          completedLevels={progress.completedLevels || { 1: false, 2: false, 3: false, 4: false, 5: false }}
          collectedIds={save.collectibles}
          radioTrack={save.radioTrack}
          dynamicRadio={save.dynamicRadio}
          language={language}
          vehicleHealthPct={telemetry?.health}
          blownWheelCount={telemetry?.blownWheelCount}
          reducedMotion={assistSettings.reducedMotion}
          inputDevice={inputSource}
          onBuyUpgrade={handleBuyUpgrade}
          onSelectTyreCompound={handleSelectTyreCompound}
          onSelectOrBuyLivery={handleSelectOrBuyLivery}
          onSelectOrBuyPlate={handleSelectOrBuyPlate}
          onSelectOrBuyOutfit={handleSelectOrBuyOutfit}
          onSelectOrBuyBoostFx={handleSelectOrBuyBoostFx}
          onSelectCarModel={handleSelectCarModel}
          onSelectLawVehicle={handleSelectLawVehicle}
          onSelectRadioTrack={handleSelectRadioTrack}
          onToggleDynamicRadio={handleToggleDynamicRadio}
          onClose={closeModalBack}
        />
        </Suspense>
      )}

      {screen === 'achievements' && (
        <AchievementsStatsModal save={save} language={language} onClose={closeModalBack} />
      )}

      {screen === 'accessibility' && (
        <SettingsModal
          language={language}
          muted={muted}
          hapticsEnabled={hapticsEnabled}
          radioTrack={save.radioTrack}
          dynamicRadio={save.dynamicRadio}
          currentZoneId={telemetry ? getZoneInfo(telemetry.playerX, telemetry.playerZ).id : 'capital'}
          currentZoneName={
            telemetry ? (language === 'en' ? telemetry.zoneNameEn : telemetry.zoneNameNy) : null
          }
          graphicsPreset={graphicsPreset}
          targetFps={targetFps}
          assistSettings={assistSettings}
          accessibility={accessibility}
          touchLayoutPreview={touchLayoutPreview}
          postProcessingEnabled={postProcessingEnabled}
          governorLocked={governorLocked}
          forceWebgl={forceWebgl}
          webgpuTrialNote={webgpuTrialNote}
          diagnostics={diagnosticsSnapshot}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onToggleHaptics={handleToggleHaptics}
          onSelectRadioTrack={handleSelectRadioTrack}
          onToggleDynamicRadio={handleToggleDynamicRadio}
          onChangeGraphics={handleChangeGraphics}
          onChangeFps={handleChangeFps}
          onToggleAssist={handleToggleAssist}
          onChangeAccessibility={handleChangeAccessibility}
          onToggleTouchLayoutPreview={() => setTouchLayoutPreview((v) => !v)}
          onTogglePostProcessing={handleTogglePostProcessing}
          onToggleGovernorLocked={handleToggleGovernorLocked}
          onToggleForceWebgl={handleToggleForceWebgl}
          onTestWebGpu={handleTestWebGpu}
          onOpenShowcase={handleOpenShowcase}
          onResetSave={() => {
            const fresh = resetSaveInStorage();
            setSave(fresh);
            engineRef.current?.setShownHints([]);
            engineRef.current?.loadAmbushSaveState(fresh.ambushState);
            setHardMode(false);
            showToast('Save Reset Complete', 0);
          }}
          ambushTelemetry={telemetry?.ambush ?? null}
          onDebugForceAmbush={AMBUSH_CONFIG.debug.enabled ? () => {
            const ok = engineRef.current?.debugForceAmbush();
            showToast(ok ? 'Rural Ambush Triggered' : 'Unable to trigger ambush', 0);
          } : undefined}
          onDebugResetAmbushCooldowns={AMBUSH_CONFIG.debug.enabled ? () => {
            engineRef.current?.debugResetAmbushCooldowns();
            showToast('Ambush & 990 Cooldowns Reset', 0);
          } : undefined}
          onDebugInjectAmbushFine={AMBUSH_CONFIG.debug.enabled ? () => {
            engineRef.current?.debugInjectAmbushFine(500);
            showToast('Injected MK 500 Citation', 0);
          } : undefined}
          onDebugSetAmbushSignalOverride={AMBUSH_CONFIG.debug.enabled ? (bars) => {
            engineRef.current?.debugSetAmbushSignalOverride(bars);
          } : undefined}
          crashTelemetry={telemetry?.crash ?? null}
          onDebugDropCar={(heightM) => {
            const ok = engineRef.current?.debugDropPlayerCar(heightM);
            if (ok) {
              setScreen('playing');
              showToast(`Drop Test (${heightM}m)`, 0);
            } else {
              showToast('Drive a car/truck first to run Drop Test', 0);
            }
          }}
          onToggleSeatbelt={() => {
            const buckled = engineRef.current?.toggleSeatbelt();
            showToast(buckled ? 'Seatbelt Buckled (40%)' : 'Seatbelt Unbuckled (75%)', 0);
          }}
          onDebugRepairCrash={() => {
            engineRef.current?.debugRepairCrashDamage();
            showToast('Vehicle & Occupant Repaired', 0);
          }}
          onClose={closeModalBack}
        />
      )}

      {screen === 'challenges' && (
        <ChallengeLeaderboardModal
          save={save}
          language={language}
          onLaunchChallenge={handleLaunchChallenge}
          onClose={closeModalBack}
        />
      )}

      {screen === 'airReward' && airSummary && (
        <AirRewardModal
          summary={airSummary}
          language={language}
          isCoopMode={Boolean(coopRoom)}
          bestMomentSummary={coopRoom?.outcome?.bestMomentSummary ?? null}
          cash={telemetry ? telemetry.cash : progress.cash}
          flightLicenseUnlocked={progress.flightLicenseUnlocked}
          onOpenGarage={!coopRoom ? () => openModalFrom('garage', 'airReward') : undefined}
          onOpenCareer={
            !coopRoom
              ? () => {
                  setPrevScreenBeforeModal('airReward');
                  setScreen('flightSchool');
                }
              : undefined
          }
          onClaimCash={handleClaimCoopOrSoloCash}
          onExtendedPlay={() => {
            engineRef.current?.startExtendedAerialPlay();
            setScreen('playing');
          }}
          onNextLevel={() => {
            const curLvl = airSummary.completedLevel ?? selectedLevel;
            const nextLvl = Math.min(5, curLvl + 1) as CareerLevelId;
            setSelectedLevel(nextLvl);
            const s = saveRef.current;
            const p = s.progress;
            syncEngineStoryAndGhost(s, nextLvl);
            engineRef.current?.setAssistSettings(s.assists);
            engineRef.current?.setHardMode(hardModeRef.current);
            engineRef.current?.startGame(
              'career',
              p.cash,
              p.flightLicenseUnlocked,
              p.airEscapeCount,
              'driver',
              selectedFleetIdRef.current,
              nextLvl,
            );
            setRunResultDetails(null);
            setScreen('playing');
          }}
          onReturnCoopLobby={() => {
            coopClientRef.current?.claimReward('cash');
            coopClientRef.current?.rematchLobby();
            setScreen('coopLobby');
          }}
        />
      )}

      {(screen === 'paused' || screen === 'gameOver') && (
        <PauseGameOverModal
          mode={screen}
          reason={gameOverReason}
          details={runResultDetails}
          telemetry={telemetry}
          currentChapter={selectedLevel}
          playerRole={telemetry?.playerRole || selectedRole}
          mySlot={coopSlot}
          language={language}
          cash={telemetry ? telemetry.cash : progress.cash}
          ringPoints={telemetry?.ringPoints ?? 0}
          weather={telemetry?.weather}
          timeOfDay={telemetry?.timeOfDay}
          isCoopMode={Boolean(coopRoom)}
          coopRoom={coopRoom}
          hasCheckpoint={Boolean(save.midRunCheckpoint)}
          muted={muted}
          progress={progress}
          collectiblesFound={save.collectibles}
          recentRadio={recentRadio}
          onToggleLanguage={handleToggleLanguage}
          onToggleMute={handleToggleMute}
          onSetWaypoint={(wp) => {
            if (wp && coopRoom) {
              coopClientRef.current?.sendMapPing(wp.x, wp.z, 'route');
            }
          }}
          onStartJob={() => engineRef.current?.startNextDrivingJob()}
          onOpenCareer={() => {
            setPrevScreenBeforeModal('paused');
            setScreen('flightSchool');
          }}
          onOpenMapFleet={() => openModalFrom('mapFleet', 'paused')}
          onOpenGarage={() => openModalFrom('garage', 'paused')}
          onCycleWeather={
            selectedMode !== 'freeRoam' ? undefined : () => engineRef.current?.cycleWeather()
          }
          onCycleWeatherEvent={
            selectedMode !== 'freeRoam' ? undefined : () => engineRef.current?.cycleWeatherEvent()
          }
          onCycleTime={
            selectedMode !== 'freeRoam' ? undefined : () => engineRef.current?.cycleTimeOfDay()
          }
          atmosphereLocked={selectedMode !== 'freeRoam'}
          onOpenPhotoMode={handleOpenPhotoMode}
          onOpenSettings={() => openModalFrom('accessibility', 'paused')}
          onResumeCheckpoint={handleResumeCheckpoint}
          onOpenRidgeBriefing={() => {
            engineRef.current?.setPaused(true);
            setRidgeBriefingOpen(true);
          }}
          onAbortRidgeClearance={() => {
            engineRef.current?.setPaused(false);
            engineRef.current?.abortRidgeClearance();
            setScreen('playing');
          }}
          onReturnCoopLobby={() => {
            coopClientRef.current?.rematchLobby();
            setScreen('coopLobby');
          }}
          onResume={handleResume}
          onRestart={handleRestart}
          onBackToTitle={handleBackToTitle}
        />
      )}

      {(webglContextLost || telemetry?.webglContextLost) && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#060a0d]/92 p-5 pointer-events-auto">
          <div className="w-full max-w-md rounded-2xl border border-amber-400/50 bg-[#0f171c] p-6 text-center shadow-2xl space-y-4">
            <h2 className="font-display text-lg font-bold text-amber-300">
              {language === 'en' ? '3D Graphics Context Paused' : 'Zithunzi za 3D Zaima Kayi'}
            </h2>
            <p className="text-xs text-stone-300 leading-relaxed">
              {language === 'en'
                ? 'Your browser paused WebGL rendering (low memory or tab switch). Restoring automatically — if the screen stays blank, reload cleanly without losing saved progress.'
                : 'Msakatuli wanu waimitsa WebGL chifukwa cha kukumbukira kochepa. Ngati sizikuyambiranso zokha, yambitsaninso tsamba popanda kutaya zosungidwa.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 px-5 py-3 min-h-[44px] font-display text-sm font-bold text-[#0c1215] cursor-pointer"
            >
              {language === 'en' ? 'Reload Viewport' : 'Yambitsaninso Tsamba'}
            </button>
          </div>
        </div>
      )}
      {onboardingOpen && (
        <Suspense fallback={null}>
        <OnboardingModal
          language={language}
          keyBindings={accessibility.keyBindings}
          dontShowOnLaunch={Boolean(save.ftueCompleted)}
          initialInputTab={inputSource === 'touch' ? 'touch' : telemetry?.gamepadConnected ? 'gamepad' : 'keyboard'}
          showStartButton={screen === 'title'}
          onToggleDontShow={(checked) => {
            setSave((prev) => ({ ...prev, ftueCompleted: checked }));
          }}
          onClose={() => setOnboardingOpen(false)}
          onStartDriving={() => {
            setOnboardingOpen(false);
            setStarterHintVisible(true);
            handleStart();
          }}
        />
        </Suspense>
      )}
      <DirectionalAudioCaptions
        telemetry={screen === 'playing' ? telemetry : null}
        language={language}
        enabled={accessibility.subtitlesEnabled}
      />
      {hudVisible && telemetry && (
        <StadiumMatchOverlay
          stadium={telemetry.stadium}
          language={language}
          onToggleWatch={() => engineRef.current?.toggleStadiumWatch()}
        />
      )}
      {hudVisible && coopRoom?.phase === 'playing' && (
        <OnlineDriveBar
          interactions={coopRoom.driverInteractions ?? []}
          playerCount={coopRoom.players.length}
          onInteract={(kind: DriverInteractionKind, message?: string) => {
            coopClientRef.current?.sendDriverInteraction(
              kind,
              message,
              gamerProfile.accentHex,
              gamerProfile.teamSupport,
            );
            engineRef.current?.playOnlineInteractionChime(kind);
            setGamerProfile((prev) =>
              saveGamerProfile({
                ...prev,
                stats: { ...prev.stats, onlineInteractions: prev.stats.onlineInteractions + 1 },
              }),
            );
          }}
        />
      )}
      <PlayerProfileModal
        open={profileModalOpen}
        language={language}
        profile={gamerProfile}
        onSave={(next) => {
          const saved = saveGamerProfile(next);
          setGamerProfile(saved);
          if (coopRoomRef.current) {
            coopClientRef.current?.updateProfile(
              saved.displayName,
              saved.accentHex,
              saved.tagline,
              saved.teamSupport,
            );
          }
        }}
        onClose={() => setProfileModalOpen(false)}
      />
      <PortraitOrientationHint language={language} />
      <OfflineBanner language={language} />
      <LiveRegionAnnouncer
        politeMessage={
          screen === 'playing' && telemetry
            ? `${language === 'en' ? telemetry.zoneNameEn : telemetry.zoneNameNy}`
            : null
        }
        assertiveMessage={
          screen === 'playing' && telemetry?.ambush?.phase === 'AMBUSH'
            ? language === 'en'
              ? 'Rural ambush active. Call 990 or escape.'
              : 'Chikamba chachitika.'
            : screen === 'playing' && telemetry?.spotlightLocked
              ? language === 'en'
                ? 'Chopper spotlight locked.'
                : 'Helikopita yakugwirani.'
              : null
        }
      />
    </MobilePlayShell>
  );
}
