/**
 * Console-launcher Recent Activity Strip for ZERO40 TitleScreen Home view.
 * Bilingual EN/NY, zero pulsing dots, zero thick left accent bars.
 */

import type { CareerLevelId, Language, PersistentProgress } from '../../types/game';
import { PLAYER_CARS, STARTER_UNLOCKED_CARS } from '../../game/progressionData';
import type { Zero40SaveV2 } from '../../game/saveSystem';
import { IconCar, IconCheckCircle, IconMap, IconShieldAlert } from '../design/icons';

interface RecentActivityStripProps {
  language: Language;
  progress: PersistentProgress;
  save: Zero40SaveV2;
  onOpenGarage: () => void;
  onOpenAchievements: () => void;
}

export function RecentActivityStrip({
  language,
  progress,
  save,
  onOpenGarage,
  onOpenAchievements,
}: RecentActivityStripProps) {
  const clearedChapters = ([1, 2, 3, 4, 5] as CareerLevelId[]).filter(
    (lvl) => progress.completedLevels?.[lvl],
  ).length;
  const ownedCars = (save.cosmetics.unlockedCars ?? STARTER_UNLOCKED_CARS).length;
  const collectibles = save.collectibles.length;
  const unlockedAch = Object.values(save.achievements).filter((a) => a.unlocked).length;

  return (
    <section
      data-testid="title-recent-activity"
      aria-label={language === 'en' ? 'Recent Activity' : 'Zochitika Zaposachedwa'}
      className="w-full max-w-2xl grid grid-cols-2 sm:grid-cols-4 gap-2"
    >
      <div className="rounded-[var(--ds-radius-sm)] border border-white/12 bg-[#071117]/76 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)]">
          <IconCheckCircle size={13} className="text-[var(--ds-success-text)] shrink-0" />
          <span>{language === 'en' ? 'Chapters' : 'Mitu'}</span>
        </div>
        <div className="mt-0.5 font-display text-sm font-bold text-white tabular-nums">
          {clearedChapters} / 5
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenGarage}
        className="ds-focus-ring text-left rounded-[var(--ds-radius-sm)] border border-white/12 bg-[#071117]/76 hover:bg-[#10202a]/85 px-3 py-2 backdrop-blur-md transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)]">
          <IconCar size={13} className="text-[var(--ds-accent-text)] shrink-0" />
          <span>{language === 'en' ? 'Garage' : 'Garaji'}</span>
        </div>
        <div className="mt-0.5 font-display text-sm font-bold text-white tabular-nums">
          {ownedCars} / {PLAYER_CARS.length}
        </div>
      </button>

      <div className="rounded-[var(--ds-radius-sm)] border border-white/12 bg-[#071117]/76 px-3 py-2 backdrop-blur-md">
        <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)]">
          <IconMap size={13} className="text-sky-300 shrink-0" />
          <span>{language === 'en' ? 'Balance' : 'Ndalama'}</span>
        </div>
        <div className="mt-0.5 font-mono-tabular text-sm font-bold text-[var(--ds-accent-text)] tabular-nums truncate">
          MK {progress.cash.toLocaleString()}
        </div>
      </div>

      <button
        type="button"
        onClick={onOpenAchievements}
        className="ds-focus-ring text-left rounded-[var(--ds-radius-sm)] border border-white/12 bg-[#071117]/76 hover:bg-[#10202a]/85 px-3 py-2 backdrop-blur-md transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-1.5 text-[10px] font-mono-tabular uppercase tracking-wider text-[var(--ds-text-muted)]">
          <IconShieldAlert size={13} className="text-teal-300 shrink-0" />
          <span>{language === 'en' ? 'Badges' : 'Mabaji'}</span>
        </div>
        <div className="mt-0.5 font-display text-sm font-bold text-white tabular-nums">
          {unlockedAch} · {collectibles}/18
        </div>
      </button>
    </section>
  );
}
