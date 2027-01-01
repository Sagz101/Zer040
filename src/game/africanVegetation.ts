import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { StaticCollider } from './collisionPhysics';
import {
  EXTENDED_WORLD_BOUNDS,
  isInLakeMalawiBasin,
  isOnMountainRoad,
} from './mountainRoads';
import { isPointInsideAnyTunnel } from './mountainTunnels';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake } from './proceduralCity';
import { lilongweRiverZ, lingadziStreamZ, railwayTrackX } from './cityNetwork';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';

export interface AfricanVegetationStats {
  acaciaCount: number;
  miomboCount: number;
  cedarCount: number;
  baobabCount: number;
  palmCount: number;
  shrubCount: number;
  grassCount: number;
  aloeCount: number;
  totalInstances: number;
  drawCalls: number;
}

export interface VegetationPlacement {
  x: number;
  y: number;
  z: number;
  kind: 'acacia' | 'miombo' | 'cedar' | 'baobab' | 'palm' | 'shrub' | 'grass' | 'aloe';
  scale: number;
  yaw: number;
  tone: number;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Normalizes a BufferGeometry so mergeGeometries never fails on mismatched attributes/index. */
function normGeo(raw: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = raw.index ? raw.toNonIndexed() : raw.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (g.attributes.color) g.deleteAttribute('color');
  raw.dispose();
  return g;
}

function safeMerge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(normGeo);
  const merged = mergeGeometries(normalized, false);
  for (const p of normalized) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge procedural African vegetation geometry');
  }
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

// ---------------------------------------------------------------------------
// Authentic Multi-Part Procedural African Flora Geometries (Bottom-Center Y=0)
// ---------------------------------------------------------------------------

/** Iconic savanna Umbrella Acacia (Vachellia tortilis) trunk + forked limbs. */
function createAcaciaTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Gently leaning primary bole
  const main = new THREE.CylinderGeometry(0.18, 0.34, 4.1, 7);
  main.translate(0.12, 1.95, 0);
  main.rotateZ(-0.07);
  parts.push(main);

  // Root flare buttresses
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const root = new THREE.CylinderGeometry(0.12, 0.24, 1.0, 5);
    root.rotateZ(0.45);
    root.rotateY(a);
    root.translate(Math.cos(a) * 0.22, 0.25, Math.sin(a) * 0.22);
    parts.push(root);
  }

  // 4 wide spreading V-shaped upper branches holding the flat umbrella crown
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.35;
    const limb = new THREE.CylinderGeometry(0.08, 0.16, 2.75, 5);
    limb.translate(0, 1.32, 0);
    limb.rotateZ(0.68);
    limb.rotateY(a);
    limb.translate(0.14, 3.35, 0);
    parts.push(limb);
  }
  return safeMerge(parts);
}

/** Wide flat layered Umbrella Acacia canopy plates. */
function createAcaciaCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pads: Array<[number, number, number, number, number, number]> = [
    [0.0, 5.45, 0.0, 3.85, 0.52, 3.45],
    [1.65, 5.2, 0.95, 2.35, 0.44, 2.05],
    [-1.75, 5.18, 0.72, 2.4, 0.42, 2.15],
    [0.45, 5.15, -1.7, 2.45, 0.44, 2.0],
    [-0.85, 5.25, -1.35, 1.95, 0.42, 1.75],
    [0.2, 5.82, 0.15, 2.3, 0.36, 2.05],
  ];
  for (const [x, y, z, sx, sy, sz] of pads) {
    const disc = new THREE.IcosahedronGeometry(1.0, 1);
    disc.scale(sx, sy, sz);
    disc.translate(x, y, z);
    parts.push(disc);
  }
  return safeMerge(parts);
}

/** Malawian Miombo / Msasa (Brachystegia) forked trunk. */
function createMiomboTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bole = new THREE.CylinderGeometry(0.22, 0.38, 3.7, 7);
  bole.translate(0, 1.75, 0);
  parts.push(bole);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.18;
    const fork = new THREE.CylinderGeometry(0.11, 0.19, 2.55, 6);
    fork.translate(0, 1.25, 0);
    fork.rotateZ(0.5 + (i % 2) * 0.14);
    fork.rotateY(a);
    fork.translate(0, 2.85, 0);
    parts.push(fork);
  }
  return safeMerge(parts);
}

