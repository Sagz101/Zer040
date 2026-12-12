import type { AircraftKind } from '../types/game';
export type { AircraftKind };
export type FlightModelKind = 'fixedWing' | 'helicopter';

export const AIRCRAFT_KIND_ORDER: AircraftKind[] = [
  'dornier228',
  'cessna',
  'twinProp',
  'businessJet',
  'fighterJet',
  'warbird',
  'cargoPlane',
  'airliner',
  'glider',
  'gazelle',
  'puma',
  'medevacHeli',
  'evtol',
  'heavyDrone',
];

export function isAirVehicleMode(mode: string): mode is AircraftKind {
  return mode !== 'onFoot' && mode !== 'car' && mode !== 'truck';
}

export function isFixedWingKind(kind: AircraftKind): boolean {
  return AIRCRAFT_PROFILES[kind]?.flightModel === 'fixedWing';
}

export function isHelicopterKind(kind: AircraftKind): boolean {
  return AIRCRAFT_PROFILES[kind]?.flightModel === 'helicopter';
}

export interface AircraftFlightProfile {
  kind: AircraftKind;
  flightModel: FlightModelKind;
  label: string;
  emptyMassKg: number;
  maxCargoKg: number;
  gravityMs2: number;

  // Fixed-wing aerodynamic parameters
  wingAreaM2: number;
  liftSlope: number;
  zeroLiftCl: number;
  stallAlphaDeg: number;
  criticalStallDeg: number;
  dragCd0: number;
  inducedDragK: number;
  maxThrustN: number;
  maxAirspeedMs: number;
  rotateSpeedMs: number;
  pitchAuthority: number;
  rollAuthority: number;
  yawAuthority: number;
  trimMaxRad: number;

  // Ground roll, landing-gear suspension & wheel brakes
  gearSpringK: number;
  gearDamperC: number;
  gearMaxTravelM: number;
  wheelBrakeDecel: number;
  rollingResistance: number;

  // Helicopter rotor & inertia parameters
  maxRotorThrustN: number;
  hoverCollectivePct: number;
  cyclicPitchAccel: number;
  cyclicRollAccel: number;
  cyclicDamping: number;
  yawRateMax: number;
  translationalLiftFactor: number;
  safeTouchdownSinkMs: number;
  vrsSinkThresholdMs: number;

  // Assist defaults & tuning
  yawAssistTurnGain: number;
  hoverAssistGain: number;
}

