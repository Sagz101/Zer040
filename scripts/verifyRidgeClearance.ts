import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  RIDGE_DEBT_THRESHOLD_MK,
  RIDGE_DIFFICULTY_CONFIGS,
  RIDGE_WORLD_LAYOUT,
  buildRidgeTelemetry,
  computeRidgeOutcome,
  deployRidgeFlare,
  finishRidgeClearance,
  fireRidgeGun,
  fireRidgeHellfire,
  getRidgeObjectives,
  shouldOfferRidgeClearance,
  startRidgeClearanceState,
  stepRidgeClearance,
} from '../src/game/ridgeClearance/ridgeClearanceMission';
import {
  createDefaultRidgeClearanceSave,
  sanitizeRidgeClearanceSave,
} from '../src/game/saveSystem';
import { RidgeClearanceModal } from '../src/components/RidgeClearanceModal';
import { RidgeClearanceHUD } from '../src/components/RidgeClearanceHUD';

function testUnlockOffer(): void {
  assert.equal(
    shouldOfferRidgeClearance({
      unpaidFinesMk: 0,
      ambushDebtMk: 0,
      offenceCount: 0,
      cashMk: 500_000,
      careerLevel: 1,
    }),
    false,
  );
  assert.equal(
    shouldOfferRidgeClearance({
      unpaidFinesMk: RIDGE_DEBT_THRESHOLD_MK,
      ambushDebtMk: 0,
      offenceCount: 1,
      cashMk: 500_000,
      careerLevel: 1,
    }),
    true,
  );
  assert.equal(
    shouldOfferRidgeClearance({
      unpaidFinesMk: 15_000,
      ambushDebtMk: 0,
      offenceCount: 1,
      cashMk: 5_000,
      careerLevel: 1,
    }),
    true,
  );
  assert.equal(
    shouldOfferRidgeClearance({
      unpaidFinesMk: 80_000,
      ambushDebtMk: 0,
      offenceCount: 3,
      cashMk: 0,
      careerLevel: 2,
      cooldownRemainingSec: 30,
    }),
    false,
  );
}

function testDifficultyScaling(): void {
  const easy = startRidgeClearanceState({ difficulty: 'easy', debtMk: 60_000 });
  const normal = startRidgeClearanceState({ difficulty: 'normal', debtMk: 60_000 });
  const hard = startRidgeClearanceState({ difficulty: 'hard', debtMk: 60_000 });

  assert.equal(easy.hellfires, RIDGE_DIFFICULTY_CONFIGS.easy.hellfires);
  assert.equal(normal.hellfires, RIDGE_DIFFICULTY_CONFIGS.normal.hellfires);
  assert.equal(hard.hellfires, RIDGE_DIFFICULTY_CONFIGS.hard.hellfires);
  assert.equal(easy.units.some((u) => u.id === 'hmg_sandbag'), false, 'Easy omits HMG sandbag');
  assert.equal(normal.units.some((u) => u.id === 'hmg_sandbag'), true, 'Normal includes HMG sandbag');
  assert.equal(hard.units.some((u) => u.id === 'bandit_heli'), true, 'Hard spawns counter-heli');
  assert.equal(normal.units.some((u) => u.id === 'bandit_heli'), false, 'First normal run omits counter-heli');

  const replay = startRidgeClearanceState({ difficulty: 'normal', debtMk: 60_000, replayCount: 1 });
  assert.equal(replay.units.some((u) => u.id === 'bandit_heli'), true, 'Replay activates counter-heli');
}

