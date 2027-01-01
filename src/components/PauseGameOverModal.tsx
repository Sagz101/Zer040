import { useEffect, useMemo, useState } from 'react';
import {
  CareerLevelId,
  CoopRoomState,
  GameOverReason,
  Language,
  PersistentProgress,
  PlayerRole,
  RadioMessage,
  RunResultDetails,
  TelemetrySnapshot,
} from '../types/game';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_PREMISE } from '../game/storyData';
import { TRANSLATIONS } from '../i18n/translations';
import { evaluateMissionDebrief } from '../game/missionDebrief';
import { PauseCommandMap, type WaypointCoords } from './PauseCommandMap';
import {
  AlertOctagon,
  Award,
  Briefcase,
  Camera,
  CloudRain,
  Compass,
  Flag,
  Globe,
  Home,
  Lock,
  Map as MapIcon,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
} from 'lucide-react';

type PauseTab = 'map' | 'case' | 'ops' | 'stats' | 'settings' | 'game' | 'online';

const PAUSE_TABS: readonly PauseTab[] = ['map', 'case', 'ops', 'stats', 'settings', 'game', 'online'];

interface PauseGameOverModalProps {
  mode: 'paused' | 'gameOver';
  reason?: GameOverReason;
  details?: RunResultDetails | null;
  telemetry?: TelemetrySnapshot | null;
  currentChapter?: CareerLevelId;
  playerRole?: PlayerRole;
  mySlot?: 1 | 2 | 3 | null;
  language: Language;
  cash?: number;
  ringPoints?: number;
  weather?: string;
  timeOfDay?: string;
  isCoopMode?: boolean;
  coopRoom?: CoopRoomState | null;
  hasCheckpoint?: boolean;
  atmosphereLocked?: boolean;
  initialShowObjective?: boolean;
  muted?: boolean;
  progress?: PersistentProgress | null;
  collectiblesFound?: string[];
  recentRadio?: RadioMessage[];
  waypoint?: WaypointCoords | null;
  onSetWaypoint?: (wp: WaypointCoords | null) => void;
  onToggleLanguage?: () => void;
  onToggleMute?: () => void;
  onReturnCoopLobby?: () => void;
  onStartJob?: () => void;
  onOpenCareer?: () => void;
  onOpenMapFleet?: () => void;
  onOpenGarage?: () => void;
  onCycleWeather?: () => void;
  onCycleWeatherEvent?: () => void;
  onCycleTime?: () => void;
  onOpenPhotoMode?: () => void;
  onOpenSettings?: () => void;
  onResumeCheckpoint?: () => void;
  onResume: () => void;
  onRestart: () => void;
  onBackToTitle: () => void;
  onOpenRidgeBriefing?: () => void;
  onAbortRidgeClearance?: () => void;
}

