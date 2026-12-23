import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BoostFxId, CollectibleKind, LiveryId, OutfitId, PlateStyleId, RingType } from '../types/game';
import { RoadObstacleKind } from './worldData';
import { ProceduralTextureSet } from './textures';

import {
  type CharacterBuildOpts,
  type CharacterClipName,
  type CharacterExpression,
  type PedestrianReactionKind,
  type PlayerCharacterRig,
  SHARED_SKINNED_CHAR_MAT,
  buildAnatomicalCharacterRig,
  getPedestrianDiversityPreset,
  playCharacterClip,
  posePlayerCharacter,
  setCharacterExpression,
  swapSkinnedCharacterOutfit,
} from './characterRig';

export type {
  CharacterBuildOpts,
  CharacterClipName,
  CharacterExpression,
  PedestrianReactionKind,
  PlayerCharacterRig,
};
export { playCharacterClip, posePlayerCharacter, setCharacterExpression };

export interface PlayerCarRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  brakeLights: THREE.MeshStandardMaterial;
  bodyMesh: THREE.Mesh;
  windshieldCracks?: THREE.Group;
  driverDoorPivot: THREE.Group;
  passengerDoorPivot: THREE.Group;
  seatMount: THREE.Group;
  passengerSeatMount: THREE.Group;
  steeringWheel: THREE.Group;
  boostFlames: THREE.Mesh[];
  rocketPods?: THREE.Group;
  wipers?: THREE.Group[];
  brakeRotorMat?: THREE.MeshStandardMaterial;
}

/**
 * Apply reversible, localised front-end deformation to the player's main body panel.
 * The pristine vertex positions are cached once, so each frame is derived from the
 * original geometry rather than accumulating floating-point deformation.
 */
/** Update glass fracture visibility and tyre/suspension stance from component condition. */
export function applyPlayerCarComponentDamageVisual(
  rig: Pick<PlayerCarRig, 'wheels' | 'frontSteerPivots' | 'windshieldCracks'>,
  tyreHealth: number,
  suspensionHealth: number,
  bodyHealth: number,
): void {
  const tyre = THREE.MathUtils.clamp(tyreHealth / 100, 0, 1);
  const suspension = THREE.MathUtils.clamp(suspensionHealth / 100, 0, 1);
  const body = THREE.MathUtils.clamp(bodyHealth / 100, 0, 1);
  for (const wheel of rig.wheels) {
    if (!wheel.userData.damageBaseScale) wheel.userData.damageBaseScale = wheel.scale.toArray();
    const base = wheel.userData.damageBaseScale as [number, number, number];
    const flatFactor = 0.72 + tyre * 0.28;
    wheel.scale.set(base[0], base[1] * flatFactor, base[2]);
  }
  rig.frontSteerPivots.forEach((pivot) => {
    if (pivot.userData.damageBaseY === undefined) pivot.userData.damageBaseY = pivot.position.y;
    pivot.position.y = (pivot.userData.damageBaseY as number) - (1 - suspension) * 0.13;
  });
  if (rig.windshieldCracks) {
    const line = rig.windshieldCracks.children[0] as THREE.LineSegments | undefined;
    const material = line?.material as THREE.LineBasicMaterial | undefined;
    if (material) {
      material.opacity = THREE.MathUtils.clamp((1 - body) * 1.35, 0, 0.9);
      material.visible = material.opacity > 0.025;
    }
  }
}

export function applyPlayerCarCrumpleVisual(
  rig: Pick<PlayerCarRig, 'bodyMesh'>,
  crumpleLevel: number,
  impactNormal?: { x: number; y: number; z: number } | null,
  vehicleHeading = 0,
): void {
  const mesh = rig.bodyMesh;
  const geometry = mesh.geometry;
  const position = geometry.getAttribute('position');
  if (!position || position.itemSize < 3) return;

  let base = mesh.userData.crumpleBasePositions as Float32Array | undefined;
  if (!base || base.length !== position.count * 3) {
    base = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) {
      base[i * 3] = position.getX(i);
      base[i * 3 + 1] = position.getY(i);
      base[i * 3 + 2] = position.getZ(i);
    }
    mesh.userData.crumpleBasePositions = base;
  }

  const amount = THREE.MathUtils.clamp(Number.isFinite(crumpleLevel) ? crumpleLevel : 0, 0, 1);
  const normal = impactNormal && Number.isFinite(impactNormal.x + impactNormal.z) ? impactNormal : null;
  const worldNx = normal?.x ?? 0;
  const worldNz = normal?.z ?? -1;
  // Convert the obstacle-to-vehicle normal into the vehicle's local frame.
  const localNx = Math.cos(vehicleHeading) * worldNx - Math.sin(vehicleHeading) * worldNz;
  const localNz = Math.sin(vehicleHeading) * worldNx + Math.cos(vehicleHeading) * worldNz;
  const hitX = -localNx;
  const hitZ = -localNz;
  const zone = Math.abs(hitX) > Math.abs(hitZ) ? (hitX < 0 ? 'left' : 'right') : (hitZ < 0 ? 'front' : 'rear');
  const previousKey = `${amount.toFixed(3)}:${zone}`;
  if (mesh.userData.crumpleApplied === previousKey) return;

  let bounds = mesh.userData.crumpleBaseBounds as { minX: number; maxX: number; minZ: number; maxZ: number; minY: number } | undefined;
  if (!bounds) {
    geometry.computeBoundingBox();
    const box = geometry.boundingBox;
    if (!box) return;
    bounds = { minX: box.min.x, maxX: box.max.x, minZ: box.min.z, maxZ: box.max.z, minY: box.min.y };
    mesh.userData.crumpleBaseBounds = bounds;
  }
  const depth = Math.max(0.01, bounds.maxZ - bounds.minZ);
  const width = Math.max(0.01, bounds.maxX - bounds.minX);
  const dentDepth = 0.34 * amount;
  const sideSign = hitX < 0 ? -1 : 1;

  for (let i = 0; i < position.count; i++) {
    const x = base[i * 3];
    const y = base[i * 3 + 1];
    const z = base[i * 3 + 2];
    let weight = 0;
    if (zone === 'front') weight = THREE.MathUtils.clamp((bounds.minZ + depth * 0.32 - z) / (depth * 0.32), 0, 1);
    else if (zone === 'rear') weight = THREE.MathUtils.clamp((z - (bounds.maxZ - depth * 0.32)) / (depth * 0.32), 0, 1);
    else weight = THREE.MathUtils.clamp((sideSign * x - width * 0.18) / (width * 0.32), 0, 1);
    const verticalWeight = THREE.MathUtils.clamp((y - bounds.minY) / 0.85, 0, 1);
    const dent = dentDepth * weight * (0.4 + verticalWeight * 0.6);
    const inwardX = zone === 'left' || zone === 'right' ? -sideSign * dent * 0.55 : Math.sign(x || 1) * dent * 0.12;
    const inwardZ = zone === 'front' ? dent : zone === 'rear' ? -dent : 0;
    position.setXYZ(i, x + inwardX, y - dent * 0.3, z + inwardZ);
  }

  position.needsUpdate = true;
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  mesh.userData.crumpleApplied = previousKey;
}


export interface PoliceCarRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  blueBeaconL: THREE.MeshStandardMaterial;
  blueBeaconR: THREE.MeshStandardMaterial;
  driverDoorPivot: THREE.Group;
  seatMount: THREE.Group;
  steeringWheel: THREE.Group;
  brakeLights: THREE.MeshStandardMaterial;
}

export interface DirectorateCarRig {
  root: THREE.Group;
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
  blueBeacon: THREE.MeshStandardMaterial;
  amberBeacon?: THREE.MeshStandardMaterial;
  plate: '040 MG 001' | '040 MG 002' | '040 MG 003';
  driverDoorPivot: THREE.Group;
  seatMount: THREE.Group;
  steeringWheel: THREE.Group;
  brakeLights: THREE.MeshStandardMaterial;
}

export interface HoverBikeRig {
  root: THREE.Group;
  chassisTilt: THREE.Group;
  repulsorRings: THREE.Mesh[];
  thrusterCones: THREE.Mesh[];
  blueBeaconL: THREE.MeshStandardMaterial;
  blueBeaconR: THREE.MeshStandardMaterial;
  amberBeacon?: THREE.MeshStandardMaterial;
  rider: PlayerCharacterRig;
  plate?: '040 MG 001' | '040 MG 002' | '040 MG 003';
}

export interface GazelleRig {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  bodyTilt: THREE.Group;
  pilotSeatMount: THREE.Group;
  cabinDoorPivot: THREE.Group;
}

export interface PumaRig {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  bodyTilt: THREE.Group;
  pilotSeatMount: THREE.Group;
  cabinDoorPivot: THREE.Group;
  cargoCrateGroup: THREE.Group;
}

export interface DornierRig {
  root: THREE.Group;
  propL: THREE.Group;
  propR: THREE.Group;
  bodyTilt: THREE.Group;
  pilotSeatMount: THREE.Group;
  copilotSeatMount: THREE.Group;
  cabinDoorPivot: THREE.Group;
  aileronL: THREE.Mesh;
  aileronR: THREE.Mesh;
  elevator: THREE.Mesh;
  rudder: THREE.Mesh;
  gearGroup: THREE.Group;
  shieldBubble: THREE.Mesh;
}

export interface GunshipRig {
  root: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchBeam?: THREE.Mesh;
}

export interface TrafficLightRig {
  root: THREE.Group;
  redMat: THREE.MeshStandardMaterial;
  amberMat: THREE.MeshStandardMaterial;
  greenMat: THREE.MeshStandardMaterial;
}

export interface StaticCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Vertical extent of the obstacle; omitted values use a low roadside-prop profile. */
  minY?: number;
  maxY?: number;
  label: string;
}

export interface MarketSharedCache {
  rubberMat: THREE.MeshStandardMaterial;
  trimDarkMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  steelPostMat: THREE.MeshStandardMaterial;
  concretePlinthMat: THREE.MeshStandardMaterial;
  doorRecessMat: THREE.MeshStandardMaterial;
  doorWoodMat: THREE.MeshStandardMaterial;
  windowGlassMat: THREE.MeshStandardMaterial;
  windowFrameMat: THREE.MeshStandardMaterial;
  roofMetalMat: THREE.MeshStandardMaterial;
  roofRustMat: THREE.MeshStandardMaterial;
  shutterMat: THREE.MeshStandardMaterial;
  crateWoodMat: THREE.MeshStandardMaterial;
  drumBlueMat: THREE.MeshStandardMaterial;
  drumRedMat: THREE.MeshStandardMaterial;
  postGeo: THREE.BoxGeometry;
  poleGeo: THREE.CylinderGeometry;
  crateGeo: THREE.BoxGeometry;
  drumGeo: THREE.CylinderGeometry;
  tyreGeo: THREE.TorusGeometry;
}

export function createMarketSharedCache(textures: ProceduralTextureSet): MarketSharedCache {
  return {
    rubberMat: new THREE.MeshStandardMaterial({ color: 0x191b1e, roughness: 0.92, metalness: 0.04 }),
    trimDarkMat: new THREE.MeshStandardMaterial({ color: 0x20252b, roughness: 0.72, metalness: 0.2 }),
    timberMat: new THREE.MeshStandardMaterial({ color: 0x6b442a, roughness: 0.86, metalness: 0.04 }),
    steelPostMat: new THREE.MeshStandardMaterial({ color: 0x3b4754, roughness: 0.55, metalness: 0.55 }),
    concretePlinthMat: new THREE.MeshStandardMaterial({
      color: 0xa29a8e,
      map: textures.pavementConcrete,
      roughness: 0.88,
      metalness: 0.03,
    }),
    doorRecessMat: new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.95 }),
    doorWoodMat: new THREE.MeshStandardMaterial({ color: 0x4f301b, roughness: 0.78 }),
    windowGlassMat: new THREE.MeshStandardMaterial({
      color: 0x223b4a,
      roughness: 0.09,
      metalness: 0.65,
      envMapIntensity: 1.25,
    }),
    windowFrameMat: new THREE.MeshStandardMaterial({ color: 0xded9cf, roughness: 0.65 }),
    roofMetalMat: new THREE.MeshStandardMaterial({
      color: 0xc2c8cf,
      map: textures.corrugatedRoof,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.045,
      roughnessMap: textures.corrugatedRoughness,
      roughness: 0.52,
      metalness: 0.58,
    }),
    roofRustMat: new THREE.MeshStandardMaterial({
      color: 0x9c553b,
      map: textures.corrugatedRoof,
      bumpMap: textures.corrugatedBump,
      bumpScale: 0.045,
      roughnessMap: textures.corrugatedRoughness,
      roughness: 0.68,
      metalness: 0.35,
    }),
    shutterMat: new THREE.MeshStandardMaterial({
      color: 0x566270,
      map: textures.corrugatedRoof,
      roughnessMap: textures.corrugatedRoughness,
      roughness: 0.56,
      metalness: 0.52,
    }),
    crateWoodMat: new THREE.MeshStandardMaterial({ color: 0xb4844c, roughness: 0.84 }),
    drumBlueMat: new THREE.MeshStandardMaterial({ color: 0x1e4d8c, roughness: 0.52, metalness: 0.38 }),
    drumRedMat: new THREE.MeshStandardMaterial({ color: 0x992b24, roughness: 0.54, metalness: 0.38 }),
    postGeo: new THREE.BoxGeometry(0.14, 2.65, 0.14),
    poleGeo: new THREE.CylinderGeometry(0.055, 0.065, 2.55, 7),
    crateGeo: new THREE.BoxGeometry(0.68, 0.46, 0.52),
    drumGeo: new THREE.CylinderGeometry(0.28, 0.28, 0.86, 10),
    tyreGeo: new THREE.TorusGeometry(0.32, 0.11, 8, 14),
  };
}

function addContactShadow(parent: THREE.Group, tex: THREE.CanvasTexture, w: number, l: number, opacity = 0.58): void {
  const geo = new THREE.PlaneGeometry(w, l);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = 0.028;
  parent.add(shadow);
}

function makeLazyWheelTextures(): {
  treadBump: THREE.CanvasTexture | null;
  rotorBump: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return { treadBump: null, rotorBump: null };
  }
  const tc = document.createElement('canvas');
  tc.width = 128;
  tc.height = 128;
  const tctx = tc.getContext('2d');
  if (tctx) {
    tctx.fillStyle = '#484848';
    tctx.fillRect(0, 0, 128, 128);
    tctx.fillStyle = '#181818';
    for (const x of [30, 54, 74, 98]) tctx.fillRect(x - 2, 0, 4, 128);
    for (let y = 0; y < 128; y += 12) {
      tctx.fillStyle = '#d4d4d4';
      tctx.fillRect(4, y + 1, 22, 8);
      tctx.fillRect(102, y + 1, 22, 8);
      tctx.fillRect(36, y + 3, 15, 7);
      tctx.fillRect(77, y + 3, 15, 7);
    }
  }
  const treadBump = new THREE.CanvasTexture(tc);
  treadBump.colorSpace = THREE.NoColorSpace;
  treadBump.wrapS = THREE.RepeatWrapping;
  treadBump.wrapT = THREE.RepeatWrapping;
  treadBump.repeat.set(5, 1);

  const rc = document.createElement('canvas');
  rc.width = 128;
  rc.height = 128;
  const rctx = rc.getContext('2d');
  if (rctx) {
    rctx.fillStyle = '#a0a0a0';
    rctx.fillRect(0, 0, 128, 128);
    for (let r = 24; r <= 60; r += 2) {
      rctx.strokeStyle = r % 4 === 0 ? '#787878' : '#c8c8c8';
      rctx.lineWidth = 1;
      rctx.beginPath();
      rctx.arc(64, 64, r, 0, Math.PI * 2);
      rctx.stroke();
    }
    rctx.fillStyle = '#141414';
    for (let a = 0; a < 10; a++) {
      const base = (a / 10) * Math.PI * 2;
      for (let h = 0; h < 3; h++) {
        const rr = 34 + h * 8;
        rctx.beginPath();
        rctx.arc(64 + Math.cos(base + h * 0.16) * rr, 64 + Math.sin(base + h * 0.16) * rr, 1.8, 0, Math.PI * 2);
        rctx.fill();
      }
    }
  }
  const rotorBump = new THREE.CanvasTexture(rc);
  rotorBump.colorSpace = THREE.NoColorSpace;
  return { treadBump, rotorBump };
}

const lazyWheelTex = makeLazyWheelTextures();

// Shared wheel geometries/materials per radius/width combo for performance
const wheelTireMat = new THREE.MeshStandardMaterial({
  color: 0x181b1f,
  ...(lazyWheelTex.treadBump ? { bumpMap: lazyWheelTex.treadBump, bumpScale: 0.025 } : {}),
  roughness: 0.86,
  metalness: 0.04,
});
const wheelRimMat = new THREE.MeshStandardMaterial({
  color: 0xdbe2ea,
  roughness: 0.18,
  metalness: 0.90,
});
const wheelHubMat = new THREE.MeshStandardMaterial({
  color: 0x262c34,
  roughness: 0.38,
  metalness: 0.72,
});
const brakeRotorMat = new THREE.MeshStandardMaterial({
  color: 0x9aa3ad,
  ...(lazyWheelTex.rotorBump ? { bumpMap: lazyWheelTex.rotorBump, bumpScale: 0.015 } : {}),
  roughness: 0.28,
  metalness: 0.88,
});
const brakeCaliperMat = new THREE.MeshStandardMaterial({
  color: 0xb91c1c,
  roughness: 0.26,
  metalness: 0.55,
});

function makeLazyCarTextures(): {
  dashDisplay: THREE.CanvasTexture | null;
  grilleBump: THREE.CanvasTexture | null;
  avionicsPanel: THREE.CanvasTexture | null;
  turbofanFace: THREE.CanvasTexture | null;
  rotorBlur: THREE.CanvasTexture | null;
} {
  if (typeof document === 'undefined') {
    return {
      dashDisplay: null,
      grilleBump: null,
      avionicsPanel: null,
      turbofanFace: null,
      rotorBlur: null,
    };
  }
  const dc = document.createElement('canvas');
  dc.width = 256;
  dc.height = 96;
  const dctx = dc.getContext('2d');
  if (dctx) {
    dctx.fillStyle = '#070b12';
    dctx.fillRect(0, 0, 256, 96);
    // Speedo & Tachometer illuminated gauges
    for (const [gx, col] of [
      [54, '#38bdf8'],
      [196, '#f59e0b'],
    ] as Array<[number, string]>) {
      dctx.strokeStyle = '#1e293b';
      dctx.lineWidth = 6;
      dctx.beginPath();
      dctx.arc(gx, 52, 32, Math.PI * 0.78, Math.PI * 2.22);
      dctx.stroke();
      dctx.strokeStyle = col;
      dctx.lineWidth = 4;
      dctx.beginPath();
      dctx.arc(gx, 52, 32, Math.PI * 0.8, Math.PI * 1.85);
      dctx.stroke();
    }
    dctx.fillStyle = '#e0f2fe';
    dctx.font = 'bold 20px monospace';
    dctx.textAlign = 'center';
    dctx.fillText('040', 54, 58);
    dctx.fillStyle = '#fef08a';
    dctx.fillText('7.2', 196, 58);
    // Center infotainment Lilongwe mini-map glow
    dctx.fillStyle = '#0c1b2a';
    dctx.fillRect(98, 16, 60, 64);
    dctx.strokeStyle = '#0ea5e9';
    dctx.lineWidth = 2;
    dctx.strokeRect(98, 16, 60, 64);
    dctx.strokeStyle = '#22d3ee';
    dctx.beginPath();
    dctx.moveTo(106, 70);
    dctx.lineTo(126, 46);
    dctx.lineTo(148, 28);
    dctx.stroke();
  }
  const dashDisplay = new THREE.CanvasTexture(dc);
  dashDisplay.colorSpace = THREE.SRGBColorSpace;

  const gc = document.createElement('canvas');
  gc.width = 64;
  gc.height = 64;
  const gctx = gc.getContext('2d');
  if (gctx) {
    gctx.fillStyle = '#181818';
    gctx.fillRect(0, 0, 64, 64);
    gctx.strokeStyle = '#909090';
    gctx.lineWidth = 2;
    for (let y = 0; y < 64; y += 8) {
      for (let x = 0; x < 64; x += 8) {
        const ox = (y / 8) % 2 === 0 ? 0 : 4;
        gctx.strokeRect(x + ox, y, 6, 6);
      }
    }
  }
  const grilleBump = new THREE.CanvasTexture(gc);
  grilleBump.colorSpace = THREE.NoColorSpace;
  grilleBump.wrapS = THREE.RepeatWrapping;
  grilleBump.wrapT = THREE.RepeatWrapping;
  grilleBump.repeat.set(5, 2);

  // Aerospace PFD / MFD glass cockpit avionics texture
  const ac = document.createElement('canvas');
  ac.width = 512;
  ac.height = 192;
  const actx = ac.getContext('2d');
  if (actx) {
    actx.fillStyle = '#070b12';
    actx.fillRect(0, 0, 512, 192);
    for (const px of [12, 344]) {
      actx.fillStyle = '#0284c7';
      actx.fillRect(px, 16, 156, 78);
      actx.fillStyle = '#78350f';
      actx.fillRect(px, 94, 156, 82);
      actx.strokeStyle = '#e0f2fe';
      actx.lineWidth = 2.5;
      actx.beginPath();
      actx.moveTo(px + 8, 94);
      actx.lineTo(px + 148, 94);
      actx.stroke();
      actx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      actx.fillRect(px + 4, 24, 24, 140);
      actx.fillRect(px + 128, 24, 24, 140);
      actx.strokeStyle = '#22c55e';
      actx.lineWidth = 2;
      actx.strokeRect(px, 16, 156, 160);
    }
    actx.fillStyle = '#051520';
    actx.fillRect(182, 16, 148, 160);
    actx.strokeStyle = '#0ea5e9';
    actx.lineWidth = 2;
    actx.strokeRect(182, 16, 148, 160);
    actx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    actx.beginPath();
    actx.arc(256, 108, 48, Math.PI * 1.1, Math.PI * 1.9);
    actx.stroke();
    actx.beginPath();
    actx.arc(256, 108, 28, Math.PI * 1.1, Math.PI * 1.9);
    actx.stroke();
    for (const [gx, col] of [
      [214, '#22c55e'],
      [298, '#f59e0b'],
    ] as Array<[number, string]>) {
      actx.strokeStyle = col;
      actx.lineWidth = 4;
      actx.beginPath();
      actx.arc(gx, 46, 18, Math.PI * 0.75, Math.PI * 2.05);
      actx.stroke();
    }
  }
  const avionicsPanel = new THREE.CanvasTexture(ac);
  avionicsPanel.colorSpace = THREE.SRGBColorSpace;

  // Radial N1 compressor fan blade texture
  const fc = document.createElement('canvas');
  fc.width = 256;
  fc.height = 256;
  const fctx = fc.getContext('2d');
  if (fctx) {
    const cx = 128;
    const cy = 128;
    fctx.fillStyle = '#090d14';
    fctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 22; i++) {
      const a = (i * Math.PI * 2) / 22;
      fctx.save();
      fctx.translate(cx, cy);
      fctx.rotate(a);
      const g = fctx.createLinearGradient(0, -10, 118, 12);
      g.addColorStop(0, '#1e293b');
      g.addColorStop(0.55, '#64748b');
      g.addColorStop(1, '#334155');
      fctx.fillStyle = g;
      fctx.beginPath();
      fctx.moveTo(24, -4);
      fctx.lineTo(118, -11);
      fctx.lineTo(116, 7);
      fctx.lineTo(24, 5);
      fctx.closePath();
      fctx.fill();
      fctx.restore();
    }
    fctx.fillStyle = '#111827';
    fctx.beginPath();
    fctx.arc(cx, cy, 30, 0, Math.PI * 2);
    fctx.fill();
    fctx.strokeStyle = '#f8fafc';
    fctx.lineWidth = 4;
    fctx.beginPath();
    fctx.arc(cx - 4, cy, 18, 0.2, Math.PI * 1.45);
    fctx.stroke();
  }
  const turbofanFace = new THREE.CanvasTexture(fc);
  turbofanFace.colorSpace = THREE.SRGBColorSpace;

  // Translucent radial rotor / propeller motion-blur texture
  const rc = document.createElement('canvas');
  rc.width = 256;
  rc.height = 256;
  const rctx = rc.getContext('2d');
  if (rctx) {
    const cx = 128;
    const cy = 128;
    const grad = rctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(30, 41, 59, 0.0)');
    grad.addColorStop(0.18, 'rgba(148, 163, 184, 0.16)');
    grad.addColorStop(0.55, 'rgba(203, 213, 225, 0.26)');
    grad.addColorStop(0.84, 'rgba(226, 232, 240, 0.40)');
    grad.addColorStop(0.95, 'rgba(250, 204, 21, 0.44)');
    grad.addColorStop(1.0, 'rgba(250, 204, 21, 0.0)');
    rctx.fillStyle = grad;
    rctx.beginPath();
    rctx.arc(cx, cy, 126, 0, Math.PI * 2);
    rctx.fill();
    rctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
    rctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3;
      rctx.beginPath();
      rctx.arc(cx, cy, 88, a0, a0 + 0.36);
      rctx.stroke();
    }
  }
  const rotorBlur = new THREE.CanvasTexture(rc);
  rotorBlur.colorSpace = THREE.SRGBColorSpace;

  return { dashDisplay, grilleBump, avionicsPanel, turbofanFace, rotorBlur };
}

const lazyCarTex = makeLazyCarTextures();

const dashDisplayMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  ...(lazyCarTex.dashDisplay
    ? { map: lazyCarTex.dashDisplay, emissiveMap: lazyCarTex.dashDisplay, emissive: 0xffffff, emissiveIntensity: 0.9 }
    : { emissive: 0x0ea5e9, emissiveIntensity: 0.65 }),
  roughness: 0.16,
  metalness: 0.12,
});

const avionicsPanelMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  ...(lazyCarTex.avionicsPanel
    ? { map: lazyCarTex.avionicsPanel, emissiveMap: lazyCarTex.avionicsPanel, emissive: 0xffffff, emissiveIntensity: 0.92 }
    : { emissive: 0x0b6570, emissiveIntensity: 0.6 }),
  roughness: 0.16,
  metalness: 0.12,
});

const turbofanFaceMat = new THREE.MeshStandardMaterial({
  ...(lazyCarTex.turbofanFace ? { map: lazyCarTex.turbofanFace, color: 0xffffff } : { color: 0x334155 }),
  roughness: 0.24,
  metalness: 0.85,
  envMapIntensity: 1.35,
});

const heatTintedMetalMat = new THREE.MeshStandardMaterial({
  color: 0x6b5c52,
  roughness: 0.24,
  metalness: 0.88,
  envMapIntensity: 1.45,
});

const clearBeaconLensMat = new THREE.MeshPhysicalMaterial({
  color: 0xe2e8f0,
  roughness: 0.06,
  metalness: 0.1,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  transparent: true,
  opacity: 0.36,
  depthWrite: false,
});

const honeycombGrilleMat = new THREE.MeshStandardMaterial({
  color: 0x11151b,
  ...(lazyCarTex.grilleBump ? { bumpMap: lazyCarTex.grilleBump, bumpScale: 0.025 } : {}),
  roughness: 0.56,
  metalness: 0.42,
});

const wheelLugMat = new THREE.MeshStandardMaterial({
  color: 0xe2e8f0,
  roughness: 0.14,
  metalness: 0.94,
});

export const SHARED_VEHICLE_MATERIALS = new Set<THREE.Material>([
  wheelTireMat,
  wheelRimMat,
  wheelHubMat,
  brakeRotorMat,
  brakeCaliperMat,
  dashDisplayMat,
  avionicsPanelMat,
  turbofanFaceMat,
  heatTintedMetalMat,
  clearBeaconLensMat,
  honeycombGrilleMat,
  wheelLugMat,
  SHARED_SKINNED_CHAR_MAT,
]);

function makeProcRotorBlurDisc(radius: number, axis: 'x' | 'y' | 'z'): {
  disc: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
} {
  const mat = new THREE.MeshBasicMaterial({
    ...(lazyCarTex.rotorBlur ? { map: lazyCarTex.rotorBlur } : {}),
    color: 0xe2e8f0,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(radius, 24), mat);
  if (axis === 'y') disc.rotation.x = -Math.PI / 2;
  else if (axis === 'x') disc.rotation.y = Math.PI / 2;
  return { disc, mat };
}

function makeProcNavLight(
  radius: number,
  colorHex: number,
  emissiveHex: number,
  intensity = 1.6,
): { group: THREE.Group; mat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: emissiveHex,
    emissiveIntensity: intensity,
    roughness: 0.14,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(radius, 10, 8), mat);
  const shroud = new THREE.Mesh(new THREE.SphereGeometry(radius * 1.32, 10, 8), clearBeaconLensMat);
  shroud.userData.sharedMat = true;
  group.add(bulb, shroud);
  return { group, mat };
}

interface CachedWheelGeos {
  tireGeo: THREE.BufferGeometry;
  rimGeo: THREE.BufferGeometry;
  lipGeo: THREE.BufferGeometry;
  rotorGeo: THREE.BufferGeometry;
  caliperGeo: THREE.BufferGeometry;
  hubGeo: THREE.BufferGeometry;
  lugGeo: THREE.BufferGeometry;
  spokeGeo: THREE.BufferGeometry;
}
const WHEEL_GEO_CACHE = new Map<string, CachedWheelGeos>();

function makeWheel(radius = 0.42, width = 0.28): THREE.Mesh {
  const key = `${radius.toFixed(2)}_${width.toFixed(2)}`;
  let geos = WHEEL_GEO_CACHE.get(key);
  if (!geos) {
    const hw = width * 0.5;
    // Sculpted performance radial tire with rounded shoulder blocks & bead rim lip
    const tireGeo = new THREE.LatheGeometry(
      [
        new THREE.Vector2(radius * 0.62, -hw * 0.90),
        new THREE.Vector2(radius * 0.89, -hw * 0.98),
        new THREE.Vector2(radius * 0.995, -hw * 0.84),
        new THREE.Vector2(radius * 1.016, 0),
        new THREE.Vector2(radius * 0.995, hw * 0.84),
        new THREE.Vector2(radius * 0.89, hw * 0.98),
        new THREE.Vector2(radius * 0.62, hw * 0.90),
      ],
      26,
    );
    tireGeo.rotateZ(Math.PI / 2);
    tireGeo.computeVertexNormals();

    // Concave stepped-lip alloy barrel
    const rimGeo = new THREE.CylinderGeometry(radius * 0.625, radius * 0.625, width * 0.86, 22);
    rimGeo.rotateZ(Math.PI / 2);

    const lipGeo = new THREE.TorusGeometry(radius * 0.615, radius * 0.032, 8, 24);
    lipGeo.rotateY(Math.PI / 2);

    const rotorGeo = new THREE.CylinderGeometry(radius * 0.51, radius * 0.51, width * 0.14, 18);
    rotorGeo.rotateZ(Math.PI / 2);

    const caliperGeo = new THREE.BoxGeometry(width * 0.25, radius * 0.31, radius * 0.22);

    const hubGeo = new THREE.CylinderGeometry(radius * 0.165, radius * 0.19, width + 0.028, 14);
    hubGeo.rotateZ(Math.PI / 2);

    const lugGeo = new THREE.CylinderGeometry(radius * 0.028, radius * 0.028, width + 0.032, 6);
    lugGeo.rotateZ(Math.PI / 2);

    const spokeGeo = new THREE.BoxGeometry(width * 0.94, radius * 0.53, radius * 0.056);
    geos = { tireGeo, rimGeo, lipGeo, rotorGeo, caliperGeo, hubGeo, lugGeo, spokeGeo };
    WHEEL_GEO_CACHE.set(key, geos);
  }

  const wheel = new THREE.Mesh(geos.tireGeo, wheelTireMat);
  wheel.userData.sharedGeo = true;
  wheel.castShadow = true;

  const rim = new THREE.Mesh(geos.rimGeo, wheelHubMat);
  rim.userData.sharedGeo = true;
  wheel.add(rim);

  for (const lx of [-width * 0.42, width * 0.42]) {
    const lip = new THREE.Mesh(geos.lipGeo, wheelRimMat);
    lip.userData.sharedGeo = true;
    lip.position.x = lx;
    wheel.add(lip);
  }

  const rotor = new THREE.Mesh(geos.rotorGeo, brakeRotorMat);
  rotor.userData.sharedGeo = true;
  wheel.add(rotor);

  const caliper = new THREE.Mesh(geos.caliperGeo, brakeCaliperMat);
  caliper.userData.sharedGeo = true;
  caliper.position.set(0, radius * 0.33, -radius * 0.23);
  wheel.add(caliper);

  const hub = new THREE.Mesh(geos.hubGeo, wheelRimMat);
  hub.userData.sharedGeo = true;
  wheel.add(hub);

  // 5 twin-split Y-spokes + 5 lug nuts for forged motorsport wheel silhouette
  for (let i = 0; i < 5; i++) {
    const angle = (i * Math.PI * 2) / 5;
    const lug = new THREE.Mesh(geos.lugGeo, wheelLugMat);
    lug.userData.sharedGeo = true;
    lug.position.set(0, Math.cos(angle) * radius * 0.115, Math.sin(angle) * radius * 0.115);
    wheel.add(lug);

    for (const pairOff of [-0.155, 0.155]) {
      const spoke = new THREE.Mesh(geos.spokeGeo, wheelRimMat);
      spoke.userData.sharedGeo = true;
      const a = angle + pairOff;
      spoke.rotation.x = a;
      spoke.position.set(0, Math.cos(a) * radius * 0.32, Math.sin(a) * radius * 0.32);
      wheel.add(spoke);
    }
  }

  return wheel;
}

