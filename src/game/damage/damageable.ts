import {
  CRASH_DAMAGE_CONFIG,
  ENTITY_DAMAGE_PROFILES,
  type DamageEntityType,
  type DamageTier,
  type EntityDamageProfile,
} from './crashDamageConfig';

export type EntityLifecycleState =
  | 'intact'
  | 'damaged'
  | 'stumbling'
  | 'injured'
  | 'ragdoll'
  | 'wrecked'
  | 'burning'
  | 'destroyed';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export interface ImpactContext {
  /** Impact speed along contact normal OR magnitude of sudden delta-V (m/s). */
  impactSpeedMs: number;
  /** Optional surface/contact normal pointing outward from obstacle into entity. */
  normal?: Vec3Like;
  /** Optional world-space hit point. */
  point?: Vec3Like;
  /** Optional fall height drop (m) if impact came from a fall. */
  fallHeightM?: number;
  /** Optional source tag ('cliff', 'wall', 'vehicle', 'fall', 'killZone', etc.). */
  source?: string;
}

export interface ImpactEventPayload {
  entityId: string;
  entityType: DamageEntityType;
  impactSpeedMs: number;
  effectiveImpactSpeedMs: number;
  rawDamage: number;
  appliedDamage: number;
  tier: DamageTier;
  healthAfter: number;
  maxHealth: number;
  source: string;
  point?: Vec3Like;
  normal?: Vec3Like;
  fallHeightM?: number;
}

export interface DamagedEventPayload {
  entityId: string;
  entityType: DamageEntityType;
  damage: number;
  tier: DamageTier;
  health: number;
  maxHealth: number;
  state: EntityLifecycleState;
  source: string;
}

export interface DestroyedEventPayload {
  entityId: string;
  entityType: DamageEntityType;
  cause: string;
  lethalImpact: boolean;
  killZone: boolean;
  point?: Vec3Like;
}

export interface DamageableEvents {
  onImpact: (payload: ImpactEventPayload) => void;
  onDamaged: (payload: DamagedEventPayload) => void;
  onDestroyed: (payload: DestroyedEventPayload) => void;
}

export interface IDamageable {
  readonly id: string;
  readonly entityType: DamageEntityType;
  health: number;
  readonly maxHealth: number;
  toleranceMs: number;
  fragility: number;
  safeFallHeightM: number;
  state: EntityLifecycleState;
  readonly isDestroyed: boolean;
  takeImpact(context: ImpactContext): ImpactEventPayload;
  applyRawDamage(amount: number, source?: string, explicitTier?: DamageTier): DamagedEventPayload;
  triggerKillZone(point?: Vec3Like): void;
  heal(amount: number): void;
  reset(fullHealth?: number): void;
  on<K extends keyof DamageableEvents>(event: K, listener: DamageableEvents[K]): () => void;
}

/**
 * Pure deterministic impact damage equation required across all entities:
 *   damage = impactSpeed > tolerance ? (impactSpeed - tolerance)^1.5 * fragility : 0
 */
export function computeImpactDamageAmount(
  impactSpeedMs: number,
  toleranceMs: number,
  fragility: number,
): number {
  if (!Number.isFinite(impactSpeedMs) || !Number.isFinite(toleranceMs) || !Number.isFinite(fragility)) {
    return 0;
  }
  const excess = impactSpeedMs - toleranceMs;
  if (excess <= 0 || fragility <= 0) return 0;
  return Math.pow(excess, 1.5) * fragility;
}

/**
 * Computes impact speed along a surface normal: max(0, -(velocity · normal)).
 * Falls back to full velocity magnitude when no normal is supplied.
 */
export function computeNormalImpactSpeed(velocity: Vec3Like, normal?: Vec3Like): number {
  if (!normal) {
    return Math.hypot(velocity.x, velocity.y, velocity.z);
  }
  const nLen = Math.hypot(normal.x, normal.y, normal.z);
  if (nLen <= 1e-6) {
    return Math.hypot(velocity.x, velocity.y, velocity.z);
  }
  const nx = normal.x / nLen;
  const ny = normal.y / nLen;
  const nz = normal.z / nLen;
  return Math.max(0, -(velocity.x * nx + velocity.y * ny + velocity.z * nz));
}

