/**
 * Rotating bilingual driving & pursuit tips bar for ZERO40 Title / Loading states.
 */

import { useEffect, useState } from 'react';
import type { Language } from '../../types/game';
import { IconInfo } from '../design/icons';

const TIPS: readonly { en: string; ny: string }[] = Object.freeze([
  {
    en: 'Press [V] or [N] to cycle Chase, Far Chase, Bonnet, RHD Cockpit, and Action cameras.',
    ny: 'Dinani [V] kapena [N] kusintha kamera ya galimoto.',
  },
  {
    en: 'Hold [B] while driving to glance behind for 990 patrols or chopper lock.',
    ny: 'Gwirani [B] poyendetsa kuti muone kumbuyo.',
  },
  {
    en: 'In rural ambush zones, check signal bars before calling 990 emergency dispatch.',
    ny: 'M’madera akumidzi, yang’anani sigino musanayimbire 990.',
  },
  {
    en: 'Gravel Rally tyres boost Highland & Lakeshore grip while softening tarmac turn-in.',
    ny: 'Matayala a Gravel amathandiza pamsewu wa dothi ndi mchenga.',
  },
  {
    en: 'Collect driving rings before paying fines to unlock up to a 100% ring discount.',
    ny: 'Sonkhani zingwe musanalipire chindapusa kuti mupeze kuchotsera.',
  },
]);

interface LoadingTipsBarProps {
  language: Language;
  intervalMs?: number;
}

export function LoadingTipsBar({ language, intervalMs = 6500 }: LoadingTipsBarProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % TIPS.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  const tip = TIPS[index];

  return (
    <div
      data-testid="loading-tips-bar"
      className="flex items-center gap-2 rounded-[var(--ds-radius-xs)] border border-white/10 bg-[#071117]/72 px-3 py-1.5 text-[11px] text-[var(--ds-text-secondary)] max-w-2xl backdrop-blur-sm"
    >
      <IconInfo size={14} className="text-[var(--ds-accent-text)] shrink-0" />
      <span className="truncate">{language === 'en' ? tip.en : tip.ny}</span>
    </div>
  );
}
