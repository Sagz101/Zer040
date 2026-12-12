import { useState } from 'react';
import {
  CareerLevelId,
  GameOverReason,
  Language,
  PlayerRole,
  RunResultDetails,
  TelemetrySnapshot,
} from '../types/game';
import { CAMPAIGN_CHAPTERS } from '../game/storyData';
import { TRANSLATIONS } from '../i18n/translations';
import { evaluateMissionDebrief } from '../game/missionDebrief';
import {
  AlertOctagon,
  Award,
  Briefcase,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Compass,
  Flag,
  Home,
  Lock,
  Map,
  Play,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sun,
  Users,
  Wind,
  Wrench,
} from 'lucide-react';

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
  hasCheckpoint?: boolean;
  atmosphereLocked?: boolean;
  initialShowObjective?: boolean;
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
  hasCheckpoint = false,
  atmosphereLocked = false,
  initialShowObjective = false,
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
}: PauseGameOverModalProps) {
  const t = TRANSLATIONS[language];
  const [showObjectivePanel, setShowObjectivePanel] = useState(initialShowObjective);
  const resolvedReason = details?.reason || reason;
  const effectiveRole = details?.playerRole || playerRole;
  const isLawVictory =
    effectiveRole !== 'driver' &&
    (details?.winnerFaction === 'law' || resolvedReason === 'stoppedClean' || resolvedReason === 'captured');

  const getFailureCopy = (r?: GameOverReason): { title: string; desc: string } => {
    if (isLawVictory) {
      if (r === 'stoppedClean') {
        return { title: t.stoppedCleanTitle, desc: t.stoppedCleanDesc };
      }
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
  const title = mode === 'paused' ? (language === 'en' ? 'Paused' : 'Mwayima') : failCopy.title;
  const desc = mode === 'paused' ? '' : failCopy.desc;
  const chId = telemetry?.careerLevel ?? currentChapter;
  const chap = CAMPAIGN_CHAPTERS[chId];
  const debrief = mode === 'gameOver' && details ? evaluateMissionDebrief(details) : null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/85 p-4 pointer-events-auto safe-area-hud">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B1215] overflow-hidden text-center shadow-2xl max-h-[92vh] flex flex-col">
        <div className="chitenje-strip shrink-0" />
        <div className="p-5 sm:p-6 overflow-y-auto">
          {mode === 'gameOver' &&
            (isLawVictory ? (
              <ShieldCheck className="w-11 h-11 text-emerald-400 mx-auto mb-3" />
            ) : (
              <AlertOctagon className="w-11 h-11 text-red-400 mx-auto mb-3" />
            ))}

          <h2 className="font-display text-2xl font-bold text-white tracking-wide">{title}</h2>
          {desc && <p className="mt-2 text-xs text-stone-300 leading-relaxed">{desc}</p>}

          {debrief && (
            <section className="mt-4 rounded-xl border border-amber-400/25 bg-[#101b20] p-3 text-left" data-testid="mission-debrief">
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
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-amber-400" style={{ width: (category.score / category.maxScore * 100) + '%' }} />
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
                      return <div key={key}><div className="mb-1 flex justify-between text-[10px] text-stone-300"><span>{label}</span><span>{Math.round(value)}%</span></div><div className="h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-teal-400" style={{ width: value + '%' }} /></div></div>;
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {mode === 'paused' && (
            <>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#0d171c] px-4 py-2.5 text-xs font-mono-tabular">
                <span className="text-stone-400">{t.balance}</span>
                <span className="font-bold text-amber-400">MK {cash.toLocaleString()}</span>
                {ringPoints > 0 && (
                  <>
                    <span className="text-stone-600">|</span>
                    <span className="text-sky-300 font-bold">{ringPoints} pts</span>
                  </>
                )}
                {telemetry?.timeClockLabel && (
                  <>
                    <span className="text-stone-600">|</span>
                    <span className="text-stone-200">
                      {telemetry.timeClockLabel}
                      {(telemetry.trafficPeriod === 'morningRush' || telemetry.trafficPeriod === 'eveningRush') && (
                        <span className="ml-1 text-amber-300 font-bold">
                          · {language === 'en' ? 'RUSH' : 'MAGALIMOTO'}
                        </span>
                      )}
                    </span>
                  </>
                )}
              </div>

              {/* Clean 5-Option Primary Pause Menu */}
              <div className="mt-4 space-y-2.5" data-testid="pause-primary-actions">
                <button
                  type="button"
                  onClick={onResume}
                  className="flex items-center justify-center gap-2 w-full rounded-xl bg-amber-500 hover:bg-amber-400 min-h-[50px] font-display text-sm font-bold text-[#0c1215] cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{t.pauseResume}</span>
                </button>

                <button
                  type="button"
                  aria-expanded={showObjectivePanel}
                  onClick={() => setShowObjectivePanel((v) => !v)}
                  className="flex items-center justify-between gap-2 w-full rounded-xl border border-teal-500/40 bg-[#0e1f24] hover:bg-[#142c33] px-4 min-h-[48px] font-display text-xs font-bold text-teal-200 cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <Compass className="w-4 h-4 text-teal-400" />
                    <span>{t.pauseObjective}</span>
                  </span>
                  <span className="flex items-center gap-1 text-[11px] font-mono-tabular text-stone-300">
                    <span>Ch.{chId}</span>
                    {showObjectivePanel ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onOpenMapFleet}
                    disabled={!onOpenMapFleet}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-amber-300 cursor-pointer disabled:opacity-50"
                  >
                    <Map className="w-4 h-4" />
                    <span>{t.pauseMap}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    disabled={!onOpenSettings}
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
                  >
                    <Settings className="w-4 h-4 text-amber-400" />
                    <span>{t.pauseSettings}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="flex items-center justify-center gap-2 w-full rounded-xl border border-white/10 bg-[#090f13] hover:bg-[#131d23] min-h-[48px] text-xs font-semibold text-stone-300 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>{t.pauseQuit}</span>
                </button>
              </div>

              {/* Expandable Objective & Tactical Drawer */}
              {showObjectivePanel && (
                <div className="mt-3 space-y-2.5 text-left" data-testid="pause-objective-drawer">
                  {(() => {
                    const step1Done = Boolean(telemetry?.hasDeliveryReceipt || chId > 1);
                    const step2Done = Boolean(telemetry?.duplicateConfirmed || chId > 2);
                    const step3Done = Boolean(telemetry?.hasLedger ?? chId >= 1);
                    const step4Done = Boolean(telemetry?.witnessAuthenticated);
                    const steps = [
                      { label: t.evidenceStep1, done: step1Done },
                      { label: t.evidenceStep2, done: step2Done },
                      { label: t.evidenceStep3, done: step3Done },
                      { label: t.evidenceStep4, done: step4Done },
                    ];
                    return (
                      <div className="rounded-xl border border-white/10 bg-[#0d171c] p-3 text-[11px] space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display font-bold text-amber-300">
                            {language === 'en' ? chap.chapterTitleEn : chap.chapterTitleNy}
                          </span>
                          {telemetry?.miniObjectiveLabel && (
                            <span
                              className={`font-mono-tabular text-[10px] font-bold ${
                                telemetry.miniObjectiveStatus === 'done'
                                  ? 'text-emerald-300'
                                  : telemetry.miniObjectiveStatus === 'failed'
                                    ? 'text-red-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {telemetry.miniObjectiveStatus === 'done'
                                ? 'Mini ✓'
                                : telemetry.miniObjectiveStatus === 'failed'
                                  ? 'Mini ✕'
                                  : 'Active'}
                            </span>
                          )}
                        </div>
                        <p className="text-stone-300 leading-snug">
                          {language === 'en' ? chap.setupEn : chap.setupNy}
                        </p>
                        {telemetry?.miniObjectiveLabel && (
                          <div className="text-amber-200/90 leading-snug">{telemetry.miniObjectiveLabel}</div>
                        )}
                        <div className="pt-1 border-t border-white/10">
                          <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-stone-400 mb-1">
                            {t.evidenceChainHeader}
                          </div>
                          <div className="grid grid-cols-1 gap-0.5 font-mono-tabular text-[10px]">
                            {steps.map((s) => (
                              <div key={s.label} className="flex items-center justify-between gap-2">
                                <span className={s.done ? 'text-stone-200' : 'text-stone-400'}>{s.label}</span>
                                <span className={s.done ? 'text-emerald-300 font-bold' : 'text-amber-300/80'}>
                                  {s.done ? t.evidenceDone : t.evidencePending}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-2 gap-2">
                    {!isCoopMode && playerRole === 'driver' && onStartJob && (
                      <button
                        type="button"
                        onClick={() => {
                          onStartJob();
                          onResume();
                        }}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-emerald-300 cursor-pointer"
                      >
                        <Briefcase className="w-4 h-4" />
                        <span>{language === 'en' ? 'Start Mission' : 'Ntchito'}</span>
                      </button>
                    )}
                    {!isCoopMode && playerRole === 'driver' && onOpenCareer && (
                      <button
                        type="button"
                        onClick={onOpenCareer}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-sky-300 cursor-pointer"
                      >
                        <Award className="w-4 h-4" />
                        <span>{language === 'en' ? 'Career & Flight' : 'Sukulu'}</span>
                      </button>
                    )}
                    {onOpenGarage && (
                      <button
                        type="button"
                        onClick={onOpenGarage}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-amber-200 cursor-pointer"
                      >
                        <Wrench className="w-4 h-4" />
                        <span>{language === 'en' ? 'Garage & Radio' : 'Garaji & Wailesi'}</span>
                      </button>
                    )}
                    {onOpenPhotoMode && (
                      <button
                        type="button"
                        onClick={onOpenPhotoMode}
                        className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#121e24] hover:bg-[#192a32] min-h-[48px] text-xs font-semibold text-sky-200 cursor-pointer"
                      >
                        <Camera className="w-4 h-4" />
                        <span>{language === 'en' ? 'Photo Mode' : 'Zithunzi'}</span>
                      </button>
                    )}
                  </div>

                  {(atmosphereLocked || onCycleWeather || onCycleTime || onCycleWeatherEvent) && (
                    <div className="space-y-1.5">
                      {atmosphereLocked ? (
                        <div className="grid grid-cols-3 gap-2">
                          <div className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0a1014] min-h-[44px] px-2 text-[11px] text-stone-500 capitalize opacity-75">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span className="truncate">{weather || 'Clear'}</span>
                          </div>
                          <div className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0a1014] min-h-[44px] px-2 text-[11px] text-stone-500 opacity-75">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span className="truncate">
                              {(language === 'ny' ? telemetry?.weatherEventLabelNy : telemetry?.weatherEventLabelEn) ||
                                (language === 'ny' ? 'Bata' : 'Calm')}
                            </span>
                          </div>
                          <div className="flex items-center justify-center gap-1 rounded-xl border border-white/10 bg-[#0a1014] min-h-[44px] px-2 text-[11px] text-stone-500 capitalize opacity-75">
                            <Lock className="w-3 h-3 shrink-0" />
                            <span className="truncate">{telemetry?.timeClockLabel || timeOfDay || 'Day'}</span>
                          </div>
                        </div>
                      ) : (
                        <div className={`grid gap-2 ${onCycleWeatherEvent ? 'grid-cols-3' : 'grid-cols-2'}`}>
                          {onCycleWeather && (
                            <button
                              type="button"
                              onClick={onCycleWeather}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0d1419] hover:bg-[#162229] min-h-[44px] px-2 text-xs text-stone-200 capitalize cursor-pointer"
                            >
                              <CloudRain className="w-4 h-4 text-sky-300 shrink-0" />
                              <span className="truncate">{weather || 'Clear'}</span>
                            </button>
                          )}
                          {onCycleWeatherEvent && (
                            <button
                              type="button"
                              onClick={onCycleWeatherEvent}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0d1419] hover:bg-[#162229] min-h-[44px] px-2 text-xs text-stone-200 cursor-pointer"
                            >
                              <Wind className="w-4 h-4 text-teal-300 shrink-0" />
                              <span className="truncate">
                                {(language === 'ny' ? telemetry?.weatherEventLabelNy : telemetry?.weatherEventLabelEn) ||
                                  (language === 'ny' ? 'Bata' : 'Calm')}
                              </span>
                            </button>
                          )}
                          {onCycleTime && (
                            <button
                              type="button"
                              onClick={onCycleTime}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-[#0d1419] hover:bg-[#162229] min-h-[44px] px-2 text-xs text-stone-200 capitalize cursor-pointer"
                            >
                              <Sun className="w-4 h-4 text-amber-300 shrink-0" />
                              <span className="truncate">{telemetry?.timeClockLabel || timeOfDay || 'Day'}</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {hasCheckpoint && !isCoopMode && onResumeCheckpoint && (
                    <button
                      type="button"
                      onClick={onResumeCheckpoint}
                      className="flex items-center justify-center gap-2 w-full rounded-xl border border-emerald-400/50 bg-[#0d2219] hover:bg-[#143325] min-h-[48px] font-display text-xs font-bold text-emerald-200 cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                      <span>{t.retryCheckpointBtn}</span>
                    </button>
                  )}

                  {!isCoopMode && (
                    <button
                      type="button"
                      onClick={onRestart}
                      className="flex items-center justify-center gap-2 w-full rounded-xl border border-white/20 bg-[#18242b] hover:bg-[#22323b] min-h-[48px] font-display text-xs font-bold text-white cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t.quickRestart}</span>
                    </button>
                  )}
                </div>
              )}
            </>
          )}

          {mode === 'gameOver' && (
            <>
              {details && (
                <div className="mt-4 rounded-xl border border-white/10 bg-[#0d171c] p-3 text-xs font-mono-tabular space-y-1.5 text-left">
                  {details.winnerFaction && (
                    <div className="flex justify-between text-stone-300 pb-1 border-b border-white/10">
                      <span>Winner Faction</span>
                      <span className={details.winnerFaction === 'law' ? 'text-sky-300 font-bold' : 'text-amber-300 font-bold'}>
                        {details.winnerFaction === 'law' ? 'Law Enforcement (990 & 040 MG)' : 'Driver (LL 402 MW)'}
                      </span>
                    </div>
                  )}
                  {mySlot && (
                    <div className="flex justify-between text-stone-400">
                      <span>Player Slot</span>
                      <span>P{mySlot}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-300">
                    <span>Stage Reached</span>
                    <span className="uppercase text-amber-300">{details.stageReached}</span>
                  </div>
                  <div className="flex justify-between text-stone-300">
                    <span>Distance Covered</span>
                    <span>{details.distanceM.toLocaleString()} m</span>
                  </div>
                  {details.pursuitsTriggeredCount !== undefined && (
                    <div className="flex justify-between text-stone-300">
                      <span>{t.pursuitsTriggeredLabel}</span>
                      <span className={details.pursuitsTriggeredCount === 0 ? 'text-emerald-300 font-bold' : 'text-amber-300'}>
                        {details.pursuitsTriggeredCount}
                      </span>
                    </div>
                  )}
                  {details.notoriety !== undefined && (
                    <div className="flex justify-between text-stone-300">
                      <span>{t.notorietyLabel}</span>
                      <span className="text-amber-200">{details.notoriety}</span>
                    </div>
                  )}
                  {details.captureMethod && (
                    <div className="flex justify-between text-stone-300">
                      <span>Resolution Method</span>
                      <span className="text-sky-300">{details.captureMethod}</span>
                    </div>
                  )}
                  {details.cleanStopBonus !== undefined && details.cleanStopBonus > 0 && (
                    <div className="flex justify-between text-emerald-300">
                      <span>{t.cleanStopBonusLabel}</span>
                      <span>+MK {details.cleanStopBonus.toLocaleString()}</span>
                    </div>
                  )}
                  {details.directorateScore !== undefined && details.directorateScore > 0 && (
                    <div className="flex justify-between text-yellow-300">
                      <span>ANPR Scanner Score</span>
                      <span>{details.directorateScore} pts</span>
                    </div>
                  )}
                  <div className="flex justify-between text-stone-300">
                    <span>Pursuing Enemy Hits</span>
                    <span className={details.enemyHits > 0 ? 'text-red-400' : 'text-emerald-400'}>
                      {details.enemyHits}
                    </span>
                  </div>
                  {details.landingSpeedKmh !== undefined && (
                    <div className="flex justify-between text-stone-300">
                      <span>Touchdown Speed</span>
                      <span>{details.landingSpeedKmh} km/h</span>
                    </div>
                  )}
                  {details.cargoSurvivedPct !== undefined && (
                    <div className="flex justify-between text-stone-300">
                      <span>Convoy Cargo Condition</span>
                      <span>{details.cargoSurvivedPct}%</span>
                    </div>
                  )}
                  {details.uniqueRings !== undefined && (
                    <>
                      <div className="flex justify-between text-sky-300 pt-1 border-t border-white/10">
                        <span>{t.ringPointsLabel}</span>
                        <span>
                          {details.ringScore ?? 0} pts ({details.uniqueRings} rings)
                        </span>
                      </div>
                      <div className="flex justify-between text-stone-300">
                        <span>Best Chain / {t.fineDiscountLabel}</span>
                        <span className="text-emerald-300">
                          {details.bestRingCombo ?? 0}x · {details.fineDiscountPct ?? 0}%
                        </span>
                      </div>
                    </>
                  )}
                  {((details.styleScore ?? 0) > 0 || (details.nearMissCount ?? 0) > 0) && (
                    <div className="flex justify-between text-amber-300 pt-1 border-t border-white/10">
                      <span>{t.styleScoreLabel}</span>
                      <span>
                        {(details.styleScore ?? 0).toLocaleString()} pts · {details.nearMissCount ?? 0} near misses
                      </span>
                    </div>
                  )}
                  {(details.runTimeSec !== undefined || details.medalEarned || details.pvpHighlight) && (
                    <div className="pt-1 border-t border-white/10 space-y-1">
                      {details.runTimeSec !== undefined && (
                        <div className="flex justify-between text-stone-300">
                          <span>Run Time</span>
                          <span>{details.runTimeSec.toFixed(1)}s</span>
                        </div>
                      )}
                      {details.medalEarned && details.medalEarned !== 'none' && (
                        <div className="flex justify-between text-amber-300">
                          <span>Medal</span>
                          <span className="uppercase">{details.medalEarned}</span>
                        </div>
                      )}
                      {details.miniObjectiveComplete !== undefined && (
                        <div className="flex justify-between text-stone-300">
                          <span>Chapter Mini-Objective</span>
                          <span className={details.miniObjectiveComplete ? 'text-emerald-300' : 'text-stone-400'}>
                            {details.miniObjectiveComplete ? 'Cleared' : 'Missed'}
                          </span>
                        </div>
                      )}
                      {details.pvpHighlight && (
                        <div className="text-[11px] text-sky-300 pt-0.5">{details.pvpHighlight}</div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {hasCheckpoint && !isCoopMode && onResumeCheckpoint && (
                  <button
                    type="button"
                    onClick={onResumeCheckpoint}
                    className="flex items-center justify-center gap-2 w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 min-h-[50px] font-display text-sm font-bold text-[#07140d] cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                    <span>{t.retryCheckpointBtn}</span>
                  </button>
                )}

                {isCoopMode && onReturnCoopLobby ? (
                  <button
                    type="button"
                    onClick={onReturnCoopLobby}
                    className="flex items-center justify-center gap-2 w-full rounded-xl bg-sky-500 hover:bg-sky-400 min-h-[50px] font-display text-sm font-bold text-[#071117] cursor-pointer"
                  >
                    <Users className="w-4 h-4" />
                    <span>{language === 'en' ? 'Return to Room Lobby' : 'Bwererani ku Chipinda'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onRestart}
                    className="flex items-center justify-center gap-2 w-full rounded-xl border border-white/20 bg-[#18242b] hover:bg-[#22323b] min-h-[50px] font-display text-sm font-bold text-white cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>{t.quickRestart}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="flex items-center justify-center gap-2 w-full rounded-xl border border-white/10 bg-[#0b1115] hover:bg-[#141e24] min-h-[48px] text-xs font-semibold text-stone-300 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>{t.backToTitle}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
