import * as THREE from 'three';
import { MOUNTAIN_POLYLINES, type MountainWaypoint } from './mountainRoads';
import type { StaticCollider } from './collisionPhysics';

export type TunnelLightingModel = 'mouth-only' | 'sparse-fixtures';

export interface TunnelPortal {
  x: number;
  y: number;
  z: number;
  /** Outward unit normal pointing away from the tunnel interior toward approaching traffic. */
  nx: number;
  nz: number;
}

export interface TunnelCenterlinePoint {
  x: number;
  y: number;
  z: number;
}

/**
 * Authoritative runtime data model for a mountain road tunnel.
 * Shared across 3D geometry, collision wall-sliding, camera clamping,
 * audio enclosure, headlight bias, AI/pursuit fairness, minimap, and respawn.
 */
export interface MountainTunnel {
  id: string;
  /** Stenciled highway designation displayed on both portal lintels. */
  code: string;
  routeId: string;
  name: string;
  /** Dense center-line spline points sampled every ~3 m in world space. */
  centerline: TunnelCenterlinePoint[];
  /** Cumulative arc length in meters at each centerline point. */
  cumDistM: number[];
  /** Unit planar forward tangents at each centerline point. */
  tangents: Array<{ x: number; z: number }>;
  lengthM: number;
  totalBendDeg: number;
  /** Full structural half-width from centerline to interior liner wall. */
  halfWidthM: number;
  /** Drivable half-width minus 0.5 m shy distance to walls (collision corridor). */
  driveableHalfWidthM: number;
  /** Minimum interior arch clearance height (always >= 4.5 m). */
  clearanceHeightM: number;
  portalA: TunnelPortal;
  portalB: TunnelPortal;
  lighting: TunnelLightingModel;
  fixturePositions: TunnelCenterlinePoint[];
  twoWay: boolean;
  wet: boolean;
  /** Surface friction multiplier: 0.95 dry tarmac, 0.85 wet tunnel seepage. */
  surfaceGrip: number;
  /** World-space horizontal AABB padded by 12 m for fast early-out checks. */
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface MountainTunnelSpec {
  id: string;
  code: string;
  routeId: string;
  name: string;
  startFraction: number;
  endFraction: number;
  clearanceM: number;
  lighting: TunnelLightingModel;
  twoWay: boolean;
  wet: boolean;
}

/**
 * Four realistic highland / coastal escarpment cuts tuned to:
 * - Length 40–140 m (short ridge cut, never endless subway)
 * - Gentle bend <= 10 deg total (no hairpins inside tunnels)
 * - 6.4 m arched clearance (trucks + low-fly safety)
 * - Two-way with painted center line + shoulder shy distance
 */
export const MOUNTAIN_TUNNEL_SPECS: ReadonlyArray<MountainTunnelSpec> = [
  {
    id: 'tunnel_dedza_escarpment',
    code: 'T-01',
    routeId: 'dedza_escarpment',
    name: 'DEDZA ESCARPMENT TUNNEL',
    startFraction: 0.36,
    endFraction: 0.39,
    clearanceM: 6.4,
    lighting: 'sparse-fixtures',
    twoWay: true,
    wet: false,
  },
  {
    id: 'tunnel_mulanje_massif',
    code: 'T-02',
    routeId: 'mulanje_gravel_pass',
    name: 'MULANJE MASSIF TUNNEL',
    startFraction: 0.38,
    endFraction: 0.41,
    clearanceM: 6.4,
    lighting: 'sparse-fixtures',
    twoWay: true,
    wet: true,
  },
  {
    id: 'tunnel_chikangawa_crest',
    code: 'T-03',
    routeId: 'chikangawa_west_crest',
    name: 'CHIKANGAWA CREST TUNNEL',
    startFraction: 0.35,
    endFraction: 0.39,
    clearanceM: 6.4,
    lighting: 'sparse-fixtures',
    twoWay: true,
    wet: false,
  },
  {
    id: 'tunnel_cape_maclear',
    code: 'T-04',
    routeId: 'cape_maclear_coastal',
    name: 'CAPE MACLEAR TUNNEL',
    startFraction: 0.46,
    endFraction: 0.49,
    clearanceM: 6.4,
    lighting: 'mouth-only',
    twoWay: true,
    wet: true,
  },
];

export interface TunnelPortalCheck {
  id: string;
  code: string;
  routeId: string;
  name: string;
  lengthM: number;
  totalBendDeg: number;
  clearanceM: number;
  lighting: TunnelLightingModel;
  entry: MountainWaypoint;
  exit: MountainWaypoint;
  halfWidth: number;
}

export interface TunnelSampleResult {
  inTunnel: boolean;
  /** True within 26 m approach zone outside either portal (cut-rock retaining walls). */
  inApproach: boolean;
  tunnel: MountainTunnel | null;
  distAlongM: number;
  /** Signed lateral distance from centerline along right-hand vector (+right, -left). */
  lateralOffsetM: number;
  /** Distance from centerline (abs(lateralOffsetM)). */
  distFromCenterM: number;
  /** Distance to nearest portal in meters (used for exit light bloom & audio fade). */
  distToNearestPortalM: number;
  /** 0 deep inside, 1 at/outside portal plane. */
  portalProximity: number;
  nearestPoint: TunnelCenterlinePoint;
  tangent: { x: number; z: number };
  right: { x: number; z: number };
  /** Unit direction toward nearest exit portal (for safe respawn orientation). */
  exitDir: { x: number; z: number };
  wallSide: -1 | 0 | 1;
  wallPenetrationM: number;
  surfaceGrip: number;
}

export interface TunnelWallSlideResult {
  hit: boolean;
  x: number;
  z: number;
  vx: number;
  vz: number;
  nx: number;
  nz: number;
  impactSpeedMs: number;
  wallSide: -1 | 0 | 1;
}

export interface TunnelRespawnPose {
  x: number;
  y: number;
  z: number;
  headingRad: number;
}

const SAMPLE_SPACING_M = 3.0;
const APPROACH_LENGTH_M = 26.0;
const SHY_DISTANCE_M = 0.5;
const DRY_TUNNEL_GRIP = 0.95;
const WET_TUNNEL_GRIP = 0.85;
const MAX_ACTIVE_TUNNEL_LIGHTS = 4;

// Cached authoritative tunnel list (zero allocations during gameplay ticks).
let cachedTunnels: MountainTunnel[] | null = null;

// Pre-allocated scratch result object for zero-GC hot-path sampling.
const _zeroPt: TunnelCenterlinePoint = { x: 0, y: 0, z: 0 };
const _zeroVec = { x: 0, z: 1 };
const _missSample: TunnelSampleResult = {
  inTunnel: false,
  inApproach: false,
  tunnel: null,
  distAlongM: 0,
  lateralOffsetM: 0,
  distFromCenterM: 0,
  distToNearestPortalM: Infinity,
  portalProximity: 1,
  nearestPoint: _zeroPt,
  tangent: _zeroVec,
  right: { x: 1, z: 0 },
  exitDir: _zeroVec,
  wallSide: 0,
  wallPenetrationM: 0,
  surfaceGrip: 1.0,
};

function wrapAngleDelta(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Samples the exact sub-chain of waypoints for a tunnel spec straight from MOUNTAIN_POLYLINES
 * so every portal aligns 100% flush with the drivable mountain road centerline & elevation.
 */
export function resolveTunnelSubchain(spec: MountainTunnelSpec): {
  points: MountainWaypoint[];
  halfWidth: number;
  lengthM: number;
  totalBendDeg: number;
} | null {
  const poly = MOUNTAIN_POLYLINES.find((r) => r.id === spec.routeId);
  if (!poly || poly.points.length < 4) return null;
  const iStart = Math.max(1, Math.floor(spec.startFraction * (poly.points.length - 1)));
  const iEnd = Math.min(poly.points.length - 2, Math.ceil(spec.endFraction * (poly.points.length - 1)));
  if (iEnd <= iStart + 1) return null;

  const points = poly.points.slice(iStart, iEnd + 1);
  let lengthM = 0;
  let totalBendDeg = 0;
  let prevAng: number | null = null;
  for (let i = 0; i < points.length - 1; i++) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const dz = points[i + 1].z - points[i].z;
    lengthM += Math.hypot(dx, dy, dz);
    const ang = Math.atan2(dx, dz);
    if (prevAng !== null) {
      totalBendDeg += (Math.abs(wrapAngleDelta(ang, prevAng)) * 180) / Math.PI;
    }
    prevAng = ang;
  }
  return { points, halfWidth: poly.halfWidth, lengthM, totalBendDeg };
}

function buildAuthoritativeTunnel(spec: MountainTunnelSpec): MountainTunnel | null {
  const sub = resolveTunnelSubchain(spec);
  if (!sub) return null;

  const vecPts = sub.points.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z));
  const curve = new THREE.CatmullRomCurve3(vecPts, false, 'catmullrom', 0.25);
  const totalLen = curve.getLength();
  const numSteps = Math.max(16, Math.round(totalLen / SAMPLE_SPACING_M));

  const centerline: TunnelCenterlinePoint[] = [];
  const cumDistM: number[] = [];
  const tangents: Array<{ x: number; z: number }> = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  let accum = 0;

  for (let i = 0; i <= numSteps; i++) {
    const u = i / numSteps;
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u);
    const th = Math.hypot(t.x, t.z) || 1;
    const tx = t.x / th;
    const tz = t.z / th;

    if (i > 0) {
      const prev = centerline[i - 1];
      accum += Math.hypot(p.x - prev.x, p.y - prev.y, p.z - prev.z);
    }
    centerline.push({ x: p.x, y: p.y, z: p.z });
    cumDistM.push(accum);
    tangents.push({ x: tx, z: tz });

    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.z < minZ) minZ = p.z;
    if (p.z > maxZ) maxZ = p.z;
  }

  // Recompute total bend on the smooth spline itself
  let smoothBendDeg = 0;
  let prevAng = Math.atan2(tangents[0].x, tangents[0].z);
  for (let i = 1; i < tangents.length; i++) {
    const ang = Math.atan2(tangents[i].x, tangents[i].z);
    smoothBendDeg += (Math.abs(wrapAngleDelta(ang, prevAng)) * 180) / Math.PI;
    prevAng = ang;
  }

  const startPt = centerline[0];
  const startTan = tangents[0];
  const endPt = centerline[centerline.length - 1];
  const endTan = tangents[tangents.length - 1];

  // Sparse ceiling fixture locations (3–7 fixtures along ceiling for medium tunnels)
  const fixturePositions: TunnelCenterlinePoint[] = [];
  if (spec.lighting === 'sparse-fixtures') {
    const count = Math.max(3, Math.min(7, Math.round(accum / 22)));
    for (let i = 1; i <= count; i++) {
      const u = i / (count + 1);
      const fp = curve.getPointAt(u);
      fixturePositions.push({ x: fp.x, y: fp.y + spec.clearanceM - 0.35, z: fp.z });
    }
  }

  const pad = sub.halfWidth + APPROACH_LENGTH_M + 10;
  const halfWidthM = sub.halfWidth;
  return {
    id: spec.id,
    code: spec.code,
    routeId: spec.routeId,
    name: spec.name,
    centerline,
    cumDistM,
    tangents,
    lengthM: accum,
    totalBendDeg: smoothBendDeg,
    halfWidthM,
    driveableHalfWidthM: Math.max(4.0, halfWidthM - SHY_DISTANCE_M),
    clearanceHeightM: Math.max(4.5, spec.clearanceM),
    portalA: { x: startPt.x, y: startPt.y, z: startPt.z, nx: -startTan.x, nz: -startTan.z },
    portalB: { x: endPt.x, y: endPt.y, z: endPt.z, nx: endTan.x, nz: endTan.z },
    lighting: spec.lighting,
    fixturePositions,
    twoWay: spec.twoWay,
    wet: spec.wet,
    surfaceGrip: spec.wet ? WET_TUNNEL_GRIP : DRY_TUNNEL_GRIP,
    bounds: { minX: minX - pad, maxX: maxX + pad, minZ: minZ - pad, maxZ: maxZ + pad },
  };
}

