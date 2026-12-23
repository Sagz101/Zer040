import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type CharacterClipName =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sit'
  | 'enterExit'
  | 'talk'
  | 'handsUp'
  | 'arrest';

export type CharacterExpression = 'neutral' | 'determined' | 'alert' | 'smile';

export type PedestrianReactionKind =
  | 'none'
  | 'headTurn'
  | 'pauseWatch'
  | 'yieldSidewalk'
  | 'startled';

export type CharacterHairStyle = 'shortCrop' | 'braids' | 'afro' | 'headwrap' | 'cap' | 'beret';
export type CharacterOutfitKind = 'hero' | 'police' | 'directorate' | 'mercy' | 'chitenje' | 'school' | 'work' | 'casual';

export interface CharacterBuildOpts {
  skinHex: number;
  shirtHex: number;
  jacketHex: number;
  vestHex?: number;
  pantsHex: number;
  accentHex: number;
  capHex: number;
  badgeHex: number;
  hairHex?: number;
  chitenjeHex?: number;
  hairStyle?: CharacterHairStyle;
  outfitKind?: CharacterOutfitKind;
  hasBackpack?: boolean;
  hasShades?: boolean;
  reflectiveStripes?: boolean;
  emissiveAccent?: boolean;
  isHero?: boolean;
}

export interface PlayerCharacterRig {
  root: THREE.Group;
  hips: THREE.Bone;
  torso: THREE.Bone;
  headGroup: THREE.Bone;
  armLPivot: THREE.Bone;
  armRPivot: THREE.Bone;
  legLPivot: THREE.Bone;
  legRPivot: THREE.Bone;
  spineBone: THREE.Bone;
  forearmLBone: THREE.Bone;
  forearmRBone: THREE.Bone;
  calfLBone: THREE.Bone;
  calfRBone: THREE.Bone;
  skinnedMesh: THREE.SkinnedMesh;
  skeleton: THREE.Skeleton;
  mixer: THREE.AnimationMixer;
  actions: Record<CharacterClipName, THREE.AnimationAction>;
  activeClipName: CharacterClipName;
  forcedClip: CharacterClipName | null;
  lastPhase: number;
  expression: CharacterExpression;
  shadowDisc?: THREE.Mesh;
  expressionMeshes?: {
    browL: THREE.Mesh;
    browR: THREE.Mesh;
    mouth: THREE.Mesh;
    eyelidL?: THREE.Mesh;
    eyelidR?: THREE.Mesh;
  };
}

// Bone indices matching the shared 12-bone Skeleton
const BONE_HIPS = 0;
const BONE_SPINE = 1;
const BONE_CHEST = 2;
const BONE_HEAD = 3;
const BONE_ARM_L = 4;
const BONE_FOREARM_L = 5;
const BONE_ARM_R = 6;
const BONE_FOREARM_R = 7;
const BONE_THIGH_L = 8;
const BONE_CALF_L = 9;
const BONE_THIGH_R = 10;
const BONE_CALF_R = 11;

const BONE_NAMES = [
  'hips',
  'spine',
  'chest',
  'head',
  'armL',
  'forearmL',
  'armR',
  'forearmR',
  'thighL',
  'calfL',
  'thighR',
  'calfR',
] as const;

export const SHARED_SKINNED_CHAR_MAT = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  vertexColors: true,
  roughness: 0.68,
  metalness: 0.05,
});

SHARED_SKINNED_CHAR_MAT.customProgramCacheKey = () => 'char-pbr-realism-v2';
SHARED_SKINNED_CHAR_MAT.onBeforeCompile = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
attribute vec3 aCharMat;
varying vec3 vCharMat;
varying vec3 vCharObjPos;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
vCharMat = aCharMat;
vCharObjPos = position;`,
    );

  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      `#include <common>
varying vec3 vCharMat;
varying vec3 vCharObjPos;`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
if (vCharMat.z > 1.5) {
  // Authentic Malawian geometric Chitenje wax-print fabric motif with interlocking diamond & rosette pattern
  float cx = vCharObjPos.x * 28.0 + vCharObjPos.z * 15.0;
  float cy = vCharObjPos.y * 30.0;
  vec2 cell = fract(vec2(cx, cy)) - 0.5;
  float diamond = abs(cell.x) + abs(cell.y);
  float ring = smoothstep(0.30, 0.35, diamond) - smoothstep(0.45, 0.49, diamond);
  float innerRing = smoothstep(0.16, 0.19, diamond) - smoothstep(0.24, 0.27, diamond);
  float dotMask = smoothstep(0.14, 0.08, length(cell));
  vec3 goldHighlight = clamp(diffuseColor.rgb * 1.48 + vec3(0.24, 0.15, 0.03), 0.0, 1.0);
  vec3 deepIndigo = diffuseColor.rgb * 0.56;
  diffuseColor.rgb = mix(diffuseColor.rgb, deepIndigo, clamp(ring * 0.68 + innerRing * 0.4, 0.0, 0.85));
  diffuseColor.rgb = mix(diffuseColor.rgb, goldHighlight, dotMask * 0.78);
} else if (vCharMat.z > 0.5) {
  // Tailored woven twill/denim micro-weave + garment waist/shoulder seam ambient occlusion
  float weave = sin(vCharObjPos.x * 220.0 + vCharObjPos.z * 220.0) * sin(vCharObjPos.y * 220.0);
  float waistSeamAo = 1.0 - 0.08 * smoothstep(0.055, 0.0, abs(vCharObjPos.y - 0.94));
  float shoulderSeamAo = 1.0 - 0.05 * smoothstep(0.05, 0.0, abs(vCharObjPos.y - 1.38));
  diffuseColor.rgb *= (0.965 + weave * 0.035) * waistSeamAo * shoulderSeamAo;
} else if (vCharMat.x > 0.45 && vCharMat.x < 0.62) {
  // Subsurface scattering wrap glow + dermal micro-pore breakup
  float pores = sin(vCharObjPos.x * 410.0) * sin(vCharObjPos.y * 410.0) * sin(vCharObjPos.z * 410.0);
  float ndotv = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
  float sssRim = pow(1.0 - ndotv, 2.2);
  diffuseColor.rgb = diffuseColor.rgb * (0.985 + pores * 0.015) + vec3(0.036, 0.011, 0.005) * (0.28 + sssRim * 0.52);
} else if (vCharMat.x > 0.22 && vCharMat.x < 0.36) {
  // Pebble-grain leather micro-texture
  float grain = sin(vCharObjPos.x * 260.0 + vCharObjPos.z * 190.0) * cos(vCharObjPos.y * 260.0);
  diffuseColor.rgb *= (0.96 + grain * 0.045);
}`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `float roughnessFactor = clamp(vCharMat.x, 0.06, 0.96);
if (vCharMat.x > 0.45 && vCharMat.x < 0.62) {
  // Subtle skin T-zone & cheekbone specular sheen
  float tZone = smoothstep(0.16, 0.0, abs(vCharObjPos.x)) * smoothstep(1.48, 1.62, vCharObjPos.y);
  roughnessFactor = mix(roughnessFactor, 0.48, tZone * 0.42);
} else if (vCharMat.z > 1.5) {
  // Satin wax-print sheen
  roughnessFactor = 0.72;
}`,
    )
    .replace(
      '#include <metalnessmap_fragment>',
      `float metalnessFactor = clamp(vCharMat.y, 0.0, 0.96);`,
    );
};

function makeSculptedLathe(points: Array<[number, number]>, segments = 12): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

const SHARED_CHAR_SHADOW_GEO = new THREE.CircleGeometry(0.34, 16);
SHARED_CHAR_SHADOW_GEO.rotateX(-Math.PI / 2);
const SHARED_CHAR_SHADOW_MAT = new THREE.MeshBasicMaterial({
  color: 0x090b0f,
  transparent: true,
  opacity: 0.34,
  depthWrite: false,
});

const HERO_BROW_GEO = new THREE.CapsuleGeometry(0.0058, 0.038, 4, 8);
HERO_BROW_GEO.rotateZ(Math.PI / 2);
const HERO_MOUTH_GEO = new THREE.CapsuleGeometry(0.0068, 0.044, 4, 8);
HERO_MOUTH_GEO.rotateZ(Math.PI / 2);
const HERO_EYELID_GEO = new THREE.SphereGeometry(0.022, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);

// Material classification constants for aCharMat: [roughness, metalness, patternKind]
type CharMatKind = 'skin' | 'fabric' | 'chitenje' | 'leather' | 'metal' | 'gloss';
const CHAR_MAT_ATTR: Record<CharMatKind, [number, number, number]> = {
  skin: [0.60, 0.01, 0],
  fabric: [0.87, 0.03, 1],
  chitenje: [0.82, 0.03, 2],
  leather: [0.28, 0.12, 0],
  metal: [0.16, 0.88, 0],
  gloss: [0.08, 0.16, 0],
};

