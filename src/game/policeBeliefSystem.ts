import { CROSS_CONNECTORS, eastbankRouteX, westernFreightX } from './cityNetwork';
import { DISTRICT_GRAPH_NODES, classifyOpeningRoute } from './districtRoadGraph';
import { GAME_CONFIG } from './gameConfig';
import { isPositionUnderCanopy, roadCenterX } from './worldData';
import type { PlayerPursuitHudState } from '../types/game';

export type PoliceAwarenessState =
  | 'unaware'
  | 'suspicious'
  | 'alerted'
  | 'searching'
  | 'evaded';

export type PursuitUnitRole = 'chaser' | 'blocker' | 'spotter';

export type AdaptiveEscapeHabit = 'highway' | 'service' | 'market' | 'garage';

export interface EvidenceConfidence {
  vehicle: number; // 0..100
  outfit: number;  // 0..100
  face: number;    // 0..100
  overall: number; // 0..100 weighted composite
}

export interface BeliefCellPeak {
  gx: number;
  gz: number;
  x: number;
  z: number;
  prob: number;
}

export interface BeliefGrid32 {
  readonly size: number;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly cellW: number;
  readonly cellD: number;
  readonly probs: Float32Array;
  readonly roadMask: Float32Array;
  readonly scratch: Float32Array;
  maxProb: number;
  peakGx: number;
  peakGz: number;
}

export interface AdaptiveDifficultyState {
  habits: Record<AdaptiveEscapeHabit, number>;
  dominantHabit: AdaptiveEscapeHabit | null;
  speedCapBoost: number;   // capped at +0.15
  sensorCapBoost: number;  // capped at +0.25
  roadblockBiasRoute: AdaptiveEscapeHabit | null;
  counterLabelEn: string | null;
  counterLabelNy?: string | null;
}

export const BELIEF_GRID_N = 32;
export const BELIEF_MIN_X = -220;
export const BELIEF_MAX_X = 220;
export const BELIEF_MIN_Z = -760;
export const BELIEF_MAX_Z = 420;
export const RECOGNITION_THRESHOLD = GAME_CONFIG.pursuit.recognitionThresholdPct;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function worldToBeliefCell(
  x: number,
  z: number,
  grid?: Pick<BeliefGrid32, 'size' | 'minX' | 'maxX' | 'minZ' | 'maxZ'>,
): { gx: number; gz: number } {
  const n = grid?.size ?? BELIEF_GRID_N;
  const minX = grid?.minX ?? BELIEF_MIN_X;
  const maxX = grid?.maxX ?? BELIEF_MAX_X;
  const minZ = grid?.minZ ?? BELIEF_MIN_Z;
  const maxZ = grid?.maxZ ?? BELIEF_MAX_Z;
  const nx = clamp((x - minX) / (maxX - minX), 0, 0.9999);
  const nz = clamp((z - minZ) / (maxZ - minZ), 0, 0.9999);
  return {
    gx: Math.floor(nx * n),
    gz: Math.floor(nz * n),
  };
}

export function beliefCellToWorld(
  gx: number,
  gz: number,
  grid?: Pick<BeliefGrid32, 'size' | 'minX' | 'maxX' | 'minZ' | 'maxZ'>,
): { x: number; z: number } {
  const n = grid?.size ?? BELIEF_GRID_N;
  const minX = grid?.minX ?? BELIEF_MIN_X;
  const maxX = grid?.maxX ?? BELIEF_MAX_X;
  const minZ = grid?.minZ ?? BELIEF_MIN_Z;
  const maxZ = grid?.maxZ ?? BELIEF_MAX_Z;
  const cellW = (maxX - minX) / n;
  const cellD = (maxZ - minZ) / n;
  return {
    x: minX + (gx + 0.5) * cellW,
    z: minZ + (gz + 0.5) * cellD,
  };
}

/**
 * Builds a 32x32 probability grid with a precomputed road connectivity mask
 * so belief spreads quickly down highways, service alleys, and cross-streets.
 */
