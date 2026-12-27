/**
 * Weighty, readable longitudinal powertrain, aerodynamic drag, ABS braking,
 * and critically-damped suspension spring-damper physics.
 *
 * Designed as an arcade-sim sweet spot:
 * - Smooth torque curve with low/mid-band punch and high-speed power falloff
 * - Subtle throttle inertia (no instant snap to full torque)
 * - Real aero drag (v^2) + rolling resistance for authentic high-speed commitment
 * - Strong initial brake bite + surface-aware braking distance + arcade ABS lock pulse
 * - Critically-damped pitch & vertical bump suspension that settles smoothly (no rubber-band bounce)
 */

import { pursuitLongitudinalRates } from './pursuitHandlingTune';

const GRAVITY = 9.81;

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));

export type PowertrainDriveMode = 'brake' | 'accelerate' | 'engine-brake' | 'reverse' | 'coast';

export interface VehiclePowertrainState {
  /** Smoothed throttle demand [0..1] (models flywheel & throttle-body response delay). */
  throttleFiltered: number;
  /** Smoothed brake caliper pressure [0..1] (strong initial bite with tiny ramp). */
  brakePressure: number;
  /** Filtered longitudinal acceleration in m/s^2 for pitch & weight transfer. */
  longAccelMs2: number;
  /** Internal ABS pulse phase in radians when tyres flirt with wheel lock. */
  absPhase: number;
}

export function createVehiclePowertrainState(): VehiclePowertrainState {
  return {
    throttleFiltered: 0,
    brakePressure: 0,
    longAccelMs2: 0,
    absPhase: 0,
  };
}

export function resetVehiclePowertrainState(state: VehiclePowertrainState): void {
  state.throttleFiltered = 0;
  state.brakePressure = 0;
  state.longAccelMs2 = 0;
  state.absPhase = 0;
}

/**
 * Evaluates a smooth automotive torque curve vs normalized forward speed ratio (0..1+).
 * Strong low/mid-RPM pull with graceful high-speed falloff.
 */
export function evaluateTorqueCurve(speedRatio: number): number {
  const r = clamp(speedRatio, 0, 1.35);
  if (r <= 0.12) {
    // Launch bite building off idle into torque band
    return 0.8 + (r / 0.12) * 0.24;
  }
  if (r <= 0.48) {
    // Peak mid-range surge
    const t = (r - 0.12) / 0.36;
    return 1.04 + Math.sin(t * Math.PI) * 0.12;
  }
  if (r <= 1.0) {
    // Progressive power falloff approaching top speed
    const t = (r - 0.48) / 0.52;
    return Math.max(0.28, 1.04 - 0.72 * Math.pow(t, 1.25));
  }
  // Soft aerodynamic governor above rated top speed
  return Math.max(0.05, 0.28 * (1 - (r - 1.0) * 2.4));
}

export interface VehiclePowertrainInput {
  speed: number;
  dt: number;
  braking: boolean;
  accelInput: number; // -1..+1
  maxSpeed: number;
  /** Peak baseline acceleration in m/s^2 (includes vehicle class & upgrades). */
  baseAccelMs2: number;
  /** Grade drag in m/s^2 (+uphill opposes forward motion, -downhill assists). */
  gradeDrag: number;
  /** Combined surface + rain grip multiplier (1.0 dry tarmac, ~0.72 gravel, ~0.74 rain). */
  surfaceGripMult: number;
  /** Brake hardware health & upgrade factor (1.0 healthy stock). */
  brakePowerMult: number;
  /** Engine health factor (1.0 healthy, ~0.55 heavily damaged). */
  engineHealthMult: number;
  /** Tyre integrity braking stability (1.0 healthy, lower when blown/damaged). */
  wheelBrakingStability: number;
  boosting: boolean;
  isTruck: boolean;
  isHover: boolean;
  reverseLimit: number;
  airborne: boolean;
}

export interface VehiclePowertrainResult {
  speed: number;
  mode: PowertrainDriveMode;
  longAccelMs2: number;
  throttleFiltered: number;
  brakePressure: number;
  brakeLocked: boolean;
  absActive: boolean;
}