/** Returns the cached authoritative list of all mountain tunnels. */
export function getMountainTunnels(): ReadonlyArray<MountainTunnel> {
  if (!cachedTunnels) {
    const built: MountainTunnel[] = [];
    for (const spec of MOUNTAIN_TUNNEL_SPECS) {
      const t = buildAuthoritativeTunnel(spec);
      if (t) built.push(t);
    }
    cachedTunnels = built;
  }
  return cachedTunnels;
}

/**
 * Pure authoritative point query against all mountain tunnels.
 * Checks vertical clearance as well so aircraft flying overhead never trigger `inTunnel`.
 */
export function sampleTunnelAt(x: number, y: number, z: number): TunnelSampleResult {
  const tunnels = getMountainTunnels();
  for (let ti = 0; ti < tunnels.length; ti++) {
    const t = tunnels[ti];
    if (x < t.bounds.minX || x > t.bounds.maxX || z < t.bounds.minZ || z > t.bounds.maxZ) {
      continue;
    }

    const pts = t.centerline;
    let bestSeg = 0;
    let bestT = 0;
    let bestDistSq = Infinity;
    let bestPx = pts[0].x;
    let bestPy = pts[0].y;
    let bestPz = pts[0].z;

    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const abLenSq = abx * abx + abz * abz;
      const segT = abLenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / abLenSq)) : 0;
      const px = a.x + abx * segT;
      const pz = a.z + abz * segT;
      const dx = x - px;
      const dz = z - pz;
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestSeg = i;
        bestT = segT;
        bestPx = px;
        bestPy = a.y + (b.y - a.y) * segT;
        bestPz = pz;
      }
    }

    // Must be near road elevation (ignore helicopters/planes flying over the ridge!)
    if (y < bestPy - 3.5 || y > bestPy + t.clearanceHeightM + 2.5) {
      continue;
    }

    const distFromCenterM = Math.sqrt(bestDistSq);
    if (distFromCenterM > t.halfWidthM + 7.5) {
      continue;
    }

    // Portal plane checks along start/end outward normals
    const dPortalA = (x - t.portalA.x) * t.portalA.nx + (z - t.portalA.z) * t.portalA.nz;
    const dPortalB = (x - t.portalB.x) * t.portalB.nx + (z - t.portalB.z) * t.portalB.nz;

    const insideLength = dPortalA <= 0 && dPortalB <= 0;
    const inApproach =
      !insideLength &&
      ((dPortalA > 0 && dPortalA <= APPROACH_LENGTH_M) || (dPortalB > 0 && dPortalB <= APPROACH_LENGTH_M));

    if (!insideLength && !inApproach) continue;

    const segDist = t.cumDistM[bestSeg] + (t.cumDistM[bestSeg + 1] - t.cumDistM[bestSeg]) * bestT;
    const tan = t.tangents[bestSeg];
    // Right-hand planar vector (tan x up)
    const rx = -tan.z;
    const rz = tan.x;
    const lateralOffsetM = (x - bestPx) * rx + (z - bestPz) * rz;

    const distToNearestPortalM = Math.max(0, Math.min(segDist, t.lengthM - segDist));
    const exitForward = segDist >= t.lengthM * 0.5;
    const exitDir = exitForward ? { x: tan.x, z: tan.z } : { x: -tan.x, z: -tan.z };

    const wallPenetrationM = insideLength ? Math.max(0, distFromCenterM - t.driveableHalfWidthM) : 0;
    const wallSide: -1 | 0 | 1 =
      insideLength && wallPenetrationM > 0 ? (lateralOffsetM >= 0 ? 1 : -1) : 0;

    return {
      inTunnel: insideLength && distFromCenterM <= t.halfWidthM + 1.5,
      inApproach,
      tunnel: t,
      distAlongM: segDist,
      lateralOffsetM,
      distFromCenterM,
      distToNearestPortalM,
      portalProximity: insideLength ? Math.min(1, Math.max(0, 1 - distToNearestPortalM / 28)) : 1,
      nearestPoint: { x: bestPx, y: bestPy, z: bestPz },
      tangent: { x: tan.x, z: tan.z },
      right: { x: rx, z: rz },
      exitDir,
      wallSide,
      wallPenetrationM,
      surfaceGrip: insideLength ? t.surfaceGrip : 1.0,
    };
  }
  return _missSample;
}

