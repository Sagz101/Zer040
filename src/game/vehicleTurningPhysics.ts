/**
 * Realistic planar vehicle turning, steering geometry, tire slip & weight-transfer model.
 *
 * Coordinate convention (matches vehiclePlanarMotion.ts & Three.js right-handed +Y up):
 *   forward = (-sin(heading), -cos(heading))
 *   right   = ( cos(heading), -sin(heading))
 *   +heading / +yawRate turns LEFT; +lateralSpeed slides RIGHT.
 *   d(right)/dh = +forward  =>  dv_lat/dt (rotating-frame centrifugal) = +v_fwd * yawRate
 *   d(forward)/dh = -right  =>  dv_fwd/dt (rotating-frame scrub)       = -v_lat * yawRate
 */

const GRAVITY = 9.81;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

export interface VehicleTurningState {
  /** Current smoothed front-wheel steering angle in radians (+LEFT, -RIGHT). */
  steerAngleRad: number;
  /** Current vehicle body yaw angular velocity in rad/s (+LEFT, -RIGHT). */
  yawRateRadPerSec: number;
  /** Filtered longitudinal acceleration in m/s² (+accel, -brake) for weight transfer. */
  longAccelMs2: number;
  /** Previous step slip angle in radians (diagnostic / audio / HUD). */
  slipAngleRad: number;
  /** Previous step throttle input [-1..1] for lift-off oversteer detection. */
  prevAccelInput: number;
}

export function createVehicleTurningState(): VehicleTurningState {
  return {
    steerAngleRad: 0,
    yawRateRadPerSec: 0,
    longAccelMs2: 0,
    slipAngleRad: 0,
    prevAccelInput: 0,
  };
}

export function resetVehicleTurningState(state: VehicleTurningState): void {
  state.steerAngleRad = 0;
  state.yawRateRadPerSec = 0;
  state.longAccelMs2 = 0;
  state.slipAngleRad = 0;
  state.prevAccelInput = 0;
}

export interface VehicleTurningSpec {
  /** Distance between front and rear axles in meters. */
  wheelbaseM: number;
  /** Left-to-right tyre contact patch spacing in meters. */
  trackWidthM: number;
  /** Front axle distance from center of gravity (ratio 0.42–0.58). */
  frontWeightBias: number;
  /** Full low-speed front-wheel steering lock in radians. */
  maxSteerLockRad: number;
  /** Cornering stiffness factor (higher = crisper turn-in). */
  corneringStiffness: number;
  /** Yaw inertia damping factor (higher = heavier, calmer turn-in/settle). */
  yawInertiaFactor: number;
  /** Peak lateral friction coefficient on dry tarmac (in g). */
  baseGripG: number;
}

export function getVehicleTurningSpec(opts: {
  carId?: string;
  isTruck?: boolean;
  isHover?: boolean;
  role?: 'driver' | 'police' | 'directorate';
}): VehicleTurningSpec {
  if (opts.isHover) {
    return {
      wheelbaseM: 2.35,
      trackWidthM: 0.9,
      frontWeightBias: 0.52,
      maxSteerLockRad: 0.58,
      corneringStiffness: 1.28,
      yawInertiaFactor: 0.78,
      baseGripG: 1.32,
    };
  }
  if (opts.isTruck || opts.carId === 'car_truck' || opts.carId === 'car_bus') {
    return {
      wheelbaseM: opts.carId === 'car_bus' ? 4.4 : 3.85,
      trackWidthM: 2.04,
      frontWeightBias: 0.46,
      maxSteerLockRad: 0.5, // ~28.6°
      corneringStiffness: 0.82,
      yawInertiaFactor: 1.75,
      baseGripG: 0.84,
    };
  }
  if (opts.role === 'police' || opts.carId === 'car_pickup' || opts.carId === 'car_scout_4x4' || opts.carId === 'car_ranger_4x4') {
    return {
      wheelbaseM: 2.95,
      trackWidthM: 1.72,
      frontWeightBias: 0.53,
      maxSteerLockRad: 0.54, // ~30.9°
      corneringStiffness: 0.96,
      yawInertiaFactor: 1.22,
      baseGripG: 1.0,
    };
  }
  if (opts.carId === 'car_suv') {
    return {
      wheelbaseM: 2.88,
      trackWidthM: 1.7,
      frontWeightBias: 0.52,
      maxSteerLockRad: 0.53,
      corneringStiffness: 0.94,
      yawInertiaFactor: 1.28,
      baseGripG: 0.98,
    };
  }
  if (opts.carId === 'car_muscle') {
    return {
      wheelbaseM: 2.74,
      trackWidthM: 1.66,
      frontWeightBias: 0.54,
      maxSteerLockRad: 0.55,
      corneringStiffness: 1.06,
      yawInertiaFactor: 1.08,
      baseGripG: 1.04,
    };
  }
  if (opts.carId === 'car_hatchback') {
    return {
      wheelbaseM: 2.58,
      trackWidthM: 1.56,
      frontWeightBias: 0.58,
      maxSteerLockRad: 0.58, // ~33.2°
      corneringStiffness: 1.08,
      yawInertiaFactor: 0.92,
      baseGripG: 1.02,
    };
  }
  if (opts.role === 'directorate' || opts.carId === 'car_sedan' || opts.carId === 'car_taxi') {
    return {
      wheelbaseM: 2.8,
      trackWidthM: 1.62,
      frontWeightBias: 0.54,
      maxSteerLockRad: 0.55,
      corneringStiffness: 1.02,
      yawInertiaFactor: 1.05,
      baseGripG: 1.03,
    };
  }
  // Rally/GT coupe default (Tadala's LL 402 MW)
  return {
    wheelbaseM: 2.68,
    trackWidthM: 1.64,
    frontWeightBias: 0.51,
    maxSteerLockRad: 0.57, // ~32.7°
    corneringStiffness: 1.18,
    yawInertiaFactor: 0.96,
    baseGripG: 1.14,
  };
}

