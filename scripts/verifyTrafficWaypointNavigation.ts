import assert from 'node:assert/strict';
import { stepTrafficWaypointNavigation, isRoundaboutExitBlocked } from '../src/game/trafficWaypointNavigation';
import type { CityTrafficRoute } from '../src/game/cityTrafficControl';

const route: CityTrafficRoute = {
  origin: 'capitalRoundabout',
  destination: 'eastMarketExit',
  nodeIds: ['capitalRoundabout', 'eastMarketExit', 'eastbankBridge'],
  distance: 80,
  estimatedSeconds: 8,
  revision: 4,
};

const first = stepTrafficWaypointNavigation(route, 0, 256.9, 0, 8, 12, 1 / 30);
assert.ok(first, 'navigation activates at the route origin');
assert.ok(first!.active);
assert.ok(first!.z < 260, 'eastbound traffic uses the left-hand lane north of the road centreline');
assert.ok(Number.isFinite(first!.heading));
assert.ok(first!.speedLimit < 12, 'a substantial turn demand reduces the speed limit');

const far = stepTrafficWaypointNavigation(route, 150, 150, 0, 8, 12, 1 / 30);
assert.equal(far, null, 'navigation does not pull vehicles across the city to a remote route origin');

const resumed = stepTrafficWaypointNavigation(route, first!.x, first!.z, first!.heading, 8, 12, 1 / 30, {
  revision: route.revision,
  nodeIndex: first!.nodeIndex,
  active: true,
});
assert.ok(resumed, 'active navigation continues across simulation frames');
assert.ok(Math.hypot(resumed!.x - first!.x, resumed!.z - first!.z) < 1, 'movement remains continuous at normal simulation steps');

const revised = stepTrafficWaypointNavigation({ ...route, revision: 5 }, 0, 260, Math.PI, 8, 12, 1 / 30, {
  revision: 4,
  nodeIndex: 1,
  active: true,
});
assert.ok(revised);
assert.equal(revised!.nodeIndex, 0, 'a route revision safely resets waypoint progress');


const roundaboutRoute: CityTrafficRoute = {
  origin: 'oldTownCross',
  destination: 'eastMarketExit',
  nodeIds: ['oldTownCross', 'capitalRoundabout', 'eastMarketExit'],
  distance: 110,
  estimatedSeconds: 11,
  revision: 9,
};
const approachState = { revision: 9, nodeIndex: 1, active: true };
const blockedExit = isRoundaboutExitBlocked(roundaboutRoute, approachState, [
  { x: 0, z: 283, speed: 5 },
  { x: 20, z: 260, speed: 0 },
], 0);
assert.equal(blockedExit, true, 'approaching traffic waits when its selected roundabout exit is occupied');
const clearExit = isRoundaboutExitBlocked(roundaboutRoute, approachState, [
  { x: 0, z: 283, speed: 5 },
  { x: -20, z: 260, speed: 0 },
], 0);
assert.equal(clearExit, false, 'traffic on a different exit does not block the selected roundabout exit');
const elevatedExit = isRoundaboutExitBlocked(roundaboutRoute, approachState, [
  { x: 0, z: 283, speed: 5, elevation: 0 },
  { x: 8, z: 260, speed: 0, elevation: 7 },
], 0);
assert.equal(elevatedExit, false, 'grade-separated traffic does not block the roundabout exit');
const circulatingState = { ...approachState, roundaboutActive: true };
assert.equal(isRoundaboutExitBlocked(roundaboutRoute, circulatingState, [
  { x: 0, z: 283, speed: 5 },
  { x: 8, z: 260, speed: 0 },
], 0), false, 'exit clearance is applied before entry, not by stopping vehicles mid-circle');

let roundabout = stepTrafficWaypointNavigation(
  roundaboutRoute, 0, 283, 0, 6, 8, 1 / 30,
  { revision: 9, nodeIndex: 1, active: true },
);
assert.ok(roundabout);
assert.ok(roundabout!.x > 0 && roundabout!.z < 283, 'roundabout traffic circulates clockwise from the southern entry');
let roundaboutFrames = 0;
while (!roundabout!.state.roundaboutExited && roundaboutFrames < 240) {
  roundabout = stepTrafficWaypointNavigation(
    roundaboutRoute, roundabout!.x, roundabout!.z, roundabout!.heading, 6, 8, 1 / 30, roundabout!.state,
  );
  assert.ok(roundabout, 'roundabout circulation remains active until the selected exit');
  roundaboutFrames++;
}
assert.ok(roundabout!.state.roundaboutExited, 'vehicle reaches the route-selected roundabout exit');
const roundaboutExit = stepTrafficWaypointNavigation(
  roundaboutRoute, roundabout!.x, roundabout!.z, roundabout!.heading, 6, 8, 1 / 30, roundabout!.state,
);
assert.ok(roundaboutExit);
assert.equal(roundaboutExit!.state.roundaboutActive, false, 'vehicle leaves the circulating path after its exit');

console.log('ZERO40 traffic waypoint navigation checks passed.');
