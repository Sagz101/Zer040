import {
  CRASH_DAMAGE_CONFIG,
  type DamageEntityType,
  type DamageTier,
} from './crashDamageConfig';
import {
  DamageableEntity,
  type DestroyedEventPayload,
  type ImpactContext,
  type ImpactEventPayload,
  type Vec3Like,
} from './damageable';
import {
  createFallTrackState,
  stepVerticalFallAndSurface,
  type FallTrackState,
  type SurfaceHeightSampler,
} from './fallDetector';
import {
  createRagdollState,
  launchRagdollFromImpact,
  stepRagdollPhysics,
  type RagdollActorState,
} from './ragdollController';

export interface CrashCoordinatorCallbacks {
  onVehicleImpact?: (payload: ImpactEventPayload) => void;
  onVehicleDamaged?: (tier: DamageTier, damage: number, health: number, source: string) => void;
  onVehicleDestroyed?: (payload: DestroyedEventPayload, ejectRagdoll: boolean) => void;
  onOccupantHurt?: (damage: number, occupantHealth: number, tier: DamageTier) => void;
  onOccupantDestroyed?: (cause: string) => void;
  onRagdollLanded?: (impactSpeedMs: number, dropM: number) => void;
}

export interface CrashTelemetrySummary {
  vehicleState: string;
  lastTier: DamageTier;
  lastImpactSpeedKmh: number;
  lastFallDropM: number;
  airborne: boolean;
  crumplePct: number;
  occupantHealth: number;
  seatbeltFastened: boolean;
  ejectedRagdollActive: boolean;
  smokeActive: boolean;
  fireActive: boolean;
  wrecked: boolean;
}

/**
 * Coordinates the unified DamageableEntity components across player vehicle,
 * player occupant (seatbelt damage transfer + ragdoll ejection), and world entities
 * (AI traffic, pedestrians, small animals, large animals).
 */
export class CrashDamageCoordinator {
  public playerVehicle: DamageableEntity;
  public playerOccupant: DamageableEntity;
  public vehicleFall: FallTrackState;
  public onFootFall: FallTrackState;
  public ejectedRagdoll: RagdollActorState;
  public seatbeltFastened = true;
  public fireBurnTimerSec = 0;
  public explosionBurstRemainingSec = 0;
  public lastImpactNormal: Vec3Like | null = null;

  private readonly entityRegistry = new Map<string, DamageableEntity>();
  private callbacks: CrashCoordinatorCallbacks;

  constructor(callbacks: CrashCoordinatorCallbacks = {}) {
    this.callbacks = callbacks;
    this.playerVehicle = new DamageableEntity('player_vehicle', 'car');
    this.playerOccupant = new DamageableEntity('player_occupant', 'person');
    this.vehicleFall = createFallTrackState(0);
    this.onFootFall = createFallTrackState(0);
    this.ejectedRagdoll = createRagdollState();
    this.attachPlayerListeners();
  }

  public setCallbacks(callbacks: CrashCoordinatorCallbacks): void {
    this.callbacks = callbacks;
  }

  public setVehicleClass(isTruck: boolean): void {
    const desiredType: DamageEntityType = isTruck ? 'truck' : 'car';
    if (this.playerVehicle.entityType === desiredType) return;
    const prevHpRatio = this.playerVehicle.health / Math.max(1, this.playerVehicle.maxHealth);
    this.playerVehicle = new DamageableEntity('player_vehicle', desiredType);
    this.playerVehicle.health = Math.max(0, Math.round(this.playerVehicle.maxHealth * prevHpRatio));
    this.attachPlayerListeners();
  }

  public resetAll(groundY = 0): void {
    this.playerVehicle.reset();
    this.playerOccupant.reset();
    this.vehicleFall = createFallTrackState(groundY);
    this.onFootFall = createFallTrackState(groundY);
    this.ejectedRagdoll = createRagdollState();
    this.fireBurnTimerSec = 0;
    this.explosionBurstRemainingSec = 0;
    this.lastImpactNormal = null;
  }

  public syncExternalVehicleHealth(healthPct: number): void {
    const pct = Math.max(0, Math.min(100, healthPct));
    this.playerVehicle.health = (pct / 100) * this.playerVehicle.maxHealth;
    if (pct >= 100) {
      this.playerVehicle.reset();
      this.fireBurnTimerSec = 0;
      this.explosionBurstRemainingSec = 0;
    } else if (pct <= 0) {
      this.playerVehicle.state = 'destroyed';
      this.playerVehicle.crumpleLevel = 1;
    } else if (pct <= 20) {
      this.playerVehicle.state = 'burning';
    } else if (pct <= 50) {
      this.playerVehicle.state = 'wrecked';
    }
  }

