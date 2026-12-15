/**
 * Single centralized, editable configuration for the unified Crash & Fall Damage system
 * across cars, trucks, people, small animals, and large animals.
 *
 * Units:
 * - Speeds: m/s (1 m/s = 3.6 km/h)
 * - Distances / heights: meters (m)
 * - Acceleration: m/s^2
 * - Damage formula: impactSpeed > tolerance ? (impactSpeed - tolerance)^1.5 * fragility : 0
 */

export type DamageEntityType =
  | 'car'
  | 'truck'
  | 'person'
  | 'smallAnimal'
  | 'largeAnimal';

export type DamageTier = 'none' | 'minor' | 'moderate' | 'severe' | 'lethal';

export interface EntityDamageProfile {
  readonly entityType: DamageEntityType;
  readonly label: string;
  readonly maxHealth: number;
  /** Impact speed (m/s) along contact normal below which impacts cause 0 damage. */
  readonly toleranceMs: number;
  /** Multiplier applied to (impactSpeed - tolerance)^1.5. */
  readonly fragility: number;
  /** Drop height (m) below which landings do not trigger fall damage unless velocity exceeds tolerance. */
  readonly safeFallHeightM: number;
  /** Damage threshold for Moderate tier (handling damage / stumble). */
  readonly moderateDamageThreshold: number;
  /** Damage threshold for Severe tier (wreck state / serious occupant injury). */
  readonly severeDamageThreshold: number;
  /** Damage threshold for Lethal tier (explosion / death). */
  readonly lethalDamageThreshold: number;
  /** Health fraction at or below which a car enters smoke state. */
  readonly smokeHealthPct: number;
  /** Health fraction at or below which a car enters fire/wrecked state. */
  readonly fireHealthPct: number;
}

export const ENTITY_DAMAGE_PROFILES: Record<DamageEntityType, EntityDamageProfile> = {
  car: {
    entityType: 'car',
    label: 'Car',
    maxHealth: 100,
    toleranceMs: 8.5, // ~30.6 km/h bumper tolerance
    fragility: 0.85,
    safeFallHeightM: 3.5,
    moderateDamageThreshold: 15,
    severeDamageThreshold: 40,
    lethalDamageThreshold: 80,
    smokeHealthPct: 50,
    fireHealthPct: 20,
  },
  truck: {
    entityType: 'truck',
    label: 'Heavy Truck',
    maxHealth: 130,
    toleranceMs: 10.0, // ~36 km/h reinforced chassis
    fragility: 0.72,
    safeFallHeightM: 3.8,
    moderateDamageThreshold: 18,
    severeDamageThreshold: 48,
    lethalDamageThreshold: 95,
    smokeHealthPct: 48,
    fireHealthPct: 18,
  },
  person: {
    entityType: 'person',
    label: 'Person',
    maxHealth: 100,
    toleranceMs: 4.2, // ~15 km/h
    fragility: 2.6,
    safeFallHeightM: 2.5,
    moderateDamageThreshold: 12,
    severeDamageThreshold: 42,
    lethalDamageThreshold: 78,
    smokeHealthPct: 0,
    fireHealthPct: 0,
  },
  smallAnimal: {
    entityType: 'smallAnimal',
    label: 'Small Animal (Goat/Dog/Fowl)',
    maxHealth: 50,
    toleranceMs: 2.2,
    fragility: 4.2,
    safeFallHeightM: 1.6,
    moderateDamageThreshold: 6,
    severeDamageThreshold: 20,
    lethalDamageThreshold: 38,
    smokeHealthPct: 0,
    fireHealthPct: 0,
  },
  largeAnimal: {
    entityType: 'largeAnimal',
    label: 'Large Animal (Cattle/Antelope)',
    maxHealth: 100,
    toleranceMs: 5.2,
    fragility: 1.9,
    safeFallHeightM: 2.4,
    moderateDamageThreshold: 12,
    severeDamageThreshold: 42,
    lethalDamageThreshold: 78,
    smokeHealthPct: 0,
    fireHealthPct: 0,
  },
};

export const CRASH_DAMAGE_CONFIG = {
  /** Gravity used for airborne vehicles, pedestrians, animals, and ejected ragdolls. */
  gravityMs2: 19.6,
  /** Height delta below terrain at which a vehicle detaches from ground instead of snapping down. */
  edgeDetachDropM: 0.42,
  /** Maximum downward speed cap for numerical stability (m/s). */
  maxFallSpeedMs: 75,
  /** Maximum swept vertical sub-steps per frame to prevent high-speed ground tunneling. */
  maxSweptSubsteps: 10,
  /** World kill-zone elevation (m) below the map; anything crossing below is destroyed immediately. */
  killZoneY: -18,
  /** Minimum impact cooldown (sec) per entity to avoid double-counting a single crash frame. */
  impactCooldownSec: 0.14,
  /** Minimum drop height delta (m) above safeFallHeight to enforce fall speed floor if dt clipped. */
  fallBonusPerMeterMs: 1.25,

  occupants: {
    /** Share of car crash damage transferred to buckled occupants (40%). */
    seatbeltDamageShare: 0.4,
    /** Share of car crash damage transferred to unbuckled occupants (75%). */
    noSeatbeltDamageShare: 0.75,
    /** Upward boost (m/s) when ejecting an occupant ragdoll from a destroyed car. */
    ejectUpwardSpeedMs: 8.8,
    /** Horizontal scatter multiplier when ejecting from a wrecked car. */
    ejectLateralScatterMs: 2.4,
    /** Seconds an ejected/ragdolled player stays tumbling on the ground before stabilizing/recovering. */
    ragdollSettleSec: 2.6,
  },

  visuals: {
    /** Maximum chassis crumple squash/tilt magnitude for wrecked vehicles. */
    maxCrumpleAmount: 1.0,
    /** Seconds after a lethal crash before an explosion fireball settles into smoldering fire. */
    explosionBurstSec: 0.85,
  },

  ragdoll: {
    groundFriction: 0.72,
    bounceRestitution: 0.24,
    airDrag: 0.18,
    spinDamping: 0.86,
    stumbleDurationSec: 1.15,
  },

  debug: {
    /** Key code to drop the player's car from debug height for testing cliff/fall crashes. */
    dropTestKey: 'F9',
    /** Key code to toggle occupant seatbelt while driving. */
    seatbeltToggleKey: 'KeyG',
    /** Moderate/Severe drop test height (m). */
    dropTestHeightM: 18,
    /** Lethal cliff drop test height (m). */
    lethalDropTestHeightM: 32,
  },
} as const;