export function createBeliefGrid32(): BeliefGrid32 {
  const size = BELIEF_GRID_N;
  const total = size * size;
  const cellW = (BELIEF_MAX_X - BELIEF_MIN_X) / size;
  const cellD = (BELIEF_MAX_Z - BELIEF_MIN_Z) / size;
  const probs = new Float32Array(total);
  const roadMask = new Float32Array(total);
  const scratch = new Float32Array(total);

  for (let gz = 0; gz < size; gz++) {
    for (let gx = 0; gx < size; gx++) {
      const idx = gz * size + gx;
      const wx = BELIEF_MIN_X + (gx + 0.5) * cellW;
      const wz = BELIEF_MIN_Z + (gz + 0.5) * cellD;

      let roadWeight = 0.14; // off-road base permeability

      // Main M1 corridor
      const m1X = roadCenterX(wz);
      if (Math.abs(wx - m1X) <= cellW * 0.95) roadWeight = Math.max(roadWeight, 0.92);

      // West Rail Service & Eastbank corridors in Lilongwe sector
      if (wz >= -30 && wz <= 300) {
        if (Math.abs(wx - westernFreightX(wz)) <= cellW * 0.9) roadWeight = Math.max(roadWeight, 0.84);
        if (Math.abs(wx - eastbankRouteX(wz)) <= cellW * 0.9) roadWeight = Math.max(roadWeight, 0.84);
      }

      // Cross-connectors
      for (let i = 0; i < CROSS_CONNECTORS.length; i++) {
        const cc = CROSS_CONNECTORS[i];
        if (Math.abs(wz - cc.z) <= cellD * 0.7 && wx >= cc.minX - cellW && wx <= cc.maxX + cellW) {
          roadWeight = Math.max(roadWeight, 0.8);
        }
      }

      // District road graph nodes (Old Town Market, Capital Garage, Courier Yard)
      for (let i = 0; i < DISTRICT_GRAPH_NODES.length; i++) {
        const node = DISTRICT_GRAPH_NODES[i];
        if (Math.abs(wx - node.x) <= cellW * 0.85 && Math.abs(wz - node.z) <= cellD * 0.85) {
          roadWeight = Math.max(roadWeight, 0.88);
        }
      }

      roadMask[idx] = roadWeight;
    }
  }

  return {
    size,
    minX: BELIEF_MIN_X,
    maxX: BELIEF_MAX_X,
    minZ: BELIEF_MIN_Z,
    maxZ: BELIEF_MAX_Z,
    cellW,
    cellD,
    probs,
    roadMask,
    scratch,
    maxProb: 0,
    peakGx: 16,
    peakGz: 16,
  };
}

export function resetBeliefGrid32(grid: BeliefGrid32): void {
  grid.probs.fill(0);
  grid.scratch.fill(0);
  grid.maxProb = 0;
  grid.peakGx = 16;
  grid.peakGz = 16;
}

export function spikeBeliefAt(
  grid: BeliefGrid32,
  x: number,
  z: number,
  strength = 0.95,
  radiusCells = 1,
): void {
  const { gx, gz } = worldToBeliefCell(x, z, grid);
  const n = grid.size;
  for (let dz = -radiusCells; dz <= radiusCells; dz++) {
    const nz = gz + dz;
    if (nz < 0 || nz >= n) continue;
    for (let dx = -radiusCells; dx <= radiusCells; dx++) {
      const nx = gx + dx;
      if (nx < 0 || nx >= n) continue;
      const dist = Math.hypot(dx, dz);
      const falloff = dist === 0 ? 1 : Math.max(0.18, 1 - dist / (radiusCells + 0.85));
      const idx = nz * n + nx;
      grid.probs[idx] = clamp(Math.max(grid.probs[idx], strength * falloff), 0, 1);
    }
  }
  const centerIdx = gz * n + gx;
  if (grid.probs[centerIdx] >= grid.maxProb) {
    grid.maxProb = grid.probs[centerIdx];
    grid.peakGx = gx;
    grid.peakGz = gz;
  }
}

/**
 * Diffuses probability outward along roads while gently decaying stale trails.
 * Zero-allocation 32x32 step suitable for 5 Hz or 60 Hz execution on mobile.
 */
