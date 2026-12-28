import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';

export type CardinalFacing = 'W' | 'E' | 'N' | 'S';

export interface ResidentialHomeSpec {
  id: string;
  estate: 'area43' | 'area47' | 'stadiumView';
  x: number;
  z: number;
  facing: CardinalFacing;
  paletteIndex: number;
  isDriverHome?: boolean;
  label?: string;
}

export interface ResidentialDistrictZone {
  id: 'area43' | 'area47' | 'stadiumView';
  nameEn: string;
  nameNy: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
}

/**
 * Named modern two-storey residential estates situated on flat, road-framed blocks
 * with direct driveway connections to the surrounding Lilongwe street network.
 */
export const RESIDENTIAL_DISTRICTS: ResidentialDistrictZone[] = [
  {
    id: 'area43',
    nameEn: 'Area 43 Villas',
    nameNy: 'Nyumba za Area 43',
    bounds: { minX: 112, maxX: 212, minZ: 552, maxZ: 678 },
  },
  {
    id: 'area47',
    nameEn: 'Area 47 Modern Estates',
    nameNy: 'Nyumba za Area 47',
    bounds: { minX: 236, maxX: 500, minZ: 552, maxZ: 678 },
  },
  {
    id: 'stadiumView',
    nameEn: 'Stadium View Residences',
    nameNy: 'Nyumba za pafupi ndi Stadium',
    bounds: { minX: 662, maxX: 822, minZ: 292, maxZ: 676 },
  },
];

/**
 * Exact spawn coordinates for the driver's modern two-storey home in Area 43 Villas.
 * Front gate opens straight WEST (-X) onto road x = 104 (curb edge ~111.5).
 */
export const DRIVER_HOME = {
  lotX: 132,
  lotZ: 652,
  /** Standing right outside the ajar front door on the entry porch walkway. */
  porchSpawn: { x: 131.1, z: 655.4 },
  /** Parked player vehicle dead-center on the paved driveway facing WEST (-X) toward the street. */
  carBay: { x: 122.4, z: 648.0, heading: Math.PI / 2 },
  /** Wide open front gate center along the driveway line. */
  gateCenter: { x: 119.0, z: 648.0 },
  /** Street entry centerline directly outside the driveway apron. */
  roadExit: { x: 104.0, z: 648.0 },
} as const;

export const HOME_LOT_HALF_W = 14;
export const HOME_LOT_HALF_D = 16;

export const RESIDENTIAL_HOMES: ResidentialHomeSpec[] = [
  // Area 43 Villas (includes Driver's Home facing west street x=104)
  {
    id: 'home_driver',
    estate: 'area43',
    x: DRIVER_HOME.lotX,
    z: DRIVER_HOME.lotZ,
    facing: 'W',
    paletteIndex: 0,
    isDriverHome: true,
    label: 'HOME · LL 402 MW',
  },
  { id: 'villa_a1', estate: 'area43', x: 192, z: 575, facing: 'E', paletteIndex: 1 },

  // Area 47 Modern Estates (two-storey townhouses & gated villas)
  { id: 'villa_a2', estate: 'area47', x: 257, z: 575, facing: 'W', paletteIndex: 2 },
  { id: 'villa_a3', estate: 'area47', x: 257, z: 650, facing: 'W', paletteIndex: 3 },
  { id: 'villa_a4', estate: 'area47', x: 330, z: 575, facing: 'E', paletteIndex: 4 },
  { id: 'villa_a5', estate: 'area47', x: 330, z: 650, facing: 'E', paletteIndex: 0 },
  { id: 'villa_b1', estate: 'area47', x: 398, z: 575, facing: 'W', paletteIndex: 1 },
  { id: 'villa_b2', estate: 'area47', x: 398, z: 650, facing: 'W', paletteIndex: 2 },
  { id: 'villa_b3', estate: 'area47', x: 473, z: 575, facing: 'E', paletteIndex: 3 },
  { id: 'villa_b4', estate: 'area47', x: 473, z: 650, facing: 'E', paletteIndex: 4 },

  // Stadium View Residences (south & north of Bingu National Stadium)
  { id: 'villa_c1', estate: 'stadiumView', x: 690, z: 590, facing: 'N', paletteIndex: 0 },
  { id: 'villa_c2', estate: 'stadiumView', x: 745, z: 590, facing: 'N', paletteIndex: 2 },
  { id: 'villa_c3', estate: 'stadiumView', x: 798, z: 590, facing: 'N', paletteIndex: 4 },
  { id: 'villa_c4', estate: 'stadiumView', x: 690, z: 648, facing: 'S', paletteIndex: 1 },
  { id: 'villa_c5', estate: 'stadiumView', x: 745, z: 648, facing: 'S', paletteIndex: 3 },
  { id: 'villa_c6', estate: 'stadiumView', x: 798, z: 648, facing: 'S', paletteIndex: 0 },
  { id: 'villa_d1', estate: 'stadiumView', x: 690, z: 320, facing: 'S', paletteIndex: 2 },
  { id: 'villa_d2', estate: 'stadiumView', x: 745, z: 320, facing: 'S', paletteIndex: 4 },
  { id: 'villa_d3', estate: 'stadiumView', x: 798, z: 320, facing: 'S', paletteIndex: 1 },
];

