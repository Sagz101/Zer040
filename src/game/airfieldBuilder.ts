import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import { LANDING_SITES, LANDMARKS } from './worldData';

export interface AirfieldComplexAnimationHooks {
  windsockPivots: THREE.Group[];
  windsockCones: THREE.Mesh[];
}

function addLowProfileEdgeLights(
  group: THREE.Group,
  centerX: number,
  centerZ: number,
  halfW: number,
  halfL: number,
  elevationY: number,
  stepZ: number,
  edgeMat: THREE.MeshStandardMaterial,
  housingMat: THREE.MeshStandardMaterial,
): void {
  const baseGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.18, 8);
  const lensGeo = new THREE.SphereGeometry(0.12, 8, 6);
  for (let rz = -halfL + 6; rz <= halfL - 6; rz += stepZ) {
    for (const side of [-1, 1]) {
      const fx = centerX + side * (halfW + 0.55);
      const fz = centerZ + rz;
      const base = new THREE.Mesh(baseGeo, housingMat);
      base.position.set(fx, elevationY + 0.09, fz);
      base.castShadow = true;
      const lens = new THREE.Mesh(lensGeo, edgeMat);
      lens.position.set(fx, elevationY + 0.21, fz);
      group.add(base, lens);
    }
  }
}

function addThresholdLightBar(
  group: THREE.Group,
  centerX: number,
  zPos: number,
  halfW: number,
  elevationY: number,
  lightMat: THREE.MeshStandardMaterial,
  housingMat: THREE.MeshStandardMaterial,
): void {
  const baseGeo = new THREE.CylinderGeometry(0.11, 0.14, 0.14, 8);
  const lensGeo = new THREE.BoxGeometry(0.24, 0.12, 0.18);
  for (let xOff = -halfW + 1.5; xOff <= halfW - 1.5; xOff += 3.2) {
    const base = new THREE.Mesh(baseGeo, housingMat);
    base.position.set(centerX + xOff, elevationY + 0.07, zPos);
    const lens = new THREE.Mesh(lensGeo, lightMat);
    lens.position.set(centerX + xOff, elevationY + 0.16, zPos);
    group.add(base, lens);
  }
}

function addApproachLightMasts(
  group: THREE.Group,
  centerX: number,
  startZ: number,
  stepDirZ: 1 | -1,
  count: number,
  spacingM: number,
  elevationY: number,
  mastMat: THREE.MeshStandardMaterial,
  bulbMat: THREE.MeshStandardMaterial,
): void {
  const lampHeadMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.5, metalness: 0.65 });
  for (let i = 0; i < count; i++) {
    const z = startZ + stepDirZ * (i * spacingM);
    const poleH = 1.15 + (i / Math.max(1, count - 1)) * 1.45;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.068, poleH, 6), mastMat);
    pole.position.set(centerX, elevationY + poleH * 0.5, z);
    pole.castShadow = true;
    group.add(pole);

    const crossbarW = i === 0 ? 3.2 : 1.9;
    const crossbar = new THREE.Mesh(new THREE.BoxGeometry(crossbarW, 0.06, 0.08), mastMat);
    crossbar.position.set(centerX, elevationY + poleH, z);
    crossbar.castShadow = true;
    group.add(crossbar);

    const offsets = i === 0 ? [-1.3, -0.65, 0, 0.65, 1.3] : [-0.75, 0, 0.75];
    for (const ox of offsets) {
      const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.16, 8), lampHeadMat);
      pod.rotation.x = Math.PI / 2;
      pod.position.set(centerX + ox, elevationY + poleH + 0.05, z);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), bulbMat);
      bulb.position.set(centerX + ox, elevationY + poleH + 0.05, z + stepDirZ * 0.06);
      group.add(pod, bulb);
    }
  }
}

function addPapiArray(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
): void {
  const boxMat = new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.55, metalness: 0.6 });
  const redLens = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2424,
    emissiveIntensity: 2.3,
  });
  const whiteLens = new THREE.MeshStandardMaterial({
    color: 0xfefce8,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.3,
  });

  for (let i = 0; i < 4; i++) {
    const px = x - i * 1.15;
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.4, 6), boxMat);
    legL.position.set(px - 0.25, y + 0.2, z);
    const legR = legL.clone();
    legR.position.x = px + 0.25;
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.34, 0.55), boxMat);
    housing.position.set(px, y + 0.45, z);
    housing.castShadow = true;
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.16, 0.08), i < 2 ? whiteLens : redLens);
    lens.position.set(px, y + 0.45, z - 0.26);
    group.add(legL, legR, housing, lens);
  }
}

