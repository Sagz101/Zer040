/**
 * AmbushController: drives the guarded FSM (IDLE -> WARNING -> AMBUSH -> RESOLUTION -> COOLDOWN),
 * Hijack Meter, safe forward respawn recovery, and micro-tutorial hints.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { BanditAgentPool } from './banditAgents';
import type { AmbushEventBus, AmbushOutcome, AmbushPhase } from './eventBus';
import type { SeededRng } from './rng';
import type { AmbushSpawnSite } from './ruralMapQueries';
import { StateMachine } from './stateMachine';
import type { WeaponSystem } from './weaponSystem';
import { groundHeightAt } from '../worldData';

const TRANSITIONS: Record<AmbushPhase, readonly AmbushPhase[]> = {
  IDLE: ['WARNING'],
  WARNING: ['AMBUSH', 'RESOLUTION'],
  AMBUSH: ['RESOLUTION'],
  RESOLUTION: ['COOLDOWN'],
  COOLDOWN: ['IDLE'],
};

export interface HijackRecoveryAction {
  respawnX: number;
  respawnY: number;
  respawnZ: number;
  respawnHeading: number;
  recoveryFineMk: number;
}

export class AmbushController {
  private readonly fsm: StateMachine<AmbushPhase>;
  private readonly bus: AmbushEventBus;
  private currentSite: AmbushSpawnSite | null = null;
  private lastOutcome: AmbushOutcome = 'NONE';
  private hijackMeterPct = 0;
  private hijackGraceTimerSec = 0;
  private hijackPeakPct = 0;
  private encounterStartSec = 0;
  private pendingRecovery: HijackRecoveryAction | null = null;
  private tutorialStep: 0 | 1 | 2 | 3 = 0;
  private tutorialShownOnce = false;
  private tutorialTimerSec = 0;
  private currentNightBonus = false;
  private currentForced = false;

  constructor(bus: AmbushEventBus) {
    this.bus = bus;
    this.fsm = new StateMachine<AmbushPhase>('IDLE', TRANSITIONS, (from, to) => {
      this.bus.emit('ambush:phaseChanged', {
        from,
        to,
        outcome: this.lastOutcome,
        corridorId: this.currentSite?.corridorId ?? '',
      });
    });
  }

  public get phase(): AmbushPhase {
    return this.fsm.state;
  }

  public get outcome(): AmbushOutcome {
    return this.lastOutcome;
  }

  public get hijackPct(): number {
    return this.hijackMeterPct;
  }

  public get hijackInGrace(): boolean {
    return this.hijackGraceTimerSec > 0;
  }

  public get activeSite(): AmbushSpawnSite | null {
    return this.currentSite;
  }

  public get isForced(): boolean {
    return this.currentForced;
  }

  public get activeTutorialHint(): string | null {
    if (this.fsm.state !== 'AMBUSH' && this.fsm.state !== 'WARNING') return null;
    if (this.tutorialStep === 1) {
      return 'Step 1/3: Keep moving or steer around the blocker lane — never stop in the road.';
    }
    if (this.tutorialStep === 2) {
      return 'Step 2/3: Hold >84 km/h to dodge shots or press Call 990 when signal bars are green.';
    }
    if (this.tutorialStep === 3) {
      return 'Step 3/3: Pull clear of bandits (>340m) then repair tires or fuel at any Garage or Fuel Stop.';
    }
    return null;
  }

  public consumeHijackRecovery(): HijackRecoveryAction | null {
    const out = this.pendingRecovery;
    this.pendingRecovery = null;
    return out;
  }

  public beginWarning(
    site: AmbushSpawnSite,
    nowSec: number,
    nightBonus: boolean,
    forced = false,
  ): boolean {
    if (this.fsm.state !== 'IDLE') return false;
    this.currentSite = site;
    this.lastOutcome = 'NONE';
    this.hijackMeterPct = 0;
    this.hijackGraceTimerSec = 0;
    this.hijackPeakPct = 0;
    this.pendingRecovery = null;
    this.currentNightBonus = nightBonus;
    this.currentForced = forced;
    if (!this.tutorialShownOnce) {
      this.tutorialShownOnce = true;
      this.tutorialStep = 1;
      this.tutorialTimerSec = 0;
    }
    return this.fsm.transition('WARNING', nowSec);
  }

  public resolveAsPoliceRescue(nowSec: number, agents: BanditAgentPool, weapons: WeaponSystem): void {
    if (this.fsm.state !== 'WARNING' && this.fsm.state !== 'AMBUSH') return;
    this.finishEncounter('POLICE_RESCUED', nowSec, agents, weapons);
  }

  public abortEncounter(nowSec: number, agents: BanditAgentPool, weapons: WeaponSystem): void {
    if (this.fsm.state !== 'WARNING' && this.fsm.state !== 'AMBUSH') return;
    this.finishEncounter('ABORTED', nowSec, agents, weapons);
  }

  private finishEncounter(
    outcome: AmbushOutcome,
    nowSec: number,
    agents: BanditAgentPool,
    weapons: WeaponSystem,
  ): void {
    this.lastOutcome = outcome;
    agents.despawnAll();
    const durationSec = Math.max(0, nowSec - this.encounterStartSec);
    this.bus.emit('ambush:resolved', {
      outcome,
      durationSec: Number(durationSec.toFixed(1)),
      hijackPeakPct: Math.round(this.hijackPeakPct),
      shotsFired: weapons.shotsFired,
      hitsLanded: weapons.hitsLanded,
    });
    weapons.reset();
    this.hijackMeterPct = 0;
    this.hijackGraceTimerSec = 0;
    this.tutorialStep = 0;
    this.fsm.transition('RESOLUTION', nowSec);
  }

  public step(
    dtSec: number,
    nowSec: number,
    playerX: number,
    playerZ: number,
    playerHeading: number,
    playerSpeedKmh: number,
    agents: BanditAgentPool,
    weapons: WeaponSystem,
    rng: SeededRng,
  ): void {
    const cfgDir = AMBUSH_CONFIG.director;
    const cfgHij = AMBUSH_CONFIG.hijack;

    if (this.fsm.state === 'WARNING' && this.currentSite) {
      const distToSite = Math.hypot(this.currentSite.x - playerX, this.currentSite.z - playerZ);
      const elapsedInWarning = this.fsm.timeInState(nowSec);
      if (distToSite <= cfgDir.warningRevealDistM || elapsedInWarning >= cfgDir.maxWarningSec) {
        this.encounterStartSec = nowSec;
        agents.spawnSquad(this.currentSite, cfgDir.defaultSquadSize, rng);
        this.fsm.transition('AMBUSH', nowSec);
        this.bus.emit('ambush:started', {
          corridorId: this.currentSite.corridorId,
          corridorName: this.currentSite.corridorName,
          banditCount: agents.getActiveCount(),
          nightBonus: this.currentNightBonus,
        });
      }
      return;
    }

    if (this.fsm.state === 'AMBUSH') {
      // Micro-tutorial stepping
      if (this.tutorialStep > 0) {
        this.tutorialTimerSec += dtSec;
        if (this.tutorialStep === 1 && this.tutorialTimerSec > 3.2) {
          this.tutorialStep = 2;
        } else if (this.tutorialStep === 2 && this.tutorialTimerSec > 6.5) {
          this.tutorialStep = 3;
        } else if (this.tutorialStep === 3 && this.tutorialTimerSec > AMBUSH_CONFIG.ui.tutorialAutoDismissSec) {
          this.tutorialStep = 0;
        }
      }

      const nearestDist = agents.getNearestDistanceM(playerX, playerZ);
      const stalledNearBandit =
        Math.abs(playerSpeedKmh) < cfgHij.stallSpeedKmh && nearestDist <= cfgHij.threatRadiusM;

      if (stalledNearBandit) {
        if (this.hijackGraceTimerSec < cfgHij.gracePeriodSec) {
          this.hijackGraceTimerSec += dtSec;
          this.bus.emit('hijack:progress', {
            meterPct: this.hijackMeterPct,
            inGrace: true,
          });
        } else {
          this.hijackMeterPct = Math.min(
            cfgHij.meterMax,
            this.hijackMeterPct + cfgHij.fillRatePerSec * dtSec,
          );
          this.hijackPeakPct = Math.max(this.hijackPeakPct, this.hijackMeterPct);
          this.bus.emit('hijack:progress', {
            meterPct: Math.round(this.hijackMeterPct),
            inGrace: false,
          });

          if (this.hijackMeterPct >= cfgHij.meterMax) {
            const tx = this.currentSite?.tangentX ?? -Math.sin(playerHeading);
            const tz = this.currentSite?.tangentZ ?? -Math.cos(playerHeading);
            const rx = playerX + tx * cfgHij.recoveryRespawnAheadM;
            const rz = playerZ + tz * cfgHij.recoveryRespawnAheadM;
            this.pendingRecovery = {
              respawnX: rx,
              respawnY: groundHeightAt(rx, rz),
              respawnZ: rz,
              respawnHeading: Math.atan2(-tx, -tz),
              recoveryFineMk: cfgHij.recoveryFineMk,
            };
            this.finishEncounter('HIJACKED', nowSec, agents, weapons);
            return;
          }
        }
      } else {
        this.hijackGraceTimerSec = Math.max(0, this.hijackGraceTimerSec - dtSec * 1.5);
        if (this.hijackMeterPct > 0) {
          this.hijackMeterPct = Math.max(0, this.hijackMeterPct - cfgHij.decayRatePerSec * dtSec);
        }
      }

      // Escape condition: outran all active bandits OR encounter duration limit reached
      if (
        agents.getActiveCount() === 0 ||
        nearestDist >= cfgDir.escapeClearDistanceM ||
        this.fsm.timeInState(nowSec) >= cfgDir.maxAmbushDurationSec
      ) {
        this.finishEncounter('ESCAPED', nowSec, agents, weapons);
      }
      return;
    }

    if (this.fsm.state === 'RESOLUTION') {
      if (this.fsm.timeInState(nowSec) >= cfgDir.resolutionGraceSec) {
        this.fsm.transition('COOLDOWN', nowSec);
      }
      return;
    }

    if (this.fsm.state === 'COOLDOWN') {
      if (this.fsm.timeInState(nowSec) >= cfgDir.postAmbushCooldownSec) {
        this.currentSite = null;
        this.fsm.transition('IDLE', nowSec);
      }
    }
  }

  public reset(nowSec: number, agents: BanditAgentPool, weapons: WeaponSystem, resetTutorial = false): void {
    agents.despawnAll();
    weapons.reset();
    this.currentSite = null;
    this.lastOutcome = 'NONE';
    this.hijackMeterPct = 0;
    this.hijackGraceTimerSec = 0;
    this.hijackPeakPct = 0;
    this.pendingRecovery = null;
    this.tutorialStep = 0;
    this.currentForced = false;
    if (resetTutorial) this.tutorialShownOnce = false;
    this.fsm.forceState('IDLE', nowSec);
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public dispose(): void {
    this.currentSite = null;
    this.pendingRecovery = null;
  }

  public serialize(): { phase: AmbushPhase; lastOutcome: AmbushOutcome; forced: boolean } {
    return { phase: this.fsm.state, lastOutcome: this.lastOutcome, forced: this.currentForced };
  }

  public deserialize(data?: { phase?: AmbushPhase; lastOutcome?: AmbushOutcome; forced?: boolean } | null): void {
    if (!data) return;
    if (data.lastOutcome) this.lastOutcome = data.lastOutcome;
    this.currentForced = Boolean(data.forced);
  }
}