/** Fast helper for AI / spawners: returns true if (x,z) lies inside or right at a tunnel mouth. */
export function isPointInsideAnyTunnel(x: number, z: number, marginM = 0): boolean {
  const tunnels = getMountainTunnels();
  for (let ti = 0; ti < tunnels.length; ti++) {
    const t = tunnels[ti];
    if (
      x < t.bounds.minX - marginM ||
      x > t.bounds.maxX + marginM ||
      z < t.bounds.minZ - marginM ||
      z > t.bounds.maxZ + marginM
    ) {
      continue;
    }
    const pts = t.centerline;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const abx = b.x - a.x;
      const abz = b.z - a.z;
      const abLenSq = abx * abx + abz * abz;
      const segT = abLenSq > 1e-6 ? Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / abLenSq)) : 0;
      const px = a.x + abx * segT;
      const pz = a.z + abz * segT;
      if (Math.hypot(x - px, z - pz) <= t.halfWidthM + marginM) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Authoritative spline-aligned tunnel wall sliding collision.
 * Eliminates invisible mesh traps, teleporting, or high-speed launch bounces.
 */
export function resolveTunnelWallSlide(
  x: number,
  y: number,
  z: number,
  vx: number,
  vz: number,
  vehicleRadiusM: number,
): TunnelWallSlideResult {
  const sample = sampleTunnelAt(x, y, z);
  if (!sample.inTunnel || !sample.tunnel) {
    return { hit: false, x, z, vx, vz, nx: 0, nz: 0, impactSpeedMs: 0, wallSide: 0 };
  }
  const maxOffset = Math.max(1.5, sample.tunnel.driveableHalfWidthM - vehicleRadiusM);
  const absLat = Math.abs(sample.lateralOffsetM);
  if (absLat <= maxOffset) {
    return { hit: false, x, z, vx, vz, nx: 0, nz: 0, impactSpeedMs: 0, wallSide: 0 };
  }

  const side: -1 | 1 = sample.lateralOffsetM >= 0 ? 1 : -1;
  // Inward normal pointing back toward tunnel centerline
  const nx = -sample.right.x * side;
  const nz = -sample.right.z * side;
  const clampedX = sample.nearestPoint.x + sample.right.x * side * maxOffset;
  const clampedZ = sample.nearestPoint.z + sample.right.z * side * maxOffset;

  const vDotN = vx * nx + vz * nz;
  const impactSpeedMs = vDotN < 0 ? -vDotN : 0;

  let outVx = vx;
  let outVz = vz;
  if (vDotN < 0) {
    // Low restitution bounce (0.06) + sliding wall friction (0.92 tangential retention)
    const tx = sample.tangent.x;
    const tz = sample.tangent.z;
    const vDotT = vx * tx + vz * tz;
    const scrapeFriction = impactSpeedMs > 6 ? 0.84 : 0.94;
    const bounce = Math.min(2.2, impactSpeedMs * 0.06);
    outVx = tx * (vDotT * scrapeFriction) + nx * bounce;
    outVz = tz * (vDotT * scrapeFriction) + nz * bounce;
  }

  return {
    hit: true,
    x: clampedX,
    z: clampedZ,
    vx: outVx,
    vz: outVz,
    nx,
    nz,
    impactSpeedMs,
    wallSide: side,
  };
}

