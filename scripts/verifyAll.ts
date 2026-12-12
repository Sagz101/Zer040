import assert from 'node:assert/strict';
import {
  ACHIEVEMENTS,
  COLLECTIBLES,
  computeMedalForRun,
  GARAGE_UPGRADES,
  getEffectiveUpgradeMultipliers,
  LAUNCH_AIRCRAFT_IDS,
  LAUNCH_CAR_IDS,
} from '../src/game/progressionData';
import { GAME_CONFIG } from '../src/game/gameConfig';
import { RADIO_TRACKS, resolveDynamicRadioTrack } from '../src/game/radioData';
import {
  advanceAchievement,
  CORRUPT_BACKUP_KEY,
  DEFAULT_PROGRESS,
  createDefaultSaveV2,
  LEGACY_ASSISTS_KEY,
  LEGACY_CLAIMED_KEY,
  LEGACY_PROGRESS_KEY,
  loadSaveFromStorage,
  migrateRawSave,
  persistSaveToStorage,
  resetSaveInStorage,
  SAVE_KEY_V2,
  SAVE_VERSION,
} from '../src/game/saveSystem';
import {
  buildThreeRoleContributions,
  CAMPAIGN_CHAPTERS,
  CAMPAIGN_ENDINGS,
  resolveCampaignEnding,
} from '../src/game/storyData';
import { getActiveDailyChallenge, getActiveWeeklyChallenge } from '../src/game/challengeSystem';
import {
  CANOPY_ZONES,
  CLONED_PLATE_INTEL,
  isPositionUnderCanopy,
  LANDING_SITES,
  LEVEL_DEFS,
  ROAD_OBSTACLES,
  SCAN_DECOY_PLATES,
  SCAN_DECOY_VEHICLES,
} from '../src/game/worldData';
import { CareerLevelId } from '../src/types/game';
import { isFlipSidesUnlocked } from '../src/game/roleProgression';
import { canVehicleProceed, createSignalController, evaluateRoundaboutEntry, getSignalAspects, stepSignalController, STANDARD_SIGNAL_PLAN } from '../src/game/trafficSignalControl';
import { assessLandingApproach, createLandingProcedure, stepLandingProcedure } from '../src/game/aircraftLandingProcedures';
import { DISTRICT_ARCHITECTURE, getDistrictArchitectureProfile } from '../src/game/districtArchitecture';
import { createPoliceOperation, completePoliceOperation, evaluatePoliceOperation, POLICE_OPERATIONS, stepPoliceOperation } from '../src/game/policeCareerOperations';

function installMemoryLocalStorage() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() {
      return store.size;
    },
  };
  Object.defineProperty(globalThis, 'localStorage', {
    value: mockStorage,
    configurable: true,
    writable: true,
  });
  return store;
}


function testPoliceCareerOperations(): void {
  assert.equal(POLICE_OPERATIONS.length, 4, 'Police 990 should launch with four distinct dispatch operations');
  for (const definition of POLICE_OPERATIONS) {
    const initial = createPoliceOperation(definition.id);
    assert.equal(initial.stage, 'available');
    const dispatched = stepPoliceOperation(initial, { type: 'accept' });
    assert.equal(dispatched.stage, 'dispatched');
    const onScene = stepPoliceOperation(dispatched, { type: 'arrive', distanceM: 20 });
    assert.equal(onScene.stage, 'on-scene');
    let completed = onScene;
    if (definition.requiresSuspect) {
      completed = stepPoliceOperation(completed, { type: 'verify', confirmed: true });
      completed = stepPoliceOperation(completed, { type: 'suspect-stopped', safe: true });
    } else {
      completed = stepPoliceOperation(completed, { type: 'scene-secured', civiliansSafe: true });
    }
    completed = completePoliceOperation(completed);
    assert.equal(completed.result, 'success', `${definition.id} should complete when all safe objectives are met`);
    assert.ok(evaluatePoliceOperation(completed).rewardMk > 0);
  }

  let operation = createPoliceOperation('vehicle-theft');
  operation = stepPoliceOperation(operation, { type: 'accept' });
  operation = stepPoliceOperation(operation, { type: 'arrive', distanceM: 12 });
  const outOfOrder = stepPoliceOperation(operation, { type: 'suspect-stopped', safe: true });
  assert.equal(outOfOrder.procedureErrors, 1, 'Suspect cannot be stopped before plate verification');
  const unsafe = stepPoliceOperation(
    stepPoliceOperation(operation, { type: 'verify', confirmed: true }),
    { type: 'suspect-stopped', safe: false },
  );
  assert.equal(unsafe.civilianSafetyIncidents, 1, 'Unsafe intervention must record a civilian-safety incident');
  assert.equal(completePoliceOperation(unsafe).result, 'failed', 'Civilian-safety incidents must prevent a clean operation result');

  const timed = stepPoliceOperation(createPoliceOperation('road-collision'), { type: 'tick', seconds: 999 });
  assert.equal(timed.elapsedSec, 10, 'Mission timer must clamp large frame deltas');
  const failed = stepPoliceOperation(timed, { type: 'abandon' });
  assert.equal(failed.result, 'failed');
  assert.equal(stepPoliceOperation(failed, { type: 'accept' }), failed, 'Terminal operations must be immutable');
}


