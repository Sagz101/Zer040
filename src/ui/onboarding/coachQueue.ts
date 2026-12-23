/**
 * Anti-nag contextual coach card scheduler.
 * Rules: max 1 visible card, >= 20s cooldown between cards, suppressed during active ambush,
 * and permanently quiet after an action has been demonstrated 2×.
 */

import { UI_CONFIG } from '../design/uiConfig';

export interface CoachCardSpec {
  id: string;
  actionId: string;
  titleEn: string;
  titleNy: string;
  bodyEn: string;
  bodyNy: string;
  priority: number;
}

export interface CoachSchedulerState {
  lastShownAtMs: number;
  activeCardId: string | null;
  demonstratedCounts: Record<string, number>;
  dismissedIds: string[];
}

export function createCoachSchedulerState(): CoachSchedulerState {
  return {
    lastShownAtMs: -UI_CONFIG.onboarding.minCoachGapMs,
    activeCardId: null,
    demonstratedCounts: {},
    dismissedIds: [],
  };
}

export function recordActionDemonstrated(state: CoachSchedulerState, actionId: string): CoachSchedulerState {
  const prev = state.demonstratedCounts[actionId] ?? 0;
  return {
    ...state,
    demonstratedCounts: {
      ...state.demonstratedCounts,
      [actionId]: prev + 1,
    },
  };
}

export function dismissCoachCard(state: CoachSchedulerState, cardId: string): CoachSchedulerState {
  return {
    ...state,
    activeCardId: state.activeCardId === cardId ? null : state.activeCardId,
    dismissedIds: state.dismissedIds.includes(cardId) ? state.dismissedIds : [...state.dismissedIds, cardId],
  };
}

export function pickNextCoachCard(
  state: CoachSchedulerState,
  candidates: readonly CoachCardSpec[],
  nowMs: number,
  options: { ambushActive?: boolean; hintsDisabled?: boolean },
): { card: CoachCardSpec | null; nextState: CoachSchedulerState } {
  if (options.ambushActive || options.hintsDisabled) {
    return { card: null, nextState: { ...state, activeCardId: null } };
  }
  if (nowMs - state.lastShownAtMs < UI_CONFIG.onboarding.minCoachGapMs) {
    return { card: null, nextState: state };
  }
  const eligible = candidates
    .filter((c) => {
      if (state.dismissedIds.includes(c.id)) return false;
      const doneCount = state.demonstratedCounts[c.actionId] ?? 0;
      return doneCount < UI_CONFIG.onboarding.suppressAfterDemonstratedCount;
    })
    .sort((a, b) => b.priority - a.priority);

  const chosen = eligible.slice(0, UI_CONFIG.onboarding.maxVisibleCoachCards)[0] ?? null;
  if (!chosen) return { card: null, nextState: { ...state, activeCardId: null } };

  return {
    card: chosen,
    nextState: {
      ...state,
      activeCardId: chosen.id,
      lastShownAtMs: nowMs,
    },
  };
}
