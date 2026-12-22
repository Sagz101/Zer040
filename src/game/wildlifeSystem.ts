import * as THREE from 'three';
import { GraphicsPreset } from '../types/game';
import { getWildlifeImpactImpulse, resolveWildlifeHabitatMovement, stepWildlifeMotion } from './wildlifeBehaviour';
import { eastbankRouteX, getDistrictAt, westernFreightX } from './cityNetwork';
import {
  bonusBranchX,
  getRoadSurfaceAt,
  groundHeightAt,
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
} from './worldData';

export type WildlifeSpecies = 'kudu' | 'impala' | 'bushbuck' | 'guineafowl';
export type WildlifeRegion = 'northernGateway' | 'highlands';

export interface WildlifeSpawnPoint {
  species: WildlifeSpecies;
  region: WildlifeRegion;
  x: number;
  y: number;
  z: number;
  heading: number;
  scale: number;
  isMale: boolean;
}

export interface WildlifeActor {
  species: WildlifeSpecies;
  region: WildlifeRegion;
  root: THREE.Group;
  headPivot: THREE.Group;
  tailPivot: THREE.Group | null;
  legPivots: THREE.Group[];
  wingPivots: THREE.Group[];
  x: number;
  y: number;
  z: number;
  baseHeading: number;
  baseHeadPitch: number;
  phase: number;
  grazeCycleSpeed: number;
  alertBlend: number;
  homeX: number;
  homeZ: number;
  velocityX: number;
  velocityZ: number;
  flightTimer: number;
  previousX: number;
  previousZ: number;
  collisionCooldown: number;
  impactRecoveryTimer: number;
}

interface WildlifeGeometryBank {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
  kuduTorso: THREE.BufferGeometry;
  kuduStripe: THREE.BufferGeometry;
  kuduLeg: THREE.BufferGeometry;
  kuduHoof: THREE.BufferGeometry;
  kuduNeck: THREE.BufferGeometry;
  kuduHead: THREE.BufferGeometry;
  kuduSnout: THREE.BufferGeometry;
  kuduEar: THREE.BufferGeometry;
  kuduTail: THREE.BufferGeometry;
  kuduHornSpiral: THREE.BufferGeometry;
  impalaTorso: THREE.BufferGeometry;
  impalaBelly: THREE.BufferGeometry;
  impalaLeg: THREE.BufferGeometry;
  impalaNeck: THREE.BufferGeometry;
  impalaHead: THREE.BufferGeometry;
  impalaHornLyre: THREE.BufferGeometry;
  birdBody: THREE.BufferGeometry;
  birdWing: THREE.BufferGeometry;
  birdNeck: THREE.BufferGeometry;
  birdHead: THREE.BufferGeometry;
  birdBeak: THREE.BufferGeometry;
  birdLeg: THREE.BufferGeometry;
  // Shared PBR materials with varied roughness
  kuduCoatMat: THREE.MeshStandardMaterial;
  impalaCoatMat: THREE.MeshStandardMaterial;
  bushbuckCoatMat: THREE.MeshStandardMaterial;
  paleBellyMat: THREE.MeshStandardMaterial;
  hornMat: THREE.MeshStandardMaterial;
  hoofMat: THREE.MeshStandardMaterial;
  darkAccentMat: THREE.MeshStandardMaterial;
  guineaBodyMat: THREE.MeshStandardMaterial;
  guineaWattleMat: THREE.MeshStandardMaterial;
}

function createSpiralHornGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.08, 0.22, 0.06),
    new THREE.Vector3(0.2, 0.44, -0.02),
    new THREE.Vector3(0.14, 0.68, 0.09),
    new THREE.Vector3(0.26, 0.88, 0.02),
  ]);
  return new THREE.TubeGeometry(curve, 14, 0.026, 6, false);
}

function createLyreHornGeometry(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.06, 0.16, 0.05),
    new THREE.Vector3(0.14, 0.34, 0.08),
    new THREE.Vector3(0.07, 0.49, -0.02),
  ]);
  return new THREE.TubeGeometry(curve, 10, 0.02, 5, false);
}

