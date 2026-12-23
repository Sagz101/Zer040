export type VehicleRolloverPhase = 'stable' | 'wheel-lift' | 'rolling' | 'on-side';

export interface VehicleWheelIntegrity {
  frontLeft: number;
  frontRight: number;
  rearLeft: number;
  rearRight: number;
}

export interface VehicleStabilityState {
  rollAngleRad: number;
  rollRateRadPerSec: number;
  rolloverPhase: VehicleRolloverPhase;
  rolloverProgress: number;
}

export interface VehicleStabilityInput {
  dt: number;
  speedMs: number;
  yawRateRadPerSec: number;
  grip: number;
  suspensionHealthPct: number;
  wheelIntegrity: VehicleWheelIntegrity;
  airborne: boolean;
  isTruck?: boolean;
}

export interface VehicleStabilityResult {
  rollAngleRad: number;
  rollRateRadPerSec: number;
  lateralAccelerationMs2: number;
  loadTransferRatio: number;
  rolloverProgress: number;
  rolloverPhase: VehicleRolloverPhase;
  wheelLift: boolean;
  wheelLoads: VehicleWheelIntegrity;
  steeringGripScale: number;
  tractionScale: number;
  canDrive: boolean;
}

const GRAVITY = 9.81;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const pct = (v: number) => clamp(v, 0, 100) / 100;

export function createVehicleStabilityState(): VehicleStabilityState {
  return { rollAngleRad: 0, rollRateRadPerSec: 0, rolloverPhase: 'stable', rolloverProgress: 0 };
}

/**
 * Adds a deterministic roll impulse from an off-centre vehicle impact.
 * lateralNormal is the impact normal projected onto the vehicle's right axis
 * (-1..1); frontal/rear impacts therefore contribute little roll energy.
 */
/** Converts rollover-entry impact energy into one-time component damage points. */
export function computeRolloverImpactDamage(impactSpeedMs: number): number {
  const speed = Math.max(0, Number.isFinite(impactSpeedMs) ? impactSpeedMs : 0);
  if (speed < 9) return 0;
  return clamp((speed - 9) * 1.35, 0, 42);
}

export function applyVehicleRolloverImpulse(
  state: VehicleStabilityState,
  impactSpeedMs: number,
  lateralNormal: number,
): number {
  const speed = Math.max(0, Number.isFinite(impactSpeedMs) ? impactSpeedMs : 0);
  const sideFactor = clamp(lateralNormal, -1, 1);
  if (state.rolloverPhase === 'on-side' || speed < 7 || Math.abs(sideFactor) < 0.3) return 0;

  const impulse = clamp(speed * sideFactor * 0.075, -4.2, 4.2);
  state.rollRateRadPerSec = clamp(state.rollRateRadPerSec + impulse, -6.5, 6.5);
  if (Math.abs(impulse) >= 1.15 && Math.abs(state.rollAngleRad) < 0.45) {
    state.rolloverPhase = 'rolling';
  }
  state.rolloverProgress = Math.max(
    state.rolloverProgress,
    clamp((Math.abs(state.rollRateRadPerSec) - 0.8) / 5.7, 0, 0.72),
  );
  return impulse;
}

/**
 * A deterministic sprung-chassis and lateral-load-transfer model.
 * It is deliberately planar: vertical suspension travel and roof/world contact
 * remain separate engine responsibilities.
 */
