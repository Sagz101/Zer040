import assert from 'node:assert/strict';
import {
  bootstrapAdaptiveQuality,
  resolveLaunchPerfProfile,
} from '../src/game/launchPerfProfile';
import { qualityMultiplier } from '../src/game/frameBudget';

function run() {
  // 1. Default conservative profile prefers stable 60 FPS medium
  const def = resolveLaunchPerfProfile();
  assert.deepEqual(def, {
    tier: 'medium',
    fixedStepHz: 60,
    maxPhysicsStepsPerFrame: 3,
    enableAdaptiveQuality: true,
  });

  // 2. Mobile, low-core, or low-memory devices drop to low / 30 Hz / max 2 steps
  for (const input of [
    { isMobile: true, hardwareConcurrency: 12, deviceMemoryGb: 16, preferQuality: true },
    { hardwareConcurrency: 4, deviceMemoryGb: 8, preferQuality: true },
    { hardwareConcurrency: 8, deviceMemoryGb: 4, preferQuality: true },
  ]) {
    assert.deepEqual(resolveLaunchPerfProfile(input), {
      tier: 'low',
      fixedStepHz: 30,
      maxPhysicsStepsPerFrame: 2,
      enableAdaptiveQuality: true,
    });
  }

  // 3. Mid-tier desktop hardware stays medium
  for (const input of [
    { hardwareConcurrency: 6, deviceMemoryGb: 16, preferQuality: true },
    { hardwareConcurrency: 12, deviceMemoryGb: 6, preferQuality: true },
    { hardwareConcurrency: 12, deviceMemoryGb: 16, preferQuality: false },
  ]) {
    assert.deepEqual(resolveLaunchPerfProfile(input), {
      tier: 'medium',
      fixedStepHz: 60,
      maxPhysicsStepsPerFrame: 3,
      enableAdaptiveQuality: true,
    });
  }

  // 4. High-end desktop with preferQuality gets high / 60 Hz / max 4 steps
  assert.deepEqual(
    resolveLaunchPerfProfile({
      hardwareConcurrency: 12,
      deviceMemoryGb: 16,
      isMobile: false,
      preferQuality: true,
    }),
    {
      tier: 'high',
      fixedStepHz: 60,
      maxPhysicsStepsPerFrame: 4,
      enableAdaptiveQuality: true,
    },
  );

  // 5. bootstrapAdaptiveQuality tracks live tier transitions
  const boot = bootstrapAdaptiveQuality('low');
  assert.equal(boot.state.tier, 'low');
  assert.deepEqual(boot.multipliers(), qualityMultiplier('low'));
  boot.state.tier = 'high';
  assert.deepEqual(boot.multipliers(), qualityMultiplier('high'));

  console.log('verifyLaunchPerfProfile: PASS');
}

run();