function testTrafficSignalAndRoundaboutRules(): void {
  let signal = createSignalController();
  assert.deepEqual(getSignalAspects(signal), { north: 'green', south: 'green', east: 'red', west: 'red' });
  assert.equal(canVehicleProceed(STANDARD_SIGNAL_PLAN[0], 'north', 'through'), true);
  assert.equal(canVehicleProceed(STANDARD_SIGNAL_PLAN[0], 'east', 'through'), false);
  signal = stepSignalController(signal, 24);
  assert.equal(STANDARD_SIGNAL_PLAN[signal.phaseIndex].id, 'all-red', 'Conflicting signal groups require an all-red clearance');
  assert.deepEqual(getSignalAspects(signal), { north: 'red', south: 'red', east: 'red', west: 'red' });
  signal = stepSignalController(signal, 2);
  assert.deepEqual(getSignalAspects(signal), { north: 'red', south: 'red', east: 'green', west: 'green' });
  const fullCycle = stepSignalController(createSignalController(), 76);
  assert.equal(fullCycle.cycleCount, 1, 'Signal controller must wrap deterministically after a full cycle');
  assert.equal(stepSignalController(signal, Number.NaN), signal, 'Invalid signal timestep must be a no-op');

  assert.equal(evaluateRoundaboutEntry({ circulatingVehicleCount: 2, nearestCirculatingGapSec: 2.1, entryConflictOccupied: false }).mustYield, true);
  assert.equal(evaluateRoundaboutEntry({ circulatingVehicleCount: 1, nearestCirculatingGapSec: 4.2, entryConflictOccupied: false }).mayEnter, true);
  assert.equal(evaluateRoundaboutEntry({ circulatingVehicleCount: 0, nearestCirculatingGapSec: null, entryConflictOccupied: true }).reason, 'conflict-occupied');
  assert.equal(evaluateRoundaboutEntry({ circulatingVehicleCount: 0, nearestCirculatingGapSec: null, entryConflictOccupied: false, emergencyVehicleApproaching: true }).reason, 'emergency-priority');
}


