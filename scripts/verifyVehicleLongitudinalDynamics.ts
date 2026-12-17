import assert from 'node:assert/strict';
import { integrateVehicleLongitudinalSpeed } from '../src/game/vehicleLongitudinalDynamics';

const base = {
  speed: 10, dt: 1 / 60, braking: false, accelInput: 0,
  maxSpeed: 30, accelRate: 18, gradeDrag: 2, brakeRate: 7,
  reverseLimit: -10, reverseAccel: 12, engineBrakeRate: 25, coastDamping: 1.8,
};
const acceleration = integrateVehicleLongitudinalSpeed({ ...base, accelInput: 1 });
assert.equal(acceleration.mode, 'accelerate');
assert.ok(Math.abs(acceleration.speed - (10 + 16 / 60)) < 1e-12);

const capped = integrateVehicleLongitudinalSpeed({ ...base, speed: 29.9, accelInput: 1 });
assert.equal(capped.speed, 30);

const brake = integrateVehicleLongitudinalSpeed({ ...base, braking: true, accelInput: 1 });
assert.equal(brake.mode, 'brake');
assert.ok(brake.speed < 10 && brake.speed > 0);

const engineBrake = integrateVehicleLongitudinalSpeed({ ...base, speed: 10, accelInput: -1 });
assert.equal(engineBrake.mode, 'engine-brake');
assert.ok(Math.abs(engineBrake.speed - (10 - 25 / 60)) < 1e-12);

const reverse = integrateVehicleLongitudinalSpeed({ ...base, speed: 0, accelInput: -1 });
assert.equal(reverse.mode, 'reverse');
assert.ok(Math.abs(reverse.speed + 0.2) < 1e-12);

const reverseCap = integrateVehicleLongitudinalSpeed({ ...base, speed: -9.9, accelInput: -1 });
assert.equal(reverseCap.speed, -10);

const coast = integrateVehicleLongitudinalSpeed({ ...base, speed: 10 });
assert.equal(coast.mode, 'coast');
assert.ok(coast.speed < 10 && coast.speed > 0);

console.log('ZERO40 longitudinal vehicle dynamics checks passed.');