/**
 * Helper to extrude a symmetric vehicle side silhouette centered at X=0.
 * Shape coordinates: x = +Z (front is -Z -> shape x negative), y = world Y.
 */
function extrudeSymmetricBody(
  profilePoints: Array<[number, number]>,
  width: number,
  material: THREE.Material,
  bevelSize = 0.04,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(profilePoints[0][0], profilePoints[0][1]);
  for (let i = 1; i < profilePoints.length; i++) {
    shape.lineTo(profilePoints[i][0], profilePoints[i][1]);
  }
  shape.closePath();

  const innerW = Math.max(0.1, width - bevelSize * 2);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: innerW,
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize,
    bevelSegments: 2,
    curveSegments: 6,
  });
  // Extrude is along +Z in shape space; rotateY(-PI/2) maps shape +X -> +Z, shape +Y -> +Y, extrusion +Z -> -X
  geo.translate(0, 0, -innerW / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Sculpted skinned playable escape driver/pilot rig pivoted at bottom-center (boot soles y=0, ~1.72m tall).
 */
export function createPlayerCharacter(
  accentHex = 0xf59e0b,
  jacketHex = 0x1e293b,
): PlayerCharacterRig {
  return buildAnatomicalCharacterRig({
    skinHex: 0x5d3926,
    shirtHex: jacketHex,
    jacketHex,
    pantsHex: 0x334155,
    accentHex,
    capHex: accentHex,
    badgeHex: accentHex,
    hairStyle: 'cap',
    outfitKind: 'hero',
    hasBackpack: true,
    hasShades: true,
    emissiveAccent: true,
    isHero: true,
  });
}

export function createPoliceOfficerCharacter(): PlayerCharacterRig {
  // Malawi Police Rapid Response 990: powder-blue shirt, olive-khaki trousers and navy beret.
  const rig = buildAnatomicalCharacterRig({
    skinHex: 0x5d3926,
    shirtHex: 0x90b9da,
    jacketHex: 0x90b9da,
    vestHex: 0x7da7cb,
    pantsHex: 0x525a3c,
    accentHex: 0x1d4ed8,
    capHex: 0x102246,
    badgeHex: 0xfacc15,
    hairStyle: 'beret',
    outfitKind: 'police',
    emissiveAccent: true,
    isHero: true,
  });

  // Field equipment gives the playable 990 officer a recognisable, tactical silhouette.
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x17212b, roughness: 0.42, metalness: 0.22 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd6ad45, roughness: 0.24, metalness: 0.82 });
  const radioMat = new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.44, metalness: 0.34 });
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.025, 10, 28), beltMat);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1.24, 0.82, 1);
  belt.position.set(0, 0.055, 0);
  rig.hips.add(belt);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.055, 0.025), brassMat);
  buckle.position.set(0, 0.06, -0.174);
  rig.hips.add(buckle);

  for (const side of [-1, 1]) {
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.105, 0.07), beltMat);
    pouch.position.set(side * 0.205, 0.025, -0.025);
    const snap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.016, 8), brassMat);
    snap.rotation.x = Math.PI / 2;
    snap.position.set(side * 0.205, 0.045, -0.064);
    rig.hips.add(pouch, snap);
    const shoulderTab = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.035, 0.11), beltMat);
    shoulderTab.position.set(side * 0.205, 0.285, 0);
    rig.spineBone.add(shoulderTab);
    const tabBadge = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.012, 0.012), brassMat);
    tabBadge.position.set(side * 0.205, 0.307, -0.055);
    rig.spineBone.add(tabBadge);
  }

  // Molded right-hip retention holster + leg strap
  const holsterBody = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.155, 0.095), beltMat);
  holsterBody.position.set(0.072, -0.12, -0.015);
  const holsterStrap = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.011, 6, 16), beltMat);
  holsterStrap.rotation.x = Math.PI / 2;
  holsterStrap.position.set(0, -0.14, 0);
  rig.legRPivot.add(holsterBody, holsterStrap);

  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.045), radioMat);
  radio.position.set(-0.19, 0.12, -0.17);
  rig.spineBone.add(radio);
  const radioAerial = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.006, 0.085, 8), brassMat);
  radioAerial.position.set(-0.205, 0.225, -0.17);
  radioAerial.rotation.z = -0.12;
  rig.spineBone.add(radioAerial);

  // Coiled shoulder mic cord & chest bodycam lens
  const shoulderMic = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.058, 0.032), radioMat);
  shoulderMic.position.set(-0.155, 0.245, -0.155);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.13, 8), beltMat);
  cord.position.set(-0.175, 0.18, -0.165);
  cord.rotation.z = 0.22;
  const bodyCam = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.072, 0.03), radioMat);
  bodyCam.position.set(0.0, 0.165, -0.185);
  const bodyCamLens = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, 0.016, 10),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.7, roughness: 0.1 }),
  );
  bodyCamLens.rotation.x = Math.PI / 2;
  bodyCamLens.position.set(0.0, 0.176, -0.198);
  rig.spineBone.add(shoulderMic, cord, bodyCam, bodyCamLens);

  const chestBadge = new THREE.Mesh(new THREE.CircleGeometry(0.032, 14), brassMat);
  chestBadge.position.set(0.14, 0.18, -0.16);
  rig.spineBone.add(chestBadge);
  rig.root.userData.faction = 'malawi-police-990';
  return rig;
}

export function createDirectorateOfficerCharacter(): PlayerCharacterRig {
  // Malawi Road Traffic Directorate 040 MG: hi-vis neon lime vest with silver reflective stripes over crisp white shirt (Ref #9)
  const rig = buildAnatomicalCharacterRig({
    skinHex: 0x5c3a24,
    shirtHex: 0xf8fafc,
    jacketHex: 0xf8fafc,
    vestHex: 0xd9f932,
    pantsHex: 0x111e38,
    accentHex: 0x144291,
    capHex: 0x102246,
    badgeHex: 0x38bdf8,
    hairStyle: 'cap',
    outfitKind: 'directorate',
    hasShades: true,
    reflectiveStripes: true,
    emissiveAccent: true,
    isHero: true,
  });

  // Enforcement bodycam, chest radio mic & belt citation scanner pouch
  const gearMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.36 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.85 });
  const chestCam = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.075, 0.032), gearMat);
  chestCam.position.set(-0.08, 0.16, -0.185);
  const camLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.009, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.4 }),
  );
  camLed.position.set(-0.08, 0.18, -0.201);
  const mic = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.058, 0.032), gearMat);
  mic.position.set(0.145, 0.23, -0.155);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.046, 0.025), silverMat);
  buckle.position.set(0, 0.06, -0.175);
  const scannerPouch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.115, 0.065), gearMat);
  scannerPouch.position.set(0.205, 0.02, -0.02);
  rig.spineBone.add(chestCam, camLed, mic);
  rig.hips.add(buckle, scannerPouch);
  return rig;
}

export function createMercyCharacter(): PlayerCharacterRig {
  const rig = buildAnatomicalCharacterRig({
    skinHex: 0x563421,
    shirtHex: 0x0f766e,
    jacketHex: 0x1d4ed8,
    vestHex: 0x1e40af,
    pantsHex: 0x1e3a8a,
    accentHex: 0xf59e0b,
    capHex: 0xb45309,
    chitenjeHex: 0xd94e28,
    badgeHex: 0xfacc15,
    hairStyle: 'headwrap',
    outfitKind: 'mercy',
    emissiveAccent: true,
    isHero: true,
  });

  // Gold hoop earrings + articulated rugged diagnostic tablet in right forearm/hand
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.88 });
  for (const sx of [-0.142, 0.142]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0032, 6, 12), goldMat);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(sx, 0.008, -0.004);
    rig.headGroup.add(hoop);
  }

  const tabletMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.65 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.9,
    roughness: 0.14,
  });
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.026, 0.225), tabletMat);
  tablet.position.set(0, -0.24, -0.1);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.138, 0.028, 0.19), screenMat);
  screen.position.set(0, -0.235, -0.1);
  const telemetryBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, 0.03, 0.022),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xf59e0b, emissiveIntensity: 1.1 }),
  );
  telemetryBar.position.set(0, -0.233, -0.145);
  rig.forearmRBone.add(tablet, screen, telemetryBar);

  return rig;
}

function addWheelArchFlares(parent: THREE.Group, xOffset: number, yCenter: number, zPositions: number[], radius: number, mat: THREE.Material): void {
  const geo = new THREE.TorusGeometry(radius, 0.065, 6, 12, Math.PI);
  for (const wz of zPositions) {
    for (const side of [-1, 1]) {
      const arch = new THREE.Mesh(geo, mat);
      arch.rotation.y = Math.PI / 2;
      arch.position.set(side * xOffset, yCenter, wz);
      parent.add(arch);
    }
  }
}

/**
 * Sculpted rally hatchback/sedan Player Car with sloped hood, fender arches, recessed grille,
 * transparent reflective glazing showing RHD cabin, wing mirrors, brake lights & articulated doors.
 */
export function createPlayerCar(
  textures: ProceduralTextureSet,
  paintHex = 0xd94e28,
  enableClearcoat = false,
): PlayerCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.75, 5.25, 0.62);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.24,
    metalness: 0.38,
    clearcoat: enableClearcoat ? 0.94 : 0.62,
    clearcoatRoughness: enableClearcoat ? 0.09 : 0.16,
    envMapIntensity: 1.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e22,
    roughness: 0.78,
    metalness: 0.12,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe2,
    roughness: 0.2,
    metalness: 0.9,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1d2228,
    roughness: 0.88,
    metalness: 0.06,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0x2b323b,
    roughness: 0.76,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8fb8cc,
    roughness: 0.075,
    metalness: 0.16,
    envMapIntensity: 1.4,
    clearcoat: 0.92,
    clearcoatRoughness: 0.055,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  // Sculpted front/rear fender & sill silhouette (leaves central door openings free for articulated doors!)
  const frontClip = extrudeSymmetricBody(
    [
      [-2.14, 0.36],
      [-2.18, 0.74],
      [-2.02, 0.88],
      [-0.64, 1.02],
      [-0.58, 0.36],
    ],
    1.94,
    paintMat,
    0.045,
  );
  root.add(frontClip);

  const rearClip = extrudeSymmetricBody(
    [
      [0.62, 0.36],
      [0.62, 1.04],
      [1.82, 1.01],
      [2.16, 0.84],
      [2.16, 0.38],
    ],
    1.94,
    paintMat,
    0.045,
  );
  root.add(rearClip);

  // Rocker sills under doors + wheel arch flares
  const sillGeo = new THREE.BoxGeometry(1.94, 0.19, 1.32);
  const sills = new THREE.Mesh(sillGeo, trimMat);
  sills.position.set(0, 0.42, 0.02);
  root.add(sills);
  addWheelArchFlares(root, 0.97, 0.44, [-1.35, 1.35], 0.48, trimMat);

  // Interior floor, sculpted dash with digital cockpit cluster & center console, bolstered seats, RHD steering wheel
  const floorPan = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.09, 1.85), interiorMat);
  floorPan.position.set(0, 0.48, 0.1);
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 1.38), interiorMat);
  tunnel.position.set(0, 0.62, -0.02);
  const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), chromeMat);
  shiftKnob.position.set(0, 0.84, -0.22);
  const shiftStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.024, 0.12, 8), trimMat);
  shiftStalk.position.set(0, 0.77, -0.22);
  root.add(floorPan, tunnel, shiftKnob, shiftStalk);

  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.32, 0.44), interiorMat);
  dash.position.set(0, 0.96, -0.58);
  const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.14), trimMat);
  binnacle.position.set(0.44, 1.12, -0.56);
  const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.19), dashDisplayMat);
  clusterScreen.userData.sharedMat = true;
  clusterScreen.position.set(0.22, 1.06, -0.355);
  clusterScreen.rotation.x = -0.18;
  const navScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.16), dashDisplayMat);
  navScreen.userData.sharedMat = true;
  navScreen.position.set(0, 1.09, -0.44);
  navScreen.rotation.x = -0.24;
  const interiorMirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.04), trimMat);
  interiorMirror.position.set(0, 1.48, -0.36);
  root.add(dash, binnacle, clusterScreen, navScreen, interiorMirror);

  for (const sx of [-0.44, 0.44]) {
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.5), seatMat);
    cushion.position.set(sx, 0.64, 0.15);
    const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.12), seatMat);
    backrest.position.set(sx, 0.98, 0.4);
    backrest.rotation.x = 0.14;
    for (const bx of [-0.23, 0.23]) {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.54, 0.16), interiorMat);
      bolster.position.set(sx + bx, 0.96, 0.36);
      bolster.rotation.x = 0.14;
      root.add(bolster);
    }
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), seatMat);
    headrest.position.set(sx, 1.32, 0.44);
    root.add(cushion, backrest, headrest);
  }

  // Right-hand-drive steering wheel
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.44, 1.06, -0.35);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.024, 10, 20), trimMat);
  const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.03, 0.02), chromeMat);
  const wheelBoss = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 12), trimMat);
  wheelBoss.rotation.x = Math.PI / 2;
  steeringWheel.add(wheelRim, wheelSpoke, wheelBoss);
  root.add(steeringWheel);

  const passengerSeatMount = new THREE.Group();
  passengerSeatMount.position.set(-0.44, 0.52, 0.12);
  root.add(passengerSeatMount);

  const seatMount = new THREE.Group();
  seatMount.position.set(0.44, 0.52, 0.12);
  root.add(seatMount);

  // Articulated Right Driver Door (with lower trim strip, handle, wing mirror, window frame & side glass pane)
  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(0.95, 0.84, -0.56);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 1.18), paintMat);
  doorSkin.position.set(-0.04, 0, 0.58);
  doorSkin.castShadow = true;
  const doorRubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 1.14), trimMat);
  doorRubStrip.position.set(0.02, -0.1, 0.58);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.18), chromeMat);
  doorHandle.position.set(0.03, 0.14, 0.96);
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.06), trimMat);
  doorFrameTop.position.set(-0.07, 0.72, 0.58);
  const doorFrameRear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.06), trimMat);
  doorFrameRear.position.set(-0.07, 0.46, 1.08);
  const doorGlassR = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.44, 0.92), glassMat);
  doorGlassR.position.set(-0.07, 0.46, 0.58);
  doorGlassR.renderOrder = 2;
  const mirrorR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), paintMat);
  mirrorR.position.set(0.08, 0.25, 0.12);
  driverDoorPivot.add(doorSkin, doorRubStrip, doorHandle, doorFrameTop, doorFrameRear, doorGlassR, mirrorR);
  root.add(driverDoorPivot);

  // Articulated Left Passenger Door
  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.position.set(-0.95, 0.84, -0.56);
  const pDoorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 1.18), paintMat);
  pDoorSkin.position.set(0.04, 0, 0.58);
  pDoorSkin.castShadow = true;
  const pDoorRubStrip = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 1.14), trimMat);
  pDoorRubStrip.position.set(-0.02, -0.1, 0.58);
  const pDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.045, 0.18), chromeMat);
  pDoorHandle.position.set(-0.03, 0.14, 0.96);
  const pDoorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.06), trimMat);
  pDoorFrameTop.position.set(0.07, 0.72, 0.58);
  const pDoorFrameRear = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.06), trimMat);
  pDoorFrameRear.position.set(0.07, 0.46, 1.08);
  const doorGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.44, 0.92), glassMat);
  doorGlassL.position.set(0.07, 0.46, 0.58);
  doorGlassL.renderOrder = 2;
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.14), paintMat);
  mirrorL.position.set(-0.08, 0.25, 0.12);
  passengerDoorPivot.add(pDoorSkin, pDoorRubStrip, pDoorHandle, pDoorFrameTop, pDoorFrameRear, doorGlassL, mirrorL);
  root.add(passengerDoorPivot);

  // Sculpted A/B/C pillars + raked front & rear glazing + windshield wipers + sculpted roof & shark-fin antenna
  for (const [px, pz, tilt, h] of [
    [-0.84, -0.52, 0.42, 0.68],
    [0.84, -0.52, 0.42, 0.68],
    [-0.82, 1.04, -0.45, 0.7],
    [0.82, 1.04, -0.45, 0.7],
  ] as Array<[number, number, number, number]>) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, h, 0.09), trimMat);
    pillar.position.set(px, 1.28, pz);
    pillar.rotation.x = tilt;
    root.add(pillar);
  }
  const wipers: THREE.Group[] = [];
  for (const wx of [-0.56, 0.04]) {
    const wiperPivot = new THREE.Group();
    wiperPivot.position.set(wx, 1.0, -0.68);
    wiperPivot.rotation.set(0.42, 0, 0.08);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.022, 0.026), trimMat);
    blade.position.set(0.22, 0.02, 0);
    wiperPivot.add(blade);
    root.add(wiperPivot);
    wipers.push(wiperPivot);
  }

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.62, 0.035), glassMat);
  windshield.position.set(0, 1.28, -0.52);
  windshield.rotation.x = 0.42;
  windshield.renderOrder = 2;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.62, 0.035), glassMat);
  rearGlass.position.set(0, 1.28, 1.04);
  rearGlass.rotation.x = -0.45;
  rearGlass.renderOrder = 2;
  root.add(windshield, rearGlass);
  // A subtle laminated-glass fracture overlay becomes visible as the windscreen loses integrity.
  const windshieldCracks = new THREE.Group();
  windshieldCracks.name = 'windshield-fractures';
  windshieldCracks.position.copy(windshield.position);
  windshieldCracks.rotation.copy(windshield.rotation);
  windshieldCracks.renderOrder = 3;
  const crackPoints = [
    [-0.08, 0.02, 0.024, -0.48, 0.22, 0.024], [-0.08, 0.02, 0.024, 0.24, 0.30, 0.024],
    [-0.08, 0.02, 0.024, 0.43, -0.18, 0.024], [-0.48, 0.22, 0.024, -0.62, 0.08, 0.024],
    [-0.48, 0.22, 0.024, -0.42, 0.38, 0.024], [0.24, 0.30, 0.024, 0.42, 0.43, 0.024],
    [0.24, 0.30, 0.024, 0.18, 0.48, 0.024], [0.43, -0.18, 0.024, 0.62, -0.04, 0.024],
    [0.43, -0.18, 0.024, 0.38, -0.38, 0.024], [-0.42, 0.38, 0.024, -0.22, 0.48, 0.024],
    [0.18, 0.48, 0.024, 0.02, 0.54, 0.024], [0.62, -0.04, 0.024, 0.72, 0.08, 0.024],
  ];
  const crackGeometry = new THREE.BufferGeometry();
  crackGeometry.setAttribute('position', new THREE.Float32BufferAttribute(crackPoints.flat(), 3));
  const crackMaterial = new THREE.LineBasicMaterial({ color: 0xe5f7ff, transparent: true, opacity: 0, depthWrite: false });
  windshieldCracks.add(new THREE.LineSegments(crackGeometry, crackMaterial));
  root.add(windshieldCracks);

  const roof = extrudeSymmetricBody(
    [
      [-0.36, 1.54],
      [-0.24, 1.63],
      [0.82, 1.63],
      [0.92, 1.54],
    ],
    1.64,
    paintMat,
    0.03,
  );
  const sharkFin = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 4), trimMat);
  sharkFin.position.set(0, 1.68, 0.74);
  sharkFin.rotation.x = -0.38;
  root.add(roof, sharkFin);

  // Twin sporty side roof rails + dual white racing stripes (hood, roof, trunk) (Refs #3, #4)
  for (const rx of [-0.58, 0.58]) {
    const roofRail = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.055, 1.04), trimMat);
    roofRail.position.set(rx, 1.66, 0.28);
    root.add(roofRail);
  }
  const stripeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.16,
    metalness: 0.12,
    envMapIntensity: 1.25,
  });
  for (const sx of [-0.21, 0.21]) {
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 1.36), stripeMat);
    hoodStripe.position.set(sx, 1.008, -1.34);
    hoodStripe.rotation.x = -0.102;
    const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.04), stripeMat);
    noseStripe.position.set(sx, 0.81, -2.14);
    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 1.06), stripeMat);
    roofStripe.position.set(sx, 1.672, 0.28);
    const trunkStripe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.94), stripeMat);
    trunkStripe.position.set(sx, 1.072, 1.54);
    root.add(hoodStripe, noseStripe, roofStripe, trunkStripe);
  }

  // Bumpers, aero splitter + winglets, honeycomb grille, rear deck wing with endplates, rear diffuser fins & quad chrome exhausts
  const frontSplitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.07, 0.34), trimMat);
  frontSplitter.position.set(0, 0.29, -2.18);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.22, 0.22), trimMat);
  frontBumper.position.set(0, 0.42, -2.14);
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.24, 0.09), honeycombGrilleMat);
  frontGrille.userData.sharedMat = true;
  frontGrille.position.set(0, 0.68, -2.18);
  const grilleSlats = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.036, 0.105), chromeMat);
  grilleSlats.position.set(0, 0.7, -2.185);
  const grilleEmblem = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 14), chromeMat);
  grilleEmblem.rotation.x = Math.PI / 2;
  grilleEmblem.position.set(0, 0.7, -2.23);
  const hoodVents = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.24), honeycombGrilleMat);
  hoodVents.userData.sharedMat = true;
  hoodVents.position.set(0, 0.99, -1.42);
  const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.055, 0.22), trimMat);
  rearSpoiler.position.set(0, 1.13, 2.04);
  for (const ex of [-0.9, 0.9]) {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.15, 0.26), paintMat);
    endplate.position.set(ex, 1.12, 2.04);
    const canard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.28), trimMat);
    canard.position.set(ex * 1.07, 0.34, -2.12);
    root.add(endplate, canard);
  }
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.22), trimMat);
  rearBumper.position.set(0, 0.42, 2.15);
  for (const fx of [-0.28, -0.1, 0.1, 0.28]) {
    const diffuserFin = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.13, 0.26), trimMat);
    diffuserFin.position.set(fx, 0.31, 2.16);
    root.add(diffuserFin);
  }
  root.add(frontSplitter, frontBumper, frontGrille, grilleSlats, grilleEmblem, hoodVents, rearSpoiler, rearBumper);

  const exhaustGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.24, 14);
  exhaustGeo.rotateX(Math.PI / 2);
  for (const ex of [-0.68, -0.50, 0.50, 0.68]) {
    const tip = new THREE.Mesh(exhaustGeo, chromeMat);
    tip.position.set(ex, 0.34, 2.22);
    root.add(tip);
  }

  // Clear polycarbonate lens housings + circular LED projector rings + DRL blades
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    map: textures.headlightOptic,
    emissive: 0xffe49e,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.75,
    roughness: 0.14,
  });
  const projLensGeo = new THREE.CylinderGeometry(0.056, 0.056, 0.06, 12);
  projLensGeo.rotateX(Math.PI / 2);
  for (const hx of [-0.7, 0.7]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.145, 0.06), trimMat);
    housing.position.set(hx, 0.73, -2.13);
    const hlGlass = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.135, 0.02), glassMat);
    hlGlass.position.set(hx, 0.73, -2.18);
    const projA = new THREE.Mesh(projLensGeo, headMat);
    projA.position.set(hx - 0.075, 0.73, -2.145);
    const projB = new THREE.Mesh(projLensGeo, headMat);
    projB.position.set(hx + 0.075, 0.73, -2.145);
    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.032, 0.09), headMat);
    drl.position.set(hx, 0.64, -2.16);
    root.add(housing, hlGlass, projA, projB, drl);
  }

  const brakeLights = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xff1e1e,
    emissiveIntensity: 0.8,
    roughness: 0.2,
  });
  const amberIndMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.3 });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.15, 0.08), brakeLights);
  tlL.position.set(-0.68, 0.8, 2.18);
  const tlR = tlL.clone();
  tlR.position.x = 0.68;
  // Full-width sports LED tailbar linking left & right clusters (Ref #3)
  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.055, 0.085), brakeLights);
  tailBar.position.set(0, 0.8, 2.185);
  const indL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.15, 0.08), amberIndMat);
  indL.position.set(-0.9, 0.8, 2.17);
  const indR = indL.clone();
  indR.position.x = 0.9;
  root.add(tlL, tlR, tailBar, indL, indR);

  // Twin boost exhaust flame cones
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.88,
  });
  const flameGeo = new THREE.ConeGeometry(0.13, 0.88, 8);
  flameGeo.rotateX(Math.PI / 2);
  const boostFlameL = new THREE.Mesh(flameGeo, flameMat);
  boostFlameL.position.set(-0.56, 0.34, 2.66);
  boostFlameL.visible = false;
  const boostFlameR = new THREE.Mesh(flameGeo, flameMat);
  boostFlameR.position.set(0.56, 0.34, 2.66);
  boostFlameR.visible = false;
  root.add(boostFlameL, boostFlameR);

  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.22),
    new THREE.MeshStandardMaterial({ map: textures.platePlayer, roughness: 0.45 }),
  );
  rearPlate.position.set(0, 0.62, 2.27);
  const frontPlate = rearPlate.clone();
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, 0.44, -2.26);
  root.add(rearPlate, frontPlate);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const wheelPositions: Array<[number, number, number, boolean]> = [
    [-0.98, 0.42, -1.35, true],
    [0.98, 0.42, -1.35, true],
    [-0.98, 0.42, 1.35, false],
    [0.98, 0.42, 1.35, false],
  ];
  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const w = makeWheel(0.42, 0.28);
    wheels.push(w);
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, wy, wz);
      pivot.add(w);
      frontSteerPivots.push(pivot);
      root.add(pivot);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  // Visible fictional rocket pods (hidden until 18 rings unlocked in Lv 4 / Lv 5)
  const rocketPods = new THREE.Group();
  const podHullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const podAccentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4, metalness: 0.3 });
  const podNozzleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  for (const px of [-1.06, 1.06]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.55, 10), podHullMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(px, 0.78, 0.95);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.24, 10), podAccentMat);
    band.rotation.x = Math.PI / 2;
    band.position.set(px, 0.78, 0.48);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.22, 10), podNozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(px, 0.78, 1.78);
    rocketPods.add(pod, band, nozzle);
  }
  rocketPods.visible = false;
  root.add(rocketPods);

  // Dedicated player brake-rotor heat material so heavy high-speed braking glows cherry-orange
  const playerRotorMat = brakeRotorMat.clone();
  playerRotorMat.emissive.setHex(0xff3b0a);
  playerRotorMat.emissiveIntensity = 0;
  for (const wheel of wheels) {
    for (const child of wheel.children) {
      if (child instanceof THREE.Mesh && child.material === brakeRotorMat) {
        child.material = playerRotorMat;
      }
    }
  }

  return {
    root,
    wheels,
    frontSteerPivots,
    brakeLights,
    bodyMesh: frontClip,
    windshieldCracks,
    driverDoorPivot,
    passengerDoorPivot,
    seatMount,
    passengerSeatMount,
    steeringWheel,
    boostFlames: [boostFlameL, boostFlameR],
    rocketPods,
    wipers,
    brakeRotorMat: playerRotorMat,
  };
}

export function createLegacyPlayerCar(
  textures: ProceduralTextureSet,
  paintHex = 0xd94e28,
): PlayerCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.7, 5.2);
  const paintMat = new THREE.MeshStandardMaterial({ color: paintHex, roughness: 0.45 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2226, roughness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x1e2c36, roughness: 0.15, metalness: 0.7 });

  const lowerHull = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.56, 4.3), paintMat);
  lowerHull.position.set(0, 0.58, 0);
  lowerHull.castShadow = true;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.56, 1.8), glassMat);
  cabin.position.set(0, 1.15, 0.12);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, 1.66), paintMat);
  roof.position.set(0, 1.46, 0.12);
  root.add(lowerHull, cabin, roof);

  const brakeLights = new THREE.MeshStandardMaterial({ color: 0xaa1111, emissive: 0xff1e1e, emissiveIntensity: 0.6 });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), brakeLights);
  tlL.position.set(-0.68, 0.75, 2.15);
  const tlR = tlL.clone();
  tlR.position.x = 0.68;
  root.add(tlL, tlR);

  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(0.95, 0.85, -0.56);
  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.position.set(-0.95, 0.85, -0.56);
  const seatMount = new THREE.Group();
  seatMount.position.set(0.44, 0.52, 0.12);
  const passengerSeatMount = new THREE.Group();
  passengerSeatMount.position.set(-0.44, 0.52, 0.12);
  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.44, 1.08, -0.35);
  root.add(driverDoorPivot, passengerDoorPivot, seatMount, passengerSeatMount, steeringWheel);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  const legacyWheelGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.28, 12);
  legacyWheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz, isFront] of [
    [-0.98, 0.42, -1.35, true],
    [0.98, 0.42, -1.35, true],
    [-0.98, 0.42, 1.35, false],
    [0.98, 0.42, 1.35, false],
  ] as Array<[number, number, number, boolean]>) {
    const w = new THREE.Mesh(legacyWheelGeo, trimMat);
    wheels.push(w);
    if (isFront) {
      const p = new THREE.Group();
      p.position.set(wx, wy, wz);
      p.add(w);
      frontSteerPivots.push(p);
      root.add(p);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }
  return {
    root,
    wheels,
    frontSteerPivots,
    brakeLights,
    bodyMesh: lowerHull,
    driverDoorPivot,
    passengerDoorPivot,
    seatMount,
    passengerSeatMount,
    steeringWheel,
    boostFlames: [],
  };
}

export function createCargoTruckPlayer(textures: ProceduralTextureSet): PlayerCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 3.1, 7.2);

  const cabMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e5631,
    roughness: 0.26,
    metalness: 0.26,
    clearcoat: 0.68,
    clearcoatRoughness: 0.15,
    envMapIntensity: 1.24,
  });
  const bedMat = new THREE.MeshStandardMaterial({ color: 0xc29b61, roughness: 0.78 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.75, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe2, roughness: 0.2, metalness: 0.88 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x90b8cc,
    roughness: 0.08,
    metalness: 0.45,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });

  // Sculpted European-style cabover haulage truck silhouette
  const cab = extrudeSymmetricBody(
    [
      [-2.92, 0.58],
      [-2.96, 1.38],
      [-2.78, 2.34],
      [-0.86, 2.38],
      [-0.82, 0.58],
    ],
    2.24,
    cabMat,
    0.05,
  );
  root.add(cab);

  const cabBumper = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.28, 0.24), trimMat);
  cabBumper.position.set(0, 0.56, -2.96);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.44, 0.08), honeycombGrilleMat);
  grille.userData.sharedMat = true;
  grille.position.set(0, 1.06, -2.98);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.68, 0.06), glassMat);
  wind.position.set(0, 1.88, -2.86);
  wind.rotation.x = 0.2;
  const dashPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.2), dashDisplayMat);
  dashPanel.userData.sharedMat = true;
  dashPanel.position.set(0.45, 1.65, -2.72);
  dashPanel.rotation.x = -0.2;
  for (const wx of [-0.45, 0.45]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.025, 0.025), trimMat);
    wiper.position.set(wx, 1.56, -2.92);
    root.add(wiper);
  }
  const visor = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.22), trimMat);
  visor.position.set(0, 2.28, -2.88);
  const stackL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 1.65, 12), chromeMat);
  stackL.position.set(-1.14, 1.88, -0.92);
  const stackR = stackL.clone();
  stackR.position.x = 1.14;
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.1), trimMat);
  mirrorL.position.set(-1.24, 1.84, -2.55);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.24;
  const chassisRail = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.24, 6.2), trimMat);
  chassisRail.position.set(0, 0.62, 0.2);
  root.add(cabBumper, grille, wind, dashPanel, visor, stackL, stackR, mirrorL, mirrorR, chassisRail);

  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.68, 4.18), bedMat);
  cargo.position.set(0, 1.56, 1.32);
  cargo.castShadow = true;
  root.add(cargo);
  for (let bz = -0.3; bz <= 2.9; bz += 0.8) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.72, 0.1), trimMat);
    rib.position.set(0, 1.56, bz);
    root.add(rib);
  }

  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(1.13, 1.28, -2.5);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 1.15), cabMat);
  doorSkin.position.set(0, 0, 0.6);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 0.92), glassMat);
  doorGlass.position.set(0, 0.62, 0.6);
  doorGlass.renderOrder = 2;
  driverDoorPivot.add(doorSkin, doorGlass);
  root.add(driverDoorPivot);

  const passengerDoorPivot = new THREE.Group();
  passengerDoorPivot.position.set(-1.13, 1.28, -2.5);
  root.add(passengerDoorPivot);

  const passengerSeatMount = new THREE.Group();
  passengerSeatMount.position.set(-0.52, 1.15, -1.85);
  root.add(passengerSeatMount);

  const seatMount = new THREE.Group();
  seatMount.position.set(0.52, 1.15, -1.85);
  root.add(seatMount);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.52, 1.55, -2.25);
  root.add(steeringWheel);

  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff3d1,
    map: textures.headlightOptic,
    emissive: 0xffe49e,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.65,
  });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.08), headMat);
  hlL.position.set(-0.78, 0.82, -2.92);
  const hlR = hlL.clone();
  hlR.position.x = 0.78;
  root.add(hlL, hlR);

  const brakeLights = new THREE.MeshStandardMaterial({
    color: 0xaa1111,
    emissive: 0xff2222,
    emissiveIntensity: 0.7,
  });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.08), brakeLights);
  tlL.position.set(-0.82, 0.72, 3.4);
  const tlR = tlL.clone();
  tlR.position.x = 0.82;
  root.add(tlL, tlR);

  const flameMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 });
  const flameGeo = new THREE.ConeGeometry(0.16, 0.9, 8);
  flameGeo.rotateX(Math.PI / 2);
  const boostFlame = new THREE.Mesh(flameGeo, flameMat);
  boostFlame.position.set(0, 0.5, 3.6);
  boostFlame.visible = false;
  root.add(boostFlame);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  for (const [wx, wy, wz, isFront] of [
    [-1.08, 0.48, -1.85, true],
    [1.08, 0.48, -1.85, true],
    [-1.08, 0.48, 0.85, false],
    [1.08, 0.48, 0.85, false],
    [-1.08, 0.48, 2.35, false],
    [1.08, 0.48, 2.35, false],
  ] as Array<[number, number, number, boolean]>) {
    const w = makeWheel(0.48, 0.3);
    wheels.push(w);
    if (isFront) {
      const p = new THREE.Group();
      p.position.set(wx, wy, wz);
      p.add(w);
      frontSteerPivots.push(p);
      root.add(p);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  const rocketPods = new THREE.Group();
  const podHullMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.72 });
  const podNozzleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  for (const px of [-1.26, 1.26]) {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 1.8, 10), podHullMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(px, 1.15, 1.45);
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 0.25, 10), podNozzleMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(px, 1.15, 2.42);
    rocketPods.add(pod, nozzle);
  }
  rocketPods.visible = false;
  root.add(rocketPods);

  return {
    root,
    wheels,
    frontSteerPivots,
    brakeLights,
    bodyMesh: cab,
    driverDoorPivot,
    passengerDoorPivot,
    seatMount,
    passengerSeatMount,
    steeringWheel,
    boostFlames: [boostFlame],
    rocketPods,
  };
}

