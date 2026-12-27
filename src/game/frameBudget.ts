/**
 * Adaptive performance budget for browser games.
 *
 * Industry pattern: measure rolling frame time, step quality down under load,
 * recover slowly when stable. Keeps pursuit playable on mid-range devices.
 */

export type QualityTier = 'low' | 'medium' | 'high' | 'ultra';

export interface FrameBudgetConfig {
  /** Target frame time in ms (16.67 ≈ 60 FPS, 33.3 ≈ 30 FPS). */
  targetFrameMs: number;
  /** Rolling window size for average frame time. */
  sampleWindow: number;
  /** Consecutive slow frames before dropping a tier. */
  degradeAfter: number;
  /** Consecutive good frames before raising a tier. */
  recoverAfter: number;
}

export interface FrameBudgetState {
  tier: QualityTier;
  avgFrameMs: number;
  slowStreak: number;
  goodStreak: number;
  samples: number[];
}

const TIER_ORDER: QualityTier[] = ['low', 'medium', 'high', 'ultra'];

export const DEFAULT_FRAME_BUDGET: FrameBudgetConfig = {
  targetFrameMs: 16.67,
  sampleWindow: 45,
  degradeAfter: 12,
  recoverAfter: 90,
};

export function createFrameBudgetState(tier: QualityTier = 'high'): FrameBudgetState {
  return {
    tier,
    avgFrameMs: DEFAULT_FRAME_BUDGET.targetFrameMs,
    slowStreak: 0,
    goodStreak: 0,
    samples: [],
  };
}

export function qualityMultiplier(tier: QualityTier): {
  trafficDensity: number;
  pedestrianDensity: number;
  shadowDistance: number;
  particleRate: number;
  reflection: boolean;
  postFx: boolean;
} {
  switch (tier) {
    case 'low':
      return {
        trafficDensity: 0.45,
        pedestrianDensity: 0.35,
        shadowDistance: 28,
        particleRate: 0.35,
        reflection: false,
        postFx: false,
      };
    case 'medium':
      return {
        trafficDensity: 0.7,
        pedestrianDensity: 0.6,
        shadowDistance: 55,
        particleRate: 0.65,
        reflection: false,
        postFx: true,
      };
    case 'high':
      return {
        trafficDensity: 1,
        pedestrianDensity: 1,
        shadowDistance: 90,
        particleRate: 1,
        reflection: true,
        postFx: true,
      };
    case 'ultra':
      return {
        trafficDensity: 1.15,
        pedestrianDensity: 1.1,
        shadowDistance: 140,
        particleRate: 1.2,
        reflection: true,
        postFx: true,
      };
  }
}

/**
 * Feed each rendered frame's delta (seconds). Mutates state; returns next tier.
 */
export function tickFrameBudget(
  state: FrameBudgetState,
  frameDeltaSec: number,
  config: FrameBudgetConfig = DEFAULT_FRAME_BUDGET,
): QualityTier {
  if (!Number.isFinite(frameDeltaSec) || frameDeltaSec < 0) return state.tier;

  const frameMs = Math.min(100, frameDeltaSec * 1000);
  state.samples.push(frameMs);
  if (state.samples.length > config.sampleWindow) state.samples.shift();

  const sum = state.samples.reduce((a, b) => a + b, 0);
  state.avgFrameMs = sum / state.samples.length;

  const slowThreshold = config.targetFrameMs * 1.35;
  const goodThreshold = config.targetFrameMs * 1.05;

  if (state.avgFrameMs > slowThreshold) {
    state.slowStreak += 1;
    state.goodStreak = 0;
  } else if (state.avgFrameMs < goodThreshold) {
    state.goodStreak += 1;
    state.slowStreak = 0;
  } else {
    state.slowStreak = Math.max(0, state.slowStreak - 1);
    state.goodStreak = Math.max(0, state.goodStreak - 1);
  }

  const idx = TIER_ORDER.indexOf(state.tier);
  if (state.slowStreak >= config.degradeAfter && idx > 0) {
    state.tier = TIER_ORDER[idx - 1];
    state.slowStreak = 0;
    state.goodStreak = 0;
  } else if (state.goodStreak >= config.recoverAfter && idx < TIER_ORDER.length - 1) {
    state.tier = TIER_ORDER[idx + 1];
    state.slowStreak = 0;
    state.goodStreak = 0;
  }

  return state.tier;
}