function buildGeometryBank(): WildlifeGeometryBank {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];
  const regG = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const regM = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const kuduTorso = regG(new THREE.CapsuleGeometry(0.27, 0.92, 5, 10));
  kuduTorso.rotateX(Math.PI / 2);

  const kuduStripe = regG(new THREE.BoxGeometry(0.56, 0.32, 0.035));
  const kuduLeg = regG(new THREE.CylinderGeometry(0.048, 0.032, 0.78, 6));
  const kuduHoof = regG(new THREE.CylinderGeometry(0.036, 0.042, 0.08, 6));
  const kuduNeck = regG(new THREE.CylinderGeometry(0.11, 0.17, 0.62, 7));
  const kuduHead = regG(new THREE.BoxGeometry(0.2, 0.21, 0.32));
  const kuduSnout = regG(new THREE.CylinderGeometry(0.055, 0.09, 0.22, 6));
  kuduSnout.rotateX(Math.PI / 2);
  const kuduEar = regG(new THREE.ConeGeometry(0.055, 0.2, 5));
  const kuduTail = regG(new THREE.ConeGeometry(0.055, 0.28, 5));
  const kuduHornSpiral = regG(createSpiralHornGeometry());

  const impalaTorso = regG(new THREE.CapsuleGeometry(0.21, 0.72, 4, 8));
  impalaTorso.rotateX(Math.PI / 2);
  const impalaBelly = regG(new THREE.BoxGeometry(0.32, 0.14, 0.68));
  const impalaLeg = regG(new THREE.CylinderGeometry(0.036, 0.024, 0.64, 6));
  const impalaNeck = regG(new THREE.CylinderGeometry(0.085, 0.13, 0.48, 6));
  const impalaHead = regG(new THREE.BoxGeometry(0.16, 0.17, 0.26));
  const impalaHornLyre = regG(createLyreHornGeometry());

  const birdBody = regG(new THREE.SphereGeometry(0.18, 8, 7));
  birdBody.scale(0.85, 0.85, 1.35);
  const birdWing = regG(new THREE.SphereGeometry(0.12, 6, 5));
  birdWing.scale(0.45, 0.75, 1.25);
  const birdNeck = regG(new THREE.CylinderGeometry(0.035, 0.055, 0.2, 6));
  const birdHead = regG(new THREE.SphereGeometry(0.06, 7, 6));
  const birdBeak = regG(new THREE.ConeGeometry(0.024, 0.075, 5));
  birdBeak.rotateX(-Math.PI / 2);
  const birdLeg = regG(new THREE.CylinderGeometry(0.015, 0.012, 0.22, 5));

  const kuduCoatMat = regM(new THREE.MeshStandardMaterial({ color: 0x7c6f63, roughness: 0.88, metalness: 0.02 }));
  const impalaCoatMat = regM(new THREE.MeshStandardMaterial({ color: 0xb66e3d, roughness: 0.84, metalness: 0.02 }));
  const bushbuckCoatMat = regM(new THREE.MeshStandardMaterial({ color: 0x6c4228, roughness: 0.86, metalness: 0.02 }));
  const paleBellyMat = regM(new THREE.MeshStandardMaterial({ color: 0xebe3d5, roughness: 0.9, metalness: 0.0 }));
  const hornMat = regM(new THREE.MeshStandardMaterial({ color: 0x2f2822, roughness: 0.34, metalness: 0.14 }));
  const hoofMat = regM(new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 0.42, metalness: 0.08 }));
  const darkAccentMat = regM(new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.65, metalness: 0.05 }));
  const guineaBodyMat = regM(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82, metalness: 0.06 }));
  const guineaWattleMat = regM(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.04 }));

  return {
    geos,
    mats,
    kuduTorso,
    kuduStripe,
    kuduLeg,
    kuduHoof,
    kuduNeck,
    kuduHead,
    kuduSnout,
    kuduEar,
    kuduTail,
    kuduHornSpiral,
    impalaTorso,
    impalaBelly,
    impalaLeg,
    impalaNeck,
    impalaHead,
    impalaHornLyre,
    birdBody,
    birdWing,
    birdNeck,
    birdHead,
    birdBeak,
    birdLeg,
    kuduCoatMat,
    impalaCoatMat,
    bushbuckCoatMat,
    paleBellyMat,
    hornMat,
    hoofMat,
    darkAccentMat,
    guineaBodyMat,
    guineaWattleMat,
  };
}