/** Safe-fail respawn pose aligned cleanly toward the nearest exit portal on the centerline. */
export function getTunnelRespawnPose(tunnel: MountainTunnel, distAlongM: number): TunnelRespawnPose {
  const clamped = Math.max(0, Math.min(tunnel.lengthM, distAlongM));
  let seg = 0;
  for (let i = 0; i < tunnel.cumDistM.length - 1; i++) {
    if (clamped >= tunnel.cumDistM[i] && clamped <= tunnel.cumDistM[i + 1]) {
      seg = i;
      break;
    }
  }
  const segLen = Math.max(1e-4, tunnel.cumDistM[seg + 1] - tunnel.cumDistM[seg]);
  const f = (clamped - tunnel.cumDistM[seg]) / segLen;
  const a = tunnel.centerline[seg];
  const b = tunnel.centerline[seg + 1];
  const x = a.x + (b.x - a.x) * f;
  const y = a.y + (b.y - a.y) * f;
  const z = a.z + (b.z - a.z) * f;
  const tan = tunnel.tangents[seg];
  const exitForward = clamped >= tunnel.lengthM * 0.5;
  const dx = exitForward ? tan.x : -tan.x;
  const dz = exitForward ? tan.z : -tan.z;
  // Game convention: headingRad = 0 faces -Z
  const headingRad = Math.atan2(-dx, -dz);
  return { x, y, z, headingRad };
}

/** Surface grip multiplier for physics handling inside tunnels. */
export function getTunnelSurfaceGrip(sample: TunnelSampleResult): number {
  return sample.inTunnel ? sample.surfaceGrip : 1.0;
}

/**
 * Keeps at most 4 warm sodium PointLights positioned on the nearest ceiling fixtures
 * of the closest sparse-fixture tunnel to stay well under the performance budget.
 */
export class TunnelLightPool {
  private readonly lights: THREE.PointLight[] = [];

