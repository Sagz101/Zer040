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
assert.deepEqual(perfect.categories.map((item) => item.score), [40, 25, 20, 15]);

const damaged = evaluateMissionDebrief({ ...base, vehicleConditionPct: 40 });
assert.equal(damaged.score, 85);
assert.equal(damaged.grade, 'B');

const poorConduct = evaluateMissionDebrief({ ...base, offenceCount: 4, enemyHits: 5 });
assert.equal(poorConduct.score, 69);
assert.equal(poorConduct.grade, 'D');

const driverLoss = evaluateMissionDebrief({ ...base, playerRole: 'driver', winnerFaction: 'law' });
assert.equal(driverLoss.categories[0].score, 0);

const bounded = evaluateMissionDebrief({ ...base, vehicleConditionPct: 140, offenceCount: -4, enemyHits: Number.NaN });
assert.equal(bounded.score, 100);

console.log('[OK] Mission debrief scoring boundaries and role outcomes verified');