  public toggleSeatbelt(): boolean {
    this.seatbeltFastened = !this.seatbeltFastened;
    return this.seatbeltFastened;
  }

  public getSeatbeltDamageShare(): number {
    return this.seatbeltFastened
      ? CRASH_DAMAGE_CONFIG.occupants.seatbeltDamageShare
      : CRASH_DAMAGE_CONFIG.occupants.noSeatbeltDamageShare;
  }

  public registerOrGetWorldEntity(id: string, entityType: DamageEntityType): DamageableEntity {
    const existing = this.entityRegistry.get(id);
    if (existing && existing.entityType === entityType) return existing;
    const created = new DamageableEntity(id, entityType);
    this.entityRegistry.set(id, created);
    return created;
  }

  public resetWorldEntities(): void {
    for (const entity of this.entityRegistry.values()) {
      entity.reset();
    }
  }

  public stepTimers(dt: number): void {
    const safeDt = Math.max(0, Math.min(0.1, dt));
    this.playerVehicle.stepCooldown(safeDt);
    this.playerOccupant.stepCooldown(safeDt);
    if (this.explosionBurstRemainingSec > 0) {
      this.explosionBurstRemainingSec = Math.max(0, this.explosionBurstRemainingSec - safeDt);
    }
    if (this.playerVehicle.state === 'burning' || this.playerVehicle.state === 'destroyed') {
      this.fireBurnTimerSec += safeDt;
    }
    for (const entity of this.entityRegistry.values()) {
      entity.stepCooldown(safeDt);
    }
  }

  /**
   * Steps ground vehicle vertical fall/cliff/edge detection and landing damage.
   */
  public stepVehicleFall(
    dt: number,
    prevX: number,
    prevY: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    vx: number,
    vz: number,
    sampleSurfaceY: SurfaceHeightSampler,
  ) {
    return stepVerticalFallAndSurface({
      dt,
      prevX,
      prevY,
      prevZ,
      nextX,
      nextZ,
      vx,
      vz,
      fallState: this.vehicleFall,
      damageable: this.playerVehicle,
      sampleSurfaceY,
    });
  }

  /**
   * Steps on-foot player vertical fall/cliff/kill-zone detection.
   */
  public stepOnFootFall(
    dt: number,
    prevX: number,
    prevY: number,
    prevZ: number,
    nextX: number,
    nextZ: number,
    vx: number,
    vz: number,
    sampleSurfaceY: SurfaceHeightSampler,
  ) {
    return stepVerticalFallAndSurface({
      dt,
      prevX,
      prevY,
      prevZ,
      nextX,
      nextZ,
      vx,
      vz,
      fallState: this.onFootFall,
      damageable: this.playerOccupant,
      sampleSurfaceY,
    });
  }

  /**
   * Applies an impact against the player's car/truck (wall, vehicle, cliff, etc.).
   */
  public applyPlayerVehicleImpact(context: ImpactContext): ImpactEventPayload {
    if (context.normal) {
      const length = Math.hypot(context.normal.x, context.normal.y, context.normal.z);
      if (length > 1e-6) this.lastImpactNormal = { x: context.normal.x / length, y: context.normal.y / length, z: context.normal.z / length };
    }
    return this.playerVehicle.takeImpact(context);
  }

  /**
   * Applies a unified impact between a moving vehicle (e.g. player car) and any world entity
   * (person, smallAnimal, largeAnimal, or another car/truck).
   */
  public applyVehicleToEntityImpact(
    entityId: string,
    entityType: DamageEntityType,
    relativeImpactSpeedMs: number,
    normal?: Vec3Like,
    point?: Vec3Like,
    source = 'vehicleCollision',
  ): ImpactEventPayload {
    const target = this.registerOrGetWorldEntity(entityId, entityType);
    return target.takeImpact({
      impactSpeedMs: relativeImpactSpeedMs,
      normal,
      point,
      source,
    });
  }