  constructor(scene: THREE.Scene) {
    for (let i = 0; i < MAX_ACTIVE_TUNNEL_LIGHTS; i++) {
      const l = new THREE.PointLight(0xffcb77, 0, 34, 1.8);
      l.castShadow = false;
      l.visible = false;
      scene.add(l);
      this.lights.push(l);
    }
  }

  public update(playerX: number, playerZ: number): void {
    const tunnels = getMountainTunnels();
    let bestTunnel: MountainTunnel | null = null;
    let bestDistSq = 220 * 220;

    for (let i = 0; i < tunnels.length; i++) {
      const t = tunnels[i];
      if (t.lighting !== 'sparse-fixtures' || t.fixturePositions.length === 0) continue;
      const cx = (t.portalA.x + t.portalB.x) * 0.5;
      const cz = (t.portalA.z + t.portalB.z) * 0.5;
      const dSq = (playerX - cx) * (playerX - cx) + (playerZ - cz) * (playerZ - cz);
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestTunnel = t;
      }
    }

    if (!bestTunnel) {
      for (const l of this.lights) {
        l.visible = false;
        l.intensity = 0;
      }
      return;
    }

    // Rank fixtures by proximity to player
    const ranked = bestTunnel.fixturePositions
      .map((fp) => ({
        fp,
        dSq: (fp.x - playerX) * (fp.x - playerX) + (fp.z - playerZ) * (fp.z - playerZ),
      }))
      .sort((a, b) => a.dSq - b.dSq);

    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const item = ranked[i];
      if (item && item.dSq < 150 * 150) {
        const fade = Math.max(0, Math.min(1, 1 - Math.sqrt(item.dSq) / 150));
        l.position.set(item.fp.x, item.fp.y - 0.35, item.fp.z);
        l.intensity = 18 * fade;
        l.visible = l.intensity > 0.25;
      } else {
        l.visible = false;
        l.intensity = 0;
      }
    }
  }

  public dispose(): void {
    for (const l of this.lights) {
      l.parent?.remove(l);
      l.dispose();
    }
    this.lights.length = 0;
  }
}

// ---------------------------------------------------------------------------
// Procedural Canvas Textures (Zero External Assets / 100% Diegetic Highland)
// ---------------------------------------------------------------------------

