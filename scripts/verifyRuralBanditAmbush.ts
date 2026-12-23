/**
 * Deterministic unit tests for the Rural Bandit Ambush system.
 * Run with: npx tsx scripts/verifyRuralBanditAmbush.ts
 */
import assert from 'node:assert/strict';
import { AMBUSH_CONFIG, AMBUSH_TICK_ORDER } from '../src/game/ambush/ambushConfig';
import { createAmbushRngStreams, SeededRng } from '../src/game/ambush/rng';
import { GameClock } from '../src/game/ambush/gameClock';
import {
  checkAmbushExclusionZones,
  classifyRoadLocation,
  findForwardEscapableAmbushSite,
  getCellularSignalBars,
} from '../src/game/ambush/ruralMapQueries';
import {
  clampAmbushTopSpeedMs,
  VehicleDamageModel,
} from '../src/game/ambush/vehicleDamageModel';
import { BanditAgentPool } from '../src/game/ambush/banditAgents';
import { WeaponSystem } from '../src/game/ambush/weaponSystem';
import { AmbushEventBus } from '../src/game/ambush/eventBus';
import { BanditDirector } from '../src/game/ambush/banditDirector';
import { AmbushController } from '../src/game/ambush/ambushController';
import { FineLedger } from '../src/game/ambush/fineLedger';
import { PoliceReportSystem } from '../src/game/ambush/policeReportSystem';
import { AmbushSystem } from '../src/game/ambush/ambushSystem';
import {
  createDefaultSaveV2,
  migrateRawSave,
  sanitizeAmbushState,
  SAVE_VERSION,
} from '../src/game/saveSystem';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';

// 1. Frozen AMBUSH_CONFIG & tickOrder verification
assert.equal(Object.isFrozen(AMBUSH_CONFIG), true, 'AMBUSH_CONFIG root must be frozen');
assert.equal(Object.isFrozen(AMBUSH_CONFIG.director), true, 'AMBUSH_CONFIG.director must be frozen');
assert.equal(Object.isFrozen(AMBUSH_CONFIG.police), true, 'AMBUSH_CONFIG.police must be frozen');
assert.deepEqual(AMBUSH_TICK_ORDER, [
  'Input',
  'GameClock',
  'BanditDirector',
  'AmbushController',
  'BanditAgents',
  'WeaponSystem',
  'VehicleDamageModel',
  'PoliceReportSystem',
  'FineLedger',
  'HUD/Audio',
]);

// 2. Deterministic Seeded PRNG & isolated named streams
const rngA = new SeededRng(12345);
const rngB = new SeededRng(12345);
for (let i = 0; i < 20; i++) {
  assert.equal(rngA.next(), rngB.next(), 'SeededRng must be deterministic');
}
const streams1 = createAmbushRngStreams(2063);
const streams2 = createAmbushRngStreams(2063);
streams1.weapons.next();
assert.equal(
  streams1.director.next(),
  streams2.director.next(),
  'Advancing weapons stream must not alter director stream',
);

// 3. Pause-aware GameClock & night detection
const clock = new GameClock();
clock.setPaused(true);
assert.equal(clock.tick(0.05, 21.5), 0, 'Paused clock must return 0 dt');
assert.equal(clock.getElapsedSec(), 0);
clock.setPaused(false);
assert.equal(clock.tick(0.5, 21.5), AMBUSH_CONFIG.clock.maxDtSec, 'Clock dt must clamp to maxDtSec');
assert.equal(clock.isNight(), true, '21:30 must be detected as night');
clock.tick(0.016, 12.0);
assert.equal(clock.isNight(), false, '12:00 must be detected as daytime');

// 4. Map Queries: rural classification, 300m exclusion zones, signal bars, forward off-frustum spawn
const urbanClass = classifyRoadLocation(-3.5, 378);
assert.equal(urbanClass.isRural, false, 'Capital spawn must not be rural');
const exclusionUrban = checkAmbushExclusionZones(-3.5, 378);
assert.equal(exclusionUrban.excluded, true, 'Capital spawn must be inside exclusion zone');

const dedzaSettlement = REGIONAL_SETTLEMENTS.find((s) => s.id === 'dedza')!;
const nearSettlement = checkAmbushExclusionZones(dedzaSettlement.x + 120, dedzaSettlement.z);
assert.equal(nearSettlement.excluded, true, 'Points within 300m of settlement must be excluded');

