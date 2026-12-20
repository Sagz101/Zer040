import type { StaticCollider } from './models';
export type { StaticCollider } from './models';

export interface CircleColliderResolution {
  x: number;
  z: number;
  hit: boolean;
  nx: number;
  nz: number;
}

/**
 * Resolves a circle in XZ against axis-aligned static colliders, pushing it out
 * along the minimum penetration axis and returning the last contact normal.
 */
export function resolveCircleStaticColliders(
  x: number,
  z: number,
  radius: number,
  colliders: readonly StaticCollider[],
  elevation = 0,
  halfHeight = 0.9,
): CircleColliderResolution {
  let rx = x;
  let rz = z;
  let hit = false;
  let nx = 0;
  let nz = 0;

  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const colliderMinY = c.minY ?? 0;
    const colliderMaxY = c.maxY ?? 2.2;
    if (elevation + halfHeight <= colliderMinY || elevation - halfHeight >= colliderMaxY) continue;
    if (rx + radius <= c.minX || rx - radius >= c.maxX || rz + radius <= c.minZ || rz - radius >= c.maxZ) {
      continue;
    }
    const leftPen = rx + radius - c.minX;
    const rightPen = c.maxX - (rx - radius);
    const topPen = rz + radius - c.minZ;
    const botPen = c.maxZ - (rz - radius);
    const minPen = Math.min(leftPen, rightPen, topPen, botPen);
    if (minPen === leftPen) {
      rx = c.minX - radius;
      nx = -1;
      nz = 0;
    } else if (minPen === rightPen) {
      rx = c.maxX + radius;
      nx = 1;
      nz = 0;
    } else if (minPen === topPen) {
      rz = c.minZ - radius;
      nx = 0;
      nz = -1;
    } else {
      rz = c.maxZ + radius;
      nx = 0;
      nz = 1;
    }
    hit = true;
  }

  return { x: rx, z: rz, hit, nx, nz };
}

/**
 * Sub-stepped swept circle vs static AABB resolution so high-speed boosted
 * vehicles cannot tunnel through narrow walls, pillars, or stalls.
 */
export function sweepCircleStaticColliders(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  radius: number,
  colliders: readonly StaticCollider[],
  elevation = 0,
  halfHeight = 0.9,
  elevationEnd = elevation,
): CircleColliderResolution {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const safeRadius = Math.max(0, Number.isFinite(radius) ? radius : 0);
  let earliestT = Infinity;
  let hitNx = 0;
  let hitNz = 0;

  // Continuous segment-vs-expanded-AABB time of impact. Expanding each box by
  // the circle radius is conservative at corners, but cannot tunnel regardless
  // of travel distance (unlike a capped sub-step loop).
  for (const collider of colliders) {
    const minX = collider.minX - safeRadius;
    const maxX = collider.maxX + safeRadius;
    const minZ = collider.minZ - safeRadius;
    const maxZ = collider.maxZ + safeRadius;
    let enter = 0;
    let exit = 1;
    let nx = 0;
    let nz = 0;
    const axes: Array<{ origin: number; delta: number; min: number; max: number; xAxis: boolean }> = [
      { origin: x0, delta: dx, min: minX, max: maxX, xAxis: true },
      { origin: z0, delta: dz, min: minZ, max: maxZ, xAxis: false },
    ];
    let misses = false;
    for (const axis of axes) {
      if (Math.abs(axis.delta) < 1e-10) {
        if (axis.origin < axis.min || axis.origin > axis.max) { misses = true; break; }
        continue;
      }
      let near = (axis.min - axis.origin) / axis.delta;
      let far = (axis.max - axis.origin) / axis.delta;
      let nearNormal = -1;
      if (near > far) { const swap = near; near = far; far = swap; nearNormal = 1; }
      if (near > enter) {
        enter = near;
        nx = axis.xAxis ? nearNormal : 0;
        nz = axis.xAxis ? 0 : nearNormal;
      }
      exit = Math.min(exit, far);
      if (enter > exit) { misses = true; break; }
    }
    if (misses || exit < 0 || enter > 1) continue;
    const t = Math.max(0, enter);
    const y = elevation + (elevationEnd - elevation) * t;
    const colliderMinY = collider.minY ?? 0;
    const colliderMaxY = collider.maxY ?? 2.2;
    if (y + halfHeight <= colliderMinY || y - halfHeight >= colliderMaxY) continue;
    if (t < earliestT) { earliestT = t; hitNx = nx; hitNz = nz; }
  }

  if (!Number.isFinite(earliestT)) {
    // Also resolve a pre-existing overlap at the destination.
    return resolveCircleStaticColliders(x1, z1, safeRadius, colliders, elevationEnd, halfHeight);
  }
  if (earliestT <= 1e-8 && hitNx === 0 && hitNz === 0) {
    const initial = resolveCircleStaticColliders(x0, z0, safeRadius, colliders, elevation, halfHeight);
    if (initial.hit) return initial;
  }
  const safeT = Math.max(0, earliestT - 1e-4 / Math.max(1, Math.hypot(dx, dz)));
  return { x: x0 + dx * safeT, z: z0 + dz * safeT, hit: true, nx: hitNx, nz: hitNz };
}