function createPortalSignTexture(
  code: string,
  title: string,
  clearanceM: number,
  twoWay: boolean,
  wet: boolean,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 176;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#12372a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);

  // Malawi amber top bar
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(16, 16, canvas.width - 32, 16);

  // Stenciled tunnel code plate on the left (e.g., T-01)
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(28, 48, 128, 96);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(code, 92, 98);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 448, 84);

  ctx.fillStyle = wet ? '#7dd3fc' : '#fde68a';
  ctx.font = 'bold 23px monospace';
  const tags = [
    `CL ${clearanceM.toFixed(1)}M`,
    twoWay ? 'TWO-WAY' : 'ONE-WAY',
    'LIGHTS ON',
    ...(wet ? ['WET'] : []),
  ];
  ctx.fillText(tags.join('  ·  '), 448, 130);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createTunnelLinerTexture(wet: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Mid-dark weathered concrete so interior is never pure black at headlight edge
  ctx.fillStyle = wet ? '#37414c' : '#464e57';
  ctx.fillRect(0, 0, 256, 256);

  // Concrete formwork joint rings
  ctx.strokeStyle = 'rgba(20, 24, 28, 0.55)';
  ctx.lineWidth = 4;
  for (let y = 0; y < 256; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Subtle aggregate speckles & highland dust
  for (let i = 0; i < 650; i++) {
    const px = (i * 73) % 256;
    const py = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(px, py, 2, 2);
  }

  // Lower exhaust/red-earth grime band along wall base
  const grime = ctx.createLinearGradient(0, 0, 60, 0);
  grime.addColorStop(0, 'rgba(66, 42, 28, 0.42)');
  grime.addColorStop(1, 'rgba(66, 42, 28, 0)');
  ctx.fillStyle = grime;
  ctx.fillRect(0, 0, 60, 256);
  const grimeR = ctx.createLinearGradient(256, 0, 196, 0);
  grimeR.addColorStop(0, 'rgba(66, 42, 28, 0.42)');
  grimeR.addColorStop(1, 'rgba(66, 42, 28, 0)');
  ctx.fillStyle = grimeR;
  ctx.fillRect(196, 0, 60, 256);

  // Damp seepage streaks on wet highland tunnels
  if (wet) {
    for (let s = 0; s < 10; s++) {
      const sx = 24 + ((s * 53) % 208);
      const sw = 6 + (s % 4) * 3;
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, 'rgba(18, 28, 38, 0.48)');
      g.addColorStop(0.55, 'rgba(12, 22, 32, 0.25)');
      g.addColorStop(1, 'rgba(18, 28, 38, 0.4)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, 0, sw, 256);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function createExitGlowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(64, 72, 10, 64, 72, 62);
  grad.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
  grad.addColorStop(0.55, 'rgba(255, 240, 200, 0.28)');
  grad.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------
// 3D Geometry Builders
// ---------------------------------------------------------------------------

function buildTunnelVaultGeometry(
  curve: THREE.CatmullRomCurve3,
  halfWidth: number,
  clearanceM: number,
  isRockCap: boolean,
  lengthSegs: number,
): THREE.BufferGeometry {
  const archSegs = isRockCap ? 10 : 14;
  const verts: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  const rx = halfWidth + (isRockCap ? 8.2 : 1.3);
  const ry = clearanceM + (isRockCap ? 9.8 : 0.3);

  for (let i = 0; i <= lengthSegs; i++) {
    const t = i / lengthSegs;
    const p = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();

    // Slightly flare interior mouth for crisp silhouette entry/exit readability
    const mouthFlare = !isRockCap ? Math.pow(Math.abs(t * 2 - 1), 6) * 0.55 : 0;
    const endTaper = isRockCap ? 0.52 + 0.48 * Math.sin(t * Math.PI) : 1;

    for (let j = 0; j <= archSegs; j++) {
      const a = (j / archSegs) * Math.PI;
      const rockJitter = isRockCap
        ? 1 + Math.sin(t * 14 + j * 1.9) * 0.11 + Math.cos(t * 9 - j * 2.3) * 0.08
        : 1;
      const lx = Math.cos(a) * (rx + mouthFlare) * rockJitter;
      const ly = Math.sin(a) * (ry + mouthFlare * 0.65) * endTaper * rockJitter - (isRockCap ? 1.8 : 0.35);

      verts.push(p.x + right.x * lx, p.y + ly, p.z + right.z * lx);
      uvs.push(j / archSegs, t * 5);
    }
  }

  const row = archSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < archSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = (i + 1) * row + j;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** Paints clear two-way center line and shoulder shy-distance lines through the tunnel + approaches. */
function buildTunnelMarkings(
  tunnel: MountainTunnel,
  centerLineMat: THREE.Material,
  edgeLineMat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const pts = tunnel.centerline;
  const edgeOffset = tunnel.driveableHalfWidthM - 0.15;

  const addRibbon = (offset: number, width: number, mat: THREE.Material, yLift: number) => {
    const verts: number[] = [];
    const indices: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const tan = tunnel.tangents[i];
      const rx = -tan.z;
      const rz = tan.x;
      const cx = p.x + rx * offset;
      const cz = p.z + rz * offset;
      const hw = width * 0.5;
      verts.push(cx - rx * hw, p.y + yLift, cz - rz * hw);
      verts.push(cx + rx * hw, p.y + yLift, cz + rz * hw);
      if (i < pts.length - 1) {
        const b = i * 2;
        indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = false;
    g.add(mesh);
  };

  // Double yellow two-way center lines (clear no-overtake cue!)
  addRibbon(-0.18, 0.14, centerLineMat, 0.08);
  addRibbon(0.18, 0.14, centerLineMat, 0.08);
  // Crisp white shoulder shy lines
  addRibbon(-edgeOffset, 0.18, edgeLineMat, 0.07);
  addRibbon(edgeOffset, 0.18, edgeLineMat, 0.07);

  return g;
}

/**
 * Adds a flared winged concrete tunnel portal frame, drip edge / lintel overhang,
 * 24 m angled cut-rock retaining walls, stencil signage, and exit light bloom plane.
 */
function addTunnelPortal(
  parent: THREE.Group,
  pos: THREE.Vector3,
  outwardTan: THREE.Vector3,
  halfWidth: number,
  clearanceM: number,
  signTex: THREE.CanvasTexture | null,
  exitGlowTex: THREE.CanvasTexture | null,
  concreteMat: THREE.Material,
  rockWallMat: THREE.Material,
  stripeMat: THREE.Material,
  staticColliders: StaticCollider[],
  tunnelId: string,
  extraMaterials: THREE.Material[],
): void {
  const g = new THREE.Group();
  g.position.copy(pos);
  // +Z points outward toward approaching traffic
  g.rotation.y = Math.atan2(outwardTan.x, outwardTan.z);

  const wallW = 2.4;
  const wallH = clearanceM + 3.2;
  const spanX = halfWidth + 1.3 + wallW * 0.5;

  // Left & right thick concrete abutment piers strictly off carriageway
  const pierGeo = new THREE.BoxGeometry(wallW, wallH, 3.6);
  const leftPier = new THREE.Mesh(pierGeo, concreteMat);
  leftPier.position.set(-spanX, wallH * 0.5 - 0.6, 0);
  const rightPier = leftPier.clone();
  rightPier.position.x = spanX;
  g.add(leftPier, rightPier);

  // Overhead lintel headwall + projecting concrete drip-edge brow for clear silhouette
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(spanX * 2 + wallW, 3.3, 3.8), concreteMat);
  lintel.position.set(0, clearanceM + 1.45, 0);
  const dripEdge = new THREE.Mesh(new THREE.BoxGeometry(spanX * 2 + wallW + 0.8, 0.45, 1.35), concreteMat);
  dripEdge.position.set(0, clearanceM + 0.2, 2.25);
  g.add(lintel, dripEdge);

  // 24 m flared cut-rock retaining approach wing walls telegraphing the mouth at speed
  const wingLen = 24;
  const wingGeo = new THREE.BoxGeometry(2.2, 5.2, wingLen);
  const rockSlopeGeo = new THREE.BoxGeometry(5.0, 8.2, wingLen);
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(wingGeo, concreteMat);
    wing.position.set(side * (spanX + 3.4), 1.7, 1.8 + wingLen * 0.48);
    wing.rotation.y = side * 0.24;
    wing.rotation.x = 0.08;
    g.add(wing);

    const bank = new THREE.Mesh(rockSlopeGeo, rockWallMat);
    bank.position.set(side * (spanX + 6.6), 3.1, 2.0 + wingLen * 0.48);
    bank.rotation.y = side * 0.26;
    bank.rotation.z = side * -0.18;
    g.add(bank);
  }

  // High-visibility hazard chevron bars on portal pillars
  const hazardL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 0.16), stripeMat);
  hazardL.position.set(-(halfWidth + 1.35), 1.6, 1.88);
  const hazardR = hazardL.clone();
  hazardR.position.x = halfWidth + 1.35;
  g.add(hazardL, hazardR);

  // Portal stencil plate (code + name + clearance + TWO-WAY)
  const signMat = new THREE.MeshStandardMaterial({
    color: signTex ? 0xffffff : 0x12372a,
    ...(signTex ? { map: signTex, emissiveMap: signTex, emissive: new THREE.Color(0x475569) } : {}),
    emissiveIntensity: signTex ? 0.48 : 0,
    roughness: 0.45,
  });
  extraMaterials.push(signMat);
  const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 2.55), signMat);
  signBoard.position.set(0, clearanceM + 1.65, 1.98);
  g.add(signBoard);

  // "Light at the end" exterior daylight exposure glow facing back into the tunnel
  if (exitGlowTex) {
    const glowMat = new THREE.MeshBasicMaterial({
      map: exitGlowTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    extraMaterials.push(glowMat);
    const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(halfWidth * 2.1, clearanceM * 1.15), glowMat);
    glowPlane.position.set(0, clearanceM * 0.48, 0.85);
    g.add(glowPlane);
  }

  parent.add(g);

  // Register colliders strictly on the outer masonry abutments well outside the tarmac
  const rightVec = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), outwardTan).normalize();
  for (const side of [-1, 1]) {
    const px = pos.x + rightVec.x * side * spanX;
    const pz = pos.z + rightVec.z * side * spanX;
    staticColliders.push({
      minX: px - 1.2,
      maxX: px + 1.2,
      minZ: pz - 1.2,
      maxZ: pz + 1.2,
      minY: pos.y - 1.0,
      maxY: pos.y + wallH,
      label: `${tunnelId}-portal-abutment`,
    });
  }
}

