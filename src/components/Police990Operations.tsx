import { useEffect, useRef, useState } from 'react';
import type { TelemetrySnapshot } from '../types/game';
import {
  completePoliceOperation,
  createPoliceOperation,
  evaluatePoliceOperation,
  getPoliceOperation,
  POLICE_OPERATIONS,
  stepPoliceOperation,
  type PoliceOperationId,
  type PoliceOperationState,
} from '../game/policeCareerOperations';

interface Props {
  telemetry: TelemetrySnapshot;
  language: 'en' | 'ny';
  onDispatch: (operationTitle: string, objective?: { x: number; z: number }) => void;
  onVerifyPlate: () => void;
  onOrderStop: () => void;
  onClearObjective: () => void;
}

export function Police990Operations({ telemetry, language, onDispatch, onVerifyPlate, onOrderStop, onClearObjective }: Props) {
  const [operationId, setOperationId] = useState<PoliceOperationId>('vehicle-theft');
  const [operation, setOperation] = useState<PoliceOperationState>(() => createPoliceOperation('vehicle-theft'));
  const [debrief, setDebrief] = useState<ReturnType<typeof evaluatePoliceOperation> | null>(null);
  const clearObjectiveRef = useRef(onClearObjective);
  clearObjectiveRef.current = onClearObjective;
  const previousRunTime = useRef(telemetry.runElapsedSec);
  const definition = getPoliceOperation(operationId);
  const objectivePoint = operationId === 'road-collision' ? { x: 0, z: 175 } : { x: 0, z: 420 };
  const objectiveDistance = definition.requiresSuspect
    ? telemetry.suspectDistM
    : Math.hypot(telemetry.playerX - objectivePoint.x, telemetry.playerZ - objectivePoint.z);
  const ny = language === 'ny';

  useEffect(() => {
    const delta = Math.max(0, Math.min(2, telemetry.runElapsedSec - previousRunTime.current));
    previousRunTime.current = telemetry.runElapsedSec;
    if (delta > 0 && operation.stage !== 'available' && operation.stage !== 'resolved' && operation.stage !== 'failed') {
      setOperation((current) => stepPoliceOperation(current, { type: 'tick', seconds: delta }));
    }
  }, [telemetry.runElapsedSec, operation.stage]);

  useEffect(() => {
    if (operation.stage !== 'dispatched' && operation.stage !== 'en-route') return;
    if (objectiveDistance !== null && objectiveDistance <= 35) {
      setOperation((current) => stepPoliceOperation(current, { type: 'arrive', distanceM: objectiveDistance ?? 999 }));
    }
  }, [objectiveDistance, operation.stage]);

  useEffect(() => {
    if (operation.stage !== 'on-scene') return;
    if (telemetry.plateConfirmed && telemetry.scanTargetIsSuspect && !operation.plateVerified) {
      setOperation((current) => stepPoliceOperation(current, { type: 'verify', confirmed: true }));
    }
    if (definition.requiresSuspect && operation.plateVerified && telemetry.policePullOverSent &&
      telemetry.suspectDistM !== null && telemetry.suspectDistM <= 7 && telemetry.speedKmh < 12 && !operation.suspectStopped) {
      setOperation((current) => stepPoliceOperation(current, { type: 'suspect-stopped', safe: true }));
    }
  }, [telemetry.plateConfirmed, telemetry.scanTargetIsSuspect, telemetry.policePullOverSent, telemetry.suspectDistM, telemetry.speedKmh, operation.stage, operation.plateVerified, operation.suspectStopped, definition.requiresSuspect]);

  const choose = (id: PoliceOperationId) => {
    setOperationId(id);
    setOperation(createPoliceOperation(id));
    setDebrief(null);
  };
  const accept = () => {
    setOperation((current) => stepPoliceOperation(current, { type: 'accept' }));
    onDispatch(definition.title, definition.requiresSuspect ? undefined : objectivePoint);
  };
  const verify = () => {
    const confirmed = telemetry.scanTargetIsSuspect && telemetry.scanProgressPct >= 35;
    setOperation((current) => stepPoliceOperation(current, { type: 'verify', confirmed }));
    if (confirmed) onVerifyPlate();
  };
  const finish = () => {
    const secured = definition.requiresSuspect ? operation : stepPoliceOperation(operation, { type: 'scene-secured', civiliansSafe: true });
    const result = completePoliceOperation(secured);
    setOperation(result);
    setDebrief(evaluatePoliceOperation(result));
  };
  useEffect(() => {
    if (operation.stage === 'resolved' || operation.stage === 'failed') clearObjectiveRef.current();
  }, [operation.stage]);

  const stageLabel: Record<PoliceOperationState['stage'], string> = {
    available: ny ? 'Yakonzeka kutumizidwa' : 'READY FOR DISPATCH',
    dispatched: ny ? 'Yatumizidwa' : 'DISPATCHED',
    'en-route': ny ? 'Paulendo' : 'EN ROUTE',
    'on-scene': ny ? 'Pamalo a chochitika' : 'ON SCENE',
    resolved: ny ? 'Yamalizidwa' : 'COMPLETED',
    failed: ny ? 'Yalephera' : 'FAILED',
  };
  const buttonClass = 'rounded-lg border border-cyan-300/35 bg-cyan-300/10 px-3 py-2 text-xs font-bold text-cyan-100 hover:bg-cyan-300/20 disabled:cursor-not-allowed disabled:opacity-40';
  return (
    <section data-testid="police-990-operations" className="pointer-events-auto fixed left-3 top-24 z-[80] w-[min(340px,calc(100vw-24px))] overflow-hidden rounded-2xl border border-cyan-300/25 bg-[#07151c]/95 text-white shadow-[0_18px_60px_rgba(0,0,0,.48)] backdrop-blur-xl">
      <header className="flex items-center justify-between border-b border-white/10 bg-gradient-to-r from-cyan-950/90 to-slate-900/90 px-4 py-3">
        <div><div className="text-[10px] font-bold tracking-[.22em] text-cyan-300">MALAWI POLICE · 990</div><div className="mt-0.5 text-sm font-black tracking-wide">OPERATIONS CONTROL</div></div>
        <span className="rounded-md border border-cyan-300/30 bg-cyan-300/10 px-2 py-1 font-mono text-[10px] text-cyan-200">{stageLabel[operation.stage]}</span>
      </header>
      <div className="space-y-3 p-3">
        {operation.stage === 'available' && (
          <div className="grid grid-cols-2 gap-1.5">
            {POLICE_OPERATIONS.map((item) => <button key={item.id} type="button" onClick={() => choose(item.id)} className={`rounded-lg border px-2 py-2 text-left text-[10px] font-bold ${item.id === operationId ? 'border-amber-300/60 bg-amber-300/10 text-amber-100' : 'border-white/10 bg-white/5 text-slate-300'}`}>{item.callSign} · {item.title}</button>)}
          </div>
        )}
        <div><div className="text-sm font-bold">{definition.title}</div><p className="mt-1 text-xs leading-relaxed text-slate-300">{ny ? definition.dispatchText : definition.briefing}</p></div>
        <div className="rounded-lg border border-white/10 bg-black/25 p-2.5">
          <div className="mb-1 text-[9px] font-bold tracking-[.18em] text-slate-400">ACTIVE OBJECTIVE</div>
          <div className="text-xs text-white">{definition.objective}</div>
          <div className="mt-2 flex justify-between text-[10px] text-slate-400"><span>Suspect range</span><span className="font-mono text-slate-200">{objectiveDistance === null ? 'NO CONTACT' : `${Math.round(objectiveDistance)} m`}</span></div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${Math.min(100, (operation.elapsedSec / definition.targetTimeSec) * 100)}%` }}/></div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {operation.stage === 'available' && <button type="button" className={buttonClass} onClick={accept}>ACCEPT DISPATCH</button>}
          {(operation.stage === 'dispatched' || operation.stage === 'en-route') && definition.requiresSuspect && <button type="button" className={buttonClass} onClick={onOrderStop}>REQUEST SUSPECT STOP</button>}
          {operation.stage === 'on-scene' && definition.requiresSuspect && !operation.plateVerified && <button type="button" className={buttonClass} onClick={verify}>VERIFY REGISTRATION</button>}
          {operation.stage === 'on-scene' && definition.requiresSuspect && operation.plateVerified && !operation.suspectStopped && <button type="button" className={buttonClass} onClick={onOrderStop}>ORDER SAFE STOP</button>}
          {operation.stage === 'on-scene' && (!definition.requiresSuspect || operation.suspectStopped) && <button type="button" className={buttonClass} onClick={finish}>SECURE / COMPLETE</button>}
          {(operation.stage === 'dispatched' || operation.stage === 'en-route' || operation.stage === 'on-scene') && <button type="button" className="rounded-lg border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-bold text-red-200" onClick={() => setOperation((current) => stepPoliceOperation(current, { type: 'abandon' }))}>ABORT</button>}
        </div>
        {operation.stage === 'on-scene' && <div className="text-[10px] text-emerald-200">{operation.plateVerified ? '✓ Registration confirmed' : '1. Confirm the vehicle registration'} · {operation.suspectStopped ? '✓ Safe stop completed' : '2. Secure the suspect safely'}</div>}
        {debrief && <div className="rounded-lg border border-emerald-300/25 bg-emerald-400/10 p-3 text-xs"><div className="font-black text-emerald-200">DEBRIEF · GRADE {debrief.grade} · {debrief.score}/100</div><div className="mt-1 text-slate-200">{debrief.summary}</div><div className="mt-1 font-bold text-amber-200">Reward: MWK {debrief.rewardMk.toLocaleString()}</div></div>}
      </div>
    </section>
  );
}
