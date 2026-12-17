import assert from 'node:assert/strict';
import { resolvePlanarVehicleCollision } from '../src/game/vehicleCollisionImpulse';

const headOn = resolvePlanarVehicleCollision({
  velocityX: 0, velocityZ: -20, normalX: 0, normalZ: 1,
  restitution: 0.05, friction: 0.4,
});
assert.equal(headOn.collided, true);
assert.ok(headOn.velocityZ > 0);
assert.ok(headOn.velocityZ < 2);
assert.equal(headOn.velocityX, 0);

const glancing = resolvePlanarVehicleCollision({
  velocityX: 12, velocityZ: -8, normalX: 0, normalZ: 1,
  restitution: 0.05, friction: 0.35,
});
assert.ok(glancing.velocityX < 12);
assert.ok(glancing.velocityZ > 0);
assert.ok(glancing.impulseMagnitude > 0);

const separating = resolvePlanarVehicleCollision({
  velocityX: 0, velocityZ: 4, normalX: 0, normalZ: 1,
});
assert.equal(separating.collided, false);
assert.equal(separating.velocityZ, 4);

console.log('ZERO40 planar collision impulse checks passed.');