/**
 * Validates that a rural wildlife position is off tarmac, outside runways/water/bridges,
 * and safely positioned on natural savanna/highland terrain near a roadside.
 */
export function isValidWildlifeRoadsideSpot(x: number, z: number): boolean {
  if (x < -220 || x > 134 || z < -595 || z > 60) return false;

  // Keep off all tarmac roads and runways
  if (getRoadSurfaceAt(x, z) !== 'gravel') return false;

  // Clear Lake Malawi eastern water shoreline
  if (x > 132) return false;

  // Keep clear of outer Lakeshore driving loop
  if (z <= 148 && z >= -248 && Math.abs(x - lakeshoreLoopX(z)) < 11.5) return false;

  // Keep clear of main highway shoulders, Blantyre Hills loop, West Rail, Eastbank & Bonus Branch
  if (Math.abs(x - roadCenterX(z)) < 15.5) return false;
  if (z <= 165 && z >= -245 && Math.abs(x - hillsLoopX(z)) < 12.5) return false;
  if (z <= -165 && z >= -340 && Math.abs(x - bonusBranchX(z)) < 12.0) return false;
  if (z <= 262 && z >= -24 && Math.abs(x - westernFreightX(z)) < 13.0) return false;
  if (z <= 256 && z >= -24 && Math.abs(x - eastbankRouteX(z)) < 13.0) return false;

  // Keep clear of Chisamba Airstrip runway & apron
  if (z <= -340 && Math.abs(x) < 62) return false;

  // Keep clear of Lakeshore Destination Runway & Getaway Road
  if (x >= 58 && x <= 146 && z >= -304 && z <= -84) return false;
  if (x >= 58 && x <= 88 && z >= -112 && z <= 4) return false;

  // Keep clear of Blantyre Highland Plateau Runway
  if (x >= -188 && x <= -118 && z >= -240 && z <= 12) return false;

  // Keep clear of Northern Gateway Weighbridge & Solar EV canopy
  if (z >= 4 && z <= 102 && Math.abs(x) < 34) return false;

  // Ground elevation sanity (no submerged riverbed spawns)
  const gy = groundHeightAt(x, z);
  if (gy < -0.08 || gy > 24) return false;

  return true;
}

interface RoadsideCorridorZone {
  region: WildlifeRegion;
  zMin: number;
  zMax: number;
  centerFn: (z: number) => number;
  minOffset: number;
  maxOffset: number;
  preferredSpecies: WildlifeSpecies[];
}

const WILDLIFE_CORRIDORS: RoadsideCorridorZone[] = [
  // Northern Gateway M1 Rural Motorway shoulders (west & east savanna)
  {
    region: 'northernGateway',
    zMin: -330,
    zMax: -10,
    centerFn: roadCenterX,
    minOffset: 17.5,
    maxOffset: 38.0,
    preferredSpecies: ['impala', 'kudu', 'guineafowl'],
  },
  // Northern Gateway Eastern Lakeshore Savanna edge
  {
    region: 'northernGateway',
    zMin: -80,
    zMax: 5,
    centerFn: lakeshoreLoopX,
    minOffset: 13.5,
    maxOffset: 24.0,
    preferredSpecies: ['impala', 'kudu', 'guineafowl'],
  },
  // Southern Highlands Tea Slopes & Chisamba approach roadside
  {
    region: 'highlands',
    zMin: -335,
    zMax: -245,
    centerFn: roadCenterX,
    minOffset: 18.0,
    maxOffset: 42.0,
    preferredSpecies: ['kudu', 'bushbuck', 'impala'],
  },
  // Chisamba Highlands rural perimeter (clear of runway)
  {
    region: 'highlands',
    zMin: -565,
    zMax: -365,
    centerFn: () => 0,
    minOffset: 66.0,
    maxOffset: 98.0,
    preferredSpecies: ['kudu', 'bushbuck', 'impala', 'guineafowl'],
  },
  // Blantyre Highlands Ridge road shoulders
  {
    region: 'highlands',
    zMin: -230,
    zMax: -25,
    centerFn: hillsLoopX,
    minOffset: 14.5,
    maxOffset: 32.0,
    preferredSpecies: ['bushbuck', 'kudu', 'guineafowl'],
  },
];

