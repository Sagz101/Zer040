/**
 * Subsystem VehicleDamageModel: 4 independent wheels, windshield cracks,
 * engine degradation, and repairable fuel leak with guaranteed escape speed floor.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus, SubsystemHitKind } from './eventBus';
import type { SeededRng } from './rng';

export interface VehicleDamageSnapshot {
  wheelsPct: [number, number, number, number];
  windowsPct: number;
  enginePct: number;
  fuelPct: number;
  fuelLeaking: boolean;
  crackStage: 0 | 1 | 2 | 3;
  puncturedWheels: number;
}

export interface AmbushDrivingEffects {
  topSpeedMult: number;
  gripMult: number;
  steeringPullRadPerSec: number;
  crackStage: 0 | 1 | 2 | 3;
  fuelLeaking: boolean;
  puncturedWheels: number;
}

export function clampAmbushTopSpeedMs(effectiveMaxSpeedMs: number, isStandardCar: boolean): number {
  if (!isStandardCar) return effectiveMaxSpeedMs;
  const floorMs = AMBUSH_CONFIG.damage.topSpeedFloorKmh / 3.6;
  return Math.max(effectiveMaxSpeedMs, floorMs);
}

export class VehicleDamageModel {
  private wheelsPct: [number, number, number, number] = [100, 100, 100, 100];
  private windowsPct = 100;
  private enginePct = 100;
  private fuelPct = 100;
  private fuelLeaking = false;
  private readonly bus?: AmbushEventBus;

  constructor(bus?: AmbushEventBus) {
    this.bus = bus;
  }

  public applySubsystemHit(kind: SubsystemHitKind, rng: SeededRng): void {
    const cfg = AMBUSH_CONFIG.damage;
    if (kind === 'wheel') {
      const idx = rng.int(0, 3) as 0 | 1 | 2 | 3;
      this.wheelsPct[idx] = Math.max(0, this.wheelsPct[idx] - cfg.wheelDamagePerHitPct);
      this.bus?.emit('vehicle:subsystemHit', {
        kind,
        wheelIndex: idx,
        remainingPct: this.wheelsPct[idx],
        fuelLeaking: this.fuelLeaking,
      });
      return;
    }

    if (kind === 'window') {
      this.windowsPct = Math.max(0, this.windowsPct - cfg.windowDamagePerHitPct);
      this.bus?.emit('vehicle:subsystemHit', {
        kind,
        remainingPct: this.windowsPct,
        fuelLeaking: this.fuelLeaking,
      });
      return;
    }

    if (kind === 'engine') {
      this.enginePct = Math.max(0, this.enginePct - cfg.engineDamagePerHitPct);
      this.bus?.emit('vehicle:subsystemHit', {
        kind,
        remainingPct: this.enginePct,
        fuelLeaking: this.fuelLeaking,
      });
      return;
    }

    // Fuel hit
    this.fuelPct = Math.max(cfg.fuelFloorPct, this.fuelPct - 14);
    if (this.fuelPct <= cfg.fuelLeakTriggerThresholdPct || rng.chance(0.55)) {
      this.fuelLeaking = true;
    }
    this.bus?.emit('vehicle:subsystemHit', {
      kind: 'fuel',
      remainingPct: this.fuelPct,
      fuelLeaking: this.fuelLeaking,
    });
  }

  public tick(dtSec: number, engineRunning = true): void {
    if (!this.fuelLeaking || !engineRunning || dtSec <= 0) return;
    const cfg = AMBUSH_CONFIG.damage;
    this.fuelPct = Math.max(cfg.fuelFloorPct, this.fuelPct - cfg.fuelLeakDrainPerSecPct * dtSec);
  }

  public getCrackStage(): 0 | 1 | 2 | 3 {
    const [s1, s2, s3] = AMBUSH_CONFIG.damage.windowCrackStages;
    if (this.windowsPct <= s3) return 3;
    if (this.windowsPct <= s2) return 2;
    if (this.windowsPct <= s1) return 1;
    return 0;
  }

  public getDrivingEffects(steeringAssist: boolean): AmbushDrivingEffects {
    const cfg = AMBUSH_CONFIG.damage;
    let punctured = 0;
    for (let i = 0; i < 4; i++) {
      if (this.wheelsPct[i] <= cfg.puncturedWheelThresholdPct) {
        punctured++;
      }
    }

    // Engine & fuel determine topSpeedMult; wheels reduce grip + add directional pull
    const engineNorm = this.enginePct / 100;
    const fuelPenalty = this.fuelLeaking && this.fuelPct <= cfg.fuelFloorPct + 2 ? 0.94 : 1.0;
    const topSpeedMult =
      (cfg.minEngineMultAtZero + (1 - cfg.minEngineMultAtZero) * engineNorm) * fuelPenalty;

    const wheelAvgNorm =
      (this.wheelsPct[0] + this.wheelsPct[1] + this.wheelsPct[2] + this.wheelsPct[3]) / 400;
    const gripMult = cfg.minGripMultAtAllBlown + (1 - cfg.minGripMultAtAllBlown) * wheelAvgNorm;

    // Front wheel imbalance (FL index 0 vs FR index 1) causes realistic pull
    const frontDelta = (this.wheelsPct[1] - this.wheelsPct[0]) / 100;
    const assistScale = steeringAssist ? cfg.steeringAssistPullScale : 1.0;
    const steeringPullRadPerSec =
      frontDelta * cfg.steeringPullPerFrontDeltaRad * assistScale;

    return {
      topSpeedMult,
      gripMult,
      steeringPullRadPerSec,
      crackStage: this.getCrackStage(),
      fuelLeaking: this.fuelLeaking,
      puncturedWheels: punctured,
    };
  }

  public repairFuelAndTires(source: 'garage' | 'fuelStop' | 'hijackRecovery' | 'reset'): void {
    this.wheelsPct = [100, 100, 100, 100];
    this.fuelPct = 100;
    this.fuelLeaking = false;
    if (source === 'garage' || source === 'hijackRecovery' || source === 'reset') {
      this.windowsPct = 100;
      this.enginePct = 100;
    }
    this.bus?.emit('vehicle:repaired', { source });
  }

  public getSnapshot(): VehicleDamageSnapshot {
    let puncturedWheels = 0;
    for (let i = 0; i < 4; i++) {
      if (this.wheelsPct[i] <= AMBUSH_CONFIG.damage.puncturedWheelThresholdPct) {
        puncturedWheels++;
      }
    }
    return {
      wheelsPct: [this.wheelsPct[0], this.wheelsPct[1], this.wheelsPct[2], this.wheelsPct[3]],
      windowsPct: Math.round(this.windowsPct),
      enginePct: Math.round(this.enginePct),
      fuelPct: Math.round(this.fuelPct),
      fuelLeaking: this.fuelLeaking,
      crackStage: this.getCrackStage(),
      puncturedWheels,
    };
  }

  public restoreSnapshot(snap?: Partial<VehicleDamageSnapshot> | null): void {
    if (!snap) {
      this.repairFuelAndTires('reset');
      return;
    }
    if (Array.isArray(snap.wheelsPct) && snap.wheelsPct.length === 4) {
      for (let i = 0; i < 4; i++) {
        const val = snap.wheelsPct[i];
        this.wheelsPct[i] =
          typeof val === 'number' && Number.isFinite(val)
            ? Math.max(0, Math.min(100, val))
            : 100;
      }
    } else {
      this.wheelsPct = [100, 100, 100, 100];
    }
    this.windowsPct =
      typeof snap.windowsPct === 'number' && Number.isFinite(snap.windowsPct)
        ? Math.max(0, Math.min(100, snap.windowsPct))
        : 100;
    this.enginePct =
      typeof snap.enginePct === 'number' && Number.isFinite(snap.enginePct)
        ? Math.max(0, Math.min(100, snap.enginePct))
        : 100;
    this.fuelPct =
      typeof snap.fuelPct === 'number' && Number.isFinite(snap.fuelPct)
        ? Math.max(AMBUSH_CONFIG.damage.fuelFloorPct, Math.min(100, snap.fuelPct))
        : 100;
    this.fuelLeaking = Boolean(snap.fuelLeaking);
  }

  public init(): void {}

  public update(dtSec: number): void {
    this.tick(dtSec, true);
  }

  public reset(): void {
    this.repairFuelAndTires('reset');
  }

  public dispose(): void {}

  public serialize(): VehicleDamageSnapshot {
    return this.getSnapshot();
  }

  public deserialize(data?: Partial<VehicleDamageSnapshot> | null): void {
    this.restoreSnapshot(data);
  }
}