/**
 * Computes sudden velocity-change magnitude between frames for delta-V crash detection.
 */
export function computeDeltaVImpactSpeed(prevVel: Vec3Like, nextVel: Vec3Like): number {
  return Math.hypot(nextVel.x - prevVel.x, nextVel.y - prevVel.y, nextVel.z - prevVel.z);
}

/**
 * Classifies damage severity into Minor, Moderate, Severe, or Lethal tiers.
 */
export function classifyDamageTier(
  damage: number,
  resultingHealth: number,
  profile: EntityDamageProfile,
): DamageTier {
  if (damage <= 0.01 && resultingHealth > 0) return 'none';
  if (resultingHealth <= 0 || damage >= profile.lethalDamageThreshold) return 'lethal';
  if (damage >= profile.severeDamageThreshold) return 'severe';
  if (damage >= profile.moderateDamageThreshold) return 'moderate';
  return 'minor';
}

/**
 * Reusable damageable component shared across cars, trucks, people, and animals.
 * Exposes typed signals (`onImpact`, `onDamaged`, `onDestroyed`) for VFX, audio, physics, and UI.
 */
export class DamageableEntity implements IDamageable {
  public readonly id: string;
  public readonly entityType: DamageEntityType;
  public health: number;
  public readonly maxHealth: number;
  public toleranceMs: number;
  public fragility: number;
  public safeFallHeightM: number;
  public state: EntityLifecycleState = 'intact';
  public lastTier: DamageTier = 'none';
  public lastImpactSpeedMs = 0;
  public totalDamageTaken = 0;
  public crumpleLevel = 0; // 0..1 visual deformation
  public impactCooldownRemaining = 0;

  private readonly profile: EntityDamageProfile;
  private listeners: {
    onImpact: Set<DamageableEvents['onImpact']>;
    onDamaged: Set<DamageableEvents['onDamaged']>;
    onDestroyed: Set<DamageableEvents['onDestroyed']>;
  } = {
    onImpact: new Set(),
    onDamaged: new Set(),
    onDestroyed: new Set(),
  };

  constructor(
    id: string,
    entityType: DamageEntityType,
    overrides?: Partial<Pick<EntityDamageProfile, 'maxHealth' | 'toleranceMs' | 'fragility' | 'safeFallHeightM'>>,
  ) {
    this.id = id;
    this.entityType = entityType;
    this.profile = ENTITY_DAMAGE_PROFILES[entityType];
    this.maxHealth = overrides?.maxHealth ?? this.profile.maxHealth;
    this.health = this.maxHealth;
    this.toleranceMs = overrides?.toleranceMs ?? this.profile.toleranceMs;
    this.fragility = overrides?.fragility ?? this.profile.fragility;
    this.safeFallHeightM = overrides?.safeFallHeightM ?? this.profile.safeFallHeightM;
  }

  public get isDestroyed(): boolean {
    return this.state === 'destroyed' || this.health <= 0;
  }

  public stepCooldown(dt: number): void {
    if (this.impactCooldownRemaining > 0) {
      this.impactCooldownRemaining = Math.max(0, this.impactCooldownRemaining - Math.max(0, dt));
    }
  }

  public on<K extends keyof DamageableEvents>(event: K, listener: DamageableEvents[K]): () => void {
    const set = this.listeners[event] as Set<DamageableEvents[K]>;
    set.add(listener);
    return () => {
      set.delete(listener);
    };
  }