const FACING_ROT_Y: Record<CardinalFacing, number> = {
  S: 0, // local +Z faces +Z (south)
  N: Math.PI, // local +Z faces -Z (north)
  E: Math.PI / 2, // local +Z faces +X (east)
  W: -Math.PI / 2, // local +Z faces -X (west)
};

const VILLA_PALETTES = [
  { lower: 0xeae5dc, upper: 0xd9d2c5, accent: 0x6b4b35, trim: 0x222930, wall: 0xd2cbc0 }, // Warm alabaster + cedar
  { lower: 0xdde3e6, upper: 0xc2cdd4, accent: 0x4b5563, trim: 0x1e252c, wall: 0xbac4cb }, // Cool limestone + slate
  { lower: 0xe8dfd0, upper: 0xcfbda3, accent: 0x7c4a2d, trim: 0x26211e, wall: 0xcbbda8 }, // Sandstone taupe + teak
  { lower: 0xdde4da, upper: 0xc2cec0, accent: 0x5c4636, trim: 0x232a25, wall: 0xbdc8ba }, // Pale sage + walnut
  { lower: 0xe6e1da, upper: 0xd0c6b9, accent: 0x3b4856, trim: 0x1f2429, wall: 0xc8c0b5 }, // Dusk cream + steel blue
] as const;

/**
 * Checks whether a world coordinate overlaps any modern residential home plot.
 * Used by proceduralCity.ts so skyscrapers/warehouses never spawn over villas.
 */
export function isInsideResidentialPlot(x: number, z: number, margin = 4): boolean {
  for (let i = 0; i < RESIDENTIAL_HOMES.length; i++) {
    const h = RESIDENTIAL_HOMES[i];
    const hw = (h.facing === 'W' || h.facing === 'E' ? HOME_LOT_HALF_W : HOME_LOT_HALF_D) + margin;
    const hd = (h.facing === 'W' || h.facing === 'E' ? HOME_LOT_HALF_D : HOME_LOT_HALF_W) + margin;
    if (Math.abs(x - h.x) <= hw && Math.abs(z - h.z) <= hd) return true;
  }
  return false;
}

/**
 * Returns true on any residential driveway apron connecting a modern villa to its adjacent street.
 */
export function isOnResidentialDriveway(x: number, z: number): boolean {
  // Driver's Home long paved driveway connecting road x=104 (edge 111.5) into carport at x=122.4..137
  if (x >= 106 && x <= 137.5 && z >= 644 && z <= 652.5) return true;
  for (let i = 0; i < RESIDENTIAL_HOMES.length; i++) {
    const h = RESIDENTIAL_HOMES[i];
    if (h.isDriverHome) continue;
    const dist = Math.hypot(x - h.x, z - h.z);
    if (dist > 24) continue;
    if (h.facing === 'W' && x >= h.x - 20 && x <= h.x - 1 && Math.abs(z - h.z) <= 6) return true;
    if (h.facing === 'E' && x <= h.x + 20 && x >= h.x + 1 && Math.abs(z - h.z) <= 6) return true;
    if (h.facing === 'N' && z >= h.z - 20 && z <= h.z - 1 && Math.abs(x - h.x) <= 6) return true;
    if (h.facing === 'S' && z <= h.z + 20 && z >= h.z + 1 && Math.abs(x - h.x) <= 6) return true;
  }
  return false;
}

export interface ResidentialEstatesRig {
  root: THREE.Group;
  dispose: () => void;
}

function createHousePlaqueTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#182026';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#d4a33b';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = '#f8e5b2';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 34);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function localBoxToWorldCollider(
  cx: number,
  cz: number,
  rotY: number,
  lx: number,
  lz: number,
  w: number,
  d: number,
  maxY: number,
  label: string,
): StaticCollider {
  const cos = Math.cos(rotY);
  const sin = Math.sin(rotY);
  const wx = cx + lx * cos + lz * sin;
  const wz = cz - lx * sin + lz * cos;
  const halfX = (Math.abs(cos) * w + Math.abs(sin) * d) * 0.5;
  const halfZ = (Math.abs(sin) * w + Math.abs(cos) * d) * 0.5;
  return {
    minX: wx - halfX,
    maxX: wx + halfX,
    minZ: wz - halfZ,
    maxZ: wz + halfZ,
    maxY,
    label,
  };
}

/**
 * Builds all 19 modern two-storey residential villas across Area 43, Area 47, and Stadium View.
 * Each villa includes: lawn + interlocking driveway apron connecting to the street,
 * perimeter wall with wide open gate, ground & cantilevered upper storey with recessed glazing,
 * wood soffit accents, balcony balustrade, flat parapet roof with solar panels & water tank,
 * landscaping, and exact non-blocking AABB colliders.
 */
