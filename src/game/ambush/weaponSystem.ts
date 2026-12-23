/**
 * Fixed-pool projectile WeaponSystem with telegraph lead, high-speed evasion,
 * and weighted vehicle subsystem hits.
 */

import { AMBUSH_CONFIG } from './ambushConfig';
import type { BanditAgentPool } from './banditAgents';
import type { AmbushEventBus, SubsystemHitKind } from './eventBus';
import type { SeededRng } from './rng';
import type { VehicleDamageModel } from './vehicleDamageModel';

export interface ProjectileSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  lifeSec: number;
  willHitPlayer: boolean;
}

export class WeaponSystem {
  private readonly projectiles: ProjectileSlot[] = [];
  private readonly bus: AmbushEventBus;
  public shotsFired = 0;
  public hitsLanded = 0;

  constructor(bus: AmbushEventBus) {
    this.bus = bus;
    for (let i = 0; i < AMBUSH_CONFIG.banditPool.projectilePoolSize; i++) {
      this.projectiles.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        vx: 0,
        vz: 0,
        lifeSec: 0,
        willHitPlayer: false,
      });
    }
  }

  public getProjectiles(): readonly ProjectileSlot[] {
    return this.projectiles;
  }

  public reset(): void {
    this.shotsFired = 0;
    this.hitsLanded = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].active = false;
      this.projectiles[i].lifeSec = 0;
    }
  }

  private pickSubsystemHit(rng: SeededRng): SubsystemHitKind {
    const w = AMBUSH_CONFIG.weapons.subsystemWeights;
    const roll = rng.next();
    if (roll < w.wheel) return 'wheel';
    if (roll < w.wheel + w.window) return 'window';
    if (roll < w.wheel + w.window + w.engine) return 'engine';
    return 'fuel';
  }

  private spawnProjectile(
    sx: number,
    sy: number,
    sz: number,
    tx: number,
    tz: number,
    willHit: boolean,
  ): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      const slot = this.projectiles[i];
      if (!slot.active) {
        const dx = tx - sx;
        const dz = tz - sz;
        const len = Math.hypot(dx, dz) || 1;
        const spd = AMBUSH_CONFIG.weapons.projectileSpeedMs;
        slot.active = true;
        slot.x = sx;
        slot.y = sy + 1.1;
        slot.z = sz;
        slot.vx = (dx / len) * spd;
        slot.vz = (dz / len) * spd;
        slot.lifeSec = AMBUSH_CONFIG.weapons.projectileMaxLifeSec;
        slot.willHitPlayer = willHit;
        return;
      }
    }
  }

  public step(
    dtSec: number,
    agents: BanditAgentPool,
    damageModel: VehicleDamageModel,
    playerX: number,
    playerY: number,
    playerZ: number,
    playerSpeedKmh: number,
    rng: SeededRng,
    ambushActive: boolean,
  ): void {
    if (dtSec <= 0) return;

    const cfg = AMBUSH_CONFIG.weapons;
    const pool = agents.getPool();

    if (ambushActive) {
      for (let i = 0; i < pool.length; i++) {
        const agent = pool[i];
        if (!agent.active) continue;
        if (agent.role !== 'SHOOTER' && agent.role !== 'FLANKER') continue;
        if (agent.stunTimerSec > 0) continue;

        const dist = Math.hypot(playerX - agent.x, playerZ - agent.z);
        if (dist > cfg.maxEffectiveRangeM) continue;

        // Fire when telegraph just completed and cooldown is ready
        if (agent.fireCooldownSec <= 0 && agent.telegraphTimerSec <= 0.02) {
          agent.fireCooldownSec = cfg.fireIntervalSec * rng.range(0.85, 1.2);
          agent.telegraphTimerSec = 0;

          const speedEvaded =
            playerSpeedKmh >= cfg.evasionHighSpeedKmh && rng.chance(cfg.highSpeedMissChance);
          const distPenalty = Math.min(0.45, dist / (cfg.maxEffectiveRangeM * 1.8));
          const willHit = !speedEvaded && rng.chance(Math.max(0.25, 0.78 - distPenalty));

          const spread = willHit ? 0.35 : cfg.baseHitSpreadM * 2.4;
          const targetX = playerX + rng.range(-spread, spread);
          const targetZ = playerZ + rng.range(-spread, spread);

          this.shotsFired++;
          this.spawnProjectile(agent.x, agent.y, agent.z, targetX, targetZ, willHit);
          this.bus.emit('weapon:shotFired', {
            agentId: agent.id,
            x: agent.x,
            y: agent.y + 1.1,
            z: agent.z,
            targetX,
            targetZ,
          });
        }
      }
    }

    // Advance active projectile pool
    for (let i = 0; i < this.projectiles.length; i++) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.x += p.vx * dtSec;
      p.z += p.vz * dtSec;
      p.y += (playerY + 0.9 - p.y) * Math.min(1, dtSec * 6);
      p.lifeSec -= dtSec;

      const dPlayer = Math.hypot(playerX - p.x, playerZ - p.z);
      if (dPlayer <= 2.4) {
        if (p.willHitPlayer && ambushActive) {
          this.hitsLanded++;
          const hitKind = this.pickSubsystemHit(rng);
          damageModel.applySubsystemHit(hitKind, rng);
        }
        p.active = false;
        continue;
      }

      if (p.lifeSec <= 0) {
        p.active = false;
      }
    }
  }

  public init(): void {}

  public update(_dtSec: number): void {}

  public dispose(): void {
    this.reset();
  }

  public serialize(): { shotsFired: number; hitsLanded: number } {
    return { shotsFired: this.shotsFired, hitsLanded: this.hitsLanded };
  }

  public deserialize(data?: { shotsFired?: number; hitsLanded?: number } | null): void {
    this.reset();
    if (!data) return;
    this.shotsFired = typeof data.shotsFired === 'number' && Number.isFinite(data.shotsFired) ? Math.max(0, Math.round(data.shotsFired)) : 0;
    this.hitsLanded = typeof data.hitsLanded === 'number' && Number.isFinite(data.hitsLanded) ? Math.max(0, Math.round(data.hitsLanded)) : 0;
  }
}