// Test mid-segment Dedza mountain switchback far from settlements (around (-810, 560) or regional midpoint)
const siteRng = new SeededRng(99);
// Probe from regional Dedza Approach toward Dedza Escarpment or Chisamba->Chikangawa corridor (-700, -100)
const forwardSite = findForwardEscapableAmbushSite(-680, -80, Math.PI * 0.5, siteRng);
if (forwardSite) {
  assert.ok(forwardSite.corridorWidthM >= AMBUSH_CONFIG.map.minCorridorWidthM);
  assert.equal(checkAmbushExclusionZones(forwardSite.x, forwardSite.z).excluded, false);
}
const urbanBars = getCellularSignalBars(0, 260, null);
assert.equal(urbanBars, 4, 'Capital roundabout should have 4 cellular bars');
assert.equal(getCellularSignalBars(0, 260, 1), 1, 'Signal override must apply');

// 5. VehicleDamageModel: 4 wheels, cracks, leak floor 22%, and >= 84 km/h floor clamp
const bus = new AmbushEventBus();
const dmg = new VehicleDamageModel(bus);
const hitRng = new SeededRng(777);
for (let i = 0; i < 6; i++) {
  dmg.applySubsystemHit('wheel', hitRng);
  dmg.applySubsystemHit('window', hitRng);
  dmg.applySubsystemHit('engine', hitRng);
}
dmg.applySubsystemHit('fuel', hitRng);
const dmgSnap = dmg.getSnapshot();
assert.ok(dmgSnap.crackStage >= 2, 'Multiple window hits must escalate crackStage');
for (let s = 0; s < 120; s++) dmg.tick(1, true);
assert.ok(
  dmg.getSnapshot().fuelPct >= AMBUSH_CONFIG.damage.fuelFloorPct,
  'Fuel leak must never drain below 22% floor',
);
const effects = dmg.getDrivingEffects(false);
const minCarSpeedMs = clampAmbushTopSpeedMs(12, true);
assert.ok(minCarSpeedMs * 3.6 >= 84, 'Standard car top speed clamp must remain >= 84 km/h');
const reducedAssist = dmg.getDrivingEffects(true);
assert.ok(
  Math.abs(reducedAssist.steeringPullRadPerSec) <= Math.abs(effects.steeringPullRadPerSec) + 1e-6,
  'Steering assist must reduce lateral pull',
);
dmg.repairFuelAndTires('garage');
assert.equal(dmg.getSnapshot().fuelLeaking, false, 'Garage must seal fuel leak');
assert.equal(dmg.getSnapshot().puncturedWheels, 0, 'Garage must repair wheels');

// 6. Pooled BanditAgents (max 3) & WeaponSystem (max 24 projectiles)
const agents = new BanditAgentPool(bus);
const weapons = new WeaponSystem(bus);
assert.equal(agents.getPool().length, 3, 'Bandit pool must stay capped at 3');
assert.equal(weapons.getProjectiles().length, 24, 'Projectile pool must stay capped at 24');
agents.spawnSquad(
  {
    x: -760,
    y: 12,
    z: -120,
    tangentX: -1,
    tangentZ: 0,
    heading: Math.PI * 0.5,
    corridorId: 'dedza_escarpment',
    corridorName: 'Dedza Escarpment',
    corridorWidthM: 15,
    roadTag: 'mountainRural',
    distAheadM: 280,
  },
  3,
  new SeededRng(55),
);
assert.equal(agents.getActiveCount(), 3);
assert.ok(agents.getPool().some((a) => a.role === 'BLOCKER'));
assert.ok(agents.getPool().some((a) => a.role === 'SHOOTER'));

// 7. AmbushController Hijack Meter (2.5s grace -> 100% hijack -> recovery ahead + fine)
const controller = new AmbushController(bus);
const ctrlAgents = new BanditAgentPool(bus);
const ctrlWeapons = new WeaponSystem(bus);
controller.beginWarning(
  {
    x: -760,
    y: 12,
    z: -120,
    tangentX: -1,
    tangentZ: 0,
    heading: Math.PI * 0.5,
    corridorId: 'dedza_escarpment',
    corridorName: 'Dedza Escarpment',
    corridorWidthM: 15,
    roadTag: 'mountainRural',
    distAheadM: 260,
  },
  0,
  false,
);
// Step past warning max duration to reveal squad
controller.step(0.1, 5.0, -520, -120, Math.PI * 0.5, 45, ctrlAgents, ctrlWeapons, new SeededRng(3));
assert.equal(controller.phase, 'AMBUSH');
const blocker = ctrlAgents.getPool()[0];
// Park player within 14m at 0 km/h past grace (2.5s) and fill meter
let tNow = 5.1;
for (let i = 0; i < 80; i++) {
  tNow += 0.1;
  controller.step(0.1, tNow, blocker.x + 3, blocker.z, Math.PI * 0.5, 0, ctrlAgents, ctrlWeapons, new SeededRng(3));
  if (controller.outcome !== 'NONE') break;
}
assert.equal(controller.phase, 'RESOLUTION');
assert.equal(controller.outcome, 'HIJACKED');
const recovery = controller.consumeHijackRecovery();
assert.ok(recovery !== null, 'HIJACKED must produce recovery respawn & fine');
assert.equal(recovery!.recoveryFineMk, AMBUSH_CONFIG.hijack.recoveryFineMk);