export function generateWildlifePlacements(
  targetCount = 24,
  rng: () => number = Math.random,
): WildlifeSpawnPoint[] {
  const points: WildlifeSpawnPoint[] = [];
  const maxAttempts = targetCount * 16;

  // Ensure both Northern Gateway and Highlands always receive balanced herds
  let ngCount = 0;
  let highCount = 0;
  const minPerRegion = Math.floor(targetCount * 0.38);

  for (let attempt = 0; attempt < maxAttempts && points.length < targetCount; attempt++) {
    let candidates = WILDLIFE_CORRIDORS;
    if (ngCount < minPerRegion && highCount >= minPerRegion) {
      candidates = WILDLIFE_CORRIDORS.filter((c) => c.region === 'northernGateway');
    } else if (highCount < minPerRegion && ngCount >= minPerRegion) {
      candidates = WILDLIFE_CORRIDORS.filter((c) => c.region === 'highlands');
    }

    const zone = candidates[Math.floor(rng() * candidates.length)];
    const z = zone.zMin + rng() * (zone.zMax - zone.zMin);
    const side = rng() < 0.5 ? -1 : 1;
    const offset = zone.minOffset + rng() * (zone.maxOffset - zone.minOffset);
    const x = zone.centerFn(z) + side * offset;

    if (!isValidWildlifeRoadsideSpot(x, z)) continue;
    if (zone.region === 'northernGateway' && getDistrictAt(x, z).id !== 'northernGateway') continue;

    // Maintain natural spacing unless forming a small pair
    const tooClose = points.some((p) => Math.hypot(p.x - x, p.z - z) < 11);
    if (tooClose) continue;

    const species = zone.preferredSpecies[Math.floor(rng() * zone.preferredSpecies.length)];
    const roadX = zone.centerFn(z);
    // Face slightly angled toward/along roadside (looking natural rather than identical angles)
    const baseFacingRoad = Math.atan2(roadX - x, (rng() - 0.5) * 16);
    const scaleJitter = 0.88 + rng() * 0.24;
    const gy = groundHeightAt(x, z);

    points.push({
      species,
      region: zone.region,
      x,
      y: gy,
      z,
      heading: baseFacingRoad + (rng() - 0.5) * 1.1,
      scale: scaleJitter,
      isMale: rng() < 0.62,
    });

    if (zone.region === 'northernGateway') ngCount++;
    else highCount++;

    // 45% chance to spawn a companion herd member 3.2..6.2m nearby if space permits
    if (points.length < targetCount && rng() < 0.45) {
      const compAngle = rng() * Math.PI * 2;
      const compDist = 3.2 + rng() * 3.0;
      const cx = x + Math.cos(compAngle) * compDist;
      const cz = z + Math.sin(compAngle) * compDist;
      if (
        isValidWildlifeRoadsideSpot(cx, cz) &&
        (zone.region !== 'northernGateway' || getDistrictAt(cx, cz).id === 'northernGateway')
      ) {
        points.push({
          species,
          region: zone.region,
          x: cx,
          y: groundHeightAt(cx, cz),
          z: cz,
          heading: baseFacingRoad + (rng() - 0.5) * 1.4,
          scale: species === 'guineafowl' ? 0.9 + rng() * 0.18 : 0.8 + rng() * 0.16,
          isMale: species === 'guineafowl' ? true : rng() < 0.3,
        });
        if (zone.region === 'northernGateway') ngCount++;
        else highCount++;
      }
    }
  }

  return points;
}