export const AIRCRAFT_PROFILES: Record<AircraftKind, AircraftFlightProfile> = {
  dornier228: {
    kind: 'dornier228',
    flightModel: 'fixedWing',
    label: 'Dornier 228-212',
    emptyMassKg: 4100,
    maxCargoKg: 0,
    gravityMs2: 9.81,

    wingAreaM2: 32.0,
    liftSlope: 4.5,
    zeroLiftCl: 0.42,
    stallAlphaDeg: 14.5,
    criticalStallDeg: 22.0,
    dragCd0: 0.036,
    inducedDragK: 0.055,
    maxThrustN: 26500,
    maxAirspeedMs: 56,
    rotateSpeedMs: 21,
    pitchAuthority: 1.35,
    rollAuthority: 2.35,
    yawAuthority: 0.72,
    trimMaxRad: 0.14,

    gearSpringK: 42.0,
    gearDamperC: 11.5,
    gearMaxTravelM: 0.28,
    wheelBrakeDecel: 20.5,
    rollingResistance: 0.022,

    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.5,
    vrsSinkThresholdMs: 11.5,

    yawAssistTurnGain: 0.85,
    hoverAssistGain: 0,
  },
  gazelle: {
    kind: 'gazelle',
    flightModel: 'helicopter',
    label: 'SA 341 Gazelle',
    emptyMassKg: 1420,
    maxCargoKg: 0,
    gravityMs2: 9.81,

    wingAreaM2: 0,
    liftSlope: 0,
    zeroLiftCl: 0,
    stallAlphaDeg: 0,
    criticalStallDeg: 0,
    dragCd0: 0.048,
    inducedDragK: 0,
    maxThrustN: 0,
    maxAirspeedMs: 48,
    rotateSpeedMs: 0,
    pitchAuthority: 3.4,
    rollAuthority: 3.8,
    yawAuthority: 2.2,
    trimMaxRad: 0,

    gearSpringK: 34.0,
    gearDamperC: 10.0,
    gearMaxTravelM: 0.16,
    wheelBrakeDecel: 10.0,
    rollingResistance: 0.35,

    maxRotorThrustN: 25600,
    hoverCollectivePct: 54.4,
    cyclicPitchAccel: 21.0,
    cyclicRollAccel: 18.5,
    cyclicDamping: 0.52,
    yawRateMax: 2.25,
    translationalLiftFactor: 0.14,
    safeTouchdownSinkMs: 4.8,
    vrsSinkThresholdMs: 6.2,

    yawAssistTurnGain: 0.95,
    hoverAssistGain: 2.6,
  },
  puma: {
    kind: 'puma',
    flightModel: 'helicopter',
    label: 'SA 330 Puma',
    emptyMassKg: 4800,
    maxCargoKg: 2200,
    gravityMs2: 9.81,

    wingAreaM2: 0,
    liftSlope: 0,
    zeroLiftCl: 0,
    stallAlphaDeg: 0,
    criticalStallDeg: 0,
    dragCd0: 0.056,
    inducedDragK: 0,
    maxThrustN: 0,
    maxAirspeedMs: 39,
    rotateSpeedMs: 0,
    pitchAuthority: 2.0,
    rollAuthority: 2.1,
    yawAuthority: 1.28,
    trimMaxRad: 0,

    gearSpringK: 30.0,
    gearDamperC: 11.2,
    gearMaxTravelM: 0.24,
    wheelBrakeDecel: 13.5,
    rollingResistance: 0.25,

    maxRotorThrustN: 104000,
    hoverCollectivePct: 54.0,
    cyclicPitchAccel: 12.2,
    cyclicRollAccel: 10.4,
    cyclicDamping: 0.44,
    yawRateMax: 1.32,
    translationalLiftFactor: 0.11,
    safeTouchdownSinkMs: 4.2,
    vrsSinkThresholdMs: 5.5,

    yawAssistTurnGain: 0.72,
    hoverAssistGain: 1.85,
  },
  cessna: {
    kind: 'cessna',
    flightModel: 'fixedWing',
    label: 'Cessna 172 Skyhawk',
    emptyMassKg: 1110,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 16.2,
    liftSlope: 4.8,
    zeroLiftCl: 0.45,
    stallAlphaDeg: 15.5,
    criticalStallDeg: 23.0,
    dragCd0: 0.032,
    inducedDragK: 0.048,
    maxThrustN: 7200,
    maxAirspeedMs: 44,
    rotateSpeedMs: 16,
    pitchAuthority: 1.65,
    rollAuthority: 2.7,
    yawAuthority: 0.9,
    trimMaxRad: 0.14,
    gearSpringK: 44.0,
    gearDamperC: 11.0,
    gearMaxTravelM: 0.22,
    wheelBrakeDecel: 22.0,
    rollingResistance: 0.02,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.2,
    vrsSinkThresholdMs: 11.0,
    yawAssistTurnGain: 0.9,
    hoverAssistGain: 0,
  },
  twinProp: {
    kind: 'twinProp',
    flightModel: 'fixedWing',
    label: 'Beechcraft Baron Twin',
    emptyMassKg: 2150,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 18.5,
    liftSlope: 4.6,
    zeroLiftCl: 0.41,
    stallAlphaDeg: 14.5,
    criticalStallDeg: 22.0,
    dragCd0: 0.033,
    inducedDragK: 0.052,
    maxThrustN: 14800,
    maxAirspeedMs: 54,
    rotateSpeedMs: 19,
    pitchAuthority: 1.55,
    rollAuthority: 2.6,
    yawAuthority: 0.85,
    trimMaxRad: 0.14,
    gearSpringK: 42.0,
    gearDamperC: 11.5,
    gearMaxTravelM: 0.24,
    wheelBrakeDecel: 21.0,
    rollingResistance: 0.02,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.4,
    vrsSinkThresholdMs: 11.5,
    yawAssistTurnGain: 0.88,
    hoverAssistGain: 0,
  },
  businessJet: {
    kind: 'businessJet',
    flightModel: 'fixedWing',
    label: 'Cessna Citation Jet',
    emptyMassKg: 4900,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 29.0,
    liftSlope: 4.4,
    zeroLiftCl: 0.36,
    stallAlphaDeg: 14.0,
    criticalStallDeg: 21.5,
    dragCd0: 0.026,
    inducedDragK: 0.048,
    maxThrustN: 36500,
    maxAirspeedMs: 74,
    rotateSpeedMs: 24,
    pitchAuthority: 1.55,
    rollAuthority: 2.85,
    yawAuthority: 0.78,
    trimMaxRad: 0.14,
    gearSpringK: 42.0,
    gearDamperC: 12.0,
    gearMaxTravelM: 0.28,
    wheelBrakeDecel: 23.0,
    rollingResistance: 0.02,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.5,
    vrsSinkThresholdMs: 12.0,
    yawAssistTurnGain: 0.92,
    hoverAssistGain: 0,
  },
  fighterJet: {
    kind: 'fighterJet',
    flightModel: 'fixedWing',
    label: 'F-15 Eagle Fighter',
    emptyMassKg: 7200,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 38.0,
    liftSlope: 4.6,
    zeroLiftCl: 0.34,
    stallAlphaDeg: 17.5,
    criticalStallDeg: 26.0,
    dragCd0: 0.024,
    inducedDragK: 0.044,
    maxThrustN: 72000,
    maxAirspeedMs: 98,
    rotateSpeedMs: 25,
    pitchAuthority: 2.1,
    rollAuthority: 3.7,
    yawAuthority: 1.05,
    trimMaxRad: 0.14,
    gearSpringK: 45.0,
    gearDamperC: 12.5,
    gearMaxTravelM: 0.3,
    wheelBrakeDecel: 26.0,
    rollingResistance: 0.02,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 8.0,
    vrsSinkThresholdMs: 13.0,
    yawAssistTurnGain: 1.05,
    hoverAssistGain: 0,
  },
  warbird: {
    kind: 'warbird',
    flightModel: 'fixedWing',
    label: 'Mustang Prop Warbird',
    emptyMassKg: 2600,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 21.5,
    liftSlope: 4.7,
    zeroLiftCl: 0.4,
    stallAlphaDeg: 15.0,
    criticalStallDeg: 23.0,
    dragCd0: 0.029,
    inducedDragK: 0.049,
    maxThrustN: 19500,
    maxAirspeedMs: 64,
    rotateSpeedMs: 19,
    pitchAuthority: 1.85,
    rollAuthority: 3.3,
    yawAuthority: 0.95,
    trimMaxRad: 0.14,
    gearSpringK: 42.0,
    gearDamperC: 11.5,
    gearMaxTravelM: 0.25,
    wheelBrakeDecel: 22.0,
    rollingResistance: 0.021,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.5,
    vrsSinkThresholdMs: 11.5,
    yawAssistTurnGain: 0.96,
    hoverAssistGain: 0,
  },
  cargoPlane: {
    kind: 'cargoPlane',
    flightModel: 'fixedWing',
    label: 'Heavy Cargo Freighter',
    emptyMassKg: 9200,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 64.0,
    liftSlope: 4.4,
    zeroLiftCl: 0.46,
    stallAlphaDeg: 14.0,
    criticalStallDeg: 21.0,
    dragCd0: 0.038,
    inducedDragK: 0.056,
    maxThrustN: 58000,
    maxAirspeedMs: 58,
    rotateSpeedMs: 22,
    pitchAuthority: 1.15,
    rollAuthority: 1.85,
    yawAuthority: 0.62,
    trimMaxRad: 0.14,
    gearSpringK: 38.0,
    gearDamperC: 12.0,
    gearMaxTravelM: 0.34,
    wheelBrakeDecel: 19.5,
    rollingResistance: 0.024,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.8,
    vrsSinkThresholdMs: 11.0,
    yawAssistTurnGain: 0.72,
    hoverAssistGain: 0,
  },
  airliner: {
    kind: 'airliner',
    flightModel: 'fixedWing',
    label: 'Airbus A320 Airliner',
    emptyMassKg: 11000,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 68.0,
    liftSlope: 4.5,
    zeroLiftCl: 0.42,
    stallAlphaDeg: 14.0,
    criticalStallDeg: 21.0,
    dragCd0: 0.028,
    inducedDragK: 0.05,
    maxThrustN: 78000,
    maxAirspeedMs: 78,
    rotateSpeedMs: 25,
    pitchAuthority: 1.2,
    rollAuthority: 1.95,
    yawAuthority: 0.65,
    trimMaxRad: 0.14,
    gearSpringK: 38.0,
    gearDamperC: 12.0,
    gearMaxTravelM: 0.34,
    wheelBrakeDecel: 21.0,
    rollingResistance: 0.022,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 7.8,
    vrsSinkThresholdMs: 11.5,
    yawAssistTurnGain: 0.75,
    hoverAssistGain: 0,
  },
  glider: {
    kind: 'glider',
    flightModel: 'fixedWing',
    label: 'ASK-21 Highland Glider',
    emptyMassKg: 540,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 18.0,
    liftSlope: 5.4,
    zeroLiftCl: 0.52,
    stallAlphaDeg: 16.0,
    criticalStallDeg: 24.0,
    dragCd0: 0.015,
    inducedDragK: 0.026,
    maxThrustN: 3400,
    maxAirspeedMs: 44,
    rotateSpeedMs: 13.5,
    pitchAuthority: 1.55,
    rollAuthority: 2.35,
    yawAuthority: 0.88,
    trimMaxRad: 0.14,
    gearSpringK: 42.0,
    gearDamperC: 11.0,
    gearMaxTravelM: 0.2,
    wheelBrakeDecel: 20.0,
    rollingResistance: 0.016,
    maxRotorThrustN: 0,
    hoverCollectivePct: 0,
    cyclicPitchAccel: 0,
    cyclicRollAccel: 0,
    cyclicDamping: 0,
    yawRateMax: 0,
    translationalLiftFactor: 0,
    safeTouchdownSinkMs: 6.5,
    vrsSinkThresholdMs: 9.5,
    yawAssistTurnGain: 0.85,
    hoverAssistGain: 0,
  },
  medevacHeli: {
    kind: 'medevacHeli',
    flightModel: 'helicopter',
    label: 'Air Ambulance Helicopter',
    emptyMassKg: 2100,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 0,
    liftSlope: 0,
    zeroLiftCl: 0,
    stallAlphaDeg: 0,
    criticalStallDeg: 0,
    dragCd0: 0.05,
    inducedDragK: 0,
    maxThrustN: 0,
    maxAirspeedMs: 46,
    rotateSpeedMs: 0,
    pitchAuthority: 3.0,
    rollAuthority: 3.2,
    yawAuthority: 1.9,
    trimMaxRad: 0,
    gearSpringK: 34.0,
    gearDamperC: 10.5,
    gearMaxTravelM: 0.18,
    wheelBrakeDecel: 11.5,
    rollingResistance: 0.32,
    maxRotorThrustN: 39000,
    hoverCollectivePct: 54.0,
    cyclicPitchAccel: 18.5,
    cyclicRollAccel: 16.0,
    cyclicDamping: 0.5,
    yawRateMax: 1.95,
    translationalLiftFactor: 0.13,
    safeTouchdownSinkMs: 4.8,
    vrsSinkThresholdMs: 6.0,
    yawAssistTurnGain: 0.88,
    hoverAssistGain: 2.4,
  },
  evtol: {
    kind: 'evtol',
    flightModel: 'helicopter',
    label: '2063 Tilt-Rotor eVTOL',
    emptyMassKg: 1750,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 0,
    liftSlope: 0,
    zeroLiftCl: 0,
    stallAlphaDeg: 0,
    criticalStallDeg: 0,
    dragCd0: 0.042,
    inducedDragK: 0,
    maxThrustN: 0,
    maxAirspeedMs: 58,
    rotateSpeedMs: 0,
    pitchAuthority: 3.6,
    rollAuthority: 3.8,
    yawAuthority: 2.3,
    trimMaxRad: 0,
    gearSpringK: 36.0,
    gearDamperC: 10.5,
    gearMaxTravelM: 0.18,
    wheelBrakeDecel: 12.0,
    rollingResistance: 0.34,
    maxRotorThrustN: 34000,
    hoverCollectivePct: 53.5,
    cyclicPitchAccel: 24.5,
    cyclicRollAccel: 21.0,
    cyclicDamping: 0.55,
    yawRateMax: 2.35,
    translationalLiftFactor: 0.18,
    safeTouchdownSinkMs: 5.2,
    vrsSinkThresholdMs: 6.5,
    yawAssistTurnGain: 0.98,
    hoverAssistGain: 2.8,
  },
  heavyDrone: {
    kind: 'heavyDrone',
    flightModel: 'helicopter',
    label: '2063 Heavy Quad-Drone',
    emptyMassKg: 980,
    maxCargoKg: 0,
    gravityMs2: 9.81,
    wingAreaM2: 0,
    liftSlope: 0,
    zeroLiftCl: 0,
    stallAlphaDeg: 0,
    criticalStallDeg: 0,
    dragCd0: 0.044,
    inducedDragK: 0,
    maxThrustN: 0,
    maxAirspeedMs: 50,
    rotateSpeedMs: 0,
    pitchAuthority: 3.8,
    rollAuthority: 4.0,
    yawAuthority: 2.5,
    trimMaxRad: 0,
    gearSpringK: 36.0,
    gearDamperC: 10.5,
    gearMaxTravelM: 0.16,
    wheelBrakeDecel: 12.0,
    rollingResistance: 0.35,
    maxRotorThrustN: 19800,
    hoverCollectivePct: 53.0,
    cyclicPitchAccel: 23.0,
    cyclicRollAccel: 20.5,
    cyclicDamping: 0.58,
    yawRateMax: 2.5,
    translationalLiftFactor: 0.14,
    safeTouchdownSinkMs: 5.2,
    vrsSinkThresholdMs: 6.6,
    yawAssistTurnGain: 1.0,
    hoverAssistGain: 3.0,
  },
};