/**
 * Malawi Police Fleet Reference:
 * White, boxy double-cab 4x4 pickup with dark-blue side stripe & MALAWI POLICE 990,
 * blue roof lightbar, black front bumper + bullbar, transparent cab glazing,
 * steerable front wheels, and rear canopy clearly marked "990 RAPID RESPONSE".
 */
export function createPoliceCar(textures: ProceduralTextureSet): PoliceCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.95, 5.85, 0.64);

  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f5f7,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.22,
    metalness: 0.16,
    clearcoat: 0.72,
    clearcoatRoughness: 0.13,
    envMapIntensity: 1.28,
  });
  const blackMat = new THREE.MeshStandardMaterial({
    color: 0x16191d,
    roughness: 0.74,
    metalness: 0.25,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8db3c9,
    roughness: 0.075,
    metalness: 0.16,
    envMapIntensity: 1.4,
    clearcoat: 0.92,
    clearcoatRoughness: 0.055,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.85 });
  const sideLiveryMat = new THREE.MeshStandardMaterial({
    map: textures.policeSideLivery,
    roughness: 0.36,
    metalness: 0.1,
  });
  const canopy990Mat = new THREE.MeshStandardMaterial({
    map: textures.policeCanopy990,
    roughness: 0.34,
    emissive: 0x1e293b,
    emissiveIntensity: 0.28,
  });

  // Sculpted front engine bay & fenders
  const frontBonnet = extrudeSymmetricBody(
    [
      [-2.42, 0.5],
      [-2.46, 0.98],
      [-2.25, 1.18],
      [-1.08, 1.24],
      [-1.05, 0.5],
    ],
    2.04,
    whiteMat,
    0.04,
  );
  root.add(frontBonnet);

  // Double-cab lower frame + pickup bed sides
  const bedBody = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 2.02), whiteMat);
  bedBody.position.set(0, 0.88, 1.46);
  bedBody.castShadow = true;
  bedBody.receiveShadow = true;
  root.add(bedBody);

  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.36, 1.72), whiteMat);
  cabFloor.position.set(0, 0.68, -0.26);
  root.add(cabFloor);

  // Side steps + wheel-arch flares
  for (const sx of [-1.05, 1.05]) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.75), blackMat);
    step.position.set(sx, 0.44, -0.25);
    root.add(step);
  }
  addWheelArchFlares(root, 1.02, 0.5, [-1.55, 1.52], 0.54, blackMat);

  // Dark-blue side stripe & MALAWI POLICE · 990 panels on left & right sides
  const sidePanelL = new THREE.Mesh(new THREE.PlaneGeometry(4.76, 0.66), sideLiveryMat);
  sidePanelL.rotation.y = -Math.PI / 2;
  sidePanelL.position.set(-1.05, 0.88, 0.02);
  const sidePanelR = new THREE.Mesh(new THREE.PlaneGeometry(4.76, 0.66), sideLiveryMat);
  sidePanelR.rotation.y = Math.PI / 2;
  sidePanelR.position.set(1.05, 0.88, 0.02);
  root.add(sidePanelL, sidePanelR);

  // Interior dash, tactical MDT console & seats visible through cab glazing
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.34, 0.4), interiorMat);
  dash.position.set(0, 1.12, -0.96);
  const mdtScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.18), dashDisplayMat);
  mdtScreen.userData.sharedMat = true;
  mdtScreen.position.set(0, 1.24, -0.82);
  mdtScreen.rotation.x = -0.25;
  const clusterScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), dashDisplayMat);
  clusterScreen.userData.sharedMat = true;
  clusterScreen.position.set(0.44, 1.22, -0.78);
  clusterScreen.rotation.x = -0.18;
  const seatBackL = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.62, 0.14), interiorMat);
  seatBackL.position.set(-0.44, 1.18, -0.05);
  const seatBackR = seatBackL.clone();
  seatBackR.position.x = 0.44;
  root.add(dash, mdtScreen, clusterScreen, seatBackL, seatBackR);

  // Cab pillars + recessed raked windshield + wipers + rear cab window + roof
  for (const [px, pz, tilt] of [
    [-0.88, -0.92, 0.34],
    [0.88, -0.92, 0.34],
    [-0.88, 0.42, -0.08],
    [0.88, 0.42, -0.08],
  ] as Array<[number, number, number]>) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.68, 0.1), blackMat);
    pillar.position.set(px, 1.52, pz);
    pillar.rotation.x = tilt;
    root.add(pillar);
  }
  for (const wx of [-0.36, 0.28]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.025, 0.025), blackMat);
    wiper.position.set(wx, 1.24, -1.04);
    wiper.rotation.z = 0.08;
    root.add(wiper);
  }

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.64, 0.04), glassMat);
  windshield.position.set(0, 1.52, -0.9);
  windshield.rotation.x = 0.34;
  windshield.renderOrder = 2;
  const cabRearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.58, 0.04), glassMat);
  cabRearGlass.position.set(0, 1.52, 0.4);
  cabRearGlass.renderOrder = 2;
  root.add(windshield, cabRearGlass);

  const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.1, 1.48), whiteMat);
  cabRoof.position.set(0, 1.88, -0.24);
  cabRoof.castShadow = true;
  root.add(cabRoof);

  // Boxy Rear Canopy marked 990 RAPID RESPONSE on sides & rear
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.78, 1.96), whiteMat);
  canopy.position.set(0, 1.62, 1.48);
  canopy.castShadow = true;
  root.add(canopy);

  const canopyRear = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.72), canopy990Mat);
  canopyRear.position.set(0, 1.62, 2.47);
  const canopySideL = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 0.72), canopy990Mat);
  canopySideL.rotation.y = -Math.PI / 2;
  canopySideL.position.set(-1.0, 1.62, 1.48);
  const canopySideR = new THREE.Mesh(new THREE.PlaneGeometry(1.84, 0.72), canopy990Mat);
  canopySideR.rotation.y = Math.PI / 2;
  canopySideR.position.set(1.0, 1.62, 1.48);
  root.add(canopyRear, canopySideL, canopySideR);

  // Heavy Black Front Bumper + Steel Bullbar + Twin Spotlights + Honeycomb Grille + Mirrors
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.32, 0.3), blackMat);
  frontBumper.position.set(0, 0.58, -2.52);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.28, 0.08), honeycombGrilleMat);
  grille.userData.sharedMat = true;
  grille.position.set(0, 0.94, -2.47);
  const bullbarBase = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.08, 0.12), blackMat);
  bullbarBase.position.set(0, 1.12, -2.6);
  const bullbarPostL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.12), blackMat);
  bullbarPostL.position.set(-0.52, 0.9, -2.6);
  const bullbarPostR = bullbarPostL.clone();
  bullbarPostR.position.x = 0.52;
  const spotMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    map: textures.headlightOptic,
    emissive: 0xfef08a,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.65,
  });
  const spotL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 14), spotMat);
  spotL.rotation.x = Math.PI / 2;
  spotL.position.set(-0.24, 0.88, -2.62);
  const spotR = spotL.clone();
  spotR.position.x = 0.24;
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.26, 0.22), blackMat);
  rearBumper.position.set(0, 0.54, 2.48);
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), blackMat);
  mirrorL.position.set(-1.08, 1.28, -0.78);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.08;
  // Right-side raised 4x4 A-pillar air intake snorkel & ram scoop (Ref #10 Land Cruiser 79 990)
  const snorkelFeed = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.58), blackMat);
  snorkelFeed.position.set(1.01, 1.22, -1.28);
  const snorkelStem = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.66, 0.11), blackMat);
  snorkelStem.position.set(1.01, 1.56, -0.94);
  snorkelStem.rotation.x = 0.34;
  const snorkelHead = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.15, 0.21), blackMat);
  snorkelHead.position.set(1.01, 1.90, -0.82);
  root.add(frontBumper, grille, bullbarBase, bullbarPostL, bullbarPostR, spotL, spotR, rearBumper, mirrorL, mirrorR, snorkelFeed, snorkelStem, snorkelHead);

  // Headlights with glass lenses + Taillights
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    map: textures.headlightOptic,
    emissive: 0xffecb3,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 2.0,
  });
  for (const hx of [-0.74, 0.74]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.18, 0.07), headMat);
    hl.position.set(hx, 0.94, -2.47);
    const hlLens = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.025), glassMat);
    hlLens.position.set(hx, 0.94, -2.51);
    root.add(hl, hlLens);
  }

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xcc1111,
    emissive: 0xff2222,
    emissiveIntensity: 1.4,
  });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.08), tailMat);
  tlL.position.set(-0.84, 0.94, 2.48);
  const tlR = tlL.clone();
  tlR.position.x = 0.84;
  root.add(tlL, tlR);

  // Blue Roof Lightbar with Clear Polycarbonate Shell + Siren Horn Pod
  const blueBeaconL = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d8cff,
    emissiveIntensity: 1.5,
    roughness: 0.14,
  });
  const blueBeaconR = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d8cff,
    emissiveIntensity: 1.5,
    roughness: 0.14,
  });
  const lightBarBase = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.07, 0.28), blackMat);
  lightBarBase.position.set(0, 1.96, -0.45);
  const sirenCenter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.28), whiteMat);
  sirenCenter.position.set(0, 2.03, -0.45);
  const podL = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.24), blueBeaconL);
  podL.position.set(-0.42, 2.04, -0.45);
  const podR = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.13, 0.24), blueBeaconR);
  podR.position.set(0.42, 2.04, -0.45);
  const barCover = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.17, 0.29), glassMat);
  barCover.position.set(0, 2.04, -0.45);
  barCover.renderOrder = 2;
  root.add(lightBarBase, sirenCenter, podL, podR, barCover);

  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.24),
    new THREE.MeshStandardMaterial({ map: textures.platePolice, roughness: 0.4 }),
  );
  plate.position.set(0, 0.82, 2.49);
  const frontPlate = plate.clone();
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, 0.58, -2.68);
  root.add(plate, frontPlate);

  // Driver seat, RHD steering wheel & articulated driver door with window glass
  const seatMount = new THREE.Group();
  seatMount.position.set(0.46, 0.72, -0.35);
  root.add(seatMount);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.46, 1.24, -0.82);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 18), blackMat);
  steeringWheel.add(wheelRim);
  root.add(steeringWheel);

  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(1.01, 0.96, -0.98);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.52, 0.92), whiteMat);
  doorSkin.position.set(-0.04, 0, 0.46);
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.86), blackMat);
  doorFrameTop.position.set(-0.07, 0.72, 0.44);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.46, 0.78), glassMat);
  doorGlass.position.set(-0.07, 0.46, 0.44);
  doorGlass.renderOrder = 2;
  driverDoorPivot.add(doorSkin, doorFrameTop, doorGlass);
  root.add(driverDoorPivot);

  // 4x4 Off-Road Wheels with steerable front pivots
  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  for (const [wx, wy, wz, isFront] of [
    [-1.02, 0.48, -1.55, true],
    [1.02, 0.48, -1.55, true],
    [-1.02, 0.48, 1.52, false],
    [1.02, 0.48, 1.52, false],
  ] as Array<[number, number, number, boolean]>) {
    const w = makeWheel(0.48, 0.32);
    wheels.push(w);
    if (isFront) {
      const p = new THREE.Group();
      p.position.set(wx, wy, wz);
      p.add(w);
      frontSteerPivots.push(p);
      root.add(p);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  return {
    root,
    wheels,
    frontSteerPivots,
    blueBeaconL,
    blueBeaconR,
    driverDoorPivot,
    seatMount,
    steeringWheel,
    brakeLights: tailMat,
  };
}

export function createLegacyPoliceCar(textures: ProceduralTextureSet): PoliceCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.9, 5.8);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.4 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f1a24, roughness: 0.1, metalness: 0.85 });
  const sideLiveryMat = new THREE.MeshStandardMaterial({ map: textures.policeSideLivery, roughness: 0.36 });
  const canopy990Mat = new THREE.MeshStandardMaterial({ map: textures.policeCanopy990, roughness: 0.34 });

  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.78, 4.9), whiteMat);
  lowerBody.position.set(0, 0.88, 0);
  lowerBody.castShadow = true;
  const sidePanelL = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 0.74), sideLiveryMat);
  sidePanelL.rotation.y = -Math.PI / 2;
  sidePanelL.position.set(-1.05, 0.88, 0);
  const sidePanelR = new THREE.Mesh(new THREE.PlaneGeometry(4.75, 0.74), sideLiveryMat);
  sidePanelR.rotation.y = Math.PI / 2;
  sidePanelR.position.set(1.05, 0.88, 0);
  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.62, 1.95), glassMat);
  cabGlass.position.set(0, 1.56, -0.42);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.76, 1.88), whiteMat);
  canopy.position.set(0, 1.62, 1.48);
  const canopyRear = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 0.72), canopy990Mat);
  canopyRear.position.set(0, 1.62, 2.43);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.36, 0.34), blackMat);
  frontBumper.position.set(0, 0.64, -2.52);
  root.add(lowerBody, sidePanelL, sidePanelR, cabGlass, canopy, canopyRear, frontBumper);

  const blueBeaconL = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.2 });
  const blueBeaconR = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.2 });
  const podL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.26), blueBeaconL);
  podL.position.set(-0.36, 1.98, -0.45);
  const podR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.26), blueBeaconR);
  podR.position.set(0.36, 1.98, -0.45);
  root.add(podL, podR);

  const tailMat = new THREE.MeshStandardMaterial({ color: 0xcc1111, emissive: 0xff2222, emissiveIntensity: 1.4 });
  const seatMount = new THREE.Group();
  seatMount.position.set(0.46, 0.72, -0.35);
  const steeringWheel = new THREE.Group();
  const driverDoorPivot = new THREE.Group();
  root.add(seatMount, steeringWheel, driverDoorPivot);

  const wheels: THREE.Mesh[] = [];
  const legacyPoliceWheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 12);
  legacyPoliceWheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-1.02, 0.48, -1.55],
    [1.02, 0.48, -1.55],
    [-1.02, 0.48, 1.52],
    [1.02, 0.48, 1.52],
  ]) {
    const w = new THREE.Mesh(legacyPoliceWheelGeo, blackMat);
    w.position.set(wx, wy, wz);
    wheels.push(w);
    root.add(w);
  }
  return { root, wheels, frontSteerPivots: [], blueBeaconL, blueBeaconR, driverDoorPivot, seatMount, steeringWheel, brakeLights: tailMat };
}

/**
 * Road Traffic Directorate Land Rover 110 4x4 Interceptor SUV:
 * Iconic boxy tall Land Rover Defender/Discovery silhouette with front winch bullbar + spotlights,
 * raised A-pillar air snorkel, Alpine roof skylights, tailgate full-size spare tire with 040 cover,
 * high-visibility Blue+Red/Amber roof siren lightbar, and prominent "040" markings on bonnet, doors,
 * roof crest, and rear spare wheel cover, plus 040 MG 001/002/003 fleet plates.
 */
export function createDirectorateCar(
  textures: ProceduralTextureSet,
  plate: '040 MG 001' | '040 MG 002' | '040 MG 003',
): DirectorateCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.95, 5.65, 0.66);

  const whiteMat = new THREE.MeshStandardMaterial({
    color: 0xf5f5f0,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.2,
    metalness: 0.2,
    envMapIntensity: 1.22,
  });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x171b20, roughness: 0.72, metalness: 0.28 });
  const gunmetalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.65 });
  const blueTrimMat = new THREE.MeshStandardMaterial({ color: 0x144291, roughness: 0.36 });
  const yellowTrimMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    roughness: 0.34,
    emissive: 0x443300,
    emissiveIntensity: 0.22,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x8bb6cc,
    roughness: 0.06,
    metalness: 0.45,
    envMapIntensity: 1.3,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1c222a, roughness: 0.86 });
  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.directorateSideLivery,
    roughness: 0.34,
    emissive: 0x1e293b,
    emissiveIntensity: 0.18,
  });
  const badge040Mat = new THREE.MeshStandardMaterial({
    map: textures.directorate040Badge,
    roughness: 0.32,
    emissive: 0x1e293b,
    emissiveIntensity: 0.24,
  });

  // Sculpted Land Rover 110 front bonnet & clam-shell wings (leaves center door gap for RHD driverDoorPivot)
  const frontClip = extrudeSymmetricBody(
    [
      [-2.42, 0.48],
      [-2.46, 1.02],
      [-2.32, 1.24],
      [-0.86, 1.3],
      [-0.82, 0.48],
    ],
    2.04,
    whiteMat,
    0.04,
  );
  root.add(frontClip);

  // Tall upright Land Rover SUV rear body & C/D-pillar quarter flanks
  const rearClip = extrudeSymmetricBody(
    [
      [0.44, 0.48],
      [0.44, 1.3],
      [2.24, 1.3],
      [2.32, 0.96],
      [2.32, 0.48],
    ],
    2.04,
    whiteMat,
    0.04,
  );
  root.add(rearClip);

  const rearCabinUpper = extrudeSymmetricBody(
    [
      [0.72, 1.28],
      [0.78, 1.96],
      [2.12, 1.94],
      [2.24, 1.28],
    ],
    1.88,
    whiteMat,
    0.035,
  );
  root.add(rearCabinUpper);

  // Heavy rocker sills, side rock-sliders & Land Rover trapezoidal wheel-arch flares
  const lowerFloor = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.26, 1.48), whiteMat);
  lowerFloor.position.set(0, 0.56, -0.18);
  root.add(lowerFloor);
  for (const sx of [-1.05, 1.05]) {
    const rockSlider = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 1.86), blackMat);
    rockSlider.position.set(sx, 0.44, -0.05);
    root.add(rockSlider);
  }
  addWheelArchFlares(root, 1.02, 0.5, [-1.54, 1.5], 0.52, blackMat);

  // Side alternating blue/yellow battenburg + bold 040 & ROAD TRAFFIC DIRECTORATE panels
  const doorL = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 0.66), sideMat);
  doorL.rotation.y = -Math.PI / 2;
  doorL.position.set(-1.04, 0.9, -0.04);
  const doorR = new THREE.Mesh(new THREE.PlaneGeometry(4.42, 0.66), sideMat);
  doorR.rotation.y = Math.PI / 2;
  doorR.position.set(1.04, 0.9, -0.04);
  root.add(doorL, doorR);

  // Prominent 040 Bonnet Crest Decal
  const hood040 = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), badge040Mat);
  hood040.rotation.x = -Math.PI / 2;
  hood040.position.set(0, 1.29, -1.66);
  const hoodHiVisBand = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.03, 0.34), yellowTrimMat);
  hoodHiVisBand.position.set(0, 1.25, -2.2);
  root.add(hood040, hoodHiVisBand);

  // SUV Interior dash, enforcement MDT screen & high-back seats
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.34, 0.42), interiorMat);
  dash.position.set(0, 1.18, -0.78);
  const mdtPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), dashDisplayMat);
  mdtPanel.userData.sharedMat = true;
  mdtPanel.position.set(0, 1.32, -0.64);
  mdtPanel.rotation.x = -0.25;
  const seatBackL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.64, 0.14), interiorMat);
  seatBackL.position.set(-0.44, 1.26, 0.06);
  const seatBackR = seatBackL.clone();
  seatBackR.position.x = 0.44;
  root.add(dash, mdtPanel, seatBackL, seatBackR);

  // Upright Land Rover A/B/C pillars + raked windshield + wipers + rear alpine side glazing
  for (const [px, pz, tilt] of [
    [-0.9, -0.74, 0.24],
    [0.9, -0.74, 0.24],
    [-0.9, 0.44, 0],
    [0.9, 0.44, 0],
  ] as Array<[number, number, number]>) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.1), blackMat);
    p.position.set(px, 1.62, pz);
    p.rotation.x = tilt;
    root.add(p);
  }
  for (const wx of [-0.36, 0.3]) {
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.025, 0.025), blackMat);
    wiper.position.set(wx, 1.32, -0.84);
    root.add(wiper);
  }
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 0.04), glassMat);
  windshield.position.set(0, 1.62, -0.74);
  windshield.rotation.x = 0.24;
  windshield.renderOrder = 2;
  const sideCargoGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.54, 1.18), glassMat);
  sideCargoGlassL.position.set(-0.95, 1.64, 1.46);
  const sideCargoGlassR = sideCargoGlassL.clone();
  sideCargoGlassR.position.x = 0.95;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.54, 0.04), glassMat);
  rearGlass.position.set(0, 1.64, 2.2);
  root.add(windshield, sideCargoGlassL, sideCargoGlassR, rearGlass);

  // Roof + Safari Expedition Rack + Alpine Skylight Strip
  const roof = extrudeSymmetricBody(
    [
      [-0.64, 1.94],
      [-0.56, 2.04],
      [2.08, 2.04],
      [2.16, 1.94],
    ],
    1.86,
    whiteMat,
    0.03,
  );
  root.add(roof);
  const safariRack = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.07, 2.15), blackMat);
  safariRack.position.set(0, 2.08, 0.75);
  const alpineL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.14, 0.72), glassMat);
  alpineL.position.set(-0.88, 1.96, 1.42);
  const alpineR = alpineL.clone();
  alpineR.position.x = 0.88;
  root.add(safariRack, alpineL, alpineR);

  // Raised Right-Side Land Rover A-Pillar Air Intake Snorkel
  const snorkelPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.92, 12), blackMat);
  snorkelPipe.position.set(1.04, 1.56, -0.76);
  snorkelPipe.rotation.x = 0.2;
  const snorkelCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.16), blackMat);
  snorkelCap.position.set(1.04, 2.02, -0.66);
  root.add(snorkelPipe, snorkelCap);

  // Heavy Land Rover Front Steel Winch Bullbar + Spotlights + Honeycomb Grille + Lower Skid Plate
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.3, 0.28), blackMat);
  frontBumper.position.set(0, 0.58, -2.52);
  const skidPlate = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.22, 0.18), gunmetalMat);
  skidPlate.position.set(0, 0.4, -2.42);
  skidPlate.rotation.x = -0.35;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.08), honeycombGrilleMat);
  grille.userData.sharedMat = true;
  grille.position.set(0, 0.98, -2.47);
  const bullTop = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.075, 0.1), blackMat);
  bullTop.position.set(0, 1.18, -2.6);
  const bullPostL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.52, 0.1), blackMat);
  bullPostL.position.set(-0.56, 0.92, -2.6);
  const bullPostR = bullPostL.clone();
  bullPostR.position.x = 0.56;
  const spotMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    map: textures.headlightOptic,
    emissive: 0xfef08a,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.8,
  });
  const spotL = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.09, 14), spotMat);
  spotL.rotation.x = Math.PI / 2;
  spotL.position.set(-0.26, 0.88, -2.62);
  const spotR = spotL.clone();
  spotR.position.x = 0.26;

  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.12), blackMat);
  mirrorL.position.set(-1.08, 1.42, -0.66);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.08;
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.28, 0.24), blackMat);
  rearBumper.position.set(0, 0.54, 2.38);
  const rearHazardStripe = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 0.05), blueTrimMat);
  rearHazardStripe.position.set(0, 0.84, 2.34);
  root.add(frontBumper, skidPlate, grille, bullTop, bullPostL, bullPostR, spotL, spotR, mirrorL, mirrorR, rearBumper, rearHazardStripe);

  // Rear Tailgate-Mounted Full-Size Spare Wheel with prominent "040" Hard Cover
  const spareTire = makeWheel(0.44, 0.28);
  spareTire.rotation.y = Math.PI / 2;
  spareTire.position.set(-0.18, 1.06, 2.46);
  const spareCover = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 20), badge040Mat);
  spareCover.rotation.x = Math.PI / 2;
  spareCover.position.set(-0.18, 1.06, 2.61);
  const spareBadgeFace = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), badge040Mat);
  spareBadgeFace.position.set(-0.18, 1.06, 2.642);
  root.add(spareTire, spareCover, spareBadgeFace);

  // High-Visibility Dual-Tone Roof Lightbar with Clear Shell + Center Siren Horn Speaker + Roof 040 Crest
  const blueBeacon = new THREE.MeshStandardMaterial({
    color: 0x1d8cff,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.6,
    roughness: 0.14,
  });
  const amberBeacon = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
    roughness: 0.14,
  });
  const barMount = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.06, 0.28), blackMat);
  barMount.position.set(0, 2.08, -0.25);
  const sirenPod = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.28), blackMat);
  sirenPod.position.set(0, 2.15, -0.25);
  const sirenMouth = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.08, 12), gunmetalMat);
  sirenMouth.rotation.x = Math.PI / 2;
  sirenMouth.position.set(0, 2.15, -0.4);
  const barLeft = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.23), blueBeacon);
  barLeft.position.set(-0.44, 2.15, -0.25);
  const barRight = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.23), amberBeacon);
  barRight.position.set(0.44, 2.15, -0.25);
  const barShroud = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.16, 0.27), glassMat);
  barShroud.position.set(0, 2.15, -0.25);
  barShroud.renderOrder = 2;
  root.add(barMount, sirenPod, sirenMouth, barLeft, barRight, barShroud);

  // Iconic Round Land Rover Defender Twin Halo LED Headlamps & Vertical Tail Lamps
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    map: textures.headlightOptic,
    emissive: 0xffe49e,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 2.0,
  });
  const hlL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.08, 16), headMat);
  hlL.rotation.x = Math.PI / 2;
  hlL.position.set(-0.74, 0.98, -2.47);
  const hlR = hlL.clone();
  hlR.position.x = 0.74;
  root.add(hlL, hlR);

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xcc1111,
    emissive: 0xff2222,
    emissiveIntensity: 1.45,
  });
  const tlL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.08), tailMat);
  tlL.position.set(-0.88, 0.98, 2.34);
  const tlR = tlL.clone();
  tlR.position.x = 0.88;
  root.add(tlL, tlR);

  const plateTex =
    plate === '040 MG 001'
      ? textures.plate040MG001
      : plate === '040 MG 002'
        ? textures.plate040MG002
        : textures.plate040MG003;
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0x3b2e00,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.24), plateMat);
  rearPlate.position.set(0.48, 0.74, 2.37);
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.24), plateMat);
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, 0.58, -2.67);
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.28, 0.09), plateMat);
  roofSign.position.set(0, 2.26, 0.45);
  const roof040Left = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), badge040Mat);
  roof040Left.rotation.x = -Math.PI / 2;
  roof040Left.position.set(0, 2.13, 1.32);
  root.add(rearPlate, frontPlate, roofSign, roof040Left);

  const seatMount = new THREE.Group();
  seatMount.position.set(0.45, 0.82, -0.18);
  root.add(seatMount);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0.45, 1.32, -0.64);
  steeringWheel.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.024, 10, 18), blackMat);
  steeringWheel.add(wheelRim);
  root.add(steeringWheel);

  const driverDoorPivot = new THREE.Group();
  driverDoorPivot.position.set(1.01, 1.0, -0.78);
  const doorSkin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.54, 1.08), whiteMat);
  doorSkin.position.set(-0.04, 0, 0.54);
  const doorFrameTop = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 1.0), blackMat);
  doorFrameTop.position.set(-0.06, 0.78, 0.52);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.48, 0.9), glassMat);
  doorGlass.position.set(-0.06, 0.5, 0.52);
  doorGlass.renderOrder = 2;
  driverDoorPivot.add(doorSkin, doorFrameTop, doorGlass);
  root.add(driverDoorPivot);

  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  for (const [wx, wy, wz, isFront] of [
    [-1.02, 0.46, -1.54, true],
    [1.02, 0.46, -1.54, true],
    [-1.02, 0.46, 1.5, false],
    [1.02, 0.46, 1.5, false],
  ] as Array<[number, number, number, boolean]>) {
    const w = makeWheel(0.46, 0.31);
    wheels.push(w);
    if (isFront) {
      const p = new THREE.Group();
      p.position.set(wx, wy, wz);
      p.add(w);
      frontSteerPivots.push(p);
      root.add(p);
    } else {
      w.position.set(wx, wy, wz);
      root.add(w);
    }
  }

  return {
    root,
    wheels,
    frontSteerPivots,
    blueBeacon,
    amberBeacon,
    plate,
    driverDoorPivot,
    seatMount,
    steeringWheel,
    brakeLights: tailMat,
  };
}

function buildHoverBikeBase(
  textures: ProceduralTextureSet,
  opts: {
    faction: 'police' | 'directorate';
    plate?: '040 MG 001' | '040 MG 002' | '040 MG 003';
  },
): HoverBikeRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 1.55, 3.35, 0.56);

  const chassisTilt = new THREE.Group();
  root.add(chassisTilt);

  const isDir = opts.faction === 'directorate';
  const hullColor = isDir ? 0xf8fafc : 0x0f2554;
  const accentColor = isDir ? 0xfacc15 : 0x38bdf8;
  const plasmaHex = isDir ? 0x22d3ee : 0x38bdf8;

  const hullMat = new THREE.MeshStandardMaterial({
    color: hullColor,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.18,
    metalness: 0.48,
    envMapIntensity: 1.25,
  });
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x161b22,
    roughness: 0.55,
    metalness: 0.72,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: isDir ? 0x854d0e : 0x0284c7,
    emissiveIntensity: 0.45,
    roughness: 0.28,
    metalness: 0.35,
  });
  const plasmaMat = new THREE.MeshStandardMaterial({
    color: plasmaHex,
    emissive: plasmaHex,
    emissiveIntensity: 2.3,
    roughness: 0.15,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.6,
    envMapIntensity: 1.3,
    transparent: true,
    opacity: 0.52,
  });

  // Sculpted futuristic aero interceptor fuselage (front nose -Z, twin tailboom +Z)
  const mainFuselage = extrudeSymmetricBody(
    [
      [-1.36, 0.48],
      [-1.44, 0.66],
      [-1.12, 0.92],
      [-0.48, 1.04],
      [0.02, 0.84],
      [0.88, 0.96],
      [1.24, 0.74],
      [1.16, 0.46],
    ],
    0.58,
    hullMat,
    0.035,
  );
  chassisTilt.add(mainFuselage);

  // Side aero intake cowls / anti-grav stabilizer fins
  for (const sx of [-0.38, 0.38]) {
    const pod = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 1.88), frameMat);
    pod.position.set(sx, 0.64, -0.06);
    pod.castShadow = true;
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.74), accentMat);
    fin.position.set(sx * 1.18, 0.72, 0.66);
    fin.rotation.z = sx < 0 ? 0.28 : -0.28;
    const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.56), hullMat);
    winglet.position.set(sx * 1.32, 0.6, -0.78);
    winglet.rotation.z = sx < 0 ? -0.18 : 0.18;
    chassisTilt.add(pod, fin, winglet);
  }

  // Twin underneath Anti-Gravity Repulsor Turbine Rings + glowing field cores
  const repulsorRings: THREE.Mesh[] = [];
  for (const rz of [-0.74, 0.68]) {
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.14, 18), frameMat);
    shroud.position.set(0, 0.36, rz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.055, 10, 22), plasmaMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, 0.3, rz);
    repulsorRings.push(ring);
    chassisTilt.add(shroud, ring);
  }

  // Twin Rear Plasma Thruster Nozzles & Exhaust Cones
  const thrusterCones: THREE.Mesh[] = [];
  for (const tx of [-0.2, 0.2]) {
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.36, 12), frameMat);
    nozzle.rotation.x = Math.PI / 2;
    nozzle.position.set(tx, 0.74, 1.24);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.46, 10), plasmaMat);
    cone.rotation.x = Math.PI / 2;
    cone.position.set(tx, 0.74, 1.56);
    thrusterCones.push(cone);
    chassisTilt.add(nozzle, cone);
  }

  // Front HUD Aero Windscreen + Handlebars + Twin LED Projector Headlights
  const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.04), visorMat);
  windscreen.position.set(0, 1.15, -0.78);
  windscreen.rotation.x = 0.52;
  const barCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.86, 8), frameMat);
  barCenter.rotation.z = Math.PI / 2;
  barCenter.position.set(0, 1.05, -0.52);
  const headLampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
  });
  const hlL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), headLampMat);
  hlL.position.set(-0.18, 0.74, -1.42);
  const hlR = hlL.clone();
  hlR.position.x = 0.18;
  chassisTilt.add(windscreen, barCenter, hlL, hlR);

  // Livery / 990 or 040 Badges & Plate
  if (isDir) {
    const badgeMat = new THREE.MeshStandardMaterial({
      map: textures.directorate040Badge,
      emissive: 0x1e293b,
      emissiveIntensity: 0.25,
      roughness: 0.3,
    });
    const nose040 = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), badgeMat);
    nose040.rotation.x = -Math.PI / 2 + 0.34;
    nose040.position.set(0, 0.96, -1.04);
    const side040L = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.26), badgeMat);
    side040L.rotation.y = -Math.PI / 2;
    side040L.position.set(-0.51, 0.68, -0.08);
    const side040R = side040L.clone();
    side040R.rotation.y = Math.PI / 2;
    side040R.position.x = 0.51;
    chassisTilt.add(nose040, side040L, side040R);
    if (opts.plate) {
      const pTex =
        opts.plate === '040 MG 001'
          ? textures.plate040MG001
          : opts.plate === '040 MG 002'
            ? textures.plate040MG002
            : textures.plate040MG003;
      const rearPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(0.48, 0.16),
        new THREE.MeshStandardMaterial({ map: pTex, emissive: 0x332800, emissiveIntensity: 0.35 }),
      );
      rearPlate.position.set(0, 0.96, 1.24);
      chassisTilt.add(rearPlate);
    }
  } else {
    const policeBadgeMat = new THREE.MeshStandardMaterial({
      map: textures.policeCanopy990,
      emissive: 0x0f172a,
      emissiveIntensity: 0.25,
      roughness: 0.32,
    });
    const side990L = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.24), policeBadgeMat);
    side990L.rotation.y = -Math.PI / 2;
    side990L.position.set(-0.51, 0.68, -0.04);
    const side990R = side990L.clone();
    side990R.rotation.y = Math.PI / 2;
    side990R.position.x = 0.51;
    const plate990 = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.16),
      new THREE.MeshStandardMaterial({ map: textures.platePolice, roughness: 0.35 }),
    );
    plate990.position.set(0, 0.96, 1.24);
    chassisTilt.add(side990L, side990R, plate990);
  }

  // Dual Siren / Strobe Lightpods (Rear Mast + Front Cowls)
  const blueBeaconL = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    emissive: 0x1d8cff,
    emissiveIntensity: 1.8,
    roughness: 0.14,
  });
  const blueBeaconR = new THREE.MeshStandardMaterial({
    color: isDir ? 0xf59e0b : 0x2563eb,
    emissive: isDir ? 0xef4444 : 0x1d8cff,
    emissiveIntensity: 1.8,
    roughness: 0.14,
  });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.52, 8), frameMat);
  mast.position.set(0, 1.18, 0.94);
  const barPodL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), blueBeaconL);
  barPodL.position.set(-0.15, 1.44, 0.94);
  const barPodR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.09, 0.12), blueBeaconR);
  barPodR.position.set(0.15, 1.44, 0.94);
  const frontFlashL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), blueBeaconL);
  frontFlashL.position.set(-0.34, 0.84, -1.04);
  const frontFlashR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), blueBeaconR);
  frontFlashR.position.set(0.34, 0.84, -1.04);
  chassisTilt.add(mast, barPodL, barPodR, frontFlashL, frontFlashR);

  // Mounted Helmeted Officer Rider gripping handlebars
  const rider = isDir ? createDirectorateOfficerCharacter() : createPoliceOfficerCharacter();
  const helmetShell = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), hullMat);
  helmetShell.position.set(0, 0.04, 0.01);
  const helmetVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.09, 12, 1, false, -1.1, 2.2), visorMat);
  helmetVisor.rotation.y = Math.PI;
  helmetVisor.position.set(0, 0.02, -0.015);
  rider.headGroup.add(helmetShell, helmetVisor);
  posePlayerCharacter(rider, 'sit', 0, 0, false);
  rider.hips.position.y = 0.24;
  rider.torso.rotation.x = 0.34;
  rider.armLPivot.rotation.x = -1.32;
  rider.armRPivot.rotation.x = -1.32;
  rider.legLPivot.rotation.set(-0.75, 0, -0.22);
  rider.legRPivot.rotation.set(-0.75, 0, 0.22);
  rider.root.position.set(0, 0.72, 0.08);
  chassisTilt.add(rider.root);

  return {
    root,
    chassisTilt,
    repulsorRings,
    thrusterCones,
    blueBeaconL,
    blueBeaconR,
    amberBeacon: isDir ? blueBeaconR : undefined,
    rider,
    plate: opts.plate,
  };
}