function testAircraftLandingProcedures(): void {
  const heliApproach = assessLandingApproach({ kind: 'helicopter', speedKmh: 12, descentRateMs: 1.2, lateralErrorM: 1, hoverDriftMs: 0.7, gearDown: true });
  assert.equal(heliApproach.stable, true);
  const heliUnstable = assessLandingApproach({ kind: 'helicopter', speedKmh: 55, descentRateMs: 4, lateralErrorM: 8, hoverDriftMs: 4, gearDown: true });
  assert.equal(heliUnstable.stable, false);
  assert.ok(heliUnstable.reasons.includes('hover-drift'));

  let heli = createLandingProcedure('helicopter');
  heli = stepLandingProcedure(heli, { type: 'complete-preflight' });
  assert.equal(heli.phase, 'takeoff');
  heli = stepLandingProcedure(heli, { type: 'airborne' });
  heli = stepLandingProcedure(heli, { type: 'begin-approach' });
  heli = stepLandingProcedure(heli, { type: 'flare' });
  heli = stepLandingProcedure(heli, { type: 'touchdown', verticalSpeedMs: 1.1, lateralErrorM: 0.5, speedKmh: 8, gearDown: true, runwayAvailable: true });
  assert.equal(heli.phase, 'landed');
  assert.equal(heli.touchdownQuality, 'excellent');

  let plane = createLandingProcedure('fixed-wing');
  plane = stepLandingProcedure(plane, { type: 'complete-preflight' });
  assert.equal(plane.phase, 'taxi');
  plane = stepLandingProcedure(plane, { type: 'begin-takeoff' });
  plane = stepLandingProcedure(plane, { type: 'airborne' });
  plane = stepLandingProcedure(plane, { type: 'begin-approach' });
  plane = stepLandingProcedure(plane, { type: 'flare' });
  plane = stepLandingProcedure(plane, { type: 'touchdown', verticalSpeedMs: 2.1, lateralErrorM: 2, speedKmh: 125, gearDown: true, runwayAvailable: true });
  assert.equal(plane.phase, 'rollout');
  plane = stepLandingProcedure(plane, { type: 'rollout-complete' });
  assert.equal(plane.phase, 'landed');
  assert.equal(plane.touchdownQuality, 'excellent');

  let goAround = createLandingProcedure('fixed-wing');
  goAround = stepLandingProcedure(goAround, { type: 'complete-preflight' });
  goAround = stepLandingProcedure(goAround, { type: 'begin-takeoff' });
  goAround = stepLandingProcedure(goAround, { type: 'airborne' });
  goAround = stepLandingProcedure(goAround, { type: 'begin-approach' });
  goAround = stepLandingProcedure(goAround, { type: 'go-around' });
  assert.equal(goAround.phase, 'go-around');
  assert.equal(goAround.goAroundCount, 1);
  goAround = stepLandingProcedure(goAround, { type: 'begin-approach' });
  goAround = stepLandingProcedure(goAround, { type: 'flare' });
  goAround = stepLandingProcedure(goAround, { type: 'touchdown', verticalSpeedMs: 2, lateralErrorM: 1, speedKmh: 130, gearDown: false, runwayAvailable: true });
  assert.equal(goAround.touchdownQuality, 'unsafe', 'Fixed-wing landing without gear must be unsafe');
}


function testDistrictArchitectureProfiles(): void {
  const ids = ['southgate', 'oldTown', 'capitalCentre', 'westRail', 'eastbank', 'northernGateway', 'chisamba'] as const;
  assert.equal(Object.keys(DISTRICT_ARCHITECTURE).length, 7);
  const styles = new Set(ids.map((id) => getDistrictArchitectureProfile(id).style));
  assert.equal(styles.size, 7, 'Every district must have a distinct architectural identity');
  for (const id of ids) {
    const profile = getDistrictArchitectureProfile(id);
    assert.equal(profile.districtId, id);
    assert.equal(profile.archetypeWeights.reduce((sum, value) => sum + value, 0), 1);
    assert.ok(profile.facadePalette.length >= 3);
    assert.ok(profile.trimPalette.length >= 2);
    assert.ok(profile.signatureFeatures.length >= 3);
    assert.ok(profile.heightScale > 0 && profile.footprintScale > 0);
  }
  assert.ok(getDistrictArchitectureProfile('capitalCentre').heightScale > getDistrictArchitectureProfile('southgate').heightScale);
  assert.ok(getDistrictArchitectureProfile('westRail').archetypeWeights[2] > getDistrictArchitectureProfile('oldTown').archetypeWeights[2]);
}

function testLawEnforcementRoleUnlock(): void {
  assert.equal(isFlipSidesUnlocked({ 1: false, 2: false }, false), false, 'Police 990 stays locked before round one');
  assert.equal(isFlipSidesUnlocked({ 1: true, 2: false }, false), true, 'Police 990 unlocks after round one');
  assert.equal(isFlipSidesUnlocked({ 1: false, 2: false }, true), true, 'Existing saved unlocks remain valid');
}

