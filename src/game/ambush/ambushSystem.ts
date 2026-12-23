/**
 * AmbushSystem: unified orchestrator executing stages strictly in AMBUSH_CONFIG.tickOrder:
 * Input -> GameClock -> BanditDirector -> AmbushController -> BanditAgents -> WeaponSystem
 * -> VehicleDamageModel -> PoliceReportSystem -> FineLedger -> HUD/Audio
 */

import type { AmbushTelemetryState, PersistedAmbushSaveState } from '../../types/game';
import { AMBUSH_CONFIG, type AmbushTickStage } from './ambushConfig';
import { AmbushController, type HijackRecoveryAction } from './ambushController';
import { BanditAgentPool } from './banditAgents';
import { BanditDirector } from './banditDirector';
import { AmbushEventBus, type AmbushPhase } from './eventBus';
import { FineLedger } from './fineLedger';
import { GameClock } from './gameClock';
import {
  type PoliceArrivalEffect,
  type PoliceCallResult,
  PoliceReportSystem,
} from './policeReportSystem';
import { createAmbushRngStreams, type AmbushRngStreams } from './rng';
import { classifyRoadLocation } from './ruralMapQueries';
import { AmbushTelemetry } from './telemetry';
import {
  type AmbushDrivingEffects,
  VehicleDamageModel,
} from './vehicleDamageModel';
import { WeaponSystem } from './weaponSystem';

export interface AmbushTickInput {
  rawDtSec: number;
  paused: boolean;
  hourOfDay: number;
  eligibleMode: boolean;
  drivingGroundVehicle: boolean;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerHeading: number;
  playerSpeedMs: number;
  playerHealth: number;
  pursuitActive: boolean;
  steeringAssist: boolean;
  slowerHazards: boolean;
  nearGarage: boolean;
  nearFuelStop: boolean;
  externalOutstandingFineMk: number;
  extraExcludedPoints?: ReadonlyArray<{ id: string; x: number; z: number }>;
  requestPoliceCall?: boolean;
}

export interface AmbushTickOutput {
  phase: AmbushPhase;
  drivingEffects: AmbushDrivingEffects;
  hijackRecovery: HijackRecoveryAction | null;
  policeArrival: PoliceArrivalEffect | null;
  policeCallResult: PoliceCallResult | null;
  telemetryState: AmbushTelemetryState;
}

export class AmbushSystem {
  public readonly bus: AmbushEventBus;
  public readonly rng: AmbushRngStreams;
  public readonly clock: GameClock;
  public readonly director: BanditDirector;
  public readonly controller: AmbushController;
  public readonly agents: BanditAgentPool;
  public readonly weapons: WeaponSystem;
  public readonly damageModel: VehicleDamageModel;
  public readonly police: PoliceReportSystem;
  public readonly ledger: FineLedger;
  public readonly telemetry: AmbushTelemetry;

  private lastPlayerX = 0;
  private lastPlayerZ = 0;
  private lastPlayerSpeedKmh = 0;
  private isNightCached = false;
  private readonly stageDisabledUntilSec = new Map<AmbushTickStage, number>();
  private readonly loggedErrors = new Set<string>();
  private readonly stageFaultHooks = new Map<AmbushTickStage, () => void>();
  private stageTimeSec = 0;

  constructor(baseSeed = 2063) {
    this.bus = new AmbushEventBus();
    this.rng = createAmbushRngStreams(baseSeed);
    this.clock = new GameClock();
    this.director = new BanditDirector(this.bus);
    this.controller = new AmbushController(this.bus);
    this.agents = new BanditAgentPool(this.bus);
    this.weapons = new WeaponSystem(this.bus);
    this.damageModel = new VehicleDamageModel(this.bus);
    this.police = new PoliceReportSystem(this.bus);
    this.ledger = new FineLedger(this.bus);
    this.telemetry = new AmbushTelemetry(this.bus);
  }

  public injectStageFaultForTest(stage: AmbushTickStage, fn: (() => void) | null): void {
    if (!fn) {
      this.stageFaultHooks.delete(stage);
    } else {
      this.stageFaultHooks.set(stage, fn);
    }
  }

  public isStageDisabled(stage: AmbushTickStage): boolean {
    const until = this.stageDisabledUntilSec.get(stage);
    return typeof until === 'number' && this.stageTimeSec < until;
  }

