import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StaticCollider } from './collisionPhysics';
import {
  MOUNTAIN_POLYLINES,
  MountainWaypoint,
  isInLakeMalawiBasin,
  isOnMountainRoad,
} from './mountainRoads';
import type { ProceduralTextureSet } from './textures';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function subdividePolyline(points: MountainWaypoint[], extraPerSpan = 2): MountainWaypoint[] {
  if (points.length < 2 || extraPerSpan <= 1) return points;
  const out: MountainWaypoint[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    for (let s = 0; s < extraPerSpan; s++) {
      const t = s / extraPerSpan;
      out.push({
        x: a.x + (b.x - a.x) * t,
        z: a.z + (b.z - a.z) * t,
        y: a.y + (b.y - a.y) * t,
      });
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function buildCrownedRoadRibbon(
  points: MountainWaypoint[],
  halfWidth: number,
  yLift = 0.08,
): THREE.BufferGeometry {
  const pts = subdividePolyline(points, 2);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let distAcc = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    if (i > 0) {
      distAcc += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
    }
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const lx = p.x - nx * halfWidth;
    const lz = p.z - nz * halfWidth;
    const rx = p.x + nx * halfWidth;
    const rz = p.z + nz * halfWidth;

    const yC = groundHeightAt(p.x, p.z) + yLift + 0.03;
    const yL = groundHeightAt(lx, lz) + yLift;
    const yR = groundHeightAt(rx, rz) + yLift;
    const v = distAcc * 0.065;

    positions.push(lx, yL, lz, p.x, yC, p.z, rx, yR, rz);
    normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
    uvs.push(0, v, 0.5, v, 1, v);

    if (i < pts.length - 1) {
      const b = i * 3;
      indices.push(b, b + 1, b + 3, b + 1, b + 4, b + 3);
      indices.push(b + 1, b + 2, b + 4, b + 2, b + 5, b + 4);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildShoulderRibbon(
  points: MountainWaypoint[],
  innerHalfWidth: number,
  outerHalfWidth: number,
  side: -1 | 1,
): THREE.BufferGeometry {
  const pts = subdividePolyline(points, 2);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  let distAcc = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    if (i > 0) distAcc += Math.hypot(p.x - pPrev.x, p.z - pPrev.z);
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = (-tz / len) * side;
    const nz = (tx / len) * side;

    const ix = p.x + nx * innerHalfWidth;
    const iz = p.z + nz * innerHalfWidth;
    const ox = p.x + nx * outerHalfWidth;
    const oz = p.z + nz * outerHalfWidth;

    const yi = groundHeightAt(ix, iz) + 0.05;
    const yo = groundHeightAt(ox, oz) - 0.14;
    const v = distAcc * 0.07;

    if (side === 1) {
      positions.push(ix, yi, iz, ox, yo, oz);
    } else {
      positions.push(ox, yo, oz, ix, yi, iz);
    }
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, v, 1, v);

    if (i < pts.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildCenterDashStrips(points: MountainWaypoint[]): THREE.BufferGeometry | null {
  const pts = subdividePolyline(points, 2);
  const dashes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    if (i % 2 === 1) continue;
    const a = pts[i];
    const b = pts[i + 1];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const segLen = Math.hypot(dx, dz);
    if (segLen < 1.2) continue;
    const dashLen = Math.min(3.4, segLen * 0.56);
    const mx = (a.x + b.x) * 0.5;
    const mz = (a.z + b.z) * 0.5;
    const my = groundHeightAt(mx, mz) + 0.14;
    const yaw = Math.atan2(dx, dz);
    const pitch = Math.atan2(groundHeightAt(b.x, b.z) - groundHeightAt(a.x, a.z), segLen);

    const g = new THREE.PlaneGeometry(0.24, dashLen);
    g.rotateX(-Math.PI / 2 - pitch);
    g.rotateY(yaw);
    g.translate(mx, my, mz);
    const nonIdx = g.index ? g.toNonIndexed() : g;
    if (nonIdx !== g) g.dispose();
    dashes.push(nonIdx);
  }
  if (!dashes.length) return null;
  const merged = mergeGeometries(dashes, false);
  dashes.forEach((g) => g.dispose());
  return merged ?? null;
}

function buildEdgeStripeRibbon(
  points: MountainWaypoint[],
  offsetFromCenter: number,
  stripeHalfW = 0.11,
): THREE.BufferGeometry {
  const pts = subdividePolyline(points, 2);
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(pts.length - 1, i + 1)];
    const tx = pNext.x - pPrev.x;
    const tz = pNext.z - pPrev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;

    const cx = p.x + nx * offsetFromCenter;
    const cz = p.z + nz * offsetFromCenter;
    const cy = groundHeightAt(cx, cz) + 0.125;

    positions.push(cx - nx * stripeHalfW, cy, cz - nz * stripeHalfW);
    positions.push(cx + nx * stripeHalfW, cy, cz + nz * stripeHalfW);
    normals.push(0, 1, 0, 0, 1, 0);
    uvs.push(0, i * 0.1, 1, i * 0.1);
    if (i < pts.length - 1) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

export interface MountainScenerySummary {
  roadCount: number;
  guardrailPostCount: number;
  boulderCount: number;
  cottageCount: number;
  poleCount: number;
}

export function addMountainRoadsAndScenery(
  parent: THREE.Group,
  textures: ProceduralTextureSet,
  staticColliders: StaticCollider[],
): MountainScenerySummary {
  const group = new THREE.Group();
  group.name = 'lilongwe-mountain-roads-scenery';
  parent.add(group);

  // Materials reusing existing ProceduralTextureSet entries cleanly
  const tarmacMat = new THREE.MeshStandardMaterial({
    color: 0xd5dbe2,
    map: textures.asphalt,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.08,
    roughnessMap: textures.roadRoughness,
    roughness: 0.88,
    metalness: 0.05,
  });

  const mountainGravelMat = new THREE.MeshStandardMaterial({
    color: 0xe3b16c,
    map: textures.gravel,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.14,
    roughness: 0.94,
    metalness: 0.02,
  });

  const shoulderMat = new THREE.MeshStandardMaterial({
    color: 0xc98a54,
    map: textures.redEarthShoulder,
    roughness: 0.96,
    metalness: 0.01,
  });

  const centerLineMat = new THREE.MeshStandardMaterial({
    color: 0xf4c542,
    roughness: 0.65,
  });

  const edgeLineMat = new THREE.MeshStandardMaterial({
    color: 0xe7ebf0,
    roughness: 0.7,
  });

  const guardrailPosts: Array<{ x: number; y: number; z: number; yaw: number }> = [];
  const guardrailRails: Array<{
    x: number;
    y: number;
    z: number;
    yaw: number;
    pitch: number;
    len: number;
  }> = [];
  const utilityPoles: Array<{ x: number; y: number; z: number; yaw: number }> = [];

  for (const route of MOUNTAIN_POLYLINES) {
    const roadGeo = buildCrownedRoadRibbon(route.points, route.halfWidth, 0.08);
    const roadMesh = new THREE.Mesh(
      roadGeo,
      route.surface === 'tarmac' ? tarmacMat : mountainGravelMat,
    );
    roadMesh.receiveShadow = true;
    group.add(roadMesh);

    // Tapered earthy verges hugging the outer mountain slopes
    for (const side of [-1, 1] as const) {
      const shGeo = buildShoulderRibbon(
        route.points,
        route.halfWidth - 0.15,
        route.halfWidth + 2.35,
        side,
      );
      const shMesh = new THREE.Mesh(shGeo, shoulderMat);
      shMesh.receiveShadow = true;
      group.add(shMesh);
    }

    if (route.surface === 'tarmac') {
      const dashGeo = buildCenterDashStrips(route.points);
      if (dashGeo) {
        const dashMesh = new THREE.Mesh(dashGeo, centerLineMat);
        dashMesh.receiveShadow = true;
        group.add(dashMesh);
      }
      for (const side of [-1, 1] as const) {
        const edgeGeo = buildEdgeStripeRibbon(route.points, side * (route.halfWidth - 0.55));
        const edgeMesh = new THREE.Mesh(edgeGeo, edgeLineMat);
        edgeMesh.receiveShadow = true;
        group.add(edgeMesh);
      }
    }

    // Off-carriageway steel drop-off guardrails along steep mountain stretches & timber utility poles
    const pts = route.points;
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i];
      const pNext = pts[i + 1];
      const pPrev = pts[i - 1];
      const dx = pNext.x - pPrev.x;
      const dz = pNext.z - pPrev.z;
      const segLen = Math.hypot(dx, dz) || 1;
      const nx = -dz / segLen;
      const nz = dx / segLen;
      const yaw = Math.atan2(dx, dz);

      if (route.surface === 'tarmac' && p.y >= 11) {
        const railOffset = route.halfWidth + 1.35;
        for (const side of [-1, 1] as const) {
          const rx = p.x + nx * railOffset * side;
          const rz = p.z + nz * railOffset * side;
          // Place guardrail on drop-off side or high ridge crests, never blocking another road
          if (isOnMountainRoad(rx, rz, route.halfWidth * 0.9)) continue;
          const dropY = groundHeightAt(p.x + nx * (route.halfWidth + 4.5) * side, p.z + nz * (route.halfWidth + 4.5) * side);
          const roadY = groundHeightAt(p.x, p.z);
          if (dropY < roadY - 0.25 || roadY >= 24) {
            const ry = groundHeightAt(rx, rz);
            guardrailPosts.push({ x: rx, y: ry, z: rz, yaw });
            if (i % 2 === 0 && i < pts.length - 2) {
              const p2 = pts[i + 1];
              const rx2 = p2.x + nx * railOffset * side;
              const rz2 = p2.z + nz * railOffset * side;
              const ry2 = groundHeightAt(rx2, rz2);
              const spanLen = Math.hypot(rx2 - rx, rz2 - rz);
              if (spanLen > 2 && spanLen < 42 && !isOnMountainRoad(rx2, rz2, route.halfWidth * 0.9)) {
                guardrailRails.push({
                  x: (rx + rx2) * 0.5,
                  y: (ry + ry2) * 0.5 + 0.68,
                  z: (rz + rz2) * 0.5,
                  yaw: Math.atan2(rx2 - rx, rz2 - rz),
                  pitch: Math.atan2(ry2 - ry, spanLen),
                  len: spanLen + 0.4,
                });
              }
            }
            // Light safety barrier collider strictly off-road at halfWidth + 1.35m
            if (i % 2 === 0) {
              staticColliders.push({
                minX: rx - 0.75,
                maxX: rx + 0.75,
                minZ: rz - 0.75,
                maxZ: rz + 0.75,
                maxY: ry + 1.4,
                label: 'mountain-guardrail-post',
              });
            }
          }
        }
      }

      // Rustic timber utility poles flanking the gravel mountain pass & foothills (Attachment #2)
      if (i % 3 === 0 && p.y >= 4) {
        const poleOffset = route.halfWidth + 4.6;
        const side = route.surface === 'mountainGravel' ? 1 : -1;
        const ux = p.x + nx * poleOffset * side;
        const uz = p.z + nz * poleOffset * side;
        if (
          !isInLakeMalawiBasin(ux, uz) &&
          !isOnMountainRoad(ux, uz, route.halfWidth + 2.4) &&
          getRoadSurfaceAt(ux, uz) === 'gravel'
        ) {
          utilityPoles.push({ x: ux, y: groundHeightAt(ux, uz), z: uz, yaw });
        }
      }
    }
  }

  // Instanced guardrail posts & horizontal W-beams
  if (guardrailPosts.length > 0) {
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x9aa3ad,
      roughness: 0.58,
      metalness: 0.48,
    });
    const postInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.92, 0.18),
      postMat,
      guardrailPosts.length,
    );
    const dummy = new THREE.Object3D();
    guardrailPosts.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 0.42, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    group.add(postInst);
  }

  if (guardrailRails.length > 0) {
    const railMat = new THREE.MeshStandardMaterial({
      color: 0xc2c8d0,
      roughness: 0.45,
      metalness: 0.62,
    });
    const railInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.14, 0.24, 1.0),
      railMat,
      guardrailRails.length,
    );
    const dummy = new THREE.Object3D();
    guardrailRails.forEach((r, idx) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.order = 'YXZ';
      dummy.rotation.set(-r.pitch, r.yaw, 0);
      dummy.scale.set(1, 1, r.len);
      dummy.updateMatrix();
      railInst.setMatrixAt(idx, dummy.matrix);
    });
    railInst.instanceMatrix.needsUpdate = true;
    railInst.computeBoundingSphere();
    group.add(railInst);
  }

  if (utilityPoles.length > 0) {
    const poleMat = new THREE.MeshStandardMaterial({
      color: 0x6b5038,
      roughness: 0.94,
    });
    const crossArmMat = new THREE.MeshStandardMaterial({
      color: 0x54402d,
      roughness: 0.9,
    });
    const poleInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.11, 0.16, 7.6, 6),
      poleMat,
      utilityPoles.length,
    );
    const armInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.6, 0.12, 0.12),
      crossArmMat,
      utilityPoles.length,
    );
    const dummy = new THREE.Object3D();
    utilityPoles.forEach((p, idx) => {
      dummy.position.set(p.x, p.y + 3.6, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(p.x, p.y + 6.9, p.z);
      dummy.updateMatrix();
      armInst.setMatrixAt(idx, dummy.matrix);
    });
    poleInst.instanceMatrix.needsUpdate = true;
    armInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    armInst.computeBoundingSphere();
    group.add(poleInst, armInst);
  }

  // Granite boulders & crags scattered across Dedza, Mulanje, Chikangawa & Cape Maclear slopes
  const rand = seededRand(206307);
  const boulders: Array<{
    x: number;
    y: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    yaw: number;
    tilt: number;
    tone: number;
  }> = [];
  for (let i = 0; i < 650; i++) {
    const px = -1085 + rand() * 2170;
    const pz = -1290 + rand() * 2380;
    // Skip central city flat basin
    if (px > -575 && px < 595 && pz > -815 && pz < 745) continue;
    if (isInLakeMalawiBasin(px, pz)) continue;
    if (isOnMountainRoad(px, pz, 9.5)) continue;
    if (getRoadSurfaceAt(px, pz) !== 'gravel') continue;
    const py = groundHeightAt(px, pz);
    if (py < 4.5) continue;
    const baseScale = 1.4 + rand() * 3.8;
    boulders.push({
      x: px,
      y: py + baseScale * 0.25,
      z: pz,
      sx: baseScale * (0.85 + rand() * 0.55),
      sy: baseScale * (0.55 + rand() * 0.45),
      sz: baseScale * (0.85 + rand() * 0.55),
      yaw: rand() * Math.PI * 2,
      tilt: (rand() - 0.5) * 0.4,
      tone: Math.floor(rand() * 3),
    });
  }

  if (boulders.length > 0) {
    const boulderMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.04,
    });
    const boulderInst = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(1.0, 0),
      boulderMat,
      boulders.length,
    );
    const palette = [0x7e838c, 0x8f8a80, 0x6a717a];
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    boulders.forEach((b, idx) => {
      dummy.position.set(b.x, b.y, b.z);
      dummy.rotation.set(b.tilt, b.yaw, b.tilt * 0.5);
      dummy.scale.set(b.sx, b.sy, b.sz);
      dummy.updateMatrix();
      boulderInst.setMatrixAt(idx, dummy.matrix);
      col.setHex(palette[b.tone]);
      boulderInst.setColorAt(idx, col);
    });
    boulderInst.instanceMatrix.needsUpdate = true;
    if (boulderInst.instanceColor) boulderInst.instanceColor.needsUpdate = true;
    boulderInst.computeBoundingSphere();
    boulderInst.castShadow = true;
    boulderInst.receiveShadow = true;
    group.add(boulderInst);
  }

  // Rustic brick hillside cottages (inspired by Attachment #2's brick mountain-side homesteads)
  const cottageSpots: Array<{ x: number; z: number; yaw: number }> = [
    { x: -790, z: 75, yaw: 0.4 },
    { x: -895, z: -155, yaw: 1.1 },
    { x: -735, z: -385, yaw: -0.6 },
    { x: -820, z: -690, yaw: 0.8 },
    { x: -695, z: 685, yaw: 0.55 },
    { x: -855, z: 810, yaw: -0.35 },
    { x: -455, z: 950, yaw: 0.15 },
    { x: -120, z: 915, yaw: -0.25 },
    { x: 185, z: 895, yaw: 0.42 },
    { x: 435, z: 825, yaw: -0.5 },
    { x: -165, z: -975, yaw: 0.3 },
    { x: -465, z: -1080, yaw: -0.45 },
    { x: -820, z: -965, yaw: 0.9 },
    { x: 385, z: -990, yaw: -0.4 },
    { x: 645, z: -1020, yaw: 0.25 },
    { x: 760, z: 145, yaw: 1.3 },
    { x: 765, z: -95, yaw: 1.5 },
    { x: 790, z: -520, yaw: -1.1 },
  ];

  const validCottages = cottageSpots.filter(
    (c) =>
      !isInLakeMalawiBasin(c.x, c.z) &&
      !isOnMountainRoad(c.x, c.z, 13.5) &&
      getRoadSurfaceAt(c.x, c.z) === 'gravel',
  );

  if (validCottages.length > 0) {
    const brickMat = new THREE.MeshStandardMaterial({
      color: 0xba6b49,
      map: textures.brickFacade,
      bumpMap: textures.brickBump,
      bumpScale: 0.08,
      roughness: 0.9,
    });
    const roofMat = new THREE.MeshStandardMaterial({
      color: 0x5c6870,
      map: textures.corrugatedRoof,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.1,
      roughness: 0.72,
      metalness: 0.28,
    });

    const bodyInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(6.8, 4.4, 5.2),
      brickMat,
      validCottages.length,
    );
    const roofInst = new THREE.InstancedMesh(
      new THREE.ConeGeometry(4.9, 1.85, 4),
      roofMat,
      validCottages.length,
    );

    const dummy = new THREE.Object3D();
    validCottages.forEach((c, idx) => {
      const y = groundHeightAt(c.x, c.z);
      // Sink base by -1.2m so cottages sit naturally anchored into sloped hillsides
      dummy.position.set(c.x, y + 1.0, c.z);
      dummy.rotation.set(0, c.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      bodyInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(c.x, y + 4.1, c.z);
      dummy.rotation.set(0, c.yaw + Math.PI / 4, 0);
      dummy.scale.set(1.08, 1, 0.9);
      dummy.updateMatrix();
      roofInst.setMatrixAt(idx, dummy.matrix);

      staticColliders.push({
        minX: c.x - 3.6,
        maxX: c.x + 3.6,
        minZ: c.z - 2.9,
        maxZ: c.z + 2.9,
        maxY: y + 4.6,
        label: 'mountain-hillside-cottage',
      });
    });

    bodyInst.instanceMatrix.needsUpdate = true;
    roofInst.instanceMatrix.needsUpdate = true;
    bodyInst.computeBoundingSphere();
    roofInst.computeBoundingSphere();
    bodyInst.castShadow = true;
    bodyInst.receiveShadow = true;
    roofInst.castShadow = true;
    group.add(bodyInst, roofInst);
  }

  // Pass trailhead directional marker portals (placed strictly off-shoulder at route entrances)
  const portalMat = new THREE.MeshStandardMaterial({
    color: 0x165b3d,
    roughness: 0.55,
    metalness: 0.2,
  });
  const portalPostMat = new THREE.MeshStandardMaterial({
    color: 0xb6bec8,
    roughness: 0.5,
    metalness: 0.55,
  });
  const portalSpots = [
    { x: -622, z: 175, yaw: 0.1 },
    { x: -620, z: 558, yaw: -0.5 },
    { x: -25, z: -862, yaw: 0.4 },
    { x: 655, z: 248, yaw: 0.25 },
  ];
  for (const ps of portalSpots) {
    if (isOnMountainRoad(ps.x, ps.z, 8.2)) continue;
    const py = groundHeightAt(ps.x, ps.z);
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.4, 0.18), portalMat);
    board.position.set(ps.x, py + 3.1, ps.z);
    board.rotation.y = ps.yaw;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.3, 6), portalPostMat);
    post.position.set(ps.x, py + 1.65, ps.z);
    group.add(board, post);
  }

  return {
    roadCount: MOUNTAIN_POLYLINES.length,
    guardrailPostCount: guardrailPosts.length,
    boulderCount: boulders.length,
    cottageCount: validCottages.length,
    poleCount: utilityPoles.length,
  };
}
