import assert from 'node:assert/strict';
import { createVehicleStabilityState, stepVehicleStability } from '../src/game/vehicleStabilityPhysics';

const wheels = { frontLeft: 100, frontRight: 100, rearLeft: 100, rearRight: 100 };
const state = createVehicleStabilityState();
const steady = stepVehicleStability(state, {
  dt: 1 / 60, speedMs: 12, yawRateRadPerSec: 0.01, grip: 1,
  suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: false,
});
assert.equal(steady.rolloverPhase, 'stable');
assert.ok(steady.rollAngleRad > 0);
assert.ok(steady.wheelLoads.frontLeft + steady.wheelLoads.frontRight +
  steady.wheelLoads.rearLeft + steady.wheelLoads.rearRight > 0.999);

const damaged = stepVehicleStability(createVehicleStabilityState(), {
  dt: 1 / 30, speedMs: 24, yawRateRadPerSec: 0.12, grip: 1.1,
  suspensionHealthPct: 10, wheelIntegrity: { ...wheels, frontLeft: 0, rearLeft: 0 }, airborne: false,
});
assert.ok(damaged.rolloverProgress > 0);
assert.ok(damaged.wheelLift || damaged.rolloverPhase === 'rolling' || damaged.rolloverPhase === 'on-side');

const airborneState = createVehicleStabilityState();
airborneState.rollAngleRad = 0.4;
const airborne = stepVehicleStability(airborneState, {
  dt: 1 / 60, speedMs: 30, yawRateRadPerSec: 0.4, grip: 1,
  suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: true,
});
assert.equal(airborne.rollAngleRad, 0.4);
assert.equal(airborne.lateralAccelerationMs2, 0);

const rolloverState = createVehicleStabilityState();
let rollover = stepVehicleStability(rolloverState, {
  dt: 1 / 30, speedMs: 32, yawRateRadPerSec: 0.7, grip: 1.25,
  suspensionHealthPct: 0, wheelIntegrity: wheels, airborne: false,
});
for (let i = 0; i < 90 && rollover.rolloverPhase !== 'on-side'; i++) {
  rollover = stepVehicleStability(rolloverState, {
    dt: 1 / 30, speedMs: 32, yawRateRadPerSec: 0.7, grip: 1.25,
    suspensionHealthPct: 0, wheelIntegrity: wheels, airborne: false,
  });
}
assert.equal(rollover.rolloverPhase, 'on-side');
assert.equal(rollover.canDrive, false);
assert.equal(rollover.tractionScale, 0);

console.log('ZERO40 vehicle stability checks passed.');