function testWaveProgressionAndMaxAaCap(): void {
  const state = startRidgeClearanceState({ difficulty: 'hard', debtMk: 120_000 });
  assert.equal(state.wave, 'ambient');
  assert.equal(state.triggeredWaves.alarm, false);

  // Enter engagement box
  const campPos = { x: RIDGE_WORLD_LAYOUT.campCenter.x, y: 38, z: RIDGE_WORLD_LAYOUT.campCenter.z + 180 };
  stepRidgeClearance(state, 0.1, campPos, { x: 0, y: 0, z: 0 }, { x: 0, y: -0.2, z: -1 }, false, 15);
  assert.equal(state.triggeredWaves.alarm, true);
  assert.equal(state.phase, 'assault');

  // Advance past W2 + scramble + climax timers
  for (let i = 0; i < 650; i++) {
    state.heliHp = state.heliMaxHp; // keep alive while testing wave script
    stepRidgeClearance(state, 0.1, campPos, { x: 0, y: 0, z: 0 }, { x: 0, y: -0.2, z: -1 }, false, 30);
    const tel = buildRidgeTelemetry(state, campPos, Math.PI);
    assert.ok(tel.activeAaCount <= 2, `active AA exceeded cap: ${tel.activeAaCount}`);
  }
  assert.equal(state.triggeredWaves.mobile_aa, true, 'Wave 2 mobile AA triggered');
  assert.equal(state.triggeredWaves.scramble, true, 'Wave 4 scramble triggered');
  assert.equal(state.triggeredWaves.climax, true, 'Wave 5 counter-heli triggered on hard');
}

function testWeaponsFuelChainAndFriendlyFire(): void {
  const state = startRidgeClearanceState({ difficulty: 'normal', debtMk: 100_000 });
  const hq = state.units.find((u) => u.id === 'hq')!;
  const fuel = state.units.find((u) => u.id === 'fuel_dump')!;
  const initialHqHp = hq.hp;

  // Fire Hellfire straight into fuel dump
  const p = { x: fuel.position.x, y: fuel.position.y + 30, z: fuel.position.z + 70 };
  const dir = { x: 0, y: -30, z: -70 };
  assert.equal(fireRidgeHellfire(state, p, dir), true);
  assert.equal(state.hellfires, 7);

  for (let i = 0; i < 60; i++) {
    stepRidgeClearance(state, 0.05, p, { x: 0, y: 0, z: 0 }, dir, false, 10);
  }
  assert.equal(fuel.alive, false, 'Fuel dump destroyed by Hellfire');
  assert.ok(hq.hp < initialHqHp, 'Secondary explosion damaged Camp HQ');
  assert.equal(state.triggeredWaves.camp_teeth, true, 'First structure hit triggered camp_teeth');

  // Test repair flare
  state.heliHp = 40;
  assert.equal(deployRidgeFlare(state), true);
  assert.equal(state.heliHp, 68);
  assert.equal(deployRidgeFlare(state), false, 'Flare is single-use');

  // Test nose gun
  assert.equal(fireRidgeGun(state, p, dir), true);
  assert.ok(state.gunHeat > 0);

  // Test friendly-fire fail against protected NO-FIRE village
  const ffState = startRidgeClearanceState({ difficulty: 'normal', debtMk: 50_000 });
  const v = RIDGE_WORLD_LAYOUT.noFireVillage;
  const vp = { x: v.x, y: 20, z: v.z + 25 };
  const vDir = { x: 0, y: -20, z: -25 };
  assert.equal(fireRidgeHellfire(ffState, vp, vDir), true);
  let outcome = null;
  for (let i = 0; i < 40 && !outcome; i++) {
    outcome = stepRidgeClearance(ffState, 0.05, vp, { x: 0, y: 0, z: 0 }, vDir, false, 10);
  }
  assert.equal(outcome?.outcome, 'friendly_fire_fail');
  assert.ok((outcome?.penaltyMk ?? 0) > 0);
}