/**
 * Builds all 4 authoritative mountain road tunnels connecting existing passes seamlessly.
 */
export function addMalawiMountainRoadTunnels(
  parent: THREE.Group,
  staticColliders: StaticCollider[] = [],
): TunnelPortalCheck[] {
  const group = new THREE.Group();
  group.name = 'malawi-mountain-road-tunnels';

  const ownedTextures: THREE.Texture[] = [];
  const ownedMaterials: THREE.Material[] = [];

  const linerTexDry = createTunnelLinerTexture(false);
  const linerTexWet = createTunnelLinerTexture(true);
  const exitGlowTex = createExitGlowTexture();
  if (linerTexDry) ownedTextures.push(linerTexDry);
  if (linerTexWet) ownedTextures.push(linerTexWet);
  if (exitGlowTex) ownedTextures.push(exitGlowTex);

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0x737982,
    roughness: 0.88,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const linerDryMat = new THREE.MeshStandardMaterial({
    color: linerTexDry ? 0xffffff : 0x3b434d,
    ...(linerTexDry ? { map: linerTexDry } : {}),
    // Subtle self-illumination prevents pure black interior walls at headlight edges
    emissive: new THREE.Color(0x1f262e),
    emissiveIntensity: 0.35,
    roughness: 0.84,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });
  const linerWetMat = new THREE.MeshStandardMaterial({
    color: linerTexWet ? 0xffffff : 0x2f3944,
    ...(linerTexWet ? { map: linerTexWet } : {}),
    emissive: new THREE.Color(0x1b2430),
    emissiveIntensity: 0.32,
    roughness: 0.42,
    metalness: 0.14,
    side: THREE.DoubleSide,
  });
  const rockCapMat = new THREE.MeshStandardMaterial({
    color: 0x5d6159,
    roughness: 0.96,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    roughness: 0.86,
    metalness: 0.06,
  });
  const lightStripMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffb74d,
    emissiveIntensity: 2.35,
    roughness: 0.22,
  });
  const catEyeMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const centerLineMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const edgeLineMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.28,
    roughness: 0.5,
  });

  ownedMaterials.push(
    concreteMat,
    linerDryMat,
    linerWetMat,
    rockCapMat,
    ribMat,
    lightStripMat,
    catEyeMat,
    centerLineMat,
    edgeLineMat,
    stripeMat,
  );

  const tunnels = getMountainTunnels();
  const checks: TunnelPortalCheck[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  // Instanced shoulder cat-eye studs across all tunnels (single draw call!)
  const studPositions: Array<{ x: number; y: number; z: number; yaw: number }> = [];

  for (const tunnel of tunnels) {
    const vecPts = tunnel.centerline.map((pt) => new THREE.Vector3(pt.x, pt.y, pt.z));
    const curve = new THREE.CatmullRomCurve3(vecPts, false, 'catmullrom', 0.2);

    // 1. Concrete arched vault interior (wet or dry liner texture)
    const vault = new THREE.Mesh(
      buildTunnelVaultGeometry(curve, tunnel.halfWidthM, tunnel.clearanceHeightM, false, 24),
      tunnel.wet ? linerWetMat : linerDryMat,
    );
    vault.name = `${tunnel.id}-vault`;
    vault.receiveShadow = true;
    group.add(vault);

    // 2. Organic blasted granite ridge cap over vault
    const rockCap = new THREE.Mesh(
      buildTunnelVaultGeometry(curve, tunnel.halfWidthM, tunnel.clearanceHeightM, true, 18),
      rockCapMat,
    );
    rockCap.name = `${tunnel.id}-rock-overhang`;
    rockCap.castShadow = true;
    rockCap.receiveShadow = true;
    group.add(rockCap);

    // 3. Double yellow center line & shoulder shy lines
    group.add(buildTunnelMarkings(tunnel, centerLineMat, edgeLineMat));

    // 4. Concrete ring ribs + overhead light fixtures (only on sparse-fixture tunnels!)
    const ribCount = Math.max(4, Math.floor(tunnel.lengthM / 18));
    const ribGeo = new THREE.TorusGeometry(tunnel.halfWidthM + 1.15, 0.26, 6, 16, Math.PI);
    for (let i = 1; i < ribCount; i++) {
      const u = i / ribCount;
      const rp = curve.getPointAt(u);
      const rtan = curve.getTangentAt(u).normalize();
      const rib = new THREE.Mesh(ribGeo, ribMat);
      rib.position.set(rp.x, rp.y - 0.1, rp.z);
      rib.scale.set(1, tunnel.clearanceHeightM / (tunnel.halfWidthM + 1.15), 1);
      rib.rotation.y = Math.atan2(rtan.x, rtan.z);
      group.add(rib);
    }

    if (tunnel.lighting === 'sparse-fixtures') {
      const stripGeo = new THREE.BoxGeometry(0.48, 0.14, 3.2);
      const count = tunnel.fixturePositions.length;
      for (let i = 0; i < count; i++) {
        const fp = tunnel.fixturePositions[i];
        const ftan = curve.getTangentAt((i + 1) / (count + 1)).normalize();
        const lamp = new THREE.Mesh(stripGeo, lightStripMat);
        lamp.position.set(fp.x, fp.y, fp.z);
        lamp.rotation.y = Math.atan2(ftan.x, ftan.z);
        group.add(lamp);
      }
    }

    // Collect cat-eye edge reflector studs every ~10 m
    const studSteps = Math.max(4, Math.floor(tunnel.lengthM / 10));
    for (let i = 1; i < studSteps; i++) {
      const u = i / studSteps;
      const p = curve.getPointAt(u);
      const tan = curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const yaw = Math.atan2(tan.x, tan.z);
      for (const side of [-1, 1]) {
        studPositions.push({
          x: p.x + right.x * side * (tunnel.driveableHalfWidthM - 0.1),
          y: p.y + 0.12,
          z: p.z + right.z * side * (tunnel.driveableHalfWidthM - 0.1),
          yaw,
        });
      }
    }

    // 5. Flared winged portals with 24 m cut-rock approaches, stencil signage & exit glow
    const signTex = createPortalSignTexture(
      tunnel.code,
      tunnel.name,
      tunnel.clearanceHeightM,
      tunnel.twoWay,
      tunnel.wet,
    );
    if (signTex) ownedTextures.push(signTex);

    const entryPos = new THREE.Vector3(tunnel.portalA.x, tunnel.portalA.y, tunnel.portalA.z);
    const entryOut = new THREE.Vector3(tunnel.portalA.nx, 0, tunnel.portalA.nz);
    addTunnelPortal(
      group,
      entryPos,
      entryOut,
      tunnel.halfWidthM,
      tunnel.clearanceHeightM,
      signTex,
      exitGlowTex,
      concreteMat,
      rockCapMat,
      stripeMat,
      staticColliders,
      tunnel.id,
      ownedMaterials,
    );

    const exitPos = new THREE.Vector3(tunnel.portalB.x, tunnel.portalB.y, tunnel.portalB.z);
    const exitOut = new THREE.Vector3(tunnel.portalB.nx, 0, tunnel.portalB.nz);
    addTunnelPortal(
      group,
      exitPos,
      exitOut,
      tunnel.halfWidthM,
      tunnel.clearanceHeightM,
      signTex,
      exitGlowTex,
      concreteMat,
      rockCapMat,
      stripeMat,
      staticColliders,
      tunnel.id,
      ownedMaterials,
    );

    const first = tunnel.centerline[0];
    const last = tunnel.centerline[tunnel.centerline.length - 1];
    checks.push({
      id: tunnel.id,
      code: tunnel.code,
      routeId: tunnel.routeId,
      name: tunnel.name,
      lengthM: Math.round(tunnel.lengthM),
      totalBendDeg: Math.round(tunnel.totalBendDeg * 10) / 10,
      clearanceM: tunnel.clearanceHeightM,
      lighting: tunnel.lighting,
      entry: { x: first.x, y: first.y, z: first.z },
      exit: { x: last.x, y: last.y, z: last.z },
      halfWidth: tunnel.halfWidthM,
    });
  }

  // Single instanced draw call for all tunnel cat-eye shoulder studs
  if (studPositions.length > 0) {
    const studGeo = new THREE.BoxGeometry(0.18, 0.06, 0.24);
    const studs = new THREE.InstancedMesh(studGeo, catEyeMat, studPositions.length);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < studPositions.length; i++) {
      const sp = studPositions[i];
      dummy.position.set(sp.x, sp.y, sp.z);
      dummy.rotation.set(0, sp.yaw, 0);
      dummy.updateMatrix();
      studs.setMatrixAt(i, dummy.matrix);
    }
    studs.instanceMatrix.needsUpdate = true;
    studs.computeBoundingSphere();
    group.add(studs);
  }

  group.userData.dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        obj.geometry.dispose();
      }
    });
    for (const mat of ownedMaterials) mat.dispose();
    for (const tex of ownedTextures) tex.dispose();
  };

  parent.add(group);
  return checks;
}