export function createPoliceHoverBike(textures: ProceduralTextureSet): HoverBikeRig {
  return buildHoverBikeBase(textures, { faction: 'police' });
}

export function createDirectorateHoverBike(
  textures: ProceduralTextureSet,
  plate: '040 MG 001' | '040 MG 002' | '040 MG 003' = '040 MG 001',
): HoverBikeRig {
  return buildHoverBikeBase(textures, { faction: 'directorate', plate });
}

export function createLegacyDirectorateCar(
  textures: ProceduralTextureSet,
  plate: '040 MG 001' | '040 MG 002' | '040 MG 003',
): DirectorateCarRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.7, 5.2);
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf6f6f3, roughness: 0.4 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x101c26, roughness: 0.1, metalness: 0.88 });
  const sideMat = new THREE.MeshStandardMaterial({ map: textures.directorateSideLivery, roughness: 0.36 });

  const lowerSedan = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.62, 4.55), whiteMat);
  lowerSedan.position.set(0, 0.68, 0);
  lowerSedan.castShadow = true;
  const doorL = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.6), sideMat);
  doorL.rotation.y = -Math.PI / 2;
  doorL.position.set(-0.98, 0.69, 0);
  const doorR = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 0.6), sideMat);
  doorR.rotation.y = Math.PI / 2;
  doorR.position.set(0.98, 0.69, 0);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.52, 2.18), glassMat);
  cabin.position.set(0, 1.24, 0.08);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 1.85), whiteMat);
  roof.position.set(0, 1.52, 0.08);
  root.add(lowerSedan, doorL, doorR, cabin, roof);

  const blueBeacon = new THREE.MeshStandardMaterial({ color: 0x1d8cff, emissive: 0x0ea5e9, emissiveIntensity: 1.5 });
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.09, 0.22), blueBeacon);
  lowBar.position.set(0, 1.61, 0.06);
  root.add(lowBar);

  const plateTex =
    plate === '040 MG 001'
      ? textures.plate040MG001
      : plate === '040 MG 002'
        ? textures.plate040MG002
        : textures.plate040MG003;
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.35 });
  const roofSign = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.36, 0.08), plateMat);
  roofSign.position.set(0, 1.88, 0.18);
  root.add(roofSign);

  const tailMat = new THREE.MeshStandardMaterial({ color: 0xcc1111, emissive: 0xff2222, emissiveIntensity: 1.3 });
  const seatMount = new THREE.Group();
  const steeringWheel = new THREE.Group();
  const driverDoorPivot = new THREE.Group();
  root.add(seatMount, steeringWheel, driverDoorPivot);

  const wheels: THREE.Mesh[] = [];
  const legacyDirWheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.25, 12);
  legacyDirWheelGeo.rotateZ(Math.PI / 2);
  for (const [wx, wy, wz] of [
    [-0.96, 0.38, -1.42],
    [0.96, 0.38, -1.42],
    [-0.96, 0.38, 1.42],
    [0.96, 0.38, 1.42],
  ]) {
    const w = new THREE.Mesh(legacyDirWheelGeo, glassMat);
    w.position.set(wx, wy, wz);
    wheels.push(w);
    root.add(w);
  }
  return { root, wheels, frontSteerPivots: [], blueBeacon, plate, driverDoorPivot, seatMount, steeringWheel, brakeLights: tailMat };
}

function makeProcAircraftDecalMat(
  text: string,
  bgColor: string,
  fgColor: string,
  stripeColor?: string,
): THREE.MeshStandardMaterial {
  if (typeof document === 'undefined') {
    return new THREE.MeshStandardMaterial({ color: fgColor, roughness: 0.45, metalness: 0.12 });
  }
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (stripeColor) {
      ctx.fillStyle = stripeColor;
      ctx.fillRect(0, 4, canvas.width, 8);
      ctx.fillRect(0, canvas.height - 12, canvas.width, 8);
    }
    ctx.fillStyle = fgColor;
    ctx.font = 'bold 34px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.36,
    metalness: 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function addTailBumper(parent: THREE.Object3D, mat: THREE.Material, y: number, z: number): void {
  const bumperCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, y, z - 0.16),
    new THREE.Vector3(0, y - 0.34, z + 0.08),
    new THREE.Vector3(0, y - 0.24, z + 0.44),
  ]);
  const bumper = new THREE.Mesh(new THREE.TubeGeometry(bumperCurve, 8, 0.028, 6, false), mat);
  parent.add(bumper);
}

export function createGazelleHelicopter(textures: ProceduralTextureSet): GazelleRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 4.4, 7.6);

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const fuselageMat = new THREE.MeshPhysicalMaterial({
    color: 0x3b593f,
    roughness: 0.24,
    metalness: 0.36,
    envMapIntensity: 1.25,
    clearcoat: 0.52,
    clearcoatRoughness: 0.18,
  });
  const stripeMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2b705,
    roughness: 0.32,
    metalness: 0.22,
    clearcoat: 0.28,
    clearcoatRoughness: 0.22,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x262b30,
    roughness: 0.32,
    metalness: 0.86,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe3ec,
    roughness: 0.16,
    metalness: 0.92,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x163140,
    roughness: 0.055,
    metalness: 0.18,
    envMapIntensity: 1.5,
    clearcoat: 0.98,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1d252c, roughness: 0.84 });

  const skidL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 10), metalMat);
  skidL.rotation.x = Math.PI / 2;
  skidL.position.set(-0.95, 0.1, -0.2);
  const skidTipL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.38, 10), metalMat);
  skidTipL.position.set(-0.95, 0.22, -2.42);
  skidTipL.rotation.x = -0.68;
  const skidR = skidL.clone();
  skidR.position.x = 0.95;
  const skidTipR = skidTipL.clone();
  skidTipR.position.x = 0.95;
  bodyTilt.add(skidL, skidTipL, skidR, skidTipR);

  for (const zOff of [-1.0, 0.7]) {
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.95, 0.11, zOff),
      new THREE.Vector3(-0.84, 0.52, zOff),
      new THREE.Vector3(-0.42, 0.68, zOff),
      new THREE.Vector3(0.42, 0.68, zOff),
      new THREE.Vector3(0.84, 0.52, zOff),
      new THREE.Vector3(0.95, 0.11, zOff),
    ]);
    const crossTube = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 14, 0.048, 8, false), metalMat);
    crossTube.castShadow = true;
    bodyTilt.add(crossTube);
  }
  for (const sx of [-0.95, 0.95]) {
    const stepPlate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 1.35), chromeMat);
    stepPlate.position.set(sx * 0.94, 0.16, -0.3);
    bodyTilt.add(stepPlate);
  }

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.92, 1.85, 10, 18), fuselageMat);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(0.95, 1, 0.85);
  hull.position.set(0, 1.25, -0.25);
  hull.castShadow = true;
  bodyTilt.add(hull);

  // Cockpit interior detail inside glazed bubble canopy: twin seats + headrests + cyclic/collective + illuminated avionics
  const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.15), interiorMat);
  cabinFloor.position.set(0, 0.72, -1.25);
  bodyTilt.add(cabinFloor);
  for (const sx of [-0.28, 0.28]) {
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.48, 0.1), interiorMat);
    sBack.position.set(sx, 1.05, -1.04);
    const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.15, 0.09), interiorMat);
    sHead.position.set(sx, 1.35, -1.02);
    const cyclic = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.36, 8), metalMat);
    cyclic.position.set(sx, 0.92, -1.34);
    cyclic.rotation.x = -0.22;
    bodyTilt.add(sBack, sHead, cyclic);
  }
  const glareHood = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.26), interiorMat);
  glareHood.position.set(0, 1.14, -1.62);
  const avionics = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.18), avionicsPanelMat);
  avionics.userData.sharedMat = true;
  avionics.position.set(0, 1.14, -1.48);
  avionics.rotation.x = -0.18;
  bodyTilt.add(glareHood, avionics);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.92, 20, 16), canopyMat);
  canopy.scale.set(0.92, 0.82, 1.25);
  canopy.position.set(0, 1.28, -1.25);
  canopy.renderOrder = 2;
  const canopyArch = new THREE.Mesh(new THREE.TorusGeometry(0.84, 0.045, 8, 18, Math.PI * 1.1), metalMat);
  canopyArch.position.set(0, 1.32, -1.05);
  canopyArch.rotation.x = -0.35;
  const centerStrut = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.68, 0.04), metalMat);
  centerStrut.position.set(0, 1.45, -1.78);
  centerStrut.rotation.x = 0.62;
  const wireCutter = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.22), metalMat);
  wireCutter.position.set(0, 2.08, -1.35);
  wireCutter.rotation.x = -0.45;
  const searchBezel = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 14), chromeMat);
  searchBezel.position.set(0, 0.72, -2.04);
  const landingLamp = makeProcNavLight(0.1, 0xfffbeb, 0xfef3c7, 1.4);
  landingLamp.group.position.set(0, 0.72, -2.02);
  const pitotBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.022, 0.55, 8), chromeMat);
  pitotBoom.rotation.x = Math.PI / 2;
  pitotBoom.position.set(0, 0.96, -2.42);
  // Chin electro-optical FLIR camera gimbal turret
  const flirYoke = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.18), metalMat);
  flirYoke.position.set(0, 0.62, -1.68);
  const flirPod = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), metalMat);
  flirPod.position.set(0, 0.5, -1.68);
  const flirLens = new THREE.Mesh(
    new THREE.CircleGeometry(0.068, 12),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.08, metalness: 0.85, emissive: 0x0284c7, emissiveIntensity: 0.4 }),
  );
  flirLens.position.set(0, 0.5, -1.825);
  flirLens.rotation.y = Math.PI;
  const lowerCutter = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.18), metalMat);
  lowerCutter.position.set(0, 0.44, -1.35);
  lowerCutter.rotation.x = 0.48;
  bodyTilt.add(canopy, canopyArch, centerStrut, wireCutter, lowerCutter, searchBezel, landingLamp.group, pitotBoom, flirYoke, flirPod, flirLens);

  const pilotSeatMount = new THREE.Group();
  pilotSeatMount.position.set(0.28, 0.72, -1.2);
  bodyTilt.add(pilotSeatMount);

  const turbine = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 1.7, 16), metalMat);
  turbine.rotation.x = Math.PI / 2;
  turbine.position.set(0, 2.08, 0.15);
  const cowlingDeck = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.4, 8, 14), fuselageMat);
  cowlingDeck.rotation.x = Math.PI / 2;
  cowlingDeck.scale.set(1.12, 0.66, 1.0);
  cowlingDeck.position.set(0, 1.98, 0.1);
  const intakeRim = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), stripeMat);
  intakeRim.position.set(0, 2.12, -0.72);
  const intakeFan = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), turbofanFaceMat);
  intakeFan.userData.sharedMat = true;
  intakeFan.position.set(0, 2.12, -0.7);
  intakeFan.rotation.y = Math.PI;
  const exhaustNozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.48, 14), heatTintedMetalMat);
  exhaustNozzle.userData.sharedMat = true;
  exhaustNozzle.rotation.x = Math.PI / 2 - 0.16;
  exhaustNozzle.position.set(0, 2.04, 1.12);
  const exhaustCollar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 16), chromeMat);
  exhaustCollar.position.set(0, 2.06, 0.94);
  const vhfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.36, 0.22), metalMat);
  vhfBlade.position.set(0, 2.48, 0.65);
  vhfBlade.rotation.x = 0.28;
  bodyTilt.add(turbine, cowlingDeck, intakeRim, intakeFan, exhaustNozzle, exhaustCollar, vhfBlade);

  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 4.3, 14), fuselageMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 1.48, 2.65);
  tailBoom.castShadow = true;
  bodyTilt.add(tailBoom);

  const gzRegMat = makeProcAircraftDecalMat('7Q-GZ2', '#3b593f', '#f8fafc', '#f2b705');
  for (const sx of [-1, 1]) {
    const regPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.24), gzRegMat);
    regPlate.position.set(sx * 0.31, 1.48, 2.15);
    regPlate.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyTilt.add(regPlate);
  }

  const tailBand = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.6, 14), stripeMat);
  tailBand.rotation.x = Math.PI / 2;
  tailBand.position.set(0, 1.48, 3.5);
  const hStabG = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.46), fuselageMat);
  hStabG.position.set(0, 1.54, 3.85);
  const endplateL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.48, 0.5), stripeMat);
  endplateL.position.set(-1.05, 1.58, 3.85);
  const endplateR = endplateL.clone();
  endplateR.position.x = 1.05;
  addTailBumper(bodyTilt, metalMat, 1.32, 4.18);
  bodyTilt.add(tailBand, hStabG, endplateL, endplateR);

  // Shrouded Fenestron tail fan + angled stator vanes
  const fin = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.14, 12, 22), fuselageMat);
  fin.rotation.y = Math.PI / 2;
  fin.position.set(0, 1.85, 4.75);
  const dorsalFinCap = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.68), stripeMat);
  dorsalFinCap.position.set(0, 2.42, 4.86);
  dorsalFinCap.rotation.x = 0.38;
  for (let i = 0; i < 4; i++) {
    const stator = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.82, 0.045), metalMat);
    stator.position.set(0.08, 1.85, 4.75);
    stator.rotation.x = (i * Math.PI) / 4 + 0.18;
    bodyTilt.add(stator);
  }
  bodyTilt.add(fin, dorsalFinCap);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0, 1.85, 4.75);
  const trHub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 10), chromeMat);
  trHub.rotation.z = Math.PI / 2;
  tailRotor.add(trHub);
  for (let i = 0; i < 6; i++) {
    const trBlade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.68, 0.08), stripeMat);
    trBlade.rotation.x = (i * Math.PI) / 3;
    tailRotor.add(trBlade);
  }
  const trBlur = makeProcRotorBlurDisc(0.38, 'x');
  tailRotor.add(trBlur.disc);
  bodyTilt.add(tailRotor);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.48, -0.15);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.34, 14), metalMat);
  const swashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.055, 16), chromeMat);
  swashplate.position.y = -0.11;
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), chromeMat);
  hubCap.position.y = 0.18;
  mainRotor.add(hub, swashplate, hubCap);

  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x1c2024, roughness: 0.45, metalness: 0.42 });
  for (let i = 0; i < 3; i++) {
    const angle = (i * Math.PI * 2) / 3;
    const arm = new THREE.Group();
    arm.rotation.y = angle;
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.42), metalMat);
    cuff.position.z = 0.34;
    const pitchLink = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 6), chromeMat);
    pitchLink.position.set(0.08, -0.02, 0.28);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 3.85), bladeMat);
    blade.position.z = 1.95;
    blade.castShadow = true;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.045, 0.28), stripeMat);
    tip.position.z = 3.75;
    arm.add(cuff, pitchLink, blade, tip);
    mainRotor.add(arm);
  }
  const mrBlur = makeProcRotorBlurDisc(3.85, 'y');
  mrBlur.disc.position.y = 0.03;
  mainRotor.add(mrBlur.disc);
  bodyTilt.add(mainRotor);

  // Navigation, anti-collision beacon, and tail strobe lights wired for animated updates
  const navPort = makeProcNavLight(0.075, 0xff2222, 0xef4444);
  navPort.group.position.set(-1.08, 1.82, 3.85);
  const navStbd = makeProcNavLight(0.075, 0x22ff66, 0x22c55e);
  navStbd.group.position.set(1.08, 1.82, 3.85);
  const dorsalBeacon = makeProcNavLight(0.085, 0xdc2626, 0xff1e1e, 0.4);
  dorsalBeacon.group.position.set(0, 2.38, 1.15);
  const tailStrobe = makeProcNavLight(0.07, 0xf8fafc, 0xffffff, 0.4);
  tailStrobe.group.position.set(0, 2.34, 4.75);
  bodyTilt.add(navPort.group, navStbd.group, dorsalBeacon.group, tailStrobe.group);

  const cabinDoorPivot = new THREE.Group();
  cabinDoorPivot.position.set(0.68, 0.96, -1.35);
  const gDoor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.86, 0.82), fuselageMat);
  gDoor.position.set(0, 0, 0.41);
  const gDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.42, 0.56), canopyMat);
  gDoorGlass.position.set(0, 0.14, 0.41);
  cabinDoorPivot.add(gDoor, gDoorGlass);
  bodyTilt.add(cabinDoorPivot);

  bodyTilt.userData.aircraftAnim = {
    propellers: [],
    mainRotors: [mainRotor],
    tailRotors: [tailRotor],
    aileronL: null,
    aileronR: null,
    elevator: null,
    rudder: null,
    aileronsL: [],
    aileronsR: [],
    elevators: [],
    rudders: [],
    flaps: [],
    landingGears: [],
    gearDoors: [],
    rollingWheels: [],
  };
  bodyTilt.userData.aircraftVfx = {
    navPortMat: navPort.mat,
    navStbdMat: navStbd.mat,
    strobeMat: tailStrobe.mat,
    beaconMat: dorsalBeacon.mat,
    landingMat: landingLamp.mat,
    propBlurMats: [mrBlur.mat, trBlur.mat],
    jetGlowMats: [],
    jetGlowCones: [],
  };

  return { root, mainRotor, tailRotor, bodyTilt, pilotSeatMount, cabinDoorPivot };
}

export function createPumaHelicopter(textures: ProceduralTextureSet): PumaRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 6.2, 10.5);

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0x4b5340,
    roughness: 0.27,
    metalness: 0.32,
    envMapIntensity: 1.25,
    clearcoat: 0.45,
    clearcoatRoughness: 0.2,
  });
  const orangeMat = new THREE.MeshPhysicalMaterial({
    color: 0xea580c,
    roughness: 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.18,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.4, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.16, metalness: 0.92 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x122634,
    roughness: 0.055,
    metalness: 0.2,
    envMapIntensity: 1.48,
    clearcoat: 0.96,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x1b232a, roughness: 0.85 });

  // Sculpted SA 330 Puma fuselage profile
  const fuselage = extrudeSymmetricBody(
    [
      [-3.85, 0.85],
      [-4.25, 1.35],
      [-3.35, 2.28],
      [-2.15, 2.65],
      [2.1, 2.68],
      [3.15, 1.85],
      [3.15, 0.65],
      [-3.2, 0.62],
    ],
    2.36,
    bodyMat,
    0.16,
  );
  fuselage.castShadow = true;
  bodyTilt.add(fuselage);

  // Full flight-deck cockpit interior inside glazed nose
  for (const sx of [-0.34, 0.34]) {
    const sBack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.12), interiorMat);
    sBack.position.set(sx, 1.48, -3.05);
    const sHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.1), interiorMat);
    sHead.position.set(sx, 1.82, -3.02);
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.38, 8), darkMat);
    stick.position.set(sx, 1.32, -3.38);
    stick.rotation.x = -0.22;
    bodyTilt.add(sBack, sHead, stick);
  }
  const pedestal = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.55), interiorMat);
  pedestal.position.set(0, 1.24, -3.42);
  const cockpitDash = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.26), interiorMat);
  cockpitDash.position.set(0, 1.56, -3.65);
  const avionics = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.2), avionicsPanelMat);
  avionics.userData.sharedMat = true;
  avionics.position.set(0, 1.57, -3.51);
  avionics.rotation.x = -0.18;
  bodyTilt.add(pedestal, cockpitDash, avionics);

  // Flush sliding rescue cabin doors + tracks + framed porthole windows (replaces boxy protruding slab)
  const pumaRegMat = makeProcAircraftDecalMat('7Q-PM9', '#4b5340', '#f8fafc', '#ea580c');
  for (const sx of [-1, 1]) {
    const doorX = sx * 1.195;
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.96, 1.98), orangeMat);
    doorFrame.position.set(doorX, 1.38, 0.2);
    const upperRail = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 3.1), darkMat);
    upperRail.position.set(sx * 1.22, 1.92, 0.65);
    const lowerRail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 2.8), darkMat);
    lowerRail.position.set(sx * 1.22, 0.88, 0.65);
    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.22), chromeMat);
    doorHandle.position.set(sx * 1.24, 1.22, -0.52);
    bodyTilt.add(doorFrame, upperRail, lowerRail, doorHandle);
    for (const wz of [-0.36, 0.56]) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.44, 0.56), chromeMat);
      bezel.position.set(sx * 1.205, 1.56, wz);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.36, 0.48), glassMat);
      pane.position.set(sx * 1.205, 1.56, wz);
      bodyTilt.add(bezel, pane);
    }
    const aftWinBezel = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.42, 0.48), chromeMat);
    aftWinBezel.position.set(sx * 1.2, 1.62, 1.72);
    const aftWinPane = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.34, 0.4), glassMat);
    aftWinPane.position.set(sx * 1.2, 1.62, 1.72);
    const regStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.28), pumaRegMat);
    regStrip.position.set(sx * 0.45, 2.15, 4.1);
    regStrip.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyTilt.add(aftWinBezel, aftWinPane, regStrip);
  }
  const noseGlaze = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 14), glassMat);
  noseGlaze.scale.set(0.95, 0.74, 1.18);
  noseGlaze.position.set(0, 1.65, -3.25);
  noseGlaze.renderOrder = 2;
  const noseRadome = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 12), darkMat);
  noseRadome.scale.set(1.0, 0.76, 1.25);
  noseRadome.position.set(0, 1.1, -4.18);
  const topWireCutter = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.34, 0.26), darkMat);
  topWireCutter.position.set(0, 2.72, -2.55);
  topWireCutter.rotation.x = -0.46;
  const lowWireCutter = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.3, 0.22), darkMat);
  lowWireCutter.position.set(0, 0.48, -2.58);
  lowWireCutter.rotation.x = 0.48;
  const enginePod = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 2.8, 8, 16), darkMat);
  enginePod.rotation.x = Math.PI / 2;
  enginePod.scale.set(1.22, 0.78, 1);
  enginePod.position.set(0, 2.98, -0.25);
  for (const ex of [-0.42, 0.42]) {
    const intakeRim = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 8, 16), chromeMat);
    intakeRim.position.set(ex, 2.98, -1.92);
    const fanFace = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), turbofanFaceMat);
    fanFace.userData.sharedMat = true;
    fanFace.position.set(ex, 2.98, -1.89);
    fanFace.rotation.y = Math.PI;
    const exhaustPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.52, 12), heatTintedMetalMat);
    exhaustPipe.userData.sharedMat = true;
    exhaustPipe.rotation.x = Math.PI / 2;
    exhaustPipe.position.set(ex, 2.96, 1.48);
    bodyTilt.add(intakeRim, fanFace, exhaustPipe);
  }
  // Dorsal VHF blade antenna + side rescue hoist boom, cable & orange rescue hook
  const vhfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 0.26), darkMat);
  vhfBlade.position.set(0, 3.62, 1.85);
  vhfBlade.rotation.x = 0.28;
  const hoistBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.78, 8), chromeMat);
  hoistBoom.rotation.z = Math.PI / 2;
  hoistBoom.position.set(1.42, 2.38, 0.15);
  const hoistWinch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 10), orangeMat);
  hoistWinch.rotation.x = Math.PI / 2;
  hoistWinch.position.set(1.75, 2.38, 0.15);
  const hoistCable = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.58, 6), chromeMat);
  hoistCable.position.set(1.75, 1.98, 0.15);
  const hoistHook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI * 1.45), orangeMat);
  hoistHook.position.set(1.75, 1.66, 0.15);
  hoistHook.rotation.z = Math.PI * 0.75;
  const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.56, 5.4, 14), bodyMat);
  tailBoom.rotation.x = Math.PI / 2;
  tailBoom.position.set(0, 2.15, 5.2);
  tailBoom.castShadow = true;
  const tailFin = extrudeSymmetricBody(
    [
      [7.15, 2.1],
      [7.78, 3.85],
      [8.35, 3.85],
      [8.12, 2.05],
    ],
    0.28,
    orangeMat,
    0.04,
  );
  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.68), bodyMat);
  hStab.position.set(0, 2.25, 7.65);
  for (const ex of [-1.16, 1.16]) {
    const finlet = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.58, 0.62), orangeMat);
    finlet.position.set(ex, 2.32, 7.65);
    bodyTilt.add(finlet);
  }
  addTailBumper(bodyTilt, darkMat, 1.92, 6.75);
  bodyTilt.add(
    noseGlaze,
    noseRadome,
    topWireCutter,
    lowWireCutter,
    enginePod,
    vhfBlade,
    hoistBoom,
    hoistWinch,
    hoistCable,
    hoistHook,
    tailBoom,
    tailFin,
    hStab,
  );

  for (const sx of [-1.45, 1.45]) {
    const sponson = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.9, 8, 12), bodyMat);
    sponson.rotation.x = Math.PI / 2;
    sponson.position.set(sx, 0.78, 0.65);
    const sponsonStrake = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 1.75), orangeMat);
    sponsonStrake.position.set(sx + (sx > 0 ? 0.18 : -0.18), 0.78, 0.65);
    const oleo = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.42, 10), chromeMat);
    oleo.position.set(sx, 0.56, 0.8);
    const wheel = makeWheel(0.38, 0.28);
    wheel.position.set(sx, 0.38, 0.8);
    bodyTilt.add(sponson, sponsonStrake, oleo, wheel);
  }
  const noseWheel = makeWheel(0.34, 0.24);
  noseWheel.position.set(0, 0.34, -3.2);
  bodyTilt.add(noseWheel);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.55, -0.2);
  const mastHub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.46, 14), darkMat);
  const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.065, 16), chromeMat);
  swash.position.y = -0.14;
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8), darkMat);
  hubCap.position.y = 0.24;
  mainRotor.add(mastHub, swash, hubCap);
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI) / 2;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.52), darkMat);
    grip.position.z = 0.46;
    const pitchRod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.28, 6), chromeMat);
    pitchRod.position.set(0.11, -0.02, 0.36);
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 5.4), darkMat);
    b.position.z = 2.7;
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.35), orangeMat);
    tip.position.z = 5.22;
    arm.add(grip, pitchRod, b, tip);
    mainRotor.add(arm);
  }
  const mrBlur = makeProcRotorBlurDisc(5.35, 'y');
  mrBlur.disc.position.y = 0.04;
  mainRotor.add(mrBlur.disc);
  bodyTilt.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.35, 3.4, 7.9);
  const trHub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), chromeMat);
  trHub.rotation.z = Math.PI / 2;
  tailRotor.add(trHub);
  for (let i = 0; i < 4; i++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.85, 0.16), orangeMat);
    tb.rotation.x = (i * Math.PI) / 2;
    tb.position.y = Math.cos((i * Math.PI) / 2) * 0.4;
    tb.position.z = Math.sin((i * Math.PI) / 2) * 0.4;
    tailRotor.add(tb);
  }
  const trBlur = makeProcRotorBlurDisc(0.86, 'x');
  tailRotor.add(trBlur.disc);
  bodyTilt.add(tailRotor);

  // Navigation, beacon, strobe, and nose landing searchlight wired to aircraftVfx
  const navPort = makeProcNavLight(0.085, 0xff2222, 0xef4444);
  navPort.group.position.set(-1.62, 0.88, 0.65);
  const navStbd = makeProcNavLight(0.085, 0x22ff66, 0x22c55e);
  navStbd.group.position.set(1.62, 0.88, 0.65);
  const dorsalBeacon = makeProcNavLight(0.1, 0xdc2626, 0xff1e1e, 0.4);
  dorsalBeacon.group.position.set(0, 3.92, 8.05);
  const tailStrobe = makeProcNavLight(0.08, 0xf8fafc, 0xffffff, 0.4);
  tailStrobe.group.position.set(0, 2.25, 8.22);
  const landingLamp = makeProcNavLight(0.12, 0xfffbeb, 0xfef3c7, 1.4);
  landingLamp.group.position.set(0, 0.92, -3.95);
  bodyTilt.add(navPort.group, navStbd.group, dorsalBeacon.group, tailStrobe.group, landingLamp.group);

  const pilotSeatMount = new THREE.Group();
  pilotSeatMount.position.set(0.32, 0.95, -3.3);
  bodyTilt.add(pilotSeatMount);

  const cabinDoorPivot = new THREE.Group();
  cabinDoorPivot.position.set(1.22, 1.32, -2.55);
  const pDoor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.15, 0.98), orangeMat);
  pDoor.position.set(0, 0, 0.49);
  const pDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.62), glassMat);
  pDoorGlass.position.set(0, 0.22, 0.49);
  cabinDoorPivot.add(pDoor, pDoorGlass);
  bodyTilt.add(cabinDoorPivot);

  const cargoCrateGroup = new THREE.Group();
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.72 });
  for (const cx of [-1.42, 1.42]) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 1.35), crateMat);
    crate.position.set(cx, 1.18, 0.55);
    crate.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.16), orangeMat);
    strap.position.set(cx, 1.18, 0.55);
    cargoCrateGroup.add(crate, strap);
  }
  bodyTilt.add(cargoCrateGroup);

  bodyTilt.userData.aircraftAnim = {
    propellers: [],
    mainRotors: [mainRotor],
    tailRotors: [tailRotor],
    aileronL: null,
    aileronR: null,
    elevator: null,
    rudder: null,
    aileronsL: [],
    aileronsR: [],
    elevators: [],
    rudders: [],
    flaps: [],
    landingGears: [],
    gearDoors: [],
    rollingWheels: [],
  };
  bodyTilt.userData.aircraftVfx = {
    navPortMat: navPort.mat,
    navStbdMat: navStbd.mat,
    strobeMat: tailStrobe.mat,
    beaconMat: dorsalBeacon.mat,
    landingMat: landingLamp.mat,
    propBlurMats: [mrBlur.mat, trBlur.mat],
    jetGlowMats: [],
    jetGlowCones: [],
  };

  return { root, mainRotor, tailRotor, bodyTilt, pilotSeatMount, cabinDoorPivot, cargoCrateGroup };
}

