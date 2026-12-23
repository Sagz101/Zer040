import { Camera, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { PhotoFilter } from '../types/game';

interface PhotoModeBarProps {
  fov: number;
  filter: PhotoFilter;
  onChangeFov: (fov: number) => void;
  onChangeFilter: (filter: PhotoFilter) => void;
  onOrbit: (dYaw: number, dPitch: number, dDist: number) => void;
  onCapture: () => void;
  onExit: () => void;
}

const FILTER_OPTIONS: ReadonlyArray<{ id: PhotoFilter; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'warm', label: 'Warm' },
  { id: 'golden', label: 'Golden' },
  { id: 'noir', label: 'Noir' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'cyberpunk', label: 'Cyberpunk' },
];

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
    <>
      {filter === 'warm' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_58%,rgba(120,53,15,0.22)_100%)]"
        />
      )}
      {filter === 'golden' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(251,191,36,0.18)_0%,transparent_55%,rgba(120,53,15,0.26)_100%)]"
        />
      )}
      {filter === 'noir' && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-20 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_48%,rgba(0,0,0,0.62)_100%)]"
        />
      )}
      {filter === 'sepia' && (
        <div aria-hidden="true" className="fixed inset-0 z-20 pointer-events-none">
          <div className="absolute inset-0 bg-amber-900/15 mix-blend-multiply" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_42%,rgba(44,24,10,0.58)_100%)]" />
          <div className="absolute inset-3 border border-amber-200/20" />
        </div>
      )}
      {filter === 'cyberpunk' && (
        <div aria-hidden="true" className="fixed inset-0 z-20 pointer-events-none">
          <div className="absolute inset-0 bg-[linear-gradient(125deg,rgba(6,182,212,0.22)_0%,transparent_44%,transparent_56%,rgba(236,72,153,0.24)_100%)] mix-blend-screen" />
          <div className="absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.14)_0px,rgba(0,0,0,0.14)_1px,transparent_1px,transparent_3px)]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_46%,rgba(10,4,24,0.64)_100%)]" />
        </div>
      )}

      <div className="absolute inset-x-0 bottom-4 z-30 flex justify-center px-4 pointer-events-none">
        <div className="w-full max-w-5xl rounded-2xl border border-amber-400/45 bg-[#0b1318]/94 p-3.5 shadow-2xl pointer-events-auto flex flex-wrap items-center justify-between gap-3">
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

          <div className="flex flex-wrap items-center gap-1">
            {FILTER_OPTIONS.map(({ id, label }) => {
              const active = filter === id;
              const activeCls =
                id === 'cyberpunk'
                  ? 'bg-gradient-to-r from-cyan-400 to-fuchsia-500 text-[#09040f]'
                  : id === 'sepia'
                    ? 'bg-amber-700 text-amber-50'
                    : 'bg-amber-500 text-[#0c1215]';
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeFilter(id)}
                  className={`rounded-lg px-2.5 py-2 min-h-[44px] min-w-[44px] text-xs font-semibold uppercase cursor-pointer transition-colors ${
                    active ? activeCls : 'bg-[#162229] text-stone-300 hover:bg-[#20323c]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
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
    </>
  );
}
