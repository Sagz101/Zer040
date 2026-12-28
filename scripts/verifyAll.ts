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
import { createPoliceOperation, completePoliceOperation, evaluatePoliceOperation, POLICE_OPERATIONS, stepPoliceOperation } from '../src/game/policeCareerOperations';
import { shouldAbortHelicopterLanding, shouldGoAroundFixedWing } from '../src/game/landingGuidance';
import { testVehicleObbOverlap } from '../src/game/trafficSimulation';
import {
  addLilongweGradeSeparatedInterchanges,
  getGradeSeparatedRoadSample,
  isAboveGroundRoadLevel,
  resolveGradeSeparatedSurfaceElevation,
} from '../src/game/gradeSeparatedInterchanges';
import { resolveCircleStaticColliders, sweepCircleStaticColliders } from '../src/game/collisionPhysics';
import * as THREE from 'three';
import type { StaticCollider } from '../src/game/models';

function testVerticalStaticWorldCollision(): void {
  const groundProp = { minX: -2, maxX: 2, minZ: -2, maxZ: 2, maxY: 2.2, label: 'ground-prop' };
  const tallBuilding = { minX: -2, maxX: 2, minZ: -2, maxZ: 2, maxY: 18, label: 'tall-building' };
  assert.equal(
    resolveCircleStaticColliders(0, 0, 0.8, [groundProp], 6.2, 0.9).hit,
    false,
    'A vehicle on the flyover must clear ground-level props underneath it',
  );
  assert.equal(
    resolveCircleStaticColliders(0, 0, 0.8, [groundProp], 0.9, 0.9).hit,
    true,
    'Ground vehicles must still collide with ground-level props',
  );
  assert.equal(
    resolveCircleStaticColliders(0, 0, 0.8, [tallBuilding], 6.2, 0.9).hit,
    true,
    'Elevated vehicles must still collide with tall structures reaching the deck',
  );
  const rampProp = { minX: 7, maxX: 9, minZ: -2, maxZ: 2, maxY: 2.2, label: 'ramp-prop' };
  assert.equal(
    sweepCircleStaticColliders(0, 0, 10, 0, 0.8, [rampProp], 6.2, 0.9, 0.9).hit,
    true,
    'A descending vehicle must begin colliding with ground obstacles as its ramp height falls',
  );

  // Generated flyover colliders: ground vehicles must clear high spans (x=0 AND hillsLoopX(45)≈-56.2)
  // while colliding with embankment retaining walls on road-free ramp sections (52..72).
  const flyoverColliders: StaticCollider[] = [];
  addLilongweGradeSeparatedInterchanges(new THREE.Group(), new THREE.MeshBasicMaterial(), flyoverColliders);
  const rampGuardrails = flyoverColliders.filter((c) => c.label === 'northern-gateway-flyover-guardrail' && c.minX <= 70 && c.maxX >= 54);
  assert.ok(rampGuardrails.length > 0, 'Expected northern gateway ramp retaining wall colliders on road-free east ramp');
  assert.ok(
    rampGuardrails.some((c) => resolveCircleStaticColliders((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2, 0.9, [c], 0.9, 0.9).hit),
    'Ground vehicles must collide with flyover ramp retaining walls',
  );
  const hillsLoopGuardrails = flyoverColliders.filter((c) => c.label === 'northern-gateway-flyover-guardrail' && c.minX <= -54 && c.maxX >= -59);
  assert.equal(
    hillsLoopGuardrails.some((c) => resolveCircleStaticColliders(-56.2, (c.minZ + c.maxZ) / 2, 0.9, [c], 0.9, 0.9).hit),
    false,
    'Hills Loop crossing beneath Northern Gateway flyover must have zero ground-level retaining wall collision',
  );
  const highSpanGuardrails = flyoverColliders.filter((c) => c.label === 'northern-gateway-flyover-guardrail' && c.minX <= 0 && c.maxX >= 0);
  assert.ok(highSpanGuardrails.length > 0, 'Expected high-span guardrail colliders above M1');
  assert.equal(
    highSpanGuardrails.some((c) => resolveCircleStaticColliders(0, (c.minZ + c.maxZ) / 2, 0.9, [c], 0.9, 0.9).hit),
    false,
    'Ground traffic passing beneath high-span flyover decks must clear elevated guardrails',
  );
}

function testFlyoverRoadProfiles(): void {
  const northernCrest = getGradeSeparatedRoadSample(0, 45);
  assert.ok(northernCrest, 'Northern Gateway deck should resolve to a road elevation');
  assert.equal(northernCrest.roadId, 'northern-gateway-flyover');
  assert.ok(Math.abs(northernCrest.elevation - 5.35) < 0.05, 'Northern Gateway crest elevation should match the built deck');
  const hillsCrossing = getGradeSeparatedRoadSample(-56.2, 45);
  assert.ok(hillsCrossing && hillsCrossing.elevation >= 4.5, 'Northern Gateway west span must clear Hills Loop overhead (>=4.5m)');
  const capitalCrest = getGradeSeparatedRoadSample(0, 185);
  assert.ok(capitalCrest, 'Capital Centre deck should resolve to a road elevation');
  assert.ok(Math.abs(capitalCrest.elevation - 4.95) < 0.05, 'Capital Centre crest elevation should match the built deck');
  const eastRamp = getGradeSeparatedRoadSample(58, 45);
  assert.ok(eastRamp && eastRamp.elevation > 1.5 && eastRamp.elevation < 3.1, 'Flyover east ramp should provide a smooth intermediate elevation');
  assert.equal(getGradeSeparatedRoadSample(0, 60), null, 'Points outside the deck width must remain at ground level');
  assert.equal(isAboveGroundRoadLevel(northernCrest.elevation), true);
  assert.equal(isAboveGroundRoadLevel(0.12), false, 'Low ramp approaches must retain ground-level obstacle checks');

  // Ground vehicle passing underneath x=0, z=45 and x=0, z=185 must stay at ground level (0)
  const underNorthern = resolveGradeSeparatedSurfaceElevation(0, 45, 0, 0);
  assert.equal(underNorthern.onFlyover, false);
  assert.equal(underNorthern.elevation, 0);
  const underCapital = resolveGradeSeparatedSurfaceElevation(0, 185, 0, 0);
  assert.equal(underCapital.onFlyover, false);
  assert.equal(underCapital.elevation, 0);

  const underHillsLoop = resolveGradeSeparatedSurfaceElevation(-56.2, 45, 0, 0);
  assert.equal(underHillsLoop.onFlyover, false);
  assert.equal(underHillsLoop.elevation, 0);

  // Vehicle already climbing/cruising the deck stays smoothly on the elevated deck
  const onRamp = resolveGradeSeparatedSurfaceElevation(58, 45, 2.0, 0);
  assert.equal(onRamp.onFlyover, true);
  assert.ok(onRamp.elevation > 1.8 && onRamp.elevation < 3.1);
  const onDeck = resolveGradeSeparatedSurfaceElevation(0, 45, 4.8, 0);
  assert.equal(onDeck.onFlyover, true);
  assert.ok(Math.abs(onDeck.elevation - 5.35) < 0.05);
}

function testMultiLevelVehicleCollision(): void {
  const groundVehicle = {
    id: 'ground-car', kind: 'sedan' as const, x: 0, z: 0,
    heading: 0, speed: 12, elevation: 0.9, halfHeight: 0.9,
  };
  const flyoverVehicle = {
    id: 'flyover-car', kind: 'sedan' as const, x: 0, z: 0,
    heading: 0, speed: 12, elevation: 6.2, halfHeight: 0.9,
  };
  assert.equal(
    testVehicleObbOverlap(groundVehicle, flyoverVehicle).collided,
    false,
    'Vehicles at the same XZ position on separated bridge decks must not collide',
  );
  const sameDeck = { ...flyoverVehicle, id: 'flyover-car-2', elevation: 6.2 };
  assert.equal(
    testVehicleObbOverlap(flyoverVehicle, sameDeck).collided,
    true,
    'Vehicles occupying the same elevated deck must retain normal OBB collision',
  );
  const closeVertical = { ...flyoverVehicle, id: 'close-deck', elevation: 2.4 };
  assert.equal(
    testVehicleObbOverlap(groundVehicle, closeVertical).collided,
    true,
    'Overlapping vertical collision volumes must still collide',
  );
}

function testLandingGuidance(): void {
  assert.equal(shouldGoAroundFixedWing({
    distanceM: 70, altitudeAglM: 35, speedKmh: 168, descentRateMs: -3,
    crossTrackM: 0, runwayHalfWidthM: 18, gearDown: true,
  }), true, 'unstable high-speed final must request go-around');
  assert.equal(shouldGoAroundFixedWing({
    distanceM: 60, altitudeAglM: 20, speedKmh: 92, descentRateMs: -2,
    crossTrackM: 0, runwayHalfWidthM: 18, gearDown: false,
  }), true, 'late landing gear must request go-around');
  assert.equal(shouldGoAroundFixedWing({
    distanceM: 500, altitudeAglM: 120, speedKmh: 180, descentRateMs: -12,
    crossTrackM: 60, runwayHalfWidthM: 18, gearDown: false,
  }), false, 'approach warnings must not trigger outside the approach envelope');
  assert.equal(shouldAbortHelicopterLanding({
    distanceM: 55, altitudeAglM: 12, descentRateMs: -4.2, hoverDriftMs: 1,
  }), true, 'excessive helicopter sink near touchdown must abort');
  assert.equal(shouldAbortHelicopterLanding({
    distanceM: 55, altitudeAglM: 12, descentRateMs: -1.2, hoverDriftMs: 6.1,
  }), true, 'excessive helicopter drift near touchdown must abort');
  assert.equal(shouldAbortHelicopterLanding({
    distanceM: 220, altitudeAglM: 40, descentRateMs: -8, hoverDriftMs: 9,
  }), false, 'helicopter abort guidance must be limited to the landing envelope');
}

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

testVerticalStaticWorldCollision();
testFlyoverRoadProfiles();
testMultiLevelVehicleCollision();
testPoliceCareerOperations();
testLandingGuidance();
testLawEnforcementRoleUnlock();
testStoryAndEndings();
testProgressionDataAndAchievements();
testSaveMigrationAndRecovery();
testWorldHazardsAndChallenges();
console.log('ALL ZERO40 CAMPAIGN, PROGRESSION, SAVE V2 & CHALLENGE CHECKS PASSED.');