/**
 * Advances longitudinal vehicle speed for one fixed step using torque curve, throttle inertia,
 * aero drag, rolling resistance, grade gravity, and traction-limited braking with arcade ABS.
 */
export function stepVehiclePowertrain(
  state: VehiclePowertrainState,
  input: VehiclePowertrainInput,
): VehiclePowertrainResult {
  const dt = clamp(input.dt, 0, 0.08);
  const prevSpeed = Number.isFinite(input.speed) ? input.speed : 0;
  if (dt <= 0) {
    return {
      speed: prevSpeed,
      mode: 'coast',
      longAccelMs2: state.longAccelMs2,
      throttleFiltered: state.throttleFiltered,
      brakePressure: state.brakePressure,
      brakeLocked: false,
      absActive: false,
    };
  }

  const maxSpeed = Math.max(5, Number.isFinite(input.maxSpeed) ? input.maxSpeed : 35);
  const accelCmd = clamp(input.accelInput, -1, 1);
  const speedAbs = Math.abs(prevSpeed);
  const grip = clamp(input.surfaceGripMult, 0.25, 1.45);
  const engineHealth = clamp(input.engineHealthMult, 0.45, 1.15);
  const brakePower = clamp(input.brakePowerMult, 0.35, 1.5);
  const wheelStability = clamp(input.wheelBrakingStability, 0.35, 1.05);

  // Smooth throttle & brake pedal response (slight inertia, never sluggish)
  const targetThrottle = !input.braking && accelCmd > 0 ? accelCmd : 0;
  const throttleRate = targetThrottle > state.throttleFiltered ? 9.0 : 7.5;
  state.throttleFiltered += (targetThrottle - state.throttleFiltered) * (1 - Math.exp(-throttleRate * dt));

  const wantsBrake = input.braking || (accelCmd < -0.1 && prevSpeed > 1.2);
  const targetBrake = wantsBrake ? (input.braking ? 1.0 : Math.min(1, Math.abs(accelCmd))) : 0;
  // Strong crisp caliper bite on apply, smooth release
  const brakeRampRate = targetBrake > state.brakePressure ? 16.5 : 14.0;
  state.brakePressure += (targetBrake - state.brakePressure) * (1 - Math.exp(-brakeRampRate * dt));

  // Airborne: momentum carries cleanly with minimal air drag
  if (input.airborne) {
    const airSpeed = prevSpeed * Math.exp(-0.18 * dt);
    state.longAccelMs2 = (airSpeed - prevSpeed) / dt;
    return {
      speed: airSpeed,
      mode: 'coast',
      longAccelMs2: state.longAccelMs2,
      throttleFiltered: state.throttleFiltered,
      brakePressure: state.brakePressure,
      brakeLocked: false,
      absActive: false,
    };
  }

  // Aero drag (quadratic) + rolling resistance (linear + static)
  const speedRatio = speedAbs / maxSpeed;
  const aeroCoeff = input.isTruck ? 0.0028 : input.isHover ? 0.0014 : 0.002;
  const rollingCoeff = input.isHover ? 0.015 : input.isTruck ? 0.065 : 0.042;
  const aeroDrag = aeroCoeff * prevSpeed * speedAbs; // signed
  const rollingDrag = prevSpeed !== 0 ? Math.sign(prevSpeed) * (0.35 + rollingCoeff * speedAbs) : 0;
  const gradeAccel = input.isHover ? 0 : -clamp(input.gradeDrag, -10, 16);

  let nextSpeed = prevSpeed;
  let mode: PowertrainDriveMode = 'coast';
  let brakeLocked = false;
  let absActive = false;

  const rates = pursuitLongitudinalRates({
    isTruck: input.isTruck,
    isHover: input.isHover,
    boosting: input.boosting,
  });

  if (wantsBrake && speedAbs > 0.05) {
    mode = input.braking ? 'brake' : 'engine-brake';
    // Strong initial bite (~1.14x grip envelope right after pedal apply), settling to stable max decel
    const biteFactor = state.brakePressure > 0.35 && state.brakePressure < 0.85 ? rates.brakeBiteMult : 1.0;
    const baseMaxDecel = rates.brakeDecelMs2 * biteFactor;
    // Traction ceiling scales visibly with wet/gravel/damaged tyres so stopping distance stretches realistically
    const tractionLimitDecel = rates.brakeTractionCapMs2 * grip * wheelStability;
    const requestedDecel = baseMaxDecel * brakePower * state.brakePressure;

    let effectiveDecel = requestedDecel;
    // Arcade ABS modulation when hard braking pushes past tyre lock threshold at speed
    if (requestedDecel > tractionLimitDecel * 0.96 && speedAbs > 7.5 && !input.isHover) {
      absActive = true;
      state.absPhase += dt * 34; // ~5.4 Hz realistic ABS valve chatter feel
      const lowGrip = grip < 0.86 || wheelStability < 0.82;
      // Modulate around peak grip: slight lock dip reduces stopping force slightly while keeping car steerable
      const lockWave = 0.5 + 0.5 * Math.sin(state.absPhase);
      if (lowGrip && lockWave > 0.65) {
        brakeLocked = true;
        effectiveDecel = tractionLimitDecel * 0.82;
      } else {
        effectiveDecel = tractionLimitDecel * (lowGrip ? 0.93 : 0.98);
      }
    } else {
      state.absPhase = 0;
    }

    const totalDecel = effectiveDecel + Math.abs(aeroDrag) * 0.85 + Math.abs(rollingDrag) * 0.5;
    const delta = totalDecel * dt;
    if (speedAbs <= delta) {
      nextSpeed = 0;
    } else {
      nextSpeed = prevSpeed - Math.sign(prevSpeed) * delta;
    }
  } else if (accelCmd > 0.02 && !input.braking) {
    mode = 'accelerate';
    state.absPhase = 0;
    const torqueMult = input.boosting ? 1.18 : evaluateTorqueCurve(prevSpeed >= 0 ? speedRatio : 0);
    // Low-speed launch traction cap prevents unrealistic instant rocket hops on wet/gravel
    const tractionLaunchCap = rates.launchTractionCapMs2 * grip;
    const rawAccel = input.baseAccelMs2 * torqueMult * state.throttleFiltered * engineHealth * rates.boostAccelMult;
    const driveAccel = prevSpeed < 10 ? Math.min(rawAccel, tractionLaunchCap) : rawAccel;
    const netAccel = driveAccel - aeroDrag - rollingDrag + gradeAccel;
    nextSpeed = prevSpeed + netAccel * dt;
    // Soft top-speed cap so vehicle approaches top speed smoothly rather than hitting an invisible brick wall
    if (nextSpeed > maxSpeed) {
      nextSpeed = prevSpeed + (maxSpeed - prevSpeed) * (1 - Math.exp(-3.5 * dt));
    }
  } else if (accelCmd < -0.02 && prevSpeed <= 1.2) {
    mode = 'reverse';
    state.absPhase = 0;
    const revLimit = input.reverseLimit;
    const revAccel = (input.isTruck ? 6.5 : 9.2) * engineHealth * Math.min(1, grip + 0.15) * Math.abs(accelCmd);
    nextSpeed = Math.max(revLimit, prevSpeed - (revAccel + aeroDrag + rollingDrag - gradeAccel * 0.5) * dt);
  } else {
    mode = 'coast';
    state.absPhase = 0;
    // Smooth coasting with aero drag + rolling resistance + pursuit engine braking (tapers near stop)
    const coastFactor = Math.min(1, speedAbs / 14);
    const engineDrag = input.isHover
      ? rates.engineBrakeMs2
      : Math.sign(prevSpeed) * rates.engineBrakeMs2 * coastFactor;
    const netAccel = -aeroDrag - rollingDrag - engineDrag + gradeAccel;
    nextSpeed = prevSpeed + netAccel * dt;
    if (Math.abs(nextSpeed) < 0.06 && Math.abs(gradeAccel) < 0.6) {
      nextSpeed = 0;
    }
  }

  const rawLongAccel = clamp((nextSpeed - prevSpeed) / dt, -18, 18);
  // Smooth accelerometer output drives crisp pitch/squat without single-frame jitter
  state.longAccelMs2 += (rawLongAccel - state.longAccelMs2) * (1 - Math.exp(-12 * dt));

  return {
    speed: nextSpeed,
    mode,
    longAccelMs2: state.longAccelMs2,
    throttleFiltered: state.throttleFiltered,
    brakePressure: state.brakePressure,
    brakeLocked,
    absActive,
  };
}

