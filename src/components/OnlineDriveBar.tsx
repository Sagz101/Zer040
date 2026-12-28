import { useState } from 'react';
import { CarFront, Send, Trophy, Volume2, Waves } from 'lucide-react';
import type { DriverInteractionEvent, DriverInteractionKind } from '../types/game';

interface OnlineDriveBarProps {
  interactions: DriverInteractionEvent[];
  playerCount: number;
  onInteract: (kind: DriverInteractionKind, message?: string) => void;
}

const KIND_LABELS: Record<DriverInteractionKind, string> = {
  honk: 'HONK!',
  wave: 'Waved',
  race: 'Race me on M1!',
  stadium: 'Meet at Stadium!',
  cheerScorchers: 'Go Scorchers!',
  cheerArgentina: 'Vamos Argentina!',
  gg: 'GG!',
  chat: '',
};

export function OnlineDriveBar({
  interactions,
  playerCount,
  onInteract,
}: OnlineDriveBarProps) {
  const [draft, setDraft] = useState('');
  const [chatOpen, setChatOpen] = useState(false);

  const recent = interactions.slice(-2);

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean) return;
    onInteract('chat', clean);
    setDraft('');
    setChatOpen(false);
  };

  return (
    <div className="pointer-events-none fixed bottom-20 left-3 z-20 flex w-[min(92vw,340px)] flex-col gap-1.5 sm:bottom-5">
      {/* Live interaction feed */}
      {recent.map((ev) => (
        <div
          key={ev.id}
          className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#091217]/92 px-2.5 py-1.5 text-[11px] text-white shadow-lg"
        >
          <span
            className="h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: ev.accentHex || '#f59e0b' }}
          />
          <span className="font-bold text-amber-200 truncate max-w-[96px]">
            {ev.senderName}
          </span>
          {ev.teamSupport === 'malawi' && (
            <span className="rounded bg-red-500/25 px-1 text-[9px] font-mono text-red-200">MW</span>
          )}
          {ev.teamSupport === 'argentina' && (
            <span className="rounded bg-sky-500/25 px-1 text-[9px] font-mono text-sky-200">ARG</span>
          )}
          <span className="truncate text-stone-200">
            {ev.message || KIND_LABELS[ev.kind]}
          </span>
        </div>
      ))}

      {/* Quick 1-tap driving interactions */}
      <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-xl border border-white/15 bg-[#091217]/92 p-1.5 shadow-lg">
        <span className="px-1.5 font-mono text-[10px] font-bold text-emerald-300">
          {playerCount} LIVE
        </span>
        <button
          type="button"
          onClick={() => onInteract('honk')}
          className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/10 bg-[#14232c] px-2 text-[10px] font-bold text-amber-200 hover:bg-[#1e3442] cursor-pointer"
          title="Honk horn"
        >
          <Volume2 className="h-3 w-3" />
          Honk
        </button>
        <button
          type="button"
          onClick={() => onInteract('wave')}
          className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/10 bg-[#14232c] px-2 text-[10px] font-bold text-sky-200 hover:bg-[#1e3442] cursor-pointer"
        >
          <Waves className="h-3 w-3" />
          Wave
        </button>
        <button
          type="button"
          onClick={() => onInteract('race')}
          className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/10 bg-[#14232c] px-2 text-[10px] font-bold text-orange-200 hover:bg-[#1e3442] cursor-pointer"
        >
          <CarFront className="h-3 w-3" />
          Race
        </button>
        <button
          type="button"
          onClick={() => onInteract('stadium')}
          className="flex min-h-[34px] items-center gap-1 rounded-md border border-white/10 bg-[#14232c] px-2 text-[10px] font-bold text-emerald-200 hover:bg-[#1e3442] cursor-pointer"
        >
          <Trophy className="h-3 w-3" />
          Pitch
        </button>
        <button
          type="button"
          onClick={() => setChatOpen((v) => !v)}
          className="min-h-[34px] rounded-md border border-amber-400/40 bg-amber-500/20 px-2 text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 cursor-pointer"
        >
          Say
        </button>
      </div>

      {chatOpen && (
        <div className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#091217]/95 p-1.5">
          <input
            type="text"
            maxLength={64}
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') handleSend();
              if (e.key === 'Escape') setChatOpen(false);
            }}
            placeholder="Message online drivers..."
            className="min-w-0 flex-1 rounded bg-[#101c24] px-2.5 py-1.5 text-xs text-white focus:outline-none focus:ring-1 focus:ring-amber-400"
          />
          <button
            type="button"
            onClick={handleSend}
            className="flex h-8 w-8 items-center justify-center rounded bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer"
            aria-label="Send message"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