export function stepVehicleStability(
  state: VehicleStabilityState,
  input: VehicleStabilityInput,
): VehicleStabilityResult {
  const dt = clamp(input.dt, 0, 0.1);
  const grip = clamp(input.grip, 0.2, 1.25);
  const suspension = pct(input.suspensionHealthPct);
  const wheels = input.wheelIntegrity;
  const emptyLoads = { frontLeft: 0, frontRight: 0, rearLeft: 0, rearRight: 0 };

  if (dt <= 0 || input.airborne) {
    return {
      rollAngleRad: state.rollAngleRad,
      rollRateRadPerSec: state.rollRateRadPerSec,
      lateralAccelerationMs2: 0,
      loadTransferRatio: 0,
      rolloverProgress: state.rolloverProgress,
      rolloverPhase: state.rolloverPhase,
      wheelLift: false,
      wheelLoads: emptyLoads,
      steeringGripScale: 1,
      tractionScale: 1,
      canDrive: state.rolloverPhase !== 'on-side',
    };
  }

  if (state.rolloverPhase === 'on-side') {
    state.rollAngleRad = Math.sign(state.rollAngleRad || 1) * 1.48;
    state.rollRateRadPerSec = 0;
    state.rolloverProgress = 1;
    return {
      rollAngleRad: state.rollAngleRad,
      rollRateRadPerSec: 0,
      lateralAccelerationMs2: 0,
      loadTransferRatio: 0,
      rolloverProgress: 1,
      rolloverPhase: 'on-side',
      wheelLift: true,
      wheelLoads: emptyLoads,
      steeringGripScale: 0,
      tractionScale: 0,
      canDrive: false,
    };
  }

  const speed = Math.abs(clamp(input.speedMs, -120, 120));
  const lateralAcceleration = clamp(input.speedMs * input.yawRateRadPerSec, -GRAVITY * grip, GRAVITY * grip);
  const halfTrack = input.isTruck ? 1.02 : 0.82;
  const centreOfGravity = input.isTruck ? 0.92 : 0.68;
  const suspensionSensitivity = 1 + (1 - suspension) * 0.9;
  const loadTransferRatio = clamp(
    (lateralAcceleration * centreOfGravity * suspensionSensitivity) / (GRAVITY * halfTrack),
    -1.35,
    1.35,
  );

  const rightShare = clamp(0.5 + loadTransferRatio * 0.5, 0, 1);
  const leftShare = 1 - rightShare;
  const frontShare = input.isTruck ? 0.46 : 0.54;
  const rawLoads = {
    frontLeft: leftShare * frontShare * pct(wheels.frontLeft),
    frontRight: rightShare * frontShare * pct(wheels.frontRight),
    rearLeft: leftShare * (1 - frontShare) * pct(wheels.rearLeft),
    rearRight: rightShare * (1 - frontShare) * pct(wheels.rearRight),
  };
  const loadSum = rawLoads.frontLeft + rawLoads.frontRight + rawLoads.rearLeft + rawLoads.rearRight;
  const wheelLoads = loadSum > 1e-6
    ? {
        frontLeft: rawLoads.frontLeft / loadSum,
        frontRight: rawLoads.frontRight / loadSum,
        rearLeft: rawLoads.rearLeft / loadSum,
        rearRight: rawLoads.rearRight / loadSum,
      }
    : emptyLoads;

  const wheelLift = Math.abs(loadTransferRatio) >= 0.82 ||
    Math.min(wheelLoads.frontLeft, wheelLoads.frontRight, wheelLoads.rearLeft, wheelLoads.rearRight) < 0.025;
  // The geometric load-transfer angle is not the visible body roll: suspension
  // anti-roll stiffness keeps a normal road car far flatter than that limit.
  // Preserve the full load-transfer value above for wheel lift / rollover logic,
  // but scale sprung-chassis roll to believable road-car and truck body movement.
  const rollCompliance = input.isTruck ? 0.22 : 0.16;
  const targetRoll = clamp(
    Math.atan2(lateralAcceleration * centreOfGravity, GRAVITY * halfTrack) * suspensionSensitivity * rollCompliance,
    -0.30,
    0.30,
  );
  const naturalFrequency = 8.2 - suspension * 1.1;
  const dampingRatio = 0.82 - suspension * 0.12;
  if (state.rolloverPhase === 'rolling') {
    state.rollRateRadPerSec = clamp(
      state.rollRateRadPerSec + Math.sign(loadTransferRatio || state.rollAngleRad || state.rollRateRadPerSec || 1) * 3.4 * dt,
      -5.5,
      5.5,
    );
    state.rollAngleRad = clamp(state.rollAngleRad + state.rollRateRadPerSec * dt, -1.58, 1.58);
  } else {
    const rollAcceleration = (targetRoll - state.rollAngleRad) * naturalFrequency * naturalFrequency -
      2 * dampingRatio * naturalFrequency * state.rollRateRadPerSec;
    state.rollRateRadPerSec = clamp(state.rollRateRadPerSec + rollAcceleration * dt, -5.5, 5.5);
    state.rollAngleRad = clamp(state.rollAngleRad + state.rollRateRadPerSec * dt, -1.58, 1.58);

    if (Math.abs(loadTransferRatio) > 1.04 && speed > 5.5) {
      state.rolloverPhase = 'rolling';
      state.rollRateRadPerSec = Math.sign(loadTransferRatio) * Math.max(1.4, Math.abs(state.rollRateRadPerSec));
    } else {
      state.rolloverPhase = wheelLift ? 'wheel-lift' : 'stable';
    }
  }

  if (state.rolloverPhase === 'rolling' && Math.abs(state.rollAngleRad) >= 1.48) {
    state.rolloverPhase = 'on-side';
    state.rollAngleRad = Math.sign(state.rollAngleRad) * 1.48;
    state.rollRateRadPerSec = 0;
  }

  const physicalProgress = clamp((Math.abs(loadTransferRatio) - 0.72) / 0.55, 0, 1);
  const angularProgress = clamp(Math.abs(state.rollAngleRad) / 1.48, 0, 1);
  const weakestWheelHealth = Math.min(
    pct(wheels.frontLeft),
    pct(wheels.frontRight),
    pct(wheels.rearLeft),
    pct(wheels.rearRight),
  );
  const wheelDamageRisk = (1 - weakestWheelHealth) * 0.28;
  state.rolloverProgress = state.rolloverPhase === 'on-side'
    ? 1
    : Math.max(physicalProgress, wheelDamageRisk, state.rolloverPhase === 'rolling' ? angularProgress : 0);

  const steeringGripScale = state.rolloverPhase === 'on-side'
    ? 0
    : clamp(1 - state.rolloverProgress * 0.5, 0.25, 1);
  const tractionScale = state.rolloverPhase === 'on-side'
    ? 0
    : clamp(1 - state.rolloverProgress * 0.32, 0.55, 1);

  return {
    rollAngleRad: state.rollAngleRad,
    rollRateRadPerSec: state.rollRateRadPerSec,
    lateralAccelerationMs2: lateralAcceleration,
    loadTransferRatio,
    rolloverProgress: state.rolloverProgress,
    rolloverPhase: state.rolloverPhase,
    wheelLift,
    wheelLoads,
    steeringGripScale,
    tractionScale,
    canDrive: state.rolloverPhase !== 'on-side',
  };
}