// 8. FineLedger integer clamps, max 200 immutable audit rows, PoliceReportSystem waivers/lockout/false report
const ledger = new FineLedger(bus);
for (let i = 0; i < 225; i++) {
  ledger.recordFine(100, `Citation ${i}`, i);
}
assert.equal(ledger.getAuditLog().length, 200, 'Audit log must cap at 200 entries');
assert.equal(Object.isFrozen(ledger.getAuditLog()[0]), true, 'Audit entries must be frozen');

const police = new PoliceReportSystem(bus);
const pRng = new SeededRng(404);
// Test 3 zero-signal attempts -> 20s lockout
police.setSignalOverride(0);
assert.equal(police.attemptCall(0, 0, 'AMBUSH', ledger, 10, pRng).reason, 'NO_SIGNAL');
assert.equal(police.attemptCall(0, 0, 'AMBUSH', ledger, 11, pRng).reason, 'NO_SIGNAL');
const third = police.attemptCall(0, 0, 'AMBUSH', ledger, 12, pRng);
assert.equal(third.reason, 'LOCKED_OUT');
assert.equal(third.lockoutRemainingSec, AMBUSH_CONFIG.police.lockoutDurationSec);
police.step(21, 'AMBUSH', ledger, 33);
assert.equal(police.getLockoutRemainingSec(), 0, 'Lockout must expire after 20s');

// False report x2 fine outside ambush
police.setSignalOverride(4);
const beforeFalse = ledger.getOutstandingMk();
const falseRes = police.attemptCall(0, 260, 'IDLE', ledger, 35, pRng);
assert.equal(falseRes.reason, 'FALSE_REPORT');
assert.equal(falseRes.falseReportFineMk, 800);
assert.equal(ledger.getOutstandingMk(), beforeFalse + 800);

// Genuine 990 call -> bounded ETA [30,120] -> FULL 100% Clean Slate waiver -> PARTIAL 50% during cooldown
const callOk = police.attemptCall(0, 260, 'AMBUSH', ledger, 40, pRng);
assert.equal(callOk.accepted, true);
assert.ok(callOk.etaSec! >= 30 && callOk.etaSec! <= 120);
police.step(callOk.etaSec! + 1, 'AMBUSH', ledger, 40 + callOk.etaSec! + 1);
const arrival1 = police.consumePendingArrival();
assert.equal(arrival1?.tier, 'FULL', 'First 990 arrival must grant FULL 100% waiver');
assert.equal(ledger.getOutstandingMk(), 0, 'FULL waiver must clear fines');
assert.ok(police.getCleanSlateCooldownSec() > 500, 'Clean Slate 600s cooldown must engage');

ledger.recordFine(1000, 'Test second fine', 120);
const callOk2 = police.attemptCall(0, 260, 'AMBUSH', ledger, 125, pRng);
assert.equal(callOk2.accepted, true);
police.step(callOk2.etaSec! + 1, 'AMBUSH', ledger, 125 + callOk2.etaSec! + 1);
const arrival2 = police.consumePendingArrival();
assert.equal(arrival2?.tier, 'PARTIAL', 'Call during Clean Slate cooldown must grant PARTIAL 50% waiver');
assert.equal(ledger.getOutstandingMk(), 500, 'PARTIAL waiver must halve fine to 500 MK');

// 9. Save schema v3 & mid-ambush ABORTED sanitization + BanditDirector instantiation
assert.equal(SAVE_VERSION, 3, 'Save schema version must be v3');
const dir = new BanditDirector(bus);
assert.equal(dir.getLastEligibilityReason(), 'idle');

const baseSave = createDefaultSaveV2();
baseSave.ambushState!.phase = 'AMBUSH';
baseSave.ambushState!.lastOutcome = 'NONE';
baseSave.ambushState!.ledger.outstandingMk = 1234.6;
const sanitized = sanitizeAmbushState(baseSave.ambushState);
assert.equal(sanitized.phase, 'COOLDOWN', 'Mid-ambush save must restore safely out of AMBUSH');
assert.equal(sanitized.lastOutcome, 'ABORTED', 'Mid-ambush save must record ABORTED outcome');
assert.equal(sanitized.ledger.outstandingMk, 1235, 'MK currency must stay rounded integer');

const migrated = migrateRawSave(JSON.stringify(baseSave), null, null, null);
assert.equal(migrated.save.version, 3);
assert.equal(migrated.save.ambushState?.lastOutcome, 'ABORTED');

const sys = new AmbushSystem(2063);
sys.deserialize(sanitized);
assert.equal(sys.ledger.getOutstandingMk(), 1235);
sys.telemetry.dispose();

