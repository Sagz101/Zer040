import { Lock } from 'lucide-react';
import {
  MAP_FILTER_LABELS,
  MAP_FILTER_ORDER,
  getLockedMapFilters,
  resolveEffectiveFilters,
  toggleMapFilter,
  type MapFilterKey,
  type MapFilterState,
} from '../game/mapFilters';
import type { Language } from '../types/game';

export interface MapFilterToolbarProps {
  filters: MapFilterState;
  onChange: (next: MapFilterState) => void;
  language?: Language;
  inPursuit?: boolean;
  plateAlert?: boolean;
  airborne?: boolean;
  chapter1?: boolean;
}

const LOCK_TITLE: Record<string, { en: string; ny: string }> = {
  pursuit: { en: 'Locked on during active pursuit', ny: 'Zatsekedwa pa kuthamangitsa' },
  plateAlert: { en: 'Locked on during plate alert', ny: 'Zatsekedwa pa chenjezo la nambala' },
  airborne: { en: 'Locked on while airborne', ny: 'Zatsekedwa muli mlengalenga' },
  chapter1: { en: 'Required for Chapter 1 intel', ny: 'Zofunikira pa Chapter 1' },
};

export function MapFilterToolbar({
  filters,
  onChange,
  language = 'en',
  inPursuit = false,
  plateAlert = false,
  airborne = false,
  chapter1 = false,
}: MapFilterToolbarProps) {
  const ctx = { filters, inPursuit, plateAlert, airborne, chapter1 };
  const effective = resolveEffectiveFilters(ctx);
  const locked = getLockedMapFilters(ctx);

  const handleToggle = (key: MapFilterKey) => {
    const next = toggleMapFilter(filters, key, { inPursuit, plateAlert, airborne, chapter1 });
    if (next !== filters) onChange(next);
  };

  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={language === 'en' ? 'Map layers' : 'Zigawo za mapu'} data-testid="map-filter-toolbar">
      {MAP_FILTER_ORDER.map((key) => {
        const active = effective[key];
        const lockReason = locked[key];
        const isLocked = Boolean(lockReason);
        const label = MAP_FILTER_LABELS[key][language];
        const title = lockReason ? LOCK_TITLE[lockReason][language] : label;

        return (
          <button
            key={key}
            type="button"
            onClick={() => handleToggle(key)}
            aria-pressed={active}
            aria-disabled={isLocked || undefined}
            data-filter-key={key}
            data-locked={isLocked ? 'true' : undefined}
            title={title}
            className={`z40-map-filter-chip px-2.5 py-1 inline-flex items-center gap-1 text-[10px] font-mono-tabular font-bold uppercase tracking-wider border rounded-[2px] transition-colors whitespace-nowrap shrink-0 ${
              isLocked
                ? 'z40-map-filter-chip--locked'
                : active
                  ? 'bg-sky-500/25 border-sky-400/70 text-sky-100 cursor-pointer'
                  : 'bg-[#0b1217] border-white/12 text-stone-400 hover:text-stone-200 cursor-pointer'
            }`}
          >
            {isLocked && <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />}
            <span>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