  public getLoggedErrorCount(): number {
    return this.loggedErrors.size;
  }

  private runStage(stage: AmbushTickStage, fn: () => void): void {
    const until = this.stageDisabledUntilSec.get(stage);
    if (typeof until === 'number') {
      if (this.stageTimeSec < until) return;
      this.stageDisabledUntilSec.delete(stage);
    }
    try {
      const faultHook = this.stageFaultHooks.get(stage);
      if (faultHook) faultHook();
      fn();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const key = `${stage}:${msg}`;
      if (!this.loggedErrors.has(key)) {
        this.loggedErrors.add(key);
        console.error(`[AmbushSystem:${stage}] Stage fault isolated for ${AMBUSH_CONFIG.errorIsolation.stageCooldownSec}s:`, msg);
      }
      this.stageDisabledUntilSec.set(stage, this.stageTimeSec + AMBUSH_CONFIG.errorIsolation.stageCooldownSec);
    }
  }

  public tick(input: AmbushTickInput): AmbushTickOutput {
    this.lastPlayerX = input.playerX;
    this.lastPlayerZ = input.playerZ;
    this.lastPlayerSpeedKmh = Math.abs(input.playerSpeedMs) * 3.6;
    if (!input.paused && Number.isFinite(input.rawDtSec) && input.rawDtSec > 0) {
      this.stageTimeSec += Math.min(AMBUSH_CONFIG.clock.maxDtSec, input.rawDtSec);
    }

    let policeCallResult: PoliceCallResult | null = null;
    // 1. Input -> sync ledger & call request flag
    this.runStage('Input', () => {
      if (input.externalOutstandingFineMk >= 0) {
        this.ledger.syncExternalTotal(
          input.externalOutstandingFineMk,
          this.clock.getElapsedSec(),
          'Engine outstanding balance sync',
        );
      }
      if (input.requestPoliceCall) {
        policeCallResult = this.callPolice(input.playerX, input.playerZ);
      }
    });

    // 2. GameClock
    let dt = 0;
    let nowSec = this.clock.getElapsedSec();
    this.runStage('GameClock', () => {
      this.clock.setPaused(input.paused);
      dt = this.clock.tick(input.rawDtSec, input.hourOfDay);
      nowSec = this.clock.getElapsedSec();
      this.isNightCached = this.clock.isNight();
    });

    // Update signal sample every tick regardless of pause so HUD stays accurate
    this.police.updateSignalSample(input.playerX, input.playerZ);

    let arrived: PoliceArrivalEffect | null = null;
    if (dt > 0) {
      // 3. BanditDirector
      this.runStage('BanditDirector', () => {
        const site = this.director.evaluate(
          {
            dtSec: dt,
            nowSec,
            eligibleMode: input.eligibleMode,
            playerX: input.playerX,
            playerZ: input.playerZ,
            playerHeading: input.playerHeading,
            playerSpeedKmh: this.lastPlayerSpeedKmh,
            playerHealth: input.playerHealth,
            pursuitActive: input.pursuitActive,
            ambushIdle: this.controller.phase === 'IDLE',
            extraExcludedPoints: input.extraExcludedPoints,
          },
          this.clock,
          this.rng.director,
          false,
        );
        if (site) {
          this.director.markTriggered(site.corridorId, input.playerX, input.playerZ, nowSec);
          this.controller.beginWarning(site, nowSec, this.isNightCached, false);
        }
      });

      // 4. AmbushController
      this.runStage('AmbushController', () => {
        this.controller.step(
          dt,
          nowSec,
          input.playerX,
          input.playerZ,
          input.playerHeading,
          this.lastPlayerSpeedKmh,
          this.agents,
          this.weapons,
          this.rng.agents,
        );
      });

      // 5. BanditAgents
      this.runStage('BanditAgents', () => {
        if (this.controller.phase === 'AMBUSH') {
          this.agents.step(
            dt,
            input.playerX,
            input.playerZ,
            input.playerHeading,
            input.playerSpeedMs,
            input.slowerHazards,
          );
        }
      });

      // 6. WeaponSystem
      this.runStage('WeaponSystem', () => {
        this.weapons.step(
          dt,
          this.agents,
          this.damageModel,
          input.playerX,
          input.playerY,
          input.playerZ,
          this.lastPlayerSpeedKmh,
          this.rng.weapons,
          this.controller.phase === 'AMBUSH',
        );
      });

      // 7. VehicleDamageModel
      this.runStage('VehicleDamageModel', () => {
        if (input.nearGarage) {
          const snap = this.damageModel.getSnapshot();
          if (snap.puncturedWheels > 0 || snap.fuelLeaking || snap.windowsPct < 100 || snap.enginePct < 100) {
            this.damageModel.repairFuelAndTires('garage');
          }
        } else if (input.nearFuelStop) {
          const snap = this.damageModel.getSnapshot();
          if (snap.puncturedWheels > 0 || snap.fuelLeaking || snap.fuelPct < 98) {
            this.damageModel.repairFuelAndTires('fuelStop');
          }
        }
        this.damageModel.tick(dt, input.drivingGroundVehicle);
      });

      // 8. PoliceReportSystem
      this.runStage('PoliceReportSystem', () => {
        const allowRewards = !this.controller.isForced || AMBUSH_CONFIG.debug.allowRewardsOnForcedAmbush;
        this.police.step(dt, this.controller.phase, this.ledger, nowSec, allowRewards);
        arrived = this.police.consumePendingArrival();
        if (arrived) {
          this.controller.resolveAsPoliceRescue(nowSec, this.agents, this.weapons);
        }
      });
    }

    // 9. FineLedger & Recovery Fines
    let hijackRecovery: HijackRecoveryAction | null = null;
    this.runStage('FineLedger', () => {
      hijackRecovery = this.consumeHijackRecoveryAndApplyFine(nowSec);
    });

    // 10. HUD / Telemetry Snapshot
    return {
      phase: this.controller.phase,
      drivingEffects: this.damageModel.getDrivingEffects(input.steeringAssist),
      hijackRecovery,
      policeArrival: arrived,
      policeCallResult,
      telemetryState: this.buildTelemetryState(input.steeringAssist),
    };
  }

