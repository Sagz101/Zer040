import assert from 'node:assert/strict';
import { buildBusinessSidewalkZones, isSafeSidewalkPoint } from '../src/game/businessPedestrians';
import type { StaticCollider } from '../src/game/collisionPhysics';

const marketCollider: StaticCollider = {
  minX: 107, maxX: 145, minZ: -86, maxZ: -58, minY: 0, maxY: 15,
  label: 'eastbank-waterfront-market-hall',
};
assert.equal(isSafeSidewalkPoint(112, -98, [marketCollider], true), true,
  'Promenade walkway must remain walkable beside the market hall');
assert.equal(isSafeSidewalkPoint(112, -72, [marketCollider], true), false,
  'The market hall footprint must remain blocked');
const zones = buildBusinessSidewalkZones([marketCollider]);
const waterfront = zones.find((zone) => zone.id === 'eb_waterfront_market');
assert.ok(waterfront, 'Eastbank waterfront must produce an active pedestrian zone');
assert.equal(waterfront.waypoints.length, 4);
assert.ok(waterfront.waypoints.every((wp) => wp.z === -98));
assert.equal(waterfront.browseStops.length, 1);
assert.ok(waterfront.browseStops[0].x >= 94 && waterfront.browseStops[0].x <= 158);
console.log('ZERO40 Eastbank pedestrian promenade routing passed.');