function createWindsockAssembly(x: number, y: number, z: number): {
  root: THREE.Group;
  swivelPivot: THREE.Group;
  coneMesh: THREE.Mesh;
} {
  const root = new THREE.Group();
  root.position.set(x, y, z);

  const whitePoleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4, metalness: 0.35 });
  const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 });

  for (let seg = 0; seg < 6; seg++) {
    const h = 0.72;
    const rBot = 0.095 - seg * 0.008;
    const rTop = rBot - 0.007;
    const piece = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 8),
      seg % 2 === 0 ? orangeMat : whitePoleMat,
    );
    piece.position.y = h * 0.5 + seg * h;
    piece.castShadow = true;
    root.add(piece);
  }

  const swivelPivot = new THREE.Group();
  swivelPivot.position.set(0, 4.35, 0);
  root.add(swivelPivot);

  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), whitePoleMat);
  arm.rotation.x = Math.PI / 2;
  arm.position.z = 0.22;
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.022, 6, 12), whitePoleMat);
  hoop.position.set(0, 0, 0.44);
  swivelPivot.add(arm, hoop);

  const coneGeo = new THREE.CylinderGeometry(0.11, 0.24, 1.55, 12, 1, true);
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, 0.78);
  const coneMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x9a3412,
    emissiveIntensity: 0.22,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const coneMesh = new THREE.Mesh(coneGeo, coneMat);
  coneMesh.position.set(0, -0.06, 0.44);
  coneMesh.rotation.x = 0.18;
  coneMesh.castShadow = true;
  swivelPivot.add(coneMesh);

  return { root, swivelPivot, coneMesh };
}

function addChisambaFuelDepot(group: THREE.Group, x: number, z: number, textures: ProceduralTextureSet): void {
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xa49e92,
    map: textures.apronConcrete,
    roughness: 0.88,
  });
  const tankMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.28,
    metalness: 0.24,
    clearcoat: 0.45,
  });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.75 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.16, 13.5), concreteMat);
  pad.position.set(x, 0.08, z);
  pad.receiveShadow = true;
  group.add(pad);

  for (const tz of [-3.2, 3.2]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 6.2, 16), tankMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(x - 0.8, 1.85, z + tz);
    tank.castShadow = true;
    tank.receiveShadow = true;

    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.42, 16), hazardMat);
    band.rotation.z = Math.PI / 2;
    band.position.set(x - 0.8, 1.85, z + tz);

    for (const sx of [-2.4, 0.8]) {
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.9, 2.2), concreteMat);
      saddle.position.set(x + sx, 0.55, z + tz);
      group.add(saddle);
    }
    group.add(tank, band);
  }

  const manifold = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.5, 4.6), pipeMat);
  manifold.position.set(x + 3.2, 0.85, z);
  manifold.castShadow = true;
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 6.0), hazardMat);
  canopy.position.set(x + 3.2, 2.95, z);
  canopy.castShadow = true;
  for (const pz of [-2.4, 2.4]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 8), pipeMat);
    post.position.set(x + 3.2, 1.5, z + pz);
    group.add(post);
  }
  group.add(manifold, canopy);
}

/**
 * Builds the upgraded Chisamba Departure Airfield (RWY 18/36):
 * Cleared red-earth shoulders, ICAO markings, chevron concrete blast pads,
 * shadow-casting approach light masts, parallel apron taxiways, PAPI lights,
 * fuel depot, and animated windsock.
 */
