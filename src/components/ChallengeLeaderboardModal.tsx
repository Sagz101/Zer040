import { Language } from '../types/game';
import { ChallengeSpec, getActiveDailyChallenge, getActiveWeeklyChallenge } from '../game/challengeSystem';
import { OfflineLeaderboardEntry, Zero40SaveV2 } from '../game/saveSystem';
import { Calendar, CheckCircle2, Play, Trophy, X } from 'lucide-react';

interface ChallengeLeaderboardModalProps {
  save: Zero40SaveV2;
  language: Language;
  onLaunchChallenge: (spec: ChallengeSpec) => void;
  onClose: () => void;
}

export function ChallengeLeaderboardModal({
  save,
  language,
  onLaunchChallenge,
  onClose,
}: ChallengeLeaderboardModalProps) {
  const daily = getActiveDailyChallenge();
  const weekly = getActiveWeeklyChallenge();

  const dailyDone = save.dailyChallenge?.dateKey === daily.dateKey && save.dailyChallenge.completed;
  const weeklyDone = save.weeklyChallenge?.dateKey === weekly.dateKey && save.weeklyChallenge.completed;

  const renderChallengeCard = (spec: ChallengeSpec, done: boolean, bestTime: number | null) => (
    <div className="rounded-xl border border-white/15 bg-[#0b1115] p-4 flex flex-col justify-between gap-3">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono-tabular text-[11px] font-bold uppercase text-amber-300">
            {spec.kind === 'daily'
              ? `${language === 'en' ? 'Daily Dispatch' : 'Uthenga wa Tsiku'} · ${spec.dateKey}`
              : `${language === 'en' ? 'Weekly Dispatch' : 'Uthenga wa Sabata'} · ${spec.dateKey}`}
          </span>
          {done && (
            <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-300">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{language === 'en' ? 'CLEARED' : 'ZAMALIZIDWA'}</span>
            </span>
          )}
        </div>
        <div className="mt-1 font-display text-sm font-bold text-white">
          {language === 'en' ? spec.titleEn : spec.titleNy}
        </div>
        <p className="mt-1 text-xs text-stone-300 leading-snug">
          {language === 'en' ? spec.descEn : spec.descNy}
        </p>
        <div className="mt-2 font-mono-tabular text-[11px] text-stone-400">
          {language === 'en' ? 'Chapter' : 'Mutu'} {spec.level} · {spec.weather.toUpperCase()} · {spec.timeOfDay.toUpperCase()} · {language === 'en' ? 'Target' : 'Cholinga'} ≤ {spec.targetTimeSec}s · {language === 'en' ? 'Bonus' : 'Mphotho'} MK {spec.rewardMk.toLocaleString()}
          {bestTime !== null && (
            <span className="text-sky-300"> · {language === 'en' ? 'Best' : 'Yabwino'} {bestTime}s</span>
          )}
        </div>
      </div>

      <button
        onClick={() => onLaunchChallenge(spec)}
        className="flex items-center justify-center gap-2 w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-2.5 min-h-[44px] font-display text-xs font-bold text-[#0c1215] cursor-pointer"
      >
        <Play className="w-3.5 h-3.5 fill-current" />
        <span>
          {language === 'en'
            ? `Launch ${spec.kind === 'daily' ? 'Daily' : 'Weekly'} Run`
            : `Yambani ${spec.kind === 'daily' ? 'Mayeso a Tsiku' : 'Mayeso a Sabata'}`}
        </span>
      </button>
    </div>
  );

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060a0d]/88 p-4 pointer-events-auto">
      <div className="w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0f171c] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-lg font-bold text-white">
              {language === 'en' ? 'Daily / Weekly Dispatches & Personal Leaderboard' : 'Mayeso a Tsiku & Mndandanda'}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#162229] p-2 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-300 hover:text-white cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          {renderChallengeCard(daily, dailyDone, save.dailyChallenge?.bestTimeSec ?? null)}
          {renderChallengeCard(weekly, weeklyDone, save.weeklyChallenge?.bestTimeSec ?? null)}
        </div>

        <div className="mt-5 rounded-xl border border-white/10 bg-[#0b1115] p-4">
          <div className="flex items-center gap-2 font-display text-xs font-bold uppercase tracking-wider text-sky-300 mb-3">
            <Trophy className="w-4 h-4" />
            <span>
              {language === 'en' ? 'Personal Offline Leaderboard' : 'Mndandanda wa Mbiri Yanu'}
            </span>
          </div>
          {save.offlineLeaderboard.length === 0 ? (
            <p className="text-xs text-stone-400">
              {language === 'en'
                ? 'Complete any Chapter or Daily Dispatch to record your first personal-best run and ghost car.'
                : 'Malizani Mutu kapena Mayeso a Tsiku kuti mulembe nthawi yanu yabwino yoyamba.'}
            </p>
          ) : (
            <div className="space-y-1.5 text-xs font-mono-tabular">
              {save.offlineLeaderboard.slice(0, 10).map((entry: OfflineLeaderboardEntry, idx: number) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#10181d] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-amber-400 font-bold">#{idx + 1}</span>
                    <span className="text-white truncate">{entry.labelEn}</span>
                    {entry.clean && (
                      <span className="text-emerald-400 text-[10px] font-bold">
                        {language === 'en' ? 'CLEAN' : 'ZOYERA'}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0 text-stone-300">
                    <span>{entry.timeSec}s</span>
                    <span className="text-sky-300 font-bold">{entry.score} pts</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
