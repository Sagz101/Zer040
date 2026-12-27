/**
 * Simple category mix bus with ducking (music under radio / pursuit).
 * Wire gains into the existing Web Audio sound engine.
 */

export type MixCategory = 'master' | 'music' | 'sfx' | 'radio' | 'ui' | 'engine';

export interface MixBusState {
  gains: Record<MixCategory, number>;
  duckMusicUntilSec: number;
  duckMusicTarget: number;
  clockSec: number;
}

export function createMixBus(): MixBusState {
  return {
    gains: {
      master: 1,
      music: 0.75,
      sfx: 1,
      radio: 1,
      ui: 0.9,
      engine: 1,
    },
    duckMusicUntilSec: 0,
    duckMusicTarget: 0.28,
    clockSec: 0,
  };
}

export function duckMusic(state: MixBusState, durationSec: number, targetGain = 0.28): void {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return;
  state.duckMusicUntilSec = Math.max(state.duckMusicUntilSec, state.clockSec + durationSec);
  state.duckMusicTarget = Math.max(0.05, Math.min(1, targetGain));
}

export function stepMixBus(state: MixBusState, dt: number): Record<MixCategory, number> {
  if (Number.isFinite(dt) && dt > 0) state.clockSec += dt;

  const out = { ...state.gains };
  if (state.clockSec < state.duckMusicUntilSec) {
    out.music = Math.min(out.music, state.duckMusicTarget);
  }
  (Object.keys(out) as MixCategory[]).forEach((k) => {
    if (k !== 'master') out[k] *= out.master;
  });
  return out;
}
