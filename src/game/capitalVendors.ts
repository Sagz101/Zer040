import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { StaticCollider } from './collisionPhysics';
import { SHUTTLE_STOPS, lilongweRiverZ } from './cityNetwork';
import { getRoadSurfaceAt, groundHeightAt, roadCenterX } from './worldData';

export type VendorStallStyle = 'canopyStall' | 'umbrellaKiosk';
export type VendorTheme = 'fruit' | 'crafts' | 'textiles' | 'mixed';

export interface CapitalVendorPlacement {
  id: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  scale: number;
  style: VendorStallStyle;
  theme: VendorTheme;
  canopyColorHex: number;
  fruitCount: number;
  craftCount: number;
  potCount: number;
  fabricCount: number;
  crateCount: number;
}

export interface CapitalVendorStats {
  stallCount: number;
  canopyStallCount: number;
  umbrellaKioskCount: number;
  fruitBasketCount: number;
  craftDisplayCount: number;
  clayPotCount: number;
  fabricStackCount: number;
  crateCount: number;
  instancedMeshCount: number;
  placements: CapitalVendorPlacement[];
}

export interface CapitalVendorsHandle {
  group: THREE.Group;
  reroll: (rng?: () => number) => CapitalVendorStats;
  getStats: () => CapitalVendorStats;
}

const CANOPY_PALETTE = [
  0xd94e28, // Burnt terracotta
  0x1d4ed8, // Cobalt civic blue
  0xeab308, // Saffron gold
  0x15803d, // Emerald green
  0xb91c1c, // Deep crimson
  0x0f766e, // Lake teal
  0xc2410c, // Copper ochre
];

const WOOD_PALETTE = [0x78492a, 0x8a5634, 0x6b4024, 0x935f39];

const FRUIT_COLORS = [
  0xf97316, // Mango / orange
  0xeab308, // Banana / pineapple gold
  0x16a34a, // Avocado / green mango
  0xdc2626, // Tomato / red guava
  0xfacc15, // Papaya / citrus
];

const CRAFT_COLORS = [
  0x3b2618, // Ebony carving
  0x9a5b2c, // Teak carving
  0xc28e5c, // Soapstone cream
  0x7c2d12, // Painted terracotta craft
  0x475569, // Slate soapstone
];

const FABRIC_COLORS = [
  0x1e40af, // Deep indigo chitenje
  0xb91c1c, // Crimson print
  0xd97706, // Mustard ochre
  0x0d9488, // Turquoise wrap
  0x7e22ce, // Royal plum
  0x15803d, // Forest weave
];

const POT_COLORS = [0x9a3412, 0xb45309, 0x7c2d12, 0xa16207];

const LAMP_Z_LIST = [235, 193, 151, 109];

/**
 * Ensures a sidewalk/plaza spot in Capital Centre is strictly off tarmac roads,
 * clear of river/bridges, streetlamps, shuttle bays, and building colliders.
 */