export function buildChisambaAirfieldComplex(
  airstripSec: THREE.Group,
  textures: ProceduralTextureSet,
  tarmacMat: THREE.Material,
  animHooks: AirfieldComplexAnimationHooks,
): void {
  const redEarthMat = new THREE.MeshStandardMaterial({
    map: textures.redEarthShoulder,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const blastMat = new THREE.MeshStandardMaterial({
    map: textures.blastPad,
    roughnessMap: textures.roadRoughness,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const apronMat = new THREE.MeshStandardMaterial({
    map: textures.apronConcrete,
    roughnessMap: textures.roadRoughness,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const runwayMat = new THREE.MeshStandardMaterial({
    map: textures.runwayChisamba,
    roughnessMap: textures.roadRoughness,
    roughness: 0.80,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // 1. Cleared graded red-earth laterite safety bed framing the extended runway, blast pads & aprons
  const redShoulder = new THREE.Mesh(new THREE.PlaneGeometry(126, 382), redEarthMat);
  redShoulder.rotation.x = -Math.PI / 2;
  redShoulder.position.set(0, 0.012, -541);
  redShoulder.receiveShadow = true;
  airstripSec.add(redShoulder);

  // 2. Concrete West & East aircraft parking aprons + paved cross-taxiways linking Runway 18/36 (320m x 30m)
  const westApron = new THREE.Mesh(new THREE.PlaneGeometry(36, 298), apronMat);
  westApron.rotation.x = -Math.PI / 2;
  westApron.position.set(-36, 0.022, -528);
  westApron.receiveShadow = true;

  const eastApron = new THREE.Mesh(new THREE.PlaneGeometry(32, 294), apronMat);
  eastApron.rotation.x = -Math.PI / 2;
  eastApron.position.set(34, 0.022, -528);
  eastApron.receiveShadow = true;
  airstripSec.add(westApron, eastApron);

  const taxiYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.62 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1f2730, roughness: 0.5, metalness: 0.65 });
  const blueTaxiMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.75,
  });

  for (const tz of [-386, -488, -596, -674]) {
    const link = new THREE.Mesh(new THREE.PlaneGeometry(46, 11), tarmacMat);
    link.rotation.x = -Math.PI / 2;
    link.position.set(0, 0.025, tz);
    link.receiveShadow = true;
    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(40, 0.28), taxiYellowMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(0, 0.035, tz);
    airstripSec.add(link, centerLine);

    // Double yellow hold-short bars on West & East taxiway entrances before runway edge (±15m)
    for (const side of [-1, 1]) {
      const hx = side * 17.2;
      const bar1 = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 9.6), taxiYellowMat);
      bar1.rotation.x = -Math.PI / 2;
      bar1.position.set(hx, 0.036, tz);
      const bar2 = bar1.clone();
      bar2.position.x = hx + side * 0.48;
      airstripSec.add(bar1, bar2);

      for (const ez of [-5.2, 5.2]) {
        const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 6), housingMat);
        stake.position.set(side * 19.2, 0.11, tz + ez);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), blueTaxiMat);
        bulb.position.set(side * 19.2, 0.24, tz + ez);
        airstripSec.add(stake, bulb);
      }
    }
  }

  // Parallel taxiway spine lines on West & East aprons
  for (const ax of [-24, 24]) {
    const spine = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 284), taxiYellowMat);
    spine.rotation.x = -Math.PI / 2;
    spine.position.set(ax, 0.034, -528);
    airstripSec.add(spine);
  }

  // 3. Main ICAO Runway 18 / 36 (30m x 320m at z = -530, spanning z = -690 to -370)
  const runway = new THREE.Mesh(new THREE.PlaneGeometry(30, 320), runwayMat);
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, 0.032, -530);
  runway.receiveShadow = true;
  airstripSec.add(runway);

  // 4. Concrete Overrun / Blast Pads with yellow chevrons at North (-714..-690) & South (-370..-350) thresholds
  const northBlast = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), blastMat);
  northBlast.rotation.x = -Math.PI / 2;
  northBlast.position.set(0, 0.028, -702);
  northBlast.receiveShadow = true;

  const southBlast = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), blastMat);
  southBlast.rotation.x = -Math.PI / 2;
  southBlast.rotation.z = Math.PI;
  southBlast.position.set(0, 0.028, -360);
  southBlast.receiveShadow = true;
  airstripSec.add(northBlast, southBlast);

  // 5. Shadow-casting MALSR Approach Light Masts off North threshold (18) + flush threshold bar lights
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xd9a01b, roughness: 0.45, metalness: 0.45 });
  const whiteStrobeMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.1,
  });
  const greenThreshMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.0,
  });
  const whiteEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfef08a,
    emissiveIntensity: 1.5,
  });

  addApproachLightMasts(airstripSec, 0, -718, -1, 5, 7.0, 0.028, mastMat, whiteStrobeMat);
  addThresholdLightBar(airstripSec, 0, -690.3, 15, 0.03, greenThreshMat, housingMat);
  addThresholdLightBar(airstripSec, 0, -369.7, 15, 0.03, greenThreshMat, housingMat);
  addLowProfileEdgeLights(airstripSec, 0, -530, 15, 160, 0.02, 20, whiteEdgeMat, housingMat);

  // 6. 4-Unit PAPI arrays flanking RWY 18 & RWY 36 aiming zones + Animated Windsock + Fuel Farm
  addPapiArray(airstripSec, -18.2, 0.02, -656);
  addPapiArray(airstripSec, 21.8, 0.02, -404);

  const windsock = createWindsockAssembly(-16.5, 0.02, -458);
  airstripSec.add(windsock.root);
  animHooks.windsockPivots.push(windsock.swivelPivot);
  animHooks.windsockCones.push(windsock.coneMesh);

  addChisambaFuelDepot(airstripSec, -54, -424, textures);
}

/**
 * Builds upgraded Lakeshore (RWY 05/23) or Highland (RWY 09/27) landing strip
 * with cleared red-earth shoulders, concrete blast pads, ICAO numerals,
 * shadow-casting approach light masts, PAPI boxes, and animated windsock.
 */
