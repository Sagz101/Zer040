/**
 * FineLedger: integer Malawian Kwacha (MK) fine store with immutable frozen audit entries
 * (max 200 entries) and Clean Slate Full (100%) / Partial (50%) waivers.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus, WaiverTier } from './eventBus';

export type LedgerAction = 'RECORD' | 'WAIVE_FULL' | 'WAIVE_PARTIAL' | 'PAY' | 'SYNC';

export interface LedgerAuditEntry {
  readonly id: number;
  readonly action: LedgerAction;
  readonly reason: string;
  readonly deltaMk: number;
  readonly balanceAfterMk: number;
  readonly timestampSec: number;
}

export interface PersistedFineLedgerState {
  outstandingMk: number;
  totalRecordedMk: number;
  totalWaivedMk: number;
  totalPaidMk: number;
  nextEntryId: number;
  auditLog: Array<{
    id: number;
    action: LedgerAction;
    reason: string;
    deltaMk: number;
    balanceAfterMk: number;
    timestampSec: number;
  }>;
}

function clampIntMk(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(
    AMBUSH_CONFIG.ledger.minBalanceMk,
    Math.min(AMBUSH_CONFIG.ledger.maxBalanceMk, Math.round(value)),
  );
}

export class FineLedger {
  private outstandingMk = 0;
  private totalRecordedMk = 0;
  private totalWaivedMk = 0;
  private totalPaidMk = 0;
  private nextEntryId = 1;
  private readonly auditLog: LedgerAuditEntry[] = [];
  private readonly bus?: AmbushEventBus;

  constructor(bus?: AmbushEventBus) {
    this.bus = bus;
  }

  public getOutstandingMk(): number {
    return this.outstandingMk;
  }

  public getTotalWaivedMk(): number {
    return this.totalWaivedMk;
  }

  public getAuditLog(): readonly LedgerAuditEntry[] {
    return this.auditLog;
  }

  private pushAudit(action: LedgerAction, reason: string, deltaMk: number, timestampSec: number): void {
    const entry: LedgerAuditEntry = Object.freeze({
      id: this.nextEntryId++,
      action,
      reason,
      deltaMk,
      balanceAfterMk: this.outstandingMk,
      timestampSec: Number(timestampSec.toFixed(2)),
    });
    this.auditLog.push(entry);
    while (this.auditLog.length > AMBUSH_CONFIG.ledger.maxAuditEntries) {
      this.auditLog.shift();
    }
  }

  public recordFine(amountMk: number, reason: string, nowSec: number): number {
    const clean = clampIntMk(amountMk);
    if (clean <= 0) return this.outstandingMk;
    this.outstandingMk = clampIntMk(this.outstandingMk + clean);
    this.totalRecordedMk = clampIntMk(this.totalRecordedMk + clean);
    this.pushAudit('RECORD', reason, clean, nowSec);
    this.bus?.emit('ledger:updated', {
      action: 'RECORD',
      deltaMk: clean,
      outstandingMk: this.outstandingMk,
      auditCount: this.auditLog.length,
    });
    return this.outstandingMk;
  }

  public applyWaiver(tier: WaiverTier, nowSec: number): { waivedMk: number; remainingMk: number } {
    if (this.outstandingMk <= 0) {
      return { waivedMk: 0, remainingMk: 0 };
    }
    const ratio =
      tier === 'FULL'
        ? AMBUSH_CONFIG.police.fullWaiverRatio
        : AMBUSH_CONFIG.police.partialWaiverRatio;
    const waivedMk = clampIntMk(Math.floor(this.outstandingMk * ratio));
    this.outstandingMk = clampIntMk(this.outstandingMk - waivedMk);
    this.totalWaivedMk = clampIntMk(this.totalWaivedMk + waivedMk);
    const action: LedgerAction = tier === 'FULL' ? 'WAIVE_FULL' : 'WAIVE_PARTIAL';
    this.pushAudit(action, tier === 'FULL' ? '990 Clean Slate Full Waiver' : '990 Partial Waiver', -waivedMk, nowSec);
    this.bus?.emit('ledger:updated', {
      action: tier === 'FULL' ? 'WAIVE_FULL' : 'WAIVE_PARTIAL',
      deltaMk: -waivedMk,
      outstandingMk: this.outstandingMk,
      auditCount: this.auditLog.length,
    });
    return { waivedMk, remainingMk: this.outstandingMk };
  }

  public payFines(amountMk: number, reason: string, nowSec: number): number {
    const clean = Math.min(this.outstandingMk, clampIntMk(amountMk));
    if (clean <= 0) return this.outstandingMk;
    this.outstandingMk = clampIntMk(this.outstandingMk - clean);
    this.totalPaidMk = clampIntMk(this.totalPaidMk + clean);
    this.pushAudit('PAY', reason, -clean, nowSec);
    this.bus?.emit('ledger:updated', {
      action: 'PAY',
      deltaMk: -clean,
      outstandingMk: this.outstandingMk,
      auditCount: this.auditLog.length,
    });
    return this.outstandingMk;
  }

  public syncExternalTotal(targetOutstandingMk: number, nowSec: number, reason = 'Engine sync'): void {
    const clamped = clampIntMk(targetOutstandingMk);
    if (clamped === this.outstandingMk) return;
    const delta = clamped - this.outstandingMk;
    this.outstandingMk = clamped;
    this.pushAudit('SYNC', reason, delta, nowSec);
  }

  public reset(): void {
    this.outstandingMk = 0;
    this.totalRecordedMk = 0;
    this.totalWaivedMk = 0;
    this.totalPaidMk = 0;
    this.nextEntryId = 1;
    this.auditLog.length = 0;
  }

  public serialize(): PersistedFineLedgerState {
    return {
      outstandingMk: this.outstandingMk,
      totalRecordedMk: this.totalRecordedMk,
      totalWaivedMk: this.totalWaivedMk,
      totalPaidMk: this.totalPaidMk,
      nextEntryId: this.nextEntryId,
      auditLog: this.auditLog.map((e) => ({ ...e })),
    };
  }

  public restore(data?: Partial<PersistedFineLedgerState> | null): void {
    this.reset();
    if (!data) return;
    this.outstandingMk = clampIntMk(data.outstandingMk ?? 0);
    this.totalRecordedMk = clampIntMk(data.totalRecordedMk ?? 0);
    this.totalWaivedMk = clampIntMk(data.totalWaivedMk ?? 0);
    this.totalPaidMk = clampIntMk(data.totalPaidMk ?? 0);
    this.nextEntryId = Math.max(1, Math.round(data.nextEntryId ?? 1));
    if (Array.isArray(data.auditLog)) {
      const slice = data.auditLog.slice(-AMBUSH_CONFIG.ledger.maxAuditEntries);
      for (const raw of slice) {
        if (!raw || typeof raw.reason !== 'string') continue;
        this.auditLog.push(
          Object.freeze({
            id: typeof raw.id === 'number' ? raw.id : this.nextEntryId++,
            action: raw.action ?? 'SYNC',
            reason: raw.reason.slice(0, 120),
            deltaMk: clampIntMk(Math.abs(raw.deltaMk ?? 0)) * ((raw.deltaMk ?? 0) < 0 ? -1 : 1),
            balanceAfterMk: clampIntMk(raw.balanceAfterMk ?? 0),
            timestampSec: Number.isFinite(raw.timestampSec) ? raw.timestampSec : 0,
          }),
        );
      }
    }
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public dispose(): void {}

  public deserialize(data?: Partial<PersistedFineLedgerState> | null): void {
    this.restore(data);
  }
}