export function isValidCapitalVendorSpot(
  x: number,
  z: number,
  staticColliders: ReadonlyArray<StaticCollider> = [],
): boolean {
  if (z < 110 || z > 236 || Math.abs(x) > 50) return false;

  // Must sit on pedestrian pavement/plaza surface, never on asphalt/tarmac
  if (getRoadSurfaceAt(x, z) !== 'gravel') return false;

  // Keep well clear of Triple-Lane Boulevard tarmac (halfW = 14m)
  const rcx = roadCenterX(z);
  if (Math.abs(x - rcx) < 16.4) return false;

  // Keep clear of streetlamps mounted at rcx +/- 14.5 at 42m intervals
  for (const lz of LAMP_Z_LIST) {
    if (Math.hypot(Math.abs(x - rcx) - 14.5, z - lz) < 3.4) return false;
  }

  // Keep clear of Civic-Eastbank Link (z = 145) and Lilongwe River bank
  if (Math.abs(z - 145) < 10.5) return false;
  if (Math.abs(z - lilongweRiverZ(x)) < 11.0) return false;

  // Keep clear of Shuttle Bays
  for (const stop of SHUTTLE_STOPS) {
    if (Math.hypot(x - stop.x, z - stop.z) < 6.4) return false;
  }

  // Keep clear of all Capital buildings (Civic Tower, Offices, Market Annex)
  const margin = 2.6;
  for (let i = 0; i < staticColliders.length; i++) {
    const c = staticColliders[i];
    if (
      x >= c.minX - margin &&
      x <= c.maxX + margin &&
      z >= c.minZ - margin &&
      z <= c.maxZ + margin
    ) {
      return false;
    }
  }

  // Keep clear of hardcoded Capital building footprints even when staticColliders isn't passed
  if (x >= -56 && x <= -32 && z >= 198 && z <= 222) return false; // Civic Tower
  if (x >= 24 && x <= 44 && z >= 205 && z <= 223) return false; // Office E-1
  if (x >= -43 && x <= -25 && z >= 152 && z <= 172) return false; // Office W-2
  if (x >= 25 && x <= 43 && z >= 152 && z <= 172) return false; // Office E-2
  if (x >= -43 && x <= -25 && z >= 109 && z <= 127) return false; // Office W-3
  if (x >= 25 && x <= 43 && z >= 109 && z <= 127) return false; // Office E-3
  if (x >= -28 && x <= -13 && z >= 224 && z <= 236) return false; // Market House West
  if (x >= 13 && x <= 28 && z >= 224 && z <= 236) return false; // Market House East S

  const gy = groundHeightAt(x, z);
  if (gy < -0.05 || gy > 0.3) return false;

  return true;
}

interface CandidateSlot {
  id: string;
  x: number;
  z: number;
  heading: number;
  preferredStyle?: VendorStallStyle;
}

