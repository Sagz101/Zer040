/**
 * AmbushTelemetry: aggregates counters and bounded event history via AmbushEventBus.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus } from './eventBus';

export interface AmbushTelemetryCounters {
  triggers: number;
  escapes: number;
  policeRescues: number;
  hijacks: number;
  falseReports: number;
  fullWaivers: number;
  partialWaivers: number;
  shotsFired: number;
  subsystemHits: number;
}

export class AmbushTelemetry {
  private readonly counters: AmbushTelemetryCounters = {
    triggers: 0,
    escapes: 0,
    policeRescues: 0,
    hijacks: 0,
    falseReports: 0,
    fullWaivers: 0,
    partialWaivers: 0,
    shotsFired: 0,
    subsystemHits: 0,
  };
  private readonly recentEvents: string[] = [];
  private readonly unsubscribers: Array<() => void> = [];

  constructor(bus: AmbushEventBus) {
    this.unsubscribers.push(
      bus.on('ambush:started', (p) => {
        this.counters.triggers++;
        this.pushLog(`Ambush started @ ${p.corridorName}`);
      }),
      bus.on('ambush:resolved', (p) => {
        if (p.outcome === 'ESCAPED') this.counters.escapes++;
        else if (p.outcome === 'POLICE_RESCUED') this.counters.policeRescues++;
        else if (p.outcome === 'HIJACKED') this.counters.hijacks++;
        this.pushLog(`Resolved: ${p.outcome} (${p.durationSec}s)`);
      }),
      bus.on('weapon:shotFired', () => {
        this.counters.shotsFired++;
      }),
      bus.on('vehicle:subsystemHit', (p) => {
        this.counters.subsystemHits++;
        this.pushLog(`Hit: ${p.kind} (${Math.round(p.remainingPct)}%)`);
      }),
      bus.on('police:falseReport', (p) => {
        this.counters.falseReports++;
        this.pushLog(`False 990 report (+MK ${p.amountMk})`);
      }),
      bus.on('police:arrived', (p) => {
        if (p.tier === 'FULL') this.counters.fullWaivers++;
        else this.counters.partialWaivers++;
        this.pushLog(`990 arrived (${p.tier}, waived MK ${p.waivedMk})`);
      }),
    );
  }

  private pushLog(msg: string): void {
    this.recentEvents.push(msg);
    while (this.recentEvents.length > AMBUSH_CONFIG.telemetry.maxRecentEvents) {
      this.recentEvents.shift();
    }
  }

  public getCounters(): AmbushTelemetryCounters {
    return { ...this.counters };
  }

  public getRecentEvents(): readonly string[] {
    return this.recentEvents;
  }

  public restoreCounters(data?: Partial<AmbushTelemetryCounters> | null): void {
    if (!data) return;
    (Object.keys(this.counters) as Array<keyof AmbushTelemetryCounters>).forEach((k) => {
      const v = data[k];
      if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
        this.counters[k] = Math.round(v);
      }
    });
  }

  public reset(): void {
    (Object.keys(this.counters) as Array<keyof AmbushTelemetryCounters>).forEach((k) => {
      this.counters[k] = 0;
    });
    this.recentEvents.length = 0;
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public serialize(): AmbushTelemetryCounters {
    return this.getCounters();
  }

  public deserialize(data?: Partial<AmbushTelemetryCounters> | null): void {
    this.restoreCounters(data);
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) unsub();
    this.unsubscribers.length = 0;
  }
}
