import assert from 'node:assert/strict';
import {
  createVehiclePowertrainState,
  createVehicleSuspensionState,
  evaluateTorqueCurve,
  stepVehiclePowertrain,
  stepVehicleSuspension,
} from '../src/game/vehiclePowertrainPhysics';
import {
  createVehicleTurningState,
  getVehicleTurningSpec,
  stepVehicleTurning,
} from '../src/game/vehicleTurningPhysics';

// 1. Torque curve peaks in low/mid band and tapers smoothly near top speed
{
  const launch = evaluateTorqueCurve(0.0);
  const mid = evaluateTorqueCurve(0.32);
  const top = evaluateTorqueCurve(0.95);
  assert.ok(mid > launch, 'Mid-RPM torque band must pull harder than idle launch');
  assert.ok(mid > top && top > 0.25, 'High-speed power must taper gracefully rather than slamming flat');
}

// 2. Throttle inertia: first frame delivers less accel than settled full throttle
{
  const state = createVehiclePowertrainState();
  const base = {
    dt: 1 / 60,
    braking: false,
    accelInput: 1,
    maxSpeed: 40,
    baseAccelMs2: 11.4,
    gradeDrag: 0,
    surfaceGripMult: 1,
    brakePowerMult: 1,
    engineHealthMult: 1,
    wheelBrakingStability: 1,
    boosting: false,
    isTruck: false,
    isHover: false,
    reverseLimit: -10,
    airborne: false,
  };
  const step1 = stepVehiclePowertrain(state, { ...base, speed: 6 });
  let stepN = step1;
  for (let i = 0; i < 20; i++) {
    stepN = stepVehiclePowertrain(state, { ...base, speed: 6 });
  }
  assert.ok(step1.throttleFiltered < 0.25 && stepN.throttleFiltered > 0.9, 'Throttle must ramp smoothly instead of snapping instantly');
  assert.ok(stepN.longAccelMs2 > step1.longAccelMs2, 'Acceleration must build naturally as throttle opens');
}

// 3. Braking distance: wet/gravel and high speed take significantly longer to stop
{
  const measureStoppingDistance = (startSpeed: number, surfaceGripMult: number, brakePowerMult = 1) => {
    const state = createVehiclePowertrainState();
    let speed = startSpeed;
    let dist = 0;
    let sawAbs = false;
    let sawLock = false;
    for (let i = 0; i < 900 && speed > 0.05; i++) {
      const res = stepVehiclePowertrain(state, {
        speed,
        dt: 1 / 60,
        braking: true,
        accelInput: 0,
        maxSpeed: 40,
        baseAccelMs2: 11.4,
        gradeDrag: 0,
        surfaceGripMult,
        brakePowerMult,
        engineHealthMult: 1,
        wheelBrakingStability: 1,
        boosting: false,
        isTruck: false,
        isHover: false,
        reverseLimit: -10,
        airborne: false,
      });
      speed = res.speed;
      dist += speed * (1 / 60);
      if (res.absActive) sawAbs = true;
      if (res.brakeLocked) sawLock = true;
    }
    return { dist, sawAbs, sawLock };
  };

  const dryUrban = measureStoppingDistance(15, 1.0);
  const dryFast = measureStoppingDistance(36, 1.0);
  const wetFast = measureStoppingDistance(36, 0.72);
  const damagedBrakes = measureStoppingDistance(30, 1.0, 0.5);
  const healthyBrakes = measureStoppingDistance(30, 1.0, 1.0);

  assert.ok(dryFast.dist > dryUrban.dist * 3.5, 'High-speed braking distance must grow dramatically with speed');
  assert.ok(wetFast.dist > dryFast.dist * 1.25, 'Wet/gravel surface must noticeably lengthen braking distance');
  assert.ok(damagedBrakes.dist > healthyBrakes.dist * 1.3, 'Damaged brakes must noticeably lengthen stopping distance');
  assert.ok(wetFast.sawAbs && wetFast.sawLock, 'Hard braking on low-grip surface must engage ABS/lock modulation');
}

// 4. Engine damage slows acceleration measurably while keeping the car drivable
{
  const measureTimeTo20 = (engineHealthMult: number) => {
    const state = createVehiclePowertrainState();
    let speed = 0;
    let ticks = 0;
    while (speed < 20 && ticks < 1000) {
      const res = stepVehiclePowertrain(state, {
        speed,
        dt: 1 / 60,
        braking: false,
        accelInput: 1,
        maxSpeed: 38,
        baseAccelMs2: 11.4,
        gradeDrag: 0,
        surfaceGripMult: 1,
        brakePowerMult: 1,
        engineHealthMult,
        wheelBrakingStability: 1,
        boosting: false,
        isTruck: false,
        isHover: false,
        reverseLimit: -10,
        airborne: false,
      });
      speed = res.speed;
      ticks++;
    }
    return ticks / 60;
  };
  assert.ok(measureTimeTo20(0.6) > measureTimeTo20(1.0) * 1.4, 'Damaged engine must accelerate noticeably slower');
}

// 5. Critically-damped suspension settles cleanly after a bump (no rubber-band bounce)
{
  const state = createVehicleSuspensionState();
  stepVehicleSuspension(state, {
    dt: 1 / 60, groundY: 0, targetPitchRad: 0, suspensionHealthPct: 100, airborne: false, speedAbsMs: 18, isTruck: false,
  });
  // Hit a sharp bump / curb
  let maxHeave = 0;
  stepVehicleSuspension(state, {
    dt: 1 / 60, groundY: 0.35, targetPitchRad: -0.05, suspensionHealthPct: 100, airborne: false, speedAbsMs: 18, isTruck: false,
  });
  for (let i = 0; i < 120; i++) {
    const res = stepVehicleSuspension(state, {
      dt: 1 / 60, groundY: 0.35, targetPitchRad: 0, suspensionHealthPct: 100, airborne: false, speedAbsMs: 18, isTruck: false,
    });
    maxHeave = Math.max(maxHeave, Math.abs(res.heaveOffsetM));
  }
  assert.ok(maxHeave > 0.005, 'Suspension must visibly react to road bumps');
  assert.ok(Math.abs(state.heaveM) < 0.003 && Math.abs(state.pitchRad) < 0.005, 'Suspension must settle smoothly without lingering bounce');
}

// 6. Lift-off oversteer produces tighter corner rotation than staying on throttle at mid-high speed
{
  const runCorner = (liftOff: boolean) => {
    const spec = getVehicleTurningSpec({ carId: 'car_gt3' });
    const state = createVehicleTurningState();
    state.prevAccelInput = 1.0;
    let heading = 0;
    let vFwd = 26;
    let vLat = 0;
    for (let i = 0; i < 28; i++) {
      const res = stepVehicleTurning(state, {
        dt: 1 / 60,
        steerInput: 0.9,
        forwardSpeedMs: vFwd,
        lateralSpeedMs: vLat,
        longAccelMs2: liftOff ? -2.2 : 1.0,
        braking: false,
        boosting: false,
        accelInput: liftOff ? 0 : 1,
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
  assert.ok(runCorner(true) > runCorner(false), 'Lifting off mid-corner must rotate the nose tighter than full-throttle entry');
}

console.log('ZERO40 powertrain, ABS braking, suspension & lift-off oversteer checks passed.');