export function stepBeliefGrid(
  grid: BeliefGrid32,
  dt: number,
  decayRate = 0.085,
): void {
  const n = grid.size;
  const probs = grid.probs;
  const mask = grid.roadMask;
  const next = grid.scratch;
  const diffuseAlpha = clamp(dt * 1.45, 0.02, 0.36);
  const decayMult = Math.exp(-decayRate * dt);

  let maxP = 0;
  let peakGx = grid.peakGx;
  let peakGz = grid.peakGz;

  for (let gz = 0; gz < n; gz++) {
    const row = gz * n;
    for (let gx = 0; gx < n; gx++) {
      const idx = row + gx;
      const p = probs[idx];

      // Gather weighted inflow from 4 cardinal neighbors based on target cell's road mask
      let neighborSum = 0;
      let weightSum = 0;
      const selfRoad = mask[idx];

      if (gx > 0) {
        const w = 0.5 * (selfRoad + mask[idx - 1]);
        neighborSum += probs[idx - 1] * w;
        weightSum += w;
      }
      if (gx + 1 < n) {
        const w = 0.5 * (selfRoad + mask[idx + 1]);
        neighborSum += probs[idx + 1] * w;
        weightSum += w;
      }
      if (gz > 0) {
        const w = 0.5 * (selfRoad + mask[idx - n]);
        neighborSum += probs[idx - n] * w;
        weightSum += w;
      }
      if (gz + 1 < n) {
        const w = 0.5 * (selfRoad + mask[idx + n]);
        neighborSum += probs[idx + n] * w;
        weightSum += w;
      }

      const avgNeighbor = weightSum > 0 ? neighborSum / weightSum : 0;
      // Roads retain and propagate belief better than open scrubland
      const retention = 0.85 + 0.15 * selfRoad;
      const val = clamp((p * (1 - diffuseAlpha) + avgNeighbor * diffuseAlpha) * decayMult * retention, 0, 1);
      next[idx] = val < 0.004 ? 0 : val;

      if (next[idx] > maxP) {
        maxP = next[idx];
        peakGx = gx;
        peakGz = gz;
      }
    }
  }

  probs.set(next);
  grid.maxProb = maxP;
  grid.peakGx = peakGx;
  grid.peakGz = peakGz;
}

export function getTopBeliefCells(grid: BeliefGrid32, count = 4): BeliefCellPeak[] {
  const n = grid.size;
  const peaks: BeliefCellPeak[] = [];
  for (let gz = 0; gz < n; gz++) {
    for (let gx = 0; gx < n; gx++) {
      const prob = grid.probs[gz * n + gx];
      if (prob < 0.03) continue;
      if (peaks.length < count || prob > peaks[peaks.length - 1].prob) {
        const world = beliefCellToWorld(gx, gz, grid);
        peaks.push({ gx, gz, x: world.x, z: world.z, prob: Number(prob.toFixed(3)) });
        peaks.sort((a, b) => b.prob - a.prob);
        if (peaks.length > count) peaks.length = count;
      }
    }
  }
  return peaks;
}

/**
 * Checks whether aerial spotters (helicopters/drones) are blocked by tree canopy,
 * rail overpasses, or covered garage/courier yard structures.
 */
export function isInSpotterCover(x: number, z: number): boolean {
  if (isPositionUnderCanopy(x, z)) return true;
  // Capital Garage roof bay (34, 350) & North Garage Entrance arch (32, 324)
  if (Math.hypot(x - 34, z - 350) <= 13 || Math.hypot(x - 32, z - 324) <= 10) return true;
  // West Rail North Overpass & Courier Service Yard freight shed
  if (Math.hypot(x + 96, z - 115) <= 16 || Math.hypot(x + 74, z - 158) <= 12) return true;
  // M1 Rail Overpass / Weighbridge canopy
  if (Math.abs(z + 240) <= 10 && Math.abs(x) <= 20) return true;
  return false;
}

export function createInitialEvidenceConfidence(): EvidenceConfidence {
  return { vehicle: 0, outfit: 0, face: 0, overall: 0 };
}

export function computeOverallEvidenceConfidence(
  ev: Pick<EvidenceConfidence, 'vehicle' | 'outfit' | 'face'>,
  onFoot: boolean,
): number {
  const raw = onFoot
    ? ev.outfit * 0.5 + ev.face * 0.35 + ev.vehicle * 0.15
    : ev.vehicle * 0.6 + ev.face * 0.25 + ev.outfit * 0.15;
  return Math.round(clamp(raw, 0, 100));
}

