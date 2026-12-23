import assert from 'node:assert/strict';
import {
  computeAckermannWheelAngles,
  computeSpeedSensitiveMaxSteerAngle,
  createVehicleTurningState,
  evaluateNormalizedTyreForce,
  getVehicleTurningSpec,
  stepVehicleTurning,
} from '../src/game/vehicleTurningPhysics';

// 1. Speed-sensitive steering lock narrows smoothly at motorway speeds
{
  const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
  const lowLock = computeSpeedSensitiveMaxSteerAngle(4, spec.maxSteerLockRad, false);
  const midLock = computeSpeedSensitiveMaxSteerAngle(20, spec.maxSteerLockRad, false);
  const highLock = computeSpeedSensitiveMaxSteerAngle(38, spec.maxSteerLockRad, false);
  const boostLock = computeSpeedSensitiveMaxSteerAngle(38, spec.maxSteerLockRad, true);
  assert.ok(lowLock > midLock && midLock > highLock, 'Max steering angle must decrease smoothly with speed');
  assert.ok(highLock > boostLock, 'Boosting must narrow steering lock slightly for stability');
}

// 2. Ackermann geometry: inner front wheel turns sharper than outer front wheel
{
  const leftTurn = computeAckermannWheelAngles(0.35, 2.68, 1.64);
  assert.ok(leftTurn.left > leftTurn.right && leftTurn.right > 0, 'Left turn: left (inner) wheel must steer sharper');
  const rightTurn = computeAckermannWheelAngles(-0.35, 2.68, 1.64);
  assert.ok(rightTurn.right < rightTurn.left && rightTurn.left < 0, 'Right turn: right (inner) wheel must steer sharper');
  assert.ok(Math.abs(leftTurn.left + rightTurn.right) < 1e-12, 'Ackermann geometry must be symmetric');
}

// 3. Tyre force curve saturates smoothly instead of growing infinitely
{
  const small = evaluateNormalizedTyreForce(0.05);
  const peak = evaluateNormalizedTyreForce(0.16);
  const over = evaluateNormalizedTyreForce(0.45);
  assert.ok(small > 0 && small < peak, 'Small slip builds lateral grip progressively');
  assert.ok(peak <= 1.01 && over <= 1.01, 'Tyre force must saturate smoothly');
  assert.ok(over > 0.7, 'Drifting retains controllable progressive grip');
}

// 4. Turning left builds progressive yaw rate and realistic outward lateral slip (positive vLat)
{
  const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
  const state = createVehicleTurningState();
  let vFwd = 22;
  let vLat = 0;
  let firstStepDelta = 0;
  let laterStepDelta = 0;
  let lastRes = null;
  for (let i = 0; i < 36; i++) {
    const res = stepVehicleTurning(state, {
      dt: 1 / 60,
      steerInput: 1,
      forwardSpeedMs: vFwd,
      lateralSpeedMs: vLat,
      longAccelMs2: 0,
      braking: false,
      boosting: false,
      accelInput: 1,
      surface: 'tarmac',
      rainSlip: 1,
      gripMult: 1,
      steerDisturbanceYawRadPerSec: 0,
      steeringAssist: false,
      airborne: false,
      spec,
    });
    vFwd = res.nextForwardSpeedMs;
    vLat = res.nextLateralSpeedMs;
    if (i === 0) firstStepDelta = res.nextHeadingDeltaRad;
    if (i === 24) laterStepDelta = res.nextHeadingDeltaRad;
    lastRes = res;
  }
  assert.ok(firstStepDelta > 0 && laterStepDelta > firstStepDelta * 3, 'Yaw rate must build progressively (no instant snap turn)');
  assert.ok(vLat > 0.1, 'Hard left turn at speed must generate realistic rightward slip velocity');
  assert.ok(vLat <= vFwd * 0.21, 'normal tarmac cornering must not develop excessive sideways velocity');
  assert.ok(Math.abs(lastRes!.yawRateRadPerSec) <= 0.8, 'high-speed yaw rate must remain bounded by available tyre grip');
  assert.ok(lastRes && lastRes.lateralG > 0.25 && lastRes.lateralG < 1.7, 'Lateral G stays in realistic envelope');
}

