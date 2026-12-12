export type AircraftLandingKind = 'helicopter' | 'fixed-wing';
export type LandingPhase = 'preflight' | 'taxi' | 'takeoff' | 'cruise' | 'approach' | 'flare' | 'touchdown' | 'rollout' | 'landed' | 'go-around' | 'aborted';
export type LandingEvent =
  | { type: 'complete-preflight' }
  | { type: 'begin-takeoff' }
  | { type: 'airborne' }
  | { type: 'begin-approach' }
  | { type: 'flare' }
  | { type: 'touchdown'; verticalSpeedMs: number; lateralErrorM: number; speedKmh: number; gearDown: boolean; runwayAvailable: boolean }
  | { type: 'rollout-complete' }
  | { type: 'go-around' }
  | { type: 'abort' };

export interface LandingEnvelope {
  kind: AircraftLandingKind;
  minApproachSpeedKmh: number;
  maxApproachSpeedKmh: number;
  maxDescentRateMs: number;
  maxLateralErrorM: number;
  maxHoverDriftMs: number;
}
export interface LandingProcedureState {
  kind: AircraftLandingKind;
  phase: LandingPhase;
  gearDown: boolean;
  approachStable: boolean;
  touchdownQuality: 'pending' | 'excellent' | 'safe' | 'hard' | 'unsafe';
  procedureErrors: number;
  goAroundCount: number;
}
export interface LandingAssessment {
  stable: boolean;
  score: number;
  reasons: string[];
}

export const HELICOPTER_LANDING_ENVELOPE: LandingEnvelope = {
  kind: 'helicopter', minApproachSpeedKmh: 0, maxApproachSpeedKmh: 35,
  maxDescentRateMs: 2.5, maxLateralErrorM: 3, maxHoverDriftMs: 1.8,
};
export const FIXED_WING_LANDING_ENVELOPE: LandingEnvelope = {
  kind: 'fixed-wing', minApproachSpeedKmh: 105, maxApproachSpeedKmh: 155,
  maxDescentRateMs: 3.5, maxLateralErrorM: 8, maxHoverDriftMs: 0,
};

export function createLandingProcedure(kind: AircraftLandingKind): LandingProcedureState {
  return { kind, phase: 'preflight', gearDown: false, approachStable: false, touchdownQuality: 'pending', procedureErrors: 0, goAroundCount: 0 };
}

export function assessLandingApproach(input: {
  kind: AircraftLandingKind;
  speedKmh: number;
  descentRateMs: number;
  lateralErrorM: number;
  hoverDriftMs?: number;
  gearDown: boolean;
}): LandingAssessment {
  const envelope = input.kind === 'helicopter' ? HELICOPTER_LANDING_ENVELOPE : FIXED_WING_LANDING_ENVELOPE;
  const reasons: string[] = [];
  if (input.speedKmh < envelope.minApproachSpeedKmh || input.speedKmh > envelope.maxApproachSpeedKmh) reasons.push('approach-speed');
  if (Math.abs(input.descentRateMs) > envelope.maxDescentRateMs) reasons.push('descent-rate');
  if (Math.abs(input.lateralErrorM) > envelope.maxLateralErrorM) reasons.push('alignment');
  if (input.kind === 'helicopter' && Math.abs(input.hoverDriftMs ?? 0) > envelope.maxHoverDriftMs) reasons.push('hover-drift');
  if (!input.gearDown && input.kind === 'fixed-wing') reasons.push('landing-gear');
  return { stable: reasons.length === 0, score: Math.max(0, 100 - reasons.length * 25), reasons };
}

export function stepLandingProcedure(state: LandingProcedureState, event: LandingEvent): LandingProcedureState {
  if (['landed', 'aborted'].includes(state.phase)) return state;
  switch (event.type) {
    case 'complete-preflight':
      return state.phase === 'preflight' ? { ...state, phase: state.kind === 'fixed-wing' ? 'taxi' : 'takeoff', gearDown: state.kind === 'helicopter' } : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'begin-takeoff':
      return state.phase === 'taxi' || state.phase === 'preflight' ? { ...state, phase: 'takeoff' } : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'airborne':
      return state.phase === 'takeoff' ? { ...state, phase: 'cruise' } : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'begin-approach':
      return state.phase === 'cruise' || state.phase === 'go-around' ? { ...state, phase: 'approach', approachStable: false } : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'flare':
      return state.phase === 'approach' ? { ...state, phase: 'flare' } : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'touchdown': {
      if (state.phase !== 'flare' && state.phase !== 'approach') return { ...state, procedureErrors: state.procedureErrors + 1 };
      const assessment = assessLandingApproach({ kind: state.kind, speedKmh: event.speedKmh, descentRateMs: event.verticalSpeedMs, lateralErrorM: event.lateralErrorM, gearDown: event.gearDown });
      const hard = Math.abs(event.verticalSpeedMs) > (state.kind === 'helicopter' ? 3.5 : 5);
      const unsafe = !event.runwayAvailable || (!event.gearDown && state.kind === 'fixed-wing') || (state.kind === 'fixed-wing' && (event.speedKmh < 80 || event.speedKmh > 180));
      const touchdownQuality = unsafe ? 'unsafe' : hard ? 'hard' : assessment.stable ? 'excellent' : 'safe';
      return { ...state, phase: state.kind === 'fixed-wing' ? 'rollout' : 'landed', gearDown: event.gearDown, approachStable: assessment.stable, touchdownQuality };
    }
    case 'rollout-complete':
      return state.kind === 'fixed-wing' && state.phase === 'rollout' && state.touchdownQuality !== 'unsafe'
        ? { ...state, phase: 'landed' }
        : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'go-around':
      return state.phase === 'approach' || state.phase === 'flare'
        ? { ...state, phase: 'go-around', goAroundCount: state.goAroundCount + 1, approachStable: false }
        : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'abort':
      return { ...state, phase: 'aborted' };
    default:
      return state;
  }
}
