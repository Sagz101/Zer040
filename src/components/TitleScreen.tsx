import { useEffect, useState } from 'react';
import {
  CareerLevelId,
  DirectorateFleetId,
  GameMode,
  Language,
  LawVehicleChoice,
  PersistentProgress,
  PlayerCarId,
  PlayerRole,
} from '../types/game';
import { LEVEL_DEFS } from '../game/worldData';
import { ACHIEVEMENTS, LAUNCH_CARS, PLAYER_CARS, STARTER_UNLOCKED_CARS } from '../game/progressionData';
import { CAMPAIGN_CHAPTERS } from '../game/storyData';
import { isFlipSidesUnlocked } from '../game/roleProgression';
import { Zero40SaveV2 } from '../game/saveSystem';
import { TRANSLATIONS } from '../i18n/translations';
import { DEFAULT_KEY_BINDINGS } from '../game/gameConfig';
import { UI_CONFIG } from '../ui/design/uiConfig';
import { LoadingTipsBar, RecentActivityStrip } from '../ui/screens';
import { AndroidInstallButton } from './AndroidInstallButton';
import { getProfileInitials, type GamerProfile } from '../game/playerProfile';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  CarFront,
  Check,
  Flag,
  Flame,
  Globe,
  Lock,
  Map,
  Medal,
  Play,
  ScanLine,
  Settings,
  ShieldAlert,
  Trophy,
  Users,
  Wrench,
} from 'lucide-react';

interface TitleScreenProps {
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  selectedLevel: CareerLevelId;
  onSelectLevel: (level: CareerLevelId) => void;
  selectedRole: PlayerRole;
  onSelectRole: (role: PlayerRole) => void;
  selectedFleetId: DirectorateFleetId;
  onSelectFleetId: (fleetId: DirectorateFleetId) => void;
  selectedCarId?: PlayerCarId;
  onSelectCar?: (carId: PlayerCarId) => void;
  selectedLawVehicle?: LawVehicleChoice;
  onSelectLawVehicle?: (choice: LawVehicleChoice) => void;
  language: Language;
  onToggleLanguage?: () => void;
  progress: PersistentProgress;
  save: Zero40SaveV2;
  hardMode: boolean;
  onToggleHardMode: () => void;
  onResumeCheckpoint: () => void;
  onOpenGarage: () => void;
  onOpenAchievements: () => void;
  onOpenChallenges: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onStart: () => void;
  onOpenCoopLobby: () => void;
  onOpenMapFleet: () => void;
  profile?: GamerProfile;
  onOpenProfile?: () => void;
}