function buildAntelopeMesh(
  bank: WildlifeGeometryBank,
  species: 'kudu' | 'impala' | 'bushbuck',
  isMale: boolean,
  castShadow: boolean,
): { root: THREE.Group; headPivot: THREE.Group; tailPivot: THREE.Group; legPivots: THREE.Group[]; wingPivots: THREE.Group[] } {
  const root = new THREE.Group();
  const isKudu = species === 'kudu';
  const isBushbuck = species === 'bushbuck';
  const coatMat = isKudu ? bank.kuduCoatMat : isBushbuck ? bank.bushbuckCoatMat : bank.impalaCoatMat;

  const legHeight = isKudu ? 0.78 : 0.64;
  const torsoY = legHeight + (isKudu ? 0.14 : 0.1);
  const legSpreadX = isKudu ? 0.16 : 0.125;
  const legSpreadZ = isKudu ? 0.42 : 0.34;

  // Primary silhouette: torso + pale underbelly/stripes
  const torso = new THREE.Mesh(isKudu ? bank.kuduTorso : bank.impalaTorso, coatMat);
  torso.position.set(0, torsoY, 0);
  if (isBushbuck) torso.scale.set(0.95, 0.96, 0.88);
  torso.castShadow = castShadow;
  root.add(torso);

  if (isKudu) {
    for (const sz of [-0.22, -0.02, 0.18]) {
      const stripe = new THREE.Mesh(bank.kuduStripe, bank.paleBellyMat);
      stripe.position.set(0, torsoY + 0.02, sz);
      root.add(stripe);
    }
  } else {
    const belly = new THREE.Mesh(bank.impalaBelly, bank.paleBellyMat);
    belly.position.set(0, torsoY - 0.14, 0);
    if (isBushbuck) belly.scale.set(0.92, 0.9, 0.85);
    root.add(belly);
  }

  // Secondary read: 4 slender legs + hooves
  const legGeo = isKudu ? bank.kuduLeg : bank.impalaLeg;
  const legPivots: THREE.Group[] = [];
  const legSockets = [
    [-legSpreadX, -legSpreadZ],
    [legSpreadX, -legSpreadZ],
    [-legSpreadX, legSpreadZ],
    [legSpreadX, legSpreadZ],
  ];
  legSockets.forEach(([lx, lz]) => {
    const pivot = new THREE.Group();
    pivot.position.set(lx, legHeight, lz);
    const leg = new THREE.Mesh(legGeo, coatMat);
    leg.position.set(0, -legHeight * 0.5 + 0.05, 0);
    leg.castShadow = castShadow;
    pivot.add(leg);
    const hoof = new THREE.Mesh(bank.kuduHoof, bank.hoofMat);
    hoof.position.set(0, -legHeight + 0.04, 0);
    pivot.add(hoof);
    root.add(pivot);
    legPivots.push(pivot);
  });

  // Articulated tail pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, torsoY + 0.06, isKudu ? 0.62 : 0.48);
  const tailMesh = new THREE.Mesh(bank.kuduTail, isKudu ? bank.paleBellyMat : bank.darkAccentMat);
  tailMesh.position.set(0, -0.12, 0.04);
  tailMesh.rotation.x = Math.PI - 0.25;
  tailPivot.add(tailMesh);
  root.add(tailPivot);

  // Articulated neck + head + ears + horns pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, torsoY + 0.08, isKudu ? -0.46 : -0.36);

  const neck = new THREE.Mesh(isKudu ? bank.kuduNeck : bank.impalaNeck, coatMat);
  const neckH = isKudu ? 0.52 : 0.4;
  neck.position.set(0, neckH * 0.48, -0.12);
  neck.rotation.x = 0.42;
  neck.castShadow = castShadow;
  headPivot.add(neck);

  const headMount = new THREE.Group();
  headMount.position.set(0, neckH * 0.92, -0.25);

  const cranium = new THREE.Mesh(isKudu ? bank.kuduHead : bank.impalaHead, coatMat);
  headMount.add(cranium);

  const snout = new THREE.Mesh(bank.kuduSnout, coatMat);
  snout.position.set(0, -0.04, isKudu ? -0.21 : -0.16);
  snout.rotation.x = 0.28;
  if (!isKudu) snout.scale.set(0.8, 0.8, 0.78);
  headMount.add(snout);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(bank.kuduEar, isKudu ? coatMat : bank.darkAccentMat);
    ear.position.set(side * (isKudu ? 0.11 : 0.085), 0.14, 0.06);
    ear.rotation.set(-0.22, 0, -side * 0.48);
    if (!isKudu) ear.scale.set(0.8, 0.8, 0.8);
    headMount.add(ear);

    if (isMale) {
      const hornGeo = isKudu ? bank.kuduHornSpiral : bank.impalaHornLyre;
      const horn = new THREE.Mesh(hornGeo, bank.hornMat);
      horn.position.set(side * (isKudu ? 0.045 : 0.035), 0.08, 0.03);
      if (side < 0) horn.scale.x = -1;
      horn.rotation.x = isBushbuck ? -0.35 : -0.16;
      if (isBushbuck) horn.scale.setScalar(0.62);
      headMount.add(horn);
    }
  }

  headPivot.add(headMount);
  root.add(headPivot);
  return { root, headPivot, tailPivot, legPivots, wingPivots: [] };
}

