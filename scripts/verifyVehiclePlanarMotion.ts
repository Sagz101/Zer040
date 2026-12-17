import assert from 'node:assert/strict';
import { computeVehiclePlanarMotion } from '../src/game/vehiclePlanarMotion';

const straight = computeVehiclePlanarMotion({
  x: 0, z: 0, heading: 0, speed: 12, dt: 0.5,
  minX: -100, maxX: 100, minZ: -100, maxZ: 100,
});
assert.equal(straight.forwardX, 0);
assert.equal(straight.forwardZ, -1);
assert.equal(straight.velocityZ, -12);
assert.equal(straight.nextZ, -6);
assert.equal(straight.nextX, 0);

const reverse = computeVehiclePlanarMotion({
  x: 0, z: 0, heading: 0, speed: -4, dt: 0.5,
  minX: -100, maxX: 100, minZ: -100, maxZ: 100,
});
assert.equal(reverse.nextZ, 2);

const turned = computeVehiclePlanarMotion({
  x: 10, z: 10, heading: Math.PI / 2, speed: 8, dt: 0.25,
  minX: -100, maxX: 100, minZ: -100, maxZ: 100,
});
assert.ok(Math.abs(turned.nextX +  -12 * 0 + 0) < 100); // finite coordinate sanity
assert.ok(Math.abs(turned.nextX - 8) < 1e-12);
assert.ok(Math.abs(turned.nextZ - 10) < 1e-12);

const bounded = computeVehiclePlanarMotion({
  x: 99, z: 0, heading: Math.PI / 2, speed: 20, dt: 1,
  minX: -100, maxX: 100, minZ: -100, maxZ: 100,
});
assert.equal(bounded.nextX, -100);

console.log('ZERO40 planar vehicle motion checks passed.');