/**
 * Computes progressive speed-sensitive maximum front-wheel steering angle (in radians).
 * At parking/urban crawl the car gets full ~32° lock for crisp U-turns.
 * At motorway speeds the lock narrows smoothly so inputs feel planted and calm.
 */
export function computeSpeedSensitiveMaxSteerAngle(
  speedAbsMs: number,
  maxSteerLockRad: number,
  boosting = false,
): number {
  const v = Math.max(0, Number.isFinite(speedAbsMs) ? speedAbsMs : 0);
  // Smooth falloff from full lock (~32 deg) at 0-3 m/s down to ~22% (~7 deg) at 42+ m/s (~150 km/h)
  const highSpeedRatio = clamp((v - 3) / 38, 0, 1);
  const lockScale = 1 - 0.74 * Math.pow(highSpeedRatio, 0.9);
  const boostScale = boosting ? 0.78 : 1.0;
  return maxSteerLockRad * Math.max(0.18, lockScale) * boostScale;
}

/**
 * True Ackermann steering geometry for front left & right wheels.
 * The inside wheel turns sharper than the outside wheel so both trace circles
 * sharing the same instantaneous center of rotation around the rear axle.
 */
export function computeAckermannWheelAngles(
  centerSteerAngleRad: number,
  wheelbaseM: number,
  trackWidthM: number,
): { left: number; right: number } {
  const absDelta = Math.abs(centerSteerAngleRad);
  if (absDelta < 1e-4) return { left: 0, right: 0 };

  const sign = Math.sign(centerSteerAngleRad);
  const L = Math.max(1.2, wheelbaseM);
  const halfTrack = Math.max(0.25, trackWidthM * 0.5);
  const turnRadius = L / Math.tan(Math.min(1.05, absDelta));

  const innerDenom = Math.max(0.45, turnRadius - halfTrack);
  const outerDenom = turnRadius + halfTrack;
  const inner = Math.atan(L / innerDenom) * sign;
  const outer = Math.atan(L / outerDenom) * sign;

  // Positive steer angle = LEFT turn => left wheel is inner, right wheel is outer
  return sign > 0 ? { left: inner, right: outer } : { left: outer, right: inner };
}

/**
 * Smooth Pacejka-inspired lateral tyre force curve (normalized to peak 1.0 at peakSlipRad).
 * Linear responsiveness for small slip angles, gentle progressive drop-off past peak for
 * controllable, satisfying cornering slides instead of instant snap spinouts.
 */
