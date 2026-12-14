import assert from 'node:assert/strict';
import { createSeededRng } from '../src/game/proceduralCity';
import {
  RANDOM_ROAD_CHECK_SPOTS,
  evaluateRoadCheckEnforcement,
  rollRandomPatrolDeployments,
  rollRandomRoadChecks,
} from '../src/game/randomTrafficChecks';
import { getRoadSurfaceAt } from '../src/game/worldData';

// 1. Every candidate roadside check must sit on a real tarmac road while its prop stands off-tarmac
for (const spot of RANDOM_ROAD_CHECK_SPOTS) {
  assert.equal(
    getRoadSurfaceAt(spot.roadX, spot.roadZ),
    'tarmac',
    `Check ${spot.id} road point (${spot.roadX}, ${spot.roadZ}) must be on tarmac`,
  );
  assert.equal(
    getRoadSurfaceAt(spot.propX, spot.propZ),
    'gravel',
    `Check ${spot.id} prop (${spot.propX}, ${spot.propZ}) must be off tarmac so traffic never clips it`,
  );
}

// 2. Random check selection varies across seeds, leaves some 50 km/h roads unchecked, and respects player clearance
const rollA = rollRandomRoadChecks({
  playerX: -3.5,
  playerZ: 378,
  policeCount: 2,
  trafficCount: 2,
  minDistFromPlayerM: 70,
  rng: createSeededRng(101),
});
const rollB = rollRandomRoadChecks({
  playerX: -3.5,
  playerZ: 378,
  policeCount: 2,
  trafficCount: 2,
  minDistFromPlayerM: 70,
  rng: createSeededRng(202),
});
assert.equal(rollA.length, 4);
assert.equal(rollB.length, 4);
assert.notDeepEqual(
  rollA.map((s) => s.id),
  rollB.map((s) => s.id),
  'Different runs/seeds must roll different random police and traffic check locations',
);
for (const s of [...rollA, ...rollB]) {
  assert.ok(
    Math.hypot(s.roadX - -3.5, s.roadZ - 378) >= 70,
    `Rolled check ${s.id} must respect minDistFromPlayerM`,
  );
}

// Verify some 50 km/h spots remain unchecked on any given roll
const fiftySpots = RANDOM_ROAD_CHECK_SPOTS.filter((s) => s.nominalLimitKmh === 50);
assert.ok(fiftySpots.length >= 5, 'Expected multiple 50 km/h candidate streets');
const activeIdsA = new Set(rollA.map((s) => s.id));
const uncheckedFifty = fiftySpots.filter((s) => !activeIdsA.has(s.id));
assert.ok(uncheckedFifty.length >= 1, 'At least some 50 km/h roads must have no active check');

// 3. Speeding (88 km/h) on an unchecked 50 km/h road must NOT trigger an offence
const freeFiftySpot = uncheckedFifty[0];
const uncheckedResult = evaluateRoadCheckEnforcement({
  playerX: freeFiftySpot.roadX,
  playerZ: freeFiftySpot.roadZ,
  speedKmh: 88,
  speedLimitKmh: 50,
  activeChecks: rollA,
  activePoliceUnits: [{ x: 400, z: 400 }],
  activeDirectorateUnits: [{ x: -400, z: -400 }],
});
assert.equal(uncheckedResult.overKmh, 38);
assert.equal(uncheckedResult.isOverLimit, true);
assert.equal(uncheckedResult.triggeredBy, null);
assert.equal(
  uncheckedResult.canTriggerSpeedOffence,
  false,
  'Driver speeding on an unchecked 50 km/h road must NOT be penalized',
);

// 4. Speeding past an active random police check OR random traffic check DOES trigger enforcement
const activePoliceCheck = rollA.find((s) => s.kind === 'police')!;
const caughtPolice = evaluateRoadCheckEnforcement({
  playerX: activePoliceCheck.roadX,
  playerZ: activePoliceCheck.roadZ,
  speedKmh: 88,
  speedLimitKmh: 50,
  activeChecks: rollA,
  activePoliceUnits: [],
  activeDirectorateUnits: [],
});
assert.equal(caughtPolice.nearPoliceCheck, true);
assert.equal(caughtPolice.triggeredBy, 'policeCheck');
assert.equal(caughtPolice.canTriggerSpeedOffence, true);

const activeTrafficCheck = rollA.find((s) => s.kind === 'traffic')!;
const caughtTraffic = evaluateRoadCheckEnforcement({
  playerX: activeTrafficCheck.roadX,
  playerZ: activeTrafficCheck.roadZ,
  speedKmh: 88,
  speedLimitKmh: 50,
  activeChecks: rollA,
  activePoliceUnits: [],
  activeDirectorateUnits: [],
});
assert.equal(caughtTraffic.nearTrafficCheck, true);
assert.equal(caughtTraffic.triggeredBy, 'trafficCheck');
assert.equal(caughtTraffic.canTriggerSpeedOffence, true);

// 5. Driving legally (46 km/h in 50 km/h zone) past an active check clears without offence
const cleanPass = evaluateRoadCheckEnforcement({
  playerX: activePoliceCheck.roadX,
  playerZ: activePoliceCheck.roadZ,
  speedKmh: 46,
  speedLimitKmh: 50,
  activeChecks: rollA,
  activePoliceUnits: [],
  activeDirectorateUnits: [],
});
assert.equal(cleanPass.matchedCheckId, activePoliceCheck.id);
assert.equal(cleanPass.canTriggerSpeedOffence, false);

// 6. Patrol deployments randomize active subset, coordinate, and direction across seeds
const patrolCandidates = [0, 1, 2, 3, 4].map((idx) => ({
  id: `pol_${idx}`,
  isCore: true,
  minCoord: -200,
  maxCoord: 300,
  resolveWorldXZ: (coord: number) => ({ x: idx * 40, z: coord }),
}));
const patA = rollRandomPatrolDeployments({
  candidates: patrolCandidates,
  coreActiveLimit: 2,
  outerActivationProb: 0.65,
  playerX: -3.5,
  playerZ: 378,
  rng: createSeededRng(11),
});
const patB = rollRandomPatrolDeployments({
  candidates: patrolCandidates,
  coreActiveLimit: 2,
  outerActivationProb: 0.65,
  playerX: -3.5,
  playerZ: 378,
  rng: createSeededRng(77),
});
assert.equal(patA.filter((p) => p.active).length, 2);
assert.equal(patB.filter((p) => p.active).length, 2);
assert.notDeepEqual(
  patA.map((p) => `${p.active}:${Math.round(p.coord)}:${p.dir}`),
  patB.map((p) => `${p.active}:${Math.round(p.coord)}:${p.dir}`),
  'Patrol deployments must vary across runs',
);

console.log('ZERO40 randomized police and road traffic checks verified.');
