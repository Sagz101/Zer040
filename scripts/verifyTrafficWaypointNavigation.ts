import assert from 'node:assert/strict';
import { stepTrafficWaypointNavigation } from '../src/game/trafficWaypointNavigation';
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

console.log('ZERO40 traffic waypoint navigation checks passed.');