export function applySightingEvidence(
  ev: EvidenceConfidence,
  opts: {
    source: 'camera' | 'cruiser' | 'spotter' | 'witness';
    onFoot: boolean;
    distM: number;
    dt: number;
  },
): EvidenceConfidence {
  const proximity = clamp(1.25 - opts.distM / 110, 0.25, 1.25);
  if (opts.source === 'camera') {
    ev.vehicle = clamp(ev.vehicle + (opts.onFoot ? 12 : 44), 0, 100);
    ev.outfit = clamp(ev.outfit + (opts.onFoot ? 36 : 16), 0, 100);
    ev.face = clamp(ev.face + (opts.onFoot ? 28 : 18), 0, 100);
  } else if (opts.source === 'witness') {
    ev.vehicle = clamp(ev.vehicle + (opts.onFoot ? 4 : 18), 0, 100);
    ev.outfit = clamp(ev.outfit + (opts.onFoot ? 22 : 10), 0, 100);
    ev.face = clamp(ev.face + (opts.onFoot ? 16 : 6), 0, 100);
  } else if (opts.source === 'spotter') {
    const rate = 24 * opts.dt;
    ev.vehicle = clamp(ev.vehicle + (opts.onFoot ? 0 : rate), 0, 100);
    ev.outfit = clamp(ev.outfit + (opts.onFoot ? rate * 0.85 : rate * 0.15), 0, 100);
    ev.face = clamp(ev.face + rate * 0.2, 0, 100);
  } else {
    // Cruiser / Officer visual sight
    const rate = 30 * proximity * opts.dt;
    if (opts.onFoot) {
      ev.outfit = clamp(ev.outfit + rate * 1.15, 0, 100);
      ev.face = clamp(ev.face + rate * (opts.distM < 28 ? 1.05 : 0.45), 0, 100);
    } else {
      ev.vehicle = clamp(ev.vehicle + rate * 1.25, 0, 100);
      ev.face = clamp(ev.face + rate * (opts.distM < 24 ? 0.65 : 0.2), 0, 100);
      ev.outfit = clamp(ev.outfit + rate * 0.22, 0, 100);
    }
  }
  ev.overall = computeOverallEvidenceConfidence(ev, opts.onFoot);
  return ev;
}

export function decayEvidenceOutOfSight(
  ev: EvidenceConfidence,
  dt: number,
  inCover: boolean,
  onFoot: boolean,
): EvidenceConfidence {
  const coverMult = inCover ? 1.85 : 1.0;
  ev.vehicle = clamp(ev.vehicle - 3.6 * coverMult * dt, 0, 100);
  ev.outfit = clamp(ev.outfit - 4.2 * coverMult * dt, 0, 100);
  ev.face = clamp(ev.face - 2.6 * coverMult * dt, 0, 100);
  ev.overall = computeOverallEvidenceConfidence(ev, onFoot);
  return ev;
}

export function onVehicleDisguiseSwap(ev: EvidenceConfidence, onFoot = false): EvidenceConfidence {
  ev.vehicle = Math.min(ev.vehicle, 16);
  ev.overall = computeOverallEvidenceConfidence(ev, onFoot);
  return ev;
}

export function onOutfitDisguiseSwap(ev: EvidenceConfidence, onFoot = false): EvidenceConfidence {
  ev.outfit = Math.min(ev.outfit, 14);
  ev.overall = computeOverallEvidenceConfidence(ev, onFoot);
  return ev;
}