function testStoryAndEndings(): void {
  const chapters: CareerLevelId[] = [1, 2, 3, 4, 5];
  for (const id of chapters) {
    const ch = CAMPAIGN_CHAPTERS[id];
    assert.ok(ch.chapterTitleEn.length > 0 && ch.chapterTitleNy.length > 0);
    assert.ok(ch.introBeats.length >= 1 && ch.outroBeat.id.length > 0);
    assert.ok(ch.goldTimeSec < ch.parTimeSec);
  }
  assert.equal(Object.keys(CAMPAIGN_ENDINGS).length, 3);

  assert.equal(
    resolveCampaignEnding({
      allFirstFourNoPursuit: true,
      sharedLedgerWithKachingwe: true,
      totalPursuitTriggersThisRun: 0,
      offencesCount: 0,
      kachingweTrust: 1,
    }),
    'theOpenRoad',
  );
  assert.equal(
    resolveCampaignEnding({
      allFirstFourNoPursuit: false,
      sharedLedgerWithKachingwe: true,
      totalPursuitTriggersThisRun: 1,
      offencesCount: 2,
      kachingweTrust: 1,
      anyEnemyContactInFlight: false,
      heavyCollisionAfterLanding: false,
    }),
    'cleanEscape',
  );
  // Shield-absorbed air hit or heavy getaway collision disqualifies cleanEscape
  assert.equal(
    resolveCampaignEnding({
      allFirstFourNoPursuit: false,
      sharedLedgerWithKachingwe: true,
      totalPursuitTriggersThisRun: 0,
      offencesCount: 0,
      kachingweTrust: 1,
      anyEnemyContactInFlight: true,
      heavyCollisionAfterLanding: false,
    }),
    'narrowEscape',
  );
  assert.equal(
    resolveCampaignEnding({
      allFirstFourNoPursuit: false,
      sharedLedgerWithKachingwe: true,
      totalPursuitTriggersThisRun: 0,
      offencesCount: 0,
      kachingweTrust: 1,
      anyEnemyContactInFlight: false,
      heavyCollisionAfterLanding: true,
    }),
    'narrowEscape',
  );
  assert.equal(
    resolveCampaignEnding({
      deliveredLedger: false,
      allFirstFourNoPursuit: true,
      sharedLedgerWithKachingwe: true,
      totalPursuitTriggersThisRun: 0,
      offencesCount: 0,
      kachingweTrust: 1,
    }),
    'narrowEscape',
  );
  assert.equal(
    resolveCampaignEnding({
      allFirstFourNoPursuit: false,
      sharedLedgerWithKachingwe: false,
      totalPursuitTriggersThisRun: 3,
      offencesCount: 4,
      kachingweTrust: -1,
    }),
    'narrowEscape',
  );

  // 3-Role Contributions Debrief
  const roles = buildThreeRoleContributions({
    deliveredLedger: true,
    duplicateConfirmed: true,
    witnessAuthenticated: true,
    kachingweTrust: 1,
    allFirstFourNoPursuit: true,
  });
  assert.equal(roles.length, 3);
  assert.deepEqual(
    roles.map((r) => r.role),
    ['driver', 'directorate', 'police'],
  );
  assert.ok(roles.every((r) => r.completed));
}