export interface FlightRigidBodyState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  pitch: number; // + = nose up in aircraft visual / flight convention
  roll: number; // + = left bank in Three.js Z rotation
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  pitchTrimRad: number;
  throttlePct: number; // 0..100 for fixed-wing
  collectivePct: number; // 0..100 for helicopters
  gearCompression: number; // 0..1 visual oleo compression
  grounded: boolean;
  cargoLoadKg: number;

  // Derived flight feedback
  airspeedMs: number;
  forwardSpeedMs: number;
  verticalSpeedMs: number;
  hoverDriftMs: number;
  stallRatio: number; // 0..1
  stallWarning: boolean;
  descentRateWarning: boolean;
  windSpeedMs: number;
  lastTouchdownSinkMs: number;
}

export interface FlightControlInput {
  engineRunning: boolean;
  pitchInput: number; // +1 = pitch nose up (Dornier pull / Heli nose up back), -1 = nose down (Heli nose down forward)
  rollInput: number; // +1 = bank left, -1 = bank right
  yawInput: number; // +1 = yaw left, -1 = yaw right
  throttleDelta: number; // +1 / 0 / -1
  collectiveDelta: number; // +1 / 0 / -1
  manualThrottlePct: number | null;
  manualCollectivePct: number | null;
  wheelBrakeHeld: boolean;
  yawAssist: boolean;
  hoverAssist: boolean;
  landingAssist: boolean;
  damageHandlingFactor: number;
}

