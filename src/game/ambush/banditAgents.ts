/**
 * Zero-allocation fixed-pool BanditAgent manager covering all 4 roles:
 * BLOCKER, CHASER, SHOOTER, and FLANKER.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { AmbushEventBus, BanditRole } from './eventBus';
import type { SeededRng } from './rng';
import type { AmbushSpawnSite } from './ruralMapQueries';
import { groundHeightAt } from '../worldData';

export interface BanditAgentState {
  id: number;
  active: boolean;
  role: BanditRole;
  x: number;
  y: number;
  z: number;
  heading: number;
  speedMs: number;
  telegraphTimerSec: number;
  fireCooldownSec: number;
  stunTimerSec: number;
  plate: string;
  colorHex: number;
  corridorTangentX: number;
  corridorTangentZ: number;
  blockerCenterX: number;
  blockerCenterZ: number;
}

const BANDIT_PLATES = ['BW 914 MW', 'MN 308 MW', 'ZA 622 MW'] as const;
const BANDIT_COLORS = [0x2b2d30, 0x4a2518, 0x3a3228] as const;
const ROLE_CYCLE: readonly BanditRole[] = ['BLOCKER', 'SHOOTER', 'CHASER', 'FLANKER'];

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class BanditAgentPool {
  private readonly pool: BanditAgentState[] = [];
  private readonly bus: AmbushEventBus;

  constructor(bus: AmbushEventBus) {
    this.bus = bus;
    for (let i = 0; i < AMBUSH_CONFIG.banditPool.maxPoolSize; i++) {
      this.pool.push({
        id: i,
        active: false,
        role: ROLE_CYCLE[i % ROLE_CYCLE.length],
        x: 0,
        y: 0,
        z: 0,
        heading: 0,
        speedMs: 0,
        telegraphTimerSec: 0,
        fireCooldownSec: 0,
        stunTimerSec: 0,
        plate: BANDIT_PLATES[i % BANDIT_PLATES.length],
        colorHex: BANDIT_COLORS[i % BANDIT_COLORS.length],
        corridorTangentX: 0,
        corridorTangentZ: -1,
        blockerCenterX: 0,
        blockerCenterZ: 0,
      });
    }
  }

  public getPool(): readonly BanditAgentState[] {
    return this.pool;
  }

  public getActiveCount(): number {
    let count = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) count++;
    }
    return count;
  }

  public getNearestDistanceM(px: number, pz: number): number {
    let best = Infinity;
    for (let i = 0; i < this.pool.length; i++) {
      const a = this.pool[i];
      if (!a.active) continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < best) best = d;
    }
    return best;
  }

  public spawnSquad(site: AmbushSpawnSite, count: number, rng: SeededRng): void {
    this.despawnAll();
    const clampedCount = Math.max(1, Math.min(AMBUSH_CONFIG.banditPool.maxPoolSize, count));
    const roles: BanditRole[] = ['BLOCKER', 'SHOOTER', rng.chance(0.5) ? 'CHASER' : 'FLANKER'];

    const perpX = -site.tangentZ;
    const perpZ = site.tangentX;

    // Blocker sits to one side only, guaranteeing >= escapeGapMinWidthM on the opposite side
    const sideSign = rng.chance(0.5) ? 1 : -1;
    const maxSafeOffset = Math.max(
      1.8,
      site.corridorWidthM * 0.5 - AMBUSH_CONFIG.agents.escapeGapMinWidthM * 0.35,
    );
    const blockerOffset =
      sideSign * Math.min(AMBUSH_CONFIG.agents.blockerOffsetLateralM, maxSafeOffset);

    for (let i = 0; i < clampedCount; i++) {
      const slot = this.pool[i];
      const role = roles[i % roles.length];
      slot.active = true;
      slot.role = role;
      slot.corridorTangentX = site.tangentX;
      slot.corridorTangentZ = site.tangentZ;
      slot.blockerCenterX = site.x;
      slot.blockerCenterZ = site.z;
      slot.stunTimerSec = 0;
      slot.telegraphTimerSec = 0;
      slot.fireCooldownSec = AMBUSH_CONFIG.weapons.fireIntervalSec * (0.6 + i * 0.35);

      if (role === 'BLOCKER') {
        slot.x = site.x + perpX * blockerOffset;
        slot.z = site.z + perpZ * blockerOffset;
        slot.heading = normalizeAngle(site.heading + sideSign * 0.95);
        slot.speedMs = 0;
      } else if (role === 'SHOOTER') {
        const behindOffset = 14 + i * 4;
        slot.x = site.x - perpX * sideSign * 2.4 + site.tangentX * behindOffset;
        slot.z = site.z - perpZ * sideSign * 2.4 + site.tangentZ * behindOffset;
        slot.heading = normalizeAngle(site.heading + Math.PI);
        slot.speedMs = 10;
      } else {
        // CHASER or FLANKER starts just beyond blocker
        const offsetAlong = role === 'FLANKER' ? 22 : 28;
        const lateral = -sideSign * (role === 'FLANKER' ? 3.2 : 1.5);
        slot.x = site.x + site.tangentX * offsetAlong + perpX * lateral;
        slot.z = site.z + site.tangentZ * offsetAlong + perpZ * lateral;
        slot.heading = normalizeAngle(site.heading + Math.PI);
        slot.speedMs = 14;
      }

      slot.y = groundHeightAt(slot.x, slot.z);
    }
  }

  public despawnAll(): void {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].active = false;
      this.pool[i].speedMs = 0;
      this.pool[i].telegraphTimerSec = 0;
    }
  }

  public applyRamImpact(agentId: number): void {
    const slot = this.pool[agentId];
    if (!slot || !slot.active) return;
    slot.stunTimerSec = 1.6;
    slot.speedMs *= 1 - AMBUSH_CONFIG.agents.ramKnockSpeedDropRatio;
  }

  public step(
    dtSec: number,
    playerX: number,
    playerZ: number,
    playerHeading: number,
    playerSpeedMs: number,
    slowerHazards: boolean,
  ): void {
    if (dtSec <= 0) return;

    const cfg = AMBUSH_CONFIG.agents;
    const hazardScale = slowerHazards ? 0.8 : 1.0;
    const maxChaseMs =
      Math.min(
        (cfg.baseChaseSpeedKmh / 3.6) * (1 + AMBUSH_CONFIG.director.maxBanditTopSpeedBoost),
        Math.max(cfg.baseChaseSpeedKmh / 3.6, Math.abs(playerSpeedMs) * 1.08),
      ) * hazardScale;

    const playerFwdX = -Math.sin(playerHeading);
    const playerFwdZ = -Math.cos(playerHeading);
    const playerRightX = Math.cos(playerHeading);
    const playerRightZ = -Math.sin(playerHeading);

    for (let i = 0; i < this.pool.length; i++) {
      const agent = this.pool[i];
      if (!agent.active) continue;

      const distToPlayer = Math.hypot(playerX - agent.x, playerZ - agent.z);
      if (distToPlayer > cfg.despawnFarM) {
        agent.active = false;
        continue;
      }

      if (agent.stunTimerSec > 0) {
        agent.stunTimerSec = Math.max(0, agent.stunTimerSec - dtSec);
      }

      if (agent.fireCooldownSec > 0) {
        agent.fireCooldownSec = Math.max(0, agent.fireCooldownSec - dtSec);
      }

      if (agent.role === 'BLOCKER') {
        // Hold lateral blockade position leaving escape gap, gently orient toward player
        const dx = playerX - agent.x;
        const dz = playerZ - agent.z;
        const desiredHeading = Math.atan2(-dx, -dz);
        const diff = normalizeAngle(desiredHeading - agent.heading);
        agent.heading = normalizeAngle(
          agent.heading + Math.sign(diff) * Math.min(Math.abs(diff), 0.7 * dtSec),
        );
        agent.speedMs = Math.max(0, agent.speedMs - 14 * dtSec);
        agent.y = groundHeightAt(agent.x, agent.z);
        continue;
      }

      // Compute role-specific pursuit target
      let targetX = playerX;
      let targetZ = playerZ;
      let targetSpeedMs = maxChaseMs;

      if (agent.role === 'CHASER') {
        targetX = playerX - playerFwdX * cfg.chaserFollowDistM;
        targetZ = playerZ - playerFwdZ * cfg.chaserFollowDistM;
      } else if (agent.role === 'FLANKER') {
        const flankSide = i % 2 === 0 ? 1 : -1;
        targetX = playerX + playerRightX * flankSide * cfg.flankerLateralM + playerFwdX * 4;
        targetZ = playerZ + playerRightZ * flankSide * cfg.flankerLateralM + playerFwdZ * 4;
      } else if (agent.role === 'SHOOTER') {
        targetX = playerX - playerFwdX * cfg.shooterOptimalRangeM * 0.75 + playerRightX * 4;
        targetZ = playerZ - playerFwdZ * cfg.shooterOptimalRangeM * 0.75 + playerRightZ * 4;
        if (distToPlayer <= cfg.shooterOptimalRangeM * 0.8) {
          targetSpeedMs = Math.max(8, Math.abs(playerSpeedMs) * 0.92);
        }
      }

      const toTargetX = targetX - agent.x;
      const toTargetZ = targetZ - agent.z;
      const toDist = Math.hypot(toTargetX, toTargetZ);

      if (toDist > 1) {
        const desiredHeading = Math.atan2(-toTargetX, -toTargetZ);
        const angleDiff = normalizeAngle(desiredHeading - agent.heading);
        const maxTurn = cfg.agentTurnRateRadPerSec * dtSec;
        agent.heading = normalizeAngle(
          agent.heading + Math.sign(angleDiff) * Math.min(Math.abs(angleDiff), maxTurn),
        );
      }

      const desiredSpeed = agent.stunTimerSec > 0 ? 4 : Math.min(maxChaseMs, targetSpeedMs);
      const accelMs = (cfg.agentAccelKmhPerSec / 3.6) * dtSec;
      if (agent.speedMs < desiredSpeed) {
        agent.speedMs = Math.min(desiredSpeed, agent.speedMs + accelMs);
      } else {
        agent.speedMs = Math.max(desiredSpeed, agent.speedMs - accelMs * 1.4);
      }

      agent.x += -Math.sin(agent.heading) * agent.speedMs * dtSec;
      agent.z += -Math.cos(agent.heading) * agent.speedMs * dtSec;
      agent.y = groundHeightAt(agent.x, agent.z);

      // Update firing telegraph for SHOOTER & FLANKER
      if (
        (agent.role === 'SHOOTER' || agent.role === 'FLANKER') &&
        agent.stunTimerSec <= 0 &&
        distToPlayer <= AMBUSH_CONFIG.weapons.maxEffectiveRangeM
      ) {
        if (agent.telegraphTimerSec > 0) {
          agent.telegraphTimerSec = Math.max(0, agent.telegraphTimerSec - dtSec);
        } else if (agent.fireCooldownSec <= 0) {
          agent.telegraphTimerSec = AMBUSH_CONFIG.weapons.telegraphDurationSec;
          this.bus.emit('bandit:telegraph', {
            agentId: agent.id,
            role: agent.role,
            distanceM: Math.round(distToPlayer),
          });
        }
      } else {
        agent.telegraphTimerSec = 0;
      }
    }
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public reset(): void {
    this.despawnAll();
  }

  public dispose(): void {
    this.despawnAll();
  }

  public serialize(): { activeCount: number } {
    return { activeCount: this.getActiveCount() };
  }

  public deserialize(_data?: { activeCount?: number } | null): void {
    this.despawnAll();
  }
}
