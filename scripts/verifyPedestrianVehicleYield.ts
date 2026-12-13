import assert from 'node:assert/strict';
import { getPedestrianApproachSpeedLimit } from '../src/game/trafficSimulation';

const vehicle = { x: 0, z: 0, heading: 0, speed: 12 };
const ahead = { x: 0, z: -10, active: true };
const limit = getPedestrianApproachSpeedLimit(vehicle, [ahead], 1.0, 2.0, 12);
assert.ok(limit > 8 && limit < 9, 'traffic progressively brakes for a pedestrian directly ahead');
assert.equal(
  getPedestrianApproachSpeedLimit(vehicle, [{ x: 2.2, z: -10, active: true }], 1.0, 2.0, 12),
  12,
  'pedestrians outside the vehicle corridor do not cause unnecessary braking',
);
assert.equal(
  getPedestrianApproachSpeedLimit(vehicle, [{ x: 0, z: 10, active: true }], 1.0, 2.0, 12),
  12,
  'pedestrians behind the vehicle do not affect its speed',
);
assert.equal(
  getPedestrianApproachSpeedLimit(vehicle, [{ x: 0, z: -4, active: false }], 1.0, 2.0, 12),
  12,
  'inactive pedestrian slots do not trigger braking',
);
assert.equal(
  getPedestrianApproachSpeedLimit(vehicle, [{ x: 0, z: -2.5, active: true }], 1.0, 2.0, 12),
  0,
  'traffic stops when a pedestrian is already inside the stopping envelope',
);

console.log('ZERO40 predictive pedestrian braking checks passed.');