export interface FlightEnvironment {
  groundY: number;
  timeSec: number;
  weather: 'clear' | 'rain' | 'fog';
  windMultiplier?: number;
  runwayTargetX?: number;
  runwayTargetZ?: number;
  distToRunwayM?: number;
}

export function createInitialFlightState(x = 0, y = 0, z = 0, heading = 0): FlightRigidBodyState {
  return {
    x,
    y,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    heading,
    pitch: 0,
    roll: 0,
    pitchRate: 0,
    rollRate: 0,
    yawRate: 0,
    pitchTrimRad: 0,
    throttlePct: 0,
    collectivePct: 0,
    gearCompression: 0,
    grounded: true,
    cargoLoadKg: 0,
    airspeedMs: 0,
    forwardSpeedMs: 0,
    verticalSpeedMs: 0,
    hoverDriftMs: 0,
    stallRatio: 0,
    stallWarning: false,
    descentRateWarning: false,
    windSpeedMs: 0,
    lastTouchdownSinkMs: 0,
  };
}

/**
 * Exponential standard-atmosphere density ratio (1.0 at sea level, ~0.95 at 450m, ~0.88 at 1100m).
 */
export function airDensityRatio(altitudeM: number): number {
  const safeAltitude = Number.isFinite(altitudeM) ? Math.max(0, altitudeM) : 0;
  return Math.exp(-safeAltitude / 8500);
}

/**
 * Deterministic Malawi breeze + hillside/lake thermal gusts (zero heap allocation).
 */
export function sampleWindVector(
  x: number,
  y: number,
  z: number,
  timeSec: number,
  weather: 'clear' | 'rain' | 'fog',
  out: { wx: number; wy: number; wz: number },
  windMultiplier = 1.0,
): void {
  const safeWindMultiplier = Number.isFinite(windMultiplier) ? Math.max(0.2, Math.min(3, windMultiplier)) : 1.0;
  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;
  const safeZ = Number.isFinite(z) ? z : 0;
  const safeTime = Number.isFinite(timeSec) ? timeSec : 0;
  const weatherScale = (weather === 'rain' ? 1.55 : weather === 'fog' ? 0.75 : 1.0) * safeWindMultiplier;
  const altScale = 0.35 + 0.65 * Math.min(1, Math.max(0, safeY - 2) / 18);
  // Steady prevailing east-northeast trade wind from Lake Malawi
  const baseWx = -2.2 * weatherScale * altScale;
  const baseWz = 1.1 * weatherScale * altScale;
  // Smooth multi-frequency turbulence/gust field
  const gust1 = Math.sin(safeTime * 0.75 + safeX * 0.025 + safeZ * 0.018);
  const gust2 = Math.cos(safeTime * 1.15 - safeX * 0.017 + safeZ * 0.031);
  // Extra ridge updraft/turbulence over Blantyre Hills (x < -45)
  const ridgeFactor = safeX < -45 ? 1.35 : 1.0;
  out.wx = baseWx + gust1 * 1.15 * weatherScale * altScale * ridgeFactor;
  out.wz = baseWz + gust2 * 0.95 * weatherScale * altScale;
  out.wy = (gust1 * 0.45 + gust2 * 0.35) * weatherScale * altScale * ridgeFactor;
}

const _windTmp = { wx: 0, wy: 0, wz: 0 };

function clamp(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return min;
  return v < min ? min : v > max ? max : v;
}

function damp(current: number, target: number, lambda: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-lambda * dt));
}

/**
 * Shared rigid-body sim-lite step for both fixed-wing (Dornier 228) and helicopters (Gazelle / Puma).
 */
