import type { AircraftKind } from './flightPhysics';

export type SearchPhase = 'track' | 'lost-contact' | 'sector-search' | 'reacquire' | 'stand-down';
export type SearchUnitRole = 'ground-patrol' | 'interceptor' | 'aerial-spotter';
export interface SearchContact { x:number; z:number; confidence:number; observedAt:number }
export interface SearchUnit { id:string; role:SearchUnitRole; x:number; z:number; }
export interface SearchAssignment { unitId:string; role:SearchUnitRole; targetX:number; targetZ:number; priority:number; }

const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
/** Converts a last-known contact and elapsed time into a deterministic, bounded search sector. */
export function buildSearchAssignments(contact:SearchContact, units:SearchUnit[], now:number):SearchAssignment[] {
  const age=Math.max(0,now-contact.observedAt);
  const confidence=clamp(contact.confidence,0,100)/100;
  const uncertainty=clamp(18+age*0.045+(1-confidence)*115,18,190);
  const directions=[0,Math.PI/2,Math.PI,Math.PI*1.5];
  const ranked=[...units].sort((a,b)=>a.role===b.role? a.id.localeCompare(b.id):a.role==='aerial-spotter'?-1:b.role==='aerial-spotter'?1:a.role==='interceptor'?-1:1);
  return ranked.map((unit,index)=>{
    const angle=directions[index%directions.length];
    const radius=uncertainty*(unit.role==='aerial-spotter'?0.9:unit.role==='interceptor'?0.55:1.15);
    return {unitId:unit.id,role:unit.role,targetX:contact.x+Math.cos(angle)*radius,targetZ:contact.z+Math.sin(angle)*radius,priority:clamp(Math.round(confidence*70+(unit.role==='interceptor'?20:unit.role==='aerial-spotter'?15:0)-age/30),1,100)};
  });
}

export interface CareerMission { id:string; title:string; type:'pursuit'|'courier'|'air-ops'|'evidence'|'convoy'; requiredRank:number; prerequisite?:string; reward:number; }
export const CAREER_MISSIONS:readonly CareerMission[]=[
 {id:'market-ledger',title:'Market Ledger',type:'evidence',requiredRank:1,reward:1200},
 {id:'m1-intercept',title:'M1 Intercept',type:'pursuit',requiredRank:2,prerequisite:'market-ledger',reward:2200},
 {id:'north-courier',title:'Northern Courier',type:'courier',requiredRank:3,prerequisite:'m1-intercept',reward:3200},
 {id:'chisamba-flight',title:'Chisamba Flight',type:'air-ops',requiredRank:4,prerequisite:'north-courier',reward:5000},
 {id:'lake-convoy',title:'Lakeshore Convoy',type:'convoy',requiredRank:5,prerequisite:'chisamba-flight',reward:7000},
];
export function getCareerMissionAvailability(completed:string[],rank:number):Array<CareerMission&{unlocked:boolean;reason:string|null}>{
 const done=new Set(completed);
 return CAREER_MISSIONS.map(m=>{const unlocked=rank>=m.requiredRank&&(!m.prerequisite||done.has(m.prerequisite));return {...m,unlocked,reason:unlocked?null:rank<m.requiredRank?`Requires career rank ${m.requiredRank}`:`Complete ${m.prerequisite}`};});
}

export type FlightChecklistItem='preflight'|'fuel'|'controls'|'flaps'|'gear'|'runway'|'rotation'|'climb'|'approach'|'landing'|'shutdown';
export interface FlightChecklistState { aircraft:AircraftKind; completed:FlightChecklistItem[]; airborne:boolean; gearDown:boolean; flapsSet:boolean; fuelPct:number; airspeedMs:number; }
export interface ChecklistResult { ready:boolean; missing:FlightChecklistItem[]; warnings:string[]; }
/** Checklist gates differ for ground departure and landing; never silently clears pilot selections. */
export function evaluateFlightChecklist(s:FlightChecklistState,phase:'departure'|'landing'|'shutdown'):ChecklistResult{
 const done=new Set(s.completed); const missing:FlightChecklistItem[]=[]; const warnings:string[]=[];
 if(phase==='departure'){
  for(const item of ['preflight','fuel','controls','runway'] as FlightChecklistItem[])if(!done.has(item))missing.push(item);
  if(s.fuelPct<15)warnings.push('Fuel below 15%');
  if(s.airborne)warnings.push('Aircraft is already airborne');
 }else if(phase==='landing'){
  for(const item of ['approach','landing'] as FlightChecklistItem[])if(!done.has(item))missing.push(item);
  if(!s.gearDown)warnings.push('Landing gear is not down');
  if(!s.flapsSet)warnings.push('Landing configuration not selected');
  if(!s.airborne)warnings.push('Aircraft is not airborne');
 }else{
  if(!done.has('shutdown'))missing.push('shutdown');
  if(s.airborne)warnings.push('Shutdown prohibited while airborne');
 }
 return {ready:missing.length===0&&warnings.length===0,missing,warnings};
}
