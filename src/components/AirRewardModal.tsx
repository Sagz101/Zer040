import { AirEscapeSummary, Language } from '../types/game';
import { CAMPAIGN_ENDINGS } from '../game/storyData';
import { evaluateAirEscapeDebrief } from '../game/missionDebrief';
import { TRANSLATIONS } from '../i18n/translations';
import { ArrowRight, Award, CheckCircle2, Compass, Medal, Plane, Sparkles, Users, Wrench } from 'lucide-react';

interface AirRewardModalProps {
  summary: AirEscapeSummary;
  language: Language;
  isCoopMode?: boolean;
  bestMomentSummary?: string | null;
  cash?: number;
  flightLicenseUnlocked?: boolean;
  onClaimCash: () => void;
  onExtendedPlay: () => void;
  onNextLevel?: () => void;
  onOpenGarage?: () => void;
  onOpenCareer?: () => void;
  onReturnCoopLobby?: () => void;
}

export function AirRewardModal({
  summary,
  language,
  isCoopMode = false,
  bestMomentSummary = null,
  cash,
  flightLicenseUnlocked,
  onClaimCash,
  onExtendedPlay,
  onNextLevel,
  onOpenGarage,
  onOpenCareer,
  onReturnCoopLobby,
}: AirRewardModalProps) {
  const t = TRANSLATIONS[language];
  const isConvoy = Boolean(summary.convoySummary);
  const completedLvl = summary.completedLevel;
  const levelTitle = completedLvl
    ? language === 'en'
      ? summary.levelTitleEn
      : summary.levelTitleNy
    : null;
  const ending = summary.endingId ? CAMPAIGN_ENDINGS[summary.endingId] : null;
  const projectedCash = (cash ?? 0) + (summary.rewardAlreadyClaimed ? 0 : summary.totalCashReward);
  const licenseCost = 30000;
  const showEconomyPull =
    !isCoopMode && (cash !== undefined || Boolean(onOpenGarage) || Boolean(onOpenCareer));
  const debrief = !isCoopMode ? evaluateAirEscapeDebrief(summary) : null;
  const componentRows = [
    ['body', 'Bodywork'], ['engine', 'Engine'], ['tyres', 'Tyres'],
    ['brakes', 'Brakes'], ['suspension', 'Suspension'], ['lights', 'Lights'],
  ] as const;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/84 p-4 pointer-events-auto">
      <div className="w-full max-w-lg rounded-2xl border border-teal-500/40 bg-[#0B1215] overflow-hidden shadow-2xl max-h-[92vh] flex flex-col">
        <div className="chitenje-strip shrink-0" />
        <div className="p-6 overflow-y-auto">
        <div className="text-center">
          <Award className="w-11 h-11 text-amber-400 mx-auto mb-2" />
          <h2 className="font-display text-xl font-bold text-white">
            {isConvoy
              ? 'Convoy Contract Complete!'
              : levelTitle && completedLvl && completedLvl < 5
                ? `${levelTitle} — Complete!`
                : t.airEscapeSuccess}
          </h2>
          <p className="text-xs text-stone-400 mt-1">{t.chooseReward}</p>
        </div>


        {debrief && (
          <section className="mt-3 rounded-xl border border-amber-400/25 bg-[#101b20] p-3 text-left" data-testid="air-escape-debrief">
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="text-[10px] uppercase tracking-[0.2em] text-stone-400">Operational debrief</p>
                <p className="mt-1 text-xs text-stone-200">Successful escape · Mission performance</p>
              </div>
              <div className="text-right">
                <span className="font-display text-3xl font-bold text-amber-300">{debrief.grade}</span>
                <p className="text-[10px] font-mono-tabular text-stone-400">{debrief.score}/100</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-amber-200">{debrief.award === 'none' ? 'No medal' : debrief.award}</p>
              </div>
            </div>
            <div className="mt-3 space-y-2">
              {debrief.categories.map((category) => (
                <div key={category.id}>
                  <div className="mb-1 flex justify-between text-[10px] text-stone-300"><span>{category.labelEn}</span><span className="font-mono-tabular">{category.score}/{category.maxScore}</span></div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-amber-400" style={{ width: (category.score / category.maxScore * 100) + '%' }} /></div>
                </div>
              ))}
            </div>
            {summary.vehicleComponents && (
              <div className="mt-3 border-t border-white/10 pt-3">
                <p className="mb-2 text-[10px] uppercase tracking-wider text-stone-400">Vehicle systems condition</p>
                <div className="grid grid-cols-2 gap-x-3 gap-y-2">
                  {componentRows.map(([key, label]) => {
                    const value = Math.max(0, Math.min(100, summary.vehicleComponents?.[key] ?? 100));
                    return <div key={key}><div className="mb-1 flex justify-between text-[10px] text-stone-300"><span>{label}</span><span>{Math.round(value)}%</span></div><div className="h-1 overflow-hidden rounded bg-white/10"><div className="h-full bg-teal-400" style={{ width: value + '%' }} /></div></div>;
                  })}
                </div>
              </div>
            )}
            <p className="mt-3 text-[10px] leading-relaxed text-stone-400">{debrief.summaryEn}</p>
          </section>
        )}

        {(summary.medalEarned ||
          summary.runTimeSec !== undefined ||
          summary.pursuitsTriggeredCount !== undefined ||
          summary.notoriety !== undefined ||
          summary.kachingweTrust !== undefined) && (
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2.5 rounded-xl border border-amber-400/30 bg-[#12191d] px-3 py-2 text-xs font-mono-tabular">
            {summary.medalEarned && summary.medalEarned !== 'none' && (
              <span className="flex items-center gap-1 font-bold uppercase text-amber-300">
                <Medal className="w-4 h-4" />
                <span>{summary.medalEarned} Medal</span>
              </span>
            )}
            {summary.runTimeSec !== undefined && (
              <span className="text-stone-200">
                {t.chapterTimeLabel}: {summary.runTimeSec.toFixed(1)}s
              </span>
            )}
            {summary.pursuitsTriggeredCount !== undefined && (
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                  summary.pursuitsTriggeredCount === 0 || summary.peacefulRun
                    ? 'bg-teal-500/20 text-teal-200 border border-teal-400/40'
                    : 'bg-amber-500/15 text-amber-200'
                }`}
              >
                {summary.pursuitsTriggeredCount === 0 || summary.peacefulRun
                  ? t.peacefulRunSuccess
                  : `${t.pursuitsTriggeredLabel}: ${summary.pursuitsTriggeredCount}`}
              </span>
            )}
            {summary.notoriety !== undefined && (
              <span className="text-amber-200">
                {t.notorietyLabel}: {summary.notoriety}
              </span>
            )}
            {summary.kachingweTrust !== undefined && (
              <span className="text-teal-300">
                {t.kachingweTrustLabel}: {summary.kachingweTrust > 0 ? `+${summary.kachingweTrust}` : summary.kachingweTrust}
              </span>
            )}
            {summary.miniObjectiveComplete && (
              <span className="text-emerald-300 font-bold">Mini-Objective ✓</span>
            )}
            {summary.hardMode && <span className="text-red-300 font-bold">HARD MODE</span>}
          </div>
        )}

        {summary.evidenceVerified && (completedLvl === 5 || Boolean(summary.endingId)) && (
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-xl border border-emerald-400/50 bg-[#0c2318] px-3 py-2 text-xs font-bold text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{t.witnessAuthSuccess}</span>
          </div>
        )}

        {ending && (
          <div className="mt-3 rounded-xl border border-emerald-400/45 bg-[#0c1c16] p-3.5 text-left space-y-1">
            <div className="flex items-center gap-1.5 font-display text-xs font-bold text-emerald-300">
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>{language === 'en' ? ending.titleEn : ending.titleNy}</span>
            </div>
            <p className="text-xs text-stone-200 leading-relaxed">
              {language === 'en' ? ending.epilogueEn : ending.epilogueNy}
            </p>
            <div className="text-[11px] font-mono-tabular font-bold text-amber-300">
              {language === 'en' ? ending.badgeTextEn : ending.badgeTextNy}
            </div>
          </div>
        )}

        {summary.roleContributions && summary.roleContributions.length > 0 && (
          <div className="mt-3 rounded-xl border border-white/15 bg-[#0b1318] p-3 text-left space-y-2">
            <div className="font-mono-tabular text-[10px] uppercase tracking-wider text-amber-300 font-bold">
              {t.threeRoleDebriefHeader}
            </div>
            <div className="space-y-1.5">
              {summary.roleContributions.map((item) => (
                <div key={item.role} className="rounded-lg border border-white/10 bg-[#10191f] px-2.5 py-1.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2 font-display font-bold text-white">
                    <span>{language === 'en' ? item.titleEn : item.titleNy}</span>
                    <span className={item.completed ? 'text-emerald-300' : 'text-amber-300'}>
                      {item.completed ? '✓' : '•'}
                    </span>
                  </div>
                  <p className="text-stone-300 text-[10px] leading-snug mt-0.5">
                    {language === 'en' ? item.statusEn : item.statusNy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {bestMomentSummary && (
          <div className="mt-3 rounded-xl border border-sky-400/40 bg-[#0d1a22] px-3.5 py-2 text-xs text-sky-200">
            <span className="font-bold text-sky-300">Match Highlight: </span>
            <span>{bestMomentSummary}</span>
          </div>
        )}

        <div className="mt-4 rounded-xl border border-white/10 bg-[#0b1115] p-4 text-xs font-mono-tabular space-y-2">
          <div className="flex justify-between text-stone-300">
            <span>{isConvoy ? 'Base Convoy Contract' : 'Base Escape Payout'}</span>
            <span>MK {summary.baseReward.toLocaleString()}</span>
          </div>
          {summary.convoySummary ? (
            <>
              <div className="flex justify-between text-emerald-300">
                <span>Cargo Condition ({summary.convoySummary.cargoSurvivedPct}%)</span>
                <span>+MK {summary.cleanLandingBonus.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sky-300">
                <span>Clean Escort Score ({summary.convoySummary.cleanDriveScore}%)</span>
                <span>+MK {summary.lowDamageBonus.toLocaleString()}</span>
              </div>
            </>
          ) : (
            <>
              {summary.landingSiteUsed && (
                <div className="flex justify-between text-stone-400">
                  <span>Destination Strip</span>
                  <span className="uppercase text-amber-200">
                    {summary.landingSiteUsed === 'highland'
                      ? 'Highland Strip (Hard)'
                      : 'Lakeside Strip (Easy)'}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-emerald-300">
                <span>{t.zeroHitBonusLabel}</span>
                <span>
                  +MK {(summary.zeroHitFlightBonus ?? summary.cleanLandingBonus).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between text-sky-300">
                <span>
                  {t.controlledTouchdownLabel}
                  {summary.touchdownSpeedKmh ? ` (${summary.touchdownSpeedKmh} km/h)` : ''}
                </span>
                <span>
                  +MK {(summary.controlledTouchdownBonus ?? summary.lowDamageBonus).toLocaleString()}
                </span>
              </div>
              {summary.collisionFreeGetawayBonus !== undefined && (
                <div className="flex justify-between text-amber-300">
                  <span>
                    {t.cleanGetawayLabel} ({summary.getawayCollisions ?? 0} hits)
                  </span>
                  <span>+MK {summary.collisionFreeGetawayBonus.toLocaleString()}</span>
                </div>
              )}
            </>
          )}

          {((summary.styleScore ?? 0) > 0 || (summary.nearMissCount ?? 0) > 0) && (
            <>
              <div className="flex justify-between text-sky-300 pt-1 border-t border-white/10">
                <span>
                  {t.styleScoreLabel} ({summary.nearMissCount ?? 0} near misses)
                </span>
                <span>{(summary.styleScore ?? 0).toLocaleString()} pts</span>
              </div>
              {(summary.styleCashBonus ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-300">
                  <span>{t.styleCashBonusLabel}</span>
                  <span>+MK {(summary.styleCashBonus ?? 0).toLocaleString()}</span>
                </div>
              )}
            </>
          )}

          {summary.repeatCapFactor < 1 && (
            <div className="flex justify-between text-amber-300">
              <span>Repeat Route Cap</span>
              <span>{Math.round(summary.repeatCapFactor * 100)}%</span>
            </div>
          )}

          <div className="flex justify-between border-t border-white/10 pt-2 text-sm font-bold text-amber-400">
            <span>Total Kwacha Reward</span>
            <span>MK {summary.totalCashReward.toLocaleString()}</span>
          </div>
        </div>

        {showEconomyPull && (
          <div className="mt-3 rounded-xl border border-amber-400/25 bg-[#12191d] px-3.5 py-2.5 text-left space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs font-mono-tabular">
              <span className="text-stone-300">
                {language === 'en' ? 'Total Wallet' : 'Ndalama Zonse'}
              </span>
              <span className="font-bold text-amber-300">MK {projectedCash.toLocaleString()}</span>
            </div>
            <div className="text-[11px] text-stone-300 leading-snug">
              {flightLicenseUnlocked === false
                ? projectedCash >= licenseCost
                  ? language === 'en'
                    ? 'Ready: Chisamba Flight License (MK 30,000) affordable in Flight School.'
                    : 'Mwakonzeka: Chilolezo cha Ndege (MK 30,000) chikupezeka ku Sukulu.'
                  : language === 'en'
                    ? `MK ${(licenseCost - projectedCash).toLocaleString()} more needed for Flight License (MK 30,000) — upgrades start at MK 4,500 in Garage.`
                    : `Mukusowa MK ${(licenseCost - projectedCash).toLocaleString()} pa Chilolezo cha Ndege (MK 30,000) — kukonza galimoto kumayamba pa MK 4,500.`
                : language === 'en'
                  ? 'Spend Kwacha in Garage & Radio for faster engines, rally tyres, and custom cars.'
                  : 'Gwiritsani ntchito ndalama ku Garaji kugula injini, matayala ndi magalimoto atsopano.'}
            </div>
            {(onOpenGarage || onOpenCareer) && (
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                {onOpenGarage && (
                  <button
                    type="button"
                    onClick={onOpenGarage}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-amber-400/40 bg-[#1a2226] hover:bg-[#243036] px-3 py-2 min-h-[44px] text-xs font-semibold text-amber-200 cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5 shrink-0" />
                    <span>{language === 'en' ? 'Garage & Radio' : 'Garaji & Wailesi'}</span>
                  </button>
                )}
                {onOpenCareer && (
                  <button
                    type="button"
                    onClick={onOpenCareer}
                    className="flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-[#132028] hover:bg-[#1b2d38] px-3 py-2 min-h-[44px] text-xs font-semibold text-sky-200 cursor-pointer"
                  >
                    <Plane className="w-3.5 h-3.5 shrink-0" />
                    <span>{language === 'en' ? 'Flight School' : 'Sukulu ya Ndege'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {summary.rewardAlreadyClaimed && (
          <div className="mt-3 flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-950/50 px-3 py-2 text-[11px] text-sky-200">
            <CheckCircle2 className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Verified: reward for this run was already credited (no duplicate payout).</span>
          </div>
        )}

        {summary.repeatCapFactor < 1 && (
          <p className="mt-2 text-[11px] text-stone-400 text-center">{t.repeatCapNote}</p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-2.5">
          <button
            onClick={onClaimCash}
            className="w-full rounded-xl bg-emerald-500 hover:bg-emerald-400 py-3 min-h-[44px] font-display text-sm font-bold text-[#09140e] cursor-pointer"
          >
            {summary.rewardAlreadyClaimed
              ? 'Continue (Reward Already Credited)'
              : `${t.bonusCashBtn} (+MK ${summary.totalCashReward.toLocaleString()})`}
          </button>

          {!isCoopMode && completedLvl && completedLvl < 5 && onNextLevel && (
            <button
              onClick={onNextLevel}
              className="flex items-center justify-center gap-2 w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-3 min-h-[44px] font-display text-sm font-bold text-[#0c1215] cursor-pointer"
            >
              <span>
                {t.nextLevelBtn} (Lv {completedLvl + 1})
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {!isCoopMode && (!completedLvl || completedLvl === 5) && (
            <button
              onClick={onExtendedPlay}
              className="flex items-center justify-center gap-2 w-full rounded-xl border border-amber-400/60 bg-[#231a09] hover:bg-[#31240c] py-3 min-h-[44px] font-display text-sm font-bold text-amber-300 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>{t.extendedPlayBtn} (+MK 35,000)</span>
            </button>
          )}

          {isCoopMode && onReturnCoopLobby && (
            <button
              onClick={onReturnCoopLobby}
              className="flex items-center justify-center gap-2 w-full rounded-xl border border-sky-400/50 bg-[#122029] hover:bg-[#192d3a] py-3 min-h-[44px] font-display text-sm font-bold text-sky-200 cursor-pointer"
            >
              <Users className="w-4 h-4" />
              <span>Return to Co-op Lobby (Swap Roles / Rematch)</span>
            </button>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
