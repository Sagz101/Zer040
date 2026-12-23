/**
 * BanditDirector: evaluates rural eligibility, exclusion zones, speed gating,
 * per-corridor cooldowns, and forward off-frustum spawn selection.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus } from './eventBus';
import type { GameClock } from './gameClock';
import type { SeededRng } from './rng';
import {
  type AmbushSpawnSite,
  checkAmbushExclusionZones,
  classifyRoadLocation,
  findForwardEscapableAmbushSite,
  isOpenHighwayBanditZone,
} from './ruralMapQueries';

export interface DirectorEvaluateInput {
  dtSec: number;
  nowSec: number;
  eligibleMode: boolean;
  playerX: number;
  playerZ: number;
  playerHeading: number;
  playerSpeedKmh: number;
  playerHealth: number;
  pursuitActive: boolean;
  ambushIdle: boolean;
  extraExcludedPoints?: ReadonlyArray<{ id: string; x: number; z: number }>;
}

export class BanditDirector {
  private readonly bus: AmbushEventBus;
  private lastTriggerSec = -Infinity;
  private lastTriggerX = 0;
  private lastTriggerZ = 0;
  private hasTriggeredOnce = false;
  private readonly corridorLastTriggerSec = new Map<string, number>();
  private lastEligibilityReason = 'idle';

  constructor(bus: AmbushEventBus) {
    this.bus = bus;
  }

  public getLastEligibilityReason(): string {
    return this.lastEligibilityReason;
  }

  public markTriggered(corridorId: string, x: number, z: number, nowSec: number): void {
    this.hasTriggeredOnce = true;
    this.lastTriggerSec = nowSec;
    this.lastTriggerX = x;
    this.lastTriggerZ = z;
    this.corridorLastTriggerSec.set(corridorId, nowSec);
  }

  public resetCooldowns(): void {
    this.lastTriggerSec = -Infinity;
    this.hasTriggeredOnce = false;
    this.corridorLastTriggerSec.clear();
    this.lastEligibilityReason = 'cooldowns_reset';
  }

  public serializeCooldowns(): {
    lastTriggerSec: number;
    hasTriggeredOnce: boolean;
    corridors: Record<string, number>;
  } {
    const corridors: Record<string, number> = {};
    for (const [k, v] of this.corridorLastTriggerSec.entries()) {
      corridors[k] = v;
    }
    return {
      lastTriggerSec: Number.isFinite(this.lastTriggerSec) ? this.lastTriggerSec : -99999,
      hasTriggeredOnce: this.hasTriggeredOnce,
      corridors,
    };
  }

  public restoreCooldowns(data?: {
    lastTriggerSec?: number;
    hasTriggeredOnce?: boolean;
    corridors?: Record<string, number>;
  }): void {
    this.resetCooldowns();
    if (!data) return;
    if (typeof data.lastTriggerSec === 'number' && data.lastTriggerSec > -10000) {
      this.lastTriggerSec = data.lastTriggerSec;
      this.hasTriggeredOnce = Boolean(data.hasTriggeredOnce);
    }
    if (data.corridors && typeof data.corridors === 'object') {
      for (const [k, v] of Object.entries(data.corridors)) {
        if (typeof v === 'number' && Number.isFinite(v)) {
          this.corridorLastTriggerSec.set(k, v);
        }
      }
    }
  }

  public evaluate(
    input: DirectorEvaluateInput,
    clock: GameClock,
    rng: SeededRng,
    force = false,
  ): AmbushSpawnSite | null {
    const cfg = AMBUSH_CONFIG.director;

    if (!input.ambushIdle) {
      this.lastEligibilityReason = 'ambush_not_idle';
      return null;
    }
    if (!input.eligibleMode) {
      this.lastEligibilityReason = 'mode_ineligible';
      return null;
    }
    if (input.pursuitActive && !force) {
      this.lastEligibilityReason = 'pursuit_active';
      return null;
    }
    if (input.playerHealth < cfg.minPlayerHealthToTrigger && !force) {
      this.lastEligibilityReason = 'low_health';
      return null;
    }
    if (input.playerSpeedKmh < cfg.minPlayerSpeedKmh && !force) {
      this.lastEligibilityReason = 'speed_too_low';
      return null;
    }

    const road = classifyRoadLocation(input.playerX, input.playerZ);
    const inHighwayBanditZone =
      !road.isRural &&
      isOpenHighwayBanditZone(input.playerX, input.playerZ, input.extraExcludedPoints);
    if (!road.isRural && !inHighwayBanditZone && !force) {
      this.lastEligibilityReason = `non_rural_${road.tag}`;
      return null;
    }

    if (road.isRural) {
      const exclusion = checkAmbushExclusionZones(
        input.playerX,
        input.playerZ,
        input.extraExcludedPoints,
      );
      if (exclusion.excluded && !force) {
        this.lastEligibilityReason = exclusion.reason;
        return null;
      }
    }

    if (!force) {
      if (this.hasTriggeredOnce) {
        if (input.nowSec - this.lastTriggerSec < cfg.triggerCooldownSec) {
          this.lastEligibilityReason = 'global_cooldown';
          return null;
        }
        const distSinceLast = Math.hypot(
          input.playerX - this.lastTriggerX,
          input.playerZ - this.lastTriggerZ,
        );
        if (distSinceLast < cfg.minTriggerDistanceM) {
          this.lastEligibilityReason = 'distance_cooldown';
          return null;
        }
      }

      const bandLast = this.corridorLastTriggerSec.get(road.corridorId);
      if (typeof bandLast === 'number' && input.nowSec - bandLast < cfg.perBandCooldownSec) {
        this.lastEligibilityReason = 'corridor_cooldown';
        return null;
      }

      const nightMult = clock.isNight() ? cfg.nightTriggerMultiplier : 1.0;
      const pTrigger = Math.min(0.85, cfg.baseTriggerChancePerSec * nightMult * input.dtSec);
      if (!rng.chance(pTrigger)) {
        this.lastEligibilityReason = 'rng_hold';
        return null;
      }
    }

    const site = findForwardEscapableAmbushSite(
      input.playerX,
      input.playerZ,
      input.playerHeading,
      rng,
      input.extraExcludedPoints,
    );

    if (!site) {
      if (force) {
        // Construct guaranteed forward site for debug force-ambush button on rural or open road
        const fwdX = -Math.sin(input.playerHeading);
        const fwdZ = -Math.cos(input.playerHeading);
        const dist = cfg.minSpawnAheadM;
        return {
          x: input.playerX + fwdX * dist,
          y: 0,
          z: input.playerZ + fwdZ * dist,
          tangentX: fwdX,
          tangentZ: fwdZ,
          heading: input.playerHeading,
          corridorId: road.corridorId || 'debug_corridor',
          corridorName: road.corridorName || 'Debug Rural Corridor',
          corridorWidthM: Math.max(AMBUSH_CONFIG.map.minCorridorWidthM, road.corridorWidthM),
          roadTag: road.tag === 'mountainRural' ? 'mountainRural' : 'rural',
          distAheadM: dist,
        };
      }
      this.lastEligibilityReason = 'no_forward_escapable_site';
      this.bus.emit('director:candidateEvaluated', {
        eligible: false,
        reason: this.lastEligibilityReason,
        isRural: road.isRural,
        roadName: road.corridorName,
      });
      return null;
    }

    this.lastEligibilityReason = 'triggered';
    this.bus.emit('director:candidateEvaluated', {
      eligible: true,
      reason: 'triggered',
      isRural: road.isRural,
      roadName: road.corridorName,
    });
    return site;
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public reset(): void {
    this.resetCooldowns();
  }

  public dispose(): void {}

  public serialize(): {
    lastTriggerSec: number;
    hasTriggeredOnce: boolean;
    corridors: Record<string, number>;
  } {
    return this.serializeCooldowns();
  }

  public deserialize(data?: {
    lastTriggerSec?: number;
    hasTriggeredOnce?: boolean;
    corridors?: Record<string, number>;
  } | null): void {
    this.restoreCooldowns(data ?? undefined);
  }
}