/**
 * Returns the closest point on segment A->B to circle center C along with
 * normalized segment parameter t in [0, 1] and squared distance.
 */
export function closestPointOnSegmentXZ(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  cx: number,
  cz: number,
): { x: number; z: number; t: number; distSq: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const abLenSq = abx * abx + abz * abz;
  if (abLenSq <= 1e-8) {
    const dx = cx - ax;
    const dz = cz - az;
    return { x: ax, z: az, t: 0, distSq: dx * dx + dz * dz };
  }
  const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cz - az) * abz) / abLenSq));
  const px = ax + abx * t;
  const pz = az + abz * t;
  const dx = cx - px;
  const dz = cz - pz;
  return { x: px, z: pz, t, distSq: dx * dx + dz * dz };
}

/**
 * Returns the closest point on 3D segment A->B to point C and squared 3D distance,
 * preventing high-speed aircraft passes from missing sky/shield rings.
 */
export function closestPointOnSegment3D(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): { x: number; y: number; z: number; t: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq <= 1e-8) {
    const dx = cx - ax;
    const dy = cy - ay;
    const dz = cz - az;
    return { x: ax, y: ay, z: az, t: 0, distSq: dx * dx + dy * dy + dz * dz };
  }
  const t = Math.max(0, Math.min(1, ((cx - ax) * abx + (cy - ay) * aby + (cz - az) * abz) / abLenSq));
  const px = ax + abx * t;
  const py = ay + aby * t;
  const pz = az + abz * t;
  const dx = cx - px;
  const dy = cy - py;
  const dz = cz - pz;
  return { x: px, y: py, z: pz, t, distSq: dx * dx + dy * dy + dz * dz };
}

/**
 * Picks an unobstructed exit point beside a parked car or aircraft so the
 * character never steps out inside a market building, wall, or deep water.
 */
export function findSafeExitPosition(
  originX: number,
  originZ: number,
  heading: number,
  preferredSideSign: 1 | -1,
  sideDist: number,
  entityRadius: number,
  colliders: readonly StaticCollider[],
  groundHeightFn: (x: number, z: number) => number,
): { x: number; z: number } {
  const rightX = Math.cos(heading);
  const rightZ = -Math.sin(heading);
  const fwdX = -Math.sin(heading);
  const fwdZ = -Math.cos(heading);

  const otherSide: 1 | -1 = preferredSideSign === 1 ? -1 : 1;
  const offsets: Array<[number, number]> = [
    [preferredSideSign * sideDist, 0],
    [otherSide * sideDist, 0],
    [preferredSideSign * (sideDist * 1.25), -1.6],
    [otherSide * (sideDist * 1.25), -1.6],
    [preferredSideSign * (sideDist * 1.25), 1.6],
    [0, -Math.max(2.6, sideDist + 0.6)],
    [0, Math.max(2.6, sideDist + 0.6)],
  ];

  for (const [lat, lon] of offsets) {
    const cx = originX + rightX * lat + fwdX * lon;
    const cz = originZ + rightZ * lat + fwdZ * lon;
    const res = resolveCircleStaticColliders(cx, cz, entityRadius, colliders);
    if (!res.hit && groundHeightFn(cx, cz) > -0.75) {
      return { x: res.x, z: res.z };
    }
  }

  // Last-resort resolved fallback on preferred side
  const fallbackX = originX + rightX * preferredSideSign * sideDist;
  const fallbackZ = originZ + rightZ * preferredSideSign * sideDist;
  const resolved = resolveCircleStaticColliders(fallbackX, fallbackZ, entityRadius, colliders);
  return { x: resolved.x, z: resolved.z };
}