export function buildDestinationRunwayComplex(
  siteId: 'lakeside' | 'highland',
  targetGroup: THREE.Group,
  textures: ProceduralTextureSet,
  animHooks: AirfieldComplexAnimationHooks,
): void {
  const site = LANDING_SITES[siteId];
  const isLake = siteId === 'lakeside';
  const rwyW = site.halfW * 2;
  const rwyL = site.halfL * 2;
  const baseY = site.elevationY;

  const redEarthMat = new THREE.MeshStandardMaterial({
    map: textures.redEarthShoulder,
    roughness: 0.94,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });
  const blastMat = new THREE.MeshStandardMaterial({
    map: textures.blastPad,
    roughnessMap: textures.roadRoughness,
    roughness: 0.84,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const runwayMat = new THREE.MeshStandardMaterial({
    map: isLake ? textures.runwayLakeshore : textures.runwayHighland,
    roughnessMap: textures.roadRoughness,
    roughness: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  // Cleared red-earth laterite shoulder staying cleanly inside each terrace plateau
  const shoulderW = isLake ? 44 : 34;
  const shoulderL = isLake ? 256 : 136;
  const shoulderCenterZ = isLake ? site.z : site.z;
  const shoulder = new THREE.Mesh(new THREE.PlaneGeometry(shoulderW, shoulderL), redEarthMat);
  shoulder.rotation.x = -Math.PI / 2;
  shoulder.position.set(site.x, baseY + 0.015, shoulderCenterZ);
  shoulder.receiveShadow = true;
  targetGroup.add(shoulder);

  // Main ICAO asphalt runway surface
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(rwyW, rwyL), runwayMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(site.x, baseY + 0.04, site.z);
  strip.receiveShadow = true;
  targetGroup.add(strip);

  // North & South concrete overrun / blast pads
  const northPadLen = isLake ? 12 : 6;
  const southPadLen = isLake ? 12 : 8;
  const northPad = new THREE.Mesh(new THREE.PlaneGeometry(rwyW, northPadLen), blastMat);
  northPad.rotation.x = -Math.PI / 2;
  northPad.position.set(site.x, baseY + 0.032, site.z - site.halfL - northPadLen * 0.5);
  northPad.receiveShadow = true;

  const southPad = new THREE.Mesh(new THREE.PlaneGeometry(rwyW, southPadLen), blastMat);
  southPad.rotation.x = -Math.PI / 2;
  southPad.rotation.z = Math.PI;
  southPad.position.set(site.x, baseY + 0.032, site.z + site.halfL + southPadLen * 0.5);
  southPad.receiveShadow = true;
  targetGroup.add(northPad, southPad);

  const housingMat = new THREE.MeshStandardMaterial({ color: 0x1f2730, roughness: 0.5, metalness: 0.65 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0xd9a01b, roughness: 0.45, metalness: 0.45 });
  const approachBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 2.1,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: isLake ? 0x22c55e : 0xf59e0b,
    emissive: isLake ? 0x22c55e : 0xf59e0b,
    emissiveIntensity: 1.85,
    roughness: 0.25,
  });
  const threshMat = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 2.1,
  });

  // Low-profile edge lights & green threshold lights
  addLowProfileEdgeLights(targetGroup, site.x, site.z, site.halfW, site.halfL, baseY + 0.02, 20, edgeMat, housingMat);
  addThresholdLightBar(targetGroup, site.x, site.z - site.halfL - 0.3, site.halfW, baseY + 0.03, threshMat, housingMat);
  addThresholdLightBar(targetGroup, site.x, site.z + site.halfL + 0.3, site.halfW, baseY + 0.03, threshMat, housingMat);

  // Shadow-casting approach light masts off thresholds
  if (isLake) {
    addApproachLightMasts(targetGroup, site.x, site.z - site.halfL - 4, -1, 3, 6.2, baseY + 0.03, mastMat, approachBulbMat);
    addApproachLightMasts(targetGroup, site.x, site.z + site.halfL + 4, 1, 3, 6.2, baseY + 0.03, mastMat, approachBulbMat);
  } else {
    addApproachLightMasts(targetGroup, site.x, site.z + site.halfL + 3.5, 1, 2, 5.2, baseY + 0.03, mastMat, approachBulbMat);
  }

  // 4-Box PAPI + Animated Windsock
  addPapiArray(targetGroup, site.x - site.halfW - 2.6, baseY + 0.02, site.z - site.halfL + 28);
  const windsock = createWindsockAssembly(
    site.x - site.halfW - 4.2,
    baseY + 0.02,
    site.z + (isLake ? 22 : 12),
  );
  targetGroup.add(windsock.root);
  animHooks.windsockPivots.push(windsock.swivelPivot);
  animHooks.windsockCones.push(windsock.coneMesh);
}

/**
 * Ensures the runway landing site reference remains statically valid against LANDMARKS.
 */
export function getChisambaRunwayBounds(): { x: number; z: number; halfW: number; halfL: number } {
  return { x: LANDMARKS.dornierPad.x, z: -530, halfW: 15, halfL: 160 };
}
