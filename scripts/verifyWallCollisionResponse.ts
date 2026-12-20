import assert from 'node:assert/strict';
import { computeWallCollisionResponse } from '../src/game/wallCollisionResponse';
import { sweepCircleStaticColliders } from '../src/game/collisionPhysics';

const direct = computeWallCollisionResponse({ impactSpeedKmh: 14.01, intoWall: 0.61 });
assert.equal(direct.kind, 'direct');
assert.equal(direct.stopVehicle, true);
assert.equal(direct.speedMultiplier, 0);
assert.equal(direct.boostCooldownSec, 2.2);
assert.equal(direct.shakeCap, 1.3);
assert.equal(direct.shakeIncrease, 0.42);
assert.equal(direct.sparks, 5);

const highSpeedDirect = computeWallCollisionResponse({ impactSpeedKmh: 35.01, intoWall: 0.9 });
assert.equal(highSpeedDirect.sparks, 10);

const thresholdGlance = computeWallCollisionResponse({ impactSpeedKmh: 14, intoWall: 0.61 });
assert.equal(thresholdGlance.kind, 'glancing');
assert.equal(thresholdGlance.speedMultiplier, 0.66);
assert.equal(thresholdGlance.boostCooldownSec, 0);
assert.equal(thresholdGlance.sparks, 0);

const shallowGlance = computeWallCollisionResponse({ impactSpeedKmh: 40, intoWall: 0.6 });
assert.equal(shallowGlance.kind, 'glancing');
assert.equal(shallowGlance.sparks, 5);

console.log('ZERO40 wall collision response checks passed.');

const narrowWall = [{ minX: -0.15, maxX: 0.15, minZ: -0.5, maxZ: 0.5, minY: 0, maxY: 2.2, label: 'test wall' }];
const highSpeedSweep = sweepCircleStaticColliders(-80, 0, 80, 0, 0.8, narrowWall);
assert.equal(highSpeedSweep.hit, true, 'a high-speed vehicle must not tunnel through a narrow wall');
assert.equal(highSpeedSweep.nx, -1, 'the swept contact normal must oppose travel direction');
assert.ok(highSpeedSweep.x < -0.9 && highSpeedSweep.x > -1.2, 'the vehicle must stop at the expanded wall boundary');
const elevatedSweep = sweepCircleStaticColliders(-80, 0, 80, 0, 0.8, narrowWall, 8, 0.9, 8);
assert.equal(elevatedSweep.hit, false, 'vehicles on a higher deck must pass above low ground obstacles');