export function createDornier228(textures: ProceduralTextureSet): DornierRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 9.2, 10.6);

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f5f0,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.2,
    metalness: 0.2,
    envMapIntensity: 1.28,
    clearcoat: 0.68,
    clearcoatRoughness: 0.12,
  });
  const navyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2544,
    roughness: 0.26,
    metalness: 0.28,
    clearcoat: 0.54,
    clearcoatRoughness: 0.16,
  });
  const greenMat = new THREE.MeshPhysicalMaterial({
    color: 0x166534,
    roughness: 0.34,
    metalness: 0.18,
    clearcoat: 0.38,
    clearcoatRoughness: 0.18,
  });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.42 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1d242a, roughness: 0.36, metalness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.94 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc3df,
    roughness: 0.055,
    metalness: 0.18,
    envMapIntensity: 1.48,
    clearcoat: 0.96,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const cabinWinMat = new THREE.MeshStandardMaterial({
    color: 0x102230,
    roughness: 0.08,
    metalness: 0.84,
    envMapIntensity: 1.3,
  });

  // Sculpted Dornier 228 twin-turboprop fuselage (streamlined nose -> cabin -> upswept rear tailcone)
  const fuselage = extrudeSymmetricBody(
    [
      [-6.35, 1.18],
      [-6.0, 1.42],
      [-5.18, 1.58],
      [-4.6, 2.28],
      [-3.95, 2.48],
      [2.15, 2.48],
      [4.55, 2.24],
      [5.55, 2.12],
      [5.42, 1.72],
      [2.55, 0.96],
      [-4.95, 0.9],
      [-6.12, 1.06],
    ],
    1.86,
    whiteMat,
    0.18,
  );
  bodyTilt.add(fuselage);

  // Contoured Atlantic-navy underbelly shell, nose radome, dorsal wing-root fairing & VHF/UHF antennas
  const belly = extrudeSymmetricBody(
    [
      [-5.45, 1.02],
      [-4.7, 1.28],
      [2.3, 1.28],
      [4.95, 1.78],
      [2.5, 0.92],
      [-4.85, 0.87],
    ],
    1.8,
    navyMat,
    0.12,
  );
  const noseRadome = new THREE.Mesh(new THREE.SphereGeometry(0.72, 20, 16), darkMat);
  noseRadome.scale.set(0.98, 0.8, 1.72);
  noseRadome.position.set(0, 1.18, -6.02);
  const wingFairing = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 3.6, 10, 16), whiteMat);
  wingFairing.rotation.x = Math.PI / 2;
  wingFairing.scale.set(1.65, 1.0, 0.52);
  wingFairing.position.set(0, 2.45, -0.35);
  const vhfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.44, 0.28), whiteMat);
  vhfBlade.position.set(0, 2.9, 1.85);
  vhfBlade.rotation.x = 0.28;
  const bellyWhip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.42, 6), chromeMat);
  bellyWhip.position.set(0, 0.72, -1.8);
  bellyWhip.rotation.x = 0.45;
  bodyTilt.add(belly, noseRadome, wingFairing, vhfBlade, bellyWhip);

  // Malawi aviation cheatline stripes along fuselage sides + framed cabin windows + registration 7Q-Z40
  const dornierRegMat = makeProcAircraftDecalMat('7Q-Z40', '#f4f5f0', '#0f2544', '#166534');
  for (const sx of [-0.95, 0.95]) {
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.21, 8.95), greenMat);
    stripe.position.set(sx, 1.4, -0.2);
    const goldPin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.065, 8.85), goldMat);
    goldPin.position.set(sx, 1.54, -0.2);
    const regDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 0.34), dornierRegMat);
    regDecal.position.set(sx > 0 ? sx + 0.005 : sx - 0.005, 1.84, 3.05);
    regDecal.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    bodyTilt.add(stripe, goldPin, regDecal);

    for (let wz = -2.85; wz <= 1.95; wz += 0.78) {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.4, 0.52), chromeMat);
      bezel.position.set(sx, 1.84, wz);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.32, 0.44), cabinWinMat);
      win.position.set(sx, 1.84, wz);
      bodyTilt.add(bezel, win);
    }
  }

  // Twin nose pitot probes & optical taxi beacon
  for (const px of [-0.34, 0.34]) {
    const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.45, 8), chromeMat);
    pitot.rotation.x = Math.PI / 2;
    pitot.position.set(px, 1.14, -6.28);
    bodyTilt.add(pitot);
  }
  const taxiLamp = makeProcNavLight(0.11, 0xfffbeb, 0xfef3c7, 1.5);
  taxiLamp.group.position.set(0, 0.88, -4.38);
  bodyTilt.add(taxiLamp.group);

  // Flight-deck glass cockpit interior: sloped glare shield, illuminated dual PFD/MFD avionics, dual yokes & headrests
  const deckPanel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.28, 0.26), darkMat);
  deckPanel.position.set(0, 1.66, -4.64);
  const deckAvionics = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.22), avionicsPanelMat);
  deckAvionics.userData.sharedMat = true;
  deckAvionics.position.set(0, 1.67, -4.5);
  deckAvionics.rotation.x = -0.18;
  bodyTilt.add(deckPanel, deckAvionics);
  for (const sx of [-0.32, 0.32]) {
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.018, 6, 12, Math.PI * 1.3), darkMat);
    yoke.position.set(sx, 1.64, -4.38);
    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.1), darkMat);
    headrest.position.set(sx, 1.88, -3.96);
    const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.34, 0.02), darkMat);
    wiper.position.set(sx * 0.9, 1.82, -4.92);
    wiper.rotation.set(0.55, 0, sx > 0 ? -0.42 : 0.42);
    bodyTilt.add(yoke, headrest, wiper);
  }

  // Flush sculpted wraparound flight-deck windscreen & cheek windows with dark aluminum mullions
  const canopyShell = extrudeSymmetricBody(
    [
      [-5.18, 1.56],
      [-4.62, 2.26],
      [-3.82, 2.38],
      [-3.82, 1.66],
      [-5.02, 1.54],
    ],
    1.62,
    glassMat,
    0.06,
  );
  canopyShell.renderOrder = 2;
  const browFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.09, 0.22), navyMat);
  browFrame.position.set(0, 2.3, -4.55);
  browFrame.rotation.x = 0.22;
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.78, 0.09), darkMat);
  centerMullion.position.set(0, 1.95, -4.9);
  centerMullion.rotation.x = 0.62;
  const sideMullionL = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.74, 0.09), darkMat);
  sideMullionL.position.set(-0.78, 1.95, -4.64);
  sideMullionL.rotation.x = 0.58;
  const sideMullionR = sideMullionL.clone();
  sideMullionR.position.x = 0.78;
  bodyTilt.add(canopyShell, browFrame, centerMullion, sideMullionL, sideMullionR);

  const pilotSeatMount = new THREE.Group();
  pilotSeatMount.name = 'pilotSeatMount';
  pilotSeatMount.position.set(0.32, 1.32, -4.15);
  bodyTilt.add(pilotSeatMount);

  const copilotSeatMount = new THREE.Group();
  copilotSeatMount.name = 'copilotSeatMount';
  copilotSeatMount.position.set(-0.32, 1.32, -4.15);
  bodyTilt.add(copilotSeatMount);

  const cabinDoorPivot = new THREE.Group();
  cabinDoorPivot.name = 'cabinDoorPivot';
  cabinDoorPivot.position.set(-0.92, 1.45, -3.5);
  const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.3, 0.88), greenMat);
  doorPanel.position.set(0, 0, 0.44);
  const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.14), chromeMat);
  doorHandle.position.set(-0.02, -0.05, 0.72);
  cabinDoorPivot.add(doorPanel, doorHandle);
  bodyTilt.add(cabinDoorPivot);

  // High-mounted tapered supercritical Dornier TNT wings + swept upturned winglets + flap-track canoes
  const wingPlan = new THREE.Shape();
  wingPlan.moveTo(-7.35, -0.35);
  wingPlan.lineTo(-2.75, -1.25);
  wingPlan.lineTo(2.75, -1.25);
  wingPlan.lineTo(7.35, -0.35);
  wingPlan.lineTo(7.35, 0.55);
  wingPlan.lineTo(2.75, 0.85);
  wingPlan.lineTo(-2.75, 0.85);
  wingPlan.lineTo(-7.35, 0.55);
  wingPlan.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingPlan, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  wingGeo.rotateX(Math.PI / 2);
  wingGeo.computeVertexNormals();
  const mainWing = new THREE.Mesh(wingGeo, whiteMat);
  mainWing.position.set(0, 2.58, -0.2);
  mainWing.castShadow = true;
  mainWing.receiveShadow = true;
  bodyTilt.add(mainWing);

  let navPortMat!: THREE.MeshStandardMaterial;
  let navStbdMat!: THREE.MeshStandardMaterial;
  for (const side of [-1, 1]) {
    const winglet = extrudeSymmetricBody(
      [
        [-0.38, 0],
        [0.02, 0.82],
        [0.52, 0.82],
        [0.48, 0],
      ],
      0.1,
      navyMat,
      0.02,
    );
    winglet.position.set(side * 7.45, 2.56, 0.12);
    winglet.rotation.z = side * -0.28;

    const navLight = makeProcNavLight(
      0.08,
      side < 0 ? 0xff2222 : 0x22ff66,
      side < 0 ? 0xef4444 : 0x22c55e,
      1.8,
    );
    navLight.group.position.set(side * 7.62, 3.32, 0.24);
    if (side < 0) navPortMat = navLight.mat;
    else navStbdMat = navLight.mat;

    // Wingtip static discharge wicks & leading-edge landing spotlight
    const staticWick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.36, 6), darkMat);
    staticWick.rotation.x = Math.PI / 2;
    staticWick.position.set(side * 7.36, 2.54, 0.72);
    const wingLamp = makeProcNavLight(0.085, 0xfffbeb, 0xfef3c7, 1.45);
    wingLamp.group.position.set(side * 4.1, 2.54, -1.16);
    bodyTilt.add(winglet, navLight.group, staticWick, wingLamp.group);

    for (const fx of [1.8, 3.9]) {
      const canoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.65, 6, 10), navyMat);
      canoe.rotation.x = Math.PI / 2;
      canoe.position.set(side * fx, 2.4, 0.65);
      bodyTilt.add(canoe);
    }
  }

  const aileronL = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.38), greenMat);
  aileronL.position.set(-5.25, 2.5, 0.62);
  const aileronR = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.09, 0.38), greenMat);
  aileronR.position.set(5.25, 2.5, 0.62);
  const flapL = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.42), navyMat);
  flapL.position.set(-2.2, 2.48, 0.72);
  const flapR = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.42), navyMat);
  flapR.position.set(2.2, 2.48, 0.72);
  bodyTilt.add(aileronL, aileronR, flapL, flapR);

  // Swept vertical dorsal tailfin + tapered horizontal tailplane
  const hTailPlan = new THREE.Shape();
  hTailPlan.moveTo(-2.55, 0.25);
  hTailPlan.lineTo(-0.45, -0.45);
  hTailPlan.lineTo(0.45, -0.45);
  hTailPlan.lineTo(2.55, 0.25);
  hTailPlan.lineTo(2.55, 0.72);
  hTailPlan.lineTo(-2.55, 0.72);
  hTailPlan.closePath();
  const hTailGeo = new THREE.ExtrudeGeometry(hTailPlan, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  hTailGeo.rotateX(Math.PI / 2);
  const hTail = new THREE.Mesh(hTailGeo, whiteMat);
  hTail.position.set(0, 2.08, 4.45);
  hTail.castShadow = true;

  const elevator = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.08, 0.36), navyMat);
  elevator.position.set(0, 2.04, 5.18);
  const vTail = extrudeSymmetricBody(
    [
      [2.65, 2.38],
      [4.28, 4.55],
      [5.35, 4.55],
      [5.18, 2.08],
    ],
    0.2,
    navyMat,
    0.035,
  );
  const vTailStripe = extrudeSymmetricBody(
    [
      [3.35, 2.42],
      [4.45, 4.2],
      [4.92, 4.2],
      [4.12, 2.35],
    ],
    0.22,
    greenMat,
    0.02,
  );
  const vTailGold = extrudeSymmetricBody(
    [
      [3.88, 2.46],
      [4.55, 4.18],
      [4.82, 4.18],
      [4.28, 2.42],
    ],
    0.23,
    goldMat,
    0.015,
  );
  const rudder = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.25, 0.48), whiteMat);
  rudder.position.set(0, 3.35, 5.42);
  // Twin ventral stability strakes & belly anti-collision strobe
  for (const sx of [-0.42, 0.42]) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 1.35), navyMat);
    strake.position.set(sx, 1.05, 4.15);
    strake.rotation.z = sx > 0 ? 0.38 : -0.38;
    bodyTilt.add(strake);
  }
  const bellyStrobe = makeProcNavLight(0.07, 0xdc2626, 0xff1e1e, 0.5);
  bellyStrobe.group.position.set(0, 0.84, 0.85);
  const dorsalBeacon = makeProcNavLight(0.085, 0xdc2626, 0xff1e1e, 0.4);
  dorsalBeacon.group.position.set(0, 4.62, 4.82);
  const tailStrobe = makeProcNavLight(0.075, 0xf8fafc, 0xffffff, 0.4);
  tailStrobe.group.position.set(0, 2.12, 5.56);
  bodyTilt.add(hTail, elevator, vTail, vTailStripe, vTailGold, rudder, bellyStrobe.group, dorsalBeacon.group, tailStrobe.group);

  // Streamlined Garrett TPE331 underwing turboprop nacelles, N1 compressor throat, heat-tinted exhausts & feathered props + blur discs
  const propBlurMats: THREE.MeshBasicMaterial[] = [];
  const makeProp = (px: number) => {
    const nac = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 2.25, 10, 16), whiteMat);
    nac.rotation.x = Math.PI / 2;
    nac.scale.set(0.95, 1, 1.08);
    nac.position.set(px, 2.24, -0.95);
    nac.castShadow = true;
    const nacStripe = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.14, 2.1), navyMat);
    nacStripe.position.set(px, 2.18, -0.95);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 18), chromeMat);
    lip.position.set(px, 2.24, -2.18);
    const fanFace = new THREE.Mesh(new THREE.CircleGeometry(0.25, 16), turbofanFaceMat);
    fanFace.userData.sharedMat = true;
    fanFace.position.set(px, 2.24, -2.15);
    fanFace.rotation.y = Math.PI;
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.44), darkMat);
    intake.position.set(px, 1.96, -1.96);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.48, 12), heatTintedMetalMat);
    exhaust.userData.sharedMat = true;
    exhaust.rotation.x = Math.PI / 2 + 0.15;
    exhaust.position.set(px, 2.1, 0.36);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.55), navyMat);
    pylon.position.set(px, 2.46, -0.55);
    bodyTilt.add(nac, nacStripe, lip, fanFace, intake, exhaust, pylon);

    const prop = new THREE.Group();
    prop.position.set(px, 2.26, -2.35);
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.5, 16), chromeMat);
    spinner.rotation.x = -Math.PI / 2;
    spinner.position.z = -0.2;
    const spinnerBand = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.016, 6, 16), goldMat);
    spinnerBand.position.z = -0.14;
    prop.add(spinner, spinnerBand);
    for (let i = 0; i < 4; i++) {
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      const rootB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.84, 0.034), darkMat);
      rootB.position.y = 0.44;
      rootB.rotation.y = 0.26;
      const tipB = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.026), goldMat);
      tipB.position.y = 0.92;
      tipB.rotation.y = 0.18;
      arm.add(rootB, tipB);
      prop.add(arm);
    }
    const pBlur = makeProcRotorBlurDisc(0.98, 'z');
    prop.add(pBlur.disc);
    propBlurMats.push(pBlur.mat);
    bodyTilt.add(prop);
    return prop;
  };
  const propL = makeProp(-2.92);
  const propR = makeProp(2.92);

  // Retractable tricycle oleo-strut landing gear with scissor torque links (twin nose wheels)
  const gearGroup = new THREE.Group();
  const procLandingGears: Array<{
    node: THREE.Object3D;
    kind: 'nose' | 'mainL' | 'mainR' | 'tail';
    axis: 'x' | 'z';
    retractAngle: number;
    baseRotX: number;
    baseRotZ: number;
  }> = [];
  const procWheels: Array<{ node: THREE.Object3D; radius: number }> = [];

  const gearDefs: ReadonlyArray<{
    wx: number;
    wz: number;
    kind: 'mainL' | 'mainR' | 'nose';
    r: number;
    w: number;
    twin: boolean;
  }> = [
    { wx: -1.24, wz: 0.42, kind: 'mainL', r: 0.35, w: 0.22, twin: false },
    { wx: 1.24, wz: 0.42, kind: 'mainR', r: 0.35, w: 0.22, twin: false },
    { wx: 0, wz: -4.2, kind: 'nose', r: 0.26, w: 0.15, twin: true },
  ];
  for (const cfg of gearDefs) {
    const pivotY = cfg.kind === 'nose' ? 0.94 : 0.98;
    const dropLen = pivotY - cfg.r;
    const pivot = new THREE.Group();
    pivot.name = cfg.kind === 'nose' ? 'gear-nose' : cfg.kind === 'mainL' ? 'gear-main-l' : 'gear-main-r';
    pivot.position.set(cfg.wx, pivotY, cfg.wz);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.06, dropLen * 0.62, 12), darkMat);
    upper.position.set(0, -dropLen * 0.31, 0);
    const piston = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, dropLen * 0.56, 12), chromeMat);
    piston.position.set(0, -dropLen + dropLen * 0.28, 0);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, dropLen * 0.68, 8), darkMat);
    brace.position.set(0, -dropLen * 0.36, cfg.kind === 'nose' ? 0.14 : -0.14);
    brace.rotation.x = cfg.kind === 'nose' ? 0.36 : -0.36;

    // Articulated torque scissor links
    const sSign = cfg.kind === 'nose' ? 1 : -1;
    const scissorUp = new THREE.Mesh(new THREE.BoxGeometry(0.03, dropLen * 0.24, 0.038), chromeMat);
    scissorUp.position.set(0, -dropLen * 0.55, sSign * 0.075);
    scissorUp.rotation.x = sSign * 0.58;
    const scissorLo = new THREE.Mesh(new THREE.BoxGeometry(0.03, dropLen * 0.24, 0.038), chromeMat);
    scissorLo.position.set(0, -dropLen * 0.72, sSign * 0.075);
    scissorLo.rotation.x = -sSign * 0.58;

    const wheelGrp = new THREE.Group();
    wheelGrp.position.set(0, -dropLen, 0);
    const offsets = cfg.twin ? [-cfg.w * 0.66, cfg.w * 0.66] : [0];
    for (const ox of offsets) {
      const w = makeWheel(cfg.r, cfg.w);
      w.position.x = ox;
      wheelGrp.add(w);
    }
    pivot.add(upper, piston, brace, scissorUp, scissorLo, wheelGrp);
    gearGroup.add(pivot);

    procWheels.push({ node: wheelGrp, radius: cfg.r });
    procLandingGears.push({
      node: pivot,
      kind: cfg.kind,
      axis: cfg.kind === 'nose' ? 'x' : 'z',
      retractAngle: cfg.kind === 'nose' ? 1.42 : cfg.kind === 'mainL' ? 1.38 : -1.38,
      baseRotX: 0,
      baseRotZ: 0,
    });
  }
  const sponsonL = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.18, 8, 12), navyMat);
  sponsonL.rotation.x = Math.PI / 2;
  sponsonL.position.set(-1.14, 0.95, 0.42);
  const sponsonR = sponsonL.clone();
  sponsonR.position.x = 1.14;
  gearGroup.add(sponsonL, sponsonR);
  bodyTilt.add(gearGroup);

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(7.5, 22, 16),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldBubble.name = 'shieldBubble';
  shieldBubble.position.set(0, 1.7, 0);
  shieldBubble.visible = false;
  bodyTilt.add(shieldBubble);

  bodyTilt.userData.aircraftAnim = {
    propellers: [propL, propR],
    mainRotors: [],
    tailRotors: [],
    aileronL,
    aileronR,
    elevator,
    rudder,
    aileronsL: [aileronL],
    aileronsR: [aileronR],
    elevators: [elevator],
    rudders: [rudder],
    flaps: [flapL, flapR],
    landingGears: procLandingGears,
    gearDoors: [],
    rollingWheels: procWheels,
  };
  bodyTilt.userData.aircraftVfx = {
    navPortMat,
    navStbdMat,
    strobeMat: tailStrobe.mat,
    beaconMat: dorsalBeacon.mat,
    landingMat: taxiLamp.mat,
    propBlurMats,
    jetGlowMats: [],
    jetGlowCones: [],
  };

  return {
    root,
    propL,
    propR,
    bodyTilt,
    pilotSeatMount,
    copilotSeatMount,
    cabinDoorPivot,
    aileronL,
    aileronR,
    elevator,
    rudder,
    gearGroup,
    shieldBubble,
  };
}

export function createMilitaryGunship(textures: ProceduralTextureSet): GunshipRig {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 5, 8.5);

  // High-contrast Black-and-White Police Pursuit Interceptor Helicopter with Searchlight Cone
  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f9,
    roughness: 0.22,
    metalness: 0.24,
    envMapIntensity: 1.25,
    clearcoat: 0.62,
    clearcoatRoughness: 0.14,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x161c24, roughness: 0.34, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.16, metalness: 0.92 });
  const navyStripeMat = new THREE.MeshPhysicalMaterial({
    color: 0x10285a,
    roughness: 0.3,
    metalness: 0.25,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x102230,
    roughness: 0.055,
    metalness: 0.22,
    envMapIntensity: 1.48,
    clearcoat: 0.96,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const hudMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  const interiorMat = new THREE.MeshStandardMaterial({ color: 0x192128, roughness: 0.85 });
  const searchlightLensMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 2.2,
  });

  // Tandem-cockpit pursuit helicopter hull (crisp white upper cabin + dark tactical lower belly)
  const hull = extrudeSymmetricBody(
    [
      [-3.8, 0.95],
      [-3.25, 1.65],
      [-2.1, 2.05],
      [1.85, 2.02],
      [2.6, 1.45],
      [2.4, 0.92],
      [-3.4, 0.92],
    ],
    1.44,
    whiteMat,
    0.12,
  );
  hull.castShadow = true;
  const lowerBelly = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.32, 5.4), darkMat);
  lowerBelly.position.set(0, 0.78, -0.5);
  const beltStripe = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.14, 4.9), navyStripeMat);
  beltStripe.position.set(0, 1.06, -0.5);

  // Tandem cockpit interior: HUD combiner glass, tactical MFD avionics, dual bolstered seat headrests
  const frontSeatHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.1), interiorMat);
  frontSeatHead.position.set(0, 1.84, -2.02);
  const rearSeatHead = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.24, 0.1), interiorMat);
  rearSeatHead.position.set(0, 1.94, -1.24);
  const tacticalMfd = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.18), avionicsPanelMat);
  tacticalMfd.userData.sharedMat = true;
  tacticalMfd.position.set(0, 1.72, -2.42);
  tacticalMfd.rotation.x = -0.25;
  const hudGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.14), hudMat);
  hudGlass.position.set(0, 1.9, -2.48);
  hudGlass.rotation.x = 0.42;

  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.47, 1.9, 8, 16), glassMat);
  canopy.rotation.x = Math.PI / 2 + 0.16;
  canopy.position.set(0, 1.76, -1.85);
  canopy.renderOrder = 2;
  const upperCutter = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.22), darkMat);
  upperCutter.position.set(0, 2.18, -1.45);
  upperCutter.rotation.x = -0.45;
  const lowerCutter = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.2), darkMat);
  lowerCutter.position.set(0, 0.72, -3.15);
  lowerCutter.rotation.x = 0.45;

  // Nose multi-lens EO/FLIR & searchlight gimbal + volumetric searchlight beam
  const chinTurret = new THREE.Mesh(new THREE.SphereGeometry(0.28, 14, 12), darkMat);
  chinTurret.position.set(0, 0.76, -3.45);
  const flirBezel = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 16), chromeMat);
  flirBezel.rotation.x = 0.45;
  flirBezel.position.set(0, 0.62, -3.57);
  const searchLens = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 14), searchlightLensMat);
  searchLens.rotation.x = 0.45;
  searchLens.position.set(0, 0.62, -3.55);
  const searchBeam = new THREE.Mesh(
    new THREE.ConeGeometry(2.4, 15.0, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  searchBeam.position.set(0, -6.5, -5.2);
  searchBeam.rotation.x = -0.22;
  root.add(
    hull,
    lowerBelly,
    beltStripe,
    frontSeatHead,
    rearSeatHead,
    tacticalMfd,
    hudGlass,
    canopy,
    upperCutter,
    lowerCutter,
    chinTurret,
    flirBezel,
    searchLens,
    searchBeam,
  );

  // Tubular Police helicopter landing skids + step pegs
  for (const sx of [-0.95, 0.95]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 4.2, 10), darkMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, 0.14, -0.5);
    const strutF = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), darkMat);
    strutF.position.set(sx * 0.78, 0.45, -1.55);
    strutF.rotation.z = sx > 0 ? -0.35 : 0.35;
    const strutR = strutF.clone();
    strutR.position.z = 0.65;
    root.add(skid, strutF, strutR);
  }

  // Stub wings + tactical pods + dorsal IR exhaust suppressors + VHF blade
  const wings = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.15, 0.95), darkMat);
  wings.position.set(0, 1.38, -0.3);
  const podL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 12), whiteMat);
  podL.rotation.x = Math.PI / 2;
  podL.position.set(-1.92, 1.14, -0.3);
  const podTipL = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.36, 12), darkMat);
  podTipL.rotation.x = -Math.PI / 2;
  podTipL.position.set(-1.92, 1.14, -1.08);
  const podR = podL.clone();
  podR.position.x = 1.92;
  const podTipR = podTipL.clone();
  podTipR.position.x = 1.92;
  for (const ex of [-0.46, 0.46]) {
    const suppressor = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.64, 12), heatTintedMetalMat);
    suppressor.userData.sharedMat = true;
    suppressor.rotation.x = Math.PI / 2;
    suppressor.position.set(ex, 1.98, 1.25);
    root.add(suppressor);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 4.4, 12), whiteMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 1.65, 4.4);
  const vFin = extrudeSymmetricBody(
    [
      [5.6, 1.65],
      [6.15, 2.85],
      [6.65, 2.85],
      [6.45, 1.55],
    ],
    0.18,
    darkMat,
    0.03,
  );
  const tailSkid = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6), chromeMat);
  tailSkid.position.set(0, 1.28, 6.25);
  tailSkid.rotation.x = 0.52;
  root.add(wings, podL, podTipL, podR, podTipR, tail, vFin, tailSkid);

  const navPort = makeProcNavLight(0.09, 0xff2222, 0xef4444, 1.8);
  navPort.group.position.set(-2.22, 1.4, -0.3);
  const navStbd = makeProcNavLight(0.09, 0x2299ff, 0x3b82f6, 1.8);
  navStbd.group.position.set(2.22, 1.4, -0.3);
  const dorsalBeacon = makeProcNavLight(0.095, 0xd12626, 0x991111, 0.9);
  dorsalBeacon.group.position.set(0, 2.9, 6.2);
  const tailStrobe = makeProcNavLight(0.075, 0xf8fafc, 0xffffff, 0.4);
  tailStrobe.group.position.set(0, 1.72, 6.65);
  root.add(navPort.group, navStbd.group, dorsalBeacon.group, tailStrobe.group);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 2.35, -0.2);
  const rotorHub = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.34, 14), darkMat);
  const swashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 16), chromeMat);
  swashplate.position.y = -0.1;
  const hubCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), darkMat);
  hubCap.position.y = 0.18;
  mainRotor.add(rotorHub, swashplate, hubCap);
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 4.8), darkMat);
    b.rotation.y = (i * Math.PI) / 2;
    mainRotor.add(b);
  }
  const mrBlur = makeProcRotorBlurDisc(2.45, 'y');
  mrBlur.disc.position.y = 0.03;
  mainRotor.add(mrBlur.disc);
  root.add(mainRotor);

  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.25, 2.4, 6.35);
  const trHub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.18, 10), chromeMat);
  trHub.rotation.z = Math.PI / 2;
  tailRotor.add(trHub);
  const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.15, 0.14), darkMat);
  const tb2 = tb.clone();
  tb2.rotation.x = Math.PI / 2;
  const trBlur = makeProcRotorBlurDisc(0.58, 'x');
  tailRotor.add(tb, tb2, trBlur.disc);
  root.add(tailRotor);

  root.userData.aircraftVfx = {
    navPortMat: navPort.mat,
    navStbdMat: navStbd.mat,
    strobeMat: tailStrobe.mat,
    beaconMat: dorsalBeacon.mat,
    landingMat: searchlightLensMat,
    propBlurMats: [mrBlur.mat, trBlur.mat],
    jetGlowMats: [],
    jetGlowCones: [],
  };

  return { root, mainRotor, tailRotor, searchBeam };
}

export function createMinibus(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, 2.65, 5.25);
  const whiteMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f3ee, roughness: 0.24, metalness: 0.16, clearcoat: 0.65, envMapIntensity: 1.22 });
  const blueStripe = new THREE.MeshStandardMaterial({ color: 0x1c69a8, roughness: 0.42 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1c2b36,
    roughness: 0.07,
    metalness: 0.72,
    clearcoat: 0.85,
    envMapIntensity: 1.35,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    map: textures.headlightOptic,
    emissive: 0xffe49e,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.4,
  });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xef4444, emissiveIntensity: 0.75 });

  // Sculpted Hiace-style Malawi minibus silhouette with raked cab nose
  const body = extrudeSymmetricBody(
    [
      [-2.25, 0.36],
      [-2.28, 1.05],
      [-1.92, 1.88],
      [2.16, 1.92],
      [2.24, 1.0],
      [2.22, 0.36],
    ],
    1.94,
    whiteMat,
    0.04,
  );
  g.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.2, 4.42), blueStripe);
  stripe.position.set(0, 0.92, 0.02);
  const win = new THREE.Mesh(new THREE.BoxGeometry(1.97, 0.48, 3.65), glassMat);
  win.position.set(0, 1.44, 0.14);
  const frontWind = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.56, 0.08), glassMat);
  frontWind.position.set(0, 1.48, -2.08);
  frontWind.rotation.x = 0.36;
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.2, 0.06), honeycombGrilleMat);
  grille.userData.sharedMat = true;
  grille.position.set(0, 0.76, -2.28);
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.24, 0.2), trimMat);
  frontBumper.position.set(0, 0.42, -2.26);
  const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.12, 2.7), trimMat);
  roofRack.position.set(0, 2.0, 0.25);
  for (const sx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.06), headMat);
    hl.position.set(sx, 0.78, -2.28);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.06), tailMat);
    tl.position.set(sx * 1.15, 0.88, 2.24);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, 0.1), trimMat);
    mir.position.set(sx * 1.56, 1.28, -2.04);
    g.add(hl, tl, mir);
  }
  g.add(stripe, win, frontWind, grille, frontBumper, roofRack);

  for (const [wx, wz] of [
    [-0.95, -1.4],
    [0.95, -1.4],
    [-0.95, 1.4],
    [0.95, 1.4],
  ]) {
    const w = makeWheel(0.38, 0.24);
    w.position.set(wx, 0.38, wz);
    g.add(w);
  }
  return g;
}

export function createTruck(textures: ProceduralTextureSet, variant = 0): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, 3.0, 7.6);
  const isYellowBoxTruck = variant % 2 === 0;
  const cabMat = new THREE.MeshPhysicalMaterial({
    color: isYellowBoxTruck ? 0xeab308 : 0x2c6e49,
    roughness: 0.26,
    metalness: 0.25,
    clearcoat: 0.62,
    envMapIntensity: 1.2,
  });
  const bedMat = new THREE.MeshStandardMaterial({
    color: isYellowBoxTruck ? 0xfacc15 : 0xb08968,
    map: textures.corrugatedRoof,
    roughness: 0.62,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1f2428, roughness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe2, roughness: 0.2, metalness: 0.88 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x16242e, roughness: 0.08, metalness: 0.8, clearcoat: 0.85, envMapIntensity: 1.3 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    map: textures.headlightOptic,
    emissive: 0xffe49e,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.5,
  });

  // Forward cabover Fuso-style chassis (Ref #9)
  const cab = extrudeSymmetricBody(
    [
      [-3.12, 0.56],
      [-3.16, 1.42],
      [-2.92, 2.44],
      [-1.08, 2.46],
      [-1.04, 0.56],
    ],
    2.24,
    cabMat,
    0.05,
  );
  cab.castShadow = true;
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.3, 0.22), trimMat);
  bumper.position.set(0, 0.56, -3.14);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.42, 0.08), honeycombGrilleMat);
  grille.userData.sharedMat = true;
  grille.position.set(0, 1.16, -3.15);
  const wind = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.68, 0.08), glassMat);
  wind.position.set(0, 1.94, -3.02);
  wind.rotation.x = 0.22;
  for (const sx of [-0.8, 0.8]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.18, 0.06), headMat);
    hl.position.set(sx, 0.86, -3.15);
    g.add(hl);
  }
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.1), trimMat);
  mirrorL.position.set(-1.22, 1.88, -2.7);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 1.22;
  const stackL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 10), chromeMat);
  stackL.position.set(-1.14, 1.95, -1.12);

  if (isYellowBoxTruck) {
    // Tall yellow corrugated cargo box + aerodynamic cab wind fairing + side underrun bars
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.42, 1.18), cabMat);
    fairing.position.set(0, 2.66, -1.78);
    fairing.rotation.x = 0.22;
    const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.28, 4.55), bedMat);
    cargoBox.position.set(0, 1.92, 1.26);
    cargoBox.castShadow = true;
    cargoBox.receiveShadow = true;
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.12, 4.6), chromeMat);
    roofTrim.position.set(0, 3.04, 1.26);
    const guardL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 2.2), trimMat);
    guardL.position.set(-1.12, 0.62, -0.35);
    const guardR = guardL.clone();
    guardR.position.x = 1.12;
    g.add(fairing, cargoBox, roofTrim, guardL, guardR);
  } else {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.75, 4.4), bedMat);
    cargo.position.set(0, 1.65, 1.2);
    cargo.castShadow = true;
    g.add(cargo);
  }
  g.add(cab, bumper, grille, wind, mirrorL, mirrorR, stackL);

  for (const [wx, wz] of [
    [-1.08, -2.1],
    [1.08, -2.1],
    [-1.08, 0.7],
    [1.08, 0.7],
    [-1.08, 2.3],
    [1.08, 2.3],
  ]) {
    const w = makeWheel(0.48, 0.3);
    w.position.set(wx, 0.48, wz);
    g.add(w);
  }
  return g;
}