  public takeImpact(context: ImpactContext): ImpactEventPayload {
    const source = context.source ?? 'impact';
    const speed = Math.max(0, Number.isFinite(context.impactSpeedMs) ? context.impactSpeedMs : 0);
    const fallDrop = Math.max(0, context.fallHeightM ?? 0);

    // If drop exceeded safeFallHeight, ensure effective impact speed reflects fall energy even if dt clipped.
    let effectiveSpeed = speed;
    if (fallDrop > this.safeFallHeightM) {
      const gravitySpeed = Math.sqrt(2 * CRASH_DAMAGE_CONFIG.gravityMs2 * fallDrop);
      effectiveSpeed = Math.max(effectiveSpeed, gravitySpeed);
    }

    if (this.impactCooldownRemaining > 0 && source !== 'killZone') {
      return {
        entityId: this.id,
        entityType: this.entityType,
        impactSpeedMs: speed,
        effectiveImpactSpeedMs: effectiveSpeed,
        rawDamage: 0,
        appliedDamage: 0,
        tier: 'none',
        healthAfter: this.health,
        maxHealth: this.maxHealth,
        source,
        point: context.point,
        normal: context.normal,
        fallHeightM: context.fallHeightM,
      };
    }

    const rawDamage = computeImpactDamageAmount(effectiveSpeed, this.toleranceMs, this.fragility);
    const prevHealth = this.health;
    let appliedDamage = 0;
    let tier: DamageTier = 'none';

    if (rawDamage > 0.05 && !this.isDestroyed) {
      this.impactCooldownRemaining = CRASH_DAMAGE_CONFIG.impactCooldownSec;
      appliedDamage = rawDamage;
      this.health = Math.max(0, this.health - appliedDamage);
      this.totalDamageTaken += appliedDamage;
      this.lastImpactSpeedMs = effectiveSpeed;
      tier = classifyDamageTier(appliedDamage, this.health, this.profile);
      this.lastTier = tier;
      this.updateLifecycleState(tier, prevHealth, source, context.point);
    }

    const impactPayload: ImpactEventPayload = {
      entityId: this.id,
      entityType: this.entityType,
      impactSpeedMs: speed,
      effectiveImpactSpeedMs: effectiveSpeed,
      rawDamage,
      appliedDamage,
      tier,
      healthAfter: this.health,
      maxHealth: this.maxHealth,
      source,
      point: context.point,
      normal: context.normal,
      fallHeightM: context.fallHeightM,
    };

    if (effectiveSpeed >= Math.max(2, this.toleranceMs * 0.5)) {
      this.emitImpact(impactPayload);
    }
    if (appliedDamage > 0) {
      this.emitDamaged({
        entityId: this.id,
        entityType: this.entityType,
        damage: appliedDamage,
        tier,
        health: this.health,
        maxHealth: this.maxHealth,
        state: this.state,
        source,
      });
    }
    if (prevHealth > 0 && this.health <= 0) {
      this.emitDestroyed({
        entityId: this.id,
        entityType: this.entityType,
        cause: source,
        lethalImpact: tier === 'lethal',
        killZone: source === 'killZone',
        point: context.point,
      });
    }

    return impactPayload;
  }

  public applyRawDamage(amount: number, source = 'direct', explicitTier?: DamageTier): DamagedEventPayload {
    const dmg = Math.max(0, Number.isFinite(amount) ? amount : 0);
    const prevHealth = this.health;
    if (dmg > 0 && !this.isDestroyed) {
      this.health = Math.max(0, this.health - dmg);
      this.totalDamageTaken += dmg;
    }
    const tier = explicitTier ?? classifyDamageTier(dmg, this.health, this.profile);
    this.lastTier = tier;
    this.updateLifecycleState(tier, prevHealth, source);

    const payload: DamagedEventPayload = {
      entityId: this.id,
      entityType: this.entityType,
      damage: dmg,
      tier,
      health: this.health,
      maxHealth: this.maxHealth,
      state: this.state,
      source,
    };
    if (dmg > 0) {
      this.emitDamaged(payload);
    }
    if (prevHealth > 0 && this.health <= 0) {
      this.emitDestroyed({
        entityId: this.id,
        entityType: this.entityType,
        cause: source,
        lethalImpact: tier === 'lethal',
        killZone: source === 'killZone',
      });
    }
    return payload;
  }

