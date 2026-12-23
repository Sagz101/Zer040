import assert from 'node:assert/strict';
import { applyVehicleRolloverImpulse, computeRolloverImpactDamage, createVehicleStabilityState, stepVehicleStability } from '../src/game/vehicleStabilityPhysics';

const wheels = { frontLeft: 100, frontRight: 100, rearLeft: 100, rearRight: 100 };
const state = createVehicleStabilityState();
const steady = stepVehicleStability(state, {
  dt: 1 / 60, speedMs: 12, yawRateRadPerSec: 0.01, grip: 1,
  suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: false,
});
assert.equal(steady.rolloverPhase, 'stable');

function settledCornerRoll(isTruck: boolean): number {
  const cornerState = createVehicleStabilityState();
  let corner = stepVehicleStability(cornerState, {
    dt: 1 / 60, speedMs: 22, yawRateRadPerSec: 0.45, grip: 1.2,
    suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: false, isTruck,
  });
  for (let i = 0; i < 59; i++) {
    corner = stepVehicleStability(cornerState, {
      dt: 1 / 60, speedMs: 22, yawRateRadPerSec: 0.45, grip: 1.2,
      suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: false, isTruck,
    });
  }
  return Math.abs(corner.rollAngleRad);
}
const sedanCornerRoll = settledCornerRoll(false);
const truckCornerRoll = settledCornerRoll(true);
assert.ok(sedanCornerRoll < 0.20, 'normal passenger-car cornering must not swing the body through extreme roll angles');
assert.ok(truckCornerRoll < 0.27, 'truck body roll must remain controlled under normal cornering');
assert.ok(truckCornerRoll > sedanCornerRoll, 'higher-centre-of-gravity trucks should retain slightly greater body roll');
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
assert.ok(Math.abs(rollover.rollAngleRad) >= 1.47 && Math.abs(rollover.rollAngleRad) <= 1.48,
  'an overturned vehicle should settle close to a true side-resting pose');


const impactState = createVehicleStabilityState();
assert.equal(applyVehicleRolloverImpulse(impactState, 24, 0.05), 0,
  'a near-frontal impact must not add meaningful roll impulse');
const sideImpulse = applyVehicleRolloverImpulse(impactState, 24, 0.9);
assert.ok(sideImpulse > 1.5, 'a high-energy side impact should add roll angular velocity');
assert.equal(impactState.rolloverPhase, 'rolling',
  'a sufficiently strong side impact should enter the rolling phase');
assert.ok(impactState.rollRateRadPerSec > 1.5);
const cappedImpulse = applyVehicleRolloverImpulse(impactState, 120, 1);
assert.ok(cappedImpulse <= 4.2, 'impact roll impulse must be bounded');
const oppositeImpactState = createVehicleStabilityState();
applyVehicleRolloverImpulse(oppositeImpactState, 24, -0.9);
const oppositeStep = stepVehicleStability(oppositeImpactState, {
  dt: 1 / 60, speedMs: 18, yawRateRadPerSec: 0, grip: 1,
  suspensionHealthPct: 100, wheelIntegrity: wheels, airborne: false,
});
assert.ok(oppositeStep.rollAngleRad < 0,
  'the rollover integration must preserve the sign of an impact-driven roll impulse');

const settledState = createVehicleStabilityState();
settledState.rolloverPhase = 'on-side';
assert.equal(applyVehicleRolloverImpulse(settledState, 40, 1), 0,
  'an already overturned vehicle must not accumulate additional roll impulse');

console.log('ZERO40 vehicle stability checks passed.');

assert.equal(computeRolloverImpactDamage(8), 0, 'low-energy impacts must not create rollover damage');
assert.ok(computeRolloverImpactDamage(24) > 20, 'a high-energy rollover should damage vehicle components');
assert.equal(computeRolloverImpactDamage(200), 42, 'rollover damage severity must be capped');