// 5. Reverse turning swings nose opposite to forward turning
{
  const spec = getVehicleTurningSpec({ carId: 'car_sedan' });
  const state = createVehicleTurningState();
  let res = null;
  for (let i = 0; i < 20; i++) {
    res = stepVehicleTurning(state, {
      dt: 1 / 60,
      steerInput: 1, // steering wheel LEFT
      forwardSpeedMs: -6,
      lateralSpeedMs: 0,
      longAccelMs2: 0,
      braking: false,
      boosting: false,
      accelInput: -1,
      surface: 'tarmac',
      rainSlip: 1,
      gripMult: 1,
      steerDisturbanceYawRadPerSec: 0,
      steeringAssist: false,
      airborne: false,
      spec,
    });
  }
  assert.ok(res && res.nextHeadingDeltaRad < 0, 'Turning left while reversing must yaw nose right (negative heading delta)');
}

// 6. High-speed steering produces calmer yaw rate than low/urban cornering; heavy truck turns wider than coupe
{
  const runTurn = (speedMs: number, carId?: string, isTruck = false) => {
    const spec = getVehicleTurningSpec({ carId, isTruck });
    const state = createVehicleTurningState();
    let heading = 0;
    let vFwd = speedMs;
    let vLat = 0;
    for (let i = 0; i < 30; i++) {
      const res = stepVehicleTurning(state, {
        dt: 1 / 60,
        steerInput: 0.9,
        forwardSpeedMs: vFwd,
        lateralSpeedMs: vLat,
        longAccelMs2: 0,
        braking: false,
        boosting: false,
        accelInput: 1,
        surface: 'tarmac',
        rainSlip: 1,
        gripMult: 1,
        steerDisturbanceYawRadPerSec: 0,
        steeringAssist: false,
        airborne: false,
        spec,
      });
      heading += res.nextHeadingDeltaRad;
      vFwd = res.nextForwardSpeedMs;
      vLat = res.nextLateralSpeedMs;
    }
    return heading;
  };
  const urban = runTurn(10, 'car_gt3');
  const highway = runTurn(36, 'car_gt3');
  const truckTurn = runTurn(10, 'car_truck', true);
  assert.ok(urban > highway, 'Highway steering must be calmer and more stable than urban steering');
  assert.ok(urban > truckTurn, 'Heavy truck must turn wider/slower than rally coupe');
}

// 7. Releasing steering smoothly self-centers the front wheels back toward zero
{
  const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
  const state = createVehicleTurningState();
  state.steerAngleRad = 0.3;
  state.yawRateRadPerSec = 0.6;
  let lastSteer = state.steerAngleRad;
  for (let i = 0; i < 45; i++) {
    const res = stepVehicleTurning(state, {
      dt: 1 / 60,
      steerInput: 0,
      forwardSpeedMs: 18,
      lateralSpeedMs: 0.2,
      longAccelMs2: 0,
      braking: false,
      boosting: false,
      accelInput: 0,
      surface: 'tarmac',
      rainSlip: 1,
      gripMult: 1,
      steerDisturbanceYawRadPerSec: 0,
      steeringAssist: false,
      airborne: false,
      spec,
    });
    lastSteer = res.steerAngleRad;
  }
  assert.ok(Math.abs(lastSteer) < 0.02, 'Caster self-centering must return front wheels smoothly to straight');
}

// 8. Releasing the steering lets existing yaw inertia settle progressively rather than snap to zero.
{
  const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
  const state = createVehicleTurningState();
  state.yawRateRadPerSec = 0.55;
  const released = stepVehicleTurning(state, {
    dt: 1 / 60, steerInput: 0, forwardSpeedMs: 18, lateralSpeedMs: 0.2,
    longAccelMs2: 0, braking: false, boosting: false, accelInput: 0,
    surface: 'tarmac', rainSlip: 1, gripMult: 1,
    steerDisturbanceYawRadPerSec: 0, steeringAssist: false, airborne: false, spec,
  });
  assert.ok(released.yawRateRadPerSec < 0.55 && released.yawRateRadPerSec > 0.1,
    'yaw inertia must decay smoothly when the steering input is released');
}

