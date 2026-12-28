import { Car, Eye, EyeOff, ShieldAlert, Trophy } from 'lucide-react';
import type { Language, TelemetrySnapshot } from '../types/game';

interface StadiumMatchOverlayProps {
  stadium?: TelemetrySnapshot['stadium'];
  language: Language;
  onToggleWatch: () => void;
}

export function StadiumMatchOverlay({
  stadium,
  language,
  onToggleWatch,
}: StadiumMatchOverlayProps) {
  if (!stadium) return null;
  if (!stadium.insideStadium && stadium.phase !== 'timeoutReady') return null;

  const isNy = language === 'ny';

  return (
    <div className="pointer-events-none absolute top-3 left-1/2 z-20 flex w-[min(94vw,430px)] -translate-x-1/2 flex-col items-center gap-2">
      {/* Live Scoreboard Banner */}
      <div className="pointer-events-auto flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-[#071117]/92 px-3.5 py-2 shadow-xl">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-amber-300">
            <Trophy className="h-3 w-3 shrink-0" />
            <span>Bingu National Stadium</span>
          </div>
          <div className="mt-0.5 flex items-center gap-2 font-display text-sm font-bold text-white">
            <span className="text-red-300">MW Scorchers</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-amber-300">
              {stadium.malawiGoals} – {stadium.argentinaGoals}
            </span>
            <span className="text-sky-300">Argentina</span>
            <span className="font-mono text-xs text-emerald-300">{stadium.matchMinute}&apos;</span>
          </div>
        </div>

        {stadium.insideStadium && (
          <button
            type="button"
            onClick={onToggleWatch}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-[#12222b] px-3 text-[11px] font-bold text-white hover:bg-[#1b3240] cursor-pointer"
          >
            {stadium.watchingMatch ? <EyeOff className="h-3.5 w-3.5 text-amber-300" /> : <Eye className="h-3.5 w-3.5 text-emerald-300" />}
            <span>{stadium.watchingMatch ? (isNy ? 'Bwerera' : 'Exit Cam') : (isNy ? 'Onera' : 'Watch')}</span>
          </button>
        )}
      </div>

      {/* Goal Celebration Strip */}
      {stadium.lastGoalTimerSec > 0 && stadium.lastGoalTeam && (
        <div className="rounded-lg border border-emerald-400/70 bg-emerald-950/92 px-3 py-1 text-xs font-bold text-emerald-200">
          {stadium.lastGoalTeam === 'malawi'
            ? (isNy ? 'GOOLO! Malawi Scorchers achita goolo!' : 'GOAL! Malawi Scorchers score!')
            : (isNy ? 'GOOLO! Argentina achita goolo!' : 'GOAL! Argentina score!')}
        </div>
      )}

      {/* Police Search Timeout Countdown */}
      {stadium.phase === 'searching' && (
        <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-red-400/70 bg-red-950/92 px-3 py-2 text-xs font-bold text-red-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-red-300 shrink-0" />
            <span>
              {isNy
                ? 'Apolisi akufufuza kunja — bisalani!'
                : 'Police searching outside — hold tight!'}
            </span>
          </div>
          <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-amber-300">
            {stadium.searchRemainingSec}s
          </span>
        </div>
      )}

      {/* Timeout Complete — Exit & Grab Fresh Car */}
      {stadium.phase === 'timeoutReady' && (
        <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-emerald-400/80 bg-emerald-950/94 px-3 py-2 text-xs font-bold text-emerald-100">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 text-emerald-300 shrink-0" />
            <span>
              {isNy
                ? 'Nthawi yatha! Tulukani mutenge galimoto ina'
                : 'Search timed out! Exit & grab a new car'}
              {stadium.nearestGetawayDistM !== null ? ` (${stadium.nearestGetawayDistM}m)` : ''}
            </span>
          </div>
          <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-emerald-300">
            {stadium.exitWindowSec}s
          </span>
        </div>
      )}
    </div>
  );
}
