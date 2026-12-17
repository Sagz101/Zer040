import assert from 'node:assert/strict';
import { computeWallCollisionResponse } from '../src/game/wallCollisionResponse';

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