/** Broad spreading multi-crown Miombo / Msasa canopy (captures olive/russet/emerald flush). */
function createMiomboCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lobes: Array<[number, number, number, number, number, number]> = [
    [0.0, 5.45, 0.0, 2.6, 1.05, 2.35],
    [1.45, 4.95, 0.85, 2.05, 0.92, 1.85],
    [-1.4, 5.0, 0.65, 2.0, 0.88, 1.9],
    [-0.25, 5.1, -1.45, 2.1, 0.95, 1.8],
  ];
  for (const [x, y, z, sx, sy, sz] of lobes) {
    const blob = new THREE.IcosahedronGeometry(1.0, 1);
    blob.scale(sx, sy, sz);
    blob.translate(x, y, z);
    parts.push(blob);
  }
  return safeMerge(parts);
}

/** Iconic Mulanje Cedar (Widdringtonia whytei) tall reddish-brown highland trunk. */
function createCedarTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bole = new THREE.CylinderGeometry(0.17, 0.42, 8.6, 7);
  bole.translate(0, 4.2, 0);
  parts.push(bole);
  // Subtle high lateral limbs supporting upper flat cedar boughs
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const branch = new THREE.CylinderGeometry(0.07, 0.13, 2.2, 5);
    branch.translate(0, 1.05, 0);
    branch.rotateZ(0.75);
    branch.rotateY(a);
    branch.translate(0, 5.8 + (i % 2) * 0.8, 0);
    parts.push(branch);
  }
  return safeMerge(parts);
}

/** Tiered horizontal evergreen bough plates (authentic flat-topped Mulanje cedar, NOT a single cone). */
function createCedarCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const tiers: Array<[number, number, number, number, number, number]> = [
    [0.0, 4.4, 0.0, 2.85, 0.72, 2.75],
    [0.32, 6.0, -0.22, 2.45, 0.68, 2.3],
    [-0.28, 7.45, 0.25, 1.95, 0.62, 1.9],
    [0.05, 8.75, 0.0, 1.5, 0.56, 1.42],
    [1.35, 5.35, 0.75, 1.55, 0.48, 1.4],
    [-1.25, 6.75, -0.65, 1.4, 0.48, 1.35],
  ];
  for (const [x, y, z, sx, sy, sz] of tiers) {
    const pad = new THREE.DodecahedronGeometry(1.0, 1);
    pad.scale(sx, sy, sz);
    pad.translate(x, y, z);
    parts.push(pad);
  }
  return safeMerge(parts);
}

/** Monumental African Baobab (Adansonia digitata) swollen fluted trunk + stubby gnarled limbs. */
function createBaobabTrunkGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const lathePts = [
    new THREE.Vector2(1.95, 0.0),
    new THREE.Vector2(1.75, 1.2),
    new THREE.Vector2(1.62, 3.0),
    new THREE.Vector2(1.42, 4.6),
    new THREE.Vector2(1.12, 5.8),
    new THREE.Vector2(0.82, 6.5),
  ];
  const trunk = new THREE.LatheGeometry(lathePts, 9);
  parts.push(trunk);

  // Radiating thick stubby crown branches ("upside-down tree" silhouette)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    const arm = new THREE.CylinderGeometry(0.22, 0.52, 3.2, 6);
    arm.translate(0, 1.45, 0);
    arm.rotateZ(0.76 + (i % 2) * 0.16);
    arm.rotateY(a);
    arm.translate(0, 5.7, 0);
    parts.push(arm);
  }
  return safeMerge(parts);
}

