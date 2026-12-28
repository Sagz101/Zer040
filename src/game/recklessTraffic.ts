/**
 * Pure deterministic helpers for reckless civilian traffic drivers.
 * Gives select sedans, minibuses, EVs, and trucks faster cruise speeds,
 * aggressive weaving/lane-changes, and occasional red-light running.
 */

export interface RecklessDriverProfile {
  reckless: boolean;
  speedMult: number;
  laneAggression: number; // 0 = calm, 1 = weaves often
  redLightSkipChance: number;
  swerveAmpM: number;
  swerveFreqHz: number;
}

const CALM_PROFILE: RecklessDriverProfile = {
  reckless: false,
  speedMult: 1,
  laneAggression: 0,
  redLightSkipChance: 0,
  swerveAmpM: 0,
  swerveFreqHz: 0,
};

/**
 * Deterministic check deciding whether a spawned traffic actor behaves recklessly.
 * Excludes bicycles, autonomous shuttles, and emergency responders.
 */
export function resolveRecklessProfile(
  kind: string,
  index: number,
  explicitReckless = false,
): RecklessDriverProfile {
  if (kind === 'bicycle' || kind === 'shuttle' || kind === 'emergency') {
    return CALM_PROFILE;
  }
  const deterministicPick =
    explicitReckless ||
    (kind === 'sedan' && index % 4 === 1) ||
    (kind === 'ev' && index % 5 === 2) ||
    (kind === 'minibus' && index % 4 === 3) ||
    (kind === 'truck' && index % 6 === 4) ||
    (kind === 'kabaza' && index % 3 === 0);

  if (!deterministicPick) return CALM_PROFILE;

  const isHeavy = kind === 'truck' || kind === 'minibus';
  return {
    reckless: true,
    speedMult: isHeavy ? 1.32 + (index % 3) * 0.06 : 1.44 + (index % 4) * 0.07,
    laneAggression: isHeavy ? 0.65 : 0.92,
    redLightSkipChance: isHeavy ? 0.45 : 0.72,
    swerveAmpM: isHeavy ? 0.75 : 1.25,
    swerveFreqHz: isHeavy ? 0.65 : 1.15,
  };
}

/**
 * Computes lateral weaving offset (metres) for a reckless driver when clear of intersections.
 */
export function computeRecklessSwerveOffset(
  profile: RecklessDriverProfile,
  elapsedSec: number,
  phaseSeed: number,
): number {
  if (!profile.reckless || profile.swerveAmpM <= 0) return 0;
  const wave = Math.sin(elapsedSec * profile.swerveFreqHz * Math.PI * 2 + phaseSeed);
  // Deadband keeps weaving snappy and occasional rather than constant robotic oscillation.
  if (Math.abs(wave) < 0.35) return 0;
  return Math.sign(wave) * ((Math.abs(wave) - 0.35) / 0.65) * profile.swerveAmpM;
}

/**
 * Returns true if a reckless driver ignores a red/amber junction light.
 */
export function shouldRecklessRunSignal(
  profile: RecklessDriverProfile,
  actorIndex: number,
  clockSec: number,
): boolean {
  if (!profile.reckless) return false;
  const hash = Math.abs(Math.sin(actorIndex * 12.9898 + Math.floor(clockSec / 6) * 78.233) * 43758.5453) % 1;
  return hash < profile.redLightSkipChance;
}