export function stepRigidBodyFlight(
  state: FlightRigidBodyState,
  profile: AircraftFlightProfile,
  input: FlightControlInput,
  env: FlightEnvironment,
  dt: number,
): void {
  // Ignore invalid/negative frame deltas rather than allowing NaN or reverse-time
  // integration to corrupt every downstream aircraft state value.
  if (!Number.isFinite(dt) || dt <= 0) return;
  const safeDt = Math.min(dt, 0.05);

  // Recover a corrupted rigid-body state to a stationary ground state rather
  // than allowing a single non-finite value to poison the render/mission loop.
  const requiredStateValues = [
    state.x, state.y, state.z, state.vx, state.vy, state.vz, state.heading,
    state.pitch, state.roll, state.pitchRate, state.rollRate, state.yawRate,
    state.pitchTrimRad, state.throttlePct, state.collectivePct, state.gearCompression,
    state.cargoLoadKg, state.airspeedMs, state.forwardSpeedMs, state.verticalSpeedMs,
    state.hoverDriftMs, state.stallRatio, state.windSpeedMs, state.lastTouchdownSinkMs,
  ];
  if (!requiredStateValues.every(Number.isFinite) || !Number.isFinite(env.groundY) || !Number.isFinite(env.timeSec)) {
    state.x = Number.isFinite(state.x) ? state.x : 0;
    state.y = Number.isFinite(env.groundY) ? env.groundY : 0;
    state.z = Number.isFinite(state.z) ? state.z : 0;
    state.vx = 0;
    state.vy = 0;
    state.vz = 0;
    state.heading = Number.isFinite(state.heading) ? state.heading : 0;
    state.pitch = 0;
    state.roll = 0;
    state.pitchRate = 0;
    state.rollRate = 0;
    state.yawRate = 0;
    state.pitchTrimRad = 0;
    state.throttlePct = 0;
    state.collectivePct = 0;
    state.gearCompression = 0;
    state.cargoLoadKg = 0;
    state.windSpeedMs = 0;
    state.lastTouchdownSinkMs = 0;
    state.grounded = true;
    state.airspeedMs = 0;
    state.forwardSpeedMs = 0;
    state.verticalSpeedMs = 0;
    state.hoverDriftMs = 0;
    state.stallRatio = 0;
    state.stallWarning = false;
    state.descentRateWarning = false;
    return;
  }

  input = {
    ...input,
    pitchInput: clamp(input.pitchInput, -1, 1),
    rollInput: clamp(input.rollInput, -1, 1),
    yawInput: clamp(input.yawInput, -1, 1),
    throttleDelta: clamp(input.throttleDelta, -1, 1),
    collectiveDelta: clamp(input.collectiveDelta, -1, 1),
    manualThrottlePct: input.manualThrottlePct === null ? null : clamp(input.manualThrottlePct, 0, 100),
    manualCollectivePct: input.manualCollectivePct === null ? null : clamp(input.manualCollectivePct, 0, 100),
    damageHandlingFactor: clamp(input.damageHandlingFactor, 0.45, 1),
  };

  const totalMass = profile.emptyMassKg + clamp(state.cargoLoadKg, 0, profile.maxCargoKg);
  const weightN = totalMass * profile.gravityMs2;
  const rho = airDensityRatio(state.y);
  const handling = clamp(input.damageHandlingFactor, 0.45, 1.0);

  // Sample wind & gusts
  sampleWindVector(state.x, state.y, state.z, env.timeSec, env.weather, _windTmp, env.windMultiplier ?? 1.0);
  const agl = Math.max(0, state.y - env.groundY);
  if (agl < 0.8) {
    _windTmp.wx *= 0.2;
    _windTmp.wy = 0;
    _windTmp.wz *= 0.2;
  }
  state.windSpeedMs = Math.hypot(_windTmp.wx, _windTmp.wz);

  // Aircraft forward & right unit vectors on XZ plane
  // Heading = 0 faces -Z; +heading turns left (-X)
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);
  const rightX = Math.cos(state.heading);
  const rightZ = -Math.sin(state.heading);

  // Engine OFF / Starting / Shutting Down lock: grounded parked behavior with suspension settling
  if (!input.engineRunning) {
    state.throttlePct = 0;
    state.collectivePct = 0;
    state.stallRatio = 0;
    state.stallWarning = false;
    state.descentRateWarning = false;

    if (state.y <= env.groundY + 0.08) {
      state.y = env.groundY;
      state.vy = 0;
      state.vx = damp(state.vx, 0, 5.5, safeDt);
      state.vz = damp(state.vz, 0, 5.5, safeDt);
      state.grounded = true;
    } else {
      // Unpowered descent if somehow shut down airborne
      state.vy -= profile.gravityMs2 * safeDt;
      state.y += state.vy * safeDt;
      state.x += state.vx * safeDt;
      state.z += state.vz * safeDt;
      if (state.y <= env.groundY) {
        state.y = env.groundY;
        state.vy = 0;
        state.grounded = true;
      }
    }
    state.pitch = damp(state.pitch, 0, 7, safeDt);
    state.roll = damp(state.roll, 0, 7, safeDt);
    state.gearCompression = damp(state.gearCompression, state.grounded ? 0.16 : 0, 9, safeDt);
    state.forwardSpeedMs = state.vx * fwdX + state.vz * fwdZ;
    state.airspeedMs = Math.hypot(state.vx, state.vz);
    state.verticalSpeedMs = state.vy;
    state.hoverDriftMs = Math.hypot(state.vx, state.vz);
    return;
  }

  if (profile.flightModel === 'fixedWing') {
    // --- FIXED-WING MODEL (Dornier 228) ---
    if (input.manualThrottlePct !== null) {
      state.throttlePct = clamp(input.manualThrottlePct, 0, 100);
    } else if (input.throttleDelta !== 0) {
      state.throttlePct = clamp(state.throttlePct + input.throttleDelta * 48 * safeDt, 0, 100);
    } else if (state.grounded && input.wheelBrakeHeld) {
      state.throttlePct = clamp(state.throttlePct - 65 * safeDt, 0, 100);
    }

    const onGround = state.grounded && state.y <= env.groundY + 0.24 && state.vy <= 0.6;
    state.grounded = onGround;

    // Air-relative velocity
    const relVx = state.vx - _windTmp.wx;
    const relVz = state.vz - _windTmp.wz;
    const horizAirspeed = Math.hypot(relVx, relVz);
    const fwdAirspeed = relVx * fwdX + relVz * fwdZ;
    const latAirspeed = relVx * rightX + relVz * rightZ;
    const totalAirspeed = Math.hypot(horizAirspeed, state.vy - _windTmp.wy);

    // Attitude dynamics: pitch (with trim) & roll
    const targetPitchRate =
      onGround && fwdAirspeed < profile.rotateSpeedMs * 0.85
        ? -state.pitch * 4.0
        : input.pitchInput * profile.pitchAuthority * handling;

    // Stall evaluation (airborne)
    const flightPathPitch =
      totalAirspeed > 6 ? Math.atan2(state.vy - _windTmp.wy, Math.max(4, fwdAirspeed)) : 0;
    const alphaRad = state.pitch + state.pitchTrimRad - flightPathPitch;
    const alphaDeg = (alphaRad * 180) / Math.PI;
    const lowSpeedStall =
      !onGround && fwdAirspeed < profile.rotateSpeedMs
        ? clamp((profile.rotateSpeedMs - fwdAirspeed) / 8.5, 0, 1)
        : 0;
    const alphaStall =
      !onGround && alphaDeg > profile.stallAlphaDeg
        ? clamp(
            (alphaDeg - profile.stallAlphaDeg) /
              Math.max(3, profile.criticalStallDeg - profile.stallAlphaDeg),
            0,
            1,
          )
        : 0;
    const stallRatio = clamp(Math.max(lowSpeedStall, alphaStall), 0, 1);
    state.stallRatio = damp(state.stallRatio, stallRatio, 8, safeDt);
    state.stallWarning = !onGround && state.stallRatio > 0.62;

    if (onGround) {
      // Ground roll: rotate nose up smoothly once near rotateSpeedMs
      const targetGroundPitch =
        input.pitchInput > 0 && fwdAirspeed >= profile.rotateSpeedMs * 0.82
          ? clamp(0.16 * input.pitchInput + state.pitchTrimRad, -0.04, 0.24)
          : 0;
      state.pitch = damp(state.pitch, targetGroundPitch, 6.5, safeDt);
      state.roll = damp(state.roll, 0, 9.0, safeDt);

      // Nosewheel / rudder steering proportional to ground roll speed, plus optional landing assist centerline hold
      const steerFactor = clamp(Math.abs(fwdAirspeed) / 10, 0.15, 1.0);
      let steerCmd = input.rollInput + input.yawInput;
      if (
        input.landingAssist &&
        Math.abs(steerCmd) < 0.05 &&
        env.runwayTargetX !== undefined &&
        env.distToRunwayM !== undefined &&
        env.distToRunwayM < 110
      ) {
        const latErr = env.runwayTargetX - state.x;
        if (Math.abs(latErr) < 16) {
          steerCmd = clamp(-latErr * 0.045, -0.28, 0.28);
        }
      }
      state.yawRate = damp(state.yawRate, steerCmd * 0.95 * handling * steerFactor, 9, safeDt);
      state.heading += state.yawRate * safeDt;
    } else {
      // Airborne pitch + stall nose-drop recovery torque
      const stallNoseDrop = state.stallRatio > 0.65 ? -0.42 * (state.stallRatio - 0.65) : 0;
      const targetPitch = clamp(
        state.pitch + (targetPitchRate + stallNoseDrop) * safeDt,
        -0.48,
        0.52,
      );
      if (Math.abs(input.pitchInput) < 0.05) {
        const settlePitch = clamp(state.pitchTrimRad, -0.22, 0.25);
        state.pitch = damp(state.pitch, settlePitch + stallNoseDrop * 0.4, 2.2, safeDt);
      } else {
        state.pitch = targetPitch;
      }

      // Bank (roll) & coordinated yaw assist
      const maxRoll = 0.68;
      if (Math.abs(input.rollInput) > 0.05) {
        state.rollRate = damp(
          state.rollRate,
          input.rollInput * profile.rollAuthority * handling,
          8,
          safeDt,
        );
      } else {
        // Gentle self-leveling when stick centered
        state.rollRate = damp(state.rollRate, -state.roll * (input.landingAssist ? 2.4 : 1.1), 7, safeDt);
      }
      const stallBuffetRoll =
        state.stallWarning ? Math.sin(env.timeSec * 19) * 0.32 * state.stallRatio : 0;
      state.roll = clamp(state.roll + (state.rollRate + stallBuffetRoll) * safeDt, -maxRoll, maxRoll);

      // Coordinated turn from bank (yawAssist) + explicit yaw rudder
      const bankTurnRate = input.yawAssist ? Math.sin(state.roll) * profile.yawAssistTurnGain : 0;
      const explicitYaw = input.yawInput * profile.yawAuthority * handling;
      state.yawRate = damp(state.yawRate, bankTurnRate + explicitYaw, 7.5, safeDt);
      state.heading += state.yawRate * safeDt;
    }

    // Aerodynamic forces (sim-lite lift/drag calibrated for 21 m/s rotation & ~34 m/s level cruise)
    const thrustN = (state.throttlePct / 100) * profile.maxThrustN;
    const effectiveClBase = profile.zeroLiftCl + profile.liftSlope * clamp(alphaRad, -0.25, 0.34);
    // Progressive post-stall lift drop
    const postStallMultiplier = 1.0 - state.stallRatio * 0.52;
    const cl = clamp(effectiveClBase * postStallMultiplier, -0.35, 1.65);
    const qDyn = 0.5 * 1.225 * rho * fwdAirspeed * Math.max(0, fwdAirspeed);
    const wingLiftN = qDyn * profile.wingAreaM2 * cl * 4.2;

    const cd = profile.dragCd0 + profile.inducedDragK * cl * cl;
    const aeroDragN = qDyn * profile.wingAreaM2 * cd * 3.6;

    // Thrust, climb/dive energy exchange & drag along forward axis
    const pitchLiftFactor = Math.cos(state.pitch);
    const thrustFwdN = thrustN * pitchLiftFactor;
    const thrustVertN = thrustN * Math.sin(state.pitch + state.pitchTrimRad) * 0.65;
    const pitchEnergyExchangeN = -weightN * Math.sin(clamp(state.pitch, -0.35, 0.52)) * 0.58;

    // Wing lift components (tilts with roll into turns)
    const liftVertN = wingLiftN * Math.cos(state.roll);
    const liftSideN = -wingLiftN * Math.sin(state.roll); // +roll = bank left = accelerate toward -right

    // Lateral weathercocking / side drag keeps flight velocity aligned cleanly with fuselage
    const sideKeelForceN = -latAirspeed * totalMass * (onGround ? 7.5 : 2.1);

    let ax =
      ((thrustFwdN + pitchEnergyExchangeN - aeroDragN) * fwdX + (liftSideN + sideKeelForceN) * rightX) / totalMass;
    let az =
      ((thrustFwdN + pitchEnergyExchangeN - aeroDragN) * fwdZ + (liftSideN + sideKeelForceN) * rightZ) / totalMass;
    let ay = (liftVertN + thrustVertN - weightN) / totalMass - (onGround ? 0 : state.vy * 0.45);

    // Optional Landing Assist gentle final alignment & flare cushion
    if (!onGround && input.landingAssist && env.distToRunwayM !== undefined && env.distToRunwayM < 160 && agl < 35) {
      if (env.runwayTargetX !== undefined && Math.abs(input.rollInput) < 0.05) {
        const latErr = env.runwayTargetX - state.x;
        if (Math.abs(latErr) < 26) {
          ax += clamp(latErr * 0.35, -3.5, 3.5);
        }
      }
      if (state.vy < -5.0 && agl < 14) {
        ay += 2.2;
      }
    }

    if (onGround) {
      // Rolling resistance & wheel brakes (including auto-brake rollout assist when throttle is idle with landing assist)
      const assistRolloutBrake = input.landingAssist && state.throttlePct <= 6 ? profile.wheelBrakeDecel * 0.62 : 0;
      const brakeDecel = input.wheelBrakeHeld
        ? profile.wheelBrakeDecel
        : Math.max(assistRolloutBrake, profile.rollingResistance * 9.81);
      const spd = Math.hypot(state.vx, state.vz);
      if (spd > 0.05) {
        const brakeFactor = Math.min(spd / safeDt, brakeDecel);
        ax -= (state.vx / spd) * brakeFactor;
        az -= (state.vz / spd) * brakeFactor;
      }

      // Lift off only when wing lift exceeds weight + positive climb command / rotation
      if (liftVertN + thrustVertN > weightN * 0.96 && (state.pitch > 0.06 || fwdAirspeed > profile.rotateSpeedMs * 1.15)) {
        state.vy = Math.max(state.vy + ay * safeDt, 2.2);
        state.y += state.vy * safeDt;
        state.grounded = false;
      } else {
        // Spring-damper landing gear suspension compression
        const impactCompress = clamp(-state.vy / 8.5, 0, 0.85);
        state.gearCompression = damp(state.gearCompression, 0.22 + impactCompress * 0.78, 12, safeDt);
        state.y = env.groundY;
        state.vy = 0;
      }
    } else {
      state.lastTouchdownSinkMs = 0;
      state.vy = clamp(state.vy + ay * safeDt, -26, 20);
      state.y += state.vy * safeDt;
      state.gearCompression = damp(state.gearCompression, 0, 8, safeDt);
      if (state.y <= env.groundY) {
        // Touchdown suspension absorb
        const sink = -state.vy;
        state.lastTouchdownSinkMs = Math.max(0, sink);
        state.gearCompression = clamp(0.25 + sink / 10, 0.25, 1.0);
        state.y = env.groundY;
        if (sink > 2.0 && state.vy < 0) {
          state.vy = 0;
        }
        state.grounded = true;
      }
    }

    state.vx += ax * safeDt;
    state.vz += az * safeDt;
    // Cap top airspeed cleanly with aerodynamic drag equilibrium
    const hSpd = Math.hypot(state.vx, state.vz);
    if (hSpd > profile.maxAirspeedMs) {
      const s = profile.maxAirspeedMs / hSpd;
      state.vx *= s;
      state.vz *= s;
    }

    state.x += state.vx * safeDt;
    state.z += state.vz * safeDt;
    state.forwardSpeedMs = state.vx * fwdX + state.vz * fwdZ;
    state.airspeedMs = Math.hypot(state.vx, state.vz);
    state.verticalSpeedMs = state.vy;
    state.hoverDriftMs = Math.abs(latAirspeed);
    state.descentRateWarning = !onGround && state.vy < -profile.vrsSinkThresholdMs && agl < 42;
    return;
  }

  // --- HELICOPTER MODEL (Gazelle & Puma) ---
  if (input.manualCollectivePct !== null) {
    state.collectivePct = clamp(input.manualCollectivePct, 0, 100);
  } else if (input.collectiveDelta !== 0) {
    state.collectivePct = clamp(state.collectivePct + input.collectiveDelta * 46 * safeDt, 0, 100);
  } else {
    // Gently drift toward neutral hover collective when assist is on, or hold current collective
    const hoverPct = (weightN / (profile.maxRotorThrustN * rho)) * 100;
    if (input.hoverAssist && !state.grounded) {
      state.collectivePct = damp(state.collectivePct, clamp(hoverPct, 30, 88), 1.6, safeDt);
    }
  }
  state.throttlePct = Math.round(state.collectivePct);

  const onGround = state.grounded && state.y <= env.groundY + 0.18 && state.vy <= 0.4;
  state.grounded = onGround;

  // Mass inertia scaling: Puma loaded cargo measurably slows pitch/roll/accel/braking!
  const massRatio = profile.emptyMassKg / totalMass; // 1.0 empty, ~0.72 fully loaded Puma
  const isAgileRotor = profile.kind === 'gazelle' || profile.kind === 'evtol' || profile.kind === 'heavyDrone';
  const cyclicMaxAngle = isAgileRotor ? 0.34 : profile.kind === 'medevacHeli' ? 0.29 : 0.25;

  // Cyclic attitude targets: pitchInput > 0 noses forward (-pitch visual tilts nose down), pitchInput < 0 flares back
  // Note: maintain intuitive W (+1) = forward cyclic / tilt nose down, S (-1) = flare back!
  const targetCyclicPitch = onGround ? 0 : -input.pitchInput * cyclicMaxAngle;
  const targetCyclicRoll = onGround ? 0 : input.rollInput * cyclicMaxAngle;

  const attitudeLambda = (isAgileRotor ? 7.5 : profile.kind === 'medevacHeli' ? 5.6 : 4.2) * handling * massRatio;
  state.pitch = damp(state.pitch, targetCyclicPitch, attitudeLambda, safeDt);
  state.roll = damp(state.roll, targetCyclicRoll, attitudeLambda, safeDt);

  // Tail rotor yaw: direct pedals (yawInput) + optional coordinated Yaw Assist during roll
  const bankYaw = !onGround && input.yawAssist ? state.roll * profile.yawAssistTurnGain : 0;
  const targetYawRate = (input.yawInput * profile.yawRateMax * handling * massRatio) + bankYaw;
  state.yawRate = damp(state.yawRate, targetYawRate, isAgileRotor ? 8.5 : 4.8, safeDt);
  state.heading += state.yawRate * safeDt;

  // Translational lift bonus as forward speed picks up
  const hAirSpd = Math.hypot(state.vx - _windTmp.wx, state.vz - _windTmp.wz);
  const transLift = 1.0 + Math.min(1, hAirSpd / 18) * profile.translationalLiftFactor;

  // Effective rotor thrust vector (tilted by cyclic pitch & roll)
  const rotorThrustN = (state.collectivePct / 100) * profile.maxRotorThrustN * rho * transLift;
  const vertRotorN = rotorThrustN * Math.cos(state.pitch) * Math.cos(state.roll);

  // Forward cyclic thrust (-pitch tilts disc forward) & lateral cyclic (-roll tilts disc right, +roll tilts left)
  const fwdCyclicThrustN = rotorThrustN * -Math.sin(state.pitch);
  const latCyclicThrustN = rotorThrustN * -Math.sin(state.roll);

  // Parasitic airframe drag
  const relVx = state.vx - _windTmp.wx;
  const relVz = state.vz - _windTmp.wz;
  const relSpd = Math.hypot(relVx, relVz);
  const dragScale = (profile.kind === 'puma' ? 95 : profile.kind === 'medevacHeli' ? 68 : 52) * rho;
  const dragFx = -relVx * relSpd * dragScale * 0.04;
  const dragFz = -relVz * relSpd * dragScale * 0.04;

  let ax = ((fwdCyclicThrustN * fwdX + latCyclicThrustN * rightX) + dragFx) / totalMass;
  let az = ((fwdCyclicThrustN * fwdZ + latCyclicThrustN * rightZ) + dragFz) / totalMass;

  // Hover Assist: stabilizes drift when cyclic stick is centered
  if (!onGround && input.hoverAssist && Math.abs(input.pitchInput) < 0.08 && Math.abs(input.rollInput) < 0.08) {
    const hoverGain = profile.hoverAssistGain * massRatio;
    ax -= state.vx * hoverGain;
    az -= state.vz * hoverGain;
  }

  // Vertical acceleration (thrust - gravity + vertical gust)
  let ay = (vertRotorN - weightN) / totalMass + _windTmp.wy * 0.45;
  // Vertical aerodynamic damping prevents runaway bobbing
  ay -= state.vy * (0.85 * massRatio);

  if (onGround) {
    // Skid/wheel ground friction
    const gFriction = profile.wheelBrakeDecel * (input.wheelBrakeHeld ? 1.5 : 0.7);
    const gSpd = Math.hypot(state.vx, state.vz);
    if (gSpd > 0.04) {
      const dec = Math.min(gSpd / safeDt, gFriction);
      ax -= (state.vx / gSpd) * dec;
      az -= (state.vz / gSpd) * dec;
    }

    if (vertRotorN > weightN * 1.015) {
      state.vy = Math.max(0.6, ay * safeDt);
      state.y += state.vy * safeDt;
      state.grounded = false;
      state.gearCompression = damp(state.gearCompression, 0, 10, safeDt);
    } else {
      state.y = env.groundY;
      state.vy = 0;
      state.gearCompression = damp(state.gearCompression, 0.25, 10, safeDt);
    }
  } else {
    state.lastTouchdownSinkMs = 0;
    state.vy = clamp(state.vy + ay * safeDt, -18, 16);
    state.y += state.vy * safeDt;
    state.gearCompression = damp(state.gearCompression, 0, 8, safeDt);
    if (state.y <= env.groundY) {
      const sink = -state.vy;
      state.lastTouchdownSinkMs = Math.max(0, sink);
      state.gearCompression = clamp(0.25 + sink / 7, 0.25, 1.0);
      state.y = env.groundY;
      state.vy = 0;
      state.grounded = true;
    }
  }

  state.vx += ax * safeDt;
  state.vz += az * safeDt;
  const maxH = profile.maxAirspeedMs * (0.86 + 0.14 * massRatio);
  const newSpd = Math.hypot(state.vx, state.vz);
  if (newSpd > maxH) {
    const s = maxH / newSpd;
    state.vx *= s;
    state.vz *= s;
  }

  state.x += state.vx * safeDt;
  state.z += state.vz * safeDt;

  state.forwardSpeedMs = state.vx * fwdX + state.vz * fwdZ;
  state.airspeedMs = Math.hypot(state.vx, state.vz);
  state.verticalSpeedMs = state.vy;
  state.hoverDriftMs = agl < 24 ? Math.hypot(state.vx, state.vz) : 0;
  state.stallRatio = 0;
  state.stallWarning = false;
  state.descentRateWarning = !state.grounded && state.vy < -profile.vrsSinkThresholdMs && agl < 40;
}
