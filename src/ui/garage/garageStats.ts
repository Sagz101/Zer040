/**
 * Pure garage stat computation, class rating, HandlingDiamond coordinates,
 * and hover delta helpers for ZERO40: Malawi Pursuit.
 */

import type { GarageUpgradesState, TyreCompound } from '../../types/game';
import { getEffectiveUpgradeMultipliers, type PlayerCarSpec } from '../../game/progressionData';

export interface GarageStatScores {
  power: number;
  topSpeed: number;
  acceleration: number;
  handling: number;
  braking: number;
  offRoad: number;
  perfRating: number;
  classTier: 'C' | 'B' | 'A' | 'S' | 'R';
  raceDrift: number;
  roadOffroad: number;
}

export interface GarageStatDeltas {
  power: number;
  topSpeed: number;
  acceleration: number;
  handling: number;
  braking: number;
  offRoad: number;
}

const clampScore = (val: number) => Math.max(1.0, Math.min(10.0, Number(val.toFixed(1))));
const clampAxis = (val: number) => Math.max(-0.92, Math.min(0.92, val));

export function computeGarageStats(
  car: PlayerCarSpec,
  upgrades: GarageUpgradesState,
  tyreOverride?: TyreCompound,
): GarageStatScores {
  const effectiveUpgrades: GarageUpgradesState = tyreOverride
    ? { ...upgrades, tyreCompound: tyreOverride }
    : upgrades;
  const mults = getEffectiveUpgradeMultipliers(effectiveUpgrades, false);

  const tyreOffroadShift =
    effectiveUpgrades.tyreCompound === 'gravel'
      ? 0.52
      : effectiveUpgrades.tyreCompound === 'tarmac'
        ? -0.34
        : 0.08;
  const tyreDriftShift =
    effectiveUpgrades.tyreCompound === 'gravel'
      ? 0.34
      : effectiveUpgrades.tyreCompound === 'tarmac'
        ? -0.26
        : 0.04;

  const power = clampScore((car.accelMult * mults.accelMult - 0.62) * 8.4 + (effectiveUpgrades.speed ?? 0) * 0.25);
  const topSpeed = clampScore((car.topSpeedMult * mults.topSpeedMult - 0.66) * 8.8);
  const acceleration = clampScore((car.accelMult * mults.accelMult - 0.64) * 8.6 + (mults.boostChargeMult - 1) * 2.4);
  const handling = clampScore((car.tarmacGripMult * mults.tarmacGripMult * 0.65 + car.steerMult * 0.35 - 0.68) * 10.2);
  const braking = clampScore(((car.brakeMult ?? 1.0) * (1 + (effectiveUpgrades.grip ?? 0) * 0.025) - 0.72) * 11.4);
  const offRoad = clampScore((car.gravelGripMult * mults.gravelGripMult - 0.66) * 9.8);

  const avg = (power + topSpeed + acceleration + handling + braking + offRoad) / 6;
  const perfRating = Math.round(95 + avg * 39);

  const classTier: GarageStatScores['classTier'] =
    perfRating >= 410 ? 'R' : perfRating >= 355 ? 'S' : perfRating >= 295 ? 'A' : perfRating >= 235 ? 'B' : 'C';

  const roadOffroad = clampAxis((car.gravelGripMult - car.tarmacGripMult) * 3.1 + tyreOffroadShift);
  const raceDrift = clampAxis((1.06 - car.tarmacGripMult * mults.tarmacGripMult) * 2.1 + tyreDriftShift);

  return {
    power,
    topSpeed,
    acceleration,
    handling,
    braking,
    offRoad,
    perfRating,
    classTier,
    raceDrift,
    roadOffroad,
  };
}

export function computeStatDeltas(base: GarageStatScores, preview: GarageStatScores): GarageStatDeltas {
  const diff = (a: number, b: number) => Number((b - a).toFixed(1));
  return {
    power: diff(base.power, preview.power),
    topSpeed: diff(base.topSpeed, preview.topSpeed),
    acceleration: diff(base.acceleration, preview.acceleration),
    handling: diff(base.handling, preview.handling),
    braking: diff(base.braking, preview.braking),
    offRoad: diff(base.offRoad, preview.offRoad),
  };
}
