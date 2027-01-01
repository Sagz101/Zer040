import { Language, PersistentProgress } from '../types/game';
import { SIGNATURE_MISSIONS } from '../game/worldData';
import { TRANSLATIONS } from '../i18n/translations';
import { Play, Plane, X } from 'lucide-react';

interface CareerFlightModalProps {
  progress: PersistentProgress;
  language: Language;
  onClose: () => void;
  onUnlockAndFly: () => void;
  onStartMission: (missionId: string) => void;
}

export function CareerFlightModal({
  progress,
  language,
  onClose,
  onUnlockAndFly,
  onStartMission,
}: CareerFlightModalProps) {
  const t = TRANSLATIONS[language];
  const flightCost = 30000;
  const canUnlock = progress.flightLicenseUnlocked || progress.cash >= flightCost;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/84 p-4 pointer-events-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#10181d] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-xl font-bold text-white">{t.careerHeader}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Balance & stats */}
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#0b1115] px-4 py-3 text-xs font-mono-tabular">
          <div>
            <span className="text-stone-400">{t.balance}: </span>
            <span className="text-base font-bold text-amber-400">MK {progress.cash.toLocaleString()}</span>
          </div>
          <div className="text-stone-300">
            Jobs: {progress.totalJobsCompleted} · Escapes: {progress.airEscapeCount}
          </div>
        </div>

        {/* Regional Signature Missions */}
        <div className="mt-4">
          <div className="text-xs font-semibold text-stone-400 mb-2">
            Regional Signature Missions (Select to Dispatch)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {SIGNATURE_MISSIONS.map((m) => (
              <button
                key={m.id}
                onClick={() => onStartMission(m.id)}
                disabled={m.id === 'mission_ridge_clearance' && !progress.completedLevels?.[1]}
                className="text-left rounded-xl border border-white/10 bg-[#0b1115] hover:border-emerald-400/60 p-3 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-white/10"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-bold text-emerald-300">
                    {language === 'en' ? m.titleEn : m.titleNy}
                  </span>
                  <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                </div>
                <p className="mt-1 text-[11px] text-stone-400 leading-snug">
                  {language === 'en' ? m.subtitleEn : m.subtitleNy}
                </p>
                {m.id === 'mission_ridge_clearance' && (
                  <div className="mt-2 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] p-2">
                    <div className="text-[10px] font-bold tracking-[0.16em] text-amber-300">SPECIAL AIR OPERATION</div>
                    {!progress.completedLevels?.[1] && (
                      <div className="mt-1 text-[10px] font-bold text-rose-300">
                        {language === 'en' ? 'UNLOCKS AFTER CHAPTER 1' : 'IMATSEGULIDWA MUTATHA CHAPTER 1'}
                      </div>
                    )}
                    <div className="mt-1 text-[10px] leading-relaxed text-stone-300">
                      {language === 'en'
                        ? 'Briefing: Mercy has located the cloned-plate camp. Launch from Chisamba, identify the HQ, fuel yard and aircraft pad, then extract at the Highland Strip. Fly the Gazelle or another helicopter.'
                        : 'Malangizo: Mercy wapeza msasa wa manambala abodza. Yambani ku Chisamba, pezani likulu, malo amafuta ndi bwalo la ndege, kenako mubwerere ku Highland Strip.'}
                    </div>
                    <div className="mt-1 text-[10px] text-amber-200/80">
                      {language === 'en' ? '12-minute operation · 6 route objectives · MK 85,000 base reward' : 'Mphindi 12 · zolinga 6 · mphotho MK 85,000'}
                    </div>
                  </div>
                )}
                <div className="mt-1.5 text-[11px] font-mono-tabular text-amber-300">
                  MK {m.basePay.toLocaleString()} · {m.stops.length} stops
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Flight School Section */}
        <div className="mt-4 rounded-xl border border-sky-500/30 bg-[#0d1c24] p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 font-display text-base font-bold text-sky-300">
                <Plane className="w-4 h-4" />
                <span>{t.flightSchoolTitle}</span>
              </div>
              <p className="mt-1 text-xs text-stone-300 leading-relaxed">{t.flightSchoolDesc}</p>
            </div>
            {!progress.flightLicenseUnlocked && (
              <span className="font-mono-tabular text-xs font-bold text-amber-300 whitespace-nowrap">
                {t.unlockCost}
              </span>
            )}
          </div>

          <button
            onClick={onUnlockAndFly}
            disabled={!canUnlock}
            className={`mt-3 w-full rounded-lg py-2.5 px-4 font-display text-xs font-bold transition-colors ${
              canUnlock
                ? 'bg-sky-500 hover:bg-sky-400 text-[#071218] cursor-pointer'
                : 'bg-stone-800 text-stone-500 cursor-not-allowed'
            }`}
          >
            {progress.flightLicenseUnlocked
              ? t.alreadyUnlocked
              : canUnlock
                ? t.unlockBtn
                : t.needMoreCash}
          </button>
        </div>
      </div>
    </div>
  );
}
