/**
 * Left-Edge Radio Ticker Zone: slides in for UI_CONFIG.hud.radioTickerShowMs (4s)
 * on track change while driving, then gracefully retracts so the view stays clean.
 */

import { useEffect, useState } from 'react';
import { UI_CONFIG } from '../design/uiConfig';
import { Z_INDEX } from '../design/zIndex';
import { IconRadio } from '../design/icons';
import { getRadioTrackMeta } from '../../game/radioData';
import type { Language, RadioTrackId } from '../../types/game';

export interface RadioTickerZoneProps {
  trackId: RadioTrackId | undefined;
  language: Language;
  visible: boolean;
}

export function RadioTickerZone({ trackId, language, visible }: RadioTickerZoneProps) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    if (!visible || !trackId || trackId === 'off') {
      setShown(false);
      return;
    }
    setShown(true);
    const timer = window.setTimeout(() => {
      setShown(false);
    }, UI_CONFIG.hud.radioTickerShowMs);
    return () => window.clearTimeout(timer);
  }, [trackId, visible]);

  if (!visible || !trackId || trackId === 'off') return null;

  const trackMeta = getRadioTrackMeta(trackId);
  const title = language === 'ny' ? trackMeta.titleNy : trackMeta.titleEn;
  const genre = language === 'ny' ? trackMeta.genreNy : trackMeta.genreEn;

  return (
    <div
      data-hud-zone="radio-ticker"
      aria-live="polite"
      style={{
        zIndex: Z_INDEX.radioTicker,
        transform: shown ? 'translateX(0)' : 'translateX(-115%)',
        opacity: shown ? 1 : 0,
        transition: `transform ${UI_CONFIG.motion.slowMs}ms var(--ds-ease-out), opacity ${UI_CONFIG.motion.normalMs}ms var(--ds-ease-out)`,
      }}
      className="ds-hud-zone hidden sm:flex items-center gap-2.5 max-w-[232px] rounded-[var(--ds-radius-sm)] ds-panel px-2.5 py-1.5 shadow-lg pointer-events-none"
    >
      <IconRadio size={16} className="text-[var(--ds-accent-text)] shrink-0" />
      <div className="min-w-0 leading-tight">
        <div className="font-display text-[11px] font-bold text-[var(--ds-text-primary)] truncate">
          {title}
        </div>
        <div className="font-mono-tabular text-[10px] text-[var(--ds-text-secondary)] truncate">
          {trackMeta.freqLabel} · {genre}
        </div>
      </div>
    </div>
  );
}
