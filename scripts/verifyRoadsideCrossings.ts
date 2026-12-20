import assert from 'node:assert/strict';
import {
  createRoadCrossing,
  shouldDispatchWitnessReport,
  shouldStandDownWitnessSearch,
  stepRoadCrossing,
  stepWitnessSearchTimer,
  sweptRoadCrossingHit,
} from '../src/game/roadsideCrossings';

const crossing = createRoadCrossing(10, 20, 1, 0, 10, 'person', 1, 4);
assert.ok(Math.abs(crossing.startX - 17.2) < 1e-9, 'person begins beyond the road shoulder');
assert.ok(Math.abs(crossing.endX - 2.8) < 1e-9, 'person crosses the full carriageway');
assert.equal(crossing.startZ, 20);
assert.equal(crossing.endZ, 20);
assert.equal(stepRoadCrossing(crossing, 1), true);
assert.ok(crossing.x < 17.2 && crossing.x > 2.8, 'crossing advances across the road');
for (let i = 0; i < 40; i++) stepRoadCrossing(crossing, 0.1);
assert.equal(crossing.active, false, 'crossing completes and deactivates');

const animal = createRoadCrossing(0, 0, 0, 1, 8, 'livestock', -1, 5);
assert.ok(animal.startZ < 0 && animal.endZ > 0, 'livestock uses the road-normal crossing axis');
assert.equal(sweptRoadCrossingHit(-5, 0, 5, 0, 0, 0, 1), true, 'swept test catches a fast vehicle crossing');
assert.equal(sweptRoadCrossingHit(-5, 4, 5, 4, 0, 0, 1), false, 'swept test rejects distant paths');
assert.equal(sweptRoadCrossingHit(-8, 0, 8, 0, 0, 8, 1.2, 0, -8), true,
  'moving pedestrian crossing paths are detected between endpoints');
assert.equal(shouldDispatchWitnessReport(2, false), true, 'nearby pedestrians can report a collision');
assert.equal(shouldDispatchWitnessReport(0, true), true, 'nearby rural settlements can report a collision');
assert.equal(shouldDispatchWitnessReport(0, false), false, 'no witnesses means no witness dispatch');
assert.equal(shouldStandDownWitnessSearch(0), false, 'an expired witness timer must not clear an already-ended pursuit');
assert.equal(shouldStandDownWitnessSearch(1), true, 'temporary Level 1 witness searches may stand down');
assert.equal(shouldStandDownWitnessSearch(2), false, 'witness timer must not clear a Level 2 pursuit');
assert.equal(shouldStandDownWitnessSearch(3), false, 'witness timer must not clear a Level 3 pursuit');

let searchRemaining = 8.5;
let searchStoodDown = false;
for (let i = 0; i < 34; i++) {
  const searchStep = stepWitnessSearchTimer(searchRemaining, 0.25);
  searchRemaining = searchStep.remainingSec;
  searchStoodDown ||= searchStep.shouldStandDown;
}
assert.equal(searchRemaining, 0, 'temporary witness search expires after 8.5 seconds');
assert.equal(searchStoodDown, true, 'expired witness search stands down');
assert.equal(stepWitnessSearchTimer(0, 1).shouldStandDown, false, 'inactive timer cannot clear another pursuit');
console.log('Unexpected road-crossing and witness-dispatch checks passed.');