  /**
   * Ejects the car occupant as a 3D ragdoll carrying the car's horizontal and vertical velocity.
   */
  public ejectOccupantRagdoll(
    x: number,
    y: number,
    z: number,
    heading: number,
    carVx: number,
    carVy: number,
    carVz: number,
  ): void {
    if (this.ejectedRagdoll.active) return;
    launchRagdollFromImpact(
      this.ejectedRagdoll,
      x,
      y,
      z,
      heading,
      carVx,
      carVy,
      carVz,
      CRASH_DAMAGE_CONFIG.occupants.ejectLateralScatterMs,
    );
  }

  public stepEjectedRagdoll(dt: number, sampleSurfaceY: SurfaceHeightSampler) {
    const res = stepRagdollPhysics(this.ejectedRagdoll, this.playerOccupant, dt, sampleSurfaceY);
    if (res.landed) {
      this.callbacks.onRagdollLanded?.(
        this.ejectedRagdoll.fallState.lastLandingImpactSpeedMs,
        this.ejectedRagdoll.fallState.lastFallDropM,
      );
    }
    return res;
  }

  /**
   * Debug helper: lifts the vehicle cleanly to `heightM` above the ground to test fall & crash tiers.
   */
  public prepareDebugDrop(surfaceY: number, heightM: number): number {
    const dropY = surfaceY + Math.max(1, heightM);
    this.vehicleFall.grounded = false;
    this.vehicleFall.airborne = true;
    this.vehicleFall.vy = 0;
    this.vehicleFall.leaveGroundY = dropY;
    this.vehicleFall.peakY = dropY;
    this.vehicleFall.airTimeSec = 0;
    this.vehicleFall.killZoneTriggered = false;
    return dropY;
  }

  public getTelemetrySummary(): CrashTelemetrySummary {
    const hpPct = (this.playerVehicle.health / Math.max(1, this.playerVehicle.maxHealth)) * 100;
    return {
      vehicleState: this.playerVehicle.state,
      lastTier: this.playerVehicle.lastTier,
      lastImpactSpeedKmh: Math.round(this.playerVehicle.lastImpactSpeedMs * 3.6),
      lastFallDropM: Number(this.vehicleFall.lastFallDropM.toFixed(1)),
      airborne: this.vehicleFall.airborne,
      crumplePct: Math.round(this.playerVehicle.crumpleLevel * 100),
      occupantHealth: Math.round(this.playerOccupant.health),
      seatbeltFastened: this.seatbeltFastened,
      ejectedRagdollActive: this.ejectedRagdoll.active,
      smokeActive: hpPct <= 50 && hpPct > 0,
      fireActive: this.playerVehicle.state === 'burning' || (this.playerVehicle.state === 'destroyed' && this.fireBurnTimerSec < 12),
      wrecked: this.playerVehicle.state === 'wrecked' || this.playerVehicle.state === 'burning' || this.playerVehicle.isDestroyed,
    };
  }

  private attachPlayerListeners(): void {
    this.playerVehicle.on('onImpact', (payload) => {
      this.callbacks.onVehicleImpact?.(payload);
    });

    this.playerVehicle.on('onDamaged', (payload) => {
      // Transfer share of vehicle crash damage to occupant (40% buckled, 75% unbuckled)
      if (payload.damage > 0) {
        const share = this.getSeatbeltDamageShare();
        const occupantDmg = payload.damage * share;
        if (occupantDmg > 0.25 && !this.playerOccupant.isDestroyed) {
          const occTier: DamageTier =
            payload.tier === 'severe' || payload.tier === 'lethal'
              ? 'severe'
              : occupantDmg >= 12
                ? 'moderate'
                : 'minor';
          const occRes = this.playerOccupant.applyRawDamage(
            occupantDmg,
            `vehicle:${payload.source}`,
            occTier,
          );
          this.callbacks.onOccupantHurt?.(occupantDmg, occRes.health, occRes.tier);
        }
      }
      this.callbacks.onVehicleDamaged?.(payload.tier, payload.damage, payload.health, payload.source);
    });

    this.playerVehicle.on('onDestroyed', (payload) => {
      this.explosionBurstRemainingSec = CRASH_DAMAGE_CONFIG.visuals.explosionBurstSec;
      const shouldEject = !payload.killZone;
      this.callbacks.onVehicleDestroyed?.(payload, shouldEject);
    });

    this.playerOccupant.on('onDestroyed', (payload) => {
      this.callbacks.onOccupantDestroyed?.(payload.cause);
    });
  }
}