function testProgressionDataAndAchievements(): void {
  assert.equal(ACHIEVEMENTS.length, 50, `Expected 50 achievements, got ${ACHIEVEMENTS.length}`);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 50, 'Achievement IDs must be unique');

  assert.equal(COLLECTIBLES.length, 18, `Expected 18 collectibles, got ${COLLECTIBLES.length}`);
  assert.equal(new Set(COLLECTIBLES.map((c) => c.id)).size, 18, 'Collectible IDs must be unique');
  assert.equal(COLLECTIBLES.filter((c) => c.kind === 'postcard').length, 6);
  assert.equal(COLLECTIBLES.filter((c) => c.kind === 'cassette').length, 6);
  assert.equal(COLLECTIBLES.filter((c) => c.kind === 'badge').length, 6);

  assert.equal(GARAGE_UPGRADES.length, 3);
  for (const pathSpec of GARAGE_UPGRADES) {
    assert.equal(pathSpec.tierCosts.length, 5, `Upgrade path ${pathSpec.category} must have 5 tiers`);
  }
  assert.equal(LAUNCH_CAR_IDS.length, 5, 'Expected 5 launch cars');
  assert.equal(LAUNCH_AIRCRAFT_IDS.length, 3, 'Expected 3 launch aircraft');
  assert.equal(GAME_CONFIG.weather.heatHazeDrivingGripScale, 1.0, 'Heat haze must not silently penalize grip');
  assert.ok(RADIO_TRACKS.length >= 6);
  assert.equal(resolveDynamicRadioTrack('capital', 'oldTown'), 'marimba_market');
  assert.equal(resolveDynamicRadioTrack('lakeshore', 'eastbank'), 'lakeshore_guitar');
  assert.equal(resolveDynamicRadioTrack('hills', 'westRail'), 'highland_synth');
  assert.equal(resolveDynamicRadioTrack('highway', 'northernGateway'), 'highway_funk');
  assert.equal(resolveDynamicRadioTrack('highlands', 'chisamba'), 'chisamba_groove');

  // Medal tiers
  assert.equal(
    computeMedalForRun({
      timeSec: 70,
      parTimeSec: 120,
      goldTimeSec: 80,
      offencesCount: 0,
      damageTaken: 10,
      miniObjectiveDone: true,
    }),
    'gold',
  );
  assert.equal(
    computeMedalForRun({
      timeSec: 105,
      parTimeSec: 120,
      goldTimeSec: 80,
      offencesCount: 1,
      damageTaken: 30,
      miniObjectiveDone: false,
    }),
    'silver',
  );
  assert.equal(
    computeMedalForRun({
      timeSec: 150,
      parTimeSec: 120,
      goldTimeSec: 80,
      offencesCount: 4,
      damageTaken: 70,
      miniObjectiveDone: false,
    }),
    'bronze',
  );

  // Stock PvP normalization zeroes out upgrade advantages
  const maxed = {
    speed: 5,
    grip: 5,
    stealth: 5,
    tyreCompound: 'tarmac' as const,
  };
  const soloMult = getEffectiveUpgradeMultipliers(maxed, false);
  const pvpMult = getEffectiveUpgradeMultipliers(maxed, true);
  assert.ok(soloMult.topSpeedMult > 1 && soloMult.samMarginBonusSec > 0);
  assert.equal(pvpMult.topSpeedMult, 1);
  assert.equal(pvpMult.accelMult, 1);
  assert.equal(pvpMult.tarmacGripMult, 1);
  assert.equal(pvpMult.gravelGripMult, 1);
  assert.equal(pvpMult.brakeMult, 1);
  assert.equal(pvpMult.wobbleDampen, 1);
  assert.equal(pvpMult.boostChargeMult, 1);
  assert.equal(pvpMult.airArmorMult, 1);
  assert.equal(pvpMult.samMarginBonusSec, 0);

  // Idempotent MK achievement reward
  const base = createDefaultSaveV2();
  const r1 = advanceAchievement(base, 'ach_ch1_clear', 1, 'setMax');
  assert.deepEqual(r1.newlyUnlocked, ['ach_ch1_clear']);
  assert.ok(r1.rewardCash > 0);
  assert.equal(r1.save.progress.cash, base.progress.cash + r1.rewardCash);

  const r2 = advanceAchievement(r1.save, 'ach_ch1_clear', 1, 'setMax');
  assert.deepEqual(r2.newlyUnlocked, []);
  assert.equal(r2.rewardCash, 0);
  assert.equal(r2.save.progress.cash, r1.save.progress.cash);
}