function buildGuineafowlMesh(
  bank: WildlifeGeometryBank,
  castShadow: boolean,
): { root: THREE.Group; headPivot: THREE.Group; tailPivot: null; legPivots: THREE.Group[]; wingPivots: THREE.Group[] } {
  const root = new THREE.Group();

  const body = new THREE.Mesh(bank.birdBody, bank.guineaBodyMat);
  body.position.set(0, 0.28, 0);
  body.castShadow = castShadow;
  root.add(body);

  const wingPivots: THREE.Group[] = [];
  const legPivots: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wingPivot = new THREE.Group();
    wingPivot.position.set(side * 0.1, 0.29, 0.02);
    const wing = new THREE.Mesh(bank.birdWing, bank.paleBellyMat);
    wing.position.set(side * 0.045, 0, 0);
    wingPivot.add(wing);
    root.add(wingPivot);
    wingPivots.push(wingPivot);

    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.055, 0.2, 0.02);
    const leg = new THREE.Mesh(bank.birdLeg, bank.darkAccentMat);
    leg.position.y = -0.11;
    legPivot.add(leg);
    root.add(legPivot);
    legPivots.push(legPivot);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.34, -0.16);

  const neck = new THREE.Mesh(bank.birdNeck, bank.guineaBodyMat);
  neck.position.set(0, 0.08, -0.02);
  neck.rotation.x = 0.25;
  headPivot.add(neck);

  const head = new THREE.Mesh(bank.birdHead, bank.paleBellyMat);
  head.position.set(0, 0.18, -0.05);
  headPivot.add(head);

  const wattle = new THREE.Mesh(bank.birdBeak, bank.guineaWattleMat);
  wattle.position.set(0, 0.16, -0.11);
  headPivot.add(wattle);

  root.add(headPivot);
  return { root, headPivot, tailPivot: null, legPivots, wingPivots };
}

export class WildlifeSystem {
  public readonly root = new THREE.Group();
  private bank: WildlifeGeometryBank;
  private actors: WildlifeActor[] = [];
  private isSoftwareGl: boolean;
  private targetCount: number;
  private previousPlayerX: number | null = null;
  private previousPlayerZ: number | null = null;

  constructor(scene: THREE.Scene, isSoftwareGl: boolean, targetCount = 24, seedRng?: () => number) {
    this.isSoftwareGl = isSoftwareGl;
    this.targetCount = targetCount;
    this.root.name = 'rural_wildlife_group';
    this.bank = buildGeometryBank();
    this.reroll(seedRng);
    scene.add(this.root);
  }

  private clearActors(): void {
    for (const actor of this.actors) {
      this.root.remove(actor.root);
    }
    this.actors.length = 0;
  }

  public reroll(rng: () => number = Math.random): void {
    this.clearActors();
    const spawns = generateWildlifePlacements(this.targetCount, rng);
    const castShadow = !this.isSoftwareGl;

    spawns.forEach((sp, idx) => {
      const built =
        sp.species === 'guineafowl'
          ? buildGuineafowlMesh(this.bank, castShadow)
          : buildAntelopeMesh(this.bank, sp.species, sp.isMale, castShadow);

      built.root.position.set(sp.x, sp.y, sp.z);
      built.root.rotation.y = sp.heading;
      built.root.scale.setScalar(sp.scale);
      this.root.add(built.root);

      const baseHeadPitch = sp.species === 'guineafowl' ? 0.18 : 0.28;
      this.actors.push({
        species: sp.species,
        region: sp.region,
        root: built.root,
        headPivot: built.headPivot,
        tailPivot: built.tailPivot,
        legPivots: built.legPivots,
        wingPivots: built.wingPivots,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        baseHeading: sp.heading,
        baseHeadPitch,
        phase: idx * 1.37 + rng() * 2.5,
        grazeCycleSpeed: sp.species === 'guineafowl' ? 2.4 : 0.65 + rng() * 0.45,
        alertBlend: 0,
        homeX: sp.x,
        homeZ: sp.z,
        velocityX: 0,
        velocityZ: 0,
        flightTimer: 0,
        previousX: sp.x,
        previousZ: sp.z,
        collisionCooldown: 0,
        impactRecoveryTimer: 0,
      });
    });
  }

