import assert from 'node:assert/strict';
import { getEmergencyYieldDirective } from '../src/game/trafficEmergencyResponse';

const clearLane = getEmergencyYieldDirective({
  distance: 22,
  aheadDot: -19,
  headingDifference: 0.12,
  laneSign: -1,
  currentLaneOffset: -3.5,
  multiLane: true,
  laneClear: true,
  cruiseSpeed: 14,
});
assert.deepEqual(clearLane, { targetLaneOffset: -6.8, speedLimit: 6.72 }, 'traffic moves to the left shoulder-side lane and slows for emergency access');

const blockedLane = getEmergencyYieldDirective({
  distance: 10,
  aheadDot: -9,
  headingDifference: 0.2,
  laneSign: 1,
  currentLaneOffset: 3.5,
  multiLane: false,
  laneClear: false,
  cruiseSpeed: 12,
});
assert.deepEqual(blockedLane, { targetLaneOffset: 3.5, speedLimit: 0 }, 'traffic stops in place rather than moving into an occupied shoulder');

assert.equal(getEmergencyYieldDirective({
  distance: 18, aheadDot: 8, headingDifference: 0.1, laneSign: 1,
  currentLaneOffset: 3.5, multiLane: true, laneClear: true, cruiseSpeed: 12,
}), null, 'traffic does not yield to an emergency vehicle already ahead');
assert.equal(getEmergencyYieldDirective({
  distance: 18, aheadDot: -12, headingDifference: 1.1, laneSign: 1,
  currentLaneOffset: 3.5, multiLane: true, laneClear: true, cruiseSpeed: 12,
}), null, 'crossing traffic does not make an unsafe lateral move');
console.log('ZERO40 emergency traffic-yield checks passed.');