export function TitleScreen({
  selectedMode,
  onSelectMode,
  selectedLevel,
  onSelectLevel,
  selectedRole,
  onSelectRole,
  selectedFleetId,
  onSelectFleetId,
  selectedCarId,
  onSelectCar,
  selectedLawVehicle,
  onSelectLawVehicle,
  language,
  onToggleLanguage,
  progress,
  save,
  hardMode,
  onToggleHardMode,
  onResumeCheckpoint,
  onOpenGarage,
  onOpenAchievements,
  onOpenChallenges,
  onOpenSettings,
  onOpenHowToPlay,
  onStart,
  onOpenCoopLobby,
  onOpenMapFleet,
  profile,
  onOpenProfile,
}: TitleScreenProps) {
  const [view, setView] = useState<'home' | 'play'>('home');
  const [attractIdle, setAttractIdle] = useState(false);

  useEffect(() => {
    if (view !== 'home' || typeof window === 'undefined') return;
    let timer = window.setTimeout(() => setAttractIdle(true), UI_CONFIG.motion.attractIdleSec * 1000);
    const reset = () => {
      setAttractIdle(false);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAttractIdle(true), UI_CONFIG.motion.attractIdleSec * 1000);
    };
    window.addEventListener('pointerdown', reset);
    window.addEventListener('keydown', reset);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', reset);
      window.removeEventListener('keydown', reset);
    };
  }, [view]);
  const t = TRANSLATIONS[language];
  const unlockedAchCount = Object.values(save.achievements).filter((a) => a.unlocked).length;
  const activeCarId: PlayerCarId = selectedCarId ?? save.cosmetics.carModel ?? 'car_gt3';
  const activeLawVehicle: LawVehicleChoice = selectedLawVehicle ?? save.cosmetics.lawVehicleChoice ?? 'car';
  const flipSidesUnlocked = isFlipSidesUnlocked(progress.completedLevels, save.flipSidesUnlocked);

  const primaryModes: Array<{ id: 'career' | 'freeRoam'; title: string; desc: string }> = [
    {
      id: 'career',
      title: t.modeCareer,
      desc: t.modeCareerDesc,
    },
    {
      id: 'freeRoam',
      title: t.modeFreeRoam,
      desc: t.modeFreeRoamDesc,
    },
  ];

  const roles: Array<{
    id: PlayerRole;
    title: string;
    desc: string;
    accent: string;
    icon: typeof CarFront;
    isFlipSide: boolean;
  }> = [
    {
      id: 'driver',
      title: language === 'en' ? 'Courier (Tadala · LL 402 MW)' : 'Woyendetsa (Tadala · LL 402 MW)',
      desc: t.roleDriverDesc,
      accent: 'border-amber-400 bg-[#1c252b]/95 text-white',
      icon: CarFront,
      isFlipSide: false,
    },
    {
      id: 'police',
      title: t.rolePoliceTitle,
      desc: t.rolePoliceDesc,
      accent: 'border-teal-400 bg-[#11222e]/95 text-white',
      icon: ShieldAlert,
      isFlipSide: true,
    },
    {
      id: 'directorate',
      title: t.roleDirectorateTitle,
      desc: t.roleDirectorateDesc,
      accent: 'border-yellow-400 bg-[#1e1d10]/95 text-white',
      icon: ScanLine,
      isFlipSide: true,
    },
  ];

  const activeLevelDef = LEVEL_DEFS[selectedLevel];
  const activeChapter = CAMPAIGN_CHAPTERS[selectedLevel];

  const getStartButtonLabel = (): string => {
    if (selectedRole === 'police') {
      if (selectedMode === 'freeRoam') {
        return language === 'en' ? 'Start Police 990 Free Roam' : 'Yambani Patrol ya 990';
      }
      return language === 'en' ? 'Start Police 990 Intercept Op' : 'Yambani Ntchito ya Apolisi 990';
    }
    if (selectedRole === 'directorate') {
      if (selectedMode === 'freeRoam') {
        return language === 'en'
          ? `Start Directorate Free Roam (${selectedFleetId})`
          : `Yambani Patrol ya Directorate (${selectedFleetId})`;
      }
      return language === 'en'
        ? `Start Directorate Op (${selectedFleetId})`
        : `Yambani Directorate (${selectedFleetId})`;
    }
    if (selectedMode === 'freeRoam') {
      return language === 'en' ? 'Start Free Roam' : 'Yambani Ulendo Waufulu';
    }
    if (selectedMode === 'pursuitChallenge') {
      return language === 'en' ? 'Start Pursuit Challenge' : 'Yambani Mpikisano wa Kuthawa';
    }
    const levelName = language === 'en' ? activeLevelDef.titleEn : activeLevelDef.titleNy;
    return language === 'en' ? `Start ${levelName}` : `Yambani ${levelName}`;
  };

  if (view === 'home') {
    const primaryPlayLabel =
      selectedMode === 'career' && selectedRole === 'driver'
        ? language === 'en'
          ? `${t.startDrive} · Ch.${selectedLevel}: ${activeChapter.chapterTitleEn}`
          : `${t.startDrive} · Ch.${selectedLevel}: ${activeChapter.chapterTitleNy}`
        : `${t.startDrive} · ${getStartButtonLabel()}`;
    const completedChapterCount = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter(
      (level) => progress.completedLevels?.[level],
    ).length;

    const interactKeyLabel = DEFAULT_KEY_BINDINGS.interact.replace('Key', '');
    const boostKeyLabel = DEFAULT_KEY_BINDINGS.boost.replace('Left', '').toUpperCase();
    const roleStatusLabel = flipSidesUnlocked ? t.rolesReadyLabel : t.rolesLockedLabel;
    const quickKeys: Array<[string, string]> = [
      ['W A S D', t.briefKeyMove],
      [interactKeyLabel, t.briefKeyInteract],
      [boostKeyLabel, t.briefKeyBoost],
      ['ESC', t.briefKeyPause],
    ];

    return (
      <div
        data-ui-screen="title-home"
        className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-auto overflow-y-auto overscroll-contain safe-area-hud"
      >
        {/* Top Bar: Calm single-row navigation */}
        <header className="w-full shrink-0">
          <div className="chitenje-strip h-1 w-full rounded-full opacity-90" />
          <div className="flex items-center justify-between gap-3 pt-3">
            <div className="flex items-center gap-2.5 min-w-0 font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-stone-300/90 whitespace-nowrap">
              <span className="font-display font-bold tracking-[0.16em] text-white">ZERO40</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="hidden sm:inline truncate text-stone-400">{t.regionTag}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {profile && onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#091218]/85 hover:bg-[#112029] pl-1.5 pr-3 min-h-[44px] text-xs font-display font-bold text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label={language === 'en' ? 'Edit gamer profile' : 'Sinthani mbiri'}
                >
                  <span
                    className="flex h-7 w-7 items-center justify-center rounded-full border text-[10px] font-mono font-bold text-white shrink-0"
                    style={{ borderColor: profile.accentHex, backgroundColor: `${profile.accentHex}33` }}
                  >
                    {getProfileInitials(profile.displayName)}
                  </span>
                  <span className="max-w-[96px] truncate hidden sm:inline">{profile.displayName}</span>
                </button>
              )}
              <AndroidInstallButton language={language} />
              <button
                type="button"
                onClick={onOpenMapFleet}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#091218]/72 hover:bg-[#112029]/88 px-3 min-h-[44px] text-xs font-display font-semibold text-stone-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Map className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>{language === 'en' ? 'World Map' : 'Mapu'}</span>
              </button>
              {onToggleLanguage && (
                <button
                  type="button"
                  onClick={onToggleLanguage}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#091218]/80 hover:bg-[#112029] px-3 min-h-[44px] font-mono-tabular text-xs font-bold text-[#FEF3C7] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  aria-label="Toggle Language"
                >
                  <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{language === 'en' ? 'EN · Chichewa' : 'NY · English'}</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Hero Split: Open center viewport, balanced left lockup + right briefing */}
        <div className="w-full flex-1 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 py-4 sm:py-6">
          <div className="z40-home-hero w-full max-w-[540px] px-1 sm:px-4 flex flex-col justify-end lg:justify-center gap-5">
            {/* Editorial Brand Lockup */}
            <div className="space-y-3">
              <div className="font-mono-tabular text-[11px] uppercase tracking-[0.24em] text-amber-300">
                {t.titleSubtitle}
              </div>
              <svg
                viewBox="0 0 560 112"
                className="w-full max-w-[300px] sm:max-w-[390px] h-auto"
                role="img"
                aria-label="ZERO40 Malawi Pursuit"
              >
                <circle cx="48" cy="56" r="34" fill="#CE1126" opacity="0.95" />
                <path d="M20 56 A28 28 0 0 1 76 56 Z" fill="#F59E0B" />
                <rect x="14" y="60" width="68" height="7" rx="2" fill="#111619" />
                <rect x="14" y="70" width="68" height="7" rx="2" fill="#339E35" />
                <text
                  x="102"
                  y="64"
                  fontFamily="Chakra Petch, sans-serif"
                  fontWeight="700"
                  fontSize="64"
                  letterSpacing="5"
                >
                  <tspan fill="#F4F1EA">ZERO</tspan>
                  <tspan fill="#F59E0B">40</tspan>
                </text>
                <text
                  x="104"
                  y="94"
                  fill="#E2E8F0"
                  fontFamily="Chakra Petch, sans-serif"
                  fontWeight="600"
                  fontSize="15"
                  letterSpacing="5"
                >
                  MALAWI PURSUIT
                </text>
              </svg>
              <p className="text-sm text-stone-200/90 leading-relaxed max-w-[44ch]">
                {language === 'en'
                  ? 'A cloned LL 402 MW puts Auntie Mercy’s garage and three lakeside clinics on the block. Outrun the M1 ANPR grid, flip rival officers into witnesses, and fly the ledger past Lilongwe.'
                  : 'Nambala yabedwa ya LL 402 MW yaika garaji ya Auntie Mercy ndi zipatala zitatu pangozi. Thawani kamera za M1, pezani umboni, ndipo fikani ku Chisamba.'}
              </p>
            </div>

            {/* Primary Action Stack */}
            <div className="flex flex-col gap-2.5 max-w-sm">
              <button
                data-testid="career-start-button"
                onClick={onStart}
                className="group flex items-center justify-between gap-3 rounded-lg bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-[#091218] px-5 py-3.5 min-h-[54px] font-display text-sm sm:text-base font-bold uppercase tracking-wider shadow-[0_14px_34px_rgba(245,158,11,0.24)] transition-colors cursor-pointer"
              >
                <span className="truncate">{primaryPlayLabel}</span>
                <Play className="w-5 h-5 fill-current shrink-0 transition-transform group-hover:translate-x-0.5" />
              </button>

              {save.midRunCheckpoint && selectedRole === 'driver' && (
                <button
                  onClick={onResumeCheckpoint}
                  className="flex items-center justify-between gap-2 rounded-lg border border-teal-400/45 bg-[#091c18]/86 hover:bg-[#103029]/92 text-teal-100 px-4 py-2.5 min-h-[48px] font-display text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer"
                >
                  <span className="truncate">
                    {language === 'en'
                      ? `Resume Ch.${save.midRunCheckpoint.level} · ${save.midRunCheckpoint.labelEn}`
                      : `Pitirizani Ch.${save.midRunCheckpoint.level}`}
                  </span>
                  <Flag className="w-4 h-4 text-teal-400 shrink-0" />
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => setView('play')}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#091218]/78 hover:bg-[#12212b] text-amber-100 px-3.5 py-2.5 min-h-[48px] font-display text-xs font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span className="truncate">{language === 'en' ? 'Mission & Garage' : 'Ulendo & Garaji'}</span>
                  <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
                </button>

                <button
                  onClick={onOpenCoopLobby}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/15 bg-[#091218]/78 hover:bg-[#12212b] text-stone-100 px-3.5 py-2.5 min-h-[48px] font-display text-xs font-bold tracking-wide transition-colors cursor-pointer"
                >
                  <div className="text-left min-w-0">
                    <div className="truncate">{language === 'en' ? 'Online' : 'Pa Intaneti'}</div>
                    <div className="text-[9px] font-mono-tabular font-normal text-stone-400 truncate">
                      {t.comingSoonTag}
                    </div>
                  </div>
                  <Users className="w-4 h-4 text-teal-300 shrink-0" />
                </button>
              </div>

              <div className="flex items-center gap-4 pt-1 text-xs font-display font-semibold text-stone-300">
                <button
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-1 hover:text-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{language === 'en' ? 'Settings' : 'Zosintha'}</span>
                </button>
                <span aria-hidden="true" className="text-white/20">·</span>
                <button
                  onClick={onOpenHowToPlay}
                  className="inline-flex items-center gap-1.5 min-h-[44px] px-1 hover:text-teal-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <BookOpen className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  <span>{language === 'en' ? 'Drive + Hints' : 'Malangizo'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Operation Intel & Bilingual Deployment Brief */}
          <aside
            data-ui-panel="operation-intel"
            className="hidden lg:flex w-[min(36vw,440px)] flex-col gap-4 rounded-xl border border-white/12 bg-[#071117]/78 p-6 backdrop-blur-xl shadow-[0_24px_70px_rgba(0,0,0,0.45)]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-3 font-mono-tabular text-[11px] uppercase tracking-[0.2em]">
              <span className="text-teal-300 truncate">{t.fieldOpsLabel}</span>
              <span className="text-stone-400 shrink-0">CH.0{selectedLevel} · 0{completedChapterCount}/05</span>
            </div>

            <div>
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-amber-300">
                {t.activeCampaignLabel}
              </div>
              <h2 className="mt-1.5 font-display text-2xl font-bold leading-tight text-white [text-wrap:balance]">
                {language === 'en' ? activeChapter.chapterTitleEn : activeChapter.chapterTitleNy}
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-stone-300">
                {language === 'en'
                  ? 'Clear your late father’s cold-chain permit as Tadala, then flip sides to Police 990 (Sgt. Banda) or Directorate 040 (Insp. Kachingwe).'
                  : 'Yeretsani chilolezo cha bambo ake ngati Tadala, kenako tsegulani Apolisi 990 (Sgt. Banda) ndi Directorate 040 (Insp. Kachingwe).'}
              </p>

              <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-amber-400 transition-all"
                  style={{ width: `${Math.max(4, (completedChapterCount / 5) * 100)}%` }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 text-stone-300">
                  {flipSidesUnlocked ? (
                    <Check className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  )}
                  <span className="truncate">
                    {flipSidesUnlocked
                      ? language === 'en'
                        ? 'Police 990 & Directorate 040'
                        : 'Apolisi 990 ndi Directorate 040'
                      : t.flipSidesLockedNote}
                  </span>
                </span>
                <span className="font-mono-tabular text-[11px] font-bold text-amber-200 shrink-0">
                  {roleStatusLabel}
                </span>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4 space-y-2.5">
              <div className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-teal-300">
                {t.briefKicker}
              </div>
              <div className="font-display text-sm font-bold text-white">{t.briefTitle}</div>
              <p className="text-xs leading-relaxed text-stone-300">{t.briefDesc}</p>

              <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-1 text-[11px]">
                {quickKeys.map(([keyLabel, actionLabel]) => (
                  <div key={keyLabel} className="flex items-center justify-between gap-2 border-b border-white/8 pb-1.5">
                    <span className="text-stone-400 truncate">{actionLabel}</span>
                    <kbd className="font-mono-tabular font-bold text-amber-200 shrink-0">{keyLabel}</kbd>
                  </div>
                ))}
              </div>

              <p className="text-[11px] leading-relaxed text-stone-400">{t.briefCtrlNote}</p>
            </div>
          </aside>
        </div>

        {/* Console Launcher Recent Activity Strip + Rotating Tip (desktop & tablet) */}
        <div
          className={`hidden sm:flex flex-col gap-2 pb-1 transition-opacity duration-500 ${
            attractIdle ? 'opacity-25' : 'opacity-100'
          }`}
        >
          <RecentActivityStrip
            language={language}
            progress={progress}
            save={save}
            onOpenGarage={onOpenGarage}
            onOpenAchievements={onOpenAchievements}
          />
          <LoadingTipsBar language={language} />
        </div>

        {/* Mobile First Deployment Brief */}
        <section data-ui-panel="first-deployment" className="w-full max-w-lg pb-2 lg:hidden shrink-0">
          <div className="rounded-xl border border-white/12 bg-[#071117]/88 p-4 backdrop-blur-xl space-y-3">
            <div className="flex items-center justify-between gap-3 font-mono-tabular text-[10px] uppercase tracking-[0.2em]">
              <span className="text-teal-300">{t.briefKicker}</span>
              <span className="text-amber-200">CH.0{selectedLevel} · 0{completedChapterCount}/05</span>
            </div>
            <div>
              <div className="font-display text-sm font-bold text-white">{t.briefTitle}</div>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">{t.briefDesc}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {quickKeys.slice(0, 3).map(([key, label]) => (
                <div key={key} className="rounded-lg border border-white/10 bg-black/25 px-2.5 py-2">
                  <div className="font-mono-tabular text-xs font-bold text-amber-200">{key}</div>
                  <div className="mt-0.5 text-[10px] text-stone-400 truncate">{label}</div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenMapFleet}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#0f1d26] hover:bg-[#162936] text-xs font-display font-bold text-teal-200 transition-colors cursor-pointer"
            >
              <Map className="h-4 w-4" />
              <span>{t.briefWorldMapBtn}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  const isFreeRoamCluster = selectedMode === 'freeRoam' || selectedMode === 'pursuitChallenge';

  return (
    <div data-ui-screen="mission-setup" className="absolute inset-0 z-20 flex flex-col justify-between bg-[#0b1215]/95 backdrop-blur-[2px] pointer-events-auto overflow-y-auto overscroll-contain safe-area-hud">
      <div className="chitenje-strip h-1.5 w-full rounded-full max-w-5xl mx-auto mb-2 shrink-0" />

      {/* Top Bar: Back + Header + Secondary Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => setView('home')}
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#10191f] hover:bg-[#18262f] px-3.5 min-h-[44px] font-display text-xs font-bold text-stone-100 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{language === 'en' ? 'Menu' : 'Kubwerera'}</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-lg sm:text-2xl font-bold text-white tracking-wide truncate">
              ZERO<span className="text-amber-400">40</span> · {language === 'en' ? 'MISSION SETUP' : 'KONZANI ULENDO'}
            </h1>
            <div className="text-xs font-mono-tabular text-stone-400 truncate">
              MK {progress.cash.toLocaleString()} · {save.collectibles.length}/18 {language === 'en' ? 'Collectibles' : 'Zolemba'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleLanguage && (
            <button
              type="button"
              onClick={onToggleLanguage}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3 min-h-[44px] text-xs font-mono-tabular font-bold text-[#FEF3C7] cursor-pointer whitespace-nowrap shrink-0"
            >
              <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span>{language.toUpperCase()}</span>
            </button>
          )}
          <button
            onClick={onOpenGarage}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[44px] text-xs font-semibold text-amber-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{language === 'en' ? 'Garage & Radio' : 'Garaji & Wailesi'}</span>
          </button>
          <button
            onClick={onOpenMapFleet}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[44px] text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Map className="w-4 h-4 text-teal-400 shrink-0" />
            <span>{language === 'en' ? 'Map & Fleets' : 'Mapu & Ndege'}</span>
          </button>
          <button
            onClick={onOpenChallenges}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[44px] text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Calendar className="w-4 h-4 text-teal-400 shrink-0" />
            <span>{language === 'en' ? 'Challenges' : 'Mpikisano'}</span>
          </button>
          <button
            onClick={onOpenAchievements}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[44px] text-xs font-semibold text-stone-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono-tabular">
              {unlockedAchCount}/{ACHIEVEMENTS.length}
            </span>
          </button>
        </div>
      </div>

      {/* Main Selection Body */}
      <div className="max-w-5xl w-full mx-auto my-auto py-3 space-y-4">
        {/* Step 1: Primary Modes (Career + Free Roam w/ Pursuit Challenge folded inside) */}
        <div>
          <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-stone-400 mb-1.5">
            1 · {language === 'en' ? 'Select Mode' : 'Sankhani Mtundu wa Ulendo'}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {primaryModes.map((m) => {
              const active = m.id === 'career' ? selectedMode === 'career' : isFreeRoamCluster;
              return (
                <div
                  key={m.id}
                  className={`rounded-xl border p-3 transition-colors ${
                    active
                      ? 'border-amber-400 bg-[#182227]/95 text-white'
                      : 'border-white/15 bg-[#0e161a]/90 text-stone-300 hover:border-white/35'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className="w-full text-left cursor-pointer min-h-[44px]"
                  >
                    <div className="font-display text-sm font-bold tracking-wide mb-1">{m.title}</div>
                    <div className="text-[11px] text-stone-400 leading-snug">{m.desc}</div>
                  </button>
                  {m.id === 'freeRoam' && isFreeRoamCluster && (
                    <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onSelectMode('freeRoam')}
                        className={`rounded-lg px-3 min-h-[44px] text-xs font-display font-bold cursor-pointer ${
                          selectedMode === 'freeRoam'
                            ? 'bg-teal-500 text-[#0b1215]'
                            : 'bg-[#111b20] text-stone-300 border border-white/15'
                        }`}
                      >
                        {t.modeFreeRoam}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectMode('pursuitChallenge');
                          if (selectedRole !== 'driver') onSelectRole('driver');
                        }}
                        className={`rounded-lg px-3 min-h-[44px] text-xs font-display font-bold cursor-pointer ${
                          selectedMode === 'pursuitChallenge'
                            ? 'bg-amber-500 text-[#0b1215]'
                            : 'bg-[#111b20] text-stone-300 border border-white/15'
                        }`}
                      >
                        {t.modeChallenge}
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Step 2: Role + Flip Sides Gating */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-stone-400">
              2 · {t.selectRoleLabel}
            </div>
            <span className="text-[11px] font-mono-tabular text-teal-300">
              {flipSidesUnlocked
                ? `${t.flipSidesTitle}: ${language === 'en' ? 'Unlocked' : 'Yotseguka'}`
                : `${t.flipSidesTitle}: ${t.flipSidesLockedNote}`}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {roles.map((r) => {
              const Icon = r.icon;
              const active = selectedRole === r.id;
              const lockedByChapter = r.isFlipSide && !flipSidesUnlocked;
              const disabledForMode = (selectedMode === 'pursuitChallenge' && r.id !== 'driver') || lockedByChapter;
              return (
                <button
                  key={r.id}
                  disabled={disabledForMode}
                  data-role-card={r.id}
                  data-role-unlocked={!lockedByChapter}
                  aria-pressed={active}
                  onClick={() => onSelectRole(r.id)}
                  className={`text-left rounded-xl border p-3 min-h-[62px] transition-colors ${
                    disabledForMode
                      ? 'border-white/10 bg-[#0b1013]/60 text-stone-500 opacity-60 cursor-not-allowed'
                      : active
                        ? `${r.accent} cursor-pointer`
                        : 'border-white/15 bg-[#0e161a]/90 text-stone-300 hover:border-white/35 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-display text-xs font-bold tracking-wide mb-1">
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>{r.title}</span>
                    </span>
                    {r.isFlipSide && (
                      <span className="inline-flex items-center gap-1 rounded bg-white/10 px-1.5 py-0.5 font-mono-tabular text-[9px] text-amber-300 shrink-0">
                        {lockedByChapter && <Lock className="w-3 h-3" />}
                        {t.flipSidesTitle}
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-stone-400 leading-snug line-clamp-2">
                    {lockedByChapter ? t.flipSidesLockedNote : r.desc}
                  </div>
                </button>
              );
            })}
          </div>

          {(selectedRole === 'police' || selectedRole === 'directorate') && (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-teal-400/30 bg-[#0d1822]/90 px-3 py-2 text-xs">
              <span className="text-teal-300 font-semibold">
                {language === 'en' ? 'Patrol Unit:' : 'Galimoto ya Patrol:'}
              </span>
              {(
                [
                  ['car', language === 'en' ? '4×4 Patrol Vehicle' : 'Galimoto ya 4×4'],
                  ['hoverBike', language === 'en' ? 'Hover Bike Interceptor' : 'Njinga ya Hover'],
                ] as Array<[LawVehicleChoice, string]>
              ).map(([choiceId, label]) => (
                <button
                  key={choiceId}
                  onClick={() => onSelectLawVehicle?.(choiceId)}
                  className={`rounded-lg px-3 min-h-[44px] font-display font-bold cursor-pointer ${
                    activeLawVehicle === choiceId
                      ? 'bg-teal-400 text-[#0b1215]'
                      : 'bg-white/10 text-stone-300 hover:bg-white/20'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {selectedRole === 'directorate' && (
            <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-yellow-400/30 bg-[#15180d]/90 px-3 py-2 text-xs">
              <span className="text-yellow-300 font-semibold">{t.fleetUnitLabel}:</span>
              {(['040 MG 001', '040 MG 002', '040 MG 003'] as DirectorateFleetId[]).map((fid) => (
                <button
                  key={fid}
                  onClick={() => onSelectFleetId(fid)}
                  className={`rounded-lg px-3 min-h-[44px] font-mono-tabular font-bold cursor-pointer ${
                    selectedFleetId === fid
                      ? 'bg-yellow-400 text-[#0c1215]'
                      : 'bg-white/10 text-stone-300 hover:bg-white/20'
                  }`}
                >
                  {fid}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Driver Car Selection (5 Distinct Launch Cars) */}
        {selectedRole === 'driver' && (() => {
          const unlockedCars = save.cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS;
          const highestCleared = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter((l) => progress.completedLevels?.[l]).length;
          return (
            <div className="rounded-xl border border-white/15 bg-[#0d1519]/95 p-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-stone-400">
                  {language === 'en'
                    ? `Launch Fleet · ${LAUNCH_CARS.length} Handling Identities (${unlockedCars.length}/${PLAYER_CARS.length} Unlocked)`
                    : `Magalimoto Oyambira · ${LAUNCH_CARS.length} (${unlockedCars.length}/${PLAYER_CARS.length})`}
                </div>
                <span className="text-[11px] font-mono-tabular text-amber-300">
                  {PLAYER_CARS.find((c) => c.id === activeCarId)?.[language === 'en' ? 'nameEn' : 'nameNy']}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                {LAUNCH_CARS.map((car) => {
                  const isUnlocked = unlockedCars.includes(car.id) || car.unlockCostMk === 0;
                  const reqLevel = car.unlockLevel ?? 1;
                  const chapterMet = highestCleared + 1 >= reqLevel;
                  const canAfford = progress.cash >= car.unlockCostMk;
                  const canBuy = !isUnlocked && chapterMet && canAfford;
                  const active = activeCarId === car.id;
                  const swatch = `#${car.defaultHex.toString(16).padStart(6, '0')}`;
                  const spdPct = Math.round(((car.topSpeedMult - 0.82) / 0.3) * 100);
                  const gripPct = Math.round(((car.tarmacGripMult * 0.5 + car.gravelGripMult * 0.5 - 0.88) / 0.28) * 100);
                  const stlPct = (car.stealthStat ?? 5) * 10;
                  return (
                    <button
                      key={car.id}
                      disabled={!isUnlocked && !canBuy}
                      onClick={() => onSelectCar?.(car.id)}
                      className={`text-left rounded-lg border px-2.5 py-2 min-h-[44px] transition-colors ${
                        active
                          ? 'border-amber-400 bg-[#232012] text-white cursor-pointer'
                          : isUnlocked || canBuy
                            ? 'border-white/15 bg-[#0b1216] text-stone-300 hover:border-white/35 cursor-pointer'
                            : 'border-white/10 bg-[#080e11] text-stone-500 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-sm border border-white/30 shrink-0"
                          style={{ backgroundColor: swatch }}
                        />
                        <span className="font-display text-xs font-bold truncate">
                          {language === 'en' ? car.nameEn : car.nameNy}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-stone-400 truncate">
                        {isUnlocked
                          ? language === 'en'
                            ? car.classEn
                            : car.classNy
                          : !chapterMet
                            ? `Clear Ch.${reqLevel - 1}`
                            : `MK ${car.unlockCostMk.toLocaleString()}`}
                      </div>
                      <div className="mt-1.5 grid grid-cols-3 gap-1 text-[9px] font-mono-tabular text-stone-400">
                        <div className="h-1 rounded bg-stone-800 overflow-hidden" title="Speed">
                          <div className="h-full bg-amber-400" style={{ width: `${Math.max(25, Math.min(100, spdPct))}%` }} />
                        </div>
                        <div className="h-1 rounded bg-stone-800 overflow-hidden" title="Grip">
                          <div className="h-full bg-teal-400" style={{ width: `${Math.max(25, Math.min(100, gripPct))}%` }} />
                        </div>
                        <div className="h-1 rounded bg-stone-800 overflow-hidden" title="Stealth">
                          <div className="h-full bg-[#FEF3C7]" style={{ width: `${Math.max(25, Math.min(100, stlPct))}%` }} />
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Step 3: Career Levels + Selected Level Mission Description */}
        {selectedRole === 'driver' && selectedMode === 'career' && (
          <div className="rounded-xl border border-white/15 bg-[#0d1519]/95 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-mono-tabular uppercase tracking-wider text-stone-400">
                3 · {t.selectLevelLabel}
              </div>
              <button
                onClick={onToggleHardMode}
                className={`flex items-center gap-1.5 rounded-lg px-3 min-h-[44px] text-xs font-bold cursor-pointer border ${
                  hardMode
                    ? 'border-red-400 bg-red-950/70 text-red-200'
                    : 'border-white/15 bg-[#131d22] text-stone-300 hover:text-white'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                <span>
                  {language === 'en'
                    ? `Hard Mode: ${hardMode ? 'ON (+1 Pursuit)' : 'OFF'}`
                    : `Mulingo Wovuta: ${hardMode ? 'ON (+1 Apolisi)' : 'OFF'}`}
                </span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as CareerLevelId[]).map((lvlId) => {
                const lvl = LEVEL_DEFS[lvlId];
                const active = selectedLevel === lvlId;
                const done = Boolean(progress.completedLevels?.[lvlId]);
                const prevDone =
                  lvlId === 1 ? true : Boolean(progress.completedLevels?.[(lvlId - 1) as CareerLevelId]);
                const unlocked = prevDone || done || Boolean(save.hardModeUnlocked);
                const medalRec = save.levelMedals[lvlId];
                const medalColor =
                  medalRec?.medal === 'gold'
                    ? 'text-amber-400'
                    : medalRec?.medal === 'silver'
                      ? 'text-slate-300'
                      : medalRec?.medal === 'bronze'
                        ? 'text-orange-400'
                        : 'text-stone-600';
                return (
                  <button
                    key={lvlId}
                    disabled={!unlocked}
                    onClick={() => onSelectLevel(lvlId)}
                    className={`text-left rounded-xl border px-3 py-2.5 min-h-[56px] transition-colors ${
                      !unlocked
                        ? 'border-white/10 bg-[#080e11] text-stone-500 opacity-65 cursor-not-allowed'
                        : active
                          ? 'border-amber-400 bg-[#232012] text-white shadow-md cursor-pointer'
                          : 'border-white/15 bg-[#0b1216] text-stone-300 hover:border-white/35 cursor-pointer'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 font-display text-xs font-bold">
                      <span className="truncate">{language === 'en' ? lvl.titleEn : lvl.titleNy}</span>
                      <span className="flex items-center gap-0.5 shrink-0">
                        {!unlocked && <Lock className="w-3.5 h-3.5 text-stone-500" />}
                        {unlocked && medalRec && medalRec.medal !== 'none' && (
                          <Medal className={`w-3.5 h-3.5 ${medalColor}`} />
                        )}
                        {done && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      </span>
                    </div>
                    <div className="mt-1 text-[10px] font-mono-tabular text-stone-400 truncate">
                      {!unlocked
                        ? language === 'en'
                          ? `Clear Ch.${lvlId - 1} to unlock`
                          : `Malizani Gawo ${lvlId - 1}`
                        : `${lvl.checkpoint ? t.checkpointLabel : language === 'en' ? 'Air Escape' : 'Kuwuluka'} · ${t.maxPursuitLabel} ${lvl.maxPursuitVehicles + (hardMode ? 1 : 0)}`}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Level Mission Briefing */}
            <div className="rounded-xl border border-amber-400/30 bg-[#121a1e] p-3 text-xs space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-bold text-amber-300">
                  {language === 'en' ? activeLevelDef.titleEn : activeLevelDef.titleNy} —{' '}
                  {language === 'en' ? activeChapter.chapterTitleEn : activeChapter.chapterTitleNy}
                </span>
                <span className="font-mono-tabular text-[11px] text-stone-400">
                  {save.levelNoPursuitCleared[selectedLevel]
                    ? language === 'en'
                      ? '0-Pursuit Clear Achieved'
                      : 'Mwamaliza Popanda Apolisi'
                    : selectedLevel < 5
                      ? language === 'en'
                        ? 'Completable with 0 pursuit'
                        : 'Chingatheke popanda apolisi'
                      : language === 'en'
                        ? 'Dornier 228 Finale'
                        : 'Ulendo Womaliza wa Ndege'}
                </span>
              </div>
              <p className="text-stone-200 leading-snug">
                {language === 'en' ? activeLevelDef.subtitleEn : activeLevelDef.subtitleNy}
              </p>
              <p className="text-stone-400 text-[11px] leading-snug">
                {language === 'en' ? activeChapter.miniObjectiveEn : activeChapter.miniObjectiveNy}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Primary Action Bar */}
      <div className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={onStart}
            className="flex items-center gap-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c1215] font-display font-bold text-base px-6 py-3 min-h-[52px] transition-colors cursor-pointer shadow-xl"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{getStartButtonLabel()}</span>
          </button>

          {save.midRunCheckpoint && selectedRole === 'driver' && (
            <button
              onClick={onResumeCheckpoint}
              className="flex items-center gap-2 rounded-xl border border-emerald-400/60 bg-[#0d2419] hover:bg-[#143726] text-emerald-200 font-display font-bold text-xs px-4 py-3 min-h-[52px] transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4 text-emerald-400" />
              <span>
                Resume Ch.{save.midRunCheckpoint.level} (
                {language === 'en' ? save.midRunCheckpoint.labelEn : save.midRunCheckpoint.labelNy})
              </span>
            </button>
          )}
        </div>

        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#10191f] hover:bg-[#18262f] px-4 min-h-[48px] text-xs font-semibold text-stone-200 cursor-pointer"
        >
          <Settings className="w-4 h-4 text-amber-400" />
          <span>{language === 'en' ? 'Settings & Controls' : 'Zosintha'}</span>
        </button>
      </div>
    </div>
  );
}