  private consumeHijackRecoveryAndApplyFine(nowSec: number): HijackRecoveryAction | null {
    const recovery = this.controller.consumeHijackRecovery();
    if (!recovery) return null;
    this.damageModel.repairFuelAndTires('hijackRecovery');
    this.ledger.recordFine(
      recovery.recoveryFineMk,
      'Hijack Recovery & Tow Fine',
      nowSec,
    );
    return recovery;
  }

  public callPolice(
    playerX = this.lastPlayerX,
    playerZ = this.lastPlayerZ,
  ): PoliceCallResult {
    return this.police.attemptCall(
      playerX,
      playerZ,
      this.controller.phase,
      this.ledger,
      this.clock.getElapsedSec(),
      this.rng.police,
    );
  }

  public forceTriggerAmbush(
    playerX: number,
    playerZ: number,
    playerHeading: number,
  ): boolean {
    if (this.controller.phase !== 'IDLE') {
      this.controller.reset(this.clock.getElapsedSec(), this.agents, this.weapons, false);
    }
    const site = this.director.evaluate(
      {
        dtSec: 0.016,
        nowSec: this.clock.getElapsedSec(),
        eligibleMode: true,
        playerX,
        playerZ,
        playerHeading,
        playerSpeedKmh: 55,
        playerHealth: 100,
        pursuitActive: false,
        ambushIdle: true,
      },
      this.clock,
      this.rng.director,
      true,
    );
    if (!site) return false;
    const nowSec = this.clock.getElapsedSec();
    this.director.markTriggered(site.corridorId, playerX, playerZ, nowSec);
    return this.controller.beginWarning(site, nowSec, this.clock.isNight(), true);
  }

  public reset(keepLedger = true): void {
    const nowSec = this.clock.getElapsedSec();
    this.controller.reset(nowSec, this.agents, this.weapons, false);
    this.police.resetTransient();
    this.damageModel.repairFuelAndTires('reset');
    if (!keepLedger) {
      this.ledger.reset();
      this.director.resetCooldowns();
      this.police.resetAll();
      this.telemetry.reset();
    }
  }

