/**
 * Priority alert queue for the ZERO40 in-race HUD.
 * Enforces: critical > warning > info, deduplication by id, and a hard cap
 * of UI_CONFIG.hud.maxVisibleBanners (2) visible simultaneously.
 */

import { UI_CONFIG } from '../design/uiConfig';

export type HudAlertPriority = 'info' | 'warning' | 'critical';

export interface QueuedHudAlert {
  id: string;
  priority: HudAlertPriority;
  tone: 'red' | 'amber' | 'emerald' | 'sky';
  text: string;
  actionLabel?: string;
  onAction?: () => void;
  timestampMs?: number;
}

const PRIORITY_RANK: Record<HudAlertPriority, number> = {
  critical: 3,
  warning: 2,
  info: 1,
};

/**
 * Deduplicates by id (keeping the higher-priority or newer entry), sorts
 * critical -> warning -> info, and slices to at most maxVisible banners.
 */
export function selectVisibleAlerts(
  alerts: ReadonlyArray<QueuedHudAlert>,
  maxVisible: number = UI_CONFIG.hud.maxVisibleBanners,
): QueuedHudAlert[] {
  if (alerts.length === 0 || maxVisible <= 0) return [];

  const deduped = new Map<string, QueuedHudAlert>();
  for (const alert of alerts) {
    const existing = deduped.get(alert.id);
    if (!existing) {
      deduped.set(alert.id, alert);
      continue;
    }
    const curRank = PRIORITY_RANK[alert.priority];
    const prevRank = PRIORITY_RANK[existing.priority];
    if (curRank > prevRank || (curRank === prevRank && (alert.timestampMs ?? 0) >= (existing.timestampMs ?? 0))) {
      deduped.set(alert.id, alert);
    }
  }

  return Array.from(deduped.values())
    .sort((a, b) => {
      const rankDiff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
      if (rankDiff !== 0) return rankDiff;
      return (b.timestampMs ?? 0) - (a.timestampMs ?? 0);
    })
    .slice(0, maxVisible);
}

/** Ensures any alert flash animation obeys the WCAG photosensitivity ceiling. */
export function getSafeFlashDurationMs(requestedHz: number): number {
  const safeHz = Math.max(0.5, Math.min(UI_CONFIG.hud.maxFlashHz, requestedHz));
  return Math.ceil(1000 / safeHz);
}