export function createBicycle(loadedCargo = false): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x20262b, roughness: 0.45, metalness: 0.6 });
  const rackMat = new THREE.MeshStandardMaterial({ color: 0x3f4750, roughness: 0.5, metalness: 0.55 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: loadedCargo ? 0x16a34a : 0xe6a119, roughness: 0.75 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x5c3a28, roughness: 0.7 });
  const sackMat = new THREE.MeshStandardMaterial({ color: 0xb4844c, roughness: 0.88 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.78 });

  const wFront = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.045, 8, 16), frameMat);
  wFront.rotation.y = Math.PI / 2;
  wFront.position.set(0, 0.38, -0.58);
  const wRear = wFront.clone();
  wRear.position.z = 0.58;
  g.add(wFront, wRear);

  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.15), frameMat);
  bar.position.set(0, 0.74, 0);
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.06), frameMat);
  fork.position.set(0, 0.64, -0.52);
  fork.rotation.x = 0.2;
  const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.05, 0.06), frameMat);
  handlebar.position.set(0, 0.94, -0.44);
  g.add(bar, fork, handlebar);

  if (loadedCargo) {
    const rearRack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.06, 0.72), rackMat);
    rearRack.position.set(0, 0.78, 0.54);
    const sackL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.34, 0.68), sackMat);
    sackL.position.set(-0.22, 0.92, 0.54);
    sackL.rotation.z = 0.12;
    const sackR = sackL.clone();
    sackR.position.x = 0.22;
    sackR.rotation.z = -0.12;
    const topCrate = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.28, 0.54), crateMat);
    topCrate.position.set(0, 1.02, 0.54);
    topCrate.castShadow = true;
    g.add(rearRack, sackL, sackR, topCrate);
  }

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 10), shirtMat);
  torso.scale.set(1.2, 1, 0.72);
  torso.position.set(0, 1.22, -0.02);
  torso.rotation.x = -0.25;
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), skinMat);
  head.position.set(0, 1.66, -0.11);
  g.add(head);

  return g;
}

/**
 * Malawian kabaza motorbike taxi (sculpted tank, chrome exhaust, spoked wheels, anatomical hi-vis rider).
 */
export function createKabazaMoto(): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e242b, roughness: 0.36, metalness: 0.74 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdbe2ea, roughness: 0.16, metalness: 0.92 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.24, metalness: 0.42 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.78 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd570,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xdc2626,
    emissiveIntensity: 1.4,
    roughness: 0.22,
  });

  const wFront = makeWheel(0.32, 0.12);
  wFront.position.set(0, 0.32, -0.72);
  const wRear = makeWheel(0.32, 0.14);
  wRear.position.set(0, 0.32, 0.7);
  g.add(wFront, wRear);

  const engineBlock = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.36, 10), metalMat);
  engineBlock.position.set(0, 0.44, -0.05);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.055, 1.05, 8), chromeMat);
  exhaust.rotation.x = Math.PI / 2 - 0.12;
  exhaust.position.set(0.18, 0.36, 0.38);
  const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.34, 6, 12), tankMat);
  tank.rotation.x = Math.PI / 2 - 0.12;
  tank.scale.set(1.15, 1, 0.85);
  tank.position.set(0, 0.80, -0.24);
  const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.56, 4, 8), seatMat);
  seat.rotation.x = Math.PI / 2;
  seat.scale.set(1.15, 1, 0.62);
  seat.position.set(0, 0.77, 0.32);
  const frontFender = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.14, 10, 1, true, -0.9, 1.8), tankMat);
  frontFender.rotation.z = Math.PI / 2;
  frontFender.position.set(0, 0.36, -0.72);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.68, 8), chromeMat);
  forkL.position.set(-0.08, 0.66, -0.58);
  forkL.rotation.x = 0.28;
  const forkR = forkL.clone();
  forkR.position.x = 0.08;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.72, 8), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.98, -0.44);
  const headlamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 12), lampMat);
  headlamp.rotation.x = Math.PI / 2;
  headlamp.position.set(0, 0.88, -0.68);
  const taillight = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), tailMat);
  taillight.position.set(0, 0.74, 0.78);
  const rearCarrier = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.05, 0.32), metalMat);
  rearCarrier.position.set(0, 0.80, 0.72);
  g.add(engineBlock, exhaust, tank, seat, frontFender, forkL, forkR, bar, headlamp, taillight, rearCarrier);

  const riderRig = buildAnatomicalCharacterRig({
    skinHex: 0x563421,
    shirtHex: 0xfacc15,
    jacketHex: 0xfacc15,
    pantsHex: 0x1e3a5f,
    accentHex: 0xdc2626,
    capHex: 0xe2e8f0,
    badgeHex: 0xf8fafc,
    hairStyle: 'cap',
    outfitKind: 'work',
  });
  posePlayerCharacter(riderRig, 'sit', 0, 0, false);
  riderRig.root.position.set(0, 0.42, 0.16);
  g.add(riderRig.root);

  return g;
}

const PED_PHONE_GEO = new THREE.BoxGeometry(0.075, 0.14, 0.016);
const PED_PHONE_MAT = new THREE.MeshStandardMaterial({
  color: 0x0f172a,
  emissive: 0x38bdf8,
  emissiveIntensity: 0.75,
  roughness: 0.25,
  metalness: 0.35,
});
const PED_BASKET_GEO = new THREE.CylinderGeometry(0.24, 0.15, 0.17, 12);
const PED_BASKET_RIM_GEO = new THREE.TorusGeometry(0.23, 0.025, 6, 12);
const PED_BASKET_MAT = new THREE.MeshStandardMaterial({
  color: 0xb6894c,
  roughness: 0.88,
});

export function createPedestrian(shirtColor: number, variantIndex = 0): THREE.Group {
  const preset = getPedestrianDiversityPreset(variantIndex, shirtColor);
  const index = Math.abs(Math.trunc(variantIndex));
  const rig = buildAnatomicalCharacterRig({
    skinHex: preset.skinHex,
    hairHex: preset.hairHex,
    hairStyle: preset.hairStyle,
    outfitKind: preset.outfitKind,
    shirtHex: shirtColor,
    jacketHex: shirtColor,
    pantsHex: preset.pantsHex,
    accentHex: preset.accentHex,
    capHex: preset.capHex,
    chitenjeHex: preset.chitenjeHex,
    badgeHex: 0xfacc15,
    hasBackpack: index % 9 === 4,
    hasShades: index % 13 === 7,
    emissiveAccent: false,
  });

  // Compact handheld phone prop shown during checkingPhone / recording states.
  const phoneMesh = new THREE.Mesh(PED_PHONE_GEO, PED_PHONE_MAT);
  phoneMesh.userData.sharedGeo = true;
  phoneMesh.userData.sharedMat = true;
  phoneMesh.position.set(0, -0.24, -0.055);
  phoneMesh.rotation.x = -0.35;
  phoneMesh.visible = false;
  rig.forearmRBone.add(phoneMesh);
  rig.root.userData.phoneMesh = phoneMesh;

  // Woven market head-load basket shown on Malawian street carriers.
  const basketGroup = new THREE.Group();
  const basketBody = new THREE.Mesh(PED_BASKET_GEO, PED_BASKET_MAT);
  basketBody.userData.sharedGeo = true;
  basketBody.userData.sharedMat = true;
  const basketRim = new THREE.Mesh(PED_BASKET_RIM_GEO, PED_BASKET_MAT);
  basketRim.userData.sharedGeo = true;
  basketRim.userData.sharedMat = true;
  basketRim.rotation.x = Math.PI / 2;
  basketRim.position.y = 0.08;
  basketGroup.add(basketBody, basketRim);
  basketGroup.position.set(0, 0.27, 0);
  basketGroup.visible = false;
  rig.headGroup.add(basketGroup);
  rig.root.userData.basketMesh = basketGroup;
  rig.root.userData.hasHeadBasket = false;

  // Small deterministic height variation prevents the crowd reading as repeated clones.
  const stature = preset.outfitKind === 'school' ? 0.92 : [0.97, 1.0, 1.03, 0.99, 1.01][index % 5];
  rig.root.scale.set(stature, stature, stature);
  rig.root.userData.baseStature = stature;
  rig.root.userData.charRig = rig;
  rig.root.userData.pedestrianVariant = index;
  return rig.root;
}

export function createTrafficLight(): TrafficLightRig {
  const root = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2c3238, roughness: 0.5, metalness: 0.7 });

  const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 6.2, 10), poleMat);
  poleL.position.set(-15.8, 3.1, 0);
  poleL.castShadow = true;
  const poleR = poleL.clone();
  poleR.position.x = 15.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(33.0, 0.35, 0.35), poleMat);
  arm.position.set(0, 6.1, 0);
  root.add(poleL, poleR, arm);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.25, 0.65), poleMat);
  housing.position.set(0, 5.4, 0);
  root.add(housing);

  const redMat = new THREE.MeshStandardMaterial({
    color: 0x440808,
    emissive: 0xff2222,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0x443004,
    emissive: 0xffaa00,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const greenMat = new THREE.MeshStandardMaterial({
    color: 0x083a14,
    emissive: 0x22ee55,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const lensGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.72, 14);
  lensGeo.rotateX(Math.PI / 2);

  const redMesh = new THREE.Mesh(lensGeo, redMat);
  redMesh.position.set(0, 6.05, 0);
  const amberMesh = new THREE.Mesh(lensGeo, amberMat);
  amberMesh.position.set(0, 5.4, 0);
  const greenMesh = new THREE.Mesh(lensGeo, greenMat);
  greenMesh.position.set(0, 4.75, 0);

  root.add(redMesh, amberMesh, greenMesh);
  return { root, redMat, amberMat, greenMat };
}

export function createRoadblockProp(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xd92626,
    emissive: 0x550000,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });
  const amberLightMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.4,
    roughness: 0.2,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x662200,
    emissiveIntensity: 0.35,
    roughness: 0.45,
  });

  for (const bx of [-4.6, 4.6]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.05, 0.45), redMat);
    bar.position.set(bx, 0.7, 0);
    bar.castShadow = true;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(5.62, 0.3, 0.48), whiteMat);
    stripe.position.set(bx, 0.78, 0);
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.28, 10), amberLightMat);
    beacon.position.set(bx, 1.38, 0);
    g.add(bar, stripe, beacon);
  }

  for (const cx of [-8.2, -2.0, 2.0, 8.2]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 10), orangeMat);
    cone.position.set(cx, 0.47, 1.6);
    g.add(cone);
  }

  // Clear stopping bay in front of roadblock (both south & north approach markings)
  const bayMat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  const baySouth = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 12), bayMat);
  baySouth.rotation.x = -Math.PI / 2;
  baySouth.position.set(0, 0.08, 14);
  const bayNorth = baySouth.clone();
  bayNorth.position.set(0, 0.08, -14);
  g.add(baySouth, bayNorth);

  // Advance roadside warning posts + illuminated STOP board
  const postMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.5 });
  for (const sz of [34, -34]) {
    const sx = sz > 0 ? -9.5 : 9.5;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), postMat);
    pole.position.set(sx, 1.5, sz);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.0, 0.14), redMat);
    signBoard.position.set(sx, 2.75, sz);
    const signBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), amberLightMat);
    signBeacon.position.set(sx, 3.45, sz);
    g.add(pole, signBoard, signBeacon);
  }

  return g;
}

export function createRandomCheckProp(kind: 'police' | 'traffic'): THREE.Group {
  const g = new THREE.Group();
  const beacons: THREE.Mesh[] = [];

  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.45 });
  const unitMat = new THREE.MeshStandardMaterial({
    color: kind === 'police' ? 0x1e3a8a : 0xfacc15,
    roughness: 0.38,
    metalness: 0.35,
  });
  const lensMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: kind === 'police' ? 0x38bdf8 : 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const orangeMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0x551b00,
    emissiveIntensity: 0.3,
    roughness: 0.45,
  });
  const beaconColor = kind === 'police' ? 0x38bdf8 : 0xf59e0b;
  const beaconMat = new THREE.MeshStandardMaterial({
    color: beaconColor,
    emissive: beaconColor,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Roadside radar / ANPR check pole on shoulder (strictly compact along shoulder edge)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 2.75, 8), postMat);
  pole.position.set(0, 1.38, 0);
  pole.castShadow = true;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.48, 0.56), unitMat);
  head.position.set(0, 2.38, 0);
  head.castShadow = true;

  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.12, 12), lensMat);
  lens.rotation.x = Math.PI / 2;
  lens.position.set(0, 2.38, 0.28);

  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10), beaconMat);
  beacon.position.set(0, 2.78, 0);
  beacons.push(beacon);

  // Small shoulder warning sign & 2 shoulder cones aligned along Z (never protruding into traffic lane)
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.72, 1.05), unitMat);
  signBoard.position.set(0, 1.45, 2.2);
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 8), postMat);
  signPole.position.set(0, 0.9, 2.2);

  for (const cz of [-1.4, 1.2]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.72, 10), orangeMat);
    cone.position.set(0, 0.36, cz);
    g.add(cone);
  }

  g.add(pole, head, lens, beacon, signBoard, signPole);
  g.userData.beacons = beacons;
  return g;
}


export function createSpeedSign(tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.4 }),
  );
  pole.position.y = 1.6;
  g.add(pole);

  const board = new THREE.Mesh(
    new THREE.CylinderGeometry(0.72, 0.72, 0.08, 20),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }),
  );
  board.rotation.x = Math.PI / 2;
  board.rotation.z = Math.PI / 2;
  board.position.set(0, 2.9, 0.06);
  g.add(board);
  return g;
}

export function createRoundabout(): THREE.Group {
  const g = new THREE.Group();
  const asphaltRing = new THREE.Mesh(
    new THREE.RingGeometry(11, 24, 36),
    new THREE.MeshStandardMaterial({ color: 0x2b3035, roughness: 0.85, side: THREE.DoubleSide }),
  );
  asphaltRing.rotation.x = -Math.PI / 2;
  asphaltRing.position.y = 0.032;
  g.add(asphaltRing);

  const kerbRing = new THREE.Mesh(
    new THREE.TorusGeometry(11.1, 0.22, 8, 36),
    new THREE.MeshStandardMaterial({ color: 0xb4aca0, roughness: 0.82 }),
  );
  kerbRing.rotation.x = Math.PI / 2;
  kerbRing.position.y = 0.14;
  g.add(kerbRing);

  const island = new THREE.Mesh(
    new THREE.CylinderGeometry(11, 11.4, 0.55, 28),
    new THREE.MeshStandardMaterial({ color: 0x3b6e35, roughness: 0.88 }),
  );
  island.position.y = 0.27;
  g.add(island);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 1.4, 3.2),
    new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.7 }),
  );
  plinth.position.y = 1.2;
  const obelisk = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, 7.5, 4),
    new THREE.MeshStandardMaterial({ color: 0xe6e0d4, roughness: 0.5 }),
  );
  obelisk.position.y = 5.6;
  obelisk.castShadow = true;
  g.add(plinth, obelisk);

  return g;
}

export function createGarageFuelStation(
  kind: 'garage' | 'fuel',
  textures?: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  if (textures) addContactShadow(g, textures.contactShadow, 12.2, 9.2, 0.5);

  const roofColor = kind === 'garage' ? 0x0284c7 : 0xd97706;
  const canopyMat = new THREE.MeshStandardMaterial({
    color: roofColor,
    map: textures?.corrugatedRoof ?? null,
    roughness: 0.45,
    metalness: 0.28,
  });
  const apronSlab = new THREE.Mesh(
    new THREE.BoxGeometry(11.6, 0.14, 8.6),
    new THREE.MeshStandardMaterial({ color: 0x8d887e, roughness: 0.88 }),
  );
  apronSlab.position.y = 0.07;
  apronSlab.receiveShadow = true;
  g.add(apronSlab);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.55, 7.8), canopyMat);
  canopy.position.set(0, 4.45, 0);
  canopy.castShadow = true;
  g.add(canopy);

  const fascia = new THREE.Mesh(
    new THREE.BoxGeometry(10.9, 0.22, 7.9),
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.4 }),
  );
  fascia.position.set(0, 4.25, 0);
  g.add(fascia);

  const pillarMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48 });
  for (const [px, pz] of [
    [-4.3, -2.9],
    [4.3, -2.9],
    [-4.3, 2.9],
    [4.3, 2.9],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 4.2, 10), pillarMat);
    post.position.set(px, 2.1, pz);
    post.castShadow = true;
    g.add(post);
  }

  const kiosk = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 2.8, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }),
  );
  kiosk.position.set(0, 1.45, 0);
  kiosk.castShadow = true;
  const kioskWindow = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.05, 3.24),
    new THREE.MeshStandardMaterial({ color: 0x1a2d3a, roughness: 0.09, metalness: 0.7, envMapIntensity: 1.25 }),
  );
  kioskWindow.position.set(0, 1.8, 0);
  g.add(kiosk, kioskWindow);

  if (kind === 'fuel') {
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45 });
    for (const px of [-2.8, 2.8]) {
      const pump = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.45, 0.5), pumpMat);
      pump.position.set(px, 0.85, 0);
      pump.castShadow = true;
      g.add(pump);
    }
  }

  return g;
}

export function createBusStop(textures?: ProceduralTextureSet, cache?: MarketSharedCache): THREE.Group {
  const g = new THREE.Group();
  if (textures) addContactShadow(g, textures.contactShadow, 5.4, 3.2, 0.46);

  const frameMat = cache?.steelPostMat ?? new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 });
  const roofMat =
    cache?.roofMetalMat ?? new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.45, metalness: 0.45 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
  const benchMat = cache?.timberMat ?? new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });

  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(5.0, 0.14, 2.4),
    cache?.concretePlinthMat ?? new THREE.MeshStandardMaterial({ color: 0xa29a8e, roughness: 0.88 }),
  );
  pad.position.set(0, 0.07, 0.1);
  pad.receiveShadow = true;
  g.add(pad);

  for (const px of [-2.1, 0, 2.1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.45, 0.11), frameMat);
    post.position.set(px, 1.25, 0.95);
    post.castShadow = true;
    g.add(post);
  }
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(4.1, 1.35, 0.08), wallMat);
  backPanel.position.set(0, 1.15, 0.95);
  backPanel.castShadow = true;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.12, 2.3), roofMat);
  roof.position.set(0, 2.52, 0.12);
  roof.rotation.x = 0.09;
  roof.castShadow = true;

  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 0.55), benchMat);
  bench.position.set(0, 0.52, 0.52);
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.45), frameMat);
  legL.position.set(-1.3, 0.28, 0.52);
  const legR = legL.clone();
  legR.position.x = 1.3;

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.0, 8), frameMat);
  pole.position.set(2.55, 1.5, -0.75);
  const flag = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.45, 0.06),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
  );
  flag.position.set(2.55, 2.75, -0.75);

  g.add(backPanel, roof, bench, legL, legR, pole, flag);
  return g;
}

function buildTaperedBoatHull(
  length: number,
  width: number,
  height: number,
  hullColor: number,
  trimColor: number,
  innerColor = 0x3b2619,
): THREE.Group {
  const g = new THREE.Group();
  const halfL = length * 0.5;
  const halfW = width * 0.5;

  // 2D plan silhouette with pointed bow (-Z) and gently tapered transom stern (+Z)
  const outerShape = new THREE.Shape();
  outerShape.moveTo(0, -halfL);
  outerShape.quadraticCurveTo(halfW * 1.12, -halfL * 0.35, halfW, halfL * 0.35);
  outerShape.lineTo(halfW * 0.78, halfL);
  outerShape.lineTo(-halfW * 0.78, halfL);
  outerShape.lineTo(-halfW, halfL * 0.35);
  outerShape.quadraticCurveTo(-halfW * 1.12, -halfL * 0.35, 0, -halfL);

  const hullGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 2,
  });
  hullGeo.rotateX(Math.PI / 2);
  const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.72, metalness: 0.06 });
  const hull = new THREE.Mesh(hullGeo, hullMat);
  hull.position.y = height;
  hull.castShadow = true;
  hull.receiveShadow = true;
  g.add(hull);

  // Painted gunwale trim ring slightly proud of upper hull edge
  const trimGeo = new THREE.ExtrudeGeometry(outerShape, {
    depth: Math.max(0.16, height * 0.24),
    bevelEnabled: false,
  });
  trimGeo.rotateX(Math.PI / 2);
  const trimMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.52, metalness: 0.12 });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.scale.set(1.045, 1, 1.02);
  trim.position.y = height + 0.06;
  g.add(trim);

  // Dark recessed deck interior to give the hull depth
  const innerShape = new THREE.Shape();
  innerShape.moveTo(0, -halfL * 0.8);
  innerShape.quadraticCurveTo(halfW * 0.84, -halfL * 0.25, halfW * 0.76, halfL * 0.3);
  innerShape.lineTo(halfW * 0.58, halfL * 0.88);
  innerShape.lineTo(-halfW * 0.58, halfL * 0.88);
  innerShape.lineTo(-halfW * 0.76, halfL * 0.3);
  innerShape.quadraticCurveTo(-halfW * 0.84, -halfL * 0.25, 0, -halfL * 0.8);
  const innerGeo = new THREE.ShapeGeometry(innerShape);
  innerGeo.rotateX(-Math.PI / 2);
  const inner = new THREE.Mesh(
    innerGeo,
    new THREE.MeshStandardMaterial({ color: innerColor, roughness: 0.88 }),
  );
  inner.position.y = height + 0.08;
  g.add(inner);

  return g;
}

export function createFishingBoat(accentColor = 0x0ea5e9): THREE.Group {
  const g = new THREE.Group();
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.82 });
  const woodLight = new THREE.MeshStandardMaterial({ color: 0xa46c3c, roughness: 0.76 });

  const hull = buildTaperedBoatHull(7.8, 2.35, 0.92, 0x7c4a2d, accentColor);
  hull.position.y = -0.22;
  g.add(hull);

  // Wooden cross-bench thwarts
  for (const bz of [-1.45, 0.2, 1.85]) {
    const w = bz < 0 ? 1.55 : bz > 1 ? 1.5 : 1.9;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.42), woodLight);
    bench.position.set(0, 0.62, bz);
    g.add(bench);
  }

  // Oar resting diagonally along starboard gunwale
  const oarShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.2, 6), woodLight);
  oarShaft.rotation.x = Math.PI / 2;
  oarShaft.rotation.z = -0.14;
  oarShaft.position.set(0.68, 0.78, 0.55);
  g.add(oarShaft);

  // Small fish crate / folded net bundle
  const crate = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.42, 0.95),
    new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 }),
  );
  crate.position.set(-0.22, 0.76, -0.55);
  g.add(crate);

  const netBundle = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 8, 7),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.92 }),
  );
  netBundle.scale.set(1.15, 0.65, 1.3);
  netBundle.position.set(0.18, 0.76, 1.1);
  g.add(netBundle);

  // Stern outboard motor block
  const motor = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.58, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.45 }),
  );
  motor.position.set(0, 0.78, 3.92);
  g.add(motor);

  // Bow lantern pole (visible at dawn/night)
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 1.25, 6), woodDark);
  pole.position.set(0, 1.2, -2.95);
  const lamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfde68a }),
  );
  lamp.position.set(0, 1.86, -2.95);
  g.add(pole, lamp);

  return g;
}

export function createLakeSailboat(sailColor = 0xfef3c7, hullAccent = 0x0d9488): THREE.Group {
  const g = new THREE.Group();
  const woodDark = new THREE.MeshStandardMaterial({ color: 0x4e2f1d, roughness: 0.8 });
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.74 });

  const hull = buildTaperedBoatHull(11.8, 3.1, 1.22, 0x6b3f24, hullAccent);
  hull.position.y = -0.32;
  g.add(hull);

  // Raised wooden stern deck / locker
  const sternDeck = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.32, 2.35), woodDark);
  sternDeck.position.set(0, 0.92, 4.15);
  g.add(sternDeck);

  // Main mast
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 11.4, 8), mastMat);
  mast.position.set(0, 6.2, -0.35);
  mast.castShadow = true;
  g.add(mast);

  // Slanted lateen yardarm spar (traditional Lake Malawi dhow rig)
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 13.6, 6), mastMat);
  yard.position.set(0, 8.6, 0.25);
  yard.rotation.x = 0.62;
  g.add(yard);

  // Triangular sunlit lateen sail billowing gently to starboard
  const sailGeo = new THREE.BufferGeometry();
  const sailVerts = new Float32Array([
    0.0, 2.7, -4.7,
    0.85, 6.8, -0.4,
    0.0, 12.6, 3.6,

    0.0, 2.7, -4.7,
    0.25, 2.4, 4.1,
    0.85, 6.8, -0.4,

    0.85, 6.8, -0.4,
    0.25, 2.4, 4.1,
    0.0, 12.6, 3.6,
  ]);
  sailGeo.setAttribute('position', new THREE.BufferAttribute(sailVerts, 3));
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(
    sailGeo,
    new THREE.MeshStandardMaterial({
      color: sailColor,
      roughness: 0.72,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
  );
  sail.castShadow = true;
  g.add(sail);

  // Small colored pennant flag at masthead
  const pennantGeo = new THREE.ConeGeometry(0.28, 1.35, 3);
  pennantGeo.rotateX(Math.PI / 2);
  const pennant = new THREE.Mesh(
    pennantGeo,
    new THREE.MeshStandardMaterial({ color: hullAccent, roughness: 0.65 }),
  );
  pennant.position.set(0, 11.75, 0.35);
  g.add(pennant);

  // Stern warm lantern
  const lantern = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfcd34d }),
  );
  lantern.position.set(0, 1.65, 5.15);
  g.add(lantern);

  return g;
}

/**
 * MV Ilala-inspired Lake Malawi passenger & cargo vessel.
 */
export function createLakeFerry(): THREE.Group {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.1 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x0f2b4c, roughness: 0.48, metalness: 0.2 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.5, metalness: 0.18 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.78, metalness: 0.1 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0c4a6e,
    emissiveIntensity: 0.65,
    roughness: 0.15,
    metalness: 0.65,
  });

  // Lower navy hull with crimson boot-top waterline stripe
  const hull = buildTaperedBoatHull(29, 7.6, 2.55, 0x0f2b4c, 0xb91c1c, 0x334155);
  hull.position.y = -0.55;
  g.add(hull);

  // Crisp white upper hull skirt
  const upperHull = buildTaperedBoatHull(28.4, 7.4, 1.15, 0xf8fafc, 0x0284c7, 0x475569);
  upperHull.position.y = 1.95;
  g.add(upperHull);

  // Main passenger cabin deckhouse
  const cabin1 = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.15, 16.5), whiteMat);
  cabin1.position.set(0, 4.05, 1.2);
  cabin1.castShadow = true;
  cabin1.receiveShadow = true;
  g.add(cabin1);

  const cabinWinBand1 = new THREE.Mesh(new THREE.BoxGeometry(5.92, 0.72, 14.8), glassMat);
  cabinWinBand1.position.set(0, 4.25, 1.2);
  g.add(cabinWinBand1);

  // Second upper deck & sun awning
  const cabin2 = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.85, 11.4), whiteMat);
  cabin2.position.set(0, 6.02, 0.6);
  cabin2.castShadow = true;
  g.add(cabin2);

  const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(5.12, 0.75, 4.2), glassMat);
  bridgeWin.position.set(0, 6.25, -3.2);
  g.add(bridgeWin);

  const upperDeckFloor = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.16, 13.8), deckMat);
  upperDeckFloor.position.set(0, 5.14, 1.1);
  g.add(upperDeckFloor);

  // Sun-deck canopy roof
  const awning = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.16, 8.2), navyMat);
  awning.position.set(0, 7.1, 3.0);
  g.add(awning);

  // Signature red-and-navy smokestack funnel
  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 2.9, 12), redMat);
  funnel.position.set(0, 8.35, 1.4);
  funnel.rotation.x = 0.08;
  funnel.castShadow = true;
  const funnelBand = new THREE.Mesh(new THREE.CylinderGeometry(0.79, 0.82, 0.6, 12), navyMat);
  funnelBand.position.set(0, 9.25, 1.48);
  funnelBand.rotation.x = 0.08;
  g.add(funnel, funnelBand);

  // Foredeck cargo hatch & colorful crates
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.65, 3.8), deckMat);
  hatch.position.set(0, 3.35, -8.8);
  g.add(hatch);
  const crate1 = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.8, 1.3),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 }),
  );
  crate1.position.set(-0.75, 4.02, -8.5);
  const crate2 = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.7, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.7 }),
  );
  crate2.position.set(0.85, 3.98, -9.2);
  g.add(crate1, crate2);

  // Radar mast & navigation lights (white masthead, port red, starboard green)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 4.4, 8), whiteMat);
  mast.position.set(0, 9.1, -3.5);
  const mastLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xfef08a }),
  );
  mastLamp.position.set(0, 11.4, -3.5);
  const portLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  portLight.position.set(-2.95, 6.2, -3.9);
  const starboardLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.22, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x22c55e }),
  );
  starboardLight.position.set(2.95, 6.2, -3.9);
  g.add(mast, mastLamp, portLight, starboardLight);

  return g;
}

export function createLakeJetty(length = 38): THREE.Group {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.88 });
  const pilingMat = new THREE.MeshStandardMaterial({ color: 0x453020, roughness: 0.92 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  // Main timber walkway extending toward +X (out into Lake Malawi)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(length, 0.28, 3.8), deckMat);
  deck.position.set(length * 0.5, 0, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  g.add(deck);

  // Side timber curbs
  for (const cz of [-1.75, 1.75]) {
    const curb = new THREE.Mesh(new THREE.BoxGeometry(length, 0.16, 0.22), pilingMat);
    curb.position.set(length * 0.5, 0.2, cz);
    g.add(curb);
  }

  // Pilings sinking down into the lakebed
  const postGeo = new THREE.CylinderGeometry(0.18, 0.2, 3.8, 7);
  const postSteps = Math.max(3, Math.floor(length / 7));
  for (let i = 0; i <= postSteps; i++) {
    const px = (i / postSteps) * length;
    for (const pz of [-1.65, 1.65]) {
      const post = new THREE.Mesh(postGeo, pilingMat);
      post.position.set(px, -1.55, pz);
      g.add(post);
    }
  }

  // Seaward mooring posts + warm lanterns
  for (const pz of [-1.65, 1.65]) {
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.2, 6), pilingMat);
    lampPost.position.set(length - 0.6, 1.1, pz);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampMat);
    bulb.position.set(length - 0.6, 2.28, pz);
    g.add(lampPost, bulb);
  }

  // Seaward T-head platform for moored fishing boats
  const head = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.28, 10.5), deckMat);
  head.position.set(length, 0, 0);
  head.receiveShadow = true;
  g.add(head);

  return g;
}

/**
 * Legacy simple market stall (retained for Before-and-After comparison mode).
 */
export function createMarketStall(awningColor: number): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.85 });
  const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.72 });
  const crateMat = new THREE.MeshStandardMaterial({ color: 0xb98b56, roughness: 0.8 });

  for (const [px, pz] of [
    [-1.8, -1.2],
    [1.8, -1.2],
    [-1.8, 1.2],
    [1.8, 1.2],
  ]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.5, 6), woodMat);
    post.position.set(px, 1.25, pz);
    g.add(post);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.14, 2.9), awningMat);
  roof.position.set(0, 2.55, 0);
  roof.rotation.x = 0.12;
  roof.castShadow = true;
  g.add(roof);

  const counter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.85, 0.9), crateMat);
  counter.position.set(0, 0.42, 0.2);
  g.add(counter);

  return g;
}

/**
 * Upgraded Malawi Roadside Market Stall:
 * Timber poles, pitched corrugated or bright tarp canopy, plank table, produce crates/baskets, & contact shadow.
 * Front faces +Z in local space.
 */
export function createDetailedMarketStall(
  awningColor: number,
  textures: ProceduralTextureSet,
  cache: MarketSharedCache,
): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, 4.4, 3.4, 0.46);

  const awningMat = new THREE.MeshStandardMaterial({ color: awningColor, roughness: 0.74 });
  const produceMatA = new THREE.MeshStandardMaterial({ color: 0xd9381e, roughness: 0.82 }); // tomatoes
  const produceMatB = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.8 }); // bananas/maize

  for (const [px, pz] of [
    [-1.75, -1.05],
    [1.75, -1.05],
    [-1.75, 1.05],
    [1.75, 1.05],
  ]) {
    const post = new THREE.Mesh(cache.poleGeo, cache.timberMat);
    post.position.set(px, 1.27, pz);
    post.castShadow = true;
    g.add(post);
  }

  // Timber roof crossbars + pitched corrugated/tarp awning (~2.6m height)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.12, 2.85), awningMat);
  roof.position.set(0, 2.55, 0.05);
  roof.rotation.x = 0.16;
  roof.castShadow = true;
  roof.receiveShadow = true;
  g.add(roof);

  const valance = new THREE.Mesh(new THREE.BoxGeometry(4.15, 0.22, 0.06), awningMat);
  valance.position.set(0, 2.26, 1.44);
  g.add(valance);

  // Slatted counter table + goods
  const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.05), cache.crateWoodMat);
  counterTop.position.set(0, 0.86, 0.18);
  counterTop.castShadow = true;
  const counterBase = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.78, 0.82), cache.timberMat);
  counterBase.position.set(0, 0.41, 0.18);
  counterBase.castShadow = true;
  g.add(counterTop, counterBase);

  for (let i = -1; i <= 1; i++) {
    const crate = new THREE.Mesh(cache.crateGeo, cache.crateWoodMat);
    crate.position.set(i * 0.96, 1.08, 0.2);
    crate.castShadow = true;
    const mound = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 8, 6),
      i === 0 ? produceMatB : produceMatA,
    );
    mound.scale.set(1.2, 0.65, 1.0);
    mound.position.set(i * 0.96, 1.28, 0.2);
    g.add(crate, mound);
  }

  // Side maize sack
  const sack = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.3, 0.68, 8),
    new THREE.MeshStandardMaterial({ color: 0xd6c7ab, roughness: 0.9 }),
  );
  sack.position.set(-1.35, 0.34, 0.92);
  g.add(sack);

  return g;
}

