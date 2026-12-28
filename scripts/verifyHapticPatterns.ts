/**
 * Deterministic checks for haptic feedback patterns. Run:
 *   npx tsx scripts/verifyHapticPatterns.ts
 */
import assert from 'node:assert/strict';
import {
  HAPTIC_PATTERNS,
  applyHapticSettings,
  getHapticSettings,
  haptic,
  hapticFromGameSignal,
  resetHapticCooldowns,
  scaleHapticPattern,
  stopHaptics,
} from '../src/game/hapticPatterns';

const recorded: Array<number | number[]> = [];
const originalNavigator = (globalThis as { navigator?: unknown }).navigator;

function setMockVibrate(impl: ((p: number | number[]) => boolean) | undefined) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: impl ? { vibrate: impl } : {},
  });
}

try {
  // 1. Unsupported environment safely no-ops
  setMockVibrate(undefined);
  applyHapticSettings({ hapticsEnabled: true, hapticIntensity: 1, reducedMotion: false });
  resetHapticCooldowns();
  assert.equal(haptic('boost', { nowMs: 100 }), false, 'missing navigator.vibrate should no-op');
  assert.doesNotThrow(() => stopHaptics(), 'stopHaptics must not throw when unsupported');

  // 2. Mock vibrate enabled
  setMockVibrate((p) => {
    recorded.push(p);
    return true;
  });

  // All catalog events are valid positive durations
  for (const [key, spec] of Object.entries(HAPTIC_PATTERNS)) {
    assert.ok(spec.pattern.length > 0, `${key} pattern must be non-empty`);
    assert.ok(spec.cooldownMs > 0, `${key} cooldown must be positive`);
    assert.ok(spec.pattern.every((v) => v > 0), `${key} durations must be positive`);
  }

  // 3. Intensity scaling preserves off-gaps and scales pulse lengths
  assert.deepEqual(scaleHapticPattern([100, 30, 50], 0.5), [50, 30, 25]);
  assert.deepEqual(scaleHapticPattern([100, 30], 0), []);

  // 4. Debounce per event (ABS 80ms, near_miss 120ms)
  recorded.length = 0;
  resetHapticCooldowns();
  assert.equal(haptic('brake_abs', { nowMs: 1000 }), true);
  assert.equal(haptic('brake_abs', { nowMs: 1050 }), false, 'ABS within 80ms must debounce');
  assert.equal(haptic('brake_abs', { nowMs: 1090 }), true, 'ABS past 80ms must fire');

  assert.equal(haptic('near_miss', { nowMs: 2000 }), true);
  assert.equal(haptic('near_miss', { nowMs: 2080 }), false, 'near_miss within 120ms must debounce');
  assert.equal(haptic('near_miss', { nowMs: 2150 }), true, 'near_miss past 120ms must fire');

  // 5. reducedMotion → essential-only
  recorded.length = 0;
  resetHapticCooldowns();
  applyHapticSettings({ hapticsEnabled: true, hapticIntensity: 1, reducedMotion: true });
  assert.equal(haptic('boost', { nowMs: 3000 }), false, 'boost suppressed under reducedMotion');
  assert.equal(haptic('ui_tap', { nowMs: 3000 }), false, 'ui_tap suppressed under reducedMotion');
  assert.equal(haptic('impact_heavy', { nowMs: 3000 }), true, 'impact_heavy allowed under reducedMotion');
  assert.equal(haptic('anpr_hit', { nowMs: 3000 }), true, 'anpr_hit allowed under reducedMotion');
  assert.equal(haptic('plate_alert', { nowMs: 3000 }), true, 'plate_alert allowed under reducedMotion');
  assert.equal(haptic('wanted_up', { nowMs: 3000 }), true, 'wanted_up allowed under reducedMotion');
  assert.equal(haptic('success', { nowMs: 3000 }), true, 'success allowed under reducedMotion');
  assert.equal(haptic('fail', { nowMs: 3000 }), true, 'fail allowed under reducedMotion');

  // 6. Disabled or zero intensity blocks all events
  applyHapticSettings({ hapticsEnabled: false, hapticIntensity: 1, reducedMotion: false });
  resetHapticCooldowns();
  assert.equal(haptic('impact_heavy', { nowMs: 4000 }), false);
  applyHapticSettings({ hapticsEnabled: true, hapticIntensity: 0, reducedMotion: false });
  assert.equal(haptic('impact_heavy', { nowMs: 4000 }), false);

  // 7. hapticFromGameSignal dispatches multi-signal frame cleanly
  applyHapticSettings({ hapticsEnabled: true, hapticIntensity: 0.8, reducedMotion: false });
  assert.equal(getHapticSettings().hapticIntensity, 0.8);
  resetHapticCooldowns();
  recorded.length = 0;
  const fired = hapticFromGameSignal(
    {
      impactSpeedMs: 18,
      nearMiss: true,
      boostingStart: true,
      absActive: true,
      wantedDelta: 1,
      anprPhase: 'hit',
      plateAlertStart: true,
    },
    5000,
  );
  assert.deepEqual(
    fired.sort(),
    ['anpr_hit', 'boost', 'brake_abs', 'impact_heavy', 'near_miss', 'plate_alert', 'wanted_up'].sort(),
  );

  // 8. stopHaptics sends 0
  recorded.length = 0;
  stopHaptics();
  assert.deepEqual(recorded, [0]);

  console.log('verifyHapticPatterns: all checks passed');
} finally {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: originalNavigator,
  });
}