function testSaveMigrationAndRecovery(): void {
  const store = installMemoryLocalStorage();

  // 1. Legacy v1 migration
  store.set(
    LEGACY_PROGRESS_KEY,
    JSON.stringify({
      cash: 88000,
      flightLicenseUnlocked: true,
      completedLevels: { 1: true, 2: true, 3: false, 4: false, 5: false },
    }),
  );
  store.set(LEGACY_ASSISTS_KEY, JSON.stringify({ steeringAssist: true }));
  store.set(LEGACY_CLAIMED_KEY, JSON.stringify(['run-1']));

  const mig = loadSaveFromStorage();
  assert.equal(mig.recovered, false);
  assert.equal(mig.save.version, SAVE_VERSION);
  assert.equal(mig.save.progress.cash, 88000);
  assert.equal(mig.save.progress.flightLicenseUnlocked, true);
  assert.equal(mig.save.assists.steeringAssist, true);
  assert.deepEqual(mig.save.claimedRunIds, ['run-1']);
  assert.equal(mig.save.achievements.ach_ch1_clear.unlocked, true);
  assert.equal(mig.save.achievements.ach_flight_license.unlocked, true);

  // 2. Corrupt v2 JSON recovery + backup preservation
  store.set(SAVE_KEY_V2, '{corrupt_json_payload');
  const rec = loadSaveFromStorage();
  assert.equal(rec.recovered, true);
  assert.equal(store.get(CORRUPT_BACKUP_KEY), '{corrupt_json_payload');
  assert.equal(rec.save.version, SAVE_VERSION);

  // 3. Corrupt structural envelope
  const badEnv = migrateRawSave(JSON.stringify({ wrong: true }), null, null, null);
  assert.equal(badEnv.recoveredFromCorruption, true);

  // 4. Dynamic radio flag & invalid radioTrack fallback
  const dynMig = migrateRawSave(
    JSON.stringify({ version: SAVE_VERSION, dynamicRadio: true, radioTrack: 'unknown_station' }),
    null,
    null,
    null,
  );
  assert.equal(dynMig.recoveredFromCorruption, false);
  assert.equal(dynMig.save.dynamicRadio, true);
  assert.equal(dynMig.save.radioTrack, 'marimba_market');

  // 4. Schema sanitization clamps untrusted numeric values and drops invalid IDs.
  const hostileSave = migrateRawSave(
    JSON.stringify({
      version: SAVE_VERSION,
      progress: { cash: -500, completedLevels: { 1: 'yes', 2: true } },
      upgrades: { speed: 99, grip: -4, stealth: 2.7, tyreCompound: 'rocketFuel' },
      cosmetics: { carModel: 'not_a_car', unlockedCars: ['not_a_car', 'car_suv'] },
      stats: { totalDistanceKm: 'NaN', topSpeedKmh: 9999999999999 },
      collectibles: ['pc_market', 'not_a_collectible'],
      achievements: { ach_ch1_clear: { progress: 999, unlocked: false } },
      notoriety: 999,
    }),
    null, null, null,
  );
  assert.equal(hostileSave.recoveredFromCorruption, false);
  assert.equal(hostileSave.save.progress.cash, DEFAULT_PROGRESS.cash);
  assert.equal(hostileSave.save.progress.completedLevels?.[1], false);
  assert.equal(hostileSave.save.progress.completedLevels?.[2], true);
  assert.equal(hostileSave.save.upgrades.speed, 5);
  assert.equal(hostileSave.save.upgrades.grip, 0);
  assert.equal(hostileSave.save.upgrades.stealth, 3);
  assert.equal(hostileSave.save.upgrades.tyreCompound, 'allSeason');
  assert.deepEqual(hostileSave.save.cosmetics.unlockedCars, ['car_gt3', 'car_hatchback', 'car_suv']);
  assert.deepEqual(hostileSave.save.collectibles, ['pc_market']);
  assert.equal(hostileSave.save.achievements.ach_ch1_clear.progress, 1);
  assert.equal(hostileSave.save.achievements.ach_ch1_clear.unlocked, true);
  assert.equal(hostileSave.save.notoriety, 100);
  assert.equal(hostileSave.save.stats.totalDistanceKm, 0);

  const defaultSave = createDefaultSaveV2();
  const ignoredNaNProgress = advanceAchievement(defaultSave, 'ach_ch1_clear', Number.NaN);
  assert.strictEqual(ignoredNaNProgress.save, defaultSave, 'Non-finite achievement progress must be ignored');
  const unsafeWrite = {
    ...defaultSave,
    upgrades: { ...defaultSave.upgrades, speed: 99 },
  };
  persistSaveToStorage(unsafeWrite);
  assert.equal(loadSaveFromStorage().save.upgrades.speed, 5, 'Persistence must sanitize progression values before writing');

  // 5. MidRunCheckpoint flightStart & postLandingStop migration preservation
  const baseV2 = createDefaultSaveV2();
  const cpPayload = {
    ...baseV2,
    claimedRunIds: ['solo_5_101'],
    midRunCheckpoint: {
      level: 5 as const,
      hardMode: false,
      labelEn: 'Lakeside Strip Runway Stop',
      labelNy: 'Msewu wa Ndege wa ku Nyanja',
      checkpointKind: 'postLandingStop' as const,
      x: 122,
      y: 0.1,
      z: -195,
      heading: Math.PI,
      cashAtSave: 52000,
      ringPoints: 900,
      health: 95,
      elapsedSec: 74,
      uniqueRings: ['r1', 'r2'],
      storyChoices: { 2: 'help_joe' as const, 3: 'share_page' as const },
      hasDeliveryReceipt: true,
      receiptSubmitted: true,
      duplicateConfirmed: true,
      hasLedger: true,
      witnessRendezvousConfirmed: true,
      selectedLandingSite: 'lakeside' as const,
      stripConfirmedByPlayer: true,
      flightShieldState: 'ready' as const,
      shieldAbsorbedAirHit: false,
      tookAirFireHit: false,
      unshieldedAirHits: 0,
      controlledTouchdownAchieved: true,
      groundResponseTimerSec: 42,
      groundResponseActive: false,
      getawayCollisions: 0,
      savedAt: 1700000000000,
    },
  };
  const migratedCp = migrateRawSave(JSON.stringify(cpPayload), null, null, null);
  assert.equal(migratedCp.recoveredFromCorruption, false);
  assert.equal(migratedCp.save.midRunCheckpoint?.checkpointKind, 'postLandingStop');
  assert.equal(migratedCp.save.midRunCheckpoint?.hasDeliveryReceipt, true);
  assert.equal(migratedCp.save.midRunCheckpoint?.witnessRendezvousConfirmed, true);
  assert.equal(migratedCp.save.midRunCheckpoint?.selectedLandingSite, 'lakeside');
  assert.deepEqual(migratedCp.save.claimedRunIds, ['solo_5_101']);

  // 5. Clean reset
  const reset = resetSaveInStorage();
  assert.equal(reset.progress.cash, 25000);
  assert.equal(reset.collectibles.length, 0);
}

