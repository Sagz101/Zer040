export type PoliceOperationId = 'vehicle-theft' | 'road-collision' | 'wanted-vehicle' | 'road-safety';
export type PoliceOperationStage = 'available' | 'dispatched' | 'en-route' | 'on-scene' | 'resolved' | 'failed';
export type PoliceOperationEvent =
  | { type: 'accept' }
  | { type: 'arrive'; distanceM: number }
  | { type: 'verify'; confirmed: boolean }
  | { type: 'suspect-stopped'; safe: boolean }
  | { type: 'scene-secured'; civiliansSafe: boolean }
  | { type: 'abandon' }
  | { type: 'tick'; seconds: number };

export interface PoliceOperationDefinition {
  id: PoliceOperationId;
  title: string;
  callSign: string;
  district: string;
  briefing: string;
  dispatchText: string;
  objective: string;
  targetTimeSec: number;
  rewardMk: number;
  requiresSuspect: boolean;
}

export interface PoliceOperationState {
  operationId: PoliceOperationId;
  stage: PoliceOperationStage;
  elapsedSec: number;
  responseDistanceM: number | null;
  plateVerified: boolean;
  suspectStopped: boolean;
  sceneSecured: boolean;
  civilianSafetyIncidents: number;
  procedureErrors: number;
  result: 'pending' | 'success' | 'failed';
}

export interface PoliceOperationDebrief {
  score: number;
  grade: 'A' | 'B' | 'C' | 'D' | 'F';
  rewardMk: number;
  responseTimeSec: number;
  procedureErrors: number;
  civilianSafetyIncidents: number;
  summary: string;
}

export const POLICE_OPERATIONS: readonly PoliceOperationDefinition[] = [
  {
    id: 'vehicle-theft',
    title: 'Stolen Vehicle Intercept',
    callSign: '990-01',
    district: 'Capital Commercial District',
    briefing: 'A cloned registration has been reported near the commercial corridor. Confirm the vehicle identity, conduct a safe stop and secure the scene.',
    dispatchText: 'Dispatch to all available 990 units: possible cloned plate. Verify before intervention.',
    objective: 'Locate, verify and safely stop the suspect vehicle.',
    targetTimeSec: 210,
    rewardMk: 2200,
    requiresSuspect: true,
  },
  {
    id: 'road-collision',
    title: 'M1 Collision Response',
    callSign: '990-02',
    district: 'M1 Capital Approach',
    briefing: 'A road collision is blocking a lane. Respond, protect road users and secure the scene. Request medical assistance where necessary.',
    dispatchText: 'Dispatch: collision reported on the M1 approach. Protect the scene and keep an emergency corridor open.',
    objective: 'Reach the collision and secure the scene with civilians safe.',
    targetTimeSec: 180,
    rewardMk: 1800,
    requiresSuspect: false,
  },
  {
    id: 'wanted-vehicle',
    title: 'Wanted Vehicle Check',
    callSign: '990-03',
    district: 'Government Avenue',
    briefing: 'A vehicle matching a wanted-vehicle alert has entered the government district. Confirm the registration and complete a controlled intervention.',
    dispatchText: 'Dispatch: wanted-vehicle alert active near Government Avenue. Confirm identity and request support if required.',
    objective: 'Verify the plate and complete a safe suspect stop.',
    targetTimeSec: 240,
    rewardMk: 2600,
    requiresSuspect: true,
  },
  {
    id: 'road-safety',
    title: 'Road Safety Checkpoint',
    callSign: '990-04',
    district: 'Residential Connector',
    briefing: 'Establish a safe traffic checkpoint. Inspect the flagged vehicle, keep pedestrian crossings clear and avoid obstructing emergency access.',
    dispatchText: 'Dispatch: road-safety checkpoint authorised. Maintain a clear pedestrian and emergency corridor.',
    objective: 'Verify the vehicle and secure the checkpoint safely.',
    targetTimeSec: 210,
    rewardMk: 1600,
    requiresSuspect: false,
  },
] as const;

export function getPoliceOperation(id: PoliceOperationId): PoliceOperationDefinition {
  const operation = POLICE_OPERATIONS.find((item) => item.id === id);
  if (!operation) throw new Error(`Unknown Police 990 operation: ${id}`);
  return operation;
}