/** Sparse broad airy Baobab foliage puffs perched on stubby branch tips. */
function createBaobabCanopyGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    const r = 2.6 + (i % 2) * 0.65;
    const puff = new THREE.IcosahedronGeometry(1.0, 1);
    puff.scale(1.85, 0.68, 1.65);
    puff.translate(Math.cos(a) * r, 7.6 + (i % 2) * 0.45, Math.sin(a) * r);
    parts.push(puff);
  }
  const cap = new THREE.IcosahedronGeometry(1.0, 1);
  cap.scale(2.15, 0.72, 2.0);
  cap.translate(0, 8.2, 0);
  parts.push(cap);
  return safeMerge(parts);
}

/** Gently curving Lake Malawi coastal palm trunk. */
function createPalmTrunkGeo(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.28, 2.4, 0.1),
    new THREE.Vector3(0.75, 4.9, 0.2),
    new THREE.Vector3(1.15, 7.1, 0.25),
  ]);
  const geo = new THREE.TubeGeometry(curve, 8, 0.22, 6, false);
  // Taper top slightly
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.min(1, Math.max(0, y / 7.2));
    const scale = 1.15 - t * 0.42;
    const cx = 1.15 * Math.pow(t, 1.25);
    const cz = 0.25 * Math.pow(t, 1.25);
    pos.setX(i, cx + (pos.getX(i) - cx) * scale);
    pos.setZ(i, cz + (pos.getZ(i) - cz) * scale);
  }
  geo.computeVertexNormals();
  return geo;
}

/** Radiating arched palm frond crown anchored atop the curved trunk tip. */
function createPalmCrownGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const droop = i % 2 === 0 ? 0.58 : 0.32;
    const blade = new THREE.BoxGeometry(0.68, 0.08, 3.25);
    blade.translate(0, 0, 1.55);
    blade.rotateX(droop);
    blade.rotateY(a);
    blade.translate(1.15, 7.05, 0.25);
    parts.push(blade);
  }
  const heart = new THREE.IcosahedronGeometry(0.5, 0);
  heart.translate(1.15, 7.0, 0.25);
  parts.push(heart);
  return safeMerge(parts);
}

/** Low multi-lobed African highland/savanna scrub bush. */
function createScrubBushGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const blobs: Array<[number, number, number, number, number, number]> = [
    [0, 0.52, 0, 1.05, 0.62, 0.98],
    [0.65, 0.42, 0.35, 0.72, 0.48, 0.68],
    [-0.58, 0.38, -0.4, 0.68, 0.46, 0.65],
  ];
  for (const [x, y, z, sx, sy, sz] of blobs) {
    const b = new THREE.IcosahedronGeometry(1.0, 0);
    b.scale(sx, sy, sz);
    b.translate(x, y, z);
    parts.push(b);
  }
  return safeMerge(parts);
}

/** Crossed curved savanna elephant grass tussock cluster. */
function createGrassTuftGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const blade = new THREE.ConeGeometry(0.18, 1.25 + (i % 2) * 0.35, 3);
    blade.scale(1.0, 1.0, 0.25);
    blade.translate(0, 0.58, 0);
    blade.rotateX(0.32 + (i % 3) * 0.14);
    blade.rotateY(a);
    parts.push(blade);
  }
  return safeMerge(parts);
}

/** Spiky highland rock Aloe / Agave rosette with central flower spike. */
function createAloeGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const leaf = new THREE.ConeGeometry(0.18, 1.15, 4);
    leaf.scale(1.0, 1.0, 0.4);
    leaf.translate(0, 0.52, 0);
    leaf.rotateX(0.75 + (i % 2) * 0.2);
    leaf.rotateY(a);
    parts.push(leaf);
  }
  // Inner upright leaves
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    const leaf = new THREE.ConeGeometry(0.14, 0.95, 4);
    leaf.scale(1.0, 1.0, 0.38);
    leaf.translate(0, 0.44, 0);
    leaf.rotateX(0.35);
    leaf.rotateY(a);
    parts.push(leaf);
  }
  return safeMerge(parts);
}

// ---------------------------------------------------------------------------
// Instanced Builder
// ---------------------------------------------------------------------------

