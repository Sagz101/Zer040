export interface PlayerMotionInput { x:number;y:number;z:number;heading:number;speed:number;steer:number;health:number; }
export interface MotionValidation { accepted:boolean; value:PlayerMotionInput|null; reason:string|null; }
const finite=(v:unknown)=>typeof v==='number'&&Number.isFinite(v);
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
/** Rejects malformed packets and clamps plausible but out-of-range client telemetry. */
export function validatePlayerMotion(raw:Record<string,unknown>,previous:PlayerMotionInput):MotionValidation{
 const keys=['x','y','z','heading','speed','steer','health'] as const;
 if(keys.some(k=>raw[k]!==undefined&&!finite(raw[k])))return {accepted:false,value:null,reason:'Non-finite motion value'};
 const value:PlayerMotionInput={
  x:clamp(Number(raw.x??previous.x),-500,500),y:clamp(Number(raw.y??previous.y),-20,250),
  z:clamp(Number(raw.z??previous.z),-1200,600),heading:clamp(Number(raw.heading??previous.heading),-Math.PI*8,Math.PI*8),
  speed:clamp(Number(raw.speed??previous.speed),-15,160),steer:clamp(Number(raw.steer??previous.steer),-1,1),
  health:clamp(Number(raw.health??previous.health),0,100),
 };
 const displacement=Math.hypot(value.x-previous.x,value.y-previous.y,value.z-previous.z);
 if(displacement>Math.max(4,Math.abs(previous.speed)*0.12+3))return {accepted:false,value:null,reason:'Motion exceeds per-packet displacement budget'};
 return {accepted:true,value,reason:null};
}
export function validateOutcomeAuthority(role:string,status:string,winner:string):boolean{
 if(status!=='victory'&&status!=='failed')return false;
 const knownRole=['driver','police','directorate','driverPilot','navigatorCopilot','cargoLeader','scoutEscort'].includes(role);
 if(!knownRole)return false;
 if(status==='failed')return true;
 if(winner!=='driver'&&winner!=='law')return false;
 if(winner==='law')return role==='police'||role==='directorate';
 return role==='driver'||role==='driverPilot'||role==='cargoLeader';
}
export function computeServerReward(status:'victory'|'failed',mode:'coopEscape'|'coopConvoy'|'onlinePursuit'):number{
 if(status!=='victory')return 0;
 return mode==='coopConvoy'?45000:mode==='onlinePursuit'?30000:60000;
}


export interface SharedEntityMotion {
  x: number; y: number; z: number; heading: number; speed: number; steer: number; health: number;
}
export interface EntityMotionValidation {
  accepted: boolean;
  value: SharedEntityMotion | null;
  reason: string | null;
}

/** Validate a client-simulated entity against its last accepted server snapshot. */
export function validateSharedEntityMotion(
  raw: Record<string, unknown>,
  previous: SharedEntityMotion,
  maxSpeed: number,
): EntityMotionValidation {
  const keys = ['x', 'y', 'z', 'heading', 'speed', 'steer', 'health'] as const;
  if (keys.some((key) => raw[key] !== undefined && !finite(raw[key]))) {
    return { accepted: false, value: null, reason: 'Non-finite entity motion value' };
  }
  const value: SharedEntityMotion = {
    x: clamp(Number(raw.x ?? previous.x), -500, 500),
    y: clamp(Number(raw.y ?? previous.y), -20, 250),
    z: clamp(Number(raw.z ?? previous.z), -1200, 600),
    heading: clamp(Number(raw.heading ?? previous.heading), -Math.PI * 8, Math.PI * 8),
    speed: clamp(Number(raw.speed ?? previous.speed), -15, maxSpeed),
    steer: clamp(Number(raw.steer ?? previous.steer), -1, 1),
    health: clamp(Number(raw.health ?? previous.health), 0, 100),
  };
  const displacement = Math.hypot(value.x - previous.x, value.y - previous.y, value.z - previous.z);
  const displacementBudget = Math.max(4, Math.max(Math.abs(previous.speed), Math.abs(value.speed)) * 0.12 + 3);
  if (displacement > displacementBudget) {
    return { accepted: false, value: null, reason: 'Shared entity exceeded its movement budget' };
  }
  return { accepted: true, value, reason: null };
}

export function canUpdateOnlineObjective(
  role: string,
  objective: 'plateConfirmed' | 'handoffSent' | 'attemptingCapture',
): boolean {
  if (objective === 'plateConfirmed' || objective === 'handoffSent') return role === 'directorate';
  if (objective === 'attemptingCapture') return role === 'police';
  return false;
}

export function isConvoyArrival(position: { x: number; z: number; speed: number }): boolean {
  return position.z <= -430 && Math.abs(position.x) < 55 && Math.abs(position.speed) < 15;
}


export interface ExitCheckpoint {
  x: number;
  z: number;
  radius: number;
}
export function isWithinExitCheckpoint(
  position: { x: number; z: number; speed: number },
  checkpoint: ExitCheckpoint,
  speedLimit = 18,
): boolean {
  return Math.hypot(position.x - checkpoint.x, position.z - checkpoint.z) <= checkpoint.radius &&
    Math.abs(position.speed) <= speedLimit;
}

export interface OnlinePursuitOutcomeState {
  driverZ: number;
  policeCaptureProgress: number;
}
export interface ServerPursuitOutcome {
  status: 'victory' | 'failed';
  winnerFaction: 'driver' | 'law';
  reason: 'suspectEscaped' | 'captured';
}
export function resolveOnlinePursuitOutcome(state: OnlinePursuitOutcomeState): ServerPursuitOutcome | null {
  if (state.driverZ <= -438) {
    return { status: 'failed', winnerFaction: 'driver', reason: 'suspectEscaped' };
  }
  if (state.policeCaptureProgress >= 100) {
    return { status: 'victory', winnerFaction: 'law', reason: 'captured' };
  }
  return null;
}