export function evaluateNormalizedTyreForce(slipAngleRad: number, peakSlipRad = 0.165): number {
  const absSlip = Math.abs(slipAngleRad);
  if (absSlip < 1e-6) return 0;
  const ratio = absSlip / Math.max(0.05, peakSlipRad);
  // Smooth magic-like curve: peaks cleanly at 1.0 around ratio=1, settles around ~0.78 when drifting
  const x = ratio * 1.45;
  const mag = Math.sin(1.42 * Math.atan(x));
  // Subtle post-peak drop-off so drifting requires slight throttle/counter-steer modulation
  const falloff = ratio > 1 ? Math.max(0.76, 1 - (ratio - 1) * 0.085) : 1;
  return Math.sign(slipAngleRad) * mag * falloff;
}

export interface VehicleTurningStepInput {
  dt: number;
  steerInput: number; // -1 (RIGHT) .. +1 (LEFT)
  forwardSpeedMs: number;
  lateralSpeedMs: number;
  longAccelMs2: number;
  braking: boolean;
  boosting: boolean;
  accelInput: number;
  surface: 'tarmac' | 'gravel';
  rainSlip: number; // 1.0 dry .. ~0.74 heavy rain
  gripMult: number; // combined car/upgrade/damage/wheel grip
  steerDisturbanceYawRadPerSec: number; // wobble + damage pull + crosswind
  steeringAssist: boolean;
  airborne: boolean;
  spec: VehicleTurningSpec;
}

export interface VehicleTurningStepResult {
  nextHeadingDeltaRad: number;
  nextForwardSpeedMs: number;
  nextLateralSpeedMs: number;
  yawRateRadPerSec: number;
  steerAngleRad: number;
  normalizedSteer: number; // -1..+1 relative to maxSteerLockRad (for steering wheel UI)
  frontWheelLeftAngleRad: number;
  frontWheelRightAngleRad: number;
  slipAngleRad: number;
  lateralG: number;
  weightTransferLong: number; // +forward (braking), -rearward (accel)
  isSliding: boolean;
  slideIntensity: number; // 0..1 for skid marks, smoke & tire audio
}

/**
 * Advances vehicle steering rack, yaw inertia, bicycle-model turning, tyre lateral forces,
 * longitudinal weight transfer, and natural cornering speed scrub for one fixed simulation step.
 */