/**
 * Legacy boxy building retained for Before-and-After comparison mode.
 */
export function createBuilding(
  w: number,
  h: number,
  d: number,
  color: number,
  facadeTex: THREE.CanvasTexture,
): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({
    color,
    map: facadeTex,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x9a978c, roughness: 0.68, metalness: 0.12 });
  const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x252d32, roughness: 0.52, metalness: 0.32 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x638fa3,
    roughness: 0.13,
    metalness: 0.26,
    clearcoat: 0.88,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.35,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Recessed-looking curtain windows on all four elevations, instanced to keep draw calls low.
  const floors = Math.max(1, Math.min(12, Math.floor((h - 1.2) / 2.8)));
  const frontCols = Math.max(1, Math.min(14, Math.floor(w / 2.35)));
  const sideCols = Math.max(1, Math.min(10, Math.floor(d / 2.35)));
  const windowW = Math.min(1.12, Math.max(0.58, w / (frontCols * 1.8)));
  const windowH = Math.min(1.42, Math.max(0.82, h / (floors * 2.35)));
  const windowCount = floors * (frontCols * 2 + sideCols * 2);
  const frameMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(windowW + 0.14, windowH + 0.14, 0.075),
    darkTrimMat,
    windowCount,
  );
  const glassMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(windowW, windowH),
    glassMat,
    windowCount,
  );
  const sillMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(windowW + 0.2, 0.075, 0.16),
    trimMat,
    windowCount,
  );
  const dummy = new THREE.Object3D();
  let instance = 0;
  const addWindow = (x: number, y: number, z: number, rotY: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    frameMesh.setMatrixAt(instance, dummy.matrix);
    dummy.position.set(x + Math.sin(rotY) * 0.043, y, z + Math.cos(rotY) * 0.043);
    dummy.updateMatrix();
    glassMesh.setMatrixAt(instance, dummy.matrix);
    dummy.position.set(x, y - windowH / 2 - 0.075, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.updateMatrix();
    sillMesh.setMatrixAt(instance, dummy.matrix);
    instance += 1;
  };

  for (let floor = 0; floor < floors; floor += 1) {
    const y = 1.55 + floor * Math.max(2.25, (h - 2.2) / floors);
    for (let col = 0; col < frontCols; col += 1) {
      const x = -w / 2 + ((col + 0.5) * w) / frontCols;
      addWindow(x, y, d / 2 + 0.045, 0);
      addWindow(x, y, -d / 2 - 0.045, Math.PI);
    }
    for (let col = 0; col < sideCols; col += 1) {
      const z = -d / 2 + ((col + 0.5) * d) / sideCols;
      addWindow(w / 2 + 0.045, y, z, Math.PI / 2);
      addWindow(-w / 2 - 0.045, y, z, -Math.PI / 2);
    }
  }
  frameMesh.instanceMatrix.needsUpdate = true;
  glassMesh.instanceMatrix.needsUpdate = true;
  sillMesh.instanceMatrix.needsUpdate = true;
  frameMesh.castShadow = true;
  g.add(frameMesh, glassMesh, sillMesh);

  // Continuous floor bands, corner piers and a more articulated roofline.
  const floorStep = h / Math.max(2, Math.ceil(h / 3.2));
  for (let y = floorStep; y < h - 0.8; y += floorStep) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.16, 0.11, d + 0.16), trimMat);
    band.position.y = y;
    band.castShadow = true;
    g.add(band);
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(0.16, h, 0.16), trimMat);
      pier.position.set(x * (w / 2 - 0.1), h / 2, z * (d / 2 - 0.1));
      g.add(pier);
    }
  }

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.65, 0.32, d + 0.65),
    new THREE.MeshStandardMaterial({ color: 0x555b5b, roughness: 0.76, metalness: 0.12 }),
  );
  roof.position.y = h + 0.16;
  roof.castShadow = true;
  g.add(roof);

  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.45, 0.48, d + 0.45), darkTrimMat);
  parapet.position.y = h + 0.53;
  g.add(parapet);

  // Rooftop plant and water storage make the skyline less repetitive.
  const plant = new THREE.Mesh(new THREE.BoxGeometry(Math.min(2.8, w * 0.24), 0.8, Math.min(2.2, d * 0.22)), darkTrimMat);
  plant.position.set(-w * 0.22, h + 0.94, d * 0.18);
  plant.castShadow = true;
  g.add(plant);
  const tank = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.min(0.38, w * 0.08), Math.min(0.38, w * 0.08), 0.95, 12),
    new THREE.MeshStandardMaterial({ color: 0x8b9696, roughness: 0.46, metalness: 0.5 }),
  );
  tank.position.set(w * 0.24, h + 1.08, -d * 0.18);
  g.add(tank);

  // Ground-floor glazed entrance and a projecting canopy on the principal elevation.
  const shopWidth = Math.min(w * 0.62, 5.2);
  const shop = new THREE.Mesh(new THREE.PlaneGeometry(shopWidth, Math.min(2.4, h * 0.28)), glassMat);
  shop.position.set(0, Math.min(1.55, h * 0.22), d / 2 + 0.052);
  g.add(shop);
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(shopWidth + 0.45, 0.16, 0.85), darkTrimMat);
  canopy.position.set(0, Math.min(2.8, h * 0.34), d / 2 + 0.38);
  canopy.castShadow = true;
  g.add(canopy);

  return g;
}
/**
 * Travertine arched civic colonnade + terracotta pitched roof, paired with an inset
 * warm kiln-brick commercial tower on taller landmark plots (Ref #3).
 * Stays strictly within [-w/2..w/2, -d/2..d/2] collider bounds.
 */
export function createCivicArchedArcade(
  w: number,
  h: number,
  d: number,
  textures: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, w + 2.2, d + 2.2, 0.48);

  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc9,
    map: textures.plasterWall,
    bumpMap: textures.plasterBump,
    bumpScale: 0.02,
    roughness: 0.82,
    metalness: 0.04,
  });
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0xc8bda7,
    roughness: 0.78,
  });
  const brickMat = new THREE.MeshStandardMaterial({
    color: 0xb45c3e,
    map: textures.brickFacade,
    bumpMap: textures.brickBump,
    bumpScale: 0.03,
    roughness: 0.78,
    metalness: 0.05,
  });
  const terracottaMat = new THREE.MeshStandardMaterial({
    color: 0xba4b2f,
    roughness: 0.72,
    metalness: 0.08,
  });
  const loggiaDarkMat = new THREE.MeshStandardMaterial({
    color: 0x26211c,
    roughness: 0.9,
  });
  const glassTealMat = new THREE.MeshStandardMaterial({
    color: 0x1e4e5f,
    emissive: 0x3a2a14,
    emissiveIntensity: 0.35,
    roughness: 0.14,
    metalness: 0.72,
    envMapIntensity: 1.25,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: 0x2d3748,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.45,
    roughness: 0.2,
    metalness: 0.55,
  });

  // Base travertine plinth
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w, 0.28, d), trimStoneMat);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  g.add(plinth);

  const hasUpperTower = h >= 10;
  const arcadeH = hasUpperTower ? 4.4 : Math.min(4.2, h * 0.62);
  const podiumSecondH = hasUpperTower ? 3.2 : Math.max(2.4, h - arcadeH);
  const bays = Math.max(3, Math.floor(w / 4.2));
  const bayW = w / bays;
  const archR = Math.max(0.75, Math.min(1.35, bayW * 0.33));
  const springY = Math.max(1.5, arcadeH - archR - 0.85);

  // Continuous arched facade wall extruded cleanly along ground loggia
  const arcadeShape = new THREE.Shape();
  arcadeShape.moveTo(-w / 2, 0);
  for (let i = 0; i < bays; i++) {
    const cx = -w / 2 + (i + 0.5) * bayW;
    const al = cx - archR;
    const ar = cx + archR;
    arcadeShape.lineTo(al, 0);
    arcadeShape.lineTo(al, springY);
    arcadeShape.absarc(cx, springY, archR, Math.PI, 0, true);
    arcadeShape.lineTo(ar, 0);
  }
  arcadeShape.lineTo(w / 2, 0);
  arcadeShape.lineTo(w / 2, arcadeH);
  arcadeShape.lineTo(-w / 2, arcadeH);
  arcadeShape.closePath();

  const arcadeGeo = new THREE.ExtrudeGeometry(arcadeShape, {
    depth: 0.68,
    bevelEnabled: false,
    curveSegments: 10,
  });
  arcadeGeo.computeVertexNormals();

  const frontColonnade = new THREE.Mesh(arcadeGeo, stoneMat);
  frontColonnade.position.set(0, 0.28, d / 2 - 0.68);
  frontColonnade.castShadow = true;
  frontColonnade.receiveShadow = true;

  const backColonnade = new THREE.Mesh(arcadeGeo, stoneMat);
  backColonnade.position.set(0, 0.28, -d / 2);
  backColonnade.castShadow = true;
  backColonnade.receiveShadow = true;
  g.add(frontColonnade, backColonnade);

  // Recessed shadowed interior core behind arches + lit ground storefront doors
  const loggiaCore = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.72, arcadeH, d - 1.65),
    loggiaDarkMat,
  );
  loggiaCore.position.set(0, 0.28 + arcadeH / 2, 0);
  g.add(loggiaCore);

  for (let i = 0; i < bays; i++) {
    const cx = -w / 2 + (i + 0.5) * bayW;
    const doorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(archR * 1.15, springY * 0.86),
      warmWindowMat,
    );
    doorGlow.position.set(cx, 0.28 + (springY * 0.86) / 2, d / 2 - 0.81);
    const doorGlowBack = doorGlow.clone();
    doorGlowBack.rotation.y = Math.PI;
    doorGlowBack.position.z = -d / 2 + 0.81;
    g.add(doorGlow, doorGlowBack);
  }

  // Side solid piers closing loggia ends
  for (const sx of [-w / 2 + 0.35, w / 2 - 0.35]) {
    const endPier = new THREE.Mesh(new THREE.BoxGeometry(0.7, arcadeH, d - 1.2), stoneMat);
    endPier.position.set(sx, 0.28 + arcadeH / 2, 0);
    endPier.castShadow = true;
    g.add(endPier);
  }

  // Cornice ledge above arched loggia
  const cornice = new THREE.Mesh(new THREE.BoxGeometry(w + 0.34, 0.26, d + 0.34), trimStoneMat);
  cornice.position.y = 0.28 + arcadeH + 0.13;
  cornice.castShadow = true;
  g.add(cornice);

  // Second travertine level with teal-framed civic windows + terracotta hipped roof
  const upperStartY = 0.28 + arcadeH + 0.26;
  const upperBox = new THREE.Mesh(
    new THREE.BoxGeometry(w - 0.5, podiumSecondH, d - 0.6),
    stoneMat,
  );
  upperBox.position.y = upperStartY + podiumSecondH / 2;
  upperBox.castShadow = true;
  upperBox.receiveShadow = true;
  g.add(upperBox);

  const winCols = Math.max(3, Math.floor(w / 3.4));
  const winW = 1.45;
  const winH = Math.min(1.55, podiumSecondH * 0.58);
  for (let i = 0; i < winCols; i++) {
    const wx = -w / 2 + 1.4 + (i + 0.5) * ((w - 2.8) / winCols);
    for (const sideZ of [d / 2 - 0.29, -d / 2 + 0.29]) {
      const pane = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.08), glassTealMat);
      pane.position.set(wx, upperStartY + podiumSecondH * 0.54, sideZ);
      g.add(pane);
    }
  }

  // Terracotta hipped roof cap over the civic arcade wing
  const podiumTopY = upperStartY + podiumSecondH;
  const roofCap = new THREE.Mesh(
    new THREE.CylinderGeometry(Math.max(2.2, w * 0.32), Math.max(3.6, w * 0.64), 1.65, 4),
    terracottaMat,
  );
  roofCap.rotation.y = Math.PI / 4;
  roofCap.scale.set(1, 1, d / Math.max(4, w));
  roofCap.position.y = podiumTopY + 0.82;
  roofCap.castShadow = true;
  g.add(roofCap);

  // Tall recessed kiln-brick & concrete-pilaster commercial tower on taller civic plots
  if (hasUpperTower) {
    const towerW = w * 0.66;
    const towerD = d * 0.56;
    const towerH = Math.max(5.5, h - podiumTopY + 1.2);
    const towerCenterZ = -d * 0.14;
    const towerBody = new THREE.Mesh(
      new THREE.BoxGeometry(towerW, towerH, towerD),
      brickMat,
    );
    towerBody.position.set(0, podiumTopY + towerH / 2 - 0.4, towerCenterZ);
    towerBody.castShadow = true;
    towerBody.receiveShadow = true;
    g.add(towerBody);

    // Concrete pilaster ribs + recessed grid windows on the brick tower
    const ribCols = Math.max(3, Math.floor(towerW / 3.6));
    for (let i = 0; i <= ribCols; i++) {
      const rx = -towerW / 2 + (i / ribCols) * towerW;
      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, towerH + 0.2, towerD + 0.18),
        trimStoneMat,
      );
      rib.position.set(rx, podiumTopY + towerH / 2 - 0.3, towerCenterZ);
      g.add(rib);
    }
    const floors = Math.max(2, Math.floor(towerH / 3.0));
    for (let fl = 0; fl < floors; fl++) {
      const fy = podiumTopY + 1.2 + fl * (towerH / floors) * 0.92;
      for (let c = 0; c < ribCols; c++) {
        const cx = -towerW / 2 + (c + 0.5) * (towerW / ribCols);
        const wStrip = new THREE.Mesh(
          new THREE.BoxGeometry(towerW / ribCols - 0.72, 1.45, towerD + 0.08),
          fl % 2 === 0 ? glassTealMat : warmWindowMat,
        );
        wStrip.position.set(cx, fy, towerCenterZ);
        g.add(wStrip);
      }
    }
    const towerParapet = new THREE.Mesh(
      new THREE.BoxGeometry(towerW + 0.4, 0.48, towerD + 0.4),
      trimStoneMat,
    );
    towerParapet.position.set(0, podiumTopY + towerH - 0.15, towerCenterZ);
    g.add(towerParapet);
  }

  return g;
}

/**
 * Helper to register an axis-aligned world-space StaticCollider from a local box rotated by rotY at (wx, wz).
 */
export function registerRotatedCollider(
  colliders: StaticCollider[],
  wx: number,
  wz: number,
  rotY: number,
  localMinX: number,
  localMaxX: number,
  localMinZ: number,
  localMaxZ: number,
  label: string,
): void {
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const corners: Array<[number, number]> = [
    [localMinX, localMinZ],
    [localMaxX, localMinZ],
    [localMinX, localMaxZ],
    [localMaxX, localMaxZ],
  ];
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [lx, lz] of corners) {
    const rx = wx + lx * c + lz * s;
    const rz = wz - lx * s + lz * c;
    if (rx < minX) minX = rx;
    if (rx > maxX) maxX = rx;
    if (rz < minZ) minZ = rz;
    if (rz > maxZ) maxZ = rz;
  }
  colliders.push({ minX, maxX, minZ, maxZ, label });
}

export interface MalawiBuildingSpec {
  kind: 'shopfront' | 'workshop' | 'house';
  x: number;
  z: number;
  rotY: number;
  w: number;
  h: number;
  d: number;
  wallColor: number;
  accentColor: number;
  signIndex: number;
  rustRoof?: boolean;
  label: string;
}

/**
 * Reusable LOD Malawi Shopfront / Workshop / Residential House.
 * Front facade faces +Z in local coordinates!
 * Human-calibrated scale (player = 1.72m): doors 2.15m tall recessed 0.22m,
 * windows recessed 0.18m with sills & security bars, veranda 2.65m high & 2.2m deep,
 * sloped corrugated iron roof, hand-painted Malawi shop sign, & contact shadow.
 */
export function createMalawiBuildingLOD(
  spec: MalawiBuildingSpec,
  textures: ProceduralTextureSet,
  cache: MarketSharedCache,
): THREE.LOD {
  const lod = new THREE.LOD();
  const { w, h, d, wallColor, accentColor, kind, signIndex, rustRoof } = spec;

  const wallMat = new THREE.MeshStandardMaterial({
    color: wallColor,
    map: textures.plasterWall,
    bumpMap: textures.plasterBump,
    bumpScale: 0.025,
    roughness: 0.86,
    metalness: 0.03,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.72,
    metalness: 0.06,
  });
  const roofMat = rustRoof ? cache.roofRustMat : cache.roofMetalMat;

  // --- LEVEL 0: Full Detail Close-Up Architecture (< 85m) ---
  const hi = new THREE.Group();
  addContactShadow(hi, textures.contactShadow, w + 2.2, d + 3.2, 0.5);

  // Concrete plinth extending cleanly to y=0
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.26, d + 0.24), cache.concretePlinthMat);
  plinth.position.set(0, 0.13, 0);
  plinth.receiveShadow = true;
  hi.add(plinth);

  // Main structural wall mass (set slightly back from z=+d/2 so fascia & piers frame recessed openings)
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d - 0.16), wallMat);
  mainBody.position.set(0, h / 2 + 0.16, -0.08);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  hi.add(mainBody);

  // Lower painted dado band along front & sides
  const dado = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.92, d - 0.12), accentMat);
  dado.position.set(0, 0.62, -0.08);
  dado.receiveShadow = true;
  hi.add(dado);

  const frontZ = d / 2 - 0.16; // front wall plane

  if (kind === 'shopfront') {
    const verandaDepth = 2.2;
    const verandaTopY = 2.82;

    // Shaded concrete veranda floor slab (height 0.16m, same as pavement!)
    const verandaDeck = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.12, 0.18, verandaDepth + 0.2),
      cache.concretePlinthMat,
    );
    verandaDeck.position.set(0, 0.09, frontZ + verandaDepth / 2);
    verandaDeck.receiveShadow = true;
    hi.add(verandaDeck);

    // Steel/timber veranda posts spaced cleanly along front edge
    const postCount = Math.max(3, Math.round(w / 3.8) + 1);
    for (let i = 0; i < postCount; i++) {
      const px = -w / 2 + 0.35 + (i / (postCount - 1)) * (w - 0.7);
      const post = new THREE.Mesh(cache.postGeo, cache.steelPostMat);
      post.position.set(px, 1.48, frontZ + verandaDepth - 0.18);
      post.castShadow = true;
      hi.add(post);
    }

    // Sloped corrugated veranda awning + fascia
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.55, 0.1, verandaDepth + 0.65),
      roofMat,
    );
    awning.position.set(0, verandaTopY, frontZ + verandaDepth / 2 + 0.08);
    awning.rotation.x = 0.16;
    awning.castShadow = true;
    awning.receiveShadow = true;
    hi.add(awning);

    // Hand-painted Malawi shop signboard on front fascia
    const signTex = textures.shopSigns[signIndex % textures.shopSigns.length];
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w - 0.6, 6.2), 1.05, 0.14),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    );
    signBoard.position.set(0, verandaTopY + 0.56, frontZ + verandaDepth + 0.18);
    signBoard.castShadow = true;
    hi.add(signBoard);

    // Ground-floor recessed shop bays (2 bays on wide shopfronts, 1–2 on narrower)
    const bayCount = w >= 11 ? 2 : 1;
    for (let b = 0; b < bayCount; b++) {
      const bx = bayCount === 1 ? -1.4 : b === 0 ? -w * 0.25 : w * 0.22;

      // Recessed doorway alcove (2.18m tall x 1.05m wide, recessed 0.22m)
      const alcoveFrame = new THREE.Mesh(new THREE.BoxGeometry(1.28, 2.34, 0.26), accentMat);
      alcoveFrame.position.set(bx, 1.33, frontZ + 0.02);
      const doorRecess = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.16, 0.14), cache.doorRecessMat);
      doorRecess.position.set(bx, 1.24, frontZ + 0.09);
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.94, 2.12, 0.07), cache.doorWoodMat);
      doorLeaf.position.set(bx + 0.04, 1.24, frontZ + 0.04);
      const stoop = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.12, 0.5), cache.concretePlinthMat);
      stoop.position.set(bx, 0.2, frontZ + 0.22);
      hi.add(alcoveFrame, doorRecess, doorLeaf, stoop);

      // Adjacent recessed display window + shutter/security grill
      const wx = bx + 2.15;
      if (wx + 0.9 < w / 2) {
        const winFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.24, 0.24), cache.windowFrameMat);
        winFrame.position.set(wx, 1.62, frontZ + 0.02);
        const winGlass = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.06, 0.08), cache.windowGlassMat);
        winGlass.position.set(wx, 1.62, frontZ + 0.11);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.28), cache.concretePlinthMat);
        sill.position.set(wx, 0.96, frontZ + 0.12);
        const barH = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.04, 0.05), cache.steelPostMat);
        barH.position.set(wx, 1.62, frontZ + 0.16);
        hi.add(winFrame, winGlass, sill, barH);
      }
    }

    // Upper-storey recessed windows if h >= 5.6m
    if (h >= 5.6) {
      const upperCols = Math.max(2, Math.floor(w / 3.4));
      for (let i = 0; i < upperCols; i++) {
        const ux = -w * 0.34 + (i / Math.max(1, upperCols - 1)) * (w * 0.68);
        const uf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.18, 0.22), cache.windowFrameMat);
        uf.position.set(ux, 4.45, frontZ + 0.02);
        const ug = new THREE.Mesh(new THREE.BoxGeometry(1.06, 1.0, 0.08), cache.windowGlassMat);
        ug.position.set(ux, 4.45, frontZ + 0.11);
        const us = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.08, 0.24), cache.concretePlinthMat);
        us.position.set(ux, 3.84, frontZ + 0.12);
        hi.add(uf, ug, us);
      }
    }

    // Veranda merchandise crates & oil drum for lived-in Malawi street feel
    const crate1 = new THREE.Mesh(cache.crateGeo, cache.crateWoodMat);
    crate1.position.set(-w * 0.34, 0.41, frontZ + 0.72);
    crate1.castShadow = true;
    const drum1 = new THREE.Mesh(cache.drumGeo, signIndex % 2 === 0 ? cache.drumBlueMat : cache.drumRedMat);
    drum1.position.set(w * 0.36, 0.61, frontZ + 0.72);
    drum1.castShadow = true;
    hi.add(crate1, drum1);
  } else if (kind === 'workshop') {
    // Auto & Tyre Workshop: double service bays (one open with drums/tyres inside), corrugated overhang & sign
    const bayW = Math.min(3.4, (w - 2.2) / 2);
    for (const side of [-1, 1]) {
      const bx = side * (bayW * 0.62);
      const bayRecess = new THREE.Mesh(new THREE.BoxGeometry(bayW, 2.75, 0.45), cache.doorRecessMat);
      bayRecess.position.set(bx, 1.54, frontZ - 0.12);
      const bayHeader = new THREE.Mesh(new THREE.BoxGeometry(bayW + 0.3, 0.24, 0.28), accentMat);
      bayHeader.position.set(bx, 2.98, frontZ + 0.05);
      hi.add(bayRecess, bayHeader);

      if (side === -1) {
        // Half-pulled corrugated roller shutter
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.08, 1.15, 0.08), cache.shutterMat);
        shutter.position.set(bx, 2.32, frontZ + 0.08);
        hi.add(shutter);
      } else {
        // Closed shutter bay
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(bayW - 0.08, 2.65, 0.08), cache.shutterMat);
        shutter.position.set(bx, 1.5, frontZ + 0.08);
        hi.add(shutter);
      }
    }

    // Stacked workshop tyres & drums outside
    for (let t = 0; t < 3; t++) {
      const tyre = new THREE.Mesh(cache.tyreGeo, cache.rubberMat);
      tyre.rotation.x = Math.PI / 2;
      tyre.position.set(-w * 0.42, 0.25 + t * 0.22, frontZ + 0.65);
      hi.add(tyre);
    }
    const drum = new THREE.Mesh(cache.drumGeo, cache.drumRedMat);
    drum.position.set(w * 0.42, 0.56, frontZ + 0.6);
    drum.castShadow = true;
    hi.add(drum);

    const signTex = textures.shopSigns[2]; // M1 AUTO WORKSHOP
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(Math.min(w - 0.8, 6.4), 1.05, 0.14),
      new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 }),
    );
    signBoard.position.set(0, h - 0.4, frontZ + 0.25);
    hi.add(signBoard);
  } else {
    // Malawi Residential House: covered porch stoop, recessed front door + shuttered windows
    const porch = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 1.5), cache.concretePlinthMat);
    porch.position.set(0, 0.12, frontZ + 0.72);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.18, 2.24, 0.22), accentMat);
    doorFrame.position.set(0, 1.32, frontZ + 0.02);
    const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.12, 0.1), cache.doorWoodMat);
    doorLeaf.position.set(0, 1.26, frontZ + 0.08);
    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 1.65), roofMat);
    porchRoof.position.set(0, 2.62, frontZ + 0.72);
    porchRoof.rotation.x = 0.15;
    porchRoof.castShadow = true;
    hi.add(porch, doorFrame, doorLeaf, porchRoof);

    for (const px of [-1.4, 1.4]) {
      const p = new THREE.Mesh(cache.poleGeo, cache.timberMat);
      p.position.set(px, 1.35, frontZ + 1.35);
      hi.add(p);
    }
    for (const wx of [-w * 0.3, w * 0.3]) {
      const wf = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.12, 0.2), cache.windowFrameMat);
      wf.position.set(wx, 1.56, frontZ + 0.02);
      const wg = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.94, 0.08), cache.windowGlassMat);
      wg.position.set(wx, 1.56, frontZ + 0.1);
      hi.add(wf, wg);
    }
  }

  // Pitched corrugated iron main roof overhang + gable/fascia trim
  const roofPitch = 0.14;
  const mainRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.9, 0.16, d + 0.9), roofMat);
  mainRoof.position.set(0, h + 0.26, -0.05);
  mainRoof.rotation.x = roofPitch;
  mainRoof.castShadow = true;
  mainRoof.receiveShadow = true;
  const ridgeCap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.95, 0.12, 0.28), accentMat);
  ridgeCap.position.set(0, h + 0.38, -d * 0.42);
  hi.add(mainRoof, ridgeCap);

  lod.addLevel(hi, 0);

  // --- LEVEL 1: Lightweight Distant Silhouette (>= 85m) for 30fps Android budget ---
  const low = new THREE.Group();
  const lowBody = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  lowBody.position.set(0, h / 2, 0);
  const lowRoof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.7, 0.24, d + 0.7), roofMat);
  lowRoof.position.set(0, h + 0.18, 0);
  low.add(lowBody, lowRoof);
  if (kind === 'shopfront') {
    const lowAwning = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 0.16, 2.2), roofMat);
    lowAwning.position.set(0, 2.8, d / 2 + 1.0);
    low.add(lowAwning);
  }
  lod.addLevel(low, 85);

  return lod;
}

export function createControlTower(textures?: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({
    color: 0xd9d4c7,
    map: textures?.plasterWall ?? null,
    roughness: 0.78,
  });
  const slateTrim = new THREE.MeshStandardMaterial({ color: 0x293542, roughness: 0.42, metalness: 0.65 });
  const redBand = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.48, metalness: 0.12 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x1e4c60,
    roughness: 0.08,
    metalness: 0.25,
    clearcoat: 0.92,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.45,
  });
  const consoleGlow = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    emissive: 0x2dd4bf,
    emissiveIntensity: 0.75,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xff2222,
    emissiveIntensity: 2.2,
  });

  // Two-tier operations podium & entry portico
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.55, 7.2), slateTrim);
  plinth.position.y = 0.275;
  plinth.receiveShadow = true;
  const opsBase = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.0, 5.8), concrete);
  opsBase.position.y = 1.9;
  opsBase.castShadow = true;
  opsBase.receiveShadow = true;
  const opsVisor = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.24, 6.4), slateTrim);
  opsVisor.position.y = 3.45;
  g.add(plinth, opsBase, opsVisor);

  // Flared fluted concrete shaft with aviation red/white collar
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.55, 9.6, 8), concrete);
  shaft.position.y = 8.1;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 9.4, 0.42), slateTrim);
    rib.position.set(Math.cos(a) * 2.24, 8.1, Math.sin(a) * 2.24);
    rib.rotation.y = -a;
    g.add(rib);
  }

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.2, 0.75, 8), redBand);
  collar.position.y = 12.6;
  g.add(collar);

  // Cantilevered observation gallery deck & perimeter catwalk handrail
  const deck = new THREE.Mesh(new THREE.CylinderGeometry(4.75, 2.5, 0.48, 8), slateTrim);
  deck.position.y = 13.1;
  deck.castShadow = true;
  g.add(deck);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.92, 6), slateTrim);
    post.position.set(Math.cos(a) * 4.52, 13.78, Math.sin(a) * 4.52);
    g.add(post);
  }
  const railRing = new THREE.Mesh(new THREE.TorusGeometry(4.52, 0.045, 6, 8), redBand);
  railRing.rotation.x = Math.PI / 2;
  railRing.rotation.z = Math.PI / 8;
  railRing.position.y = 14.22;
  g.add(railRing);

  // Outward-canted ATC wraparound glass cab + structural mullions + interior radar desk glow
  const cabCore = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.4, 1.35, 8), consoleGlow);
  cabCore.position.y = 14.3;
  const cabGlass = new THREE.Mesh(new THREE.CylinderGeometry(4.25, 3.35, 2.9, 8), glass);
  cabGlass.position.y = 14.75;
  cabGlass.castShadow = true;
  g.add(cabCore, cabGlass);

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.02, 0.22), slateTrim);
    mullion.position.set(Math.cos(a) * 3.82, 14.75, Math.sin(a) * 3.82);
    mullion.rotation.y = -a;
    mullion.rotation.z = -0.29;
    g.add(mullion);
  }

  // Overhanging ATC visor roof + surveillance radar spinner + VHF mast + beacon
  const roofTrim = new THREE.Mesh(new THREE.CylinderGeometry(4.85, 4.4, 0.45, 8), slateTrim);
  roofTrim.position.y = 16.38;
  roofTrim.castShadow = true;
  const roofCap = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.4, 0.32, 8), redBand);
  roofCap.position.y = 16.72;
  g.add(roofTrim, roofCap);

  const radarPivot = new THREE.Group();
  radarPivot.name = 'atcRadarSpinner';
  radarPivot.position.set(0, 17.45, 0);
  const radarPedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.36, 0.72, 10), slateTrim);
  radarPedestal.position.y = -0.35;
  const radarBar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.46, 0.24), redBand);
  const radarWing = new THREE.Mesh(new THREE.BoxGeometry(2.95, 0.14, 0.32), concrete);
  radarPivot.add(radarPedestal, radarBar, radarWing);
  g.add(radarPivot);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 2.5, 6), slateTrim);
  mast.position.set(1.9, 17.9, 0);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), beaconMat);
  beacon.position.set(1.9, 19.22, 0);
  g.add(mast, beacon);

  g.userData.radarSpinner = radarPivot;
  return g;
}