const CANDIDATE_VENDOR_SLOTS: CandidateSlot[] = [
  // Civic South & Tower West Promenade (facing boulevard east +Math.PI/2)
  { id: 'cc_w_01', x: -18.4, z: 220, heading: Math.PI / 2 },
  { id: 'cc_w_02', x: -18.6, z: 212, heading: Math.PI / 2 },
  { id: 'cc_w_03', x: -18.4, z: 204, heading: Math.PI / 2 },
  { id: 'cc_w_04', x: -18.5, z: 197, heading: Math.PI / 2 },
  { id: 'cc_w_05', x: -18.5, z: 172, heading: Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_w_06', x: -18.2, z: 158, heading: Math.PI / 2 },
  // Civic Tower Courtyard Inner Plaza (slightly inset toward tower steps)
  { id: 'cc_plaza_01', x: -30.5, z: 226, heading: Math.PI * 0.35 },
  { id: 'cc_plaza_02', x: -26.8, z: 198, heading: Math.PI * 0.42 },
  { id: 'cc_plaza_03', x: -26.5, z: 173, heading: Math.PI * 0.55, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_plaza_04', x: -26.2, z: 162, heading: Math.PI * 0.48 },
  { id: 'cc_plaza_05', x: -32.0, z: 234, heading: Math.PI * 0.15, preferredStyle: 'umbrellaKiosk' },
  // East Boulevard Commercial Sidewalk (facing boulevard west -Math.PI/2)
  { id: 'cc_e_01', x: 18.6, z: 221, heading: -Math.PI / 2 },
  { id: 'cc_e_02', x: 18.8, z: 214, heading: -Math.PI / 2 },
  { id: 'cc_e_03', x: 18.6, z: 207, heading: -Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_e_04', x: 18.4, z: 199, heading: -Math.PI / 2 },
  { id: 'cc_e_05', x: 18.6, z: 173, heading: -Math.PI / 2 },
  { id: 'cc_e_06', x: 18.4, z: 167, heading: -Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_e_07', x: 18.6, z: 160, heading: -Math.PI / 2 },
  { id: 'cc_e_08', x: 22.8, z: 201, heading: -Math.PI * 0.6 },
  { id: 'cc_e_09', x: 22.8, z: 196, heading: -Math.PI * 0.6, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_e_10', x: 23.0, z: 172, heading: -Math.PI * 0.45 },
  // North Capital Boulevard Approach (z = 112..133 along curving west plaza)
  { id: 'cc_n_01', x: roadCenterX(132) - 18.4, z: 132, heading: Math.PI / 2 },
  { id: 'cc_n_02', x: roadCenterX(125) - 18.6, z: 125, heading: Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_n_03', x: roadCenterX(118) - 18.4, z: 118, heading: Math.PI / 2 },
  { id: 'cc_n_04', x: roadCenterX(112) - 18.6, z: 112, heading: Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
  { id: 'cc_n_05', x: roadCenterX(129) - 23.8, z: 129, heading: Math.PI * 0.42 },
  { id: 'cc_n_06', x: roadCenterX(116) - 23.6, z: 116, heading: Math.PI * 0.55 },
  // Eastbank-facing sidewalk bays south of Civic Link (z = 113..133, east of roadCenterX)
  { id: 'cc_ne_01', x: roadCenterX(131) + 18.2, z: 131, heading: -Math.PI / 2, preferredStyle: 'umbrellaKiosk' },
];

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  if (!nonIdx.getAttribute('normal')) nonIdx.computeVertexNormals();
  if (!nonIdx.getAttribute('uv')) {
    const count = nonIdx.getAttribute('position').count;
    nonIdx.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return nonIdx;
}

function buildMergedParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const normalized = parts.map(normalizeForMerge);
  const merged = mergeGeometries(normalized, false);
  for (const g of normalized) g.dispose();
  for (const g of parts) g.dispose();
  if (!merged) {
    return new THREE.BoxGeometry(0.5, 0.5, 0.5);
  }
  merged.computeBoundingSphere();
  return merged;
}

function createStallFrameGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // 4 corner uprights (front shorter, rear taller for pitched canopy, grounded at y = 0)
  const postCoords: Array<[number, number, number]> = [
    [-1.42, -0.72, 2.38],
    [1.42, -0.72, 2.38],
    [-1.42, 0.72, 2.16],
    [1.42, 0.72, 2.16],
  ];
  for (const [px, pz, h] of postCoords) {
    const post = new THREE.CylinderGeometry(0.036, 0.044, h, 6);
    post.translate(px, h / 2, pz);
    parts.push(post);

    const foot = new THREE.CylinderGeometry(0.068, 0.075, 0.06, 6);
    foot.translate(px, 0.03, pz);
    parts.push(foot);
  }
  // Roof crossbars + rear lower rail
  const frontBar = new THREE.BoxGeometry(2.94, 0.055, 0.055);
  frontBar.translate(0, 2.16, 0.72);
  parts.push(frontBar);

  const rearBar = new THREE.BoxGeometry(2.94, 0.055, 0.055);
  rearBar.translate(0, 2.38, -0.72);
  parts.push(rearBar);

  for (const sx of [-1.42, 1.42]) {
    const sideBar = new THREE.BoxGeometry(0.05, 0.05, 1.54);
    sideBar.rotateX(0.15);
    sideBar.translate(sx, 2.27, 0);
    parts.push(sideBar);
  }
  return buildMergedParts(parts);
}

function createCounterTableGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Table plank deck
  const top = new THREE.BoxGeometry(2.68, 0.09, 0.92);
  top.translate(0, 0.84, 0.08);
  parts.push(top);

  // Front lip rail & lower storage shelf
  const frontLip = new THREE.BoxGeometry(2.68, 0.08, 0.05);
  frontLip.translate(0, 0.9, 0.52);
  parts.push(frontLip);

  const lowerShelf = new THREE.BoxGeometry(2.44, 0.06, 0.76);
  lowerShelf.translate(0, 0.3, 0.06);
  parts.push(lowerShelf);

  // 4 table legs grounded at y = 0
  for (const lx of [-1.22, 1.22]) {
    for (const lz of [-0.32, 0.48]) {
      const leg = new THREE.BoxGeometry(0.075, 0.82, 0.075);
      leg.translate(lx, 0.41, lz);
      parts.push(leg);
    }
  }
  return buildMergedParts(parts);
}

function createCanopyRoofGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const roof = new THREE.BoxGeometry(3.26, 0.07, 1.98);
  roof.rotateX(0.15);
  roof.translate(0, 2.32, 0.02);
  parts.push(roof);

  // Front decorative market valance drop
  const valance = new THREE.BoxGeometry(3.26, 0.24, 0.04);
  valance.translate(0, 2.08, 0.98);
  parts.push(valance);

  // Rear shade drop
  const backValance = new THREE.BoxGeometry(3.26, 0.34, 0.04);
  backValance.translate(0, 2.26, -0.94);
  parts.push(backValance);

  return buildMergedParts(parts);
}

function createUmbrellaPoleGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const base = new THREE.CylinderGeometry(0.22, 0.26, 0.14, 8);
  base.translate(0, 0.07, -0.15);
  parts.push(base);

  const pole = new THREE.CylinderGeometry(0.038, 0.045, 2.36, 7);
  pole.translate(0, 1.22, -0.15);
  parts.push(pole);

  // Compact crate-style vendor stool / display bench
  const bench = new THREE.BoxGeometry(1.55, 0.07, 0.72);
  bench.translate(0, 0.66, 0.18);
  parts.push(bench);

  for (const bx of [-0.66, 0.66]) {
    const leg = new THREE.BoxGeometry(0.12, 0.64, 0.64);
    leg.translate(bx, 0.32, 0.18);
    parts.push(leg);
  }
  return buildMergedParts(parts);
}

function createUmbrellaCanopyGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const cone = new THREE.ConeGeometry(1.42, 0.48, 8);
  cone.translate(0, 2.48, -0.04);
  parts.push(cone);

  const rim = new THREE.CylinderGeometry(1.42, 1.44, 0.14, 8, 1, true);
  rim.translate(0, 2.18, -0.04);
  parts.push(rim);

  return buildMergedParts(parts);
}

function createWovenMatGeometry(): THREE.BufferGeometry {
  const mat = new THREE.BoxGeometry(2.4, 0.035, 1.25);
  mat.translate(0, 0.018, 0);
  return buildMergedParts([mat]);
}

function createFruitBasketGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Flared woven basket via LatheGeometry (grounded at y = 0)
  const basketPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.19, 0.0),
    new THREE.Vector2(0.25, 0.14),
    new THREE.Vector2(0.28, 0.24),
    new THREE.Vector2(0.24, 0.24),
    new THREE.Vector2(0.17, 0.05),
    new THREE.Vector2(0.0, 0.05),
  ];
  const basket = new THREE.LatheGeometry(basketPts, 10);
  parts.push(basket);

  // Mounded fresh produce cluster seated inside basket
  const fruitOffsets: Array<[number, number, number, number]> = [
    [0, 0.24, 0, 0.11],
    [-0.1, 0.22, 0.07, 0.085],
    [0.11, 0.22, 0.06, 0.085],
    [-0.08, 0.22, -0.09, 0.08],
    [0.09, 0.23, -0.08, 0.085],
    [0.02, 0.31, 0.02, 0.075],
  ];
  for (const [fx, fy, fz, fr] of fruitOffsets) {
    const f = new THREE.SphereGeometry(fr, 7, 5);
    f.scale(1.05, 0.88, 1.0);
    f.translate(fx, fy, fz);
    parts.push(f);
  }
  return buildMergedParts(parts);
}

function createCraftDisplayGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  // Stepped wooden display riser
  const riserBase = new THREE.BoxGeometry(0.62, 0.08, 0.36);
  riserBase.translate(0, 0.04, 0);
  parts.push(riserBase);

  const riserStep = new THREE.BoxGeometry(0.54, 0.07, 0.16);
  riserStep.translate(0, 0.115, -0.08);
  parts.push(riserStep);

  // Carved tall figurine / wooden mask totem
  const totemBase = new THREE.CylinderGeometry(0.06, 0.075, 0.05, 7);
  totemBase.translate(-0.14, 0.175, -0.08);
  parts.push(totemBase);

  const totemBody = new THREE.CylinderGeometry(0.04, 0.055, 0.26, 7);
  totemBody.translate(-0.14, 0.32, -0.08);
  parts.push(totemBody);

  const totemHead = new THREE.SphereGeometry(0.055, 7, 6);
  totemHead.scale(0.85, 1.25, 0.9);
  totemHead.translate(-0.14, 0.48, -0.08);
  parts.push(totemHead);

  // Carved soapstone bowl / vessel
  const bowlPts = [
    new THREE.Vector2(0.0, 0.08),
    new THREE.Vector2(0.06, 0.08),
    new THREE.Vector2(0.11, 0.15),
    new THREE.Vector2(0.12, 0.22),
    new THREE.Vector2(0.095, 0.22),
    new THREE.Vector2(0.05, 0.11),
  ];
  const bowl = new THREE.LatheGeometry(bowlPts, 9);
  bowl.translate(0.14, 0, 0.05);
  parts.push(bowl);

  // Carved ceremonial mask / shield plaque leaning against riser
  const mask = new THREE.BoxGeometry(0.15, 0.24, 0.035);
  mask.rotateX(-0.26);
  mask.translate(0.02, 0.26, -0.07);
  parts.push(mask);

  return buildMergedParts(parts);
}

function createClayPotGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.12, 0.0),
    new THREE.Vector2(0.23, 0.18),
    new THREE.Vector2(0.22, 0.34),
    new THREE.Vector2(0.13, 0.46),
    new THREE.Vector2(0.17, 0.52),
    new THREE.Vector2(0.14, 0.52),
    new THREE.Vector2(0.1, 0.45),
  ];
  const pot = new THREE.LatheGeometry(pts, 10);
  return buildMergedParts([pot]);
}

function createFabricStackGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const bolt = new THREE.BoxGeometry(0.42 - i * 0.03, 0.075, 0.26 - i * 0.02);
    bolt.rotateY((i - 1) * 0.14);
    bolt.translate(0, 0.038 + i * 0.074, 0);
    parts.push(bolt);
  }
  const topRoll = new THREE.CylinderGeometry(0.055, 0.055, 0.34, 8);
  topRoll.rotateZ(Math.PI / 2);
  topRoll.rotateY(0.25);
  topRoll.translate(0, 0.27, 0);
  parts.push(topRoll);

  return buildMergedParts(parts);
}

function createProduceCrateGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const crate = new THREE.BoxGeometry(0.56, 0.34, 0.44);
  crate.translate(0, 0.17, 0);
  parts.push(crate);

  // Adjacent maize/produce sack leaning against crate
  const sack = new THREE.CapsuleGeometry(0.15, 0.22, 4, 7);
  sack.rotateZ(0.18);
  sack.translate(0.36, 0.22, 0.04);
  parts.push(sack);

  return buildMergedParts(parts);
}

export function generateCapitalVendorPlacements(
  staticColliders: ReadonlyArray<StaticCollider> = [],
  rng: () => number = Math.random,
): CapitalVendorPlacement[] {
  const placements: CapitalVendorPlacement[] = [];
  const themes: VendorTheme[] = ['fruit', 'crafts', 'textiles', 'mixed'];

  for (let i = 0; i < CANDIDATE_VENDOR_SLOTS.length; i++) {
    const slot = CANDIDATE_VENDOR_SLOTS[i];
    // Slight organic lateral & longitudinal jitter while keeping safe sidewalk clearance
    const jx = slot.x + (rng() - 0.5) * 0.85;
    const jz = slot.z + (rng() - 0.5) * 1.1;

    if (!isValidCapitalVendorSpot(jx, jz, staticColliders)) continue;

    // 82% occupancy density so sidewalk pockets feel lively and varied each run
    if (placements.length >= 16 && rng() < 0.16) continue;

    const style: VendorStallStyle =
      slot.preferredStyle ?? (rng() < 0.62 ? 'canopyStall' : 'umbrellaKiosk');
    const theme = themes[Math.floor(rng() * themes.length)];
    const canopyColorHex = CANOPY_PALETTE[Math.floor(rng() * CANOPY_PALETTE.length)];

    const fruitCount =
      theme === 'fruit' ? 2 + Math.floor(rng() * 2) : theme === 'mixed' ? 1 + Math.floor(rng() * 2) : rng() < 0.35 ? 1 : 0;
    const craftCount =
      theme === 'crafts' ? 2 : theme === 'mixed' ? 1 : rng() < 0.35 ? 1 : 0;
    const potCount =
      theme === 'crafts' ? 1 + Math.floor(rng() * 2) : rng() < 0.45 ? 1 : 0;
    const fabricCount =
      theme === 'textiles' ? 2 : theme === 'mixed' ? 1 : rng() < 0.3 ? 1 : 0;
    const crateCount = rng() < 0.72 ? 1 : 0;

    placements.push({
      id: slot.id,
      x: jx,
      y: groundHeightAt(jx, jz),
      z: jz,
      heading: slot.heading + (rng() - 0.5) * 0.24,
      scale: 0.92 + rng() * 0.15,
      style,
      theme,
      canopyColorHex,
      fruitCount,
      craftCount,
      potCount,
      fabricCount,
      crateCount,
    });
  }

  return placements;
}

