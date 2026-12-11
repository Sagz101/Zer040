import { Camera, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';

interface PhotoModeBarProps {
  fov: number;
  filter: 'none' | 'warm' | 'golden' | 'noir';
  onChangeFov: (fov: number) => void;
  onChangeFilter: (filter: 'none' | 'warm' | 'golden' | 'noir') => void;
  onOrbit: (dYaw: number, dPitch: number, dDist: number) => void;
  onCapture: () => void;
  onExit: () => void;
}

export function PhotoModeBar({
  fov,
  filter,
  onChangeFov,
  onChangeFilter,
  onOrbit,
  onCapture,
  onExit,
}: PhotoModeBarProps) {
  return (
    <div className="absolute inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none">
      <div className="w-full max-w-3xl rounded-2xl border border-amber-400/45 bg-[#0b1318]/94 p-3.5 shadow-2xl pointer-events-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => onOrbit(-0.32, 0, 0)}
            className="rounded-lg bg-[#162229] hover:bg-[#20323c] p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
            title="Orbit Left"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOrbit(0.32, 0, 0)}
            className="rounded-lg bg-[#162229] hover:bg-[#20323c] p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
            title="Orbit Right"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOrbit(0, 0, -1.6)}
            className="rounded-lg bg-[#162229] hover:bg-[#20323c] p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => onOrbit(0, 0, 1.6)}
            className="rounded-lg bg-[#162229] hover:bg-[#20323c] p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono-tabular text-stone-400">FOV {fov}°</span>
          <input
            type="range"
            min={35}
            max={85}
            value={fov}
            onChange={(e) => onChangeFov(Number(e.target.value))}
            className="w-24 accent-amber-400 cursor-pointer"
          />
        </div>

        <div className="flex items-center gap-1">
          {(['none', 'warm', 'golden', 'noir'] as const).map((f) => (
            <button
              key={f}
              onClick={() => onChangeFilter(f)}
              className={`rounded-lg px-2.5 py-2 min-h-[44px] min-w-[44px] text-xs font-semibold uppercase cursor-pointer ${
                filter === f ? 'bg-amber-500 text-[#0c1215]' : 'bg-[#162229] text-stone-300'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onCapture}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2 min-h-[44px] font-display text-xs font-bold text-[#07140d] cursor-pointer"
          >
            <Camera className="w-4 h-4" />
            <span>Snap PNG</span>
          </button>
          <button
            onClick={onExit}
            className="rounded-xl border border-white/15 bg-[#162229] hover:bg-[#20323c] p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-stone-200 cursor-pointer"
            aria-label="Exit Photo Mode"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
