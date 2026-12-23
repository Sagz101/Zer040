/**
 * 3-tap first-drive preference check (Language, Default Camera, Comfort).
 */

import type { Language } from '../../types/game';
import { Button } from '../design';

interface PreferenceCheckCardProps {
  language: Language;
  reducedMotion: boolean;
  subtitlesEnabled: boolean;
  onToggleLanguage: () => void;
  onToggleReducedMotion: () => void;
  onToggleSubtitles: () => void;
  onDone: () => void;
}

export function PreferenceCheckCard({
  language,
  reducedMotion,
  subtitlesEnabled,
  onToggleLanguage,
  onToggleReducedMotion,
  onToggleSubtitles,
  onDone,
}: PreferenceCheckCardProps) {
  return (
    <div
      data-testid="preference-check-card"
      className="rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-strong)] bg-[#081218] p-4 space-y-3"
    >
      <div className="font-display text-sm font-bold uppercase tracking-wider text-white">
        {language === 'en' ? 'Quick 3-Tap Setup' : 'Kukonzekera Kwachangu'}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onToggleLanguage}
          className="ds-focus-ring rounded-[var(--ds-radius-xs)] border border-white/15 bg-[#101e27] px-3 py-2.5 min-h-[48px] text-xs font-bold text-white cursor-pointer"
        >
          {language === 'en' ? 'Language: English' : 'Chilankhulo: Chichewa'}
        </button>
        <button
          type="button"
          onClick={onToggleReducedMotion}
          className="ds-focus-ring rounded-[var(--ds-radius-xs)] border border-white/15 bg-[#101e27] px-3 py-2.5 min-h-[48px] text-xs font-bold text-white cursor-pointer"
        >
          {`Reduced Motion: ${reducedMotion ? 'ON' : 'OFF'}`}
        </button>
        <button
          type="button"
          onClick={onToggleSubtitles}
          className="ds-focus-ring rounded-[var(--ds-radius-xs)] border border-white/15 bg-[#101e27] px-3 py-2.5 min-h-[48px] text-xs font-bold text-white cursor-pointer"
        >
          {`Subtitles: ${subtitlesEnabled ? 'ON' : 'OFF'}`}
        </button>
      </div>
      <div className="flex justify-end">
        <Button variant="primary" size="sm" onClick={onDone}>
          {language === 'en' ? 'Continue to Drive' : 'Pitirizani'}
        </Button>
      </div>
    </div>
  );
}
