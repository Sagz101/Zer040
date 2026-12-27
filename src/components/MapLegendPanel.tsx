import { Lock } from 'lucide-react';
import {
  resolveLegendItems,
  type MapFilterState,
  type MapLegendItem,
} from '../game/mapFilters';
import type { Language } from '../types/game';

export interface MapLegendPanelProps {
  filters: MapFilterState;
  language?: Language;
  inPursuit?: boolean;
  plateAlert?: boolean;
  airborne?: boolean;
  chapter1?: boolean;
}

function LegendSwatch({ item }: { item: MapLegendItem }) {
  const borderStyle = item.border ? `1px solid ${item.border}` : undefined;
  switch (item.shape) {
    case 'circle':
      return (
        <span
          className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
          style={{ backgroundColor: item.color, border: borderStyle }}
          aria-hidden="true"
        />
      );
    case 'diamond':
      return (
        <span
          className="inline-block w-2 h-2 rotate-45 shrink-0"
          style={{ backgroundColor: item.color, border: borderStyle }}
          aria-hidden="true"
        />
      );
    case 'line':
      return (
        <span
          className="inline-block w-3 h-0.5 shrink-0"
          style={{ backgroundColor: item.color }}
          aria-hidden="true"
        />
      );
    case 'crosshair':
      return (
        <span
          className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
          style={{ border: `1.5px solid ${item.color}`, backgroundColor: 'rgba(56,189,248,0.18)' }}
          aria-hidden="true"
        />
      );
    case 'arrow':
      return (
        <span
          className="inline-block w-0 h-0 shrink-0"
          style={{
            borderLeft: '4.5px solid transparent',
            borderRight: '4.5px solid transparent',
            borderBottom: `8px solid ${item.color}`,
          }}
          aria-hidden="true"
        />
      );
    case 'square':
    default:
      return (
        <span
          className="inline-block w-2.5 h-2.5 shrink-0"
          style={{ backgroundColor: item.color, border: borderStyle }}
          aria-hidden="true"
        />
      );
  }
}

export function MapLegendPanel({
  filters,
  language = 'en',
  inPursuit = false,
  plateAlert = false,
  airborne = false,
  chapter1 = false,
}: MapLegendPanelProps) {
  const ctx = { filters, inPursuit, plateAlert, airborne, chapter1 };
  const items = resolveLegendItems(ctx);

  const statusNotes: string[] = [];
  if (inPursuit) {
    statusNotes.push(
      language === 'en'
        ? 'Threats & routes locked during pursuit.'
        : 'Ziwopsezo ndi njira zatsekedwa pa kuthamangitsa.',
    );
  } else if (plateAlert) {
    statusNotes.push(
      language === 'en'
        ? 'Threats & routes locked during plate alert.'
        : 'Ziwopsezo ndi njira zatsekedwa pa chenjezo.',
    );
  }
  if (airborne) {
    statusNotes.push(
      language === 'en'
        ? 'Airfields locked while airborne.'
        : 'Mabwalo a ndege atsekedwa muli mlengalenga.',
    );
  }
  if (chapter1) {
    statusNotes.push(
      language === 'en'
        ? 'Ch.1 keeps evidence, landmarks & threats visible.'
        : 'Ch.1 ikuwonetsa umboni, malo ndi ziwopsezo.',
    );
  }

  return (
    <div data-testid="map-legend-panel">
      <div className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-stone-400 mb-2">
        {language === 'en' ? 'Legend' : 'Zizindikiro'}
      </div>
      <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-[10px] font-mono-tabular text-stone-300">
        {items.map((item) => (
          <span key={item.id} className="flex items-center gap-1.5 min-w-0" data-legend-id={item.id}>
            <LegendSwatch item={item} />
            <span className="truncate">{language === 'en' ? item.labelEn : item.labelNy}</span>
            {item.locked && <Lock className="w-2.5 h-2.5 text-amber-300/80 shrink-0" aria-hidden="true" />}
          </span>
        ))}
      </div>
      {statusNotes.length > 0 && (
        <p className="z40-map-legend-status" data-testid="map-legend-status">
          <Lock className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
          <span>{statusNotes.join(' ')}</span>
        </p>
      )}
    </div>
  );
}
