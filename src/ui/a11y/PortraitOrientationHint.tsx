/**
 * Dismissible portrait orientation hint for narrow mobile viewports (<= 520px portrait).
 */

import { useEffect, useState } from 'react';
import type { Language } from '../../types/game';
import { UI_CONFIG, Z_INDEX } from '../design';

interface PortraitOrientationHintProps {
  language: Language;
}

export function PortraitOrientationHint({ language }: PortraitOrientationHintProps) {
  const [dismissed, setDismissed] = useState(false);
  const [isNarrowPortrait, setIsNarrowPortrait] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const check = () => {
      const portrait = window.innerHeight > window.innerWidth;
      const narrow = window.innerWidth <= UI_CONFIG.breakpoints.mobilePortraitMax;
      setIsNarrowPortrait(portrait && narrow);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (dismissed || !isNarrowPortrait) return null;

  return (
    <div
      data-testid="portrait-orientation-hint"
      role="status"
      style={{
        zIndex: Z_INDEX.orientationHint,
        bottom: 'max(0.75rem, env(safe-area-inset-bottom))',
        left: 'max(0.75rem, env(safe-area-inset-left))',
        right: 'max(0.75rem, env(safe-area-inset-right))',
      }}
      className="fixed flex items-center justify-between gap-3 rounded-[var(--ds-radius-sm)] border border-[var(--ds-accent)]/55 bg-[#09131a]/95 px-3.5 py-2.5 shadow-2xl pointer-events-auto backdrop-blur-md"
    >
      <span className="text-xs text-[var(--ds-text-primary)] leading-snug">
        {language === 'en'
          ? 'Rotate to landscape for the widest cockpit & road view.'
          : 'Tembenuzani foni kuti muone msewu bwino.'}
      </span>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        className="min-h-[48px] min-w-[48px] px-3 rounded-[var(--ds-radius-xs)] border border-white/20 bg-white/10 text-[11px] font-display font-bold uppercase text-[var(--ds-accent-text)] cursor-pointer shrink-0"
      >
        {language === 'en' ? 'OK' : 'Chabwino'}
      </button>
    </div>
  );
}