// 9. Brake-turning / gravel induces more slide than clean dry tarmac cruising
{
  const runSlide = (surface: 'tarmac' | 'gravel', braking: boolean) => {
    const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
    const state = createVehicleTurningState();
    let vFwd = 26;
    let vLat = 0;
    let maxSlip = 0;
    for (let i = 0; i < 35; i++) {
      const res = stepVehicleTurning(state, {
        dt: 1 / 60,
        steerInput: 1,
        forwardSpeedMs: vFwd,
        lateralSpeedMs: vLat,
        longAccelMs2: braking ? -9 : 0,
        braking,
        boosting: false,
        accelInput: braking ? 0 : 1,
        surface,
        rainSlip: 1,
        gripMult: 1,
        steerDisturbanceYawRadPerSec: 0,
        steeringAssist: false,
        airborne: false,
        spec,
      });
      vFwd = res.nextForwardSpeedMs;
      vLat = res.nextLateralSpeedMs;
      maxSlip = Math.max(maxSlip, Math.abs(res.slipAngleRad));
    }
    return maxSlip;
  };
  assert.ok(runSlide('gravel', false) > runSlide('tarmac', false), 'Gravel must slide more than dry tarmac');
  assert.ok(runSlide('tarmac', true) > runSlide('tarmac', false), 'Hard braking turn must rotate rear with greater slip');
}

// 10. A sustained steering command must carve one continuous arc, not oscillate yaw.
{
  const spec = getVehicleTurningSpec({ carId: 'car_sedan' });
  const state = createVehicleTurningState();
  let speed = 16;
  let lateral = 0;
  let previousYaw = 0;
  let minimumYaw = Infinity;
  let maximumLateralRatio = 0;
  for (let i = 0; i < 300; i++) {
    const result = stepVehicleTurning(state, {
      dt: 1 / 60, steerInput: 0.55, forwardSpeedMs: speed,
      lateralSpeedMs: lateral, longAccelMs2: 0, braking: false,
      boosting: false, accelInput: 0.45, surface: 'tarmac', rainSlip: 1,
      gripMult: 1, steerDisturbanceYawRadPerSec: 0, steeringAssist: false,
      airborne: false, spec,
    });
    speed = result.nextForwardSpeedMs;
    lateral = result.nextLateralSpeedMs;
    minimumYaw = Math.min(minimumYaw, result.yawRateRadPerSec);
    maximumLateralRatio = Math.max(maximumLateralRatio, Math.abs(lateral) / Math.max(1, Math.abs(speed)));
    assert.ok(result.yawRateRadPerSec > 0,
      'constant left steering must not produce an opposite-direction yaw swing');
    assert.ok(result.nextHeadingDeltaRad > 0,
      'constant left steering must continuously advance heading in the left-turn direction');
    previousYaw = result.yawRateRadPerSec;
  }
  assert.ok(minimumYaw > 0, 'sustained left turn must retain positive yaw throughout the arc');
  assert.ok(maximumLateralRatio <= 0.121,
    'normal dry-tarmac cornering must not turn into pronounced sideways translation');
  void previousYaw;
}

// 11. Steering release must settle yaw to zero without a sign-changing rebound.
{
  const spec = getVehicleTurningSpec({ carId: 'car_sedan' });
  const state = createVehicleTurningState();
  state.yawRateRadPerSec = 0.45;
  let prior = state.yawRateRadPerSec;
  for (let i = 0; i < 120; i++) {
    const result = stepVehicleTurning(state, {
      dt: 1 / 60, steerInput: 0, forwardSpeedMs: 14,
      lateralSpeedMs: 0, longAccelMs2: 0, braking: false,
      boosting: false, accelInput: 0, surface: 'tarmac', rainSlip: 1,
      gripMult: 1, steerDisturbanceYawRadPerSec: 0, steeringAssist: false,
      airborne: false, spec,
    });
    assert.ok(result.yawRateRadPerSec >= -1e-6,
      'released steering must not rebound into an opposite turn');
    assert.ok(Math.abs(result.yawRateRadPerSec) <= Math.abs(prior) + 1e-6,
      'released steering yaw must decay monotonically');
    prior = result.yawRateRadPerSec;
  }
  assert.ok(Math.abs(prior) < 0.001, 'released steering yaw must settle close to zero');
}

console.log('ZERO40 realistic vehicle turning physics checks passed.');