export function stepVehicleTurning(
  state: VehicleTurningState,
  input: VehicleTurningStepInput,
): VehicleTurningStepResult {
  const dt = clamp(input.dt, 0, 0.08);
  const spec = input.spec;
  const speed = Number.isFinite(input.forwardSpeedMs) ? input.forwardSpeedMs : 0;
  const speedAbs = Math.abs(speed);
  let vLat = Number.isFinite(input.lateralSpeedMs) ? input.lateralSpeedMs : 0;
  let vFwd = speed;

  if (dt <= 0) {
    const wheels = computeAckermannWheelAngles(state.steerAngleRad, spec.wheelbaseM, spec.trackWidthM);
    return {
      nextHeadingDeltaRad: 0,
      nextForwardSpeedMs: vFwd,
      nextLateralSpeedMs: vLat,
      yawRateRadPerSec: state.yawRateRadPerSec,
      steerAngleRad: state.steerAngleRad,
      normalizedSteer: state.steerAngleRad / Math.max(0.05, spec.maxSteerLockRad),
      frontWheelLeftAngleRad: wheels.left,
      frontWheelRightAngleRad: wheels.right,
      slipAngleRad: state.slipAngleRad,
      lateralG: 0,
      weightTransferLong: 0,
      isSliding: false,
      slideIntensity: 0,
    };
  }

  // Smooth filtered longitudinal acceleration drives nose-dive / squat weight transfer
  const targetLongAccel = clamp(input.longAccelMs2, -16, 16);
  state.longAccelMs2 += (targetLongAccel - state.longAccelMs2) * (1 - Math.exp(-9 * dt));
  // Positive weightTransferLong = load shifted onto FRONT tyres (braking / lift-off)
  const weightTransferLong = clamp(-state.longAccelMs2 / (GRAVITY * 1.45), -0.45, 0.55);

  // 1. Speed-sensitive steering rack angle with caster self-centering
  const clampedInput = clamp(input.steerInput, -1, 1);
  const maxSteerAtSpeed = computeSpeedSensitiveMaxSteerAngle(speedAbs, spec.maxSteerLockRad, input.boosting);
  const targetSteerAngle = clampedInput * maxSteerAtSpeed;

  const isReturning = Math.abs(clampedInput) < Math.abs(state.steerAngleRad / Math.max(0.05, maxSteerAtSpeed));
  const isCounterSteering = clampedInput * state.steerAngleRad < -0.001;
  // Returning/counter-steering feels snappier than winding into lock (real caster torque)
  const rackRate = isCounterSteering ? 15.5 : isReturning ? 12.0 : 8.5 - Math.min(2.8, speedAbs * 0.06);
  state.steerAngleRad += (targetSteerAngle - state.steerAngleRad) * (1 - Math.exp(-Math.max(4.5, rackRate) * dt));

  const frontWheels = computeAckermannWheelAngles(state.steerAngleRad, spec.wheelbaseM, spec.trackWidthM);

  // Airborne: preserve angular/lateral momentum with negligible aerodynamic drag
  if (input.airborne) {
    state.yawRateRadPerSec *= Math.exp(-0.45 * dt);
    vLat *= Math.exp(-0.25 * dt);
    const slip = speedAbs > 1 ? Math.atan2(vLat, speedAbs) : 0;
    state.slipAngleRad = slip;
    return {
      nextHeadingDeltaRad: state.yawRateRadPerSec * dt,
      nextForwardSpeedMs: vFwd,
      nextLateralSpeedMs: vLat,
      yawRateRadPerSec: state.yawRateRadPerSec,
      steerAngleRad: state.steerAngleRad,
      normalizedSteer: clamp(state.steerAngleRad / Math.max(0.05, spec.maxSteerLockRad), -1, 1),
      frontWheelLeftAngleRad: frontWheels.left,
      frontWheelRightAngleRad: frontWheels.right,
      slipAngleRad: slip,
      lateralG: 0,
      weightTransferLong,
      isSliding: false,
      slideIntensity: 0,
    };
  }

  // 2. Effective surface friction & axle load split
  const rainFactor = clamp(input.rainSlip, 0.5, 1.05);
  const surfaceMu = input.surface === 'gravel' ? 0.72 : 1.0;
  const boostGripPenalty = input.boosting ? (input.surface === 'gravel' ? 0.68 : 0.82) : 1.0;
  const peakGripG = clamp(
    spec.baseGripG * surfaceMu * rainFactor * clamp(input.gripMult, 0.25, 1.45) * boostGripPenalty,
    0.26,
    1.55,
  );
  const maxLatAccel = peakGripG * GRAVITY;

  // Dynamic axle weight split (front bias + braking/lift-off transfer)
  const frontLoadFrac = clamp(spec.frontWeightBias + weightTransferLong * 0.22, 0.34, 0.74);
  const rearLoadFrac = 1 - frontLoadFrac;
  // Detect throttle lift-off mid-corner for mild, controllable lift-off oversteer
  const liftedOffMidCorner =
    speedAbs > 11 &&
    Math.abs(state.steerAngleRad) > 0.05 &&
    input.accelInput < 0.15 &&
    (state.prevAccelInput > 0.35 || state.longAccelMs2 < -1.2);
  // Handbrake/hard braking while steering unloads rear lateral grip so hairpins rotate cleanly
  const brakeTurn = input.braking && speedAbs > 7.5 && Math.abs(state.steerAngleRad) > 0.04;
  const rearGripScale = brakeTurn
    ? input.steeringAssist ? 0.74 : 0.56
    : liftedOffMidCorner
      ? input.steeringAssist ? 0.94 : 0.85
      : input.accelInput > 0.65 && input.surface === 'gravel' && speedAbs > 8
        ? 0.84 // gentle rally power-oversteer on loose dirt
        : 1.0;
  // Mild entry understeer when pushing into a fast corner on throttle without lifting/braking
  const overspeedEntry =
    speedAbs > 20 &&
    !input.braking &&
    input.accelInput > 0.5 &&
    Math.abs(state.steerAngleRad) > 0.09;
  const frontGripScale = brakeTurn ? 1.12 : overspeedEntry ? 0.91 : 1.0;
  state.prevAccelInput += (clamp(input.accelInput, -1, 1) - state.prevAccelInput) * (1 - Math.exp(-3.5 * dt));

  // 3. Kinematic bicycle target yaw rate (exact geometry at low speeds & reverse)
  const kinYawRate = (vFwd * Math.tan(state.steerAngleRad)) / Math.max(1.4, spec.wheelbaseM);

  // 4. Dynamic two-axle slip-angle model (blends smoothly in above 3 m/s)
  const L = Math.max(1.4, spec.wheelbaseM);
  const a = L * (1 - spec.frontWeightBias); // CG to front axle
  const b = L * spec.frontWeightBias;       // CG to rear axle
  const vDenom = Math.max(3.2, speedAbs);
  const dirSign = vFwd >= 0 ? 1 : -1;

  // Front & rear tyre slip angles in body frame
  // Note sign convention: +vLat slides RIGHT, +yawRate rotates LEFT
  // So lateral velocity at front axle = vLat - a*yawRate (turning left moves nose left = -right!)
  // Rear axle lateral velocity = vLat + b*yawRate
  const peakSlipRad = input.surface === 'gravel' ? 0.23 : 0.16;
  const alphaF =
    (Math.atan2(vLat - a * state.yawRateRadPerSec, vDenom) + state.steerAngleRad * dirSign) *
    spec.corneringStiffness;
  const alphaR =
    Math.atan2(vLat + b * state.yawRateRadPerSec, vDenom) * spec.corneringStiffness;

  // Tyre lateral forces (opposing slip velocity) — positive front force turns nose LEFT (+yawRate)
  const fFront = evaluateNormalizedTyreForce(alphaF, peakSlipRad) * maxLatAccel * frontLoadFrac * frontGripScale;
  const fRear = -evaluateNormalizedTyreForce(alphaR, peakSlipRad) * maxLatAccel * rearLoadFrac * rearGripScale;

  // Rotating-frame coupling: turning LEFT (+yawRate) with forward speed shifts inertial velocity RIGHT (+vLat)
  const centrifugalLatAccel = vFwd * state.yawRateRadPerSec;

  // Yaw torque from front vs rear tyre lateral forces (divided by normalized inertia proxy)
  const yawInertia = Math.max(0.55, spec.yawInertiaFactor * (L * L * 0.22));
  const yawAccelDynamic = (a * fFront + b * fRear) / yawInertia;

  // Blend smoothly from low-speed kinematic bicycle model (< 2.6 m/s) to full slip-angle dynamics (> 8.8 m/s)
  const dynBlend = clamp((speedAbs - 2.6) / 6.2, 0, 1);

  // Dynamic yaw rate update with active rotational damping for crisp, predictable turn-in & settle
  // A road car cannot sustain arbitrary yaw simply because the steering rack is at lock.
  // Limit rotation by available tyre acceleration and current speed (a_y = v * yawRate).
  const gripYawBound = (maxLatAccel / Math.max(4, speedAbs)) * 1.12;
  const requestedYaw = Math.max(Math.abs(kinYawRate), Math.abs(state.yawRateRadPerSec) * 0.92);
  const targetMaxYaw = Math.max(0.12, Math.min(requestedYaw * 1.12, gripYawBound));
  let omegaDyn = state.yawRateRadPerSec + yawAccelDynamic * dt;
  const rotDamp = input.steeringAssist ? 4.2 : 2.35;
  if (Math.abs(clampedInput) < 0.05 && Math.abs(vLat) < 1.2) {
    omegaDyn *= Math.exp(-rotDamp * 1.65 * dt);
  } else {
    omegaDyn *= Math.exp(-rotDamp * 0.28 * dt);
  }
  const yawRateLimit = Math.max(0.12, targetMaxYaw * 1.12);
  omegaDyn = clamp(omegaDyn, -yawRateLimit, yawRateLimit);

  // Assist gently curbs extreme runaway yaw spinout when rear steps out far
  if (input.steeringAssist && speedAbs > 8) {
    const assistCap = Math.min(yawRateLimit, (maxLatAccel / Math.max(5, speedAbs)) * 1.08);
    omegaDyn = clamp(omegaDyn, -assistCap, assistCap);
  }

  // Smooth kinematic yaw follow below 9 m/s (reverse & tight parking always feel rock-solid)
  const omegaKin = state.yawRateRadPerSec + (kinYawRate - state.yawRateRadPerSec) * (1 - Math.exp(-16 * dt));
  let nextYawRate = omegaKin * (1 - dynBlend) + omegaDyn * dynBlend;

  // Apply external disturbances (flat tyre wobble, steering damage pull, lake crosswind)
  nextYawRate += input.steerDisturbanceYawRadPerSec * Math.min(1, speedAbs / 6);

  // At very low crawl stop angular drift cleanly
  if (speedAbs < 0.15 && Math.abs(vLat) < 0.15) {
    nextYawRate = 0;
  }

  // Update body-frame lateral speed using real tyre force + rotating-frame centrifugal term.
  // Sign check:
  //   If vLat = +5 (sliding RIGHT), omega = 0, steer = 0:
  //     alphaF > 0 => fFront > 0 (must push LEFT => NEGATIVE contribution to vLat)
  //     alphaR > 0 => fRear < 0  (must push LEFT => NEGATIVE contribution to vLat)
  //   So tyre contribution to dvLat/dt = (-fFront + fRear).
  const tyreLatAccelOnBody = -fFront + fRear;
  const correctedLatAccel = centrifugalLatAccel + tyreLatAccelOnBody;

  let nextVLat = vLat;
  if (dynBlend > 0.02) {
    const dynLat = vLat + correctedLatAccel * dt;
    // Also retain light lateral scrub damping so keyboard players never skate endlessly
    const slipDamp = input.surface === 'gravel' ? 0.55 : input.steeringAssist ? 1.85 : 0.95;
    nextVLat = vLat * (1 - dynBlend) * Math.exp(-9 * dt) + dynLat * dynBlend * Math.exp(-slipDamp * dt);
  } else {
    // Low-speed kinematic grip locks rear tyres cleanly to the road
    nextVLat = vLat * Math.exp(-11 * dt);
  }
  // Keep lateral velocity physically bounded so extreme hits never blow up math
  // Keep ordinary road-car slip proportional to speed. Gravel and deliberate brake-turns
  // retain a wider envelope so rally slides remain possible without sideways skating.
  const lateralSlipRatio = input.steeringAssist ? 0.15 : (input.surface === 'gravel' || brakeTurn ? 0.28 : 0.20);
  const maxLateralSpeed = Math.max(0.45, speedAbs * lateralSlipRatio);
  nextVLat = clamp(nextVLat, -maxLateralSpeed, maxLateralSpeed);
  if (speedAbs < 0.25 && Math.abs(nextVLat) < 0.08) nextVLat = 0;

  // Natural rotating-frame longitudinal coupling + induced tyre scrub drag while cornering hard
  const scrubFromFrame = -vLat * nextYawRate * dt * 0.18;
  const slipAngleRad = speedAbs > 1.0 ? Math.atan2(nextVLat, speedAbs) : 0;
  const absSlip = Math.abs(slipAngleRad);
  const lateralG = Math.min(1.65, Math.abs(nextYawRate * vFwd) / GRAVITY);
  const cornerDrag =
    absSlip > 0.06 && speedAbs > 5
      ? Math.min(7.5, Math.sin(Math.min(Math.PI * 0.5, absSlip)) * peakGripG * GRAVITY * 0.32) * dt
      : 0;
  let nextVFwd = vFwd + scrubFromFrame;
  if (Math.abs(nextVFwd) > 0.2) {
    nextVFwd -= Math.sign(nextVFwd) * Math.min(Math.abs(nextVFwd), cornerDrag);
  }

  // Slide intensity driven by real tyre slip angle & lateral load
  const slipThreshold = input.surface === 'gravel' ? 0.085 : 0.115;
  const slipIntensity = clamp((absSlip - slipThreshold) / 0.22, 0, 1);
  const gIntensity = clamp((lateralG - peakGripG * 0.78) / 0.35, 0, 1);
  const brakeLockIntensity = input.braking && speedAbs > 9 ? clamp((speedAbs - 9) / 20, 0.35, 1) : 0;
  const slideIntensity = speedAbs > 5 ? Math.max(slipIntensity, gIntensity, brakeLockIntensity) : 0;
  const isSliding = slideIntensity > 0.18;

  state.yawRateRadPerSec = nextYawRate;
  state.slipAngleRad = slipAngleRad;

  return {
    nextHeadingDeltaRad: nextYawRate * dt,
    nextForwardSpeedMs: nextVFwd,
    nextLateralSpeedMs: nextVLat,
    yawRateRadPerSec: nextYawRate,
    steerAngleRad: state.steerAngleRad,
    normalizedSteer: clamp(state.steerAngleRad / Math.max(0.05, spec.maxSteerLockRad), -1, 1),
    frontWheelLeftAngleRad: frontWheels.left,
    frontWheelRightAngleRad: frontWheels.right,
    slipAngleRad,
    lateralG,
    weightTransferLong,
    isSliding,
    slideIntensity,
  };
}