const MAX_STALLS = 32;
const MAX_FRUITS = 96;
const MAX_CRAFTS = 64;
const MAX_POTS = 64;
const MAX_FABRICS = 64;
const MAX_CRATES = 40;

const _dummy = new THREE.Object3D();
const _mat = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export function populateCapitalVendors(
  capitalSectorGroup: THREE.Group,
  staticColliders: ReadonlyArray<StaticCollider> = [],
  rng: () => number = Math.random,
): CapitalVendorsHandle {
  const group = new THREE.Group();
  group.name = 'capital_centre_street_vendors';

  // Build shared PBR materials with clear roughness/metalness contrast
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.68,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.02,
  });
  const fabricMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.92,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });
  const reedMat = new THREE.MeshStandardMaterial({
    color: 0xc2a36b,
    roughness: 0.95,
    metalness: 0.0,
  });
  const fruitMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.52,
    metalness: 0.04,
  });
  const craftMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.08,
  });
  const potMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
  });
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x9c7248,
    roughness: 0.88,
    metalness: 0.0,
  });

  // Geometries
  const stallFrameGeo = createStallFrameGeometry();
  const tableGeo = createCounterTableGeometry();
  const canopyRoofGeo = createCanopyRoofGeometry();
  const umbrellaPoleGeo = createUmbrellaPoleGeometry();
  const umbrellaCanopyGeo = createUmbrellaCanopyGeometry();
  const wovenMatGeo = createWovenMatGeometry();
  const fruitBasketGeo = createFruitBasketGeometry();
  const craftDisplayGeo = createCraftDisplayGeometry();
  const clayPotGeo = createClayPotGeometry();
  const fabricStackGeo = createFabricStackGeometry();
  const produceCrateGeo = createProduceCrateGeometry();

  // InstancedMesh pools (total 11 draw calls for the entire street market)
  const stallFrames = new THREE.InstancedMesh(stallFrameGeo, frameMat, MAX_STALLS);
  const stallTables = new THREE.InstancedMesh(tableGeo, woodMat, MAX_STALLS);
  const stallCanopies = new THREE.InstancedMesh(canopyRoofGeo, fabricMat, MAX_STALLS);
  const umbrellaPoles = new THREE.InstancedMesh(umbrellaPoleGeo, frameMat, MAX_STALLS);
  const umbrellaCanopies = new THREE.InstancedMesh(umbrellaCanopyGeo, fabricMat, MAX_STALLS);
  const wovenMats = new THREE.InstancedMesh(wovenMatGeo, reedMat, MAX_STALLS);
  const fruitBaskets = new THREE.InstancedMesh(fruitBasketGeo, fruitMat, MAX_FRUITS);
  const craftDisplays = new THREE.InstancedMesh(craftDisplayGeo, craftMat, MAX_CRAFTS);
  const clayPots = new THREE.InstancedMesh(clayPotGeo, potMat, MAX_POTS);
  const fabricStacks = new THREE.InstancedMesh(fabricStackGeo, fabricMat, MAX_FABRICS);
  const produceCrates = new THREE.InstancedMesh(produceCrateGeo, crateMat, MAX_CRATES);

  const allMeshes = [
    stallFrames,
    stallTables,
    stallCanopies,
    umbrellaPoles,
    umbrellaCanopies,
    wovenMats,
    fruitBaskets,
    craftDisplays,
    clayPots,
    fabricStacks,
    produceCrates,
  ];
  for (const m of allMeshes) {
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  }
  wovenMats.castShadow = false;

  let currentStats: CapitalVendorStats = {
    stallCount: 0,
    canopyStallCount: 0,
    umbrellaKioskCount: 0,
    fruitBasketCount: 0,
    craftDisplayCount: 0,
    clayPotCount: 0,
    fabricStackCount: 0,
    crateCount: 0,
    instancedMeshCount: allMeshes.length,
    placements: [],
  };

  const setLocalOffsetMatrix = (
    mesh: THREE.InstancedMesh,
    idx: number,
    baseX: number,
    baseY: number,
    baseZ: number,
    baseHeading: number,
    baseScale: number,
    localX: number,
    localY: number,
    localZ: number,
    localYaw: number,
    localScale: number,
  ) => {
    const cosH = Math.cos(baseHeading);
    const sinH = Math.sin(baseHeading);
    const sx = localX * baseScale;
    const sz = localZ * baseScale;
    const wx = baseX + sx * cosH + sz * sinH;
    const wz = baseZ - sx * sinH + sz * cosH;
    const wy = baseY + localY * baseScale;

    _pos.set(wx, wy, wz);
    _euler.set(0, baseHeading + localYaw, 0);
    _quat.setFromEuler(_euler);
    _scale.setScalar(baseScale * localScale);
    _mat.compose(_pos, _quat, _scale);
    mesh.setMatrixAt(idx, _mat);
  };

  const reroll = (rollRng: () => number = Math.random): CapitalVendorStats => {
    const placements = generateCapitalVendorPlacements(staticColliders, rollRng);

    let canopyStallCount = 0;
    let umbrellaKioskCount = 0;
    let wovenMatCount = 0;
    let fruitBasketCount = 0;
    let craftDisplayCount = 0;
    let clayPotCount = 0;
    let fabricStackCount = 0;
    let crateCount = 0;

    for (let i = 0; i < placements.length && i < MAX_STALLS; i++) {
      const p = placements[i];
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(0, p.heading, 0);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();

      if (p.style === 'canopyStall') {
        const idx = canopyStallCount++;
        stallFrames.setMatrixAt(idx, _dummy.matrix);
        stallTables.setMatrixAt(idx, _dummy.matrix);
        stallCanopies.setMatrixAt(idx, _dummy.matrix);
        _color.setHex(WOOD_PALETTE[Math.floor(rollRng() * WOOD_PALETTE.length)]);
        stallTables.setColorAt(idx, _color);
        _color.setHex(p.canopyColorHex);
        stallCanopies.setColorAt(idx, _color);
      } else {
        const idx = umbrellaKioskCount++;
        umbrellaPoles.setMatrixAt(idx, _dummy.matrix);
        umbrellaCanopies.setMatrixAt(idx, _dummy.matrix);
        _color.setHex(p.canopyColorHex);
        umbrellaCanopies.setColorAt(idx, _color);
      }

      // Grounded woven mat in front of or beneath display area
      if (wovenMatCount < MAX_STALLS) {
        const matIdx = wovenMatCount++;
        setLocalOffsetMatrix(
          wovenMats,
          matIdx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          p.style === 'canopyStall' ? 0 : 0.08,
          0,
          p.style === 'canopyStall' ? 0.92 : 0.68,
          (rollRng() - 0.5) * 0.14,
          p.style === 'canopyStall' ? 0.96 : 0.72,
        );
      }

      const tableHeight = p.style === 'canopyStall' ? 0.89 : 0.7;
      const tableHalfSpan = p.style === 'canopyStall' ? 0.95 : 0.46;
      const tableZ = p.style === 'canopyStall' ? 0.08 : 0.18;

      // Fruit baskets (countertop + ground mat clusters)
      for (let f = 0; f < p.fruitCount && fruitBasketCount < MAX_FRUITS; f++) {
        const idx = fruitBasketCount++;
        const onGround = p.style === 'umbrellaKiosk' && f > 0;
        const lx = -tableHalfSpan + (f + 0.5) * ((tableHalfSpan * 2) / Math.max(1, p.fruitCount)) + (rollRng() - 0.5) * 0.18;
        const ly = onGround ? 0.03 : tableHeight;
        const lz = onGround ? 0.68 + (rollRng() - 0.5) * 0.22 : tableZ + (rollRng() - 0.5) * 0.16;
        setLocalOffsetMatrix(
          fruitBaskets,
          idx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          lx,
          ly,
          lz,
          rollRng() * Math.PI * 2,
          0.9 + rollRng() * 0.25,
        );
        _color.setHex(FRUIT_COLORS[Math.floor(rollRng() * FRUIT_COLORS.length)]);
        fruitBaskets.setColorAt(idx, _color);
      }

      // Carved craft displays
      for (let c = 0; c < p.craftCount && craftDisplayCount < MAX_CRAFTS; c++) {
        const idx = craftDisplayCount++;
        const lx = p.craftCount > 1 ? (c === 0 ? -0.58 : 0.58) : 0.35 * (rollRng() < 0.5 ? -1 : 1);
        setLocalOffsetMatrix(
          craftDisplays,
          idx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          Math.max(-tableHalfSpan, Math.min(tableHalfSpan, lx)),
          tableHeight,
          tableZ - 0.04,
          (rollRng() - 0.5) * 0.35,
          0.92 + rollRng() * 0.18,
        );
        _color.setHex(CRAFT_COLORS[Math.floor(rollRng() * CRAFT_COLORS.length)]);
        craftDisplays.setColorAt(idx, _color);
      }

      // Terracotta clay pots on ground mat
      for (let k = 0; k < p.potCount && clayPotCount < MAX_POTS; k++) {
        const idx = clayPotCount++;
        const lx = (k === 0 ? -0.78 : 0.82) * (p.style === 'canopyStall' ? 1 : 0.65);
        const lz = (p.style === 'canopyStall' ? 0.98 : 0.72) + (rollRng() - 0.5) * 0.24;
        setLocalOffsetMatrix(
          clayPots,
          idx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          lx,
          0.03,
          lz,
          rollRng() * Math.PI * 2,
          0.85 + rollRng() * 0.28,
        );
        _color.setHex(POT_COLORS[Math.floor(rollRng() * POT_COLORS.length)]);
        clayPots.setColorAt(idx, _color);
      }

      // Chitenje fabric / textile stacks
      for (let t = 0; t < p.fabricCount && fabricStackCount < MAX_FABRICS; t++) {
        const idx = fabricStackCount++;
        const lx = p.fabricCount > 1 ? (t === 0 ? -0.52 : 0.52) : -0.4;
        setLocalOffsetMatrix(
          fabricStacks,
          idx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          Math.max(-tableHalfSpan, Math.min(tableHalfSpan, lx)),
          tableHeight,
          tableZ + 0.06,
          (rollRng() - 0.5) * 0.4,
          0.9 + rollRng() * 0.2,
        );
        _color.setHex(FABRIC_COLORS[Math.floor(rollRng() * FABRIC_COLORS.length)]);
        fabricStacks.setColorAt(idx, _color);
      }

      // Ground produce crate & grain sack
      for (let cr = 0; cr < p.crateCount && crateCount < MAX_CRATES; cr++) {
        const idx = crateCount++;
        const side = rollRng() < 0.5 ? -1 : 1;
        setLocalOffsetMatrix(
          produceCrates,
          idx,
          p.x,
          p.y,
          p.z,
          p.heading,
          p.scale,
          side * (p.style === 'canopyStall' ? 1.56 : 0.96),
          0,
          0.22 + (rollRng() - 0.5) * 0.25,
          (rollRng() - 0.5) * 0.5,
          0.88 + rollRng() * 0.22,
        );
      }
    }

    stallFrames.count = canopyStallCount;
    stallTables.count = canopyStallCount;
    stallCanopies.count = canopyStallCount;
    umbrellaPoles.count = umbrellaKioskCount;
    umbrellaCanopies.count = umbrellaKioskCount;
    wovenMats.count = wovenMatCount;
    fruitBaskets.count = fruitBasketCount;
    craftDisplays.count = craftDisplayCount;
    clayPots.count = clayPotCount;
    fabricStacks.count = fabricStackCount;
    produceCrates.count = crateCount;

    for (const m of allMeshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere();
    }

    currentStats = {
      stallCount: canopyStallCount + umbrellaKioskCount,
      canopyStallCount,
      umbrellaKioskCount,
      fruitBasketCount,
      craftDisplayCount,
      clayPotCount,
      fabricStackCount,
      crateCount,
      instancedMeshCount: allMeshes.length,
      placements,
    };
    return currentStats;
  };

  reroll(rng);
  capitalSectorGroup.add(group);

  return {
    group,
    reroll,
    getStats: () => currentStats,
  };
}