  public update(
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    preset: GraphicsPreset,
    hidden = false,
  ): void {
    if (hidden) {
      this.root.visible = false;
      return;
    }
    this.root.visible = true;

    const cullDist = preset === 'low' ? 175 : preset === 'medium' ? 255 : 340;
    const cullSq = cullDist * cullDist;
    const safeDt = Math.min(0.1, Math.max(0.001, dt));
    const dampK = 1 - Math.exp(-4.5 * safeDt);
    const playerVelocityX = this.previousPlayerX === null ? 0 : (playerX - this.previousPlayerX) / safeDt;
    const playerVelocityZ = this.previousPlayerZ === null ? 0 : (playerZ - this.previousPlayerZ) / safeDt;
    this.previousPlayerX = playerX;
    this.previousPlayerZ = playerZ;

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      a.previousX = a.x;
      a.previousZ = a.z;
      a.collisionCooldown = Math.max(0, a.collisionCooldown - safeDt);
      a.impactRecoveryTimer = Math.max(0, a.impactRecoveryTimer - safeDt);
      const dx = a.x - playerX;
      const dz = a.z - playerZ;
      const distSq = dx * dx + dz * dz;

      if (distSq > cullSq) {
        a.root.visible = false;
        continue;
      }
      a.root.visible = true;

      // Wildlife detects an approaching vehicle, flees, then gradually returns to its home range.
      const motion = stepWildlifeMotion({
        x: a.x, z: a.z, heading: a.baseHeading,
        velocityX: a.velocityX, velocityZ: a.velocityZ,
        alert: a.alertBlend, flightTimer: a.flightTimer,
      }, {
        species: a.species, homeX: a.homeX, homeZ: a.homeZ,
        playerX, playerZ, playerVelocityX, playerVelocityZ,
        dt: safeDt, phase: a.phase, elapsed,
        impactRecoveryTimer: a.impactRecoveryTimer,
      });
      const habitatMotion = resolveWildlifeHabitatMovement(
        a.x, a.z, motion.x, motion.z, motion.velocityX, motion.velocityZ,
        isValidWildlifeRoadsideSpot,
      );
      a.x = habitatMotion.x;
      a.z = habitatMotion.z;
      a.baseHeading = habitatMotion.blocked
        ? Math.atan2(-habitatMotion.velocityX, -habitatMotion.velocityZ)
        : motion.heading;
      a.velocityX = habitatMotion.velocityX;
      a.velocityZ = habitatMotion.velocityZ;
      a.alertBlend = motion.alert;
      a.flightTimer = motion.flightTimer;
      a.y = groundHeightAt(a.x, a.z);
      a.root.position.set(a.x, a.y, a.z);
      a.root.rotation.y = a.baseHeading;
      const isAlert = a.alertBlend > 0.08;
      const locomotionSpeed = Math.hypot(a.velocityX, a.velocityZ);
      const isBird = a.species === 'guineafowl';
      const gaitFrequency = isBird
        ? 5.2 + Math.min(1, locomotionSpeed / 3.2) * 2.6
        : 3.2 + Math.min(1, locomotionSpeed / 7) * 3.8;
      const gaitAmplitude = isBird
        ? (locomotionSpeed > 0.2 ? 0.16 + Math.min(1, locomotionSpeed / 3.2) * 0.22 : 0.035)
        : (locomotionSpeed > 0.35 ? 0.12 + Math.min(1, locomotionSpeed / 7) * 0.48 : 0.025);
      for (let legIndex = 0; legIndex < a.legPivots.length; legIndex++) {
        const diagonalPhase = legIndex === 0 || legIndex === 3 ? 0 : Math.PI;
        a.legPivots[legIndex].rotation.x =
          Math.sin(elapsed * gaitFrequency + a.phase + diagonalPhase) *
          gaitAmplitude * (a.alertBlend > 0.2 ? 1.15 : 1);
      }

      if (a.species === 'guineafowl') {
        const wingFlight = a.flightTimer > 0 ? 1 : a.alertBlend * 0.25;
        const wingBeat = Math.sin(elapsed * (a.flightTimer > 0 ? 17 : 5) + a.phase);
        for (let wingIndex = 0; wingIndex < a.wingPivots.length; wingIndex++) {
          const side = wingIndex === 0 ? -1 : 1;
          a.wingPivots[wingIndex].rotation.z = side * (0.08 + wingBeat * 0.72 * wingFlight);
          a.wingPivots[wingIndex].rotation.x = wingFlight * 0.12;
        }
        const peck = Math.max(0, Math.sin(elapsed * a.grazeCycleSpeed + a.phase));
        a.headPivot.rotation.x = -0.15 - peck * 0.55 * (1 - a.alertBlend);
        a.headPivot.rotation.y = Math.sin(elapsed * 1.4 + a.phase) * 0.25;
      } else {
        const grazeWave = Math.sin(elapsed * a.grazeCycleSpeed + a.phase);
        const grazeDip = grazeWave > 0.25 ? (grazeWave - 0.25) * 0.95 : 0;
        const alertLift = a.alertBlend * 0.22;
        a.headPivot.rotation.x = -grazeDip * (1 - a.alertBlend) + alertLift;
        a.headPivot.rotation.y = Math.sin(elapsed * 0.45 + a.phase) * (0.12 + 0.16 * a.alertBlend);
        if (a.tailPivot) {
          a.tailPivot.rotation.z = Math.sin(elapsed * 3.8 + a.phase) * 0.18;
        }
      }
    }
  }

  public getActors(): readonly WildlifeActor[] {
    return this.actors;
  }

  /** Register a single non-graphic impact response and temporarily prevent repeat hits. */
  public registerImpact(actor: WildlifeActor, awayX: number, awayZ: number, impactSpeedMs: number): void {
    if (!this.actors.includes(actor) || actor.collisionCooldown > 0) return;
    const length = Math.hypot(awayX, awayZ) || 1;
    actor.collisionCooldown = 3.2;
    actor.impactRecoveryTimer = 1.6;
    actor.alertBlend = 1;
    actor.flightTimer = 2.2;
    const escapeImpulse = getWildlifeImpactImpulse(actor.species, impactSpeedMs);
    actor.velocityX = (awayX / length) * escapeImpulse;
    actor.velocityZ = (awayZ / length) * escapeImpulse;
    actor.baseHeading = Math.atan2(-actor.velocityX, -actor.velocityZ);
  }

  public getStatus(): {
    totalCount: number;
    visibleCount: number;
    northernGatewayCount: number;
    highlandsCount: number;
    speciesBreakdown: Record<WildlifeSpecies, number>;
    spawns: Array<{ species: WildlifeSpecies; region: WildlifeRegion; x: number; y: number; z: number }>;
  } {
    let visibleCount = 0;
    let northernGatewayCount = 0;
    let highlandsCount = 0;
    const speciesBreakdown: Record<WildlifeSpecies, number> = {
      kudu: 0,
      impala: 0,
      bushbuck: 0,
      guineafowl: 0,
    };
    const spawns: Array<{ species: WildlifeSpecies; region: WildlifeRegion; x: number; y: number; z: number }> = [];

    for (const a of this.actors) {
      if (a.root.visible) visibleCount++;
      if (a.region === 'northernGateway') northernGatewayCount++;
      else highlandsCount++;
      speciesBreakdown[a.species]++;
      spawns.push({ species: a.species, region: a.region, x: a.x, y: a.y, z: a.z });
    }

    return {
      totalCount: this.actors.length,
      visibleCount,
      northernGatewayCount,
      highlandsCount,
      speciesBreakdown,
      spawns,
    };
  }

  public dispose(): void {
    this.clearActors();
    for (const g of this.bank.geos) g.dispose();
    for (const m of this.bank.mats) m.dispose();
  }
}
