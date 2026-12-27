/**
 * Launch-time performance defaults (best practice for browser open-world).
 * Pair with frameBudget.ts for runtime adaptation.
 */
import type { QualityTier } from './frameBudget';
import { createFrameBudgetState, qualityMultiplier } from './frameBudget';

export interface LaunchPerfProfile {
  tier: QualityTier;
  fixedStepHz: number;
  maxPhysicsStepsPerFrame: number;
  enableAdaptiveQuality: boolean;
}

/** Conservative defaults that prefer stable 30–60 FPS over max fidelity. */
export function resolveLaunchPerfProfile(input?: {
  hardwareConcurrency?: number;
  deviceMemoryGb?: number;
  isMobile?: boolean;
  preferQuality?: boolean;
}): LaunchPerfProfile {
  const cores = input?.hardwareConcurrency ?? 8;
  const mem = input?.deviceMemoryGb ?? 8;
  const mobile = Boolean(input?.isMobile);

  if (mobile || cores <= 4 || mem <= 4) {
    return {
      tier: 'low',
      fixedStepHz: 30,
      maxPhysicsStepsPerFrame: 2,
      enableAdaptiveQuality: true,
    };
  }
  if (cores <= 6 || mem <= 6 || !input?.preferQuality) {
    return {
      tier: 'medium',
      fixedStepHz: 60,
      maxPhysicsStepsPerFrame: 3,
      enableAdaptiveQuality: true,
    };
  }
  return {
    tier: 'high',
    fixedStepHz: 60,
    maxPhysicsStepsPerFrame: 4,
    enableAdaptiveQuality: true,
  };
}

export function bootstrapAdaptiveQuality(tier: QualityTier = 'high') {
  const state = createFrameBudgetState(tier);
  return {
    state,
    multipliers: () => qualityMultiplier(state.tier),
  };
}