/**
 * Critically-damped spring suspension state for vertical bump settlement & body pitch.
 * Gives taut, grounded body motion over curbs, bumps, hills, and landings without rubber-band bounce.
 */
export interface VehicleSuspensionState {
  heaveM: number;
  heaveVel: number;
  pitchRad: number;
  pitchVel: number;
  prevGroundY: number | null;
}

export function createVehicleSuspensionState(): VehicleSuspensionState {
  return { heaveM: 0, heaveVel: 0, pitchRad: 0, pitchVel: 0, prevGroundY: null };
}

export function resetVehicleSuspensionState(state: VehicleSuspensionState, groundY = 0): void {
  state.heaveM = 0;
  state.heaveVel = 0;
  state.pitchRad = 0;
  state.pitchVel = 0;
  state.prevGroundY = Number.isFinite(groundY) ? groundY : null;
}

export function stepVehicleSuspension(
  state: VehicleSuspensionState,
  input: {
    dt: number;
    groundY: number;
    targetPitchRad: number;
    suspensionHealthPct: number;
    airborne: boolean;
    speedAbsMs: number;
    isTruck: boolean;
  },
): { heaveOffsetM: number; pitchRad: number } {
  const dt = clamp(input.dt, 0, 0.06);
  const health = clamp(input.suspensionHealthPct, 0, 100) / 100;

  if (state.prevGroundY === null) {
    state.prevGroundY = input.groundY;
  }
  const groundDelta = input.groundY - state.prevGroundY;
  state.prevGroundY = input.groundY;

  if (dt <= 0) {
    return { heaveOffsetM: state.heaveM, pitchRad: state.pitchRad };
  }

  // Feed rapid terrain elevation changes / landings into vertical suspension velocity
  if (!input.airborne && Math.abs(groundDelta) > 0.008 && Math.abs(groundDelta) < 2.0) {
    const bumpGain = input.isTruck ? 0.55 : 0.72;
    state.heaveVel += clamp(-groundDelta * bumpGain / dt, -2.4, 2.4) * 0.25;
  }

  // Critically-damped heave spring (settles cleanly in 1-2 beats, never rubber-bands!)
  const heaveFreq = (input.isTruck ? 7.2 : 9.4) * (0.72 + 0.28 * health);
  const heaveDamp = (input.isTruck ? 0.88 : 0.82) * (0.72 + 0.28 * health);
  const heaveTarget = input.airborne ? 0.035 : 0; // slight droop when wheels hang free
  const heaveAccel = (heaveTarget - state.heaveM) * heaveFreq * heaveFreq - 2 * heaveDamp * heaveFreq * state.heaveVel;
  state.heaveVel = clamp(state.heaveVel + heaveAccel * dt, -2.5, 2.5);
  state.heaveM = clamp(state.heaveM + state.heaveVel * dt, -0.14, 0.14);

  // Pitch spring-damper for weighty nose-dive under braking & squat under acceleration
  const speedWeightScale = 1 - Math.min(0.18, input.speedAbsMs * 0.0035);
  const pitchFreq = (input.isTruck ? 6.4 : 8.6) * speedWeightScale * (0.78 + 0.22 * health);
  const pitchDamp = input.airborne ? 0.92 : 0.8 * (0.74 + 0.26 * health);
  const targetPitch = clamp(input.targetPitchRad, -0.65, 0.45);
  const pitchAccel = (targetPitch - state.pitchRad) * pitchFreq * pitchFreq - 2 * pitchDamp * pitchFreq * state.pitchVel;
  state.pitchVel = clamp(state.pitchVel + pitchAccel * dt, -4.5, 4.5);
  state.pitchRad = clamp(state.pitchRad + state.pitchVel * dt, -0.65, 0.45);

  return { heaveOffsetM: state.heaveM, pitchRad: state.pitchRad };
}
