/**
 * Local-only, non-PII onboarding analytics tracker with JSON export.
 * Never transmits data externally.
 */

export interface OnboardingAnalyticsEvent {
  event: string;
  atMs: number;
  meta?: Record<string, string | number | boolean>;
}

const STORAGE_KEY = 'zero40_onboarding_analytics_v1';
const MAX_EVENTS = 120;

let memoryLog: OnboardingAnalyticsEvent[] = [];

export function trackOnboardingEvent(
  event: string,
  meta?: Record<string, string | number | boolean>,
): OnboardingAnalyticsEvent {
  const entry: OnboardingAnalyticsEvent = {
    event,
    atMs: Date.now(),
    ...(meta ? { meta } : {}),
  };
  memoryLog = [...memoryLog.slice(-(MAX_EVENTS - 1)), entry];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(memoryLog));
    }
  } catch {
    // Storage quota or restricted iframe — keep in memory only.
  }
  return entry;
}

export function getOnboardingAnalytics(): readonly OnboardingAnalyticsEvent[] {
  return memoryLog;
}

export function exportOnboardingReportJson(): string {
  return JSON.stringify(
    {
      schema: 'zero40.onboarding.analytics.v1',
      exportedAt: new Date().toISOString(),
      eventCount: memoryLog.length,
      events: memoryLog,
    },
    null,
    2,
  );
}

export function clearOnboardingAnalytics(): void {
  memoryLog = [];
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore
  }
}