function testWorldHazardsAndChallenges(): void {
  assert.ok(ROAD_OBSTACLES.length >= 15);
  assert.ok(CANOPY_ZONES.length >= 5);
  const firstCanopy = CANOPY_ZONES[0];
  assert.equal(isPositionUnderCanopy(firstCanopy.x, firstCanopy.z), true);
  assert.equal(isPositionUnderCanopy(firstCanopy.x + 120, firstCanopy.z + 120), false);

  // Cloned-plate intel & Level 4 Chisamba Dornier Apron checkpoint
  assert.equal(CLONED_PLATE_INTEL.targetPlate, 'LL 402 MW');
  assert.equal(CLONED_PLATE_INTEL.tadalaVehicle.bodyType, 'Rally Coupe');
  assert.equal(CLONED_PLATE_INTEL.clonedVehicle.bodyType, 'Utility Sedan');
  for (const plate of SCAN_DECOY_PLATES) {
    assert.ok(SCAN_DECOY_VEHICLES[plate]?.bodyType && SCAN_DECOY_VEHICLES[plate]?.colour);
  }
  assert.equal(LEVEL_DEFS[4].checkpoint?.x, -12);
  assert.equal(LEVEL_DEFS[4].checkpoint?.z, -552);
  assert.equal(LEVEL_DEFS[4].checkpoint?.radius, 18);
  assert.equal(LEVEL_DEFS[5].checkpoint, null);

  const daily = getActiveDailyChallenge(new Date('2026-11-23T10:00:00Z'));
  const weekly = getActiveWeeklyChallenge(new Date('2026-11-23T10:00:00Z'));
  assert.equal(daily.kind, 'daily');
  assert.equal(weekly.kind, 'weekly');
  assert.ok(daily.targetTimeSec > 0 && daily.rewardMk > 0);
  assert.ok(weekly.targetTimeSec > 0 && weekly.rewardMk > 0);

  // Verify baseline report-only Getaway timers remain untouched (Highland 30s, Lakeside 42s)
  assert.equal(LANDING_SITES.highland.responseTimerSec, 30);
  assert.equal(LANDING_SITES.lakeside.responseTimerSec, 42);
}

testDistrictArchitectureProfiles();
testAircraftLandingProcedures();
testTrafficSignalAndRoundaboutRules();
testPoliceCareerOperations();
testLawEnforcementRoleUnlock();
testStoryAndEndings();
testProgressionDataAndAchievements();
testSaveMigrationAndRecovery();
testWorldHazardsAndChallenges();
console.log('ALL ZERO40 CAMPAIGN, PROGRESSION, SAVE V2 & CHALLENGE CHECKS PASSED.');
