/**
 * Searchable bilingual Help Center panel with Replay Tutorial action.
 */

import { useMemo, useState } from 'react';
import type { Language } from '../../types/game';
import { Button, IconClose, IconInfo } from '../design';

interface HelpTopic {
  id: string;
  categoryEn: string;
  categoryNy: string;
  titleEn: string;
  titleNy: string;
  bodyEn: string;
  bodyNy: string;
  keys: string;
}

const HELP_TOPICS: readonly HelpTopic[] = Object.freeze([
  {
    id: 'drive',
    categoryEn: 'Driving',
    categoryNy: 'Kuyendetsa',
    titleEn: 'Steering, Boost & Look Back',
    titleNy: 'Kuyendetsa, Boost & Kuyang’ana Kumbuyo',
    bodyEn: 'Keep left on Malawi roads. Use Shift for boost on open straights and hold B to glance behind for 990 patrols.',
    bodyNy: 'Yendani kumanzere. Gwiritsani Shift pa boost ndipo gwirani B kuona kumbuyo.',
    keys: 'W A S D · Shift · B',
  },
  {
    id: 'camera',
    categoryEn: 'Camera',
    categoryNy: 'Kamera',
    titleEn: '5 Camera Modes & RHD Cockpit',
    titleNy: 'Kamera 5 & M’kati mwa Galimoto',
    bodyEn: 'Cycle Chase, Far Chase, Bonnet, RHD Cockpit, and Action cam. Adjust FOV, Horizon Lock, and Head Bob in Settings.',
    bodyNy: 'Sinthani Chase, Far, Bonnet, Cockpit ndi Action cam.',
    keys: 'V / N',
  },
  {
    id: 'ambush',
    categoryEn: 'Safety',
    categoryNy: 'Chitetezo',
    titleEn: 'Rural Bandit Ambush & 990 Dispatch',
    titleNy: 'Zikamba za Kumidzi & 990',
    bodyEn: 'Rural routes carry ambush risk. Check signal bars before calling 990; you can also outrun the ambush perimeter.',
    bodyNy: 'Yang’anani sigino musanayimbire 990 pamene mwapeza chikamba.',
    keys: 'C',
  },
  {
    id: 'fines',
    categoryEn: 'Economy',
    categoryNy: 'Ndalama',
    titleEn: 'Fines, Driving Rings & KwachaPay',
    titleNy: 'Zindapusa, Zingwe & KwachaPay',
    bodyEn: 'Comply safely to cut fines. Collect driving rings to unlock up to 100% discount before settling via KwachaPay or NyasaWallet.',
    bodyNy: 'Sonkhani zingwe kuti muchepetse chindapusa musanalipire.',
    keys: 'P',
  },
  {
    id: 'garage',
    categoryEn: 'Garage',
    categoryNy: 'Garaji',
    titleEn: 'Upgrades, Tyre Compounds & Fleet',
    titleNy: 'Mphamvu, Matayala & Magalimoto',
    bodyEn: 'Switch between Speed, Grip, and Stealth build paths. Gravel Rally tyres boost Highland & Lakeshore traction.',
    bodyNy: 'Sinthani pakati pa Speed, Grip, ndi Stealth mu Garaji.',
    keys: 'Q / E · R',
  },
  {
    id: 'hud',
    categoryEn: 'Interface',
    categoryNy: 'Zowonetsera',
    titleEn: 'Cinematic HUD & Custom Layout',
    titleNy: 'Cinematic HUD & Mapangidwe',
    bodyEn: 'Press H anytime for Minimal/Cinematic HUD. Reposition or scale HUD zones in Settings → Controls & Access.',
    bodyNy: 'Dinani H kuti muchepetse HUD.',
    keys: 'H · M · Esc',
  },
]);

interface HelpCenterDrawerProps {
  language: Language;
  onReplayTutorial?: () => void;
  onClose: () => void;
}

export function HelpCenterDrawer({ language, onReplayTutorial, onClose }: HelpCenterDrawerProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_TOPICS;
    return HELP_TOPICS.filter((t) => {
      const hay = `${t.categoryEn} ${t.categoryNy} ${t.titleEn} ${t.titleNy} ${t.bodyEn} ${t.bodyNy} ${t.keys}`.toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  return (
    <div
      data-testid="help-center-drawer"
      className="space-y-3 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-strong)] bg-[#071118] p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wider text-[var(--ds-accent-text)]">
          <IconInfo size={16} />
          <span>{language === 'en' ? 'Help Center' : 'Malo Othandiza'}</span>
        </div>
        <div className="flex items-center gap-2">
          {onReplayTutorial && (
            <Button variant="secondary" size="sm" onClick={onReplayTutorial}>
              {language === 'en' ? 'Replay Tutorial' : 'Bwezerani Malangizo'}
            </Button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help"
            className="ds-focus-ring min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-[var(--ds-radius-xs)] border border-white/15 text-[var(--ds-text-secondary)] hover:text-white cursor-pointer"
          >
            <IconClose size={16} />
          </button>
        </div>
      </div>

      <input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={language === 'en' ? 'Search controls, ambush, fines, camera…' : 'Fufuzani malangizo…'}
        className="ds-focus-ring w-full min-h-[42px] rounded-[var(--ds-radius-xs)] border border-white/15 bg-[#0c1821] px-3 text-xs text-white placeholder:text-[var(--ds-text-muted)]"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
        {filtered.length === 0 ? (
          <p className="col-span-2 text-xs text-[var(--ds-text-muted)] py-4 text-center">
            {language === 'en' ? 'No matching topics.' : 'Palibe zopezeka.'}
          </p>
        ) : (
          filtered.map((topic) => (
            <article
              key={topic.id}
              className="rounded-[var(--ds-radius-xs)] border border-white/10 bg-[#0b151e] p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
                <span className="uppercase text-teal-300">{language === 'en' ? topic.categoryEn : topic.categoryNy}</span>
                <kbd className="text-[var(--ds-accent-text)] font-bold">{topic.keys}</kbd>
              </div>
              <div className="font-display text-xs font-bold text-white">
                {language === 'en' ? topic.titleEn : topic.titleNy}
              </div>
              <p className="text-[11px] text-[var(--ds-text-secondary)] leading-snug">
                {language === 'en' ? topic.bodyEn : topic.bodyNy}
              </p>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