function makeInstanced(
  name: string,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  items: VegetationPlacement[],
  palette: number[],
  castShadow: boolean,
  receiveShadow: boolean,
  sinkM = 0.28,
): THREE.InstancedMesh {
  const inst = new THREE.InstancedMesh(geo, mat, items.length);
  inst.name = name;
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    dummy.position.set(it.x, it.y - sinkM * it.scale, it.z);
    dummy.rotation.set(0, it.yaw, 0);
    dummy.scale.setScalar(it.scale);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);

    if (palette.length > 0) {
      color.setHex(palette[it.tone % palette.length]);
      inst.setColorAt(i, color);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  inst.computeBoundingSphere();
  inst.castShadow = castShadow;
  inst.receiveShadow = receiveShadow;
  return inst;
}

/**
 * Generates dense, road-safe, biome-stratified African tree cover and vegetation across
 * Dedza, Mulanje, Chikangawa, Cape Maclear, rural savanna outskirts, and hillside verges.
 * Uses only ~14 InstancedMesh draw calls for thousands of grounded flora instances.
 */
export function addAfricanVegetationAndMountainForest(
  parent: THREE.Group,
  staticColliders: readonly StaticCollider[] = [],
  seed = 206340,
): { group: THREE.Group; stats: AfricanVegetationStats; placements: VegetationPlacement[] } {
  const group = new THREE.Group();
  group.name = 'african-mountain-and-savanna-vegetation';

  // Spatial hash for fast static building/structure exclusion
  const cellSize = 32;
  const buckets = new Map<string, StaticCollider[]>();
  for (const c of staticColliders) {
    for (let ix = Math.floor(c.minX / cellSize); ix <= Math.floor(c.maxX / cellSize); ix++) {
      for (let iz = Math.floor(c.minZ / cellSize); iz <= Math.floor(c.maxZ / cellSize); iz++) {
        const key = `${ix}:${iz}`;
        const list = buckets.get(key);
        if (list) list.push(c);
        else buckets.set(key, [c]);
      }
    }
  }

  const hitsCollider = (x: number, z: number, r: number): boolean => {
    const ix = Math.floor(x / cellSize);
    const iz = Math.floor(z / cellSize);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = buckets.get(`${ix + dx}:${iz + dz}`);
        if (!list) continue;
        for (const c of list) {
          if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) return true;
        }
      }
    }
    return false;
  };

  const isSafeSpot = (x: number, z: number, roadPadM: number, checkAirfield: boolean): boolean => {
    if (isInLakeMalawiBasin(x, z)) return false;
    if (getRoadSurfaceAt(x, z) !== 'gravel') return false;
    if (isOnProceduralRoad(x, z, roadPadM)) return false;
    if (isOnMountainRoad(x, z, roadPadM + 1.5)) return false;
    if (isPointInsideAnyTunnel(x, z, 28)) return false;
    if (Math.abs(x - railwayTrackX(z)) < 14) return false;
    if (x >= -190 && x <= 170 && Math.abs(z - lilongweRiverZ(x)) < 15) return false;
    if (x >= 40 && x <= 170 && Math.abs(z - lingadziStreamZ(x)) < 13) return false;
    // Keep all runways & approach zones strictly clear
    if (Math.abs(x) < 110 && z <= -320 && z >= -660) return false;
    if (x >= 40 && x <= 175 && z >= -315 && z <= -70) return false;
    if (x >= -205 && x <= -100 && z >= -255 && z <= 30) return false;
    if (checkAirfield && !isOutsideAirfieldsAndLake(x, z, 16)) return false;
    return !hitsCollider(x, z, 3.6);
  };

  const rand = seededRand(seed);
  const acacias: VegetationPlacement[] = [];
  const miombos: VegetationPlacement[] = [];
  const cedars: VegetationPlacement[] = [];
  const baobabs: VegetationPlacement[] = [];
  const palms: VegetationPlacement[] = [];
  const shrubs: VegetationPlacement[] = [];
  const grasses: VegetationPlacement[] = [];
  const aloes: VegetationPlacement[] = [];

  // 1. Dense Highland Forest & Valley Biome Sweep across entire map bounds
  const minX = EXTENDED_WORLD_BOUNDS.minX + 180; // -1270
  const maxX = EXTENDED_WORLD_BOUNDS.maxX - 180; // +1270
  const minZ = EXTENDED_WORLD_BOUNDS.minZ + 220; // -1430
  const maxZ = EXTENDED_WORLD_BOUNDS.maxZ - 200; // +1250

  for (let gx = minX; gx <= maxX; gx += 42) {
    for (let gz = minZ; gz <= maxZ; gz += 42) {
      const inCityCore = gx > -530 && gx < 530 && gz > -760 && gz < 690;
      const px = gx + (rand() - 0.5) * 32;
      const pz = gz + (rand() - 0.5) * 32;
      const y = groundHeightAt(px, pz);
      if (y < 0.25) continue;

      // Higher density on mountains & foothills, curated green accents on city outskirts
      const chance = inCityCore ? 0.14 : y > 10 ? 0.62 : 0.42;
      if (rand() > chance) continue;
      if (!isSafeSpot(px, pz, inCityCore ? 10.5 : 9.5, inCityCore)) continue;

      const isCoastal = px > 650 && pz > -890 && pz < 260;

      if (isCoastal) {
        if (y < 18 && rand() < 0.58) {
          palms.push({ x: px, y, z: pz, kind: 'palm', scale: 0.85 + rand() * 0.55, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 3) });
        } else {
          acacias.push({ x: px, y, z: pz, kind: 'acacia', scale: 0.9 + rand() * 0.55, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
        }
      } else if (y >= 32) {
        // High Mulanje / Dedza / Chikangawa montane belt: Cedars + hardy Miombo
        if (rand() < 0.58) {
          cedars.push({ x: px, y, z: pz, kind: 'cedar', scale: 0.92 + rand() * 0.95, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
        } else {
          miombos.push({ x: px, y, z: pz, kind: 'miombo', scale: 0.85 + rand() * 0.72, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 5) });
        }
        // Understory alpine shrub & rock aloe
        if (rand() < 0.62) {
          const sx = px + (rand() - 0.5) * 9;
          const sz = pz + (rand() - 0.5) * 9;
          if (isSafeSpot(sx, sz, 9.0, false)) {
            shrubs.push({ x: sx, y: groundHeightAt(sx, sz), z: sz, kind: 'shrub', scale: 0.8 + rand() * 0.9, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
          }
        }
        if (rand() < 0.34) {
          const ax = px + (rand() - 0.5) * 11;
          const az = pz + (rand() - 0.5) * 11;
          if (isSafeSpot(ax, az, 8.8, false)) {
            aloes.push({ x: ax, y: groundHeightAt(ax, az), z: az, kind: 'aloe', scale: 0.85 + rand() * 0.8, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 3) });
          }
        }
      } else if (y >= 7) {
        // Mid-elevation Miombo woodland & sunny savanna acacias
        const r = rand();
        if (r < 0.56) {
          miombos.push({ x: px, y, z: pz, kind: 'miombo', scale: 0.9 + rand() * 0.85, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 5) });
        } else if (r < 0.88) {
          acacias.push({ x: px, y, z: pz, kind: 'acacia', scale: 0.92 + rand() * 0.65, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
        } else {
          cedars.push({ x: px, y, z: pz, kind: 'cedar', scale: 0.88 + rand() * 0.65, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
        }
        if (rand() < 0.55) {
          const sx = px + (rand() - 0.5) * 10;
          const sz = pz + (rand() - 0.5) * 10;
          if (isSafeSpot(sx, sz, 9.0, false)) {
            shrubs.push({ x: sx, y: groundHeightAt(sx, sz), z: sz, kind: 'shrub', scale: 0.78 + rand() * 0.85, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
          }
        }
      } else {
        // Lowland savanna / rural outskirts: Umbrella Acacia, Miombo, rare majestic Baobab
        const r = rand();
        if (!inCityCore && r < 0.065) {
          baobabs.push({ x: px, y, z: pz, kind: 'baobab', scale: 0.88 + rand() * 0.55, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 3) });
        } else if (r < 0.56) {
          acacias.push({ x: px, y, z: pz, kind: 'acacia', scale: 0.86 + rand() * 0.62, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 4) });
        } else {
          miombos.push({ x: px, y, z: pz, kind: 'miombo', scale: 0.84 + rand() * 0.68, yaw: rand() * Math.PI * 2, tone: Math.floor(rand() * 5) });
        }
      }

      // Grounding elephant-grass tussocks clustering naturally near trees and foothills
      const grassRolls = !inCityCore ? 2 : 1;
      for (let g = 0; g < grassRolls; g++) {
        if (rand() > (y > 4 ? 0.68 : 0.45)) continue;
        const fx = px + (rand() - 0.5) * 16;
        const fz = pz + (rand() - 0.5) * 16;
        if (!isSafeSpot(fx, fz, 8.2, inCityCore)) continue;
        grasses.push({
          x: fx,
          y: groundHeightAt(fx, fz),
          z: fz,
          kind: 'grass',
          scale: 0.85 + rand() * 1.15,
          yaw: rand() * Math.PI * 2,
          tone: Math.floor(rand() * 4),
        });
      }
    }
  }

  // 2. Hand-curated Iconic Baobab Landmarks along scenic valleys & rift plains (strictly off road)
  const curatedBaobabs: Array<[number, number, number]> = [
    [-695, 290, 1.18],
    [-675, -180, 1.25],
    [-490, -840, 1.12],
    [390, -900, 1.2],
    [715, 290, 1.15],
    [520, 620, 1.1],
    [-580, 720, 1.22],
    [160, 810, 1.08],
    [-250, -920, 1.16],
    [615, -830, 1.14],
  ];
  for (const [bx, bz, sc] of curatedBaobabs) {
    if (isSafeSpot(bx, bz, 12.0, false)) {
      baobabs.push({
        x: bx,
        y: groundHeightAt(bx, bz),
        z: bz,
        kind: 'baobab',
        scale: sc,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 3),
      });
    }
  }

  // 3. Dedicated Mountain-Pass Roadside Scrub & Grass Framing (tucked safely off shoulders!)
  for (let i = 0; i < 480; i++) {
    const px = -1120 + rand() * 2240;
    const pz = -1320 + rand() * 2380;
    if (px > -560 && px < 580 && pz > -790 && pz < 710) continue;
    const py = groundHeightAt(px, pz);
    if (py < 3.0) continue;
    if (!isSafeSpot(px, pz, 9.2, false)) continue;
    if (rand() < 0.45) {
      shrubs.push({
        x: px,
        y: py,
        z: pz,
        kind: 'shrub',
        scale: 0.72 + rand() * 0.9,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 4),
      });
    } else if (rand() < 0.8) {
      grasses.push({
        x: px,
        y: py,
        z: pz,
        kind: 'grass',
        scale: 0.9 + rand() * 1.1,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 4),
      });
    } else {
      aloes.push({
        x: px,
        y: py,
        z: pz,
        kind: 'aloe',
        scale: 0.85 + rand() * 0.85,
        yaw: rand() * Math.PI * 2,
        tone: Math.floor(rand() * 3),
      });
    }
  }

  // Materials (matte organic bark & sunlit natural African foliage tints)
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4736, roughness: 0.96, metalness: 0.02 });
  const cedarBarkMat = new THREE.MeshStandardMaterial({ color: 0x6b422e, roughness: 0.95, metalness: 0.02 });
  const baobabBarkMat = new THREE.MeshStandardMaterial({ color: 0x807064, roughness: 0.92, metalness: 0.03 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.91, metalness: 0.01 });
  const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88, side: THREE.DoubleSide });

  const acaciaPalette = [0x5d7d43, 0x6c8848, 0x4d6f3f, 0x7b9150];
  // Signature Malawian Msasa / Miombo flush: olive, deep green, sunlit sage, copper-ochre, russet
  const miomboPalette = [0x4c7442, 0x5d8246, 0x75884a, 0x99703a, 0x8c5a37];
  const cedarPalette = [0x2f533c, 0x396244, 0x2a4a38, 0x436a4a];
  const baobabPalette = [0x5d7e45, 0x6e8c4c, 0x4f7141];
  const palmPalette = [0x3e7a43, 0x4d8a4b, 0x35693d];
  const shrubPalette = [0x557342, 0x6b7f48, 0x4a663c, 0x82844c];
  const grassPalette = [0x9f934d, 0x878d4b, 0xb3a15c, 0x6e7e46];
  const aloePalette = [0x4d7e6b, 0x5c8b70, 0x6a9060];

  let drawCalls = 0;

  if (acacias.length > 0) {
    group.add(
      makeInstanced('african-acacia-trunks', createAcaciaTrunkGeo(), barkMat, acacias, [], true, true, 0.35),
      makeInstanced('african-acacia-canopies', createAcaciaCanopyGeo(), foliageMat, acacias, acaciaPalette, true, true, 0.35),
    );
    drawCalls += 2;
  }

  if (miombos.length > 0) {
    group.add(
      makeInstanced('african-miombo-trunks', createMiomboTrunkGeo(), barkMat, miombos, [], true, true, 0.35),
      makeInstanced('african-miombo-canopies', createMiomboCanopyGeo(), foliageMat, miombos, miomboPalette, true, true, 0.35),
    );
    drawCalls += 2;
  }

  if (cedars.length > 0) {
    group.add(
      makeInstanced('mulanje-cedar-trunks', createCedarTrunkGeo(), cedarBarkMat, cedars, [], true, true, 0.45),
      makeInstanced('mulanje-cedar-canopies', createCedarCanopyGeo(), foliageMat, cedars, cedarPalette, true, true, 0.45),
    );
    drawCalls += 2;
  }

  if (baobabs.length > 0) {
    group.add(
      makeInstanced('african-baobab-trunks', createBaobabTrunkGeo(), baobabBarkMat, baobabs, [], true, true, 0.55),
      makeInstanced('african-baobab-canopies', createBaobabCanopyGeo(), foliageMat, baobabs, baobabPalette, true, true, 0.55),
    );
    drawCalls += 2;
  }

  if (palms.length > 0) {
    group.add(
      makeInstanced('african-coastal-palm-trunks', createPalmTrunkGeo(), baobabBarkMat, palms, [], true, true, 0.35),
      makeInstanced('african-coastal-palm-crowns', createPalmCrownGeo(), foliageMat, palms, palmPalette, true, true, 0.35),
    );
    drawCalls += 2;
  }

  if (shrubs.length > 0) {
    group.add(
      makeInstanced('african-highland-shrubs', createScrubBushGeo(), foliageMat, shrubs, shrubPalette, false, true, 0.22),
    );
    drawCalls += 1;
  }

  if (grasses.length > 0) {
    group.add(
      makeInstanced('african-elephant-grass', createGrassTuftGeo(), grassMat, grasses, grassPalette, false, true, 0.12),
    );
    drawCalls += 1;
  }

  if (aloes.length > 0) {
    group.add(
      makeInstanced('african-rock-aloes', createAloeGeo(), foliageMat, aloes, aloePalette, false, true, 0.12),
    );
    drawCalls += 1;
  }

  parent.add(group);

  const placements = [
    ...acacias,
    ...miombos,
    ...cedars,
    ...baobabs,
    ...palms,
    ...shrubs,
    ...grasses,
    ...aloes,
  ];

  const stats: AfricanVegetationStats = {
    acaciaCount: acacias.length,
    miomboCount: miombos.length,
    cedarCount: cedars.length,
    baobabCount: baobabs.length,
    palmCount: palms.length,
    shrubCount: shrubs.length,
    grassCount: grasses.length,
    aloeCount: aloes.length,
    totalInstances: placements.length,
    drawCalls,
  };

  return { group, stats, placements };
}