export function createPoliceOperation(id: PoliceOperationId): PoliceOperationState {
  return {
    operationId: id,
    stage: 'available',
    elapsedSec: 0,
    responseDistanceM: null,
    plateVerified: false,
    suspectStopped: false,
    sceneSecured: false,
    civilianSafetyIncidents: 0,
    procedureErrors: 0,
    result: 'pending',
  };
}

/** Pure, deterministic mission reducer. Invalid/out-of-order actions are ignored or penalised. */
export function stepPoliceOperation(
  state: PoliceOperationState,
  event: PoliceOperationEvent,
): PoliceOperationState {
  if (state.stage === 'resolved' || state.stage === 'failed') return state;
  if (event.type === 'tick') {
    if (!Number.isFinite(event.seconds) || event.seconds <= 0) return state;
    const elapsedSec = state.elapsedSec + Math.min(event.seconds, 10);
    if (elapsedSec > getPoliceOperation(state.operationId).targetTimeSec * 2) {
      return { ...state, elapsedSec, stage: 'failed', result: 'failed' };
    }
    return { ...state, elapsedSec };
  }
  switch (event.type) {
    case 'accept':
      return state.stage === 'available' ? { ...state, stage: 'dispatched' } : state;
    case 'arrive':
      if (state.stage !== 'dispatched' && state.stage !== 'en-route') {
        return { ...state, procedureErrors: state.procedureErrors + 1 };
      }
      if (!Number.isFinite(event.distanceM) || event.distanceM > 35 || event.distanceM < 0) {
        return { ...state, stage: 'en-route' };
      }
      return { ...state, stage: 'on-scene', responseDistanceM: event.distanceM };
    case 'verify':
      if (state.stage !== 'on-scene') return { ...state, procedureErrors: state.procedureErrors + 1 };
      return event.confirmed
        ? { ...state, plateVerified: true }
        : { ...state, procedureErrors: state.procedureErrors + 1 };
    case 'suspect-stopped':
      if (state.stage !== 'on-scene' || !getPoliceOperation(state.operationId).requiresSuspect || !state.plateVerified) {
        return { ...state, procedureErrors: state.procedureErrors + 1 };
      }
      return event.safe
        ? { ...state, suspectStopped: true }
        : { ...state, civilianSafetyIncidents: state.civilianSafetyIncidents + 1 };
    case 'scene-secured':
      if (state.stage !== 'on-scene') return { ...state, procedureErrors: state.procedureErrors + 1 };
      if (!event.civiliansSafe) return { ...state, civilianSafetyIncidents: state.civilianSafetyIncidents + 1 };
      return { ...state, sceneSecured: true };
    case 'abandon':
      return { ...state, stage: 'failed', result: 'failed' };
    default:
      return state;
  }
}

export function completePoliceOperation(state: PoliceOperationState): PoliceOperationState {
  if (state.stage !== 'on-scene') return state;
  const definition = getPoliceOperation(state.operationId);
  const objectiveComplete = definition.requiresSuspect
    ? state.plateVerified && state.suspectStopped
    : state.sceneSecured;
  if (!objectiveComplete || state.civilianSafetyIncidents > 0) {
    return { ...state, stage: 'failed', result: 'failed' };
  }
  return { ...state, stage: 'resolved', result: 'success' };
}

export function evaluatePoliceOperation(state: PoliceOperationState): PoliceOperationDebrief {
  const definition = getPoliceOperation(state.operationId);
  const response = state.responseDistanceM === null ? definition.targetTimeSec * 2 : state.elapsedSec;
  const speedScore = Math.max(0, 30 - Math.round((response / definition.targetTimeSec) * 15));
  const procedureScore = Math.max(0, 30 - state.procedureErrors * 10);
  const safetyScore = state.civilianSafetyIncidents === 0 ? 40 : 0;
  const score = speedScore + procedureScore + safetyScore;
  const grade: PoliceOperationDebrief['grade'] =
    score >= 90 ? 'A' : score >= 75 ? 'B' : score >= 60 ? 'C' : score >= 40 ? 'D' : 'F';
  const success = state.result === 'success';
  const rewardMk = success ? Math.round(definition.rewardMk * score / 100) : 0;
  return {
    score,
    grade,
    rewardMk,
    responseTimeSec: state.elapsedSec,
    procedureErrors: state.procedureErrors,
    civilianSafetyIncidents: state.civilianSafetyIncidents,
    summary: success ? 'Operation completed. Review response time, procedure and civilian safety.' : 'Operation unsuccessful. Review the outstanding objectives and operational conduct.',
  };
}