export function PauseGameOverModal({
  mode,
  reason,
  details,
  telemetry = null,
  currentChapter = 1,
  playerRole = 'driver',
  mySlot = null,
  language,
  cash = 0,
  ringPoints = 0,
  weather,
  timeOfDay,
  isCoopMode = false,
  coopRoom = null,
  hasCheckpoint = false,
  atmosphereLocked = false,
  initialShowObjective = false,
  muted = false,
  progress = null,
  collectiblesFound = [],
  recentRadio = [],
  waypoint: externalWaypoint,
  onSetWaypoint,
  onToggleLanguage,
  onToggleMute,
  onReturnCoopLobby,
  onStartJob,
  onOpenCareer,
  onOpenMapFleet,
  onOpenGarage,
  onCycleWeather,
  onCycleWeatherEvent,
  onCycleTime,
  onOpenPhotoMode,
  onOpenSettings,
  onResumeCheckpoint,
  onResume,
  onRestart,
  onBackToTitle,
  onOpenRidgeBriefing,
  onAbortRidgeClearance,
}: PauseGameOverModalProps) {
  const t = TRANSLATIONS[language];
  const [activeTab, setActiveTab] = useState<PauseTab>(initialShowObjective ? 'case' : 'map');
  const [statsCat, setStatsCat] = useState<'overview' | 'pursuit' | 'driving' | 'campaign'>('overview');
  const [settingsCat, setSettingsCat] = useState<'audio' | 'language' | 'world' | 'controls'>('audio');
  const [localWaypoint, setLocalWaypoint] = useState<WaypointCoords | null>(null);

  const waypoint = externalWaypoint !== undefined ? externalWaypoint : localWaypoint;
  const handleSetWaypoint = (wp: WaypointCoords | null) => {
    setLocalWaypoint(wp);
    onSetWaypoint?.(wp);
  };

  // Keyboard navigation parity: Q/E switch tabs, M opens map, ArrowUp/Down navigates left category list
  useEffect(() => {
    if (mode !== 'paused') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'KeyQ' || e.code === 'BracketLeft') {
        e.preventDefault();
        setActiveTab((cur) => PAUSE_TABS[(PAUSE_TABS.indexOf(cur) - 1 + PAUSE_TABS.length) % PAUSE_TABS.length]);
      } else if (e.code === 'KeyE' || e.code === 'BracketRight') {
        e.preventDefault();
        setActiveTab((cur) => PAUSE_TABS[(PAUSE_TABS.indexOf(cur) + 1) % PAUSE_TABS.length]);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setActiveTab('map');
      } else if (e.code === 'ArrowDown' || e.code === 'ArrowUp') {
        const delta = e.code === 'ArrowDown' ? 1 : -1;
        if (activeTab === 'stats') {
          e.preventDefault();
          const cats: Array<'overview' | 'pursuit' | 'driving' | 'campaign'> = ['overview', 'pursuit', 'driving', 'campaign'];
          setStatsCat((c) => cats[(cats.indexOf(c) + delta + cats.length) % cats.length]);
        } else if (activeTab === 'settings') {
          e.preventDefault();
          const cats: Array<'audio' | 'language' | 'world' | 'controls'> = ['audio', 'language', 'world', 'controls'];
          setSettingsCat((c) => cats[(cats.indexOf(c) + delta + cats.length) % cats.length]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mode, activeTab]);

  const resolvedReason = details?.reason || reason;
  const effectiveRole = details?.playerRole || playerRole;
  const isLawVictory =
    effectiveRole !== 'driver' &&
    (details?.winnerFaction === 'law' || resolvedReason === 'stoppedClean' || resolvedReason === 'captured');

  const getFailureCopy = (r?: GameOverReason): { title: string; desc: string } => {
    if (isLawVictory) {
      if (r === 'stoppedClean') return { title: t.stoppedCleanTitle, desc: t.stoppedCleanDesc };
      return { title: t.policeVictoryCapturedTitle, desc: t.policeVictoryCapturedDesc };
    }
    switch (r) {
      case 'silenced':
        return { title: t.silencedTitle, desc: t.silencedDesc };
      case 'captured':
        return { title: t.capturedTitle, desc: t.capturedDesc };
      case 'stoppedClean':
        return { title: t.capturedTitle, desc: t.stoppedCleanDesc };
      case 'suspectEscaped':
        return { title: t.suspectEscapedTitle, desc: t.suspectEscapedDesc };
      case 'directorateMisidentified':
        return { title: t.directorateMisidentifiedTitle, desc: t.directorateMisidentifiedDesc };
      case 'enemyHit':
        return { title: t.enemyHitTitle, desc: t.enemyHitDesc };
      case 'runwayOvershoot':
        return { title: t.runwayOvershootTitle, desc: t.runwayOvershootDesc };
      case 'crash':
        return { title: t.crashTitle, desc: t.crashDesc };
      case 'pedestrian':
        return { title: t.pedestrianHitTitle, desc: t.pedestrianHitDesc };
      case 'aircraftDown':
        return { title: t.aircraftDownTitle, desc: t.aircraftDownDesc };
      case 'convoyFailed':
        return { title: t.convoyFailedTitle, desc: t.convoyFailedDesc };
      case 'majorCrash':
        return { title: t.majorCrashTitle, desc: t.majorCrashDesc };
      default:
        return { title: t.vehicleWreckedTitle, desc: t.vehicleWreckedDesc };
    }
  };

  const failCopy = getFailureCopy(resolvedReason);
  const chId = telemetry?.careerLevel ?? currentChapter;
  const chap = CAMPAIGN_CHAPTERS[chId];
  const debrief = mode === 'gameOver' && details ? evaluateMissionDebrief(details) : null;
  const wantedLevel = Math.min(5, telemetry?.pursuitLevel ?? 0);
  const policeUnlocked = Boolean(progress?.completedLevels?.[1] || progress?.completedRuns?.plateAlert || playerRole === 'police');
  const directorateUnlocked = Boolean(progress?.completedLevels?.[1] || progress?.completedRuns?.plateAlert || playerRole === 'directorate');

  const tabMeta = useMemo(
    () => [
      { id: 'map' as PauseTab, label: language === 'en' ? 'MAP' : 'MAPU', icon: MapIcon },
      { id: 'case' as PauseTab, label: language === 'en' ? 'CASE' : 'MLANDU', icon: Briefcase },
      { id: 'ops' as PauseTab, label: language === 'en' ? 'OPS' : 'MAGULU', icon: Shield },
      { id: 'stats' as PauseTab, label: language === 'en' ? 'STATS' : 'ZOWERENGA', icon: Award },
      { id: 'settings' as PauseTab, label: language === 'en' ? 'SETTINGS' : 'ZOKONZERA', icon: Settings },
      { id: 'game' as PauseTab, label: language === 'en' ? 'GAME' : 'MASEWERA', icon: Play },
      { id: 'online' as PauseTab, label: language === 'en' ? 'ONLINE' : 'PA INTANETI', icon: Users },
    ],
    [language],
  );

  // GAME OVER SCREEN (sharp utilitarian card preserving full debrief metrics)
  if (mode === 'gameOver') {
    return (
      <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#04070a]/92 p-4 pointer-events-auto safe-area-hud">
        <div className="w-full max-w-md rounded-[3px] border border-white/20 bg-[#080e13] overflow-hidden text-center shadow-2xl max-h-[92vh] flex flex-col">
          <div className="chitenje-strip shrink-0 h-[3px]" />
          <div className="p-5 sm:p-6 overflow-y-auto">
            {isLawVictory ? (
              <ShieldCheck className="w-11 h-11 text-emerald-400 mx-auto mb-3" />
            ) : (
              <AlertOctagon className="w-11 h-11 text-red-400 mx-auto mb-3" />
            )}
            <h2 className="font-display text-2xl font-bold text-white tracking-wider uppercase">{failCopy.title}</h2>
            {failCopy.desc && <p className="mt-2 text-xs text-stone-300 leading-relaxed">{failCopy.desc}</p>}

            {debrief && (
              <section className="mt-4 rounded-[2px] border border-amber-400/35 bg-[#0c151b] p-3 text-left" data-testid="mission-debrief">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-stone-400">{language === 'en' ? 'Operational debrief' : 'Chidule cha ntchito'}</p>
                    <p className="mt-1 text-xs text-stone-200">{language === 'en' ? 'Mission performance' : 'Mmene ntchito yayendera'}</p>
                  </div>
                  <div className="text-right">
                    <span className="font-display text-3xl font-bold text-amber-300">{debrief.grade}</span>
                    <p className="text-[10px] font-mono-tabular text-stone-400">{debrief.score}/100</p>
                    <p className="text-[9px] font-bold uppercase tracking-wider text-amber-200">{debrief.award === 'none' ? (language === 'en' ? 'No medal' : 'Palibe mendulo') : debrief.award}</p>
                  </div>
                </div>
                <div className="mt-3 space-y-2">
                  {debrief.categories.map((category) => (
                    <div key={category.id}>
                      <div className="mb-1 flex justify-between text-[10px] text-stone-300">
                        <span>{language === 'en' ? category.labelEn : category.labelNy}</span>
                        <span className="font-mono-tabular">{category.score}/{category.maxScore}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-[1px] bg-white/10">
                        <div className="h-full bg-amber-400" style={{ width: (category.score / category.maxScore * 100) + '%' }} />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 text-[10px] leading-relaxed text-stone-400">{language === 'en' ? debrief.summaryEn : debrief.summaryNy}</p>
                {details?.vehicleComponents && (
                  <div className="mt-3 border-t border-white/10 pt-3">
                    <p className="mb-2 text-[10px] uppercase tracking-wider text-stone-400">{language === 'en' ? 'Vehicle systems condition' : 'Mmene zigawo za galimoto zilili'}</p>
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                      {([['body', 'Bodywork'], ['engine', 'Engine'], ['tyres', 'Tyres'], ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['lights', 'Lights']] as const).map(([key, label]) => {
                        const value = Math.max(0, Math.min(100, details.vehicleComponents?.[key] ?? 100));
                        return (
                          <div key={key}>
                            <div className="mb-1 flex justify-between text-[10px] text-stone-300"><span>{label}</span><span className="font-mono-tabular">{Math.round(value)}%</span></div>
                            <div className="h-1 overflow-hidden bg-white/10"><div className="h-full bg-teal-400" style={{ width: value + '%' }} /></div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </section>
            )}

            {details && (
              <div className="mt-4 rounded-[2px] border border-white/12 bg-[#0c151b] p-3 text-xs font-mono-tabular space-y-1.5 text-left">
                {details.winnerFaction && (
                  <div className="flex justify-between text-stone-300 pb-1 border-b border-white/10">
                    <span>Winner Faction</span>
                    <span className={details.winnerFaction === 'law' ? 'text-sky-300 font-bold' : 'text-amber-300 font-bold'}>
                      {details.winnerFaction === 'law' ? 'Law Enforcement (990 & 040 MG)' : 'Driver (LL 402 MW)'}
                    </span>
                  </div>
                )}
                {mySlot && <div className="flex justify-between text-stone-400"><span>Player Slot</span><span>P{mySlot}</span></div>}
                <div className="flex justify-between text-stone-300"><span>Stage Reached</span><span className="uppercase text-amber-300">{details.stageReached}</span></div>
                <div className="flex justify-between text-stone-300"><span>Distance Covered</span><span>{details.distanceM.toLocaleString()} m</span></div>
                {details.pursuitsTriggeredCount !== undefined && (
                  <div className="flex justify-between text-stone-300"><span>{t.pursuitsTriggeredLabel}</span><span className={details.pursuitsTriggeredCount === 0 ? 'text-emerald-300 font-bold' : 'text-amber-300'}>{details.pursuitsTriggeredCount}</span></div>
                )}
                {details.cleanStopBonus !== undefined && details.cleanStopBonus > 0 && (
                  <div className="flex justify-between text-emerald-300"><span>{t.cleanStopBonusLabel}</span><span>+MK {details.cleanStopBonus.toLocaleString()}</span></div>
                )}
                <div className="flex justify-between text-stone-300"><span>Pursuing Enemy Hits</span><span className={details.enemyHits > 0 ? 'text-red-400' : 'text-emerald-400'}>{details.enemyHits}</span></div>
                {((details.styleScore ?? 0) > 0 || (details.nearMissCount ?? 0) > 0) && (
                  <div className="flex justify-between text-amber-300 pt-1 border-t border-white/10"><span>{t.styleScoreLabel}</span><span>{(details.styleScore ?? 0).toLocaleString()} pts · {details.nearMissCount ?? 0} near misses</span></div>
                )}
              </div>
            )}

            <div className="mt-4 space-y-2">
              {hasCheckpoint && !isCoopMode && onResumeCheckpoint && (
                <button type="button" onClick={onResumeCheckpoint} className="flex items-center justify-center gap-2 w-full rounded-[2px] bg-emerald-500 hover:bg-emerald-400 min-h-[46px] font-display text-sm font-bold text-[#07140d] uppercase tracking-wider cursor-pointer">
                  <Flag className="w-4 h-4" />
                  <span>{t.retryCheckpointBtn}</span>
                </button>
              )}
              {isCoopMode && onReturnCoopLobby ? (
                <button type="button" onClick={onReturnCoopLobby} className="flex items-center justify-center gap-2 w-full rounded-[2px] bg-sky-500 hover:bg-sky-400 min-h-[46px] font-display text-sm font-bold text-[#071117] uppercase tracking-wider cursor-pointer">
                  <Users className="w-4 h-4" />
                  <span>{language === 'en' ? 'Return to Room Lobby' : 'Bwererani ku Chipinda'}</span>
                </button>
              ) : (
                <button type="button" onClick={onRestart} className="flex items-center justify-center gap-2 w-full rounded-[2px] border border-white/25 bg-[#15222b] hover:bg-[#1f313d] min-h-[46px] font-display text-sm font-bold text-white uppercase tracking-wider cursor-pointer">
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.quickRestart}</span>
                </button>
              )}
              <button type="button" onClick={onBackToTitle} className="flex items-center justify-center gap-2 w-full rounded-[2px] border border-white/12 bg-[#0b1217] hover:bg-[#141f27] min-h-[44px] text-xs font-semibold text-stone-300 uppercase tracking-wider cursor-pointer">
                <Home className="w-4 h-4" />
                <span>{t.backToTitle}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // PAUSED MODE: GTA-STANDARD FULL-BLEED OPS COMMAND CENTER
  const step1Done = Boolean(telemetry?.hasDeliveryReceipt || chId > 1);
  const step2Done = Boolean(telemetry?.duplicateConfirmed || chId > 2);
  const step3Done = Boolean(telemetry?.hasLedger ?? chId >= 1);
  const step4Done = Boolean(telemetry?.witnessAuthenticated);
  const evidenceSteps = [
    { label: t.evidenceStep1, done: step1Done },
    { label: t.evidenceStep2, done: step2Done },
    { label: t.evidenceStep3, done: step3Done },
    { label: t.evidenceStep4, done: step4Done },
  ];

  const completedChapterCount = Object.values(progress?.completedLevels ?? {}).filter(Boolean).length;
  const statsCategories = [
    { id: 'overview' as const, label: language === 'en' ? 'Economy & Summary' : 'Chuma & Chidule' },
    { id: 'pursuit' as const, label: language === 'en' ? 'Pursuit & Record' : 'Kuthamangitsana' },
    { id: 'driving' as const, label: language === 'en' ? 'Driving & Style' : 'Kuyendetsa' },
    { id: 'campaign' as const, label: language === 'en' ? 'Campaign & Evidence' : 'Nkhani & Umboni' },
  ];
  const settingsCategories = [
    { id: 'audio' as const, label: language === 'en' ? 'Audio & Radio' : 'Mawu & Wailesi' },
    { id: 'language' as const, label: language === 'en' ? 'Language (EN/NY)' : 'Chilankhulo' },
    { id: 'world' as const, label: language === 'en' ? 'Weather & Time' : 'Nyengo & Nthawi' },
    { id: 'controls' as const, label: language === 'en' ? 'Controls & Display' : 'Malamulo & HUD' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col bg-[#04080b]/92 pointer-events-auto"
      data-testid="pause-command-center"
      role="dialog"
      aria-modal="true"
      aria-label={language === 'en' ? 'Pause command center' : 'Bwalo loyimitsa masewera'}
    >
      {/* Top 3px accent bar */}
      <div className="chitenje-strip h-[3px] shrink-0" />

      {/* HEADER: Title + consistent HUD telemetry (Wanted Stars + MK Cash + Clock) + Quick Resume */}
      <header className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 bg-[#060b10]/96 border-b border-white/15">
        <div className="flex items-center gap-3 min-w-0">
          <div className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-white uppercase whitespace-nowrap">
            ZERO40
          </div>
          <span className="text-white/25">|</span>
          <div className="text-[11px] font-mono-tabular uppercase tracking-[0.14em] text-stone-300 truncate">
            {language === 'en' ? `Chapter ${chId}` : `Gawo ${chId}`} · {playerRole.toUpperCase()}
            {telemetry?.timeClockLabel ? ` · ${telemetry.timeClockLabel}` : ''}
          </div>
          {telemetry && (telemetry.health < 99 || (telemetry.blownWheelCount ?? 0) > 0) && (
            <span className="hidden md:inline-flex items-center rounded-[var(--ds-radius-xs)] border border-[var(--ds-warning)]/40 bg-[#1f1606] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[var(--ds-warning-text)] shrink-0">
              {`HULL ${Math.round(telemetry.health)}%${(telemetry.blownWheelCount ?? 0) > 0 ? ` · ${telemetry.blownWheelCount} TYRES` : ''}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-4">
          {/* Wanted stars (matching HUD) */}
          <div className="hidden sm:flex items-center gap-0.5" aria-label={`Wanted level ${wantedLevel} / 5`}>
            {[0, 1, 2, 3, 4].map((slot) => (
              <span
                key={slot}
                className={`text-sm leading-none ${slot < wantedLevel ? 'text-amber-400' : 'text-white/20'}`}
                aria-hidden="true"
              >
                ★
              </span>
            ))}
          </div>

          {/* Cash readout (matching HUD) */}
          <div className="font-mono-tabular text-sm sm:text-base font-bold text-white flex items-baseline gap-1">
            <span className="text-[11px] text-amber-400">MK</span>
            <span>{cash.toLocaleString()}</span>
          </div>

          <button
            type="button"
            onClick={onResume}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-[2px] bg-amber-500 hover:bg-amber-400 text-[#090d11] font-display text-xs font-bold uppercase tracking-wider cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{t.pauseResume}</span>
          </button>
        </div>
      </header>

      {/* HORIZONTAL TAB BAR (GTA V / Ops Briefing Style) */}
      <nav
        className="shrink-0 flex items-center gap-0.5 px-4 sm:px-6 bg-[#080f15]/96 border-b border-white/15 overflow-x-auto"
        role="tablist"
        aria-label="Pause sections"
      >
        {tabMeta.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`pause-tab-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className={`relative flex items-center gap-1.5 px-3.5 sm:px-4 py-2.5 text-[11px] font-display font-bold uppercase tracking-[0.14em] whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                active
                  ? 'bg-sky-500/20 text-white border-b-2 border-amber-400'
                  : 'text-stone-400 hover:text-stone-100 hover:bg-white/5 border-b-2 border-transparent'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${active ? 'text-amber-400' : 'text-stone-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* PRIMARY FULL-BLEED CONTENT SURFACE (one focused surface per tab) */}
      <main className="flex-1 min-h-0 overflow-hidden bg-[#060c11]/92">
        {/* 1. MAP TAB (DEFAULT HERO) */}
        {activeTab === 'map' && (
          <PauseCommandMap
            language={language}
            telemetry={telemetry}
            waypoint={waypoint}
            collectiblesFound={collectiblesFound}
            onSetWaypoint={handleSetWaypoint}
          />
        )}

        {/* 2. CASE / BRIEF TAB */}
        {activeTab === 'case' && (
          <div className="grid grid-cols-1 md:grid-cols-[260px_1fr] h-full min-h-0 overflow-hidden" data-testid="pause-objective-drawer">
            <aside className="border-b md:border-b-0 md:border-r border-white/12 bg-[#080f14] p-3 overflow-y-auto space-y-1.5">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400 px-1 mb-2">
                {language === 'en' ? 'Case File · LL 402 MW' : 'Fayilo · LL 402 MW'}
              </div>
              {([1, 2, 3, 4, 5] as CareerLevelId[]).map((lvl) => {
                const c = CAMPAIGN_CHAPTERS[lvl];
                const isCurrent = lvl === chId;
                const isDone = Boolean(progress?.completedLevels?.[lvl]);
                return (
                  <div
                    key={lvl}
                    className={`px-3 py-2 border rounded-[2px] ${
                      isCurrent
                        ? 'bg-amber-500/15 border-amber-400/70 text-white'
                        : 'bg-[#0b1319] border-white/8 text-stone-400'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase">
                      <span>Ch.{lvl}</span>
                      <span className={isDone ? 'text-emerald-400 font-bold' : isCurrent ? 'text-amber-300 font-bold' : 'text-stone-500'}>
                        {isDone ? (language === 'en' ? 'Cleared' : 'Yatha') : isCurrent ? (language === 'en' ? 'Active' : 'Ikuchitika') : (language === 'en' ? 'Pending' : 'Ikudikira')}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-display font-bold truncate">
                      {language === 'en' ? c.chapterTitleEn : c.chapterTitleNy}
                    </div>
                  </div>
                );
              })}
            </aside>

            <section className="p-4 sm:p-6 overflow-y-auto space-y-5">
              <div>
                <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
                  {language === 'en' ? 'Active Mission Brief' : 'Chidule cha Ntchito'}
                </div>
                <h2 className="mt-1 font-display text-2xl font-bold text-white tracking-wide">
                  {language === 'en' ? chap.chapterTitleEn : chap.chapterTitleNy}
                </h2>
                <p className="mt-2 text-sm text-stone-200 leading-relaxed max-w-2xl">
                  {language === 'en' ? chap.setupEn : chap.setupNy}
                </p>
                <p className="mt-2 text-xs text-stone-400 leading-relaxed max-w-2xl">
                  {language === 'en' ? CAMPAIGN_PREMISE.en : CAMPAIGN_PREMISE.ny}
                </p>
              </div>

              <div className="border-t border-white/12 pt-4">
                <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400 mb-2">
                  {t.evidenceChainHeader}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {evidenceSteps.map((s) => (
                    <div key={s.label} className="flex items-center justify-between gap-2 px-3 py-2 border border-white/10 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                      <span className={s.done ? 'text-stone-100' : 'text-stone-400'}>{s.label}</span>
                      <span className={s.done ? 'text-emerald-400 font-bold' : 'text-amber-300'}>
                        {s.done ? t.evidenceDone : t.evidencePending}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {(onOpenRidgeBriefing || telemetry?.ridgeClearance?.active) && (
                <div className="border-t border-white/12 pt-4">
                  <div className="rounded-xl border border-amber-400/40 bg-[#18130a] p-3.5">
                    <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
                      {language === 'en' ? 'DEBT OF THE PLATE • SPECIAL OP' : 'NGONGOLA YA PLATE • NTCHITO'}
                    </div>
                    <div className="mt-1 font-display text-base font-bold text-white">
                      {language === 'en' ? 'Op: Ridge Clearance' : 'Ntchito: Ridge Clearance'}
                    </div>
                    <p className="mt-1 text-xs text-stone-300 leading-relaxed">
                      {telemetry?.ridgeClearance?.active
                        ? language === 'en'
                          ? `In progress (${telemetry.ridgeClearance.wave.replace('_', ' ')}). Debt left: MK ${telemetry.ridgeClearance.debtRemainingMk.toLocaleString()}.`
                          : `Ikupitilira. Ngongole yotsala: MK ${telemetry.ridgeClearance.debtRemainingMk.toLocaleString()}.`
                        : language === 'en'
                          ? 'Highland Gazelle helicopter strike on the clone-plate camp north of the west crest. Limited Hellfires, no-fire village rule.'
                          : 'Ntchito ya helikopita ku msasa wa ku phiri kumpoto.'}
                    </p>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {telemetry?.ridgeClearance?.active && onAbortRidgeClearance ? (
                        <button
                          type="button"
                          onClick={onAbortRidgeClearance}
                          className="min-h-[40px] rounded-lg border border-red-400/50 bg-red-900/50 px-3 py-1.5 text-xs font-bold uppercase text-red-200 hover:bg-red-800/60"
                        >
                          {language === 'en' ? 'Abort Ridge Op' : 'Siyani Ntchito'}
                        </button>
                      ) : onOpenRidgeBriefing ? (
                        <button
                          type="button"
                          onClick={onOpenRidgeBriefing}
                          className="min-h-[40px] rounded-lg border border-amber-300/60 bg-amber-500 px-3.5 py-1.5 text-xs font-bold uppercase text-slate-950 hover:bg-amber-400"
                        >
                          {language === 'en' ? 'Open Op Briefing' : 'Tsegulani Malangizo'}
                        </button>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              <div className="border-t border-white/12 pt-4">
                <div className="flex items-center gap-2 text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400 mb-2">
                  <Radio className="w-3.5 h-3.5 text-sky-400" />
                  <span>{language === 'en' ? 'Recent Dispatch & Radio Log' : 'Mauthenga a Wailesi'}</span>
                </div>
                {recentRadio.length === 0 ? (
                  <p className="text-xs text-stone-400">
                    {language === 'en'
                      ? 'No radio transmissions logged yet in this session.'
                      : 'Palibe mauthenga a wailesi panobe.'}
                  </p>
                ) : (
                  <div className="space-y-1.5 max-w-3xl">
                    {recentRadio.map((msg) => (
                      <div key={msg.id} className="px-3 py-2 border border-white/10 bg-[#0b1319] rounded-[2px] text-xs">
                        <div className="flex items-center justify-between font-mono-tabular text-[10px] text-sky-300 uppercase">
                          <span>{msg.speaker || msg.channel}</span>
                          <span className="text-stone-500">{msg.tone}</span>
                        </div>
                        <div className="mt-0.5 text-stone-200 leading-snug">
                          {language === 'en' ? msg.textEn : msg.textNy}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* 3. OPS TAB (Police 990 vs Directorate 040) */}
        {activeTab === 'ops' && (
          <div className="p-4 sm:p-6 h-full overflow-y-auto space-y-5" data-testid="pause-ops-view">
            <div>
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
                {language === 'en' ? 'Lilongwe Security Apparatus' : 'Magulu a Chitetezo ku Lilongwe'}
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold text-white">
                {language === 'en' ? 'Police 990 vs Directorate 040' : 'Apolisi 990 vs Directorate 040'}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {/* Courier / Tadala */}
              <div className={`p-4 border rounded-[2px] bg-[#0a1218] ${playerRole === 'driver' ? 'border-amber-400' : 'border-white/12'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-amber-300">
                    {language === 'en' ? 'Active Alias' : 'Mbali Yanu'}
                  </span>
                  {playerRole === 'driver' && <span className="text-[10px] font-mono-tabular font-bold text-emerald-400 uppercase">{language === 'en' ? 'Playing' : 'Mukusewera'}</span>}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-white">Tadala · LL 402 MW</h3>
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">
                  {language === 'en'
                    ? 'Independent courier framed by a cloned cold-chain permit. Survive ANPR gantries, gather proof, and protect Auntie Mercy’s garage.'
                    : 'Oyendetsa katundu yemwe ananamiziridwa ndi nambala ya LL 402 MW. Tetezani garaji ya Auntie Mercy.'}
                </p>
              </div>

              {/* Police 990 */}
              <div className={`p-4 border rounded-[2px] bg-[#0a131f] ${playerRole === 'police' ? 'border-sky-400' : 'border-white/12'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-sky-300">MPS · 990</span>
                  {policeUnlocked ? (
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] font-mono-tabular text-stone-400 uppercase"><Lock className="w-3 h-3" /> Ch.1</span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-white">Police 990 · Sgt. Kondwani</h3>
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">
                  {language === 'en'
                    ? 'Traffic enforcement & roadside response. Prefers clean stops, plate verification, and dispersing highway bandits.'
                    : 'Apolisi a pamsewu. Amayesa kuyimitsa magalimoto mwamtendere ndikutchingira zigawenga.'}
                </p>
              </div>

              {/* Directorate 040 */}
              <div className={`p-4 border rounded-[2px] bg-[#14130b] ${playerRole === 'directorate' ? 'border-yellow-400' : 'border-white/12'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-yellow-300">040 MG</span>
                  {directorateUnlocked ? (
                    <ShieldAlert className="w-4 h-4 text-yellow-400" />
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] font-mono-tabular text-stone-400 uppercase"><Lock className="w-3 h-3" /> Ch.1</span>
                  )}
                </div>
                <h3 className="mt-1 font-display text-lg font-bold text-white">Directorate 040</h3>
                <p className="mt-2 text-xs text-stone-300 leading-relaxed">
                  {language === 'en'
                    ? 'ANPR surveillance & containment arm. Runs heavy interceptors, drone hover bikes, and corridor lockdowns.'
                    : 'Gulu loona za ANPR ndi kutseka misewu ndi magalimoto amphamvu ndi ma hover bike.'}
                </p>
              </div>
            </div>

            <div className="border-t border-white/12 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono-tabular">
              <div className="p-3 border border-white/10 bg-[#0b1319] rounded-[2px]">
                <div className="text-[10px] text-stone-400 uppercase">{language === 'en' ? 'Current Heat' : 'Chisokonezo'}</div>
                <div className="mt-1 text-xl font-bold text-amber-400">{wantedLevel} / 5 ★</div>
              </div>
              <div className="p-3 border border-white/10 bg-[#0b1319] rounded-[2px]">
                <div className="text-[10px] text-stone-400 uppercase">{language === 'en' ? 'Awareness' : 'Kudziwika'}</div>
                <div className="mt-1 text-xl font-bold text-sky-300 uppercase">{telemetry?.policeAwareness ?? 'unaware'}</div>
              </div>
              <div className="p-3 border border-white/10 bg-[#0b1319] rounded-[2px]">
                <div className="text-[10px] text-stone-400 uppercase">{language === 'en' ? 'Active Offences' : 'Milandu'}</div>
                <div className="mt-1 text-xl font-bold text-red-300">{telemetry?.offences?.length ?? 0}</div>
              </div>
              <div className="p-3 border border-white/10 bg-[#0b1319] rounded-[2px]">
                <div className="text-[10px] text-stone-400 uppercase">{language === 'en' ? 'Fleet Inspection' : 'Magalimoto'}</div>
                <button
                  type="button"
                  onClick={onOpenMapFleet}
                  disabled={!onOpenMapFleet}
                  className="mt-1 text-xs font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer disabled:opacity-40"
                >
                  {language === 'en' ? 'Open 3D Fleet' : 'Onani Magalimoto'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. STATS TAB (Left List + Right Detail) */}
        {activeTab === 'stats' && (
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] h-full min-h-0" data-testid="pause-stats-view">
            <aside className="border-b md:border-b-0 md:border-r border-white/12 bg-[#080f14] p-2 space-y-1 overflow-y-auto">
              {statsCategories.map((c) => {
                const active = statsCat === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setStatsCat(c.id)}
                    className={`w-full text-left px-3 py-2.5 text-xs font-display font-bold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/22 text-white border border-sky-400/60'
                        : 'text-stone-400 hover:text-stone-100 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </aside>

            <section className="p-4 sm:p-6 overflow-y-auto">
              {statsCat === 'overview' && (
                <div className="space-y-3 max-w-2xl">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Economy & Summary' : 'Chuma & Chidule'}</h3>
                  <div className="divide-y divide-white/10 border border-white/12 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                    {[
                      [t.balance, `MK ${cash.toLocaleString()}`, 'text-amber-400'],
                      [language === 'en' ? 'Jobs Completed' : 'Ntchito Zomalizidwa', `${progress?.totalJobsCompleted ?? 0}`, 'text-white'],
                      [language === 'en' ? 'Ring Score' : 'Mafunde (Pts)', `${ringPoints.toLocaleString()} pts`, 'text-sky-300'],
                      [language === 'en' ? 'Best Clean Bonus' : 'Mphotho Yabwino', `MK ${(progress?.bestCleanBonus ?? 0).toLocaleString()}`, 'text-emerald-400'],
                      [language === 'en' ? 'Chapters Cleared' : 'Magawo Omalizidwa', `${completedChapterCount} / 5`, 'text-amber-300'],
                    ].map(([k, v, cls]) => (
                      <div key={k} className="flex items-center justify-between px-4 py-3">
                        <span className="text-stone-400">{k}</span>
                        <span className={`font-bold ${cls}`}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {statsCat === 'pursuit' && (
                <div className="space-y-3 max-w-2xl">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Pursuit & Criminal Record' : 'Kuthamangitsana & Milandu'}</h3>
                  <div className="divide-y divide-white/10 border border-white/12 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                    {[
                      [language === 'en' ? 'Current Wanted Level' : 'Mulingo Wofunidwa', `${wantedLevel} / 5 ★`, wantedLevel > 0 ? 'text-amber-400' : 'text-emerald-400'],
                      [language === 'en' ? 'Active Offences' : 'Milandu Yomwe Ilipo', `${telemetry?.offences?.length ?? 0}`, 'text-red-300'],
                      [language === 'en' ? 'Total Outstanding Fines' : 'Zindalama za Milandu', `MK ${(telemetry?.offences?.reduce((s, o) => s + o.fineAmount, 0) ?? 0).toLocaleString()}`, 'text-amber-300'],
                      [language === 'en' ? 'Police Awareness' : 'Kudziwika ndi Apolisi', (telemetry?.policeAwareness ?? 'unaware').toUpperCase(), 'text-sky-300'],
                      [language === 'en' ? 'Air Escapes Completed' : 'Kuthawa ndi Ndege', `${progress?.airEscapeCount ?? 0}`, 'text-white'],
                    ].map(([k, v, cls]) => (
                      <div key={k} className="flex items-center justify-between px-4 py-3">
                        <span className="text-stone-400">{k}</span>
                        <span className={`font-bold ${cls}`}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {statsCat === 'driving' && (
                <div className="space-y-3 max-w-2xl">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Driving & Style Telemetry' : 'Kuyendetsa & Style'}</h3>
                  <div className="divide-y divide-white/10 border border-white/12 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                    {[
                      [language === 'en' ? 'Style Score (Current Run)' : 'Style Score', `${(telemetry?.styleScore ?? 0).toLocaleString()} pts`, 'text-amber-300'],
                      [language === 'en' ? 'Near Misses' : 'Kudutsa Pafupi', `${telemetry?.nearMissCount ?? 0}`, 'text-emerald-300'],
                      [language === 'en' ? 'Current Speed' : 'Liwiro', `${Math.round(telemetry?.speedKmh ?? 0)} km/h`, 'text-white'],
                      [language === 'en' ? 'Vehicle Condition' : 'Galimoto', `${Math.round(telemetry?.health ?? 100)}%`, (telemetry?.health ?? 100) < 40 ? 'text-red-400' : 'text-emerald-400'],
                      [language === 'en' ? 'Handling Status' : 'Kugwira Msewu', (telemetry?.handlingStatus ?? 'normal').toUpperCase(), 'text-sky-300'],
                    ].map(([k, v, cls]) => (
                      <div key={k} className="flex items-center justify-between px-4 py-3">
                        <span className="text-stone-400">{k}</span>
                        <span className={`font-bold ${cls}`}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {statsCat === 'campaign' && (
                <div className="space-y-3 max-w-2xl">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Campaign & Evidence Progress' : 'Nkhani & Umboni'}</h3>
                  <div className="divide-y divide-white/10 border border-white/12 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                    {[
                      [language === 'en' ? 'Current Chapter' : 'Gawo', `Chapter ${chId} / 5`, 'text-amber-300'],
                      [language === 'en' ? 'Collectibles Found' : 'Zopezeka', `${collectiblesFound.length}`, 'text-lime-300'],
                      [language === 'en' ? 'Police 990 Unlocked' : 'Apolisi 990', policeUnlocked ? 'YES' : 'LOCKED (CH.1)', policeUnlocked ? 'text-emerald-400' : 'text-stone-500'],
                      [language === 'en' ? 'Directorate 040 Unlocked' : 'Directorate 040', directorateUnlocked ? 'YES' : 'LOCKED (CH.1)', directorateUnlocked ? 'text-emerald-400' : 'text-stone-500'],
                    ].map(([k, v, cls]) => (
                      <div key={k} className="flex items-center justify-between px-4 py-3">
                        <span className="text-stone-400">{k}</span>
                        <span className={`font-bold ${cls}`}>{v}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {/* 5. SETTINGS TAB (Left List + Right Detail) */}
        {activeTab === 'settings' && (
          <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] h-full min-h-0" data-testid="pause-settings-view">
            <aside className="border-b md:border-b-0 md:border-r border-white/12 bg-[#080f14] p-2 space-y-1 overflow-y-auto">
              {settingsCategories.map((c) => {
                const active = settingsCat === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSettingsCat(c.id)}
                    className={`w-full text-left px-3 py-2.5 text-xs font-display font-bold uppercase tracking-wider rounded-[2px] cursor-pointer transition-colors ${
                      active
                        ? 'bg-sky-500/22 text-white border border-sky-400/60'
                        : 'text-stone-400 hover:text-stone-100 hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </aside>

            <section className="p-4 sm:p-6 overflow-y-auto max-w-2xl space-y-4">
              {settingsCat === 'audio' && (
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Audio & Radio' : 'Mawu & Wailesi'}</h3>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    disabled={!onToggleMute}
                    className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2 text-sm text-white font-semibold">
                      {muted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
                      <span>{language === 'en' ? 'Master Audio' : 'Mawu Onse'}</span>
                    </span>
                    <span className="font-mono-tabular text-xs font-bold uppercase text-amber-300">
                      {muted ? (language === 'en' ? 'MUTED' : 'CHETE') : (language === 'en' ? 'ON' : 'OYATSA')}
                    </span>
                  </button>
                  {onOpenGarage && (
                    <button
                      type="button"
                      onClick={onOpenGarage}
                      className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer"
                    >
                      <span className="flex items-center gap-2 text-sm text-white font-semibold">
                        <Radio className="w-4 h-4 text-sky-400" />
                        <span>{language === 'en' ? 'Open Garage & Radio Stations' : 'Garaji & Wailesi'}</span>
                      </span>
                      <span className="font-mono-tabular text-xs text-stone-400">→</span>
                    </button>
                  )}
                </div>
              )}

              {settingsCat === 'language' && (
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Language · Chilankhulo' : 'Chilankhulo · Language'}</h3>
                  <button
                    type="button"
                    onClick={onToggleLanguage}
                    disabled={!onToggleLanguage}
                    className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer disabled:opacity-50"
                  >
                    <span className="flex items-center gap-2 text-sm text-white font-semibold">
                      <Globe className="w-4 h-4 text-sky-400" />
                      <span>{language === 'en' ? 'Active Language' : 'Chilankhulo Chosankhidwa'}</span>
                    </span>
                    <span className="font-mono-tabular text-xs font-bold uppercase text-amber-300">
                      {language === 'en' ? 'ENGLISH' : 'CHICHEWA'}
                    </span>
                  </button>
                </div>
              )}

              {settingsCat === 'world' && (
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Atmosphere Controls' : 'Nyengo & Nthawi'}</h3>
                  {atmosphereLocked ? (
                    <div className="px-4 py-3 border border-white/12 bg-[#0b1319] rounded-[2px] text-xs text-stone-400 flex items-center gap-2">
                      <Lock className="w-4 h-4 shrink-0" />
                      <span>
                        {language === 'en'
                          ? 'Weather and time-of-day are locked during scripted missions. Switch to Free Roam to customize.'
                          : 'Nyengo ndi nthawi zatsekedwa mu nkhani. Pitani ku Free Roam kuti musinthe.'}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {onCycleWeather && (
                        <button type="button" onClick={onCycleWeather} className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer">
                          <span className="flex items-center gap-2 text-sm text-white font-semibold"><CloudRain className="w-4 h-4 text-sky-300" />{language === 'en' ? 'Weather' : 'Nyengo'}</span>
                          <span className="font-mono-tabular text-xs uppercase text-amber-300">{weather || 'Clear'}</span>
                        </button>
                      )}
                      {onCycleWeatherEvent && (
                        <button type="button" onClick={onCycleWeatherEvent} className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer">
                          <span className="flex items-center gap-2 text-sm text-white font-semibold"><Wind className="w-4 h-4 text-teal-300" />{language === 'en' ? 'Wind / Event' : 'Mphepo'}</span>
                          <span className="font-mono-tabular text-xs uppercase text-amber-300">{(language === 'ny' ? telemetry?.weatherEventLabelNy : telemetry?.weatherEventLabelEn) || 'Calm'}</span>
                        </button>
                      )}
                      {onCycleTime && (
                        <button type="button" onClick={onCycleTime} className="w-full flex items-center justify-between px-4 py-3 border border-white/15 bg-[#0b1319] hover:bg-[#13202a] rounded-[2px] cursor-pointer">
                          <span className="flex items-center gap-2 text-sm text-white font-semibold"><Sun className="w-4 h-4 text-amber-300" />{language === 'en' ? 'Time of Day' : 'Nthawi'}</span>
                          <span className="font-mono-tabular text-xs uppercase text-amber-300">{telemetry?.timeClockLabel || timeOfDay || 'Day'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {settingsCat === 'controls' && (
                <div className="space-y-3">
                  <h3 className="font-display text-lg font-bold text-white uppercase tracking-wider">{language === 'en' ? 'Controls, HUD & Accessibility' : 'Malamulo & HUD'}</h3>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    {language === 'en'
                      ? 'Open the full settings panel to remap keys, adjust steering/braking assists, reposition HUD elements, or change graphics quality.'
                      : 'Tsegulani zokonzera zonse kuti musinthe makiyi, zithunzi, kapena malo a HUD.'}
                  </p>
                  {onOpenSettings && (
                    <button
                      type="button"
                      onClick={onOpenSettings}
                      className="flex items-center gap-2 px-4 py-3 rounded-[2px] bg-amber-500 hover:bg-amber-400 text-[#090d11] font-display text-xs font-bold uppercase tracking-wider cursor-pointer"
                    >
                      <Sliders className="w-4 h-4" />
                      <span>{t.pauseSettings}</span>
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        )}

        {/* 6. GAME TAB (System actions) */}
        {activeTab === 'game' && (
          <div className="p-4 sm:p-6 h-full overflow-y-auto max-w-2xl" data-testid="pause-primary-actions">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400 mb-3">
              {language === 'en' ? 'Session Controls' : 'Zoyang’anira Masewera'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button type="button" onClick={onResume} className="sm:col-span-2 flex items-center justify-center gap-2 rounded-[2px] bg-amber-500 hover:bg-amber-400 min-h-[48px] font-display text-sm font-bold text-[#090d11] uppercase tracking-wider cursor-pointer">
                <Play className="w-4 h-4 fill-current" />
                <span>{t.pauseResume}</span>
              </button>

              {hasCheckpoint && !isCoopMode && onResumeCheckpoint && (
                <button type="button" onClick={onResumeCheckpoint} className="flex items-center justify-center gap-2 rounded-[2px] border border-emerald-400/50 bg-[#0d2219] hover:bg-[#143325] min-h-[46px] font-display text-xs font-bold text-emerald-200 uppercase tracking-wider cursor-pointer">
                  <Flag className="w-4 h-4" />
                  <span>{t.retryCheckpointBtn}</span>
                </button>
              )}

              {!isCoopMode && (
                <button type="button" onClick={onRestart} className="flex items-center justify-center gap-2 rounded-[2px] border border-white/20 bg-[#121e26] hover:bg-[#1a2b36] min-h-[46px] font-display text-xs font-bold text-white uppercase tracking-wider cursor-pointer">
                  <RotateCcw className="w-4 h-4" />
                  <span>{t.quickRestart}</span>
                </button>
              )}

              {!isCoopMode && playerRole === 'driver' && onStartJob && (
                <button type="button" onClick={() => { onStartJob(); onResume(); }} className="flex items-center justify-center gap-2 rounded-[2px] border border-white/15 bg-[#0e1920] hover:bg-[#162732] min-h-[46px] text-xs font-bold text-emerald-300 uppercase tracking-wider cursor-pointer">
                  <Compass className="w-4 h-4" />
                  <span>{language === 'en' ? 'Start Next Mission' : 'Ntchito Yotsatira'}</span>
                </button>
              )}

              {onOpenGarage && (
                <button type="button" onClick={onOpenGarage} className="flex items-center justify-center gap-2 rounded-[2px] border border-white/15 bg-[#0e1920] hover:bg-[#162732] min-h-[46px] text-xs font-bold text-amber-200 uppercase tracking-wider cursor-pointer">
                  <Wrench className="w-4 h-4" />
                  <span>{language === 'en' ? 'Garage & Radio' : 'Garaji & Wailesi'}</span>
                </button>
              )}

              {!isCoopMode && playerRole === 'driver' && onOpenCareer && (
                <button type="button" onClick={onOpenCareer} className="flex items-center justify-center gap-2 rounded-[2px] border border-white/15 bg-[#0e1920] hover:bg-[#162732] min-h-[46px] text-xs font-bold text-sky-300 uppercase tracking-wider cursor-pointer">
                  <Award className="w-4 h-4" />
                  <span>{language === 'en' ? 'Career & Flight' : 'Sukulu ya Ndege'}</span>
                </button>
              )}

              {onOpenPhotoMode && (
                <button type="button" onClick={onOpenPhotoMode} className="flex items-center justify-center gap-2 rounded-[2px] border border-white/15 bg-[#0e1920] hover:bg-[#162732] min-h-[46px] text-xs font-bold text-sky-200 uppercase tracking-wider cursor-pointer">
                  <Camera className="w-4 h-4" />
                  <span>{language === 'en' ? 'Photo Mode' : 'Zithunzi'}</span>
                </button>
              )}

              <button type="button" onClick={onBackToTitle} className="sm:col-span-2 flex items-center justify-center gap-2 rounded-[2px] border border-red-400/35 bg-[#180d10] hover:bg-[#271419] min-h-[46px] text-xs font-bold text-red-200 uppercase tracking-wider cursor-pointer mt-2">
                <Home className="w-4 h-4" />
                <span>{t.pauseQuit}</span>
              </button>
            </div>
          </div>
        )}

        {/* 7. ONLINE TAB */}
        {activeTab === 'online' && (
          <div className="p-4 sm:p-6 h-full overflow-y-auto max-w-2xl space-y-4" data-testid="pause-online-view">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
              {language === 'en' ? 'Multiplayer & Co-op' : 'Masewera a Anthu Ambiri'}
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              {isCoopMode ? (language === 'en' ? 'Active Room Session' : 'Chipinda Chogwira Ntchito') : (language === 'en' ? 'Solo Session' : 'Masewera Okha')}
            </h2>

            {isCoopMode && coopRoom ? (
              <div className="space-y-3">
                <div className="divide-y divide-white/10 border border-white/15 bg-[#0b1319] rounded-[2px] font-mono-tabular text-xs">
                  <div className="flex justify-between px-4 py-3"><span className="text-stone-400">Room Code</span><span className="font-bold text-amber-300">{coopRoom.code}</span></div>
                  <div className="flex justify-between px-4 py-3"><span className="text-stone-400">Mode</span><span className="font-bold text-sky-300 uppercase">{coopRoom.mode}</span></div>
                  <div className="flex justify-between px-4 py-3"><span className="text-stone-400">Players</span><span className="font-bold text-white">{coopRoom.players?.length ?? 1}</span></div>
                </div>
                {onReturnCoopLobby && (
                  <button type="button" onClick={onReturnCoopLobby} className="flex items-center gap-2 px-4 py-2.5 rounded-[2px] bg-sky-500 hover:bg-sky-400 text-[#071117] font-display text-xs font-bold uppercase tracking-wider cursor-pointer">
                    <Users className="w-4 h-4" />
                    <span>{language === 'en' ? 'Return to Room Lobby' : 'Bwererani ku Chipinda'}</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="border border-white/12 bg-[#0b1319] rounded-[2px] p-4 space-y-3">
                <p className="text-xs text-stone-300 leading-relaxed">
                  {language === 'en'
                    ? 'You are currently playing offline/solo in Lilongwe. Return to the Title Screen to host or join a Co-op Escape, Convoy, or Online Pursuit room.'
                    : 'Mukusewera nokha. Bwererani ku chiyambi kuti muyambe kapena kulowa chipinda cha Co-op.'}
                </p>
                <button type="button" onClick={onBackToTitle} className="flex items-center gap-2 px-4 py-2.5 rounded-[2px] border border-white/20 bg-[#13202a] hover:bg-[#1c2f3e] text-white font-display text-xs font-bold uppercase tracking-wider cursor-pointer">
                  <Home className="w-4 h-4" />
                  <span>{language === 'en' ? 'Go to Title Screen' : 'Pitani ku Chiyambi'}</span>
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* BOTTOM INSTRUCTIONAL BAR (always shows current controls) */}
      <footer className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-2 bg-[#05090d]/98 border-t border-white/15 font-mono-tabular text-[10px] uppercase tracking-wider text-stone-300">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span><strong className="text-amber-300">Q / E</strong> {language === 'en' ? 'Switch Tabs' : 'Sinthani Tab'}</span>
          {activeTab === 'map' && (
            <span><strong className="text-sky-300">{language === 'en' ? 'CLICK' : 'DINANI'}</strong> {language === 'en' ? 'Set Waypoint' : 'Ikani Pin'}</span>
          )}
          {(activeTab === 'stats' || activeTab === 'settings') && (
            <span><strong className="text-sky-300">↑ / ↓</strong> {language === 'en' ? 'Category' : 'Gawo'}</span>
          )}
          {activeTab !== 'map' && (
            <span><strong className="text-sky-300">M</strong> {language === 'en' ? 'Open Map' : 'Tsegulani Mapu'}</span>
          )}
          <span><strong className="text-white">ESC</strong> {language === 'en' ? 'Resume' : 'Pitirirani'}</span>
        </div>
        <span className="hidden sm:inline text-stone-500">
          {language === 'en' ? 'ZERO40 Command Center · Lilongwe 2063' : 'ZERO40 Bwalo · Lilongwe 2063'}
        </span>
      </footer>
    </div>
  );
}