export function buildResidentialEstates(
  parent: THREE.Object3D,
  staticColliders: StaticCollider[],
): ResidentialEstatesRig {
  const root = new THREE.Group();
  root.name = 'lilongwe-residential-estates';

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared materials across all villas (varied roughness/metalness per Three.js PBR guidelines)
  const lawnMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3f6e38, roughness: 0.94, metalness: 0 }));
  const driveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x4b5158,
      roughness: 0.82,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const pathMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xbfb8ac,
      roughness: 0.85,
      metalness: 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b3446,
      roughness: 0.14,
      metalness: 0.45,
      emissive: 0x162632,
      emissiveIntensity: 0.25,
    }),
  );
  const balconyGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6ea8c4,
      roughness: 0.12,
      metalness: 0.25,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const doorMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4c2f1c, roughness: 0.52, metalness: 0.05 }));
  const solarMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x14263b, roughness: 0.22, metalness: 0.68 }));
  const tankMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x20272e, roughness: 0.45, metalness: 0.2 }));
  const lampGlowMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffe4a8, emissive: 0xffc864, emissiveIntensity: 1.5, roughness: 0.2 }),
  );
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4330, roughness: 0.92, metalness: 0 }));
  const hedgeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2c5a29, roughness: 0.9, metalness: 0 }));
  const canopyGreenMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.86, metalness: 0 }));
  const canopyJacarandaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5ca6, roughness: 0.86, metalness: 0 }));

  const paletteMats = VILLA_PALETTES.map((p) => ({
    lower: trackMat(new THREE.MeshStandardMaterial({ color: p.lower, roughness: 0.82, metalness: 0.02 })),
    upper: trackMat(new THREE.MeshStandardMaterial({ color: p.upper, roughness: 0.78, metalness: 0.03 })),
    accent: trackMat(new THREE.MeshStandardMaterial({ color: p.accent, roughness: 0.65, metalness: 0.06 })),
    trim: trackMat(new THREE.MeshStandardMaterial({ color: p.trim, roughness: 0.36, metalness: 0.58 })),
    wall: trackMat(new THREE.MeshStandardMaterial({ color: p.wall, roughness: 0.88, metalness: 0 })),
  }));

  // Shared geometries
  const lawnGeo = trackGeo(new THREE.BoxGeometry(28, 0.06, 26));
  const driveGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.075, 19.5));
  const driverApronGeo = trackGeo(new THREE.BoxGeometry(7.2, 0.075, 10)); // reaches street curb x=111.5
  const walkGeo = trackGeo(new THREE.BoxGeometry(3.4, 0.08, 12.2));
  const plinthGeo = trackGeo(new THREE.BoxGeometry(19.6, 0.28, 11.4));
  const lowerGeo = trackGeo(new THREE.BoxGeometry(18.6, 3.6, 10.4));
  const lowerWingGeo = trackGeo(new THREE.BoxGeometry(7.2, 3.6, 2.2));
  const upperGeo = trackGeo(new THREE.BoxGeometry(20.0, 3.4, 11.2));
  const upperSlabGeo = trackGeo(new THREE.BoxGeometry(21.4, 0.36, 13.0));
  const parapetGeo = trackGeo(new THREE.BoxGeometry(20.8, 0.55, 12.0));
  const balconyDeckGeo = trackGeo(new THREE.BoxGeometry(11.6, 0.24, 3.0));
  const balconyGlassGeo = trackGeo(new THREE.BoxGeometry(11.4, 1.05, 0.12));
  const balconyRailGeo = trackGeo(new THREE.BoxGeometry(11.5, 0.08, 0.16));
  const slatPanelGeo = trackGeo(new THREE.BoxGeometry(3.4, 3.5, 0.18));
  const groundWinWideGeo = trackGeo(new THREE.BoxGeometry(5.8, 2.5, 0.16));
  const upperWinWideGeo = trackGeo(new THREE.BoxGeometry(6.8, 2.2, 0.16));
  const upperWinSideGeo = trackGeo(new THREE.BoxGeometry(4.2, 2.1, 0.16));
  const doorFrameGeo = trackGeo(new THREE.BoxGeometry(2.1, 2.65, 0.2));
  const doorLeafGeo = trackGeo(new THREE.BoxGeometry(1.72, 2.45, 0.12));
  const solarGeo = trackGeo(new THREE.BoxGeometry(2.8, 0.1, 1.65));
  const tankGeo = trackGeo(new THREE.CylinderGeometry(0.95, 0.95, 1.85, 12));
  const sconceGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.42, 0.18));
  const pillarGeo = trackGeo(new THREE.BoxGeometry(0.85, 2.15, 0.85));
  const pillarCapGeo = trackGeo(new THREE.BoxGeometry(1.05, 0.16, 1.05));
  const wallRearGeo = trackGeo(new THREE.BoxGeometry(28.0, 1.55, 0.42));
  const wallSideGeo = trackGeo(new THREE.BoxGeometry(0.42, 1.55, 26.0));
  const wallFrontSegGeo = trackGeo(new THREE.BoxGeometry(8.5, 1.55, 0.42));
  const hedgeGeo = trackGeo(new THREE.BoxGeometry(3.8, 0.82, 0.9));
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.34, 3.6, 8));
  const canopyGeo = trackGeo(new THREE.DodecahedronGeometry(2.25, 1));
  const plaqueGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.62, 0.08));

  const driverPlaqueTex = createHousePlaqueTexture('HOME · LL 402 MW');
  textures.push(driverPlaqueTex);
  const driverPlaqueMat = trackMat(new THREE.MeshStandardMaterial({ map: driverPlaqueTex, roughness: 0.4, metalness: 0.35 }));

  // Note: Local house coordinates:
  //   - House rear wall near z = -12.8; main two-storey body centered at z = -6.8
  //   - Front door & porch facing +Z (toward street at z = +13..+19)
  //   - Paved driveway on local -X (x = -4.2) running from garage/carport straight through open front gate
  //   - For Driver Home (facing 'W', rotY = -PI/2): wx = cx - lz, wz = cz + lx
  //     So local -X -> world -Z (north driveway z = 648.0), local +Z -> world -X (west to road x = 104).
  //     carBay (122.4, 648.0) sits cleanly at local (-4.0, +9.6) — dead center on the driveway!
  //     porchSpawn (131.1, 655.4) sits cleanly at local (+3.4, +0.9) — right outside the ajar front door!
  for (let i = 0; i < RESIDENTIAL_HOMES.length; i++) {
    const spec = RESIDENTIAL_HOMES[i];
    const pal = paletteMats[spec.paletteIndex % paletteMats.length];
    const rotY = FACING_ROT_Y[spec.facing];
    const group = new THREE.Group();
    group.name = `villa_${spec.id}`;
    group.position.set(spec.x, 0, spec.z);
    group.rotation.y = rotY;

    // 1. Lawn & Driveway Apron
    const lawn = new THREE.Mesh(lawnGeo, lawnMat);
    lawn.position.set(0, 0.03, 0);
    lawn.receiveShadow = true;
    group.add(lawn);

    const drive = new THREE.Mesh(driveGeo, driveMat);
    drive.position.set(-4.0, 0.04, 4.6);
    drive.receiveShadow = true;
    group.add(drive);

    // Extra driveway apron extension reaching straight to the street curb
    const apron = new THREE.Mesh(driverApronGeo, driveMat);
    apron.position.set(-4.0, 0.038, 17.5);
    apron.receiveShadow = true;
    group.add(apron);

    const walk = new THREE.Mesh(walkGeo, pathMat);
    walk.position.set(3.4, 0.045, 4.4);
    walk.receiveShadow = true;
    group.add(walk);

    // 2. Ground Storey (Composite modern volume)
    const plinth = new THREE.Mesh(plinthGeo, pal.trim);
    plinth.position.set(0, 0.14, -6.4);
    plinth.receiveShadow = true;
    group.add(plinth);

    const lower = new THREE.Mesh(lowerGeo, pal.lower);
    lower.position.set(0, 2.08, -6.8);
    lower.castShadow = true;
    lower.receiveShadow = true;
    group.add(lower);

    const lowerWing = new THREE.Mesh(lowerWingGeo, pal.accent);
    lowerWing.position.set(5.4, 2.08, -1.5);
    lowerWing.castShadow = true;
    group.add(lowerWing);

    // Wood slat architectural feature wall
    const slats = new THREE.Mesh(slatPanelGeo, pal.accent);
    slats.position.set(0.2, 2.08, -1.52);
    group.add(slats);

    // Front Door (slightly ajar on Driver's Home so it reads as "just walked out")
    const doorFrame = new THREE.Mesh(doorFrameGeo, pal.trim);
    doorFrame.position.set(3.4, 1.56, -0.35);
    group.add(doorFrame);

    const doorLeaf = new THREE.Mesh(doorLeafGeo, doorMat);
    doorLeaf.position.set(spec.isDriverHome ? 2.75 : 3.4, 1.52, spec.isDriverHome ? 0.18 : -0.26);
    doorLeaf.rotation.y = spec.isDriverHome ? 0.72 : 0;
    group.add(doorLeaf);

    // Warm exterior porch sconces
    for (const sx of [1.9, 4.9]) {
      const sc = new THREE.Mesh(sconceGeo, lampGlowMat);
      sc.position.set(sx, 2.35, -0.28);
      group.add(sc);
    }

    // Ground Floor wide living-room sliding glass
    const gWin = new THREE.Mesh(groundWinWideGeo, glassMat);
    gWin.position.set(-4.3, 1.85, -1.52);
    group.add(gWin);

    // 3. Second Storey (Cantilevered modern volume + Balcony + Flat Parapet Roof)
    const midSlab = new THREE.Mesh(upperSlabGeo, pal.trim);
    midSlab.position.set(0.2, 4.02, -5.8);
    midSlab.castShadow = true;
    midSlab.receiveShadow = true;
    group.add(midSlab);

    const upper = new THREE.Mesh(upperGeo, pal.upper);
    upper.position.set(0.3, 5.9, -6.5);
    upper.castShadow = true;
    upper.receiveShadow = true;
    group.add(upper);

    // Wrap balcony deck & glass balustrade on front elevation
    const balDeck = new THREE.Mesh(balconyDeckGeo, pal.accent);
    balDeck.position.set(-2.6, 4.08, 0.25);
    group.add(balDeck);

    const balGlass = new THREE.Mesh(balconyGlassGeo, balconyGlassMat);
    balGlass.position.set(-2.6, 4.72, 1.68);
    balGlass.renderOrder = 2;
    group.add(balGlass);

    const balRail = new THREE.Mesh(balconyRailGeo, pal.trim);
    balRail.position.set(-2.6, 5.26, 1.68);
    group.add(balRail);

    // Upper panoramic windows
    const uWin1 = new THREE.Mesh(upperWinWideGeo, glassMat);
    uWin1.position.set(-3.2, 5.92, -0.86);
    group.add(uWin1);

    const uWin2 = new THREE.Mesh(upperWinSideGeo, glassMat);
    uWin2.position.set(5.4, 5.92, -0.86);
    group.add(uWin2);

    // Roof coping + solar panels + water tank (authentic modern Lilongwe skyline detail)
    const parapet = new THREE.Mesh(parapetGeo, pal.trim);
    parapet.position.set(0.3, 7.82, -6.5);
    parapet.castShadow = true;
    group.add(parapet);

    for (const spx of [-4.2, 0.2, 4.6]) {
      const sp = new THREE.Mesh(solarGeo, solarMat);
      sp.position.set(spx, 8.22, -7.1);
      sp.rotation.x = 0.22;
      group.add(sp);
    }

    const tank = new THREE.Mesh(tankGeo, tankMat);
    tank.position.set(7.4, 8.95, -9.2);
    group.add(tank);

    // 4. Perimeter Boundary Wall with Wide Open Driveway Gate
    const rearWall = new THREE.Mesh(wallRearGeo, pal.wall);
    rearWall.position.set(0, 0.77, -12.8);
    group.add(rearWall);

    const leftWall = new THREE.Mesh(wallSideGeo, pal.wall);
    leftWall.position.set(-13.8, 0.77, 0);
    group.add(leftWall);

    const rightWall = new THREE.Mesh(wallSideGeo, pal.wall);
    rightWall.position.set(13.8, 0.77, 0);
    group.add(rightWall);

    // Front right wall segment (leaves generous 11m open driveway + pedestrian gate on left/center)
    const frontWallR = new THREE.Mesh(wallFrontSegGeo, pal.wall);
    frontWallR.position.set(9.55, 0.77, 12.8);
    group.add(frontWallR);

    // Twin gate pillars flanking the wide driveway entrance
    for (const px of [-9.0, 5.1]) {
      const pil = new THREE.Mesh(pillarGeo, pal.trim);
      pil.position.set(px, 1.07, 12.8);
      pil.castShadow = true;
      group.add(pil);

      const cap = new THREE.Mesh(pillarCapGeo, pal.accent);
      cap.position.set(px, 2.22, 12.8);
      group.add(cap);

      const lamp = new THREE.Mesh(sconceGeo, lampGlowMat);
      lamp.position.set(px, 1.9, 13.28);
      group.add(lamp);
    }

    if (spec.isDriverHome) {
      const plaque = new THREE.Mesh(plaqueGeo, driverPlaqueMat);
      plaque.position.set(7.4, 1.38, 13.06);
      group.add(plaque);
    }

    // 5. Front hedges & yard tree (alternating jacaranda purple & lush green)
    const h1 = new THREE.Mesh(hedgeGeo, hedgeMat);
    h1.position.set(7.6, 0.44, 6.2);
    group.add(h1);

    const treeTrunk = new THREE.Mesh(trunkGeo, trunkMat);
    treeTrunk.position.set(9.8, 1.8, 7.6);
    treeTrunk.castShadow = true;
    group.add(treeTrunk);

    const canopyMat = i % 2 === 0 ? canopyJacarandaMat : canopyGreenMat;
    const cMain = new THREE.Mesh(canopyGeo, canopyMat);
    cMain.position.set(9.8, 4.4, 7.6);
    cMain.scale.set(1.08, 0.76, 1.08);
    cMain.castShadow = true;
    group.add(cMain);

    const cSide = new THREE.Mesh(canopyGeo, canopyMat);
    cSide.position.set(11.1, 3.85, 6.9);
    cSide.scale.set(0.68, 0.56, 0.68);
    group.add(cSide);

    root.add(group);

    // Register solid AABB colliders for the house body + rear/side boundary walls.
    // Driveway, open front gate, porch walkway, and street apron remain 100% open!
    staticColliders.push(
      localBoxToWorldCollider(spec.x, spec.z, rotY, 0.1, -6.8, 19.2, 10.6, 8.5, `villa_${spec.id}_house`),
      localBoxToWorldCollider(spec.x, spec.z, rotY, 5.4, -1.5, 7.2, 2.2, 3.8, `villa_${spec.id}_porch`),
      localBoxToWorldCollider(spec.x, spec.z, rotY, 0, -12.8, 28.0, 0.6, 1.6, `villa_${spec.id}_wall_rear`),
      localBoxToWorldCollider(spec.x, spec.z, rotY, -13.8, 0, 0.6, 26.0, 1.6, `villa_${spec.id}_wall_left`),
      localBoxToWorldCollider(spec.x, spec.z, rotY, 13.8, 0, 0.6, 26.0, 1.6, `villa_${spec.id}_wall_right`),
      localBoxToWorldCollider(spec.x, spec.z, rotY, 9.55, 12.8, 8.5, 0.6, 1.6, `villa_${spec.id}_wall_front_r`),
    );
  }

  parent.add(root);

  return {
    root,
    dispose: () => {
      parent.remove(root);
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
