import assert from 'node:assert/strict';
import {
  createFrameBudgetState,
  DEFAULT_FRAME_BUDGET,
  qualityMultiplier,
  tickFrameBudget,
  type QualityTier,
} from '../src/game/frameBudget';

function run() {
  // 1. Default state & multipliers monotonicity
  const defaultState = createFrameBudgetState();
  assert.equal(defaultState.tier, 'high');
  assert.equal(defaultState.avgFrameMs, DEFAULT_FRAME_BUDGET.targetFrameMs);
  assert.equal(defaultState.slowStreak, 0);
  assert.equal(defaultState.goodStreak, 0);
  assert.deepEqual(defaultState.samples, []);

  const tiers: QualityTier[] = ['low', 'medium', 'high', 'ultra'];
  for (let i = 1; i < tiers.length; i++) {
    const prev = qualityMultiplier(tiers[i - 1]);
    const curr = qualityMultiplier(tiers[i]);
    assert.ok(curr.trafficDensity > prev.trafficDensity, 'trafficDensity should increase');
    assert.ok(curr.pedestrianDensity > prev.pedestrianDensity, 'pedestrianDensity should increase');
    assert.ok(curr.shadowDistance > prev.shadowDistance, 'shadowDistance should increase');
    assert.ok(curr.particleRate > prev.particleRate, 'particleRate should increase');
  }
  assert.equal(qualityMultiplier('low').reflection, false);
  assert.equal(qualityMultiplier('low').postFx, false);
  assert.equal(qualityMultiplier('medium').reflection, false);
  assert.equal(qualityMultiplier('medium').postFx, true);
  assert.equal(qualityMultiplier('high').reflection, true);
  assert.equal(qualityMultiplier('ultra').postFx, true);

  // 2. Invalid deltas ignored
  const guardState = createFrameBudgetState('high');
  assert.equal(tickFrameBudget(guardState, Number.NaN), 'high');
  assert.equal(tickFrameBudget(guardState, Number.POSITIVE_INFINITY), 'high');
  assert.equal(tickFrameBudget(guardState, -0.05), 'high');
  assert.equal(guardState.samples.length, 0);

  // 3. Spike clamping (100ms cap) and sampleWindow eviction
  const spikeState = createFrameBudgetState('high');
  for (let i = 0; i < 60; i++) {
    tickFrameBudget(spikeState, 5.0);
  }
  assert.equal(spikeState.samples.length, DEFAULT_FRAME_BUDGET.sampleWindow);
  assert.ok(spikeState.samples.every((s) => s === 100));
  assert.equal(spikeState.avgFrameMs, 100);

  // 4. Step down under sustained slow frames to 'low' floor
  const degradeState = createFrameBudgetState('ultra');
  for (let i = 0; i < DEFAULT_FRAME_BUDGET.degradeAfter; i++) {
    tickFrameBudget(degradeState, 0.032);
  }
  assert.equal(degradeState.tier, 'high');
  assert.equal(degradeState.slowStreak, 0);

  for (let i = 0; i < DEFAULT_FRAME_BUDGET.degradeAfter; i++) {
    tickFrameBudget(degradeState, 0.032);
  }
  assert.equal(degradeState.tier, 'medium');

  for (let i = 0; i < DEFAULT_FRAME_BUDGET.degradeAfter; i++) {
    tickFrameBudget(degradeState, 0.032);
  }
  assert.equal(degradeState.tier, 'low');

  // Cannot drop below 'low'
  for (let i = 0; i < DEFAULT_FRAME_BUDGET.degradeAfter * 2; i++) {
    tickFrameBudget(degradeState, 0.04);
  }
  assert.equal(degradeState.tier, 'low');

  // 5. Recover slowly under sustained good frames up to 'ultra' ceiling
  const recoverState = createFrameBudgetState('low');
  for (let i = 0; i < DEFAULT_FRAME_BUDGET.recoverAfter - 1; i++) {
    tickFrameBudget(recoverState, 0.014);
  }
  assert.equal(recoverState.tier, 'low');
  tickFrameBudget(recoverState, 0.014);
  assert.equal(recoverState.tier, 'medium');
  assert.equal(recoverState.goodStreak, 0);

  for (let i = 0; i < DEFAULT_FRAME_BUDGET.recoverAfter; i++) {
    tickFrameBudget(recoverState, 0.014);
  }
  assert.equal(recoverState.tier, 'high');

  for (let i = 0; i < DEFAULT_FRAME_BUDGET.recoverAfter; i++) {
    tickFrameBudget(recoverState, 0.014);
  }
  assert.equal(recoverState.tier, 'ultra');

  // Cannot exceed 'ultra'
  for (let i = 0; i < DEFAULT_FRAME_BUDGET.recoverAfter * 2; i++) {
    tickFrameBudget(recoverState, 0.01);
  }
  assert.equal(recoverState.tier, 'ultra');

  // 6. Dead-band gently decays streaks
  const bandState = createFrameBudgetState('high');
  const neutralCfg = { targetFrameMs: 16.67, sampleWindow: 1, degradeAfter: 12, recoverAfter: 90 };
  bandState.slowStreak = 5;
  bandState.goodStreak = 0;
  tickFrameBudget(bandState, 0.02, neutralCfg);
  assert.equal(bandState.slowStreak, 4);

  // 7. 30 FPS target budget stays steady inside dead-band (34.965..44.955ms)
  const fps30State = createFrameBudgetState('medium');
  const fps30Cfg = { ...DEFAULT_FRAME_BUDGET, targetFrameMs: 33.3 };
  for (let i = 0; i < 120; i++) {
    tickFrameBudget(fps30State, 0.036, fps30Cfg);
  }
  assert.equal(fps30State.tier, 'medium');

  // At 33ms (< 1.05 * 33.3), 30 FPS budget never degrades and recovers cleanly
  const fps30RecoverState = createFrameBudgetState('medium');
  for (let i = 0; i < DEFAULT_FRAME_BUDGET.recoverAfter; i++) {
    tickFrameBudget(fps30RecoverState, 0.033, fps30Cfg);
  }
  assert.equal(fps30RecoverState.tier, 'high');

  console.log('verifyFrameBudget: PASS');
}

run();