  public buildTelemetryState(steeringAssist = false): AmbushTelemetryState {
    const road = classifyRoadLocation(this.lastPlayerX, this.lastPlayerZ);
    const dmg = this.damageModel.getSnapshot();
    const effects = this.damageModel.getDrivingEffects(steeringAssist);
    const activeBandits: Array<{ x: number; z: number; role: string }> = [];
    const pool = this.agents.getPool();
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].active) {
        activeBandits.push({ x: pool[i].x, z: pool[i].z, role: pool[i].role });
      }
    }
    const counters = this.telemetry.getCounters();

    return {
      phase: this.controller.phase,
      outcome: this.controller.outcome,
      roadTag: road.tag,
      corridorName: this.controller.activeSite?.corridorName ?? road.corridorName,
      banditCount: activeBandits.length,
      banditPositions: activeBandits,
      hijackMeterPct: Math.round(this.controller.hijackPct),
      hijackInGrace: this.controller.hijackInGrace,
      signalBars: this.police.getSignalBars(),
      policeStatus: this.police.getStatus(),
      policeEtaSec:
        this.police.getStatus() === 'DISPATCHED'
          ? Math.ceil(this.police.getEtaRemainingSec())
          : null,
      lockoutRemainingSec:
        this.police.getLockoutRemainingSec() > 0
          ? Math.ceil(this.police.getLockoutRemainingSec())
          : null,
      cleanSlateCooldownSec: Math.ceil(this.police.getCleanSlateCooldownSec()),
      zeroSignalAttemptsRemaining: Math.max(
        0,
        AMBUSH_CONFIG.police.maxZeroSignalAttempts - this.police.getZeroSignalAttempts(),
      ),
      wheelsPct: dmg.wheelsPct,
      windowsPct: dmg.windowsPct,
      enginePct: dmg.enginePct,
      fuelPct: dmg.fuelPct,
      fuelLeaking: dmg.fuelLeaking,
      crackStage: effects.crackStage,
      puncturedWheels: effects.puncturedWheels,
      ambushFineTotalMk: this.ledger.getOutstandingMk(),
      tutorialHint: this.controller.activeTutorialHint,
      counters,
      lastEligibilityReason: this.director.getLastEligibilityReason(),
      signalOverrideBars: this.police.getSignalOverride(),
    };
  }

  public serialize(): PersistedAmbushSaveState {
    // Mid-ambush saves sanitize safely to ABORTED so players never reload trapped
    const rawPhase = this.controller.phase;
    const sanitizedPhase: AmbushPhase =
      rawPhase === 'WARNING' || rawPhase === 'AMBUSH' ? 'COOLDOWN' : rawPhase;
    const sanitizedOutcome =
      rawPhase === 'WARNING' || rawPhase === 'AMBUSH'
        ? 'ABORTED'
        : this.controller.outcome;

    return {
      schemaVersion: AMBUSH_CONFIG.saveSchemaVersion,
      phase: sanitizedPhase,
      lastOutcome: sanitizedOutcome,
      damage: this.damageModel.getSnapshot(),
      police: this.police.serialize(),
      ledger: this.ledger.serialize(),
      directorCooldowns: this.director.serializeCooldowns(),
      counters: this.telemetry.getCounters(),
    };
  }

  public deserialize(saved?: Partial<PersistedAmbushSaveState> | null): void {
    this.reset(false);
    if (!saved) return;

    this.damageModel.restoreSnapshot(saved.damage);
    this.police.restore(saved.police);
    this.ledger.restore(saved.ledger);
    this.director.restoreCooldowns(saved.directorCooldowns);
    this.telemetry.restoreCounters(saved.counters);
  }

  public init(): void {
    this.clock.init();
    this.director.init();
    this.controller.init();
    this.agents.init();
    this.weapons.init();
    this.damageModel.init();
    this.police.init();
    this.ledger.init();
    this.telemetry.init();
  }

  public update(dtSec: number): void {
    this.clock.update(dtSec);
    this.director.update(dtSec);
    this.controller.update(dtSec);
    this.agents.update(dtSec);
    this.weapons.update(dtSec);
    this.damageModel.update(dtSec);
    this.police.update(dtSec);
    this.ledger.update(dtSec);
    this.telemetry.update(dtSec);
  }

  public dispose(): void {
    this.telemetry.dispose();
    this.director.dispose();
    this.controller.dispose();
    this.agents.dispose();
    this.weapons.dispose();
    this.damageModel.dispose();
    this.police.dispose();
    this.ledger.dispose();
    this.clock.dispose();
    this.stageDisabledUntilSec.clear();
    this.stageFaultHooks.clear();
    this.bus.clear();
  }
}
