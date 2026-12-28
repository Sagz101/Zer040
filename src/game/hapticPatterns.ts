/**
 * Web Vibration API haptic feedback pattern catalog for ZERO40: Malawi Pursuit.
 * Tuned for Android/Chrome pursuit events; unsupported platforms (e.g. iOS Safari, SSR) no-op safely.
 */

export type HapticEvent =
  | 'ui_tap'
  | 'ui_confirm'
  | 'ui_cancel'
  | 'ui_error'
  | 'boost'
  | 'brake_abs'
  | 'near_miss'
  | 'impact_light'
  | 'impact_heavy'
  | 'rollover'
  | 'wanted_up'
  | 'wanted_down'
  | 'anpr_scan'
  | 'anpr_hit'
  | 'plate_alert'
  | 'radio_blip'
  | 'checkpoint'
  | 'objective'
  | 'evidence'
  | 'damage_warn'
  | 'engine_stall'
  | 'landing'
  | 'success'
  | 'fail'
  | 'heartbeat';

export interface HapticPatternSpec {
  pattern: number[];
  cooldownMs: number;
  essential: boolean;
}

export interface HapticSettings {
  hapticsEnabled: boolean;
  hapticIntensity: number; // 0..1
  reducedMotion: boolean; // When true, only essential alerts trigger
}

export interface HapticGameSignal {
  impactSpeedMs?: number;
  nearMiss?: boolean;
  boostingStart?: boolean;
  absActive?: boolean;
  wantedDelta?: number;
  anprPhase?: 'scan' | 'hit' | 'none';
  plateAlertStart?: boolean;
  rollover?: boolean;
  radioBlip?: boolean;
  checkpoint?: boolean;
  objective?: boolean;
  evidence?: boolean;
  damageWarn?: boolean;
  engineStall?: boolean;
  landing?: boolean;
  success?: boolean;
  fail?: boolean;
  heartbeat?: boolean;
}

export const HAPTIC_PATTERNS: Record<HapticEvent, HapticPatternSpec> = {
  ui_tap: { pattern: [12], cooldownMs: 45, essential: false },
  ui_confirm: { pattern: [18, 28, 24], cooldownMs: 90, essential: false },
  ui_cancel: { pattern: [16, 20, 10], cooldownMs: 90, essential: false },
  ui_error: { pattern: [32, 30, 32], cooldownMs: 140, essential: false },

  boost: { pattern: [28, 20, 48], cooldownMs: 280, essential: false },
  brake_abs: { pattern: [14, 24, 14], cooldownMs: 80, essential: false },
  near_miss: { pattern: [22, 18, 16], cooldownMs: 120, essential: false },

  impact_light: { pattern: [32], cooldownMs: 140, essential: false },
  impact_heavy: { pattern: [75, 30, 95], cooldownMs: 220, essential: true },
  rollover: { pattern: [85, 45, 85, 45, 65], cooldownMs: 750, essential: true },

  wanted_up: { pattern: [55, 35, 85], cooldownMs: 450, essential: true },
  wanted_down: { pattern: [30, 35, 18], cooldownMs: 450, essential: false },

  anpr_scan: { pattern: [15, 35, 15], cooldownMs: 260, essential: false },
  anpr_hit: { pattern: [65, 25, 65, 25, 85], cooldownMs: 500, essential: true },
  plate_alert: { pattern: [70, 30, 90], cooldownMs: 600, essential: true },

  radio_blip: { pattern: [14], cooldownMs: 180, essential: false },
  checkpoint: { pattern: [24, 25, 36], cooldownMs: 250, essential: false },
  objective: { pattern: [30, 28, 50], cooldownMs: 350, essential: false },
  evidence: { pattern: [22, 24, 42], cooldownMs: 260, essential: false },

  damage_warn: { pattern: [38, 30, 28], cooldownMs: 600, essential: false },
  engine_stall: { pattern: [45, 35, 45], cooldownMs: 700, essential: false },

  landing: { pattern: [52, 26, 30], cooldownMs: 420, essential: false },
  success: { pattern: [35, 30, 45, 30, 75], cooldownMs: 500, essential: true },
  fail: { pattern: [90, 45, 120], cooldownMs: 500, essential: true },
  heartbeat: { pattern: [24, 90, 18], cooldownMs: 1200, essential: false },
};

let activeSettings: HapticSettings = {
  hapticsEnabled: true,
  hapticIntensity: 1,
  reducedMotion: false,
};

const lastPlayedMs = new Map<HapticEvent, number>();

export function isHapticsSupported(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';
}

