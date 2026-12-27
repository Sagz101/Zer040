/**
 * Lightweight runtime helpers for hit-stop time scaling and camera shake impulses.
 * Deterministic, finite-guarded, and zero-allocation per frame.
 */

export interface GameFeelState {
  hitStopRemainingSec: number;
  hitStopTimeScale: number;
  shakeStrength: number;
  shakeRemainingSec: number;
  shakeDurationSec: number;
}

export interface ShakeOffset {
  x: number;
  y: number;
}

export function createGameFeelState(): GameFeelState {
  return {
    hitStopRemainingSec: 0,
    hitStopTimeScale: 1,
    shakeStrength: 0,
    shakeRemainingSec: 0,
    shakeDurationSec: 0,
  };
}

/** Triggers a brief slow-motion / hit-stop impulse (takes the strongest/longest active window). */
export function triggerHitStop(
  state: GameFeelState,
  durationSec: number,
  timeScale = 0.2,
): void {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return;
  const clampedScale = Number.isFinite(timeScale)
    ? Math.max(0, Math.min(1, timeScale))
    : 0.2;
  if (durationSec >= state.hitStopRemainingSec) {
    state.hitStopRemainingSec = durationSec;
    state.hitStopTimeScale = clampedScale;
  } else {
    state.hitStopTimeScale = Math.min(state.hitStopTimeScale, clampedScale);
  }
}

/** Triggers a decaying camera shake impulse. */
export function triggerShake(
  state: GameFeelState,
  strength: number,
  durationSec: number,
): void {
  if (!Number.isFinite(strength) || !Number.isFinite(durationSec)) return;
  if (strength <= 0 || durationSec <= 0) return;
  const clampedStrength = Math.max(0, Math.min(1, strength));
  if (clampedStrength >= state.shakeStrength || state.shakeRemainingSec <= 0) {
    state.shakeStrength = Math.max(state.shakeStrength, clampedStrength);
    state.shakeRemainingSec = Math.max(state.shakeRemainingSec, durationSec);
    state.shakeDurationSec = Math.max(state.shakeDurationSec, durationSec);
  }
}

/** Advances hit-stop and shake timers, returning the scaled simulation delta. */
export function stepGameFeel(state: GameFeelState, dt: number): number {
  if (!Number.isFinite(dt) || dt <= 0) return 0;

  if (state.shakeRemainingSec > 0) {
    state.shakeRemainingSec = Math.max(0, state.shakeRemainingSec - dt);
    if (state.shakeRemainingSec <= 0) {
      state.shakeStrength = 0;
      state.shakeDurationSec = 0;
    }
  }

  if (state.hitStopRemainingSec > 0) {
    state.hitStopRemainingSec = Math.max(0, state.hitStopRemainingSec - dt);
    const scale = state.hitStopTimeScale;
    if (state.hitStopRemainingSec <= 0) {
      state.hitStopTimeScale = 1;
    }
    return dt * scale;
  }

  return dt;
}

/** Samples a smooth deterministic camera shake offset at the given phase/time in seconds. */
export function sampleShakeOffset(state: GameFeelState, timeSec: number): ShakeOffset {
  if (
    !Number.isFinite(timeSec) ||
    state.shakeRemainingSec <= 0 ||
    state.shakeDurationSec <= 0 ||
    state.shakeStrength <= 0
  ) {
    return { x: 0, y: 0 };
  }
  const decay = Math.max(0, Math.min(1, state.shakeRemainingSec / state.shakeDurationSec));
  const amp = state.shakeStrength * decay;
  return {
    x: Math.sin(timeSec * 53.7) * amp,
    y: Math.cos(timeSec * 61.3) * amp * 0.78,
  };
}