function testCleanClearAndAutoExtract(): void {
  const state = startRidgeClearanceState({ difficulty: 'normal', debtMk: 120_000, autoExtract: true });
  // Destroy all primary targets + bonus truck
  for (const id of ['hq', 'fuel_dump', 'aa_static_a', 'aa_mobile_b', 'tech_soft_c', 'pad_aircraft', 'escape_truck']) {
    const u = state.units.find((it) => it.id === id);
    if (u) {
      u.hp = 0;
      u.alive = false;
      u.active = false;
    }
  }
  const nearLz = { x: RIDGE_WORLD_LAYOUT.extractLz.x, y: 28, z: RIDGE_WORLD_LAYOUT.extractLz.z + 60 };
  const outcome = stepRidgeClearance(state, 0.1, nearLz, { x: 0, y: 0, z: 0 }, { x: 0, y: -0.2, z: 1 }, false, 35);
  assert.equal(outcome?.outcome, 'clean_clear');
  assert.equal(outcome?.debtClearedMk, 120_000);
  assert.equal(outcome?.scarredInterceptorUnlocked, true);
  assert.equal(outcome?.evidenceFragment, true);
  assert.equal(outcome?.heatCleared, true);
  assert.equal(outcome?.cashAwardMk, RIDGE_DIFFICULTY_CONFIGS.normal.cashBonusMk + 80_000);

  // Check abort & partial outcomes
  const pState = startRidgeClearanceState({ difficulty: 'easy', debtMk: 100_000 });
  const hq = pState.units.find((u) => u.id === 'hq')!;
  hq.alive = false;
  hq.hp = 0;
  const partial = computeRidgeOutcome(pState, 'partial');
  assert.equal(partial.debtClearedMk, 55_000);

  const abortState = startRidgeClearanceState({ difficulty: 'easy', debtMk: 100_000 });
  const aborted = finishRidgeClearance(abortState, 'abort');
  assert.equal(aborted.penaltyMk, 15_000);
  assert.equal(aborted.debtClearedMk, 0);

  const objs = getRidgeObjectives(state);
  assert.equal(objs.length, 5);
  assert.ok(objs.every((o) => o.done));
}

function testSaveAndUiSmoke(): void {
  const def = createDefaultRidgeClearanceSave();
  assert.equal(def.completed, false);
  const san = sanitizeRidgeClearanceSave({
    completed: true,
    replayCount: 999999,
    bestOutcome: 'clean_clear',
    scarredInterceptorUnlocked: true,
    difficulty: 'hard',
    autoExtract: true,
    evidenceFragments: 3,
  });
  assert.equal(san.replayCount, 10_000);
  assert.equal(san.bestOutcome, 'clean_clear');
  assert.equal(san.difficulty, 'hard');
  assert.equal(san.autoExtract, true);

  const bad = sanitizeRidgeClearanceSave({ bestOutcome: 'bogus', difficulty: 'insane' });
  assert.equal(bad.bestOutcome, null);
  assert.equal(bad.difficulty, 'normal');

  const briefingHtml = renderToStaticMarkup(
    React.createElement(RidgeClearanceModal, {
      mode: 'briefing',
      language: 'en',
      debtMk: 85_000,
      onAccept: () => {},
      onDecline: () => {},
    }),
  );
  assert.ok(briefingHtml.includes('OP: RIDGE CLEARANCE'));
  assert.ok(briefingHtml.includes('NO-FIRE RULE'));
  assert.ok(!briefingHtml.includes('backdrop-blur'), 'No backdrop-blur in briefing modal');

  const state = startRidgeClearanceState({ difficulty: 'normal', debtMk: 85_000 });
  const tel = buildRidgeTelemetry(state, { x: -460, y: 30, z: -1075 }, Math.PI);
  const hudHtml = renderToStaticMarkup(
    React.createElement(RidgeClearanceHUD, {
      telemetry: tel,
      language: 'en',
      onFireHellfire: () => {},
      onGunHold: () => {},
      onDeployFlare: () => {},
      onAbort: () => {},
    }),
  );
  assert.ok(hudHtml.includes('Hellfire'));
  assert.ok(hudHtml.includes('85,000'));
  assert.ok(!hudHtml.includes('backdrop-blur'), 'No backdrop-blur in HUD');

  const summary = finishRidgeClearance(state, 'clean_clear');
  const debriefHtml = renderToStaticMarkup(
    React.createElement(RidgeClearanceModal, {
      mode: 'debrief',
      language: 'en',
      summary,
      onRetry: () => {},
      onClose: () => {},
    }),
  );
  assert.ok(debriefHtml.includes('Scarred Interceptor Unlocked'));
  assert.ok(!debriefHtml.includes('backdrop-blur'), 'No backdrop-blur in debrief modal');
}

testUnlockOffer();
testDifficultyScaling();
testWaveProgressionAndMaxAaCap();
testWeaponsFuelChainAndFriendlyFire();
testCleanClearAndAutoExtract();
testSaveAndUiSmoke();

console.log('verifyRidgeClearance: ALL TESTS PASSED');