// Reusable high-definition sculpted anatomical geometries (shared across cached skinned builds)
const PRIM = {
  pelvis: makeSculptedLathe([[0.001, -0.092], [0.160, -0.075], [0.194, 0.0], [0.176, 0.08], [0.001, 0.092]], 16),
  belt: new THREE.CylinderGeometry(0.196, 0.196, 0.052, 18),
  buckle: new THREE.BoxGeometry(0.068, 0.048, 0.026),
  waist: makeSculptedLathe([[0.001, -0.115], [0.174, -0.10], [0.164, 0.0], [0.186, 0.10], [0.001, 0.115]], 16),
  chest: makeSculptedLathe([[0.001, -0.175], [0.176, -0.16], [0.212, -0.02], [0.226, 0.08], [0.186, 0.16], [0.001, 0.175]], 18),
  pectoral: new THREE.SphereGeometry(0.092, 12, 10),
  shoulders: new THREE.CapsuleGeometry(0.104, 0.305, 6, 14),
  collar: new THREE.CylinderGeometry(0.086, 0.116, 0.074, 16),
  jacketHem: new THREE.CylinderGeometry(0.204, 0.214, 0.042, 18),
  chestStripe: new THREE.CylinderGeometry(0.218, 0.201, 0.072, 18),
  chestBadge: new THREE.CylinderGeometry(0.034, 0.034, 0.022, 12),
  lapel: new THREE.CapsuleGeometry(0.024, 0.165, 4, 8),
  pocket: new THREE.BoxGeometry(0.09, 0.096, 0.024),
  pocketFlap: new THREE.BoxGeometry(0.096, 0.028, 0.03),
  buttonStud: new THREE.CylinderGeometry(0.011, 0.011, 0.016, 8),
  chitenjeSkirt: makeSculptedLathe([[0.001, -0.28], [0.244, -0.26], [0.226, 0.0], [0.198, 0.26], [0.001, 0.28]], 20),
  chitenjeBand: new THREE.CylinderGeometry(0.214, 0.226, 0.11, 20),
  sash: new THREE.CapsuleGeometry(0.068, 0.32, 5, 10),
  pack: new THREE.CapsuleGeometry(0.136, 0.22, 6, 12),
  packPocket: new THREE.BoxGeometry(0.18, 0.12, 0.065),
  strap: new THREE.CapsuleGeometry(0.018, 0.34, 4, 8),
  radio: new THREE.BoxGeometry(0.048, 0.115, 0.042),
  antenna: new THREE.CylinderGeometry(0.005, 0.008, 0.13, 8),
  neck: makeSculptedLathe([[0.001, -0.065], [0.078, -0.055], [0.062, 0.01], [0.064, 0.058], [0.001, 0.064]], 14),
  cranium: new THREE.SphereGeometry(0.128, 18, 16),
  jaw: makeSculptedLathe([[0.001, -0.052], [0.050, -0.044], [0.088, 0.0], [0.102, 0.044], [0.001, 0.052]], 16),
  cheekbone: new THREE.SphereGeometry(0.032, 10, 8),
  noseBridge: new THREE.CapsuleGeometry(0.010, 0.034, 4, 8),
  nose: new THREE.SphereGeometry(0.015, 10, 8),
  eyelidRim: new THREE.CapsuleGeometry(0.0042, 0.026, 3, 6),
  sclera: new THREE.SphereGeometry(0.014, 12, 12),
  eye: new THREE.SphereGeometry(0.0098, 12, 12),
  iris: new THREE.SphereGeometry(0.0068, 12, 12),
  pupil: new THREE.SphereGeometry(0.0040, 10, 10),
  eyeGlint: new THREE.SphereGeometry(0.0020, 8, 8),
  nostril: new THREE.SphereGeometry(0.0038, 8, 8),
  lip: new THREE.CapsuleGeometry(0.0062, 0.035, 4, 8),
  brow: new THREE.CapsuleGeometry(0.0068, 0.036, 4, 8),
  ear: new THREE.SphereGeometry(0.027, 10, 10),
  earInner: new THREE.SphereGeometry(0.016, 8, 8),
  hairCap: new THREE.SphereGeometry(0.150, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
  hairFade: new THREE.CylinderGeometry(0.145, 0.138, 0.042, 18),
  afro: new THREE.SphereGeometry(0.184, 18, 16),
  afroLobe: new THREE.SphereGeometry(0.075, 10, 8),
  braidRow: new THREE.CapsuleGeometry(0.020, 0.155, 5, 8),
  braidBead: new THREE.CylinderGeometry(0.012, 0.012, 0.018, 8),
  headwrapCrown: makeSculptedLathe([[0.001, -0.07], [0.152, -0.06], [0.168, 0.0], [0.148, 0.06], [0.001, 0.072]], 18),
  headwrapFold: new THREE.TorusGeometry(0.146, 0.022, 6, 18),
  headwrapKnot: new THREE.SphereGeometry(0.066, 12, 10),
  capCrown: makeSculptedLathe([[0.001, -0.05], [0.144, -0.045], [0.150, 0.02], [0.115, 0.055], [0.001, 0.065]], 18),
  capBand: new THREE.CylinderGeometry(0.145, 0.145, 0.034, 18),
  capBadge: new THREE.CylinderGeometry(0.024, 0.024, 0.018, 12),
  beretCrown: makeSculptedLathe([[0.001, -0.028], [0.154, -0.02], [0.174, 0.014], [0.148, 0.044], [0.001, 0.05]], 18),
  beretBand: new THREE.CylinderGeometry(0.144, 0.144, 0.026, 18),
  beretBadge: new THREE.CylinderGeometry(0.020, 0.020, 0.016, 12),
  vestReflectBand: new THREE.CylinderGeometry(0.220, 0.207, 0.034, 18),
  vestReflectShoulder: new THREE.CapsuleGeometry(0.016, 0.20, 4, 8),
  visor: new THREE.CylinderGeometry(0.148, 0.152, 0.018, 16, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
  shadesLens: new THREE.CapsuleGeometry(0.022, 0.056, 5, 10),
  shadesRim: new THREE.TorusGeometry(0.027, 0.0036, 6, 14),
  shadesBridge: new THREE.CylinderGeometry(0.006, 0.006, 0.045, 8),
  upperArm: makeSculptedLathe([[0.001, -0.14], [0.048, -0.13], [0.064, 0.01], [0.068, 0.10], [0.001, 0.14]], 14),
  cuff: new THREE.CylinderGeometry(0.055, 0.051, 0.042, 14),
  forearm: makeSculptedLathe([[0.001, -0.13], [0.036, -0.12], [0.051, 0.03], [0.053, 0.10], [0.001, 0.13]], 14),
  watchBand: new THREE.CylinderGeometry(0.042, 0.042, 0.022, 12),
  watchDial: new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12),
  hand: new THREE.CapsuleGeometry(0.034, 0.042, 5, 10),
  thumb: new THREE.CapsuleGeometry(0.011, 0.028, 4, 6),
  fingers: new THREE.BoxGeometry(0.054, 0.048, 0.024),
  thigh: makeSculptedLathe([[0.001, -0.19], [0.068, -0.17], [0.089, 0.02], [0.095, 0.14], [0.001, 0.19]], 14),
  calf: makeSculptedLathe([[0.001, -0.18], [0.045, -0.16], [0.069, 0.04], [0.066, 0.14], [0.001, 0.18]], 14),
  bootShaft: makeSculptedLathe([[0.001, -0.07], [0.069, -0.065], [0.062, 0.02], [0.064, 0.07], [0.001, 0.075]], 14),
  bootUpper: new THREE.CapsuleGeometry(0.058, 0.105, 5, 10),
  bootMidsole: new THREE.CapsuleGeometry(0.062, 0.112, 5, 10),
  bootSole: new THREE.CapsuleGeometry(0.064, 0.116, 5, 10),
  shoeTongue: new THREE.BoxGeometry(0.052, 0.055, 0.022),
};

interface SkinnedPartSpec {
  geo: THREE.BufferGeometry;
  colorHex: number;
  matKind?: CharMatKind;
  pos?: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
  boneA: number;
  weightA: number;
  boneB?: number;
  weightB?: number;
}

const CHAR_SKINNED_GEO_CACHE = new Map<string, THREE.BufferGeometry>();

const _partColor = new THREE.Color();
const _partMat = new THREE.Matrix4();
const _partPos = new THREE.Vector3();
const _partEuler = new THREE.Euler();
const _partQuat = new THREE.Quaternion();
const _partScale = new THREE.Vector3();

function buildSkinnedCharGeometry(opts: CharacterBuildOpts): THREE.BufferGeometry {
  const vestHex = opts.vestHex ?? opts.jacketHex;
  const hairHex = opts.hairHex ?? 0x161311;
  const hairStyle: CharacterHairStyle = opts.hairStyle ?? (opts.isHero ? 'cap' : 'shortCrop');
  const outfitKind: CharacterOutfitKind = opts.outfitKind ?? (opts.isHero ? 'hero' : 'casual');
  const chitenjeHex = opts.chitenjeHex ?? opts.accentHex;
  const bootHex = 0x111518;
  const visorHex = 0x0b121c;
  const eyeHex = 0x181412;

  const cacheKey = [
    opts.skinHex,
    opts.shirtHex,
    opts.jacketHex,
    vestHex,
    opts.pantsHex,
    opts.accentHex,
    opts.capHex,
    opts.badgeHex,
    hairHex,
    chitenjeHex,
    hairStyle,
    outfitKind,
    opts.hasBackpack ? 1 : 0,
    opts.hasShades ? 1 : 0,
    opts.reflectiveStripes ? 1 : 0,
    opts.isHero ? 1 : 0,
  ].join('|');

  const cached = CHAR_SKINNED_GEO_CACHE.get(cacheKey);
  if (cached) return cached;

  // Bind-pose world coordinates match bone world positions:
  // hips(0,0.86,0), spine(0,1.0,0), chest(0,1.22,0), head(0,1.54,0)
  // armL(-0.28,1.36,0), forearmL(-0.28,1.10,0)
  // armR(0.28,1.36,0), forearmR(0.28,1.10,0)
  // thighL(-0.125,0.86,0), calfL(-0.125,0.48,0)
  // thighR(0.125,0.86,0), calfR(0.125,0.48,0)
  const parts: SkinnedPartSpec[] = [];

  // Pelvis & Belt
  parts.push(
    { geo: PRIM.pelvis, colorHex: opts.pantsHex, matKind: 'fabric', pos: [0, 0.88, 0], scale: [1.18, 1, 0.74], boneA: BONE_HIPS, weightA: 0.85, boneB: BONE_SPINE, weightB: 0.15 },
    { geo: PRIM.belt, colorHex: bootHex, matKind: 'leather', pos: [0, 0.94, 0], scale: [1.22, 1, 0.78], boneA: BONE_HIPS, weightA: 0.65, boneB: BONE_SPINE, weightB: 0.35 },
    { geo: PRIM.buckle, colorHex: opts.badgeHex, matKind: 'metal', pos: [0, 0.94, -0.156], boneA: BONE_HIPS, weightA: 0.65, boneB: BONE_SPINE, weightB: 0.35 },
  );

  // Waist & Upper Torso (with sculpted pectorals & collar tailoring)
  parts.push(
    { geo: PRIM.waist, colorHex: vestHex, matKind: 'fabric', pos: [0, 1.07, 0], scale: [1.14, 1, 0.72], boneA: BONE_SPINE, weightA: 0.75, boneB: BONE_CHEST, weightB: 0.25 },
    { geo: PRIM.chest, colorHex: vestHex, matKind: 'fabric', pos: [0, 1.24, 0], scale: [1.18, 1, 0.74], boneA: BONE_CHEST, weightA: 0.85, boneB: BONE_SPINE, weightB: 0.15 },
    { geo: PRIM.pectoral, colorHex: vestHex, matKind: 'fabric', pos: [-0.088, 1.27, -0.105], scale: [1.05, 0.86, 0.56], boneA: BONE_CHEST, weightA: 0.92, boneB: BONE_SPINE, weightB: 0.08 },
    { geo: PRIM.pectoral, colorHex: vestHex, matKind: 'fabric', pos: [0.088, 1.27, -0.105], scale: [1.05, 0.86, 0.56], boneA: BONE_CHEST, weightA: 0.92, boneB: BONE_SPINE, weightB: 0.08 },
    { geo: PRIM.shoulders, colorHex: opts.jacketHex, matKind: 'fabric', pos: [0, 1.36, 0], rot: [0, 0, Math.PI / 2], scale: [0.92, 1, 0.85], boneA: BONE_CHEST, weightA: 1 },
    { geo: PRIM.collar, colorHex: opts.shirtHex, matKind: 'fabric', pos: [0, 1.42, 0], boneA: BONE_CHEST, weightA: 0.85, boneB: BONE_HEAD, weightB: 0.15 },
  );

  if (outfitKind === 'hero' || outfitKind === 'police' || outfitKind === 'directorate' || outfitKind === 'mercy') {
    const isMercyPrint = outfitKind === 'mercy';
    parts.push(
      { geo: PRIM.jacketHem, colorHex: opts.jacketHex, matKind: 'fabric', pos: [0, 0.99, 0], scale: [1.15, 1, 0.74], boneA: BONE_SPINE, weightA: 0.75, boneB: BONE_HIPS, weightB: 0.25 },
      { geo: PRIM.chestStripe, colorHex: opts.accentHex, matKind: isMercyPrint ? 'chitenje' : 'fabric', pos: [0, 1.23, 0], scale: [1.2, 1, 0.76], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.chestBadge, colorHex: opts.badgeHex, matKind: 'metal', pos: [0.11, 1.3, -0.158], rot: [Math.PI / 2, 0, 0], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.lapel, colorHex: opts.accentHex, matKind: isMercyPrint ? 'chitenje' : 'fabric', pos: [-0.075, 1.31, -0.150], rot: [0, 0, 0.22], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.lapel, colorHex: opts.accentHex, matKind: isMercyPrint ? 'chitenje' : 'fabric', pos: [0.075, 1.31, -0.150], rot: [0, 0, -0.22], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.pocket, colorHex: opts.jacketHex, matKind: 'fabric', pos: [-0.11, 1.13, -0.145], boneA: BONE_SPINE, weightA: 0.5, boneB: BONE_CHEST, weightB: 0.5 },
      { geo: PRIM.pocket, colorHex: opts.jacketHex, matKind: 'fabric', pos: [0.11, 1.13, -0.145], boneA: BONE_SPINE, weightA: 0.5, boneB: BONE_CHEST, weightB: 0.5 },
      { geo: PRIM.pocketFlap, colorHex: opts.accentHex, matKind: isMercyPrint ? 'chitenje' : 'fabric', pos: [-0.11, 1.178, -0.148], boneA: BONE_SPINE, weightA: 0.5, boneB: BONE_CHEST, weightB: 0.5 },
      { geo: PRIM.pocketFlap, colorHex: opts.accentHex, matKind: isMercyPrint ? 'chitenje' : 'fabric', pos: [0.11, 1.178, -0.148], boneA: BONE_SPINE, weightA: 0.5, boneB: BONE_CHEST, weightB: 0.5 },
      { geo: PRIM.buttonStud, colorHex: opts.badgeHex, matKind: 'metal', pos: [0, 1.24, -0.166], rot: [Math.PI / 2, 0, 0], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.buttonStud, colorHex: opts.badgeHex, matKind: 'metal', pos: [0, 1.14, -0.158], rot: [Math.PI / 2, 0, 0], boneA: BONE_SPINE, weightA: 0.7, boneB: BONE_CHEST, weightB: 0.3 },
    );
  } else if (outfitKind === 'chitenje') {
    parts.push(
      { geo: PRIM.chitenjeSkirt, colorHex: chitenjeHex, matKind: 'chitenje', pos: [0, 0.65, 0], scale: [1.14, 1, 0.88], boneA: BONE_HIPS, weightA: 0.7, boneB: BONE_THIGH_L, weightB: 0.15 },
      { geo: PRIM.chitenjeBand, colorHex: opts.accentHex, matKind: 'chitenje', pos: [0, 0.88, 0], scale: [1.16, 1, 0.86], boneA: BONE_HIPS, weightA: 0.85, boneB: BONE_SPINE, weightB: 0.15 },
      { geo: PRIM.sash, colorHex: chitenjeHex, matKind: 'chitenje', pos: [0.11, 1.23, 0], rot: [0, 0, -0.35], boneA: BONE_CHEST, weightA: 0.8, boneB: BONE_SPINE, weightB: 0.2 },
    );
  } else if (outfitKind === 'school' || outfitKind === 'work') {
    parts.push(
      { geo: PRIM.chestStripe, colorHex: opts.accentHex, matKind: 'fabric', pos: [0, 1.24, 0], scale: [1.2, 1, 0.76], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.pocket, colorHex: opts.shirtHex, matKind: 'fabric', pos: [0.1, 1.27, -0.15], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.pocketFlap, colorHex: opts.accentHex, matKind: 'fabric', pos: [0.1, 1.318, -0.152], boneA: BONE_CHEST, weightA: 1 },
    );
  }

  if (opts.reflectiveStripes || outfitKind === 'work') {
    const silverReflectHex = 0xf1f5f9;
    parts.push(
      { geo: PRIM.vestReflectBand, colorHex: silverReflectHex, matKind: 'gloss', pos: [0, 1.13, 0], scale: [1.15, 1, 0.74], boneA: BONE_SPINE, weightA: 0.7, boneB: BONE_CHEST, weightB: 0.3 },
      { geo: PRIM.vestReflectBand, colorHex: silverReflectHex, matKind: 'gloss', pos: [0, 1.27, 0], scale: [1.18, 1, 0.76], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.vestReflectShoulder, colorHex: silverReflectHex, matKind: 'gloss', pos: [-0.1, 1.31, -0.135], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.vestReflectShoulder, colorHex: silverReflectHex, matKind: 'gloss', pos: [0.1, 1.31, -0.135], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.vestReflectShoulder, colorHex: silverReflectHex, matKind: 'gloss', pos: [-0.1, 1.31, 0.135], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.vestReflectShoulder, colorHex: silverReflectHex, matKind: 'gloss', pos: [0.1, 1.31, 0.135], boneA: BONE_CHEST, weightA: 1 },
    );
  }

  if (opts.hasBackpack) {
    parts.push(
      { geo: PRIM.pack, colorHex: 0x4b321e, matKind: 'leather', pos: [0, 1.2, 0.18], scale: [1.1, 1, 0.65], boneA: BONE_CHEST, weightA: 0.75, boneB: BONE_SPINE, weightB: 0.25 },
      { geo: PRIM.packPocket, colorHex: 0x2d1e12, matKind: 'leather', pos: [0, 1.13, 0.255], boneA: BONE_CHEST, weightA: 0.75, boneB: BONE_SPINE, weightB: 0.25 },
      { geo: PRIM.strap, colorHex: bootHex, matKind: 'leather', pos: [-0.12, 1.22, -0.02], boneA: BONE_CHEST, weightA: 0.8, boneB: BONE_SPINE, weightB: 0.2 },
      { geo: PRIM.strap, colorHex: bootHex, matKind: 'leather', pos: [0.12, 1.22, -0.02], boneA: BONE_CHEST, weightA: 0.8, boneB: BONE_SPINE, weightB: 0.2 },
    );
  } else if (opts.isHero) {
    parts.push(
      { geo: PRIM.radio, colorHex: bootHex, matKind: 'leather', pos: [-0.18, 1.35, -0.11], boneA: BONE_CHEST, weightA: 1 },
      { geo: PRIM.antenna, colorHex: opts.badgeHex, matKind: 'metal', pos: [-0.18, 1.45, -0.11], boneA: BONE_CHEST, weightA: 1 },
    );
  }

  // Head & Sculpted Facial Anatomy (cheekbones, nasal bridge, upper eyelid creases, concha ears)
  parts.push(
    { geo: PRIM.neck, colorHex: opts.skinHex, matKind: 'skin', pos: [0, 1.47, 0], boneA: BONE_HEAD, weightA: 0.55, boneB: BONE_CHEST, weightB: 0.45 },
    { geo: PRIM.cranium, colorHex: opts.skinHex, matKind: 'skin', pos: [0, 1.56, 0], scale: [0.89, 1.04, 0.96], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.jaw, colorHex: opts.skinHex, matKind: 'skin', pos: [0, 1.505, -0.018], scale: [0.88, 0.98, 0.94], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.cheekbone, colorHex: opts.skinHex, matKind: 'skin', pos: [-0.064, 1.542, -0.094], scale: [1.0, 0.85, 0.82], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.cheekbone, colorHex: opts.skinHex, matKind: 'skin', pos: [0.064, 1.542, -0.094], scale: [1.0, 0.85, 0.82], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.noseBridge, colorHex: opts.skinHex, matKind: 'skin', pos: [0, 1.562, -0.119], rot: [-0.22, 0, 0], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.nose, colorHex: opts.skinHex, matKind: 'skin', pos: [0, 1.542, -0.129], scale: [1.05, 0.78, 0.88], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.ear, colorHex: opts.skinHex, matKind: 'skin', pos: [-0.114, 1.558, 0.004], scale: [0.52, 0.94, 0.76], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.ear, colorHex: opts.skinHex, matKind: 'skin', pos: [0.114, 1.558, 0.004], scale: [0.52, 0.94, 0.76], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.earInner, colorHex: 0x3b2218, matKind: 'skin', pos: [-0.117, 1.557, 0.0], scale: [0.32, 0.78, 0.6], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.earInner, colorHex: 0x3b2218, matKind: 'skin', pos: [0.117, 1.557, 0.0], scale: [0.32, 0.78, 0.6], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eyelidRim, colorHex: opts.skinHex, matKind: 'skin', pos: [-0.042, 1.58, -0.114], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eyelidRim, colorHex: opts.skinHex, matKind: 'skin', pos: [0.042, 1.58, -0.114], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.sclera, colorHex: 0xedeae2, matKind: 'gloss', pos: [-0.042, 1.57, -0.110], scale: [1.18, 0.68, 0.45], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.sclera, colorHex: 0xedeae2, matKind: 'gloss', pos: [0.042, 1.57, -0.110], scale: [1.18, 0.68, 0.45], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eye, colorHex: eyeHex, matKind: 'gloss', pos: [-0.042, 1.57, -0.114], scale: [1.0, 0.88, 0.55], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eye, colorHex: eyeHex, matKind: 'gloss', pos: [0.042, 1.57, -0.114], scale: [1.0, 0.88, 0.55], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.iris, colorHex: 0x452b19, matKind: 'gloss', pos: [-0.042, 1.57, -0.118], scale: [0.9, 0.9, 0.5], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.iris, colorHex: 0x452b19, matKind: 'gloss', pos: [0.042, 1.57, -0.118], scale: [0.9, 0.9, 0.5], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.pupil, colorHex: 0x100d0b, matKind: 'gloss', pos: [-0.042, 1.57, -0.121], scale: [1.0, 1.0, 0.55], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.pupil, colorHex: 0x100d0b, matKind: 'gloss', pos: [0.042, 1.57, -0.121], scale: [1.0, 1.0, 0.55], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eyeGlint, colorHex: 0xfff8e8, matKind: 'gloss', pos: [-0.044, 1.573, -0.123], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.eyeGlint, colorHex: 0xfff8e8, matKind: 'gloss', pos: [0.040, 1.573, -0.123], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.nostril, colorHex: 0x3b2218, matKind: 'skin', pos: [-0.011, 1.539, -0.133], boneA: BONE_HEAD, weightA: 1 },
    { geo: PRIM.nostril, colorHex: 0x3b2218, matKind: 'skin', pos: [0.011, 1.539, -0.133], boneA: BONE_HEAD, weightA: 1 },
  );
  if (!opts.isHero) {
    parts.push({
      geo: PRIM.lip,
      colorHex: 0x6f3e34,
      matKind: 'skin',
      pos: [0, 1.498, -0.114],
      rot: [0, 0, Math.PI / 2],
      boneA: BONE_HEAD,
      weightA: 1,
    });
    parts.push(
      { geo: PRIM.brow, colorHex: hairHex, matKind: 'fabric', pos: [-0.042, 1.592, -0.114], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.brow, colorHex: hairHex, matKind: 'fabric', pos: [0.042, 1.592, -0.114], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
    );
  }

  // Hair / Headwear diversity
  if (hairStyle === 'cap') {
    parts.push(
      { geo: PRIM.capCrown, colorHex: opts.capHex, matKind: 'fabric', pos: [0, 1.65, 0], scale: [0.95, 1, 1.05], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.capBand, colorHex: opts.accentHex, matKind: 'fabric', pos: [0, 1.6, 0], scale: [0.96, 1, 1.06], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.capBadge, colorHex: opts.badgeHex, matKind: 'metal', pos: [0, 1.64, -0.15], rot: [Math.PI / 2, 0, 0], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.visor, colorHex: visorHex, matKind: 'gloss', pos: [0, 1.588, -0.07], rot: [0.14, Math.PI, 0], boneA: BONE_HEAD, weightA: 1 },
    );
  } else if (hairStyle === 'beret') {
    parts.push(
      { geo: PRIM.beretBand, colorHex: 0x0b1220, matKind: 'leather', pos: [0, 1.616, 0.005], scale: [0.96, 1, 1.05], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.beretCrown, colorHex: opts.capHex, matKind: 'fabric', pos: [0.022, 1.654, 0.006], rot: [0.08, 0, -0.22], scale: [1.02, 1, 1.06], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.beretBadge, colorHex: opts.badgeHex, matKind: 'metal', pos: [-0.048, 1.646, -0.145], rot: [Math.PI / 2, 0, 0], boneA: BONE_HEAD, weightA: 1 },
    );
  } else if (hairStyle === 'headwrap') {
    parts.push(
      { geo: PRIM.headwrapCrown, colorHex: opts.capHex, matKind: 'chitenje', pos: [0, 1.64, 0.01], scale: [0.97, 1, 1.04], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.headwrapFold, colorHex: chitenjeHex, matKind: 'chitenje', pos: [0, 1.62, 0.005], rot: [Math.PI / 2 + 0.14, 0.1, 0], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.capBand, colorHex: chitenjeHex, matKind: 'chitenje', pos: [0, 1.6, 0], scale: [1.0, 1, 1.07], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.headwrapKnot, colorHex: opts.capHex, matKind: 'chitenje', pos: [0.06, 1.69, -0.06], boneA: BONE_HEAD, weightA: 1 },
    );
  } else if (hairStyle === 'afro') {
    parts.push(
      { geo: PRIM.afro, colorHex: hairHex, matKind: 'fabric', pos: [0, 1.62, 0.02], scale: [1.0, 0.96, 1.04], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.afroLobe, colorHex: hairHex, matKind: 'fabric', pos: [-0.11, 1.65, -0.04], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.afroLobe, colorHex: hairHex, matKind: 'fabric', pos: [0.11, 1.65, -0.04], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.afroLobe, colorHex: hairHex, matKind: 'fabric', pos: [0, 1.70, 0.06], boneA: BONE_HEAD, weightA: 1 },
    );
  } else if (hairStyle === 'braids') {
    parts.push(
      { geo: PRIM.hairCap, colorHex: hairHex, matKind: 'fabric', pos: [0, 1.58, 0.01], scale: [0.96, 1.02, 1.02], boneA: BONE_HEAD, weightA: 1 },
    );
    for (let i = -2; i <= 2; i++) {
      parts.push({
        geo: PRIM.braidRow,
        colorHex: hairHex,
        matKind: 'fabric',
        pos: [i * 0.045, 1.52, 0.135 - Math.abs(i) * 0.02],
        rot: [0.18, 0, i * 0.06],
        boneA: BONE_HEAD,
        weightA: 0.85,
        boneB: BONE_CHEST,
        weightB: 0.15,
      });
      if (i % 2 === 0) {
        parts.push({
          geo: PRIM.braidBead,
          colorHex: opts.badgeHex,
          matKind: 'metal',
          pos: [i * 0.048, 1.44, 0.148 - Math.abs(i) * 0.02],
          boneA: BONE_HEAD,
          weightA: 0.85,
          boneB: BONE_CHEST,
          weightB: 0.15,
        });
      }
    }
  } else {
    parts.push(
      { geo: PRIM.hairCap, colorHex: hairHex, matKind: 'fabric', pos: [0, 1.58, 0.005], scale: [0.95, 1.02, 1.02], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.hairFade, colorHex: hairHex, matKind: 'fabric', pos: [0, 1.59, 0.015], scale: [0.92, 1, 0.99], boneA: BONE_HEAD, weightA: 1 },
    );
  }

  if (opts.hasShades) {
    parts.push(
      { geo: PRIM.shadesLens, colorHex: visorHex, matKind: 'gloss', pos: [-0.056, 1.570, -0.140], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.shadesLens, colorHex: visorHex, matKind: 'gloss', pos: [0.056, 1.570, -0.140], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.shadesRim, colorHex: 0xcbd5e1, matKind: 'metal', pos: [-0.054, 1.570, -0.144], scale: [1.3, 0.92, 0.7], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.shadesRim, colorHex: 0xcbd5e1, matKind: 'metal', pos: [0.054, 1.570, -0.144], scale: [1.3, 0.92, 0.7], boneA: BONE_HEAD, weightA: 1 },
      { geo: PRIM.shadesBridge, colorHex: 0x94a3b8, matKind: 'metal', pos: [0, 1.572, -0.145], rot: [0, 0, Math.PI / 2], boneA: BONE_HEAD, weightA: 1 },
    );
  }

  // Left & Right Arms (articulated shoulder -> elbow -> forearm -> wristwatch -> palm/thumb/fingers)
  const handHex = opts.hasBackpack ? bootHex : opts.skinHex;
  const handMatKind: CharMatKind = opts.hasBackpack ? 'leather' : 'skin';
  const sleeveHex = outfitKind === 'chitenje' ? opts.shirtHex : opts.jacketHex;
  const forearmHex = outfitKind === 'work' || outfitKind === 'chitenje' || outfitKind === 'casual' ? opts.skinHex : opts.shirtHex;
  const forearmMatKind: CharMatKind = outfitKind === 'work' || outfitKind === 'chitenje' || outfitKind === 'casual' ? 'skin' : 'fabric';

  for (const side of ['L', 'R'] as const) {
    const sx = side === 'L' ? -0.28 : 0.28;
    const boneUpper = side === 'L' ? BONE_ARM_L : BONE_ARM_R;
    const boneFore = side === 'L' ? BONE_FOREARM_L : BONE_FOREARM_R;
    parts.push(
      { geo: PRIM.upperArm, colorHex: sleeveHex, matKind: 'fabric', pos: [sx, 1.24, 0], boneA: boneUpper, weightA: 0.88, boneB: BONE_CHEST, weightB: 0.12 },
      { geo: PRIM.cuff, colorHex: opts.accentHex, matKind: 'fabric', pos: [sx, 1.12, -0.01], boneA: boneUpper, weightA: 0.5, boneB: boneFore, weightB: 0.5 },
      { geo: PRIM.forearm, colorHex: forearmHex, matKind: forearmMatKind, pos: [sx, 1.02, -0.02], boneA: boneFore, weightA: 0.9, boneB: boneUpper, weightB: 0.1 },
      { geo: PRIM.hand, colorHex: handHex, matKind: handMatKind, pos: [sx, 0.885, -0.024], scale: [0.82, 0.92, 0.82], boneA: boneFore, weightA: 1 },
      { geo: PRIM.fingers, colorHex: handHex, matKind: handMatKind, pos: [sx, 0.838, -0.028], boneA: boneFore, weightA: 1 },
      { geo: PRIM.thumb, colorHex: handHex, matKind: handMatKind, pos: [sx + (side === 'L' ? 0.024 : -0.024), 0.875, -0.05], rot: [0.32, 0, side === 'L' ? -0.45 : 0.45], boneA: boneFore, weightA: 1 },
    );
    if (side === 'L' && (opts.isHero || outfitKind === 'work')) {
      parts.push(
        { geo: PRIM.watchBand, colorHex: bootHex, matKind: 'leather', pos: [sx, 0.935, -0.022], boneA: boneFore, weightA: 1 },
        { geo: PRIM.watchDial, colorHex: opts.badgeHex, matKind: 'metal', pos: [sx - 0.036, 0.935, -0.026], rot: [0, 0, Math.PI / 2], boneA: boneFore, weightA: 1 },
      );
    }
  }

  // Left & Right Legs (articulated hip -> thigh -> knee -> calf -> multi-layered midsole/upper/sole footwear)
  const midsoleHex = outfitKind === 'casual' || outfitKind === 'hero' ? 0xe2e8f0 : 0x1e293b;
  for (const side of ['L', 'R'] as const) {
    const sx = side === 'L' ? -0.125 : 0.125;
    const boneThigh = side === 'L' ? BONE_THIGH_L : BONE_THIGH_R;
    const boneCalf = side === 'L' ? BONE_CALF_L : BONE_CALF_R;
    parts.push(
      { geo: PRIM.thigh, colorHex: opts.pantsHex, matKind: 'fabric', pos: [sx, 0.66, 0], boneA: boneThigh, weightA: 0.9, boneB: BONE_HIPS, weightB: 0.1 },
      { geo: PRIM.calf, colorHex: opts.pantsHex, matKind: 'fabric', pos: [sx, 0.34, 0], boneA: boneCalf, weightA: 0.88, boneB: boneThigh, weightB: 0.12 },
      { geo: PRIM.bootShaft, colorHex: bootHex, matKind: 'leather', pos: [sx, 0.15, 0], boneA: boneCalf, weightA: 1 },
      { geo: PRIM.bootUpper, colorHex: bootHex, matKind: 'leather', pos: [sx, 0.088, -0.038], rot: [Math.PI / 2, 0, 0], scale: [1.02, 1, 0.68], boneA: boneCalf, weightA: 1 },
      { geo: PRIM.bootMidsole, colorHex: midsoleHex, matKind: 'gloss', pos: [sx, 0.056, -0.04], rot: [Math.PI / 2, 0, 0], scale: [1.06, 1.02, 0.34], boneA: boneCalf, weightA: 1 },
      { geo: PRIM.bootSole, colorHex: 0x090b0f, matKind: 'fabric', pos: [sx, 0.036, -0.04], rot: [Math.PI / 2, 0, 0], scale: [1.08, 1.04, 0.28], boneA: boneCalf, weightA: 1 },
      { geo: PRIM.shoeTongue, colorHex: opts.accentHex, matKind: 'fabric', pos: [sx, 0.125, -0.068], rot: [-0.35, 0, 0], boneA: boneCalf, weightA: 1 },
    );
  }

  const prepared: THREE.BufferGeometry[] = [];
  for (const part of parts) {
    const base = part.geo.index ? part.geo.toNonIndexed() : part.geo.clone();
    _partPos.set(part.pos?.[0] ?? 0, part.pos?.[1] ?? 0, part.pos?.[2] ?? 0);
    _partEuler.set(part.rot?.[0] ?? 0, part.rot?.[1] ?? 0, part.rot?.[2] ?? 0);
    _partQuat.setFromEuler(_partEuler);
    _partScale.set(part.scale?.[0] ?? 1, part.scale?.[1] ?? 1, part.scale?.[2] ?? 1);
    _partMat.compose(_partPos, _partQuat, _partScale);
    base.applyMatrix4(_partMat);

    if (!base.attributes.normal) base.computeVertexNormals();
    for (const attrName of Object.keys(base.attributes)) {
      if (attrName !== 'position' && attrName !== 'normal') {
        base.deleteAttribute(attrName);
      }
    }

    const vertCount = base.attributes.position.count;
    const colors = new Float32Array(vertCount * 3);
    const charMats = new Float32Array(vertCount * 3);
    const skinIdx = new Uint16Array(vertCount * 4);
    const skinWts = new Float32Array(vertCount * 4);
    _partColor.setHex(part.colorHex);
    const [rVal, mVal, pVal] = CHAR_MAT_ATTR[part.matKind ?? 'fabric'];
    const bA = part.boneA;
    const wA = part.weightA;
    const bB = part.boneB ?? 0;
    const wB = part.weightB ?? 0;
    for (let i = 0; i < vertCount; i++) {
      colors[i * 3] = _partColor.r;
      colors[i * 3 + 1] = _partColor.g;
      colors[i * 3 + 2] = _partColor.b;
      charMats[i * 3] = rVal;
      charMats[i * 3 + 1] = mVal;
      charMats[i * 3 + 2] = pVal;
      skinIdx[i * 4] = bA;
      skinIdx[i * 4 + 1] = bB;
      skinWts[i * 4] = wA;
      skinWts[i * 4 + 1] = wB;
    }
    base.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    base.setAttribute('aCharMat', new THREE.Float32BufferAttribute(charMats, 3));
    base.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
    base.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWts, 4));
    prepared.push(base);
  }

  const merged = mergeGeometries(prepared, false) ?? new THREE.BoxGeometry(0.2, 1.6, 0.2);
  for (const p of prepared) p.dispose();
  CHAR_SKINNED_GEO_CACHE.set(cacheKey, merged);
  return merged;
}