// 10. Batch 1: Stage error isolation (catch, log once per distinct message, disable failing stage 5s, loop survives)
{
  const faultSys = new AmbushSystem(777);
  faultSys.init();
  const baseInput = {
    rawDtSec: 0.1,
    paused: false,
    hourOfDay: 14,
    eligibleMode: true,
    drivingGroundVehicle: true,
    playerX: 0,
    playerY: 0,
    playerZ: 0,
    playerHeading: 0,
    playerSpeedMs: 12,
    playerHealth: 100,
    pursuitActive: false,
    steeringAssist: false,
    slowerHazards: false,
    nearGarage: false,
    nearFuelStop: false,
    externalOutstandingFineMk: 0,
  };
  let errorCalls = 0;
  const origConsoleError = console.error;
  console.error = () => {
    errorCalls++;
  };
  try {
    faultSys.injectStageFaultForTest('BanditAgents', () => {
      throw new Error('simulated stage boom');
    });
    const out1 = faultSys.tick(baseInput);
    assert.ok(out1.telemetryState, 'Tick must return telemetry even when a stage throws');
    assert.equal(faultSys.isStageDisabled('BanditAgents'), true, 'Failing stage must be disabled');
    assert.equal(faultSys.isStageDisabled('WeaponSystem'), false, 'Healthy sibling stages must remain active');
    assert.equal(errorCalls, 1, 'Distinct stage error must be logged once');

    // Subsequent ticks during 5s window skip failing stage and do not re-log
    for (let i = 0; i < 20; i++) {
      faultSys.tick(baseInput);
    }
    assert.equal(errorCalls, 1, 'Disabled stage must not spam console.error');

    // Clear fault, advance past 5s window, verify stage recovers
    faultSys.injectStageFaultForTest('BanditAgents', null);
    for (let i = 0; i < 35; i++) {
      faultSys.tick(baseInput);
    }
    assert.equal(faultSys.isStageDisabled('BanditAgents'), false, 'Stage must re-enable after 5s cooldown');
  } finally {
    console.error = origConsoleError;
    faultSys.dispose();
  }
}

// 11. Batch 1: Debug config gating & forced ambush grants zero rewards (no Clean Slate waiver)
{
  assert.equal(typeof AMBUSH_CONFIG.debug.enabled, 'boolean', 'AMBUSH_CONFIG.debug.enabled must exist');
  assert.equal(AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush, false, 'allowRewardsOnForcedAmbush must default false');

  const forcedSys = new AmbushSystem(888);
  forcedSys.ledger.recordFine(1000, 'Pre-existing fine', 0);
  forcedSys.police.setSignalOverride(4);
  const triggered = forcedSys.forceTriggerAmbush(-520, -120, Math.PI * 0.5);
  assert.equal(triggered, true, 'forceTriggerAmbush should trigger ambush');
  assert.equal(forcedSys.controller.isForced, true, 'Forced ambush must be flagged isForced');

  const call = forcedSys.callPolice(-520, -120);
  assert.equal(call.accepted, true, '990 call during forced ambush should still dispatch');
  // Step past ETA in 0.1s increments (GameClock clamps rawDtSec)
  for (let i = 0; i < (call.etaSec! + 5) * 10; i++) {
    forcedSys.tick({
      rawDtSec: 0.1,
      paused: false,
      hourOfDay: 14,
      eligibleMode: true,
      drivingGroundVehicle: true,
      playerX: -520,
      playerY: 0,
      playerZ: -120,
      playerHeading: Math.PI * 0.5,
      playerSpeedMs: 18,
      playerHealth: 100,
      pursuitActive: false,
      steeringAssist: false,
      slowerHazards: false,
      nearGarage: false,
      nearFuelStop: false,
      externalOutstandingFineMk: 1000,
    });
    if (forcedSys.controller.phase === 'RESOLUTION') break;
  }
  assert.equal(forcedSys.ledger.getOutstandingMk(), 1000, 'Forced ambush must NOT apply Clean Slate waiver');
  assert.equal(forcedSys.police.getCleanSlateCooldownSec(), 0, 'Forced ambush must NOT consume Clean Slate cooldown');
  forcedSys.dispose();
}

// 12. Batch 1: Teardown & listener leak test (50x create/dispose -> 0 listeners)
{
  for (let i = 0; i < 50; i++) {
    const leakSys = new AmbushSystem(1000 + i);
    leakSys.init();
    const extraUnsub = leakSys.bus.on('ambush:started', () => {});
    assert.ok(leakSys.bus.getListenerCount() > 0, 'Listeners should exist before dispose');
    extraUnsub();
    leakSys.dispose();
    assert.equal(leakSys.bus.getListenerCount(), 0, `Listener leak detected on iteration ${i}`);
  }
}

console.log('verifyRuralBanditAmbush: ALL 12 SUITES PASSED');
