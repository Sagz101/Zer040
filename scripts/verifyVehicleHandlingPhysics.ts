import assert from 'node:assert/strict';
import { computeVehicleSteeringEffects } from '../src/game/vehicleHandlingPhysics';

const baseline = computeVehicleSteeringEffects({
  elapsed: 2, speed: 20, tyreInstability: 0, steeringAssist: false,
  wheelSteeringPull: 0, wobbleTimer: 0, wobbleScale: 1,
  steeringDamaged: false, steeringDamagePull: 0,
});
assert.equal(baseline.speedFactor, 1);
assert.equal(baseline.tyreFailureYaw, 0);
assert.equal(baseline.wheelFailureYaw, 0);
assert.equal(baseline.wobbleYaw, 0);
assert.equal(baseline.damagePull, 0);

const damaged = computeVehicleSteeringEffects({
  elapsed: 1.25, speed: 18, tyreInstability: 0.7, steeringAssist: true,
  wheelSteeringPull: 0.12, wobbleTimer: 0.5, wobbleScale: 0.35,
  steeringDamaged: true, steeringDamagePull: 0.2,
});
assert.ok(Number.isFinite(damaged.wobbleYaw));
assert.ok(damaged.tyreFailureYaw !== 0);
assert.ok(damaged.wheelFailureYaw !== 0);
assert.ok(damaged.damagePull > 0);
assert.ok(Math.abs(damaged.damagePull - 0.07) < 1e-12);

const stationary = computeVehicleSteeringEffects({
  elapsed: 1, speed: 0, tyreInstability: 1, steeringAssist: false,
  wheelSteeringPull: 0.2, wobbleTimer: 0, wobbleScale: 1,
  steeringDamaged: true, steeringDamagePull: 0.5,
});
assert.equal(stationary.speedFactor, 0);
assert.equal(stationary.wheelFailureYaw, 0);
assert.equal(stationary.damagePull, 0);

console.log('ZERO40 vehicle handling physics checks passed.');
