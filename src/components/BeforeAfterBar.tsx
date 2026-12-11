import { ArrowLeft, Camera, Eye, Footprints } from 'lucide-react';
import { ShowcaseCameraPreset, ShowcaseVariant } from '../types/game';

interface BeforeAfterBarProps {
  variant: ShowcaseVariant;
  preset: ShowcaseCameraPreset;
  onChangeVariant: (variant: ShowcaseVariant) => void;
  onChangePreset: (preset: ShowcaseCameraPreset) => void;
  onExit: () => void;
}

const PRESETS: Array<{ id: ShowcaseCameraPreset; label: string }> = [
  { id: 'marketWalk', label: 'Market Walk' },
  { id: 'driving', label: 'Driving View' },
  { id: 'police990', label: 'Police 990' },
  { id: 'directorate040', label: '040 MG' },
  { id: 'free', label: 'Play Live (WASD / E)' },
];

export function BeforeAfterBar({
  variant,
  preset,
  onChangeVariant,
  onChangePreset,
  onExit,
}: BeforeAfterBarProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4">
      {/* Top Info Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-amber-400/35 bg-[#0c1418] px-3.5 py-2 text-xs text-stone-200 shadow-lg">
          <Eye className="h-4 w-4 text-amber-400 shrink-0" />
          <div>
            <span className="font-display font-bold text-white tracking-wide">
              LILONGWE MARKET & FLEET COMPARISON
            </span>
            <span className="ml-2 font-mono-tabular text-stone-400">
              {variant === 'after'
                ? 'After: Sculpted Shopfronts, Verandas, Patched Tarmac, RHD Fleet & Golden Hour'
                : 'Before: Legacy Box Buildings, Flat Asphalt & High Midday Sun'}
            </span>
          </div>
        </div>

        <button
          onClick={onExit}
          className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-white/20 bg-[#0c1418] px-3 py-2 min-h-[44px] min-w-[44px] text-xs font-semibold text-stone-100 hover:bg-[#16232b] transition-colors cursor-pointer shadow-lg"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-amber-400" />
          <span>Back to Menu</span>
        </button>
      </div>

      {/* Bottom Docked Switcher & Presets */}
      <div className="mx-auto w-full max-w-4xl pointer-events-auto rounded-xl border border-white/15 bg-[#0c1418] p-3 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Before vs After Toggle */}
          <div className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#080e11] p-1">
            <button
              onClick={() => onChangeVariant('before')}
              className={`rounded-md px-3 py-1.5 min-h-[44px] min-w-[44px] text-xs font-display font-bold tracking-wide transition-colors cursor-pointer ${
                variant === 'before'
                  ? 'bg-stone-200 text-[#0c1215]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              Before (Original)
            </button>
            <button
              onClick={() => onChangeVariant('after')}
              className={`rounded-md px-3 py-1.5 min-h-[44px] min-w-[44px] text-xs font-display font-bold tracking-wide transition-colors cursor-pointer ${
                variant === 'after'
                  ? 'bg-amber-500 text-[#0c1215]'
                  : 'text-stone-300 hover:text-white'
              }`}
            >
              After (Upgraded)
            </button>
          </div>

          {/* Camera Angles & Live Walk/Drive */}
          <div className="flex flex-wrap items-center gap-1.5">
            <Camera className="h-3.5 w-3.5 text-stone-400 mr-1 hidden sm:block" />
            {PRESETS.map((p) => {
              const active = preset === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => onChangePreset(p.id)}
                  className={`flex items-center gap-1 rounded-md border px-2.5 py-1.5 min-h-[44px] min-w-[44px] text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                      : 'border-white/10 bg-[#121c22] text-stone-300 hover:border-white/30 hover:text-white'
                  }`}
                >
                  {p.id === 'free' && <Footprints className="h-3 w-3 text-amber-400" />}
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
