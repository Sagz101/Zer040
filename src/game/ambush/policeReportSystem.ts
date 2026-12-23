/**
 * PoliceReportSystem: Police 990 Dispatch with 0-4 signal bars, 3-attempt zero-signal lockout (20s),
 * bounded ETA [30, 120]s, Clean Slate 100% / 50% waivers, and false-report anti-exploit penalty (2x).
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus, AmbushPhase, WaiverTier } from './eventBus';
import type { FineLedger } from './fineLedger';
import type { SeededRng } from './rng';
import { getCellularSignalBars } from './ruralMapQueries';

export type PoliceReportStatus = 'IDLE' | 'DISPATCHED' | 'LOCKED_OUT';

export type PoliceCallFailureReason =
  | 'DISPATCHED'
  | 'NO_SIGNAL'
  | 'LOCKED_OUT'
  | 'ALREADY_DISPATCHED'
  | 'FALSE_REPORT';

export interface PoliceCallResult {
  accepted: boolean;
  reason: PoliceCallFailureReason;
  etaSec: number | null;
  signalBars: 0 | 1 | 2 | 3 | 4;
  attemptsRemaining: number;
  lockoutRemainingSec: number;
  falseReportFineMk: number;
}

export interface PoliceArrivalEffect {
  tier: WaiverTier;
  waivedMk: number;
  remainingMk: number;
  pursuitSuppressSec: number;
}

export interface PersistedPoliceState {
  zeroSignalAttempts: number;
  lockoutRemainingSec: number;
  cleanSlateCooldownSec: number;
  lastWaiverTier: WaiverTier | null;
}

export class PoliceReportSystem {
  private readonly bus: AmbushEventBus;
  private status: PoliceReportStatus = 'IDLE';
  private etaRemainingSec = 0;
  private lockoutRemainingSec = 0;
  private cleanSlateCooldownSec = 0;
  private zeroSignalAttempts = 0;
  private currentSignalBars: 0 | 1 | 2 | 3 | 4 = 4;
  private signalOverrideBars: number | null = null;
  private lastWaiverTier: WaiverTier | null = null;
  private pendingArrival: PoliceArrivalEffect | null = null;

  constructor(bus: AmbushEventBus) {
    this.bus = bus;
  }

  public getStatus(): PoliceReportStatus {
    return this.status;
  }

  public getEtaRemainingSec(): number {
    return Math.max(0, this.etaRemainingSec);
  }

  public getLockoutRemainingSec(): number {
    return Math.max(0, this.lockoutRemainingSec);
  }

  public getCleanSlateCooldownSec(): number {
    return Math.max(0, this.cleanSlateCooldownSec);
  }

  public getSignalBars(): 0 | 1 | 2 | 3 | 4 {
    return this.currentSignalBars;
  }

  public getZeroSignalAttempts(): number {
    return this.zeroSignalAttempts;
  }

  public getSignalOverride(): number | null {
    return this.signalOverrideBars;
  }

  public setSignalOverride(bars: number | null): void {
    this.signalOverrideBars =
      bars === null || !Number.isFinite(bars)
        ? null
        : Math.max(0, Math.min(4, Math.round(bars)));
  }

  public consumePendingArrival(): PoliceArrivalEffect | null {
    const out = this.pendingArrival;
    this.pendingArrival = null;
    return out;
  }

  public updateSignalSample(playerX: number, playerZ: number): 0 | 1 | 2 | 3 | 4 {
    this.currentSignalBars = getCellularSignalBars(playerX, playerZ, this.signalOverrideBars);
    return this.currentSignalBars;
  }

  public attemptCall(
    playerX: number,
    playerZ: number,
    ambushPhase: AmbushPhase,
    ledger: FineLedger,
    nowSec: number,
    rng: SeededRng,
  ): PoliceCallResult {
    const cfg = AMBUSH_CONFIG.police;
    const bars = this.updateSignalSample(playerX, playerZ);

    if (this.lockoutRemainingSec > 0 || this.status === 'LOCKED_OUT') {
      const res: PoliceCallResult = {
        accepted: false,
        reason: 'LOCKED_OUT',
        etaSec: null,
        signalBars: bars,
        attemptsRemaining: 0,
        lockoutRemainingSec: Math.ceil(this.lockoutRemainingSec),
        falseReportFineMk: 0,
      };
      this.bus.emit('police:callAttempt', {
        accepted: false,
        signalBars: bars,
        reason: 'LOCKED_OUT',
        etaSec: null,
      });
      return res;
    }

    if (this.status === 'DISPATCHED') {
      const eta = Math.ceil(this.etaRemainingSec);
      return {
        accepted: false,
        reason: 'ALREADY_DISPATCHED',
        etaSec: eta,
        signalBars: bars,
        attemptsRemaining: Math.max(0, cfg.maxZeroSignalAttempts - this.zeroSignalAttempts),
        lockoutRemainingSec: 0,
        falseReportFineMk: 0,
      };
    }

    // Check cellular signal before dispatch
    if (bars <= 0) {
      this.zeroSignalAttempts++;
      const attemptsRemaining = Math.max(0, cfg.maxZeroSignalAttempts - this.zeroSignalAttempts);
      if (this.zeroSignalAttempts >= cfg.maxZeroSignalAttempts) {
        this.lockoutRemainingSec = cfg.lockoutDurationSec;
        this.status = 'LOCKED_OUT';
        this.zeroSignalAttempts = 0;
        const lockedRes: PoliceCallResult = {
          accepted: false,
          reason: 'LOCKED_OUT',
          etaSec: null,
          signalBars: 0,
          attemptsRemaining: 0,
          lockoutRemainingSec: cfg.lockoutDurationSec,
          falseReportFineMk: 0,
        };
        this.bus.emit('police:callAttempt', {
          accepted: false,
          signalBars: 0,
          reason: 'LOCKED_OUT',
          etaSec: null,
        });
        return lockedRes;
      }

      const failRes: PoliceCallResult = {
        accepted: false,
        reason: 'NO_SIGNAL',
        etaSec: null,
        signalBars: 0,
        attemptsRemaining,
        lockoutRemainingSec: 0,
        falseReportFineMk: 0,
      };
      this.bus.emit('police:callAttempt', {
        accepted: false,
        signalBars: 0,
        reason: 'NO_SIGNAL',
        etaSec: null,
      });
      return failRes;
    }

    // Valid signal -> anti-exploit check if not genuinely in WARNING or AMBUSH
    if (ambushPhase !== 'WARNING' && ambushPhase !== 'AMBUSH') {
      const fine = cfg.falseReportBaseFineMk * cfg.falseReportPenaltyMultiplier;
      const total = ledger.recordFine(fine, '990 False Report Penalty (x2)', nowSec);
      this.bus.emit('police:falseReport', {
        amountMk: fine,
        totalOutstandingMk: total,
      });
      this.bus.emit('police:callAttempt', {
        accepted: false,
        signalBars: bars,
        reason: 'FALSE_REPORT',
        etaSec: null,
      });
      return {
        accepted: false,
        reason: 'FALSE_REPORT',
        etaSec: null,
        signalBars: bars,
        attemptsRemaining: cfg.maxZeroSignalAttempts,
        lockoutRemainingSec: 0,
        falseReportFineMk: fine,
      };
    }

    // Genuine rural ambush 990 call accepted
    this.zeroSignalAttempts = 0;
    const rawEta =
      cfg.baseEtaSec + (4 - bars) * cfg.etaPerMissingSignalBarSec + rng.range(-6, 8);
    const boundedEta = Math.max(cfg.minEtaSec, Math.min(cfg.maxEtaSec, Math.round(rawEta)));
    this.etaRemainingSec = boundedEta;
    this.status = 'DISPATCHED';

    this.bus.emit('police:callAttempt', {
      accepted: true,
      signalBars: bars,
      reason: 'DISPATCHED',
      etaSec: boundedEta,
    });

    return {
      accepted: true,
      reason: 'DISPATCHED',
      etaSec: boundedEta,
      signalBars: bars,
      attemptsRemaining: cfg.maxZeroSignalAttempts,
      lockoutRemainingSec: 0,
      falseReportFineMk: 0,
    };
  }

  public step(
    dtSec: number,
    ambushPhase: AmbushPhase,
    ledger: FineLedger,
    nowSec: number,
    allowRewards = true,
  ): void {
    if (dtSec <= 0) return;

    if (this.cleanSlateCooldownSec > 0) {
      this.cleanSlateCooldownSec = Math.max(0, this.cleanSlateCooldownSec - dtSec);
    }

    if (this.lockoutRemainingSec > 0) {
      this.lockoutRemainingSec = Math.max(0, this.lockoutRemainingSec - dtSec);
      if (this.lockoutRemainingSec <= 0 && this.status === 'LOCKED_OUT') {
        this.status = 'IDLE';
      }
    }

    if (this.status === 'DISPATCHED') {
      if (ambushPhase !== 'WARNING' && ambushPhase !== 'AMBUSH') {
        // Player escaped or encounter ended before 990 arrived
        this.status = 'IDLE';
        this.etaRemainingSec = 0;
        return;
      }

      this.etaRemainingSec = Math.max(0, this.etaRemainingSec - dtSec);
      if (this.etaRemainingSec <= 0) {
        const tier: WaiverTier = this.cleanSlateCooldownSec <= 0 ? 'FULL' : 'PARTIAL';
        const waiver = allowRewards
          ? ledger.applyWaiver(tier, nowSec)
          : { waivedMk: 0, remainingMk: ledger.getOutstandingMk() };
        if (allowRewards && tier === 'FULL') {
          this.cleanSlateCooldownSec = AMBUSH_CONFIG.police.cleanSlateCooldownSec;
        }
        this.lastWaiverTier = allowRewards ? tier : null;
        this.status = 'IDLE';
        this.pendingArrival = {
          tier,
          waivedMk: waiver.waivedMk,
          remainingMk: waiver.remainingMk,
          pursuitSuppressSec: AMBUSH_CONFIG.police.minResolutionPursuitSuppressSec,
        };
        this.bus.emit('police:arrived', {
          tier,
          waivedMk: waiver.waivedMk,
          remainingMk: waiver.remainingMk,
          cleanSlateActive: this.cleanSlateCooldownSec > 0,
        });
      }
    }
  }

  public resetTransient(): void {
    this.status = this.lockoutRemainingSec > 0 ? 'LOCKED_OUT' : 'IDLE';
    this.etaRemainingSec = 0;
    this.pendingArrival = null;
  }

  public resetAll(): void {
    this.status = 'IDLE';
    this.etaRemainingSec = 0;
    this.lockoutRemainingSec = 0;
    this.cleanSlateCooldownSec = 0;
    this.zeroSignalAttempts = 0;
    this.lastWaiverTier = null;
    this.pendingArrival = null;
  }

  public serialize(): PersistedPoliceState {
    return {
      zeroSignalAttempts: this.zeroSignalAttempts,
      lockoutRemainingSec: Math.round(this.lockoutRemainingSec),
      cleanSlateCooldownSec: Math.round(this.cleanSlateCooldownSec),
      lastWaiverTier: this.lastWaiverTier,
    };
  }

  public restore(data?: Partial<PersistedPoliceState> | null): void {
    this.resetAll();
    if (!data) return;
    this.zeroSignalAttempts = Math.max(0, Math.round(data.zeroSignalAttempts ?? 0));
    this.lockoutRemainingSec = Math.max(0, Number(data.lockoutRemainingSec ?? 0) || 0);
    this.cleanSlateCooldownSec = Math.max(0, Number(data.cleanSlateCooldownSec ?? 0) || 0);
    this.lastWaiverTier = data.lastWaiverTier === 'FULL' || data.lastWaiverTier === 'PARTIAL' ? data.lastWaiverTier : null;
    this.status = this.lockoutRemainingSec > 0 ? 'LOCKED_OUT' : 'IDLE';
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public reset(): void {
    this.resetAll();
  }

  public dispose(): void {
    this.pendingArrival = null;
  }

  public deserialize(data?: Partial<PersistedPoliceState> | null): void {
    this.restore(data);
  }
}