export function computeAwarenessState(params: {
  current: PoliceAwarenessState;
  pursuitLevel: number;
  plateAlertActive: boolean;
  evidenceOverall: number;
  hasLiveSight: boolean;
  peakBeliefProb: number;
  evadedTimerSec: number;
  minorAlertActive: boolean;
}): PoliceAwarenessState {
  if (params.evadedTimerSec > 0 && params.pursuitLevel === 0 && !params.hasLiveSight) {
    return 'evaded';
  }
  if (params.pursuitLevel > 0) {
    if (params.hasLiveSight && params.evidenceOverall >= RECOGNITION_THRESHOLD) {
      return 'alerted';
    }
    if (params.hasLiveSight) {
      return 'alerted';
    }
    return 'searching';
  }
  if (params.plateAlertActive || params.minorAlertActive) {
    return params.evidenceOverall >= RECOGNITION_THRESHOLD && params.hasLiveSight
      ? 'alerted'
      : params.peakBeliefProb > 0.25 && !params.hasLiveSight
        ? 'searching'
        : 'suspicious';
  }
  if (params.evidenceOverall >= 25) {
    return 'suspicious';
  }
  return 'unaware';
}

export function createAdaptiveDifficultyState(): AdaptiveDifficultyState {
  return {
    habits: { highway: 0, service: 0, market: 0, garage: 0 },
    dominantHabit: null,
    speedCapBoost: 0,
    sensorCapBoost: 0,
    roadblockBiasRoute: null,
    counterLabelEn: null,
    counterLabelNy: null,
  };
}

export function inferEscapeHabit(x: number, z: number, usedVehicleSwap: boolean): AdaptiveEscapeHabit {
  if (usedVehicleSwap) return 'garage';
  if (z >= 35 && Math.abs(x) <= 135) {
    const r = classifyOpeningRoute(x, z);
    if (r === 'service') return 'service';
    if (r === 'market') return 'market';
  }
  return 'highway';
}

export function computeAdaptiveModifiers(state: AdaptiveDifficultyState): AdaptiveDifficultyState {
  let bestHabit: AdaptiveEscapeHabit | null = null;
  let bestCount = 0;
  let totalCount = 0;

  (Object.keys(state.habits) as AdaptiveEscapeHabit[]).forEach((h) => {
    const v = state.habits[h];
    totalCount += v;
    if (v > bestCount) {
      bestCount = v;
      bestHabit = h;
    }
  });

  state.dominantHabit = bestCount >= 2 ? bestHabit : null;
  // Strictly capped adaptation so chases never become unfair (+15% max speed cap)
  state.speedCapBoost = clamp(totalCount * 0.025, 0, GAME_CONFIG.pursuit.adaptiveSpeedCapBoost);
  state.sensorCapBoost = clamp(totalCount * 0.04, 0, GAME_CONFIG.pursuit.adaptiveSensorCapBoost);
  state.roadblockBiasRoute = state.dominantHabit;

  if (state.dominantHabit === 'highway') {
    state.counterLabelEn = 'They know you love the highway';
    state.counterLabelNy = 'Akudziwa kuti mumakonda msewu wa M1';
  } else if (state.dominantHabit === 'service') {
    state.counterLabelEn = 'They know you cut through West Rail';
    state.counterLabelNy = 'Akudziwa kuti mumadula ku West Rail';
  } else if (state.dominantHabit === 'market') {
    state.counterLabelEn = 'They are watching the market alleys';
    state.counterLabelNy = 'Akuyang’anira misewu ya ku Msika';
  } else if (state.dominantHabit === 'garage') {
    state.counterLabelEn = 'They expect a vehicle swap';
    state.counterLabelNy = 'Akuyembekezera kuti musintha galimoto';
  } else {
    state.counterLabelEn = null;
    state.counterLabelNy = null;
  }

  return state;
}

export function recordEscapeHabit(
  state: AdaptiveDifficultyState,
  habit: AdaptiveEscapeHabit,
): AdaptiveDifficultyState {
  // Decay other habits gently so adaptation shifts naturally with player behavior
  (Object.keys(state.habits) as AdaptiveEscapeHabit[]).forEach((h) => {
    if (h === habit) {
      state.habits[h] = Math.min(4, state.habits[h] + 1);
    } else {
      state.habits[h] = Math.max(0, state.habits[h] - 0.35);
    }
  });
  return computeAdaptiveModifiers(state);
}

/**
 * Maps internal 5-state awareness + pursuit level to the simplified 3-state player HUD:
 * UNSEEN, HUNTED, LOST (with heat decay countdown).
 */
