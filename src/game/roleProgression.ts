import type { CareerLevelId } from '../types/game';

/**
 * Police 990 and Directorate role access is a campaign reward.
 * Completing the first campaign round (Chapter 1) unlocks the law-enforcement roles.
 */
export function isFlipSidesUnlocked(
  completedLevels?: Partial<Record<CareerLevelId, boolean>>,
  persistedUnlock?: boolean,
): boolean {
  return Boolean(persistedUnlock || completedLevels?.[1]);
}
