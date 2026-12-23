import assert from 'node:assert/strict';
import { stepTrafficWaypointNavigation } from '../src/game/trafficWaypointNavigation';
import type { CityTrafficRoute } from '../src/game/cityTrafficControl';

const route: CityTrafficRoute = {
  origin: 'capitalJunction',
  destination: 'eastMarketExit',
  nodeIds: ['capitalJunction', 'eastMarketExit', 'eastbankBridge'],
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


const intersectionRoute: CityTrafficRoute = {
  origin: 'oldTownCross',
  destination: 'eastMarketExit',
  nodeIds: ['oldTownCross', 'capitalJunction', 'eastMarketExit', 'eastbankBridge'],
  distance: 118,
  estimatedSeconds: 14,
  revision: 9,
};
let intersection = stepTrafficWaypointNavigation(intersectionRoute, -3.1, 330, 0, 8, 12, 1 / 30);
assert.ok(intersection, 'traffic activates on the north-south approach to the signalised junction');
let intersectionFrames = 0;
while (intersection!.nodeIndex === 0 && intersectionFrames < 360) {
  intersection = stepTrafficWaypointNavigation(
    intersectionRoute, intersection!.x, intersection!.z, intersection!.heading, 8, 12, 1 / 30, intersection!.state,
  );
  assert.ok(intersection, 'approaching traffic follows the north-south junction leg');
  intersectionFrames++;
}
assert.equal(intersection!.nodeIndex, 1, 'traffic reaches the Capital Centre junction node');
const junctionEntryX = intersection!.x;
for (let i = 0; i < 24; i++) {
  intersection = stepTrafficWaypointNavigation(
    intersectionRoute, intersection!.x, intersection!.z, intersection!.heading, 8, 12, 1 / 30, intersection!.state,
  );
  assert.ok(intersection, 'traffic continues through the junction onto its selected exit');
}
assert.ok(intersection!.x > junctionEntryX + 1.0, 'traffic makes a controlled turn onto the eastbound road');
assert.ok(intersection!.heading < -0.1, 'junction turn changes vehicle heading progressively rather than forcing a circular path');

console.log('ZERO40 traffic waypoint navigation checks passed.');