export function resolvePlayerPursuitHudState(params: {
  awarenessState: PoliceAwarenessState;
  pursuitLevel: number;
  pursuitCooldown: number;
  plateAlertActive: boolean;
  plateAlertRemainingSec: number;
}): { hudState: PlayerPursuitHudState; lostCountdownSec: number | null } {
  const { awarenessState, pursuitLevel, pursuitCooldown, plateAlertActive, plateAlertRemainingSec } = params;
  if (pursuitLevel > 0) {
    if (awarenessState === 'searching') {
      const lostSec = Math.max(1, Math.ceil(pursuitCooldown > 0 ? pursuitCooldown : 10));
      return { hudState: 'lost', lostCountdownSec: lostSec };
    }
    return { hudState: 'hunted', lostCountdownSec: null };
  }
  if (plateAlertActive) {
    if (awarenessState === 'searching' || awarenessState === 'evaded') {
      return {
        hudState: 'lost',
        lostCountdownSec: plateAlertRemainingSec > 0 ? Math.max(1, Math.ceil(plateAlertRemainingSec)) : null,
      };
    }
    return { hudState: 'hunted', lostCountdownSec: null };
  }
  if (awarenessState === 'searching') {
    return { hudState: 'lost', lostCountdownSec: pursuitCooldown > 0 ? Math.ceil(pursuitCooldown) : null };
  }
  return { hudState: 'unseen', lostCountdownSec: null };
}

/**
 * Generates directional Auntie Mercy tactical callouts based on real nearby pursuer angles
 * and upcoming roadblocks so audio & radio cues match what is happening on screen.
 */
export function buildMercyTacticalCallout(params: {
  playerX: number;
  playerZ: number;
  playerHeading: number;
  units: Array<{ x: number; z: number }>;
  roadblockAheadDistM: number | null;
  roadblockTelegraphActive?: boolean;
}): { en: string; ny: string } | null {
  const { playerX, playerZ, playerHeading, units, roadblockAheadDistM, roadblockTelegraphActive } = params;
  const rightX = Math.cos(playerHeading);
  const rightZ = -Math.sin(playerHeading);

  let leftCount = 0;
  let rightCount = 0;
  for (let i = 0; i < units.length; i++) {
    const dx = units[i].x - playerX;
    const dz = units[i].z - playerZ;
    const dist = Math.hypot(dx, dz);
    if (dist > 95) continue;
    const sideDot = dx * rightX + dz * rightZ;
    if (sideDot < -2.5) leftCount++;
    else if (sideDot > 2.5) rightCount++;
  }

  const hasBlock = Boolean(roadblockTelegraphActive || (roadblockAheadDistM !== null && roadblockAheadDistM <= 145));
  if (leftCount >= 2 && hasBlock) {
    return {
      en: 'Auntie Mercy: "Two on your left, box-in ahead!"',
      ny: 'Auntie Mercy: "Awiri ali kumanzere, pali chotsekera patsogolo!"',
    };
  }
  if (rightCount >= 2 && hasBlock) {
    return {
      en: 'Auntie Mercy: "Two on your right, box-in ahead!"',
      ny: 'Auntie Mercy: "Awiri ali kumanja, pali chotsekera patsogolo!"',
    };
  }
  if (roadblockTelegraphActive) {
    return {
      en: 'Auntie Mercy: "990 dropping cones ahead — cut the market alley, Tiyeni!"',
      ny: 'Auntie Mercy: "990 akuyika chotsekera patsogolo — dulani msewu wa msika!"',
    };
  }
  if (leftCount >= 2) {
    return {
      en: 'Auntie Mercy: "Two units hugging your left flank — keep off the dust shoulder!"',
      ny: 'Auntie Mercy: "Magalimoto awiri ali kumanzere — samalani pamphepete!"',
    };
  }
  if (rightCount >= 2) {
    return {
      en: 'Auntie Mercy: "Two units closing on your right — hold your line, niece!"',
      ny: 'Auntie Mercy: "Magalimoto awiri akubwera kumanja — gwirirani msewu!"',
    };
  }
  if (hasBlock) {
    return {
      en: 'Auntie Mercy: "Box-in ahead on M1 — watch the shoulder gap!"',
      ny: 'Auntie Mercy: "Chotsekera patsogolo pa M1 — yang’anirani mpata!"',
    };
  }
  return null;
}