  public triggerKillZone(point?: Vec3Like): void {
    const prevHealth = this.health;
    const wasAlreadyDestroyed = this.isDestroyed;
    if (wasAlreadyDestroyed) return;
    const dmg = prevHealth;
    this.health = 0;
    this.lastTier = 'lethal';
    this.state = 'destroyed';
    this.crumpleLevel = Math.max(this.crumpleLevel, this.entityType === 'car' || this.entityType === 'truck' ? 1 : 0);
    this.totalDamageTaken += dmg;

    if (dmg > 0) {
      this.emitDamaged({
        entityId: this.id,
        entityType: this.entityType,
        damage: dmg,
        tier: 'lethal',
        health: 0,
        maxHealth: this.maxHealth,
        state: 'destroyed',
        source: 'killZone',
      });
    }
    if (prevHealth > 0 || this.state === 'destroyed') {
      this.emitDestroyed({
        entityId: this.id,
        entityType: this.entityType,
        cause: 'killZone',
        lethalImpact: true,
        killZone: true,
        point,
      });
    }
  }

  public heal(amount: number): void {
    const inc = Math.max(0, Number.isFinite(amount) ? amount : 0);
    this.health = Math.min(this.maxHealth, this.health + inc);
    if (this.health >= this.maxHealth) {
      this.state = 'intact';
      this.lastTier = 'none';
      this.crumpleLevel = 0;
    } else if (this.health > this.maxHealth * 0.4) {
      this.state = 'damaged';
      this.crumpleLevel = Math.max(0, Math.min(0.4, (this.maxHealth - this.health) / this.maxHealth));
    }
  }

  public reset(fullHealth = this.maxHealth): void {
    this.health = Math.max(0, Math.min(this.maxHealth, fullHealth));
    this.state = this.health > 0 ? 'intact' : 'destroyed';
    this.lastTier = 'none';
    this.lastImpactSpeedMs = 0;
    this.totalDamageTaken = 0;
    this.crumpleLevel = 0;
    this.impactCooldownRemaining = 0;
  }

  private updateLifecycleState(
    tier: DamageTier,
    _prevHealth: number,
    _source: string,
    _point?: Vec3Like,
  ): void {
    const isVehicle = this.entityType === 'car' || this.entityType === 'truck';
    if (this.health <= 0 || tier === 'lethal') {
      this.health = 0;
      this.state = 'destroyed';
      if (isVehicle) this.crumpleLevel = 1;
      return;
    }

    const hpPct = (this.health / Math.max(1, this.maxHealth)) * 100;
    if (isVehicle) {
      this.crumpleLevel = Math.max(
        this.crumpleLevel,
        Math.min(1, ((100 - hpPct) / 85) * CRASH_DAMAGE_CONFIG.visuals.maxCrumpleAmount),
      );
      if (hpPct <= this.profile.fireHealthPct) {
        this.state = 'burning';
      } else if (tier === 'severe') {
        this.state = 'wrecked';
      } else {
        this.state = 'damaged';
      }
      return;
    }

    // Person or Animal
    if (tier === 'severe') {
      this.state = 'ragdoll';
    } else if (tier === 'moderate') {
      this.state = 'stumbling';
    } else if (hpPct < 55) {
      this.state = 'injured';
    } else {
      this.state = 'damaged';
    }
  }

  private emitImpact(payload: ImpactEventPayload): void {
    for (const cb of this.listeners.onImpact) cb(payload);
  }

  private emitDamaged(payload: DamagedEventPayload): void {
    for (const cb of this.listeners.onDamaged) cb(payload);
  }

  private emitDestroyed(payload: DestroyedEventPayload): void {
    for (const cb of this.listeners.onDestroyed) cb(payload);
  }
}