export function applyHapticSettings(next: Partial<HapticSettings>): HapticSettings {
  const intensity =
    typeof next.hapticIntensity === 'number' && Number.isFinite(next.hapticIntensity)
      ? Math.max(0, Math.min(1, next.hapticIntensity))
      : activeSettings.hapticIntensity;

  activeSettings = {
    hapticsEnabled: typeof next.hapticsEnabled === 'boolean' ? next.hapticsEnabled : activeSettings.hapticsEnabled,
    hapticIntensity: intensity,
    reducedMotion: typeof next.reducedMotion === 'boolean' ? next.reducedMotion : activeSettings.reducedMotion,
  };
  return { ...activeSettings };
}

export function getHapticSettings(): HapticSettings {
  return { ...activeSettings };
}

export function resetHapticCooldowns(): void {
  lastPlayedMs.clear();
}

/**
 * Scales vibration pulse durations while preserving gap timings so cadence stays legible.
 */
export function scaleHapticPattern(pattern: number[], intensity: number): number[] {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(intensity) ? intensity : 1));
  if (clamped <= 0) return [];
  return pattern.map((ms, index) => {
    if (index % 2 === 1) return Math.max(8, Math.round(ms)); // keep off-gaps readable
    return Math.max(6, Math.round(ms * clamped));
  });
}

/**
 * Triggers a named haptic event with per-event debouncing and reduced-motion filtering.
 * Returns true if a vibration pulse was dispatched to the browser API.
 */
export function haptic(
  event: HapticEvent,
  options?: { nowMs?: number; intensityScale?: number; force?: boolean },
): boolean {
  if (!activeSettings.hapticsEnabled || activeSettings.hapticIntensity <= 0) return false;
  const spec = HAPTIC_PATTERNS[event];
  if (!spec) return false;
  if (activeSettings.reducedMotion && !spec.essential && !options?.force) return false;

  const now = options?.nowMs ?? (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const prev = lastPlayedMs.get(event) ?? -Infinity;
  if (!options?.force && now - prev < spec.cooldownMs) return false;

  const mult =
    activeSettings.hapticIntensity *
    (typeof options?.intensityScale === 'number' && Number.isFinite(options.intensityScale)
      ? Math.max(0.25, Math.min(1.5, options.intensityScale))
      : 1);
  const scaled = scaleHapticPattern(spec.pattern, mult);
  if (scaled.length === 0) return false;

  lastPlayedMs.set(event, now);
  if (!isHapticsSupported()) return false;

  try {
    return Boolean(navigator.vibrate(scaled));
  } catch {
    return false;
  }
}

/**
 * Translates a frame's pursuit/gameplay signals into appropriate debounced haptic feedback.
 */
export function hapticFromGameSignal(signal: HapticGameSignal, nowMs?: number): HapticEvent[] {
  const triggered: HapticEvent[] = [];
  const fire = (ev: HapticEvent, intensityScale?: number) => {
    if (haptic(ev, { nowMs, intensityScale })) {
      triggered.push(ev);
    }
  };

  if (typeof signal.impactSpeedMs === 'number' && signal.impactSpeedMs > 2.5) {
    if (signal.impactSpeedMs >= 11) {
      fire('impact_heavy', Math.min(1.3, 0.85 + signal.impactSpeedMs / 40));
    } else {
      fire('impact_light', Math.min(1.2, 0.7 + signal.impactSpeedMs / 25));
    }
  }
  if (signal.rollover) fire('rollover');
  if (signal.plateAlertStart) fire('plate_alert');
  if (signal.anprPhase === 'hit') fire('anpr_hit');
  else if (signal.anprPhase === 'scan') fire('anpr_scan');

  if (typeof signal.wantedDelta === 'number') {
    if (signal.wantedDelta > 0) fire('wanted_up');
    else if (signal.wantedDelta < 0) fire('wanted_down');
  }

  if (signal.boostingStart) fire('boost');
  if (signal.absActive) fire('brake_abs');
  if (signal.nearMiss) fire('near_miss');
  if (signal.radioBlip) fire('radio_blip');
  if (signal.checkpoint) fire('checkpoint');
  if (signal.objective) fire('objective');
  if (signal.evidence) fire('evidence');
  if (signal.damageWarn) fire('damage_warn');
  if (signal.engineStall) fire('engine_stall');
  if (signal.landing) fire('landing');
  if (signal.success) fire('success');
  if (signal.fail) fire('fail');
  if (signal.heartbeat) fire('heartbeat');

  return triggered;
}

export function stopHaptics(): void {
  if (!isHapticsSupported()) return;
  try {
    navigator.vibrate(0);
  } catch {
    // Ignore unsupported or blocked cancel errors
  }
}
