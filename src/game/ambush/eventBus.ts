/**
 * Strictly typed internal EventBus for Rural Bandit Ambush subsystems.
 */

export type AmbushPhase = 'IDLE' | 'WARNING' | 'AMBUSH' | 'RESOLUTION' | 'COOLDOWN';

export type AmbushOutcome = 'NONE' | 'ESCAPED' | 'POLICE_RESCUED' | 'HIJACKED' | 'ABORTED';

export type BanditRole = 'BLOCKER' | 'CHASER' | 'SHOOTER' | 'FLANKER';

export type SubsystemHitKind = 'wheel' | 'window' | 'engine' | 'fuel';

export type WaiverTier = 'FULL' | 'PARTIAL';

export interface AmbushEventMap {
  'director:candidateEvaluated': {
    eligible: boolean;
    reason: string;
    isRural: boolean;
    roadName: string;
  };
  'ambush:phaseChanged': {
    from: AmbushPhase;
    to: AmbushPhase;
    outcome: AmbushOutcome;
    corridorId: string;
  };
  'ambush:started': {
    corridorId: string;
    corridorName: string;
    banditCount: number;
    nightBonus: boolean;
  };
  'ambush:resolved': {
    outcome: AmbushOutcome;
    durationSec: number;
    hijackPeakPct: number;
    shotsFired: number;
    hitsLanded: number;
  };
  'bandit:telegraph': {
    agentId: number;
    role: BanditRole;
    distanceM: number;
  };
  'weapon:shotFired': {
    agentId: number;
    x: number;
    y: number;
    z: number;
    targetX: number;
    targetZ: number;
  };
  'vehicle:subsystemHit': {
    kind: SubsystemHitKind;
    wheelIndex?: 0 | 1 | 2 | 3;
    remainingPct: number;
    fuelLeaking: boolean;
  };
  'vehicle:repaired': {
    source: 'garage' | 'fuelStop' | 'hijackRecovery' | 'reset';
  };
  'hijack:progress': {
    meterPct: number;
    inGrace: boolean;
  };
  'police:callAttempt': {
    accepted: boolean;
    signalBars: number;
    reason: string;
    etaSec: number | null;
  };
  'police:arrived': {
    tier: WaiverTier;
    waivedMk: number;
    remainingMk: number;
    cleanSlateActive: boolean;
  };
  'police:falseReport': {
    amountMk: number;
    totalOutstandingMk: number;
  };
  'ledger:updated': {
    action: 'RECORD' | 'WAIVE_FULL' | 'WAIVE_PARTIAL' | 'PAY';
    deltaMk: number;
    outstandingMk: number;
    auditCount: number;
  };
}

export type AmbushEventName = keyof AmbushEventMap;
export type AmbushEventListener<K extends AmbushEventName> = (payload: AmbushEventMap[K]) => void;

export class AmbushEventBus {
  private listeners = new Map<AmbushEventName, Set<AmbushEventListener<AmbushEventName>>>();

  public on<K extends AmbushEventName>(event: K, listener: AmbushEventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    const wrapped = listener as AmbushEventListener<AmbushEventName>;
    set.add(wrapped);
    return () => {
      const current = this.listeners.get(event);
      if (!current) return;
      current.delete(wrapped);
      if (current.size === 0) {
        this.listeners.delete(event);
      }
    };
  }

  public emit<K extends AmbushEventName>(event: K, payload: AmbushEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set || set.size === 0) return;
    for (const listener of set) {
      (listener as AmbushEventListener<K>)(payload);
    }
  }

  public getListenerCount(event?: AmbushEventName): number {
    if (event) {
      return this.listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const set of this.listeners.values()) {
      total += set.size;
    }
    return total;
  }

  public clear(): void {
    this.listeners.clear();
  }
}