function makeQuatTrack(
  boneName: string,
  times: number[],
  eulers: Array<[number, number, number]>,
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  for (const [rx, ry, rz] of eulers) {
    e.set(rx, ry, rz, 'XYZ');
    q.setFromEuler(e);
    values.push(q.x, q.y, q.z, q.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${boneName}.quaternion`, times, values);
}

let CACHED_CHAR_CLIPS: Record<CharacterClipName, THREE.AnimationClip> | null = null;

export function getSharedCharacterClips(): Record<CharacterClipName, THREE.AnimationClip> {
  if (CACHED_CHAR_CLIPS) return CACHED_CHAR_CLIPS;

  // 1. IDLE (2.8s loop): subtle breathing, weight shift and natural head movement.
  const idle = new THREE.AnimationClip('idle', 2.8, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 0.7, 1.4, 2.1, 2.8], [
      0, 0.86, 0, 0, 0.872, 0, 0, 0.86, 0, 0, 0.868, 0, 0, 0.86, 0,
    ]),
    makeQuatTrack('spine', [0, 0.7, 1.4, 2.1, 2.8], [
      [0, 0, 0], [0.012, -0.018, 0], [0, 0.012, 0], [0.01, 0.018, 0], [0, 0, 0],
    ]),
    makeQuatTrack('chest', [0, 0.7, 1.4, 2.1, 2.8], [
      [0, 0, 0], [0.018, 0.022, 0], [0, -0.012, 0], [0.012, -0.018, 0], [0, 0, 0],
    ]),
    makeQuatTrack('head', [0, 0.7, 1.4, 2.1, 2.8], [
      [0, 0, 0], [-0.018, 0.025, 0], [0.012, -0.02, 0], [-0.012, 0.018, 0], [0, 0, 0],
    ]),
    makeQuatTrack('armL', [0, 0.7, 1.4, 2.1, 2.8], [
      [0.03, 0, 0.06], [-0.012, 0.015, 0.07], [-0.03, 0, 0.06], [0.008, -0.012, 0.07], [0.03, 0, 0.06],
    ]),
    makeQuatTrack('armR', [0, 0.7, 1.4, 2.1, 2.8], [
      [-0.03, 0, -0.06], [0.012, -0.015, -0.07], [0.03, 0, -0.06], [-0.008, 0.012, -0.07], [-0.03, 0, -0.06],
    ]),
    makeQuatTrack('forearmL', [0, 1.4, 2.8], [[-0.12, 0, 0], [-0.16, 0, 0], [-0.12, 0, 0]]),
    makeQuatTrack('forearmR', [0, 1.4, 2.8], [[-0.12, 0, 0], [-0.16, 0, 0], [-0.12, 0, 0]]),
  ]);

  // 2. WALK (1.0s loop)
  const walk = new THREE.AnimationClip('walk', 1.0, [
    new THREE.VectorKeyframeTrack(
      'hips.position',
      [0, 0.25, 0.5, 0.75, 1.0],
      [0, 0.85, 0, 0, 0.89, 0, 0, 0.85, 0, 0, 0.89, 0, 0, 0.85, 0],
    ),
    makeQuatTrack('spine', [0, 0.25, 0.5, 0.75, 1.0], [[0.035, -0.06, 0], [0.045, -0.015, 0], [0.035, 0.06, 0], [0.045, 0.015, 0], [0.035, -0.06, 0]]),
    makeQuatTrack('chest', [0, 0.25, 0.5, 0.75, 1.0], [[0.015, -0.025, 0], [0.02, 0, 0], [0.015, 0.025, 0], [0.02, 0, 0], [0.015, -0.025, 0]]),
    makeQuatTrack('head', [0, 0.25, 0.5, 0.75, 1.0], [[0, -0.025, 0], [0.012, 0, 0], [0, 0.025, 0], [-0.012, 0, 0], [0, -0.025, 0]]),
    makeQuatTrack('thighL', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [0.54, 0, 0], [0, 0, 0], [-0.54, 0, 0], [0, 0, 0]]),
    makeQuatTrack('thighR', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0], [-0.54, 0, 0], [0, 0, 0], [0.54, 0, 0], [0, 0, 0]]),
    makeQuatTrack('calfL', [0, 0.25, 0.5, 0.75, 1.0], [[0.08, 0, 0], [0.04, 0, 0], [0.46, 0, 0], [0.24, 0, 0], [0.08, 0, 0]]),
    makeQuatTrack('calfR', [0, 0.25, 0.5, 0.75, 1.0], [[0.46, 0, 0], [0.24, 0, 0], [0.08, 0, 0], [0.04, 0, 0], [0.46, 0, 0]]),
    makeQuatTrack('armL', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, 0.06], [-0.46, 0, 0.06], [0, 0, 0.06], [0.46, 0, 0.06], [0, 0, 0.06]]),
    makeQuatTrack('armR', [0, 0.25, 0.5, 0.75, 1.0], [[0, 0, -0.06], [0.46, 0, -0.06], [0, 0, -0.06], [-0.46, 0, -0.06], [0, 0, -0.06]]),
    makeQuatTrack('forearmL', [0, 0.5, 1.0], [[-0.28, 0, 0], [-0.18, 0, 0], [-0.28, 0, 0]]),
    makeQuatTrack('forearmR', [0, 0.5, 1.0], [[-0.18, 0, 0], [-0.28, 0, 0], [-0.18, 0, 0]]),
  ]);

  // 3. RUN (0.68s loop)
  const run = new THREE.AnimationClip('run', 0.68, [
    new THREE.VectorKeyframeTrack(
      'hips.position',
      [0, 0.17, 0.34, 0.51, 0.68],
      [0, 0.84, 0, 0, 0.92, 0, 0, 0.84, 0, 0, 0.92, 0, 0, 0.84, 0],
    ),
    makeQuatTrack('spine', [0, 0.17, 0.34, 0.51, 0.68], [[0.16, -0.09, 0], [0.17, -0.02, 0], [0.16, 0.09, 0], [0.17, 0.02, 0], [0.16, -0.09, 0]]),
    makeQuatTrack('chest', [0, 0.17, 0.34, 0.51, 0.68], [[0.06, -0.035, 0], [0.07, 0, 0], [0.06, 0.035, 0], [0.07, 0, 0], [0.06, -0.035, 0]]),
    makeQuatTrack('head', [0, 0.17, 0.34, 0.51, 0.68], [[0.08, -0.025, 0], [0.07, 0, 0], [0.08, 0.025, 0], [0.07, 0, 0], [0.08, -0.025, 0]]),
    makeQuatTrack('thighL', [0, 0.17, 0.34, 0.51, 0.68], [[0, 0, 0], [0.85, 0, 0], [0, 0, 0], [-0.82, 0, 0], [0, 0, 0]]),
    makeQuatTrack('thighR', [0, 0.17, 0.34, 0.51, 0.68], [[0, 0, 0], [-0.82, 0, 0], [0, 0, 0], [0.85, 0, 0], [0, 0, 0]]),
    makeQuatTrack('calfL', [0, 0.17, 0.34, 0.51, 0.68], [[0.2, 0, 0], [0.08, 0, 0], [0.82, 0, 0], [0.45, 0, 0], [0.2, 0, 0]]),
    makeQuatTrack('calfR', [0, 0.17, 0.34, 0.51, 0.68], [[0.82, 0, 0], [0.45, 0, 0], [0.2, 0, 0], [0.08, 0, 0], [0.82, 0, 0]]),
    makeQuatTrack('armL', [0, 0.17, 0.34, 0.51, 0.68], [[0, 0, 0.08], [-0.84, 0, 0.08], [0, 0, 0.08], [0.76, 0, 0.08], [0, 0, 0.08]]),
    makeQuatTrack('armR', [0, 0.17, 0.34, 0.51, 0.68], [[0, 0, -0.08], [0.76, 0, -0.08], [0, 0, -0.08], [-0.84, 0, -0.08], [0, 0, -0.08]]),
    makeQuatTrack('forearmL', [0, 0.68], [[-0.95, 0, 0], [-0.95, 0, 0]]),
    makeQuatTrack('forearmR', [0, 0.68], [[-0.95, 0, 0], [-0.95, 0, 0]]),
  ]);

  // 4. SIT & DRIVE (1.0s loop)
  const sit = new THREE.AnimationClip('sit', 1.0, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 1.0], [0, 0.28, 0, 0, 0.28, 0]),
    makeQuatTrack('spine', [0, 1.0], [[0.06, 0, 0], [0.06, 0, 0]]),
    makeQuatTrack('thighL', [0, 1.0], [[-1.42, 0, 0], [-1.42, 0, 0]]),
    makeQuatTrack('thighR', [0, 1.0], [[-1.42, 0, 0], [-1.42, 0, 0]]),
    makeQuatTrack('calfL', [0, 1.0], [[1.18, 0, 0], [1.18, 0, 0]]),
    makeQuatTrack('calfR', [0, 1.0], [[1.18, 0, 0], [1.18, 0, 0]]),
    makeQuatTrack('armL', [0, 1.0], [[-0.96, 0, 0.16], [-0.96, 0, 0.16]]),
    makeQuatTrack('armR', [0, 1.0], [[-0.96, 0, -0.16], [-0.96, 0, -0.16]]),
    makeQuatTrack('forearmL', [0, 1.0], [[-0.42, 0, 0], [-0.42, 0, 0]]),
    makeQuatTrack('forearmR', [0, 1.0], [[-0.42, 0, 0], [-0.42, 0, 0]]),
  ]);

  // 5. ENTER / EXIT CAR (0.9s)
  const enterExit = new THREE.AnimationClip('enterExit', 0.9, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 0.45, 0.9], [0, 0.86, 0, 0, 0.56, 0, 0, 0.28, 0]),
    makeQuatTrack('spine', [0, 0.45, 0.9], [[0.04, 0, 0], [0.22, -0.25, 0], [0.06, 0, 0]]),
    makeQuatTrack('thighL', [0, 0.45, 0.9], [[0, 0, 0], [-0.95, 0, 0.15], [-1.42, 0, 0]]),
    makeQuatTrack('thighR', [0, 0.45, 0.9], [[0, 0, 0], [-0.65, 0, 0], [-1.42, 0, 0]]),
    makeQuatTrack('calfL', [0, 0.45, 0.9], [[0.1, 0, 0], [0.85, 0, 0], [1.18, 0, 0]]),
    makeQuatTrack('calfR', [0, 0.45, 0.9], [[0.1, 0, 0], [0.55, 0, 0], [1.18, 0, 0]]),
  ]);

  // 6. TALK GESTURE (2.2s loop for Story dialogue)
  const talk = new THREE.AnimationClip('talk', 2.2, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 1.1, 2.2], [0, 0.86, 0, 0, 0.87, 0, 0, 0.86, 0]),
    makeQuatTrack('chest', [0, 0.55, 1.1, 1.65, 2.2], [[0, 0, 0], [0.04, 0.08, 0], [0.02, -0.05, 0], [0.04, 0.06, 0], [0, 0, 0]]),
    makeQuatTrack('head', [0, 0.55, 1.1, 1.65, 2.2], [[0, 0, 0], [-0.07, 0.08, 0], [0.05, -0.06, 0], [-0.04, 0.04, 0], [0, 0, 0]]),
    makeQuatTrack('armL', [0, 0.6, 1.2, 1.8, 2.2], [[-0.2, 0, 0.08], [-0.55, 0.12, 0.18], [-0.25, 0, 0.1], [-0.45, 0.08, 0.14], [-0.2, 0, 0.08]]),
    makeQuatTrack('armR', [0, 0.6, 1.2, 1.8, 2.2], [[-0.28, 0, -0.08], [-0.42, -0.1, -0.14], [-0.68, -0.18, -0.22], [-0.32, 0, -0.1], [-0.28, 0, -0.08]]),
    makeQuatTrack('forearmL', [0, 0.6, 1.2, 2.2], [[-0.65, 0, 0], [-0.95, 0, 0], [-0.55, 0, 0], [-0.65, 0, 0]]),
    makeQuatTrack('forearmR', [0, 0.6, 1.2, 2.2], [[-0.7, 0, 0], [-0.55, 0, 0], [-1.05, 0, 0], [-0.7, 0, 0]]),
  ]);

  // 7. HANDS UP (surrender / startled)
  const handsUp = new THREE.AnimationClip('handsUp', 1.4, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 0.7, 1.4], [0, 0.86, 0, 0, 0.87, 0, 0, 0.86, 0]),
    makeQuatTrack('armL', [0, 0.7, 1.4], [[-2.45, 0, 0.35], [-2.55, 0, 0.38], [-2.45, 0, 0.35]]),
    makeQuatTrack('armR', [0, 0.7, 1.4], [[-2.45, 0, -0.35], [-2.55, 0, -0.38], [-2.45, 0, -0.35]]),
    makeQuatTrack('forearmL', [0, 1.4], [[-0.35, 0, 0], [-0.35, 0, 0]]),
    makeQuatTrack('forearmR', [0, 1.4], [[-0.35, 0, 0], [-0.35, 0, 0]]),
  ]);

  // 8. ARREST / LAW ENFORCEMENT STANCE (1.8s loop)
  const arrest = new THREE.AnimationClip('arrest', 1.8, [
    new THREE.VectorKeyframeTrack('hips.position', [0, 0.9, 1.8], [0, 0.84, 0, 0, 0.85, 0, 0, 0.84, 0]),
    makeQuatTrack('spine', [0, 1.8], [[0.06, -0.18, 0], [0.06, -0.18, 0]]),
    makeQuatTrack('thighL', [0, 1.8], [[-0.22, 0, 0.08], [-0.22, 0, 0.08]]),
    makeQuatTrack('thighR', [0, 1.8], [[0.18, 0, -0.08], [0.18, 0, -0.08]]),
    makeQuatTrack('armL', [0, 0.9, 1.8], [[-0.78, 0.14, 0.16], [-0.84, 0.14, 0.16], [-0.78, 0.14, 0.16]]),
    makeQuatTrack('armR', [0, 0.9, 1.8], [[-0.58, -0.22, -0.12], [-0.66, -0.22, -0.12], [-0.58, -0.22, -0.12]]),
    makeQuatTrack('forearmL', [0, 1.8], [[-0.88, 0, 0], [-0.88, 0, 0]]),
    makeQuatTrack('forearmR', [0, 1.8], [[-1.08, 0, 0], [-1.08, 0, 0]]),
  ]);

  CACHED_CHAR_CLIPS = {
    idle,
    walk,
    run,
    sit,
    enterExit,
    talk,
    handsUp,
    arrest,
  };
  return CACHED_CHAR_CLIPS;
}

function buildCharacterSkeleton(): {
  bones: THREE.Bone[];
  hips: THREE.Bone;
  spine: THREE.Bone;
  chest: THREE.Bone;
  head: THREE.Bone;
  armL: THREE.Bone;
  forearmL: THREE.Bone;
  armR: THREE.Bone;
  forearmR: THREE.Bone;
  thighL: THREE.Bone;
  calfL: THREE.Bone;
  thighR: THREE.Bone;
  calfR: THREE.Bone;
} {
  const hips = new THREE.Bone();
  hips.name = BONE_NAMES[BONE_HIPS];
  hips.position.set(0, 0.86, 0);

  const spine = new THREE.Bone();
  spine.name = BONE_NAMES[BONE_SPINE];
  spine.position.set(0, 0.14, 0);
  hips.add(spine);

  const chest = new THREE.Bone();
  chest.name = BONE_NAMES[BONE_CHEST];
  chest.position.set(0, 0.22, 0);
  spine.add(chest);

  const head = new THREE.Bone();
  head.name = BONE_NAMES[BONE_HEAD];
  head.position.set(0, 0.32, 0);
  chest.add(head);

  const armL = new THREE.Bone();
  armL.name = BONE_NAMES[BONE_ARM_L];
  armL.position.set(-0.28, 0.14, 0);
  chest.add(armL);

  const forearmL = new THREE.Bone();
  forearmL.name = BONE_NAMES[BONE_FOREARM_L];
  forearmL.position.set(0, -0.26, 0);
  armL.add(forearmL);

  const armR = new THREE.Bone();
  armR.name = BONE_NAMES[BONE_ARM_R];
  armR.position.set(0.28, 0.14, 0);
  chest.add(armR);

  const forearmR = new THREE.Bone();
  forearmR.name = BONE_NAMES[BONE_FOREARM_R];
  forearmR.position.set(0, -0.26, 0);
  armR.add(forearmR);

  const thighL = new THREE.Bone();
  thighL.name = BONE_NAMES[BONE_THIGH_L];
  thighL.position.set(-0.125, 0, 0);
  hips.add(thighL);

  const calfL = new THREE.Bone();
  calfL.name = BONE_NAMES[BONE_CALF_L];
  calfL.position.set(0, -0.38, 0);
  thighL.add(calfL);

  const thighR = new THREE.Bone();
  thighR.name = BONE_NAMES[BONE_THIGH_R];
  thighR.position.set(0.125, 0, 0);
  hips.add(thighR);

  const calfR = new THREE.Bone();
  calfR.name = BONE_NAMES[BONE_CALF_R];
  calfR.position.set(0, -0.38, 0);
  thighR.add(calfR);

  const bones = [
    hips,
    spine,
    chest,
    head,
    armL,
    forearmL,
    armR,
    forearmR,
    thighL,
    calfL,
    thighR,
    calfR,
  ];
  return {
    bones,
    hips,
    spine,
    chest,
    head,
    armL,
    forearmL,
    armR,
    forearmR,
    thighL,
    calfL,
    thighR,
    calfR,
  };
}

export function buildAnatomicalCharacterRig(opts: CharacterBuildOpts): PlayerCharacterRig {
  const root = new THREE.Group();
  const geo = buildSkinnedCharGeometry(opts);
  const skelParts = buildCharacterSkeleton();

  const skinnedMesh = new THREE.SkinnedMesh(geo, SHARED_SKINNED_CHAR_MAT);
  skinnedMesh.userData.sharedGeo = true;
  skinnedMesh.castShadow = true;
  skinnedMesh.frustumCulled = true;
  skinnedMesh.add(skelParts.hips);
  const skeleton = new THREE.Skeleton(skelParts.bones);
  skinnedMesh.bind(skeleton);
  root.add(skinnedMesh);

  // Uniform tailoring details are attached to animated bones, so cuffs and shoulder tabs follow movement.
  if (opts.outfitKind === 'police' || opts.outfitKind === 'directorate') {
    const trimMat = new THREE.MeshStandardMaterial({ color: opts.accentHex, roughness: 0.62, metalness: 0.12 });
    const badgeMat = new THREE.MeshStandardMaterial({ color: opts.badgeHex, roughness: 0.34, metalness: 0.52 });
    const shoulderGeo = new THREE.BoxGeometry(0.13, 0.026, 0.09);
    const pocketGeo = new THREE.BoxGeometry(0.09, 0.12, 0.035);
    const pouchGeo = new THREE.BoxGeometry(0.095, 0.12, 0.085);
    const cuffGeo = new THREE.CylinderGeometry(0.071, 0.071, 0.045, 10);
    for (const side of [-1, 1]) {
      const shoulder = new THREE.Mesh(shoulderGeo, trimMat);
      shoulder.position.set(side * 0.16, 0.14, -0.005);
      skelParts.chest.add(shoulder);
      const pocket = new THREE.Mesh(pocketGeo, trimMat);
      pocket.position.set(side * 0.115, -0.065, -0.19);
      skelParts.chest.add(pocket);
      const pouch = new THREE.Mesh(pouchGeo, trimMat);
      pouch.position.set(side * 0.17, -0.015, 0.035);
      skelParts.hips.add(pouch);
      const cuff = new THREE.Mesh(cuffGeo, badgeMat);
      cuff.position.set(0, -0.2, 0);
      if (side < 0) skelParts.forearmL.add(cuff);
      else skelParts.forearmR.add(cuff);
    }
    const chestBadge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.025), badgeMat);
    chestBadge.position.set(0.13, 0.035, -0.19);
    skelParts.chest.add(chestBadge);
  }

  const shadowDisc = new THREE.Mesh(SHARED_CHAR_SHADOW_GEO, SHARED_CHAR_SHADOW_MAT);
  shadowDisc.userData.sharedGeo = true;
  shadowDisc.userData.sharedMat = true;
  shadowDisc.position.y = 0.018;
  root.add(shadowDisc);

  let expressionMeshes: PlayerCharacterRig['expressionMeshes'];
  {
    const browMat = new THREE.MeshStandardMaterial({
      color: opts.hairHex ?? 0x161311,
      roughness: 0.72,
    });
    const mouthMat = new THREE.MeshStandardMaterial({
      color: 0x3b2019,
      roughness: 0.58,
    });
    const eyelidMat = new THREE.MeshStandardMaterial({
      color: opts.skinHex,
      roughness: 0.56,
    });
    const browL = new THREE.Mesh(HERO_BROW_GEO, browMat);
    browL.userData.sharedGeo = true;
    browL.position.set(-0.042, 0.052, -0.116);
    const browR = new THREE.Mesh(HERO_BROW_GEO, browMat);
    browR.userData.sharedGeo = true;
    browR.position.set(0.042, 0.052, -0.116);
    const mouth = new THREE.Mesh(HERO_MOUTH_GEO, mouthMat);
    mouth.userData.sharedGeo = true;
    mouth.position.set(0, -0.032, -0.114);
    const eyelidL = new THREE.Mesh(HERO_EYELID_GEO, eyelidMat);
    eyelidL.userData.sharedGeo = true;
    eyelidL.position.set(-0.042, 0.032, -0.114);
    eyelidL.scale.set(0.84, 0.12, 0.62);
    const eyelidR = new THREE.Mesh(HERO_EYELID_GEO, eyelidMat);
    eyelidR.userData.sharedGeo = true;
    eyelidR.position.set(0.042, 0.032, -0.114);
    eyelidR.scale.set(0.84, 0.12, 0.62);
    skelParts.head.add(browL, browR, mouth, eyelidL, eyelidR);
    expressionMeshes = { browL, browR, mouth, eyelidL, eyelidR };
  }

  const mixer = new THREE.AnimationMixer(root);
  const clips = getSharedCharacterClips();
  const actions: Record<CharacterClipName, THREE.AnimationAction> = {
    idle: mixer.clipAction(clips.idle),
    walk: mixer.clipAction(clips.walk),
    run: mixer.clipAction(clips.run),
    sit: mixer.clipAction(clips.sit),
    enterExit: mixer.clipAction(clips.enterExit),
    talk: mixer.clipAction(clips.talk),
    handsUp: mixer.clipAction(clips.handsUp),
    arrest: mixer.clipAction(clips.arrest),
  };
  actions.idle.play();

  root.userData.charBuildOpts = { ...opts };

  const rig: PlayerCharacterRig = {
    root,
    hips: skelParts.hips,
    torso: skelParts.chest,
    headGroup: skelParts.head,
    armLPivot: skelParts.armL,
    armRPivot: skelParts.armR,
    legLPivot: skelParts.thighL,
    legRPivot: skelParts.thighR,
    spineBone: skelParts.spine,
    forearmLBone: skelParts.forearmL,
    forearmRBone: skelParts.forearmR,
    calfLBone: skelParts.calfL,
    calfRBone: skelParts.calfR,
    skinnedMesh,
    skeleton,
    mixer,
    actions,
    activeClipName: 'idle',
    forcedClip: null,
    lastPhase: 0,
    expression: 'neutral',
    shadowDisc,
    expressionMeshes,
  };
  root.userData.charRig = rig;
  return rig;
}

export function playCharacterClip(
  rig: PlayerCharacterRig,
  clip: CharacterClipName | null,
  fadeSec = 0.16,
): void {
  rig.forcedClip = clip;
  const target = clip ?? 'idle';
  if (rig.activeClipName !== target) {
    const prevAction = rig.actions[rig.activeClipName];
    const nextAction = rig.actions[target];
    nextAction.reset().play();
    prevAction.crossFadeTo(nextAction, fadeSec, false);
    rig.activeClipName = target;
  }
}

export function setCharacterExpression(
  rig: PlayerCharacterRig,
  expr: CharacterExpression,
): void {
  rig.expression = expr;
  if (!rig.expressionMeshes) return;
  const { browL, browR, mouth } = rig.expressionMeshes;
  if (expr === 'determined') {
    browL.position.y = 0.052;
    browR.position.y = 0.052;
    browL.rotation.z = -0.22;
    browR.rotation.z = 0.22;
    mouth.scale.set(0.95, 0.9, 1);
    mouth.position.y = -0.036;
  } else if (expr === 'alert') {
    browL.position.y = 0.066;
    browR.position.y = 0.066;
    browL.rotation.z = 0.14;
    browR.rotation.z = -0.14;
    mouth.scale.set(0.75, 1.65, 1);
    mouth.position.y = -0.038;
  } else if (expr === 'smile') {
    browL.position.y = 0.06;
    browR.position.y = 0.06;
    browL.rotation.z = 0.08;
    browR.rotation.z = -0.08;
    mouth.scale.set(1.22, 1.1, 1);
    mouth.position.y = -0.033;
  } else {
    browL.position.y = 0.056;
    browR.position.y = 0.056;
    browL.rotation.z = 0;
    browR.rotation.z = 0;
    mouth.scale.set(1, 1, 1);
    mouth.position.y = -0.036;
  }
}

export function swapSkinnedCharacterOutfit(
  charRig: PlayerCharacterRig,
  updatedOpts: CharacterBuildOpts,
): void {
  const newGeo = buildSkinnedCharGeometry(updatedOpts);
  charRig.skinnedMesh.geometry = newGeo;
  charRig.root.userData.charBuildOpts = { ...updatedOpts };
}

export interface PoseCharacterExtras {
  actualSpeedMs?: number;
  nominalWalkSpeedMs?: number;
  nominalRunSpeedMs?: number;
  turnLeanRad?: number;
  headLookPitch?: number;
  animStyle?:
    | 'normal'
    | 'elderly'
    | 'child'
    | 'limp'
    | 'checkPhone'
    | 'filmPhone'
    | 'crouchCover'
    | 'carryHead';
}

export function posePlayerCharacter(
  rig: PlayerCharacterRig,
  pose: 'stand' | 'walk' | 'sit',
  phase: number,
  steerInput = 0,
  sprinting = false,
  headLookYaw = 0,
  reactionKind: PedestrianReactionKind = 'none',
  dtOverride?: number,
  extras?: PoseCharacterExtras,
): void {
  const animStyle = extras?.animStyle ?? 'normal';
  const actualSpeed = extras?.actualSpeedMs;
  const speedRun = sprinting || (actualSpeed !== undefined && actualSpeed >= 2.45);
  const speedWalk = actualSpeed !== undefined ? actualSpeed >= 0.14 : pose === 'walk';
  const effectivePose: 'stand' | 'walk' | 'sit' =
    pose === 'sit'
      ? 'sit'
      : pose === 'walk' && speedWalk
        ? 'walk'
        : pose === 'walk' && actualSpeed !== undefined
          ? 'stand'
          : pose;

  if (rig.shadowDisc) {
    rig.shadowDisc.visible = effectivePose !== 'sit' && animStyle !== 'crouchCover';
  }

  const phoneMesh = rig.root.userData.phoneMesh as THREE.Object3D | undefined;
  if (phoneMesh) {
    phoneMesh.visible = animStyle === 'checkPhone' || animStyle === 'filmPhone';
  }
  const basketMesh = rig.root.userData.basketMesh as THREE.Object3D | undefined;
  if (basketMesh) {
    basketMesh.visible =
      Boolean(rig.root.userData.hasHeadBasket) && animStyle !== 'crouchCover';
  }

  const targetClip: CharacterClipName =
    rig.forcedClip ??
    (effectivePose === 'sit'
      ? 'sit'
      : effectivePose === 'walk'
        ? speedRun
          ? 'run'
          : 'walk'
        : reactionKind === 'startled'
          ? 'handsUp'
          : 'idle');

  if (rig.activeClipName !== targetClip) {
    const prevAction = rig.actions[rig.activeClipName];
    const nextAction = rig.actions[targetClip];
    nextAction.reset().play();
    prevAction.crossFadeTo(nextAction, 0.16, false);
    rig.activeClipName = targetClip;
  }

  // Lock walk/run clip playback rate to actual ground speed to eliminate foot-sliding.
  const activeAction = rig.actions[rig.activeClipName];
  if (effectivePose === 'walk' && actualSpeed !== undefined && !rig.forcedClip) {
    const nominal = speedRun
      ? extras?.nominalRunSpeedMs ?? 4.85
      : extras?.nominalWalkSpeedMs ?? 1.35;
    activeAction.timeScale = Math.max(0.32, Math.min(1.65, actualSpeed / Math.max(0.4, nominal)));
  } else {
    activeAction.timeScale = 1.0;
  }

  let dt = dtOverride;
  if (dt === undefined) {
    const deltaPhase = Math.abs(phase - rig.lastPhase);
    dt = deltaPhase > 0.0001 && deltaPhase < 2.5 ? deltaPhase * 0.16 : 0.016;
  }
  rig.lastPhase = phase;
  rig.mixer.update(Math.max(0.001, Math.min(0.08, dt)));

  // Natural deterministic eye-blink & speech jaw articulation (zero allocations)
  if (rig.expressionMeshes) {
    const blinkClock = (rig.mixer.time + ((rig.root.id * 0.731) % 3.9)) % 3.9;
    const blinkAmt = blinkClock < 0.14 ? Math.sin((blinkClock / 0.14) * Math.PI) : 0;
    const eyelidScaleY = 0.14 + blinkAmt * 0.92;
    if (rig.expressionMeshes.eyelidL) rig.expressionMeshes.eyelidL.scale.y = eyelidScaleY;
    if (rig.expressionMeshes.eyelidR) rig.expressionMeshes.eyelidR.scale.y = eyelidScaleY;
    if (rig.activeClipName === 'talk') {
      const talkOsc = 0.85 + 0.65 * Math.abs(Math.sin(rig.mixer.time * 11.5));
      rig.expressionMeshes.mouth.scale.y = talkOsc;
    }
  }

  if (rig.forcedClip) {
    if (Math.abs(headLookYaw) > 0.01) {
      rig.headGroup.rotation.y = Math.max(-1.05, Math.min(1.05, headLookYaw));
    }
    return;
  }

  if (effectivePose === 'sit') {
    rig.armLPivot.rotation.z = 0.16 + steerInput * 0.08;
    rig.armRPivot.rotation.z = -0.16 + steerInput * 0.08;
    rig.headGroup.rotation.y = steerInput * 0.24;
    return;
  }

  const clampedHeadYaw = Math.max(-1.05, Math.min(1.05, headLookYaw));
  const clampedHeadPitch = Math.max(-0.45, Math.min(0.45, extras?.headLookPitch ?? 0));
  const turnLean = Math.max(-0.24, Math.min(0.24, extras?.turnLeanRad ?? 0));

  if (Math.abs(turnLean) > 0.002) {
    rig.spineBone.rotation.z += turnLean;
  }

  if (animStyle === 'elderly') {
    rig.spineBone.rotation.x += 0.15;
    rig.armLPivot.rotation.x *= 0.65;
    rig.armRPivot.rotation.x *= 0.65;
  } else if (animStyle === 'limp' && effectivePose === 'walk') {
    const limpDip = Math.max(0, Math.sin(phase));
    rig.hips.position.y -= limpDip * 0.055;
    rig.spineBone.rotation.z += 0.09 + limpDip * 0.06;
    rig.legRPivot.rotation.x *= 0.62;
  } else if (animStyle === 'carryHead') {
    rig.armRPivot.rotation.x = -2.25;
    rig.armRPivot.rotation.z = -0.34;
    rig.forearmRBone.rotation.x = -0.82;
  } else if (animStyle === 'crouchCover') {
    rig.hips.position.y = 0.56;
    rig.legLPivot.rotation.x = -0.92;
    rig.legRPivot.rotation.x = -0.92;
    rig.calfLBone.rotation.x = 1.15;
    rig.calfRBone.rotation.x = 1.15;
    rig.spineBone.rotation.x = 0.42;
    rig.armLPivot.rotation.x = -1.75;
    rig.armRPivot.rotation.x = -1.75;
    rig.forearmLBone.rotation.x = -1.15;
    rig.forearmRBone.rotation.x = -1.15;
    rig.headGroup.rotation.x = 0.34;
    rig.headGroup.rotation.y = clampedHeadYaw * 0.5;
    return;
  }

  if (effectivePose === 'walk') {
    if (animStyle === 'checkPhone') {
      rig.armRPivot.rotation.x = -0.78;
      rig.armRPivot.rotation.z = -0.18;
      rig.forearmRBone.rotation.x = -0.92;
      rig.headGroup.rotation.x = 0.32;
      rig.headGroup.rotation.y = clampedHeadYaw * 0.35;
      return;
    }
    if (animStyle === 'filmPhone') {
      rig.armRPivot.rotation.x = -1.42;
      rig.armRPivot.rotation.z = -0.14;
      rig.forearmRBone.rotation.x = -0.45;
      rig.headGroup.rotation.y = clampedHeadYaw;
      rig.headGroup.rotation.x = clampedHeadPitch;
      return;
    }
    if (reactionKind !== 'none' || Math.abs(clampedHeadYaw) > 0.01 || Math.abs(clampedHeadPitch) > 0.01) {
      rig.headGroup.rotation.y = clampedHeadYaw;
      rig.headGroup.rotation.x =
        Math.abs(clampedHeadPitch) > 0.01
          ? clampedHeadPitch
          : reactionKind === 'startled'
            ? 0.06
            : -0.04;
    } else {
      rig.headGroup.rotation.y = Math.sin(phase * 0.5) * 0.05;
    }
    return;
  }

  // Stand states & reactions overlaid cleanly onto idle clip
  if (animStyle === 'checkPhone') {
    rig.armRPivot.rotation.x = -0.82;
    rig.armRPivot.rotation.z = -0.22;
    rig.forearmRBone.rotation.x = -0.98;
    rig.headGroup.rotation.x = 0.38;
    rig.headGroup.rotation.y = -0.06 + Math.sin(phase * 0.6) * 0.05;
    return;
  }
  if (animStyle === 'filmPhone') {
    rig.spineBone.rotation.y = clampedHeadYaw * 0.32;
    rig.armRPivot.rotation.x = -1.48;
    rig.armRPivot.rotation.z = -0.16;
    rig.forearmRBone.rotation.x = -0.42;
    rig.headGroup.rotation.y = clampedHeadYaw;
    rig.headGroup.rotation.x = clampedHeadPitch - 0.06;
    return;
  }

  if (reactionKind === 'startled') {
    rig.spineBone.rotation.y = clampedHeadYaw * 0.36;
    rig.torso.rotation.x = -0.08;
    rig.headGroup.rotation.x = 0.08;
    rig.headGroup.rotation.y = clampedHeadYaw;
  } else if (reactionKind === 'yieldSidewalk') {
    rig.spineBone.rotation.y = clampedHeadYaw * 0.34;
    rig.armLPivot.rotation.x = -0.08;
    rig.armRPivot.rotation.x = -0.52;
    rig.forearmRBone.rotation.x = -0.45;
    rig.armRPivot.rotation.z = -0.16;
    rig.headGroup.rotation.x = -0.06;
    rig.headGroup.rotation.y = clampedHeadYaw;
  } else if (reactionKind === 'pauseWatch') {
    rig.spineBone.rotation.y = clampedHeadYaw * 0.28;
    rig.armRPivot.rotation.x = -0.22;
    rig.forearmRBone.rotation.x = -0.35;
    rig.headGroup.rotation.x = -0.05;
    rig.headGroup.rotation.y = clampedHeadYaw;
  } else if (reactionKind === 'headTurn' || Math.abs(clampedHeadYaw) > 0.01) {
    rig.headGroup.rotation.x = Math.abs(clampedHeadPitch) > 0.01 ? clampedHeadPitch : -0.04;
    rig.headGroup.rotation.y = clampedHeadYaw;
  } else {
    rig.headGroup.rotation.y = Math.sin(phase * 0.4) * 0.12;
  }
}

export interface PedestrianDiversityPreset {
  skinHex: number;
  hairHex: number;
  hairStyle: CharacterHairStyle;
  outfitKind: CharacterOutfitKind;
  pantsHex: number;
  accentHex: number;
  capHex: number;
  chitenjeHex: number;
}

const SKIN_TONES = [0x3b2114, 0x4a2c1d, 0x54301f, 0x5d3926, 0x67402a, 0x6e432c, 0x75472e, 0x805137];
const HAIR_TONES = [0x100d0b, 0x1b1410, 0x2a1c16, 0x35231b];
const CHITENJE_PRINTS = [0xd94e28, 0x0f766e, 0xeab308, 0x9333ea, 0x1d4ed8, 0xbe123c, 0x15803d, 0xc0842d];

export function getPedestrianDiversityPreset(variantIndex: number, baseShirtHex: number): PedestrianDiversityPreset {
  const index = Math.abs(Math.trunc(variantIndex));
  const skinHex = SKIN_TONES[index % SKIN_TONES.length];
  const styles: CharacterHairStyle[] = [
    'shortCrop', 'braids', 'afro', 'headwrap', 'shortCrop', 'braids',
    'afro', 'shortCrop', 'headwrap', 'braids', 'shortCrop', 'afro',
  ];
  // A broader but recognisably local mix of everyday clothing, school uniforms,
  // workwear and chitenje garments, with deterministic colour variation.
  const outfits: CharacterOutfitKind[] = [
    'casual', 'chitenje', 'work', 'school', 'casual', 'work',
    'chitenje', 'casual', 'school', 'work', 'chitenje', 'casual',
  ];
  const hairStyle = styles[index % styles.length];
  const outfitKind = outfits[Math.floor(index / 2) % outfits.length];
  const chitenjeHex = CHITENJE_PRINTS[index % CHITENJE_PRINTS.length];
  const schoolTrousers = [0x1e3a5f, 0x243b53, 0x26354a][index % 3];
  const workTrousers = [0x334155, 0x3f4852, 0x45413a][index % 3];
  const casualTrousers = [0x222933, 0x343b46, 0x51463c, 0x293a35][index % 4];
  const pantsHex =
    outfitKind === 'school'
      ? schoolTrousers
      : outfitKind === 'work'
        ? workTrousers
        : outfitKind === 'chitenje'
          ? chitenjeHex
          : casualTrousers;
  const accentHex =
    outfitKind === 'work'
      ? 0xd9f932
      : outfitKind === 'school'
        ? 0xf8fafc
        : chitenjeHex;
  return {
    skinHex,
    hairHex: HAIR_TONES[Math.floor(index / 3) % HAIR_TONES.length],
    hairStyle,
    outfitKind,
    pantsHex,
    accentHex,
    capHex: hairStyle === 'headwrap' ? chitenjeHex : baseShirtHex,
    chitenjeHex,
  };
}
