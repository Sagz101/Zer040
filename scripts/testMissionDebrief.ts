import assert from 'node:assert/strict';
import { evaluateMissionDebrief } from '../src/game/missionDebrief';
import type { RunResultDetails } from '../src/types/game';

const base: RunResultDetails = {
  reason: 'captured', stageReached: 'completed', distanceM: 12000, enemyHits: 0,
  playerRole: 'police', winnerFaction: 'law', vehicleConditionPct: 100, offenceCount: 0,
};

const perfect = evaluateMissionDebrief(base);
assert.equal(perfect.score, 100);
assert.equal(perfect.grade, 'A+');
assert.equal(perfect.award, 'platinum');
assert.deepEqual(perfect.categories.map((item) => item.score), [35, 20, 15, 10, 20]);

const damaged = evaluateMissionDebrief({ ...base, vehicleConditionPct: 40 });
assert.equal(damaged.score, 88);
assert.equal(damaged.grade, 'B');
assert.equal(damaged.award, 'gold');

const poorConduct = evaluateMissionDebrief({ ...base, offenceCount: 4, enemyHits: 5 });
assert.equal(poorConduct.score, 75);
assert.equal(poorConduct.grade, 'C');
assert.equal(poorConduct.award, 'silver');

const pedestrianIncident = evaluateMissionDebrief({ ...base, reason: 'pedestrian' });
assert.equal(pedestrianIncident.categories.find((item) => item.id === 'civilianSafety')?.score, 0);
assert.equal(pedestrianIncident.score, 80);

const driverLoss = evaluateMissionDebrief({ ...base, playerRole: 'driver', winnerFaction: 'law' });
assert.equal(driverLoss.categories[0].score, 0);

const bounded = evaluateMissionDebrief({ ...base, vehicleConditionPct: 140, offenceCount: -4, enemyHits: Number.NaN });
assert.equal(bounded.score, 100);

console.log('[OK] Mission debrief scoring, civilian safety, awards and role outcomes verified');

import { evaluateAirEscapeDebrief } from '../src/game/missionDebrief';
const airPerfect = evaluateAirEscapeDebrief({
  baseReward: 45000, cleanLandingBonus: 10000, lowDamageBonus: 15000,
  repeatCapFactor: 1, totalCashReward: 70000, damageTaken: 0,
  vehicleConditionPct: 100, enemyHits: 0, offenceCount: 0,
});
assert.equal(airPerfect.score, 100);
assert.equal(airPerfect.award, 'platinum');

const airDamaged = evaluateAirEscapeDebrief({
  baseReward: 45000, cleanLandingBonus: 0, lowDamageBonus: 0,
  repeatCapFactor: 1, totalCashReward: 45000, damageTaken: 60,
  vehicleConditionPct: 40, enemyHits: 3, offenceCount: 2,
});
assert.equal(airDamaged.score, 74);
assert.equal(airDamaged.grade, 'C');
console.log('[OK] Successful air escape debrief scoring verified');
