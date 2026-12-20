import { useState } from 'react';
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
}: TitleScreenProps) {
  const [view, setView] = useState<'home' | 'play'>('home');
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

    return (
      <div data-ui-screen="title-home" className="absolute inset-0 z-20 flex flex-col justify-between bg-gradient-to-tr from-[#0b1215]/92 via-[#0b1215]/40 to-transparent pointer-events-auto overflow-y-auto safe-area-hud">
        <div className="w-full">
          <div className="chitenje-strip h-1.5 w-full rounded-full opacity-90" />
          <div className="flex items-center justify-end pt-3">
            {onToggleLanguage && (
              <button
                type="button"
                onClick={onToggleLanguage}
                className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0b1215]/85 hover:bg-[#132026] px-3 min-h-[44px] font-mono-tabular text-xs font-bold text-[#FEF3C7] cursor-pointer"
                aria-label="Toggle Language"
              >
                <Globe className="w-3.5 h-3.5 text-amber-400" />
                <span>{language === 'en' ? 'EN · Chichewa' : 'NY · English'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="w-full max-w-lg px-2 sm:px-6 pb-4 sm:pb-8 pt-4 flex flex-col justify-end gap-5">
          {/* Editorial Brand Lockup with open sky visibility */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2.5 font-mono-tabular text-[11px] uppercase tracking-[0.26em] text-amber-300/90">
              <span className="inline-block w-6 h-[2px] bg-amber-400" />
              <span>{t.titleSubtitle}</span>
            </div>
            <svg
              viewBox="0 0 560 112"
              className="w-full max-w-[320px] sm:max-w-[390px] h-auto drop-shadow-[0_6px_24px_rgba(0,0,0,0.65)]"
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
            <p className="text-xs sm:text-sm text-[#FEF3C7]/85 leading-relaxed max-w-md border-l border-amber-400/60 pl-3.5">
              {language === 'en'
                ? 'A cloned LL 402 MW puts Auntie Mercy’s garage and three lakeside clinics on the block. Outrun the M1 ANPR grid, flip rival officers into witnesses, and fly the ledger past Lilongwe.'
                : 'Nambala yabedwa ya LL 402 MW yaika garaji ya Auntie Mercy ndi zipatala zitatu pangozi. Thawani kamera za M1, pezani umboni, ndipo fikani ku Chisamba.'}
            </p>
          </div>

          {/* Focused Action Rail */}
          <div className="flex flex-col gap-2 max-w-sm">
            <button
              data-testid="career-start-button"
              onClick={onStart}
              className="group flex items-center justify-between gap-3 rounded-md bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-[#0b1215] px-5 py-3.5 min-h-[54px] font-display text-sm sm:text-base font-bold uppercase tracking-wider shadow-[0_12px_30px_rgba(245,158,11,0.28)] transition cursor-pointer"
            >
              <span className="truncate">{primaryPlayLabel}</span>
              <Play className="w-5 h-5 fill-current shrink-0 transition-transform group-hover:translate-x-0.5" />
            </button>

            {save.midRunCheckpoint && selectedRole === 'driver' && (
              <button
                onClick={onResumeCheckpoint}
                className="flex items-center justify-between rounded-md border border-teal-400/45 bg-[#091c18]/80 hover:bg-[#103029]/90 text-teal-100 px-4 py-2.5 min-h-[48px] font-display text-xs font-bold uppercase tracking-wider transition cursor-pointer"
              >
                <span className="truncate">
                  {language === 'en'
                    ? `Resume Ch.${save.midRunCheckpoint.level} · ${save.midRunCheckpoint.labelEn}`
                    : `Pitirizani Ch.${save.midRunCheckpoint.level}`}
                </span>
                <Flag className="w-4 h-4 text-teal-400 shrink-0" />
              </button>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={() => setView('play')}
                className="flex items-center justify-between rounded-md border border-white/15 bg-[#0b1215]/80 hover:bg-[#132026]/90 text-amber-100 px-3.5 py-2.5 min-h-[48px] font-display text-xs font-bold tracking-wide transition cursor-pointer"
              >
                <span className="truncate">{language === 'en' ? 'Mission Setup & Garage' : 'Ulendo & Garaji'}</span>
                <Wrench className="w-4 h-4 text-amber-400 shrink-0" />
              </button>

              <button
                onClick={onOpenCoopLobby}
                className="flex items-center justify-between gap-2 rounded-md border border-white/15 bg-[#0b1215]/80 hover:bg-[#132026]/90 text-stone-100 px-3.5 py-2.5 min-h-[48px] font-display text-xs font-bold tracking-wide transition cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <div className="truncate">{language === 'en' ? 'Online' : 'Pa Intaneti'}</div>
                  <div className="text-[9px] font-mono-tabular font-normal text-amber-300/85 truncate">
                    {t.comingSoonTag}
                  </div>
                </div>
                <Users className="w-4 h-4 text-teal-400 shrink-0" />
              </button>
            </div>

            <div className="flex items-center gap-4 pt-1 text-xs font-display font-semibold text-stone-300">
              <button
                onClick={onOpenSettings}
                className="flex items-center gap-1.5 min-h-[44px] px-1 hover:text-amber-300 transition cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{language === 'en' ? 'Settings' : 'Zosintha'}</span>
              </button>
              <span className="text-white/20">/</span>
              <button
                onClick={onOpenHowToPlay}
                className="flex items-center gap-1.5 min-h-[44px] px-1 hover:text-teal-300 transition cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-teal-400 shrink-0" />
                <span>{language === 'en' ? 'Drive + Hints' : 'Malangizo'}</span>
              </button>
            </div>
          </div>
        </div>

        <section data-ui-panel="first-deployment" className="w-full max-w-lg px-2 sm:px-6 pb-3 lg:hidden">
          <div className="rounded-xl border border-teal-300/20 bg-[#07131a]/88 p-3.5 shadow-xl backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-teal-200">
                {language === 'en' ? 'Your first deployment' : 'Ulendo wanu woyamba'}
              </div>
              <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-2 py-1 text-[9px] font-mono-tabular text-amber-200">CH.01</span>
            </div>
            <div className="mt-1 font-display text-sm font-bold text-white">
              {language === 'en' ? 'Auntie Mercy’s Capital Garage' : 'Garaji ya Auntie Mercy'}
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
              {language === 'en'
                ? 'You begin on foot beside your starter vehicle in the Capital Garage. Speak with Mercy, get into the car, then follow the M1 route.'
                : 'Mwayambira pafupi ndi galimoto yanu ku Capital Garage. Lankhulani ndi Mercy, lowani m’galimoto, kenako tsatirani msewu wa M1.'}
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {[
                ['W A S D', language === 'en' ? 'Move / drive' : 'Yendani'],
                [DEFAULT_KEY_BINDINGS.interact.replace('Key', ''), language === 'en' ? 'Interact' : 'Lowani'],
                [DEFAULT_KEY_BINDINGS.boost.replace('Left', ''), language === 'en' ? 'Boost' : 'Limbikitsani'],
              ].map(([key, label]) => (
                <div key={key} className="rounded-lg border border-white/10 bg-black/20 px-2 py-2">
                  <div className="font-mono-tabular text-xs font-bold text-amber-200">{key}</div>
                  <div className="mt-0.5 text-[9px] text-stone-400">{label}</div>
                </div>
              ))}
            </div>
            <button onClick={onOpenMapFleet} className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-teal-300/25 bg-teal-300/10 text-xs font-bold text-teal-100 hover:bg-teal-300/15">
              <Map className="h-4 w-4" /> {language === 'en' ? 'Explore the world map' : 'Onani mapu a dziko'}
            </button>
          </div>
        </section>

        <aside data-ui-panel="operation-intel" className="hidden lg:flex absolute right-[clamp(24px,5vw,76px)] top-1/2 -translate-y-1/2 w-[min(39vw,510px)] flex-col gap-5 pointer-events-none">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div className="flex items-center gap-2 text-[10px] font-mono-tabular uppercase tracking-[0.28em] text-teal-200">
              <span className="h-1.5 w-1.5 rounded-full bg-teal-300 shadow-[0_0_12px_rgba(94,234,212,.9)]" />
              {language === 'en' ? 'Field operations · Malawi' : 'Ntchito · Malawi'}
            </div>
            <span className="text-[10px] font-mono-tabular tracking-widest text-stone-500">Z40 / 01</span>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#07131a]/70 p-5 shadow-[0_24px_80px_rgba(0,0,0,.42)] backdrop-blur-xl">
            <div className="absolute -right-12 -top-16 h-64 w-64 rounded-full border border-teal-300/10" />
            <div className="absolute -right-4 -top-8 h-48 w-48 rounded-full border border-teal-300/10" />
            <div className="absolute right-8 top-8 h-32 w-32 rounded-full border border-amber-300/10" />
            <div className="relative z-10">
              <div className="text-[10px] font-mono-tabular uppercase tracking-[0.24em] text-amber-300">
                {language === 'en' ? 'Active campaign' : 'Ntchito yomwe ilipo'}
              </div>
              <h2 className="mt-2 max-w-sm font-display text-3xl font-bold leading-tight tracking-wide text-white">
                {language === 'en' ? activeChapter.chapterTitleEn : activeChapter.chapterTitleNy}
              </h2>
              <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-300">
                {language === 'en'
                  ? 'Clear your late father’s cold-chain permit as Tadala, then flip sides to Police 990 (Sgt. Banda) or Directorate 040 (Insp. Kachingwe).'
                  : 'Yeretsani chilolezo cha bambo ake ngati Tadala, kenako tsegulani Apolisi 990 (Sgt. Banda) ndi Directorate 040 (Insp. Kachingwe).'}
              </p>

              <div className="mt-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-[9px] font-mono-tabular uppercase tracking-[0.22em] text-stone-500">
                    {language === 'en' ? 'Campaign progress' : 'Mmene ntchito yayendera'}
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold text-white">
                    {completedChapterCount}<span className="text-stone-500"> / 5</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] font-mono-tabular uppercase tracking-[0.2em] text-stone-500">
                    {language === 'en' ? 'Operating area' : 'Malo'}
                  </div>
                  <div className="mt-1 text-xs font-semibold tracking-wider text-teal-200">LILONGWE · MW</div>
                </div>
              </div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-gradient-to-r from-teal-400 to-amber-400 transition-all" style={{ width: (completedChapterCount / 5) * 100 + '%' }} />
              </div>

              <div className={flipSidesUnlocked ? 'mt-5 flex items-center gap-3 rounded-xl border border-teal-300/30 bg-teal-300/10 px-3.5 py-3' : 'mt-5 flex items-center gap-3 rounded-xl border border-amber-300/25 bg-amber-300/5 px-3.5 py-3'}>
                <div className={flipSidesUnlocked ? 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-300/15 text-teal-200' : 'flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-300/10 text-amber-200'}>
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[9px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400">
                    {language === 'en' ? 'Police 990 / Directorate 040' : 'Apolisi 990 / Directorate 040'}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-white">
                    {flipSidesUnlocked
                      ? language === 'en' ? 'Law-enforcement roles unlocked' : 'Magawo a apolisi atsegulidwa'
                      : language === 'en' ? 'Unlock by completing Chapter 1' : 'Malizani Mutu 1 kuti mutsegule'}
                  </div>
                </div>
                <div className="ml-auto text-[9px] font-mono-tabular text-amber-200">
                  {flipSidesUnlocked ? 'READY' : 'LOCKED'}
                </div>
              </div>
            </div>
          </div>
          <div className="relative overflow-hidden rounded-xl border border-teal-300/20 bg-[#07131a]/78 p-4 backdrop-blur-xl">
            <div className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-teal-200">FIRST DEPLOYMENT BRIEF</div>
            <div className="mt-1 font-display text-base font-bold text-white">Auntie Mercy's Capital Garage</div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">You start on foot at the garage, beside your starter vehicle. Meet Mercy, enter the car and follow the M1 southbound through the ANPR gantry.</p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
              <div className="rounded-lg border border-white/10 bg-black/20 p-2"><span className="font-mono-tabular font-bold text-amber-200">W A S D</span><span className="ml-2 text-stone-400">Move / drive</span></div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-2"><span className="font-mono-tabular font-bold text-amber-200">{DEFAULT_KEY_BINDINGS.interact.replace('Key', '')}</span><span className="ml-2 text-stone-400">Interact</span></div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-2"><span className="font-mono-tabular font-bold text-amber-200">SHIFT</span><span className="ml-2 text-stone-400">Boost</span></div>
              <div className="rounded-lg border border-white/10 bg-black/20 p-2"><span className="font-mono-tabular font-bold text-amber-200">ESC</span><span className="ml-2 text-stone-400">Pause</span></div>
            </div>
            <p className="mt-2 text-[10px] leading-relaxed text-stone-400">Touch controls appear on touch devices. A connected gamepad can be used without restarting. Re-map keys and adjust control size in Settings.</p>
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono-tabular uppercase tracking-[0.2em] text-stone-500">
            <span>ZERO40 · MALAWI PURSUIT</span>
            <span>CAPITAL REGION / 13°58′S</span>
          </div>
        </aside>
      </div>
    );
  }

  const isFreeRoamCluster = selectedMode === 'freeRoam' || selectedMode === 'pursuitChallenge';

  return (
    <div data-ui-screen="mission-setup" className="absolute inset-0 z-20 flex flex-col justify-between bg-[#0b1215]/95 backdrop-blur-[2px] pointer-events-auto overflow-y-auto safe-area-hud">
      <div className="chitenje-strip h-1.5 w-full rounded-full max-w-5xl mx-auto mb-2 shrink-0" />

      {/* Top Bar: Back + Header + Secondary Shortcuts */}
      <div className="flex flex-wrap items-center justify-between gap-2 max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setView('home')}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-[#10191f] hover:bg-[#18262f] px-3.5 min-h-[48px] font-display text-xs font-bold text-stone-100 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-amber-400" />
            <span>{language === 'en' ? 'Menu' : 'Kubwerera'}</span>
          </button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-white tracking-wide">
              ZERO<span className="text-amber-400">40</span> · {language === 'en' ? 'MISSION SETUP' : 'KONZANI ULENDO'}
            </h1>
            <div className="text-xs font-mono-tabular text-stone-400">
              MK {progress.cash.toLocaleString()} · {save.collectibles.length}/18 {language === 'en' ? 'Collectibles' : 'Zolemba'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onToggleLanguage && (
            <button
              type="button"
              onClick={onToggleLanguage}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3 min-h-[48px] text-xs font-mono-tabular font-bold text-[#FEF3C7] cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-amber-400" />
              <span>{language.toUpperCase()}</span>
            </button>
          )}
          <button
            onClick={onOpenGarage}
            className="flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[48px] text-xs font-semibold text-amber-200 cursor-pointer"
          >
            <Wrench className="w-4 h-4 text-amber-400" />
            <span>{language === 'en' ? 'Garage & Radio' : 'Garaji & Wailesi'}</span>
          </button>
          <button
            onClick={onOpenMapFleet}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[48px] text-xs font-semibold text-stone-200 cursor-pointer"
          >
            <Map className="w-4 h-4 text-teal-400" />
            <span>{language === 'en' ? 'Map & Fleets' : 'Mapu & Ndege'}</span>
          </button>
          <button
            onClick={onOpenChallenges}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[48px] text-xs font-semibold text-stone-200 cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-teal-400" />
            <span>{language === 'en' ? 'Challenges' : 'Mpikisano'}</span>
          </button>
          <button
            onClick={onOpenAchievements}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#121a1e] hover:bg-[#1a262c] px-3.5 min-h-[48px] text-xs font-semibold text-stone-200 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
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
