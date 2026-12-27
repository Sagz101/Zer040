import assert from 'node:assert/strict';
import {
  PURSUIT_TUNE,
  pursuitLateralGripFactor,
  pursuitLongitudinalRates,
  pursuitMaxSteerAngleRad,
  pursuitSpeedFovAddDeg,
  pursuitSurfaceGrip,
  pursuitTurningSpecForRole,
} from '../src/game/pursuitHandlingTune';
import {
  computeSpeedSensitiveMaxSteerAngle,
  getVehicleTurningSpec,
} from '../src/game/vehicleTurningPhysics';

// 1. Speed-sensitive lock narrows to ~32% at highway speed; boost stays steerable (~0.88)
{
  const lock = 0.57;
  const low = pursuitMaxSteerAngleRad(2, lock, false);
  const highway = pursuitMaxSteerAngleRad(45, lock, false);
  const boostHighway = pursuitMaxSteerAngleRad(45, lock, true);
  assert.ok(Math.abs(low - lock) < 1e-6, 'Low speed keeps full lock for alleys/U-turns');
  assert.ok(Math.abs(highway / lock - 0.32) < 0.01, `Highway lock ratio expected ~0.32, got ${highway / lock}`);
  assert.ok(
    Math.abs(boostHighway / highway - 0.88) < 0.01,
    `Boost lock scale expected ~0.88, got ${boostHighway / highway}`,
  );
  assert.equal(computeSpeedSensitiveMaxSteerAngle(35, lock, true), pursuitMaxSteerAngleRad(35, lock, true));
}

// 2. Lateral grip rises to peak near ~0.14 rad then tapers toward ~0.55
{
  const zero = pursuitLateralGripFactor(0);
  const mid = pursuitLateralGripFactor(0.06);
  const peak = pursuitLateralGripFactor(PURSUIT_TUNE.lateral.peakSlipRad);
  const past = pursuitLateralGripFactor(0.32);
  const deep = pursuitLateralGripFactor(0.95);
  assert.equal(zero, 0);
  assert.ok(mid > 0 && mid < peak, 'Grip rises smoothly toward peak slip');
  assert.ok(Math.abs(peak - 1.0) < 1e-6, 'Grip peaks at 1.0 at peakSlipRad');
  assert.ok(past < peak && past > 0.55, 'Past-peak slip falls visibly while staying readable');
  assert.ok(Math.abs(deep - 0.55) < 1e-6, 'Deep slip floors cleanly at 0.55');
}

// 3. Longitudinal rates match pursuit tuning targets
{
  const ground = pursuitLongitudinalRates({});
  const groundBoost = pursuitLongitudinalRates({ boosting: true });
  const truck = pursuitLongitudinalRates({ isTruck: true });
  const hover = pursuitLongitudinalRates({ isHover: true });
  assert.equal(ground.baseAccelMs2, 9.2);
  assert.equal(ground.launchTractionCapMs2, 12.5);
  assert.equal(ground.brakeDecelMs2, 14.2);
  assert.equal(ground.brakeTractionCapMs2, 12.8);
  assert.equal(ground.brakeBiteMult, 1.14);
  assert.equal(ground.engineBrakeMs2, 3.2);
  assert.ok(groundBoost.launchTractionCapMs2 > ground.launchTractionCapMs2, 'Boost lifts traction launch cap');
  assert.equal(groundBoost.baseAccelMs2, ground.baseAccelMs2, 'Base accel stays unscaled so callers never double-boost');
  assert.ok(truck.brakeDecelMs2 < ground.brakeDecelMs2, 'Truck brakes slower than pursuit coupe');
  assert.ok(hover.baseAccelMs2 > ground.baseAccelMs2, 'Hover accelerates faster than ground car');
}

// 4. Role grip hierarchy: truck < driver < directorate < police
{
  const driver = pursuitTurningSpecForRole('driver');
  const police = pursuitTurningSpecForRole('police');
  const directorate = pursuitTurningSpecForRole('directorate');
  const truck = pursuitTurningSpecForRole('truck');
  assert.equal(driver.baseGripG, 1.05);
  assert.equal(directorate.baseGripG, 1.08);
  assert.equal(police.baseGripG, 1.12);
  assert.equal(truck.baseGripG, 0.84);
  assert.equal(getVehicleTurningSpec({ role: 'driver' }).baseGripG, 1.05);
  assert.equal(getVehicleTurningSpec({ role: 'police' }).baseGripG, 1.12);
  assert.equal(getVehicleTurningSpec({ role: 'directorate' }).baseGripG, 1.08);
  assert.equal(getVehicleTurningSpec({ isTruck: true }).baseGripG, 0.84);
}

// 5. Surfaces and speed FOV
{
  assert.ok(pursuitSurfaceGrip('tarmac', false) > pursuitSurfaceGrip('tarmac', true));
  assert.ok(pursuitSurfaceGrip('tarmac', true) > pursuitSurfaceGrip('gravel', true));
  assert.ok(pursuitSurfaceGrip('gravel', false) > pursuitSurfaceGrip('gravel', true));
  assert.equal(pursuitSpeedFovAddDeg(5), 0);
  assert.ok(pursuitSpeedFovAddDeg(30) > 0 && pursuitSpeedFovAddDeg(30) < pursuitSpeedFovAddDeg(45));
  assert.equal(pursuitSpeedFovAddDeg(80), pursuitSpeedFovAddDeg(45));
}

console.log('ZERO40 pursuit handling tune checks passed.');