export function createHangar(textures?: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ae,
    map: textures?.corrugatedRoof ?? null,
    bumpMap: textures?.corrugatedBump ?? null,
    bumpScale: 0.06,
    roughness: 0.48,
    metalness: 0.58,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x2f4338,
    map: textures?.corrugatedRoof ?? null,
    roughness: 0.52,
    metalness: 0.42,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x26313c, roughness: 0.44, metalness: 0.72 });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xa8a296,
    map: textures?.apronConcrete ?? null,
    roughness: 0.88,
  });
  const interiorWarmMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.95,
  });
  const solarMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2744,
    roughness: 0.14,
    metalness: 0.65,
    clearcoat: 0.9,
  });

  // Shift main bay structure slightly -X so east bay door opens directly onto (-38, -455) apron
  const bay = new THREE.Group();
  bay.position.set(-6.0, 0, 0);
  g.add(bay);

  const slab = new THREE.Mesh(new THREE.BoxGeometry(20, 0.22, 30), concreteMat);
  slab.position.y = 0.11;
  slab.receiveShadow = true;
  bay.add(slab);

  // Rear (-X) and side (+/-Z) corrugated walls + open east hangar bay (+X) with interior floor & trusses
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 8.6, 27.6), metalMat);
  rearWall.position.set(-8.8, 4.3, 0);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  bay.add(rearWall);

  for (const sz of [-13.6, 13.6]) {
    const sideWall = new THREE.Mesh(new THREE.BoxGeometry(17.8, 8.6, 0.45), metalMat);
    sideWall.position.set(0, 4.3, sz);
    sideWall.castShadow = true;
    sideWall.receiveShadow = true;
    bay.add(sideWall);
  }

  // Interior concrete floor & structural portal I-beams + overhead warm sodium bay lights
  const interiorDark = new THREE.Mesh(new THREE.BoxGeometry(17.4, 8.3, 26.8), new THREE.MeshStandardMaterial({ color: 0x1a2026, roughness: 0.9, side: THREE.BackSide }));
  interiorDark.position.set(0, 4.25, 0);
  bay.add(interiorDark);

  for (const tz of [-10, -3.3, 3.3, 10]) {
    const truss = new THREE.Mesh(new THREE.BoxGeometry(17.2, 0.45, 0.35), steelMat);
    truss.position.set(0, 8.2, tz);
    bay.add(truss);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.32), interiorWarmMat);
    lamp.position.set(1.5, 7.92, tz);
    bay.add(lamp);
  }

  // Partially opened heavy sliding hangar doors flanking the east opening (+X = +8.8)
  for (const dz of [-10.4, 10.4]) {
    const doorWing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 7.6, 6.8), steelMat);
    doorWing.position.set(8.85, 3.8, dz);
    doorWing.castShadow = true;
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.35, 6.6),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }),
    );
    stripe.position.set(8.85, 1.4, dz);
    bay.add(doorWing, stripe);
  }

  // Header girder + Airfield identification signboard facing the runway
  const header = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.4, 27.8), steelMat);
  header.position.set(8.9, 8.25, 0);
  header.castShadow = true;
  bay.add(header);

  const signMat = new THREE.MeshStandardMaterial({
    map: textures?.airfieldSign ?? null,
    color: textures?.airfieldSign ? 0xffffff : 0x0f2942,
    roughness: 0.35,
  });
  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.85, 10.5), signMat);
  signBoard.position.set(9.25, 8.35, 0);
  bay.add(signBoard);

  // Barrel-vault corrugated roof + 2063 rooftop solar PV panels
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(9.6, 9.6, 28.4, 16, 1, false, 0, Math.PI), roofMat);
  roof.rotation.z = Math.PI / 2;
  roof.rotation.y = Math.PI / 2;
  roof.scale.set(1, 0.38, 1);
  roof.position.set(0, 8.6, 0);
  roof.castShadow = true;
  bay.add(roof);

  for (let sz = -9; sz <= 9; sz += 6) {
    const solar = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 4.4), solarMat);
    solar.position.set(2.8, 11.75, sz);
    solar.rotation.z = -0.22;
    bay.add(solar);
  }

  // Operations side annex on south wall
  const annex = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.2, 6.4), new THREE.MeshStandardMaterial({ color: 0xdad5c9, roughness: 0.8 }));
  annex.position.set(-1.5, 2.1, 16.8);
  annex.castShadow = true;
  const annexRoof = new THREE.Mesh(new THREE.BoxGeometry(11.2, 0.32, 7.0), steelMat);
  annexRoof.position.set(-1.5, 4.32, 16.8);
  bay.add(annex, annexRoof);

  return g;
}

export function createHelipad(tex: THREE.CanvasTexture): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(18, 18);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.7,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const pad = new THREE.Mesh(geo, mat);
  pad.position.y = 0.04;
  pad.receiveShadow = true;
  return pad;
}

export function createSkyRing(color = 0x22c55e): THREE.Mesh {
  const geo = new THREE.TorusGeometry(9.5, 0.75, 12, 32);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.9,
    roughness: 0.25,
  });
  return new THREE.Mesh(geo, mat);
}

export function createDirectionSignBoard(tex: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.5, metalness: 0.5 });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 3.8, 8), postMat);
  postL.position.set(-1.65, 1.9, 0);
  const postR = postL.clone();
  postR.position.x = 1.65;

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.0, 0.14),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45 }),
  );
  board.position.set(0, 3.4, 0);
  board.castShadow = true;
  g.add(postL, postR, board);
  return g;
}

export interface DrivingRingRig {
  root: THREE.Group;
  ringMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
}

export function createDrivingRing(type: RingType): DrivingRingRig {
  const root = new THREE.Group();
  const color = type === 'purple' ? 0xc084fc : type === 'gold' ? 0xfacc15 : 0x38bdf8;
  const emissive = type === 'purple' ? 0x9333ea : type === 'gold' ? 0xd97706 : 0x0284c7;

  const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.4 });
  const glowMat = new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 1.65,
    roughness: 0.22,
    metalness: 0.35,
  });

  for (const sx of [-2.45, 2.45]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.55, 10), baseMat);
    pad.position.set(sx, 0.275, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 10), glowMat);
    cap.position.set(sx, 0.62, 0);
    root.add(pad, cap);
  }

  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.22, 12, 28), glowMat);
  ringMesh.position.set(0, 2.35, 0);
  root.add(ringMesh);

  const beaconMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), glowMat);
  beaconMesh.position.set(0, 2.35, 0);
  root.add(beaconMesh);

  return { root, ringMesh, beaconMesh };
}

export function createRoadObstacleMesh(kind: RoadObstacleKind, textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();

  if (kind === 'cone') {
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x181c20, roughness: 0.85 });
    const orangeMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.35,
      roughness: 0.45,
    });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.75), baseMat);
    base.position.y = 0.05;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 12), orangeMat);
    cone.position.y = 0.55;
    cone.castShadow = true;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.22, 12), whiteMat);
    band.position.y = 0.52;
    g.add(base, cone, band);
    return g;
  }

  if (kind === 'crate') {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb47b44, roughness: 0.85 });
    const braceMat = new THREE.MeshStandardMaterial({ color: 0x784e27, roughness: 0.88 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.15), woodMat);
    box.position.y = 0.475;
    box.castShadow = true;
    const topSlats = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 1.22), braceMat);
    topSlats.position.y = 0.92;
    const midBand = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 1.2), braceMat);
    midBand.position.y = 0.46;
    g.add(box, topSlats, midBand);
    return g;
  }

  if (kind === 'pothole') {
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x45352b,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const pitMat = new THREE.MeshStandardMaterial({
      color: 0x161210,
      roughness: 0.98,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.3, 0.08, 14), rimMat);
    rim.position.y = 0.04;
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.09, 14), pitMat);
    inner.position.y = 0.045;
    g.add(rim, inner);
    return g;
  }

  if (kind === 'deepGravel') {
    const dirtMat = new THREE.MeshStandardMaterial({ color: 0x8d4e2a, roughness: 0.95 });
    const bed = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.0, 0.12, 16), dirtMat);
    bed.position.y = 0.06;
    g.add(bed);
    for (const [mx, mz, sc] of [
      [-1.0, -0.6, 0.7],
      [0.8, 0.5, 0.8],
      [-0.4, 1.1, 0.65],
    ]) {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45 * sc, 0), dirtMat);
      mound.scale.set(1.4, 0.5, 1.2);
      mound.position.set(mx, 0.15, mz);
      g.add(mound);
    }
    return g;
  }

  if (kind === 'wetShoulder') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x1e4e68,
      roughness: 0.07,
      metalness: 0.5,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.78,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const puddle = new THREE.Mesh(new THREE.CylinderGeometry(2.75, 2.85, 0.06, 18), waterMat);
    puddle.position.y = 0.045;
    puddle.scale.set(1.15, 1, 0.95);
    g.add(puddle);
    return g;
  }

  if (kind === 'parkedSedan') {
    addContactShadow(g, textures.contactShadow, 2.55, 4.85, 0.58);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xdbe2e8, roughness: 0.24, metalness: 0.22, envMapIntensity: 1.15 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.75 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x162430, roughness: 0.09, metalness: 0.75, envMapIntensity: 1.25 });
    const hazardMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    });
    const hull = extrudeSymmetricBody(
      [
        [-2.08, 0.34],
        [-2.12, 0.66],
        [-1.94, 0.82],
        [-0.84, 0.94],
        [-0.45, 1.44],
        [0.72, 1.44],
        [1.18, 0.95],
        [2.05, 0.91],
        [2.12, 0.66],
        [2.06, 0.34],
      ],
      1.86,
      bodyMat,
      0.04,
    );
    const wind = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.5, 0.06), glassMat);
    wind.position.set(0, 1.18, -0.66);
    wind.rotation.x = 0.58;
    const rearW = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 0.06), glassMat);
    rearW.position.set(0, 1.18, 0.94);
    rearW.rotation.x = -0.65;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 1.15), glassMat);
    sideGlass.position.set(0, 1.18, 0.14);
    const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.2, 0.16), trimMat);
    fBump.position.set(0, 0.42, -2.1);
    const hazL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.08), hazardMat);
    hazL.position.set(-0.7, 0.72, 2.13);
    const hazR = hazL.clone();
    hazR.position.x = 0.7;
    g.add(hull, wind, rearW, sideGlass, fBump, hazL, hazR);
    for (const [wx, wz] of [
      [-0.92, -1.3],
      [0.92, -1.3],
      [-0.92, 1.3],
      [0.92, 1.3],
    ]) {
      const w = makeWheel(0.36, 0.24);
      w.position.set(wx, 0.36, wz);
      g.add(w);
    }
    return g;
  }

  if (kind === 'livestock') {
    const coatMat = new THREE.MeshStandardMaterial({ color: 0x7c4a26, roughness: 0.86 });
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.84 });
    const hornMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.55 });
    const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.82 });
    const signMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0x713f12, emissiveIntensity: 0.35 });
    for (const [gx, gz, alt, yaw] of [[-0.9, -0.3, false, 0.32], [0.85, 0.35, true, -0.25]] as Array<[number, number, boolean, number]>) {
      const animal = new THREE.Group();
      const bodyMat = alt ? whiteMat : coatMat;
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.54, 6, 10), bodyMat);
      body.rotation.x = Math.PI / 2;
      body.scale.set(0.95, 1, 1.08);
      body.position.set(0, 0.58, 0);
      body.castShadow = true;
      // Zebu shoulder hump & neck
      const hump = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 8), bodyMat);
      hump.scale.set(0.85, 1.1, 1.15);
      hump.position.set(0, 0.78, -0.24);
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 0.32, 8), bodyMat);
      neck.position.set(0, 0.72, -0.38);
      neck.rotation.x = -0.65;
      const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 4, 8), alt ? coatMat : whiteMat);
      head.rotation.x = Math.PI / 2 + 0.3;
      head.position.set(0, 0.82, -0.54);
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.22, 6), hornMat);
        horn.position.set(side * 0.11, 0.94, -0.48);
        horn.rotation.z = side * -0.55;
        horn.rotation.x = 0.2;
        const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.035, 0.09, 3, 5), bodyMat);
        ear.position.set(side * 0.12, 0.84, -0.45);
        ear.rotation.z = side * 0.95;
        animal.add(horn, ear);
      }
      for (const [lx, lz] of [[-0.14, -0.26], [0.14, -0.26], [-0.14, 0.26], [0.14, 0.26]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.032, 0.44, 6), bodyMat);
        leg.position.set(lx, 0.24, lz);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.044, 0.06, 6), hoofMat);
        hoof.position.set(lx, 0.03, lz);
        animal.add(leg, hoof);
      }
      const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.36, 5), hoofMat);
      tail.position.set(0, 0.48, 0.42);
      tail.rotation.x = 0.35;
      animal.add(body, hump, neck, head, tail);
      animal.rotation.y = yaw;
      animal.position.set(gx, 0, gz);
      g.add(animal);
    }
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 8), signMat);
    post.position.set(-1.6, 0.55, 0);
    g.add(post);
    return g;
  }

  if (kind === 'washout') {
    const mudMat = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: 0.96 });
    const pitMat = new THREE.MeshStandardMaterial({ color: 0x2b170c, roughness: 0.98 });
    const rut = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.14, 2.2), mudMat);
    rut.position.y = 0.06;
    const trench = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.9), pitMat);
    trench.position.y = 0.07;
    g.add(rut, trench);
    return g;
  }

  if (kind === 'floodedRoad') {
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x165b78,
      roughness: 0.06,
      metalness: 0.55,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const sheet = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.08, 20), waterMat);
    sheet.position.y = 0.05;
    sheet.scale.set(1.25, 1, 0.85);
    g.add(sheet);
    return g;
  }

  if (kind === 'marketCrowd') {
    const clothColors = [0xf59e0b, 0x0ea5e9, 0x10b981, 0xef4444];
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xc89b54, roughness: 0.88 });
    for (let i = 0; i < 4; i++) {
      const ped = createPedestrian(clothColors[i], i + 3);
      ped.position.set(-1.35 + i * 0.9, 0, i % 2 === 0 ? -0.36 : 0.36);
      ped.rotation.y = i % 2 === 0 ? 0.35 : -0.45;
      const rig = ped.userData.charRig as PlayerCharacterRig | undefined;
      if (rig) {
        posePlayerCharacter(rig, 'stand', i * 1.1, 0, false, i % 2 === 0 ? 0.25 : -0.25, 'pauseWatch', 0.02);
        if (i % 2 === 0) {
          const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.18, 10), basketMat);
          basket.position.set(0, 0.22, 0);
          rig.headGroup.add(basket);
        }
      }
      g.add(ped);
    }
    return g;
  }

  if (kind === 'minibusPullout') {
    addContactShadow(g, textures.contactShadow, 2.4, 4.9, 0.56);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.24, metalness: 0.18, envMapIntensity: 1.15 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.42 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x142634, roughness: 0.07, metalness: 0.82, envMapIntensity: 1.3 });
    const rackMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
    const tarpMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.86 });
    const headlampMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.2 });
    const blinkerMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 1.5 });
    const van = extrudeSymmetricBody(
      [
        [-2.22, 0.34],
        [-2.25, 0.88],
        [-1.92, 1.84],
        [2.05, 1.84],
        [2.22, 0.96],
        [2.20, 0.34],
      ],
      1.88,
      bodyMat,
      0.06,
    );
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.62, 0.08), glassMat);
    windshield.position.set(0, 1.38, -2.08);
    windshield.rotation.x = 0.28;
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.48, 3.1), glassMat);
    sideGlass.position.set(0, 1.42, 0.25);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.22, 4.42), stripeMat);
    stripe.position.y = 0.88;
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.09, 2.55), rackMat);
    roofRack.position.set(0, 1.90, 0.35);
    const roofLuggage = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.25, 4, 8), tarpMat);
    roofLuggage.rotation.z = Math.PI / 2;
    roofLuggage.position.set(0, 2.08, 0.45);
    for (const sx of [-0.66, 0.66]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), headlampMat);
      hl.position.set(sx, 0.72, -2.26);
      g.add(hl);
    }
    const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.1), blinkerMat);
    blinker.position.set(0.86, 0.72, -2.26);
    g.add(van, windshield, sideGlass, stripe, roofRack, roofLuggage, blinker);
    for (const [wx, wz] of [[-0.86, -1.35], [0.86, -1.35], [-0.86, 1.35], [0.86, 1.35]]) {
      const w = makeWheel(0.36, 0.24);
      w.position.set(wx, 0.36, wz);
      g.add(w);
    }
    return g;
  }

  if (kind === 'tobaccoConvoy') {
    addContactShadow(g, textures.contactShadow, 2.75, 6.2, 0.6);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.28, metalness: 0.24, envMapIntensity: 1.15 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x111d28, roughness: 0.08, metalness: 0.82 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.72 });
    const timberMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.88 });
    const baleMat = new THREE.MeshStandardMaterial({ color: 0x926238, roughness: 0.92 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfef3c7, emissiveIntensity: 1.2 });
    const cab = extrudeSymmetricBody(
      [
        [-2.85, 0.45],
        [-2.88, 1.42],
        [-2.42, 2.38],
        [-1.08, 2.38],
        [-1.02, 0.45],
      ],
      2.22,
      cabMat,
      0.06,
    );
    const cabWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.68, 0.08), glassMat);
    cabWindshield.position.set(0, 1.88, -2.66);
    cabWindshield.rotation.x = 0.24;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.56, 0.08), steelMat);
    grille.position.set(0, 0.96, -2.90);
    for (const sx of [-0.84, 0.84]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), lampMat);
      hl.position.set(sx, 0.88, -2.91);
      g.add(hl);
    }
    const flatDeck = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.24, 3.95), steelMat);
    flatDeck.position.set(0, 0.94, 1.05);
    const stakes = new THREE.Mesh(new THREE.BoxGeometry(2.34, 1.38, 3.88), timberMat);
    stakes.position.set(0, 1.68, 1.05);
    stakes.castShadow = true;
    // Stacked burley tobacco bales crowning the open lorry bed
    for (const bz of [-0.15, 1.05, 2.25]) {
      const bale = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.55, 1.04), baleMat);
      bale.position.set(0, 2.48, bz);
      bale.castShadow = true;
      g.add(bale);
    }
    g.add(cab, cabWindshield, grille, flatDeck, stakes);
    for (const [wx, wz] of [[-1.02, -1.9], [1.02, -1.9], [-1.02, 0.5], [1.02, 0.5], [-1.02, 2.1], [1.02, 2.1]]) {
      const w = makeWheel(0.45, 0.3);
      w.position.set(wx, 0.45, wz);
      g.add(w);
    }
    return g;
  }

  if (kind === 'procession') {
    addContactShadow(g, textures.contactShadow, 2.5, 4.8, 0.58);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.20, metalness: 0.32, envMapIntensity: 1.25 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x10202e, roughness: 0.07, metalness: 0.82, envMapIntensity: 1.3 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfef3c7, emissiveIntensity: 0.35 });
    const body = extrudeSymmetricBody(
      [
        [-2.08, 0.34],
        [-2.14, 0.68],
        [-1.92, 0.86],
        [-0.86, 0.96],
        [-0.46, 1.46],
        [0.74, 1.46],
        [1.22, 0.96],
        [2.06, 0.92],
        [2.12, 0.64],
        [2.04, 0.34],
      ],
      1.86,
      bodyMat,
      0.045,
    );
    const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.38, 1.22), glassMat);
    cabinGlass.position.set(0, 1.20, 0.14);
    const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.24, 0.08), chromeMat);
    grille.position.set(0, 0.62, -2.14);
    const ribbon = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 0.28), ribbonMat);
    ribbon.position.set(0, 1.48, -0.35);
    g.add(body, cabinGlass, grille, ribbon);
    for (const [wx, wz] of [[-0.86, -1.3], [0.86, -1.3], [-0.86, 1.3], [0.86, 1.3]]) {
      const w = makeWheel(0.35, 0.24);
      w.position.set(wx, 0.35, wz);
      g.add(w);
    }
    return g;
  }

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd6d3cd, roughness: 0.82 });
  const redMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0x660000,
    emissiveIntensity: 0.3,
    roughness: 0.55,
  });
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 0.95), concreteMat);
  baseBlock.position.y = 0.25;
  baseBlock.castShadow = true;
  const topWall = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.62, 0.55), concreteMat);
  topWall.position.y = 0.78;
  topWall.castShadow = true;
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 0.58), redMat);
  stripeL.position.set(-0.95, 0.82, 0);
  const stripeR = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.28, 0.58), redMat);
  stripeR.position.set(0.95, 0.82, 0);
  g.add(baseBlock, topWall, stripeL, stripeR);
  return g;
}

export function createSpareCarRing(): THREE.Mesh {
  const geo = new THREE.RingGeometry(2.3, 2.75, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.08;
  return mesh;
}

export function createCaptureZoneRing(): THREE.Mesh {
  const geo = new THREE.RingGeometry(2.1, 2.55, 28);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.09;
  mesh.visible = false;
  return mesh;
}

/**
 * Sculpted civilian/decoy sedan with crisp Malawi license plate on front & rear.
 */
export function createPlateSedan(
  textures: ProceduralTextureSet,
  plateText: string,
  paintHex: number,
): THREE.Group {
  const root = new THREE.Group();
  addContactShadow(root, textures.contactShadow, 2.6, 4.9, 0.58);

  const paintMat = new THREE.MeshStandardMaterial({
    color: paintHex,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.22,
    metalness: 0.28,
    envMapIntensity: 1.18,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.76 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x142430, roughness: 0.09, metalness: 0.78, envMapIntensity: 1.25 });

  const hull = extrudeSymmetricBody(
    [
      [-2.14, 0.34],
      [-2.18, 0.68],
      [-1.98, 0.84],
      [-0.86, 0.96],
      [-0.46, 1.46],
      [0.74, 1.46],
      [1.2, 0.96],
      [2.1, 0.92],
      [2.16, 0.68],
      [2.1, 0.34],
    ],
    1.88,
    paintMat,
    0.04,
  );
  const wind = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.5, 0.06), glassMat);
  wind.position.set(0, 1.2, -0.66);
  wind.rotation.x = 0.58;
  const rearW = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.06), glassMat);
  rearW.position.set(0, 1.2, 0.96);
  rearW.rotation.x = -0.65;
  const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.38, 1.15), glassMat);
  sideGlass.position.set(0, 1.2, 0.14);
  const fBump = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.2, 0.16), trimMat);
  fBump.position.set(0, 0.42, -2.16);
  root.add(hull, wind, rearW, sideGlass, fBump);

  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f6f2e4';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = '#14171a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = '#14171a';
  ctx.font = 'bold 74px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plateText, 256, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const plateMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x22221a,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.28), plateMat);
  rearPlate.position.set(0, 0.62, 2.2);
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.28), plateMat);
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, 0.56, -2.21);
  root.add(rearPlate, frontPlate);

  for (const [wx, wz] of [
    [-0.94, -1.35],
    [0.94, -1.35],
    [-0.94, 1.35],
    [0.94, 1.35],
  ]) {
    const w = makeWheel(0.37, 0.24);
    w.position.set(wx, 0.37, wz);
    root.add(w);
  }

  return root;
}

export function createSamDangerZoneMesh(): THREE.Group {
  const root = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const colMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1.0, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.2;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 72, 24, 1, true), colMat);
  col.position.y = 36;
  const airRing = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.04, 10, 32), ringMat);
  airRing.rotation.x = Math.PI / 2;
  airRing.position.y = 22;

  root.add(ring, col, airRing);
  root.visible = false;
  return root;
}

export function createCheckpointArchway(): THREE.Group {
  const root = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.5 });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.85,
  });
  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 6.2, 0.9), postMat);
  pillarL.position.set(-6.4, 3.1, 0);
  const pillarR = pillarL.clone();
  pillarR.position.x = 6.4;
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(13.8, 1.1, 1.0), glowMat);
  crossbar.position.set(0, 6.0, 0);
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.6, 26, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x34d399,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.position.set(0, 13, 0);
  root.add(pillarL, pillarR, crossbar, beaconBeam);
  root.visible = false;
  return root;
}

export function createGetawayBeacon(): THREE.Group {
  const root = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(2.6, 3.3, 30),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.14;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 1.3, 24, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.3,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beam.position.y = 12;
  root.add(ring, beam);
  root.visible = false;
  return root;
}

export function createCollectibleMesh(kind: CollectibleKind): THREE.Group {
  const root = new THREE.Group();
  const color = kind === 'postcard' ? 0xf59e0b : kind === 'cassette' ? 0x38bdf8 : 0x10b981;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.5,
  });
  const mesh =
    kind === 'postcard'
      ? new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.12), mat)
      : kind === 'cassette'
        ? new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.62, 0.22), mat)
        : new THREE.Mesh(new THREE.OctahedronGeometry(0.58, 0), mat);
  mesh.position.y = 1.25;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 22),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  root.add(mesh, ring);
  return root;
}

export function createSpikeStripMesh(): THREE.Group {
  const root = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(5.8, 0.08, 0.45),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x78350f, emissiveIntensity: 0.55, roughness: 0.4 }),
  );
  base.position.y = 0.04;
  root.add(base);
  const spikeGeo = new THREE.ConeGeometry(0.06, 0.22, 6);
  const spikeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.25 });
  for (let x = -2.5; x <= 2.5; x += 0.5) {
    const s = new THREE.Mesh(spikeGeo, spikeMat);
    s.position.set(x, 0.14, 0);
    root.add(s);
  }
  root.visible = false;
  return root;
}

export function createGhostCarMesh(): THREE.Group {
  const root = new THREE.Group();
  const ghostMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    wireframe: true,
    transparent: true,
    opacity: 0.48,
  });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.9, 4.35), ghostMat);
  hull.position.y = 0.72;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.52, 1.95), ghostMat);
  cabin.position.set(0, 1.32, 0.15);
  root.add(hull, cabin);
  root.visible = false;
  return root;
}

export function applyCarCosmetics(
  carRig: PlayerCarRig,
  livery: LiveryId,
  boostFx: BoostFxId,
  _plateStyle: PlateStyleId,
): void {
  const palette: Record<LiveryId, { body: number; emissive: number }> = {
    zero40_teal: { body: 0x0f766e, emissive: 0x042f2e },
    minibus_stripe: { body: 0xe2e8f0, emissive: 0x1e3a8a },
    rally_ochre: { body: 0xb45309, emissive: 0x451a03 },
    police_990: { body: 0xf8fafc, emissive: 0x172554 },
    directorate_stealth: { body: 0x1e293b, emissive: 0x0c4a6e },
  };
  const pal = palette[livery] || palette.zero40_teal;
  const bodyMat = carRig.bodyMesh.material as THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
  if (bodyMat && 'color' in bodyMat) {
    bodyMat.color.setHex(pal.body);
    if ('emissive' in bodyMat && bodyMat.emissive) {
      bodyMat.emissive.setHex(pal.emissive);
      bodyMat.emissiveIntensity = 0.08;
    }
  }

  const flameHex =
    boostFx === 'cyan_plasma' ? 0x22d3ee : boostFx === 'red_earth_sparks' ? 0xfb923c : 0xf59e0b;
  for (const flame of carRig.boostFlames) {
    const fm = flame.material as THREE.MeshBasicMaterial;
    if (fm && 'color' in fm) fm.color.setHex(flameHex);
  }
}

export function setHeroCarClearcoat(rig: PlayerCarRig, enabled: boolean): void {
  const cc = enabled ? 0.85 : 0;
  rig.root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      if (mat instanceof THREE.MeshPhysicalMaterial) {
        mat.clearcoat = cc;
      }
    }
  });
}

export function applyOutfitCosmetics(charRig: PlayerCharacterRig, outfit: OutfitId): void {
  const jacketHex =
    outfit === 'mercy_overalls' ? 0x1d4ed8 : outfit === 'chisamba_flight' ? 0x065f46 : 0xd97706;
  const baseOpts = charRig.root.userData.charBuildOpts as CharacterBuildOpts | undefined;
  if (!baseOpts) return;
  const updatedOpts: CharacterBuildOpts = {
    ...baseOpts,
    shirtHex: jacketHex,
    jacketHex,
  };
  swapSkinnedCharacterOutfit(charRig, updatedOpts);
}

/**
 * 2063 Futuristic Manual Electric Sedan with sleek wedge roofline & cyan LED light bars.
 */
export function createEvSedan(textures: ProceduralTextureSet, paintHex = 0x0f766e): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, 2.55, 4.95);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: paintHex,
    roughnessMap: textures.vehicleRoughness,
    roughness: 0.16,
    metalness: 0.48,
    clearcoat: 0.82,
    clearcoatRoughness: 0.1,
    envMapIntensity: 1.35,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1b2b,
    roughness: 0.06,
    metalness: 0.78,
    clearcoat: 0.9,
    envMapIntensity: 1.4,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.65 });
  const frontLedMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    map: textures.headlightOptic,
    emissive: 0x38bdf8,
    emissiveMap: textures.headlightOptic,
    emissiveIntensity: 1.9,
  });
  const rearLedMat = new THREE.MeshStandardMaterial({
    color: 0xff4d4d,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
  });

  const hull = extrudeSymmetricBody(
    [
      [-2.18, 0.34],
      [-2.24, 0.62],
      [-1.88, 0.82],
      [-0.78, 0.94],
      [-0.36, 1.38],
      [0.86, 1.38],
      [1.55, 1.04],
      [2.12, 0.94],
      [2.16, 0.4],
    ],
    1.9,
    bodyMat,
    0.04,
  );
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.52, 0.04), glassMat);
  windshield.position.set(0, 1.14, -0.58);
  windshield.rotation.x = 0.72;
  const sideGlassL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 1.48), glassMat);
  sideGlassL.position.set(-0.88, 1.14, 0.24);
  const sideGlassR = sideGlassL.clone();
  sideGlassR.position.x = 0.88;
  const rearGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.48, 0.04), glassMat);
  rearGlass.position.set(0, 1.18, 1.15);
  rearGlass.rotation.x = -0.92;
  const mirrorL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.09, 0.12), bodyMat);
  mirrorL.position.set(-0.98, 0.96, -0.46);
  const mirrorR = mirrorL.clone();
  mirrorR.position.x = 0.98;
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 0.07), honeycombGrilleMat);
  frontGrille.userData.sharedMat = true;
  frontGrille.position.set(0, 0.48, -2.2);
  const frontBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 0.08), frontLedMat);
  frontBar.position.set(0, 0.68, -2.23);
  const rearBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.07, 0.08), rearLedMat);
  rearBar.position.set(0, 0.78, 2.15);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.12, 0.24), trimMat);
  splitter.position.set(0, 0.32, -2.14);
  const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.14, 0.18), trimMat);
  rearDiffuser.position.set(0, 0.34, 2.12);
  const rearPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.18),
    new THREE.MeshStandardMaterial({ map: textures.platePlayer, roughness: 0.45 }),
  );
  rearPlate.position.set(0, 0.58, 2.18);
  g.add(hull, windshield, sideGlassL, sideGlassR, rearGlass, mirrorL, mirrorR, frontGrille, frontBar, rearBar, splitter, rearDiffuser, rearPlate);

  for (const [wx, wz] of [
    [-0.94, -1.36],
    [0.94, -1.36],
    [-0.94, 1.36],
    [0.94, 1.36],
  ]) {
    const w = makeWheel(0.38, 0.24);
    w.position.set(wx, 0.38, wz);
    g.add(w);
  }
  return g;
}

/**
 * 2063 Autonomous Self-Driving Transit Shuttle with panoramic glass & cyan LiDAR roof beacon.
 */
export function createAutonomousShuttle(textures: ProceduralTextureSet): THREE.Group {
  const g = new THREE.Group();
  addContactShadow(g, textures.contactShadow, 2.75, 5.6);

  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xf1f5f9,
    roughness: 0.2,
    metalness: 0.24,
    clearcoat: 0.72,
    envMapIntensity: 1.25,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.38 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e2a38,
    roughness: 0.06,
    metalness: 0.75,
    clearcoat: 0.88,
    envMapIntensity: 1.35,
  });
  const lidarMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x06b6d4,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const lower = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.78, 5.05), shellMat);
  lower.position.set(0, 0.68, 0);
  lower.castShadow = true;
  const tealBelt = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.18, 5.08), accentMat);
  tealBelt.position.set(0, 0.96, 0);
  const cabinGlass = new THREE.Mesh(new THREE.BoxGeometry(2.04, 1.02, 4.65), glassMat);
  cabinGlass.position.set(0, 1.56, 0);
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.2, 4.92), shellMat);
  roofCap.position.set(0, 2.16, 0);
  roofCap.castShadow = true;

  // Roof autonomous LiDAR dome + sensor pod + front/rear cyan status strips
  const sensorPod = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.65), accentMat);
  sensorPod.position.set(0, 2.34, -1.35);
  const lidarPuck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 16), lidarMat);
  lidarPuck.position.set(0, 2.48, -1.35);
  const beaconBar = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.1, 0.14), lidarMat);
  beaconBar.position.set(0, 2.36, -1.68);
  const rearBeacon = beaconBar.clone();
  rearBeacon.position.set(0, 2.16, 2.48);
  const frontPlateBar = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 0.06), lidarMat);
  frontPlateBar.position.set(0, 0.72, -2.54);
  g.add(lower, tealBelt, cabinGlass, roofCap, sensorPod, lidarPuck, beaconBar, rearBeacon, frontPlateBar);

  for (const [wx, wz] of [
    [-0.98, -1.62],
    [0.98, -1.62],
    [-0.98, 1.62],
    [0.98, 1.62],
  ]) {
    const w = makeWheel(0.38, 0.25);
    w.position.set(wx, 0.38, wz);
    g.add(w);
  }
  return g;
}

/**
 * Compact 6-wheel ground delivery/cargo robot for market courts & logistics depots.
 */
export function createCargoRobot(): THREE.Group {
  const g = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42, metalness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.8,
  });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.2, 1.04), trimMat);
  chassis.position.y = 0.2;
  const cargoBox = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.44, 0.88), hullMat);
  cargoBox.position.y = 0.52;
  cargoBox.castShadow = true;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 6), trimMat);
  mast.position.set(0, 0.88, -0.25);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), beaconMat);
  light.position.set(0, 1.06, -0.25);
  g.add(chassis, cargoBox, mast, light);

  const wheelGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.36, 0.36]) {
    for (const wz of [-0.36, 0, 0.36]) {
      const w = new THREE.Mesh(wheelGeo, trimMat);
      w.position.set(wx, 0.12, wz);
      g.add(w);
    }
  }
  return g;
}

/**
 * Overhead quad-rotor maintenance/delivery drone (clear of Chisamba runway airspace).
 */
export function createCityDrone(): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.6 });
  const podMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
  const rotorMat = new THREE.MeshBasicMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
  });
  const navMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x38bdf8,
    emissiveIntensity: 2.0,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.24, 0.85), frameMat);
  const cargoPod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.52), podMat);
  cargoPod.position.y = -0.22;
  const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 6), navMat);
  navLight.position.set(0, 0.14, -0.4);
  g.add(body, cargoPod, navLight);

  const armGeo = new THREE.BoxGeometry(1.5, 0.06, 0.08);
  const armA = new THREE.Mesh(armGeo, frameMat);
  armA.rotation.y = Math.PI / 4;
  const armB = new THREE.Mesh(armGeo, frameMat);
  armB.rotation.y = -Math.PI / 4;
  g.add(armA, armB);

  const discGeo = new THREE.CircleGeometry(0.32, 12);
  discGeo.rotateX(-Math.PI / 2);
  for (const [rx, rz] of [
    [-0.52, -0.52],
    [0.52, -0.52],
    [-0.52, 0.52],
    [0.52, 0.52],
  ]) {
    const disc = new THREE.Mesh(discGeo, rotorMat);
    disc.position.set(rx, 0.08, rz);
    g.add(disc);
  }
  return g;
}


