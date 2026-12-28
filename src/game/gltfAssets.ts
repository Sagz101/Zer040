import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { AircraftKind, DirectorateFleetId, PlayerCarId } from '../types/game';
import { getPlayerCarSpec } from './progressionData';
import type { ProceduralTextureSet } from './textures';
import type {
  DirectorateCarRig,
  DornierRig,
  GazelleRig,
  PlayerCarRig,
  PoliceCarRig,
  PumaRig,
} from './models';

export interface GlbAssetStats {
  key: string;
  url: string;
  loadDecodeMs: number;
  vertices: number;
  triangles: number;
}

export interface LandingGearBinding {
  node: THREE.Object3D;
  kind: 'nose' | 'mainL' | 'mainR' | 'tail';
  axis: 'x' | 'z';
  retractAngle: number;
  baseRotX: number;
  baseRotZ: number;
}

export interface GearDoorBinding {
  node: THREE.Object3D;
  axis: 'x' | 'z';
  openDelta: number;
  baseRotX: number;
  baseRotZ: number;
}

export interface RollingWheelBinding {
  node: THREE.Object3D;
  radius: number;
}

export interface AircraftVfxRig {
  navPortMat: THREE.MeshStandardMaterial;
  navStbdMat: THREE.MeshStandardMaterial;
  strobeMat: THREE.MeshStandardMaterial;
  beaconMat: THREE.MeshStandardMaterial;
  landingMat: THREE.MeshStandardMaterial;
  propBlurMats: THREE.MeshBasicMaterial[];
  jetGlowMats: THREE.MeshBasicMaterial[];
  jetGlowCones: THREE.Mesh[];
}

export interface GenericAircraftRig {
  kind: AircraftKind;
  root: THREE.Group;
  bodyTilt: THREE.Group;
  pilotSeatMount: THREE.Group;
  copilotSeatMount: THREE.Group;
  propellers: THREE.Object3D[];
  mainRotors: THREE.Object3D[];
  tailRotors: THREE.Object3D[];
  aileronL: THREE.Object3D | null;
  aileronR: THREE.Object3D | null;
  elevator: THREE.Object3D | null;
  rudder: THREE.Object3D | null;
  aileronsL: THREE.Object3D[];
  aileronsR: THREE.Object3D[];
  elevators: THREE.Object3D[];
  rudders: THREE.Object3D[];
  flaps: THREE.Object3D[];
  landingGears: LandingGearBinding[];
  gearDoors?: GearDoorBinding[];
  rollingWheels?: RollingWheelBinding[];
  shieldBubble: THREE.Mesh;
}

export interface GlbAssetBundle {
  scenes: Record<string, THREE.Group>;
  playerCarScene?: THREE.Group;
  police990Scene?: THREE.Group;
  directorate040Scene?: THREE.Group;
  dornier228Scene?: THREE.Group;
  stats: GlbAssetStats[];
  loadedKeys: Set<string>;
  ensureKeys: (keys: string[]) => Promise<GlbAssetStats[]>;
  getBaseMaterialCache: () => BaseGlbMaterialCache;
  dispose: () => void;
}

const GLB_ASSET_MANIFEST: Array<[string, string]> = [
  // Ground vehicles (free CC0 / open-source 3D models)
  ['car_gt3', `${import.meta.env.BASE_URL}models/`car_gt3.glb'],
  ['car_muscle', `${import.meta.env.BASE_URL}models/`car_muscle.glb'],
  ['car_police', `${import.meta.env.BASE_URL}models/`car_police.glb'],
  ['car_scout_4x4', `${import.meta.env.BASE_URL}models/`car_scout_4x4.glb'],
  ['car_ranger_4x4', `${import.meta.env.BASE_URL}models/`car_ranger_4x4.glb'],
  ['car_truck', `${import.meta.env.BASE_URL}models/`car_truck.glb'],
  ['car_sedan', `${import.meta.env.BASE_URL}models/`car_sedan.glb'],
  ['car_suv', `${import.meta.env.BASE_URL}models/`car_suv.glb'],
  ['car_taxi', `${import.meta.env.BASE_URL}models/`car_taxi.glb'],
  ['car_pickup', `${import.meta.env.BASE_URL}models/`car_pickup.glb'],
  ['car_bus', `${import.meta.env.BASE_URL}models/`car_bus.glb'],
  ['car_hatchback', `${import.meta.env.BASE_URL}models/`car_hatchback.glb'],
  ['police_990', `${import.meta.env.BASE_URL}models/`police_990.glb'],
  ['directorate_040', `${import.meta.env.BASE_URL}models/`directorate_040.glb'],
  ['dornier_228', `${import.meta.env.BASE_URL}models/`dornier_228.glb'],
  ['lilongwe_landmarks', `${import.meta.env.BASE_URL}models/`lilongwe_landmarks.glb'],

  // Flyable Fixed-Wing Airplanes (9)
  ['regional_turboprop', `${import.meta.env.BASE_URL}models/`regional_turboprop.glb'],
  ['light_cessna', `${import.meta.env.BASE_URL}models/`light_cessna.glb'],
  ['twin_piston', `${import.meta.env.BASE_URL}models/`twin_piston.glb'],
  ['business_jet', `${import.meta.env.BASE_URL}models/`business_jet.glb'],
  ['fighter_f15', `${import.meta.env.BASE_URL}models/`fighter_f15.glb'],
  ['fighter_prop', `${import.meta.env.BASE_URL}models/`fighter_prop.glb'],
  ['cargo_freighter', `${import.meta.env.BASE_URL}models/`cargo_freighter.glb'],
  ['airliner_a320', `${import.meta.env.BASE_URL}models/`airliner_a320.glb'],
  ['glider', `${import.meta.env.BASE_URL}models/`glider.glb'],

  // Flyable Helicopters & VTOL Rotorcraft (5)
  ['heli_light', `${import.meta.env.BASE_URL}models/`heli_light.glb'],
  ['heli_heavy', `${import.meta.env.BASE_URL}models/`heli_heavy.glb'],
  ['heli_medevac', `${import.meta.env.BASE_URL}models/`heli_medevac.glb'],
  ['evtol', `${import.meta.env.BASE_URL}models/`evtol.glb'],
  ['heavy_drone', `${import.meta.env.BASE_URL}models/`heavy_drone.glb'],
];

export const AIRCRAFT_GLB_SPECS: Record<
  AircraftKind,
  {
    sceneKey: string;
    targetMaxSpanOrLen: number;
    rotY: number;
    shadowW: number;
    shadowL: number;
    pilotPos: [number, number, number];
    propSpinAxis: 'z' | 'y';
    jetNozzles?: Array<[number, number, number, number]>;
  }
> = {
  dornier228: {
    sceneKey: 'dornier_228',
    targetMaxSpanOrLen: 15.8,
    rotY: 0,
    shadowW: 11.5,
    shadowL: 12.5,
    pilotPos: [0.32, 1.25, -4.25],
    propSpinAxis: 'z',
  },
  cessna: {
    sceneKey: 'light_cessna',
    targetMaxSpanOrLen: 10.6,
    rotY: Math.PI,
    shadowW: 8.5,
    shadowL: 8.0,
    pilotPos: [0.3, 1.25, -0.45],
    propSpinAxis: 'z',
  },
  twinProp: {
    sceneKey: 'twin_piston',
    targetMaxSpanOrLen: 12.0,
    rotY: Math.PI,
    shadowW: 9.8,
    shadowL: 9.2,
    pilotPos: [0.35, 1.3, -0.6],
    propSpinAxis: 'z',
  },
  businessJet: {
    sceneKey: 'business_jet',
    targetMaxSpanOrLen: 14.8,
    rotY: Math.PI,
    shadowW: 10.5,
    shadowL: 12.5,
    pilotPos: [0.35, 1.5, -4.2],
    propSpinAxis: 'z',
    jetNozzles: [
      [-1.28, 2.42, 5.32, 0.32],
      [1.28, 2.42, 5.32, 0.32],
    ],
  },
  fighterJet: {
    sceneKey: 'fighter_f15',
    targetMaxSpanOrLen: 15.2,
    rotY: Math.PI,
    shadowW: 10.2,
    shadowL: 14.0,
    pilotPos: [0, 1.85, -3.5],
    propSpinAxis: 'z',
    jetNozzles: [
      [-0.48, 0.9, 5.45, 0.36],
      [0.48, 0.9, 5.45, 0.36],
    ],
  },
  warbird: {
    sceneKey: 'fighter_prop',
    targetMaxSpanOrLen: 9.6,
    rotY: Math.PI,
    shadowW: 8.2,
    shadowL: 8.0,
    pilotPos: [0, 1.45, 0.25],
    propSpinAxis: 'z',
  },
  cargoPlane: {
    sceneKey: 'cargo_freighter',
    targetMaxSpanOrLen: 18.6,
    rotY: Math.PI,
    shadowW: 14.0,
    shadowL: 16.5,
    pilotPos: [0.55, 2.0, -5.8],
    propSpinAxis: 'z',
    jetNozzles: [
      [-3.06, 0.72, -1.15, 0.36],
      [3.06, 0.72, -1.15, 0.36],
    ],
  },
  airliner: {
    sceneKey: 'airliner_a320',
    targetMaxSpanOrLen: 18.4,
    rotY: Math.PI / 2,
    shadowW: 14.0,
    shadowL: 16.5,
    pilotPos: [0.5, 2.0, -5.6],
    propSpinAxis: 'z',
    jetNozzles: [
      [-2.82, 0.99, 0.56, 0.38],
      [2.82, 0.99, 0.56, 0.38],
    ],
  },
  glider: {
    sceneKey: 'glider',
    targetMaxSpanOrLen: 14.5,
    rotY: Math.PI,
    shadowW: 11.5,
    shadowL: 7.5,
    pilotPos: [0, 0.9, -1.2],
    propSpinAxis: 'z',
  },
  gazelle: {
    sceneKey: 'heli_light',
    targetMaxSpanOrLen: 10.6,
    rotY: Math.PI,
    shadowW: 5.5,
    shadowL: 9.2,
    pilotPos: [0.35, 1.15, -1.6],
    propSpinAxis: 'y',
  },
  puma: {
    sceneKey: 'heli_heavy',
    targetMaxSpanOrLen: 14.8,
    rotY: Math.PI,
    shadowW: 7.4,
    shadowL: 12.6,
    pilotPos: [0.48, 1.35, -3.4],
    propSpinAxis: 'y',
  },
  medevacHeli: {
    sceneKey: 'heli_medevac',
    targetMaxSpanOrLen: 12.2,
    rotY: Math.PI,
    shadowW: 6.2,
    shadowL: 10.8,
    pilotPos: [0.38, 1.25, -2.0],
    propSpinAxis: 'y',
  },
  evtol: {
    sceneKey: 'evtol',
    targetMaxSpanOrLen: 10.4,
    rotY: Math.PI / 2,
    shadowW: 7.2,
    shadowL: 8.6,
    pilotPos: [0.32, 1.15, -1.1],
    propSpinAxis: 'y',
    jetNozzles: [
      [-2.79, 1.83, 3.68, 0.24],
      [2.79, 1.83, 3.68, 0.24],
    ],
  },
  heavyDrone: {
    sceneKey: 'heavy_drone',
    targetMaxSpanOrLen: 7.2,
    rotY: Math.PI / 2,
    shadowW: 5.6,
    shadowL: 5.6,
    pilotPos: [0, 0.95, 0],
    propSpinAxis: 'y',
  },
};

interface NormalizedBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  width: number;
  height: number;
  length: number;
  bumperHalfW: number;
  bumperMinZ: number;
  bumperMaxZ: number;
}

function measureScene(scene: THREE.Object3D): { vertices: number; triangles: number } {
  let vertices = 0;
  let triangles = 0;
  scene.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (m.isMesh && m.geometry) {
      const pos = m.geometry.attributes.position;
      if (pos) vertices += pos.count;
      triangles += m.geometry.index ? m.geometry.index.count / 3 : pos ? pos.count / 3 : 0;
    }
  });
  return { vertices, triangles: Math.round(triangles) };
}

type BaseGlbMaterialCache = {
  entries: Map<
    THREE.Material,
    {
      standard?: THREE.MeshStandardMaterial;
      window?: THREE.MeshStandardMaterial;
      wheel?: THREE.MeshStandardMaterial;
      aircraft?: THREE.MeshStandardMaterial;
    }
  >;
  all: Set<THREE.Material>;
};

function createBaseGlbMaterialCache(): BaseGlbMaterialCache {
  return { entries: new Map(), all: new Set() };
}

function copyStandardMaterialProps(src: THREE.MeshStandardMaterial, dst: THREE.MeshStandardMaterial): void {
  dst.name = src.name;
  dst.color.copy(src.color);
  dst.map = src.map;
  dst.normalMap = src.normalMap;
  dst.normalScale.copy(src.normalScale);
  dst.roughnessMap = src.roughnessMap;
  dst.metalnessMap = src.metalnessMap;
  dst.aoMap = src.aoMap;
  dst.aoMapIntensity = src.aoMapIntensity;
  dst.emissive.copy(src.emissive);
  dst.emissiveMap = src.emissiveMap;
  dst.emissiveIntensity = src.emissiveIntensity;
  dst.roughness = src.roughness;
  dst.metalness = src.metalness;
  dst.transparent = src.transparent;
  dst.opacity = src.opacity;
  dst.alphaTest = src.alphaTest;
  dst.side = src.side;
  dst.vertexColors = src.vertexColors;
  dst.envMapIntensity = src.envMapIntensity;
}

export interface VehicleWeatherUniforms {
  uWetness: { value: number };
  uDirt: { value: number };
  uDamage: { value: number };
}

interface VehiclePbrUniforms {
  uWetness: { value: number };
  uDirt: { value: number };
  uDamage: { value: number };
  uMeshToWrapper: { value: THREE.Matrix4 };
  uHalfDims: { value: THREE.Vector3 };
  uPaintTint: { value: THREE.Color };
  uPaintMode: { value: number };
  uPaintRough: { value: number };
}

function attachVehiclePbrAndWeatherShader(
  mat: THREE.MeshStandardMaterial,
  uniforms: VehiclePbrUniforms,
  isPhysical = false,
): void {
  mat.customProgramCacheKey = () => (isPhysical ? 'zero40_car_phys_v5' : 'zero40_car_pbr_v5');
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWetness = uniforms.uWetness;
    shader.uniforms.uDirt = uniforms.uDirt;
    shader.uniforms.uDamage = uniforms.uDamage;
    shader.uniforms.uMeshToWrapper = uniforms.uMeshToWrapper;
    shader.uniforms.uHalfDims = uniforms.uHalfDims;
    shader.uniforms.uPaintTint = uniforms.uPaintTint;
    shader.uniforms.uPaintMode = uniforms.uPaintMode;
    shader.uniforms.uPaintRough = uniforms.uPaintRough;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uDamage;
uniform mat4 uMeshToWrapper;
uniform vec3 uHalfDims;
varying vec3 vVehMeterPos;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vec3 meterPosV = (uMeshToWrapper * vec4(position, 1.0)).xyz;
float dmgAmtV = clamp(uDamage, 0.0, 1.0);
float zStartV = max(0.85, uHalfDims.z * 0.52);
float zEndV = max(zStartV + 0.35, uHalfDims.z * 0.96);
float yLowV = max(0.35, uHalfDims.y * 0.45);
float yHighV = max(yLowV + 0.25, uHalfDims.y * 0.85);
float endMaskV = smoothstep(zStartV, zEndV, abs(meterPosV.z)) * (1.0 - smoothstep(yLowV, yHighV, meterPosV.y));
if (dmgAmtV > 0.02 && endMaskV > 0.01) {
  float waveV = sin(meterPosV.x * 9.5 + meterPosV.z * 6.5);
  float crushV = (0.045 + 0.032 * waveV) * dmgAmtV * endMaskV;
  meterPosV.z -= sign(meterPosV.z) * crushV;
  meterPosV.x -= sign(meterPosV.x) * crushV * 0.45;
  meterPosV.y += waveV * 0.02 * dmgAmtV * endMaskV;
  transformed = (inverse(uMeshToWrapper) * vec4(meterPosV, 1.0)).xyz;
}
vVehMeterPos = meterPosV;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uWetness;
uniform float uDirt;
uniform float uDamage;
uniform vec3 uHalfDims;
uniform vec3 uPaintTint;
uniform float uPaintMode;
uniform float uPaintRough;
varying vec3 vVehMeterPos;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
#ifdef USE_COLOR
vec3 z40Vc = vColor.rgb;
#else
vec3 z40Vc = diffuseColor.rgb;
#endif
float z40Max = max(z40Vc.r, max(z40Vc.g, z40Vc.b));
float z40Min = min(z40Vc.r, min(z40Vc.g, z40Vc.b));
float z40Sat = z40Max - z40Min;
float z40Matte = step(z40Max, 0.13) * step(z40Sat, 0.055);
float z40Glass = clamp(
  step(z40Vc.r * 1.15 + 0.008, z40Vc.b) * step(z40Max, 0.36) * step(0.035, z40Vc.g)
  + step(z40Max, 0.22) * step(0.055, z40Vc.b) * step(0.045, z40Vc.g),
  0.0, 1.0
);
float z40Light = clamp(
  step(0.36, z40Vc.r) * step(z40Vc.g, 0.22) * step(z40Vc.b, 0.22)
  + step(0.55, z40Vc.r) * step(0.32, z40Vc.g) * step(z40Vc.b, 0.18),
  0.0, 1.0
);
float z40TrimOrGlassOrLight = clamp(z40Matte + z40Glass + z40Light, 0.0, 1.0);
if (uPaintMode > 1.5) {
  // Directorate 040: selectively repaint olive/green scout body panels crisp tactical white while preserving bumpers/trim/interior/lights
  float isOlivePanel = step(z40Vc.r + 0.012, z40Vc.g) * step(z40Vc.b + 0.012, z40Vc.g) * step(z40Max, 0.34);
  if (isOlivePanel > 0.5) {
    diffuseColor.rgb = vec3(0.92, 0.94, 0.96) * clamp(0.84 + z40Vc.g * 1.15, 0.84, 1.02);
  }
} else if (uPaintMode > 0.5 && z40TrimOrGlassOrLight < 0.5) {
  float shadeLum = clamp(z40Max * 1.26, 0.42, 1.1);
  diffuseColor.rgb = uPaintTint * shadeLum;
}
float vehNdotV = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
float vehFresnel = pow(1.0 - vehNdotV, 3.0);
if (z40TrimOrGlassOrLight < 0.5) {
  // Metallic automotive paint micro-flake + grazing clearcoat sheen
  float flake = fract(sin(dot(floor(vVehMeterPos * 260.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  diffuseColor.rgb *= (0.97 + smoothstep(0.58, 0.98, flake) * 0.085);
  diffuseColor.rgb += vec3(0.04, 0.048, 0.06) * vehFresnel;
}
if (z40Glass > 0.5) {
  vec3 deepTint = mix(z40Vc, vec3(0.04, 0.08, 0.12), 0.72);
  diffuseColor.rgb = mix(deepTint, vec3(0.32, 0.52, 0.72), vehFresnel * 0.65);
}
// Lower wheel-arch & rocker grounding ambient occlusion
diffuseColor.rgb *= (0.85 + 0.15 * smoothstep(0.06, 0.54, vVehMeterPos.y));
float dirtBand = (1.0 - smoothstep(0.16, 0.72, vVehMeterPos.y)) * clamp(uDirt, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.25, 0.14), dirtBand * 0.58);
float zScuffStart = max(0.85, uHalfDims.z * 0.55);
float zScuffEnd = max(zScuffStart + 0.35, uHalfDims.z * 0.96);
float scuffZone = smoothstep(zScuffStart, zScuffEnd, abs(vVehMeterPos.z)) * (1.0 - smoothstep(0.45, max(0.7, uHalfDims.y * 0.78), vVehMeterPos.y));
float scuffNoise = fract(sin(dot(floor(vVehMeterPos.xz * 18.0), vec2(12.9898, 78.233))) * 43758.5453);
float scuffMask = scuffZone * smoothstep(0.35, 0.85, scuffNoise) * clamp(uDamage, 0.0, 1.0);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.15, 0.14, 0.13), scuffMask * 0.72);
diffuseColor.rgb *= mix(1.0, 0.78, clamp(uWetness, 0.0, 1.0));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
#ifdef USE_COLOR
vec3 z40VcR = vColor.rgb;
#else
vec3 z40VcR = diffuseColor.rgb;
#endif
float z40MaxR = max(z40VcR.r, max(z40VcR.g, z40VcR.b));
float z40MinR = min(z40VcR.r, min(z40VcR.g, z40VcR.b));
float z40MatteR = step(z40MaxR, 0.13) * step(z40MaxR - z40MinR, 0.055);
float z40GlassR = clamp(
  step(z40VcR.r * 1.15 + 0.008, z40VcR.b) * step(z40MaxR, 0.36) * step(0.035, z40VcR.g)
  + step(z40MaxR, 0.22) * step(0.055, z40VcR.b) * step(0.045, z40VcR.g),
  0.0, 1.0
);
float targetRoughR = mix(uPaintRough, 0.74, z40MatteR);
targetRoughR = mix(targetRoughR, 0.045, z40GlassR);
float rainDrop = smoothstep(0.76, 0.96, fract(sin(dot(floor(vVehMeterPos.xz * 65.0), vec2(12.9898, 78.233))) * 43758.5453));
roughnessFactor = mix(targetRoughR, mix(0.11, 0.04, rainDrop), clamp(uWetness, 0.0, 1.0));
roughnessFactor = mix(roughnessFactor, 0.92, (1.0 - smoothstep(0.16, 0.72, vVehMeterPos.y)) * clamp(uDirt, 0.0, 1.0) * 0.75);
float scuffRough = smoothstep(max(0.85, uHalfDims.z * 0.55), max(1.2, uHalfDims.z * 0.96), abs(vVehMeterPos.z)) * clamp(uDamage, 0.0, 1.0);
roughnessFactor = mix(roughnessFactor, 0.88, scuffRough * 0.65);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
#ifdef USE_COLOR
vec3 z40VcM = vColor.rgb;
#else
vec3 z40VcM = diffuseColor.rgb;
#endif
float z40MaxM = max(z40VcM.r, max(z40VcM.g, z40VcM.b));
float z40MinM = min(z40VcM.r, min(z40VcM.g, z40VcM.b));
float z40MatteM = step(z40MaxM, 0.13) * step(z40MaxM - z40MinM, 0.055);
float z40GlassM = clamp(
  step(z40VcM.r * 1.15 + 0.008, z40VcM.b) * step(z40MaxM, 0.36) * step(0.035, z40VcM.g)
  + step(z40MaxM, 0.22) * step(0.055, z40VcM.b) * step(0.045, z40VcM.g),
  0.0, 1.0
);
metalnessFactor = mix(0.46, 0.08, z40MatteM);
metalnessFactor = mix(metalnessFactor, 0.82, z40GlassM);`,
      );
  };
  mat.needsUpdate = true;
}

function attachWheelPbrShader(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'zero40_wheel_pbr_v2';
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
#ifdef USE_COLOR
float wMaxR = max(vColor.r, max(vColor.g, vColor.b));
float isRimR = smoothstep(0.13, 0.26, wMaxR);
roughnessFactor = mix(0.84, 0.16, isRimR);
#endif`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
#ifdef USE_COLOR
float wMaxM = max(vColor.r, max(vColor.g, vColor.b));
float isRimM = smoothstep(0.13, 0.26, wMaxM);
metalnessFactor = mix(0.04, 0.90, isRimM);
#endif`,
      );
  };
  mat.needsUpdate = true;
}

function attachAircraftPbrShader(mat: THREE.MeshStandardMaterial): void {
  mat.customProgramCacheKey = () => 'zero40_air_pbr_v3';
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vAirObjPos;
varying vec3 vAirObjNorm;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vAirObjPos = position;
vAirObjNorm = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vAirObjPos;
varying vec3 vAirObjNorm;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
#ifdef USE_COLOR
vec3 aVc = vColor.rgb;
float aMax = max(aVc.r, max(aVc.g, aVc.b));
float aGlass = clamp(
  step(aVc.r * 1.12 + 0.008, aVc.b) * step(aMax, 0.36) * step(0.03, aVc.g)
  + step(aMax, 0.22) * step(0.05, aVc.b) * step(0.04, aVc.g),
  0.0, 1.0
);
if (aGlass > 0.5) {
  float aFres = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vAirObjNorm))), 2.6);
  vec3 canopyTint = mix(vec3(0.03, 0.07, 0.12), vec3(0.24, 0.34, 0.42), aFres * 0.72);
  diffuseColor.rgb = mix(aVc, canopyTint, 0.7);
} else {
  // Circumferential fuselage ring frames + longitudinal stringers + staggered rivet seams
  float ringPhase = abs(fract(vAirObjPos.z * 1.65) - 0.5);
  float strPhase = abs(fract((vAirObjPos.x * 2.1 + vAirObjPos.y * 1.75)) - 0.5);
  float seam = 1.0 - smoothstep(0.465, 0.494, max(ringPhase, strPhase));
  float rivetBand = smoothstep(0.44, 0.468, max(ringPhase, strPhase)) * (1.0 - smoothstep(0.468, 0.485, max(ringPhase, strPhase)));
  float rivetDot = step(0.55, sin(vAirObjPos.z * 48.0 + vAirObjPos.x * 38.0));
  float panelHash = fract(sin(dot(floor(vec2(vAirObjPos.z * 1.65, vAirObjPos.x * 2.1 + vAirObjPos.y * 1.75)), vec2(12.9898, 78.233))) * 43758.5453);
  diffuseColor.rgb *= (0.92 + seam * 0.08 - rivetBand * rivetDot * 0.035) * (0.955 + panelHash * 0.065);
  // Subtle warm titanium exhaust heat tint near aft fuselage/nacelles
  float aftHeat = smoothstep(2.4, 5.4, vAirObjPos.z) * smoothstep(0.2, 0.7, aMax);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.06, 0.96, 0.86), aftHeat * 0.28);
}
#endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
#ifdef USE_COLOR
vec3 aVcR = vColor.rgb;
float aMaxR = max(aVcR.r, max(aVcR.g, aVcR.b));
float aGlassR = clamp(
  step(aVcR.r * 1.12 + 0.008, aVcR.b) * step(aMaxR, 0.36) * step(0.03, aVcR.g)
  + step(aMaxR, 0.22) * step(0.05, aVcR.b) * step(0.04, aVcR.g),
  0.0, 1.0
);
float aTyreR = step(aMaxR, 0.12) * step(aMaxR - min(aVcR.r, min(aVcR.g, aVcR.b)), 0.04);
float ringR = abs(fract(vAirObjPos.z * 1.65) - 0.5);
float microRough = 0.2 + 0.06 * smoothstep(0.42, 0.495, ringR);
roughnessFactor = mix(microRough, 0.78, aTyreR);
roughnessFactor = mix(roughnessFactor, 0.038, aGlassR);
#endif`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `#include <metalnessmap_fragment>
#ifdef USE_COLOR
vec3 aVcM = vColor.rgb;
float aMaxM = max(aVcM.r, max(aVcM.g, aVcM.b));
float aGlassM = clamp(
  step(aVcM.r * 1.12 + 0.008, aVcM.b) * step(aMaxM, 0.36) * step(0.03, aVcM.g)
  + step(aMaxM, 0.22) * step(0.05, aVcM.b) * step(0.04, aVcM.g),
  0.0, 1.0
);
float aTyreM = step(aMaxM, 0.12) * step(aMaxM - min(aVcM.r, min(aVcM.g, aVcM.b)), 0.04);
float aftMet = smoothstep(2.4, 5.4, vAirObjPos.z) * 0.18;
metalnessFactor = mix(0.54 + aftMet, 0.05, aTyreM);
metalnessFactor = mix(metalnessFactor, 0.84, aGlassM);
#endif`,
      );
  };
  mat.needsUpdate = true;
}

let sharedPlateGeo: THREE.PlaneGeometry | null = null;
let sharedHousingGeo: THREE.BoxGeometry | null = null;
let sharedProjectorGeo: THREE.CylinderGeometry | null = null;
let sharedDrlGeo: THREE.BoxGeometry | null = null;
let sharedIndicatorGeo: THREE.BoxGeometry | null = null;
let sharedExhaustGeo: THREE.CylinderGeometry | null = null;
let sharedNavGeo: THREE.SphereGeometry | null = null;
let sharedDiscGeo: THREE.CircleGeometry | null = null;
let sharedJetConeGeo: THREE.ConeGeometry | null = null;

let sharedTrafficPlateMat: THREE.MeshStandardMaterial | null = null;
let sharedChromeMat: THREE.MeshStandardMaterial | null = null;
let sharedDarkTrimMat: THREE.MeshStandardMaterial | null = null;
let sharedAmberIndMat: THREE.MeshStandardMaterial | null = null;
let sharedReverseLampMat: THREE.MeshStandardMaterial | null = null;
let sharedRotorBlurTex: THREE.CanvasTexture | null = null;

function getSharedPlateGeo(): THREE.PlaneGeometry {
  if (!sharedPlateGeo) sharedPlateGeo = new THREE.PlaneGeometry(0.68, 0.19);
  return sharedPlateGeo;
}

function getSharedHousingGeo(): THREE.BoxGeometry {
  if (!sharedHousingGeo) sharedHousingGeo = new THREE.BoxGeometry(0.34, 0.11, 0.05);
  return sharedHousingGeo;
}

function getSharedProjectorGeo(): THREE.CylinderGeometry {
  if (!sharedProjectorGeo) {
    sharedProjectorGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.056, 10);
    sharedProjectorGeo.rotateX(Math.PI / 2);
  }
  return sharedProjectorGeo;
}

function getSharedDrlGeo(): THREE.BoxGeometry {
  if (!sharedDrlGeo) sharedDrlGeo = new THREE.BoxGeometry(0.32, 0.032, 0.058);
  return sharedDrlGeo;
}

function getSharedIndicatorGeo(): THREE.BoxGeometry {
  if (!sharedIndicatorGeo) sharedIndicatorGeo = new THREE.BoxGeometry(0.09, 0.09, 0.055);
  return sharedIndicatorGeo;
}

function getSharedExhaustGeo(): THREE.CylinderGeometry {
  if (!sharedExhaustGeo) {
    sharedExhaustGeo = new THREE.CylinderGeometry(0.05, 0.056, 0.18, 10);
    sharedExhaustGeo.rotateX(Math.PI / 2);
  }
  return sharedExhaustGeo;
}

function getSharedNavGeo(): THREE.SphereGeometry {
  if (!sharedNavGeo) sharedNavGeo = new THREE.SphereGeometry(0.085, 8, 8);
  return sharedNavGeo;
}

function getSharedDiscGeo(): THREE.CircleGeometry {
  if (!sharedDiscGeo) sharedDiscGeo = new THREE.CircleGeometry(1, 24);
  return sharedDiscGeo;
}

function getSharedJetConeGeo(): THREE.ConeGeometry {
  if (!sharedJetConeGeo) {
    sharedJetConeGeo = new THREE.ConeGeometry(0.24, 1.0, 12, 1, true);
    sharedJetConeGeo.rotateX(Math.PI / 2);
    sharedJetConeGeo.translate(0, 0, 0.5);
  }
  return sharedJetConeGeo;
}

function getSharedChromeMat(): THREE.MeshStandardMaterial {
  if (!sharedChromeMat) {
    sharedChromeMat = new THREE.MeshStandardMaterial({
      color: 0xdbe3ec,
      roughness: 0.18,
      metalness: 0.9,
      envMapIntensity: 1.5,
    });
    sharedChromeMat.userData.sharedMat = true;
  }
  return sharedChromeMat;
}

function getSharedDarkTrimMat(): THREE.MeshStandardMaterial {
  if (!sharedDarkTrimMat) {
    sharedDarkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.58,
      metalness: 0.25,
    });
    sharedDarkTrimMat.userData.sharedMat = true;
  }
  return sharedDarkTrimMat;
}

function getSharedAmberIndMat(): THREE.MeshStandardMaterial {
  if (!sharedAmberIndMat) {
    sharedAmberIndMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    sharedAmberIndMat.userData.sharedMat = true;
  }
  return sharedAmberIndMat;
}

function getSharedReverseLampMat(): THREE.MeshStandardMaterial {
  if (!sharedReverseLampMat) {
    sharedReverseLampMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.3,
      roughness: 0.16,
    });
    sharedReverseLampMat.userData.sharedMat = true;
  }
  return sharedReverseLampMat;
}

function getSharedRotorBlurTex(): THREE.CanvasTexture | null {
  if (sharedRotorBlurTex) return sharedRotorBlurTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    const cx = 128;
    const cy = 128;
    const grad = ctx.createRadialGradient(cx, cy, 12, cx, cy, 126);
    grad.addColorStop(0.0, 'rgba(30, 41, 59, 0.0)');
    grad.addColorStop(0.18, 'rgba(148, 163, 184, 0.18)');
    grad.addColorStop(0.55, 'rgba(203, 213, 225, 0.28)');
    grad.addColorStop(0.84, 'rgba(226, 232, 240, 0.42)');
    grad.addColorStop(0.95, 'rgba(250, 204, 21, 0.45)');
    grad.addColorStop(1.0, 'rgba(250, 204, 21, 0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 126, 0, Math.PI * 2);
    ctx.fill();

    // Subtle radial swept blade streaks
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.22)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const a0 = (i * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(cx, cy, 88, a0, a0 + 0.36);
      ctx.stroke();
    }
  }
  sharedRotorBlurTex = new THREE.CanvasTexture(c);
  sharedRotorBlurTex.colorSpace = THREE.SRGBColorSpace;
  return sharedRotorBlurTex;
}

let sharedNavLensGeo: THREE.SphereGeometry | null = null;
let sharedAvionicsMat: THREE.MeshStandardMaterial | null = null;
let sharedTurbofanFaceMat: THREE.MeshStandardMaterial | null = null;
let sharedHeatMetalMat: THREE.MeshStandardMaterial | null = null;
let sharedClearLensMat: THREE.MeshPhysicalMaterial | null = null;

function getSharedNavLensGeo(): THREE.SphereGeometry {
  if (!sharedNavLensGeo) sharedNavLensGeo = new THREE.SphereGeometry(0.112, 10, 8);
  return sharedNavLensGeo;
}

function getSharedHeatMetalMat(): THREE.MeshStandardMaterial {
  if (!sharedHeatMetalMat) {
    sharedHeatMetalMat = new THREE.MeshStandardMaterial({
      color: 0x6b5c52,
      roughness: 0.24,
      metalness: 0.88,
      envMapIntensity: 1.45,
    });
    sharedHeatMetalMat.userData.sharedMat = true;
  }
  return sharedHeatMetalMat;
}

function getSharedClearLensMat(): THREE.MeshPhysicalMaterial {
  if (!sharedClearLensMat) {
    sharedClearLensMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      roughness: 0.06,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    sharedClearLensMat.userData.sharedMat = true;
  }
  return sharedClearLensMat;
}

function getSharedAvionicsMat(): THREE.MeshStandardMaterial {
  if (!sharedAvionicsMat) {
    let tex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 192;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#070b12';
        ctx.fillRect(0, 0, 512, 192);
        // Twin PFD Artificial Horizons (left + right displays)
        for (const px of [12, 344]) {
          ctx.fillStyle = '#0284c7';
          ctx.fillRect(px, 16, 156, 78);
          ctx.fillStyle = '#78350f';
          ctx.fillRect(px, 94, 156, 82);
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(px + 8, 94);
          ctx.lineTo(px + 148, 94);
          ctx.stroke();
          // Pitch ladder & airspeed/altimeter tapes
          ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
          ctx.fillRect(px + 4, 24, 24, 140);
          ctx.fillRect(px + 128, 24, 24, 140);
          ctx.strokeStyle = '#22c55e';
          ctx.lineWidth = 2;
          ctx.strokeRect(px, 16, 156, 160);
        }
        // Center MFD: Lilongwe radar sweep & twin engine N1/EGT arc gauges
        ctx.fillStyle = '#051520';
        ctx.fillRect(182, 16, 148, 160);
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 2;
        ctx.strokeRect(182, 16, 148, 160);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.beginPath();
        ctx.arc(256, 108, 48, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(256, 108, 28, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        for (const [gx, col] of [
          [214, '#22c55e'],
          [298, '#f59e0b'],
        ] as Array<[number, string]>) {
          ctx.strokeStyle = col;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(gx, 46, 18, Math.PI * 0.75, Math.PI * 2.05);
          ctx.stroke();
        }
      }
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    sharedAvionicsMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      ...(tex
        ? { map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.92 }
        : { emissive: 0x0b6570, emissiveIntensity: 0.6 }),
      roughness: 0.16,
      metalness: 0.12,
    });
    sharedAvionicsMat.userData.sharedMat = true;
  }
  return sharedAvionicsMat;
}

function getSharedTurbofanFaceMat(): THREE.MeshStandardMaterial {
  if (!sharedTurbofanFaceMat) {
    let tex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (ctx) {
        const cx = 128;
        const cy = 128;
        ctx.fillStyle = '#090d14';
        ctx.fillRect(0, 0, 256, 256);
        for (let i = 0; i < 22; i++) {
          const a = (i * Math.PI * 2) / 22;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.rotate(a);
          const g = ctx.createLinearGradient(0, -10, 118, 12);
          g.addColorStop(0, '#1e293b');
          g.addColorStop(0.55, '#64748b');
          g.addColorStop(1, '#334155');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(24, -4);
          ctx.lineTo(118, -11);
          ctx.lineTo(116, 7);
          ctx.lineTo(24, 5);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        // Dark titanium spinner cone + white spiral safety stripe
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(cx, cy, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx - 4, cy, 18, 0.2, Math.PI * 1.45);
        ctx.stroke();
      }
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    sharedTurbofanFaceMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: tex ? 0xffffff : 0x334155,
      roughness: 0.24,
      metalness: 0.85,
      envMapIntensity: 1.35,
    });
    sharedTurbofanFaceMat.userData.sharedMat = true;
  }
  return sharedTurbofanFaceMat;
}

function getSharedTrafficPlateMat(): THREE.MeshStandardMaterial {
  if (!sharedTrafficPlateMat) {
    let tex: THREE.CanvasTexture | null = null;
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 64;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 256, 64);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, 250, 58);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 34px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LL 284 MW', 128, 34);
      }
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
    }
    sharedTrafficPlateMat = new THREE.MeshStandardMaterial({
      map: tex,
      color: tex ? 0xffffff : 0xf1f5f9,
      roughness: 0.45,
    });
    sharedTrafficPlateMat.userData.sharedMat = true;
  }
  return sharedTrafficPlateMat;
}

function attachVehicleLights(
  wrapper: THREE.Group,
  bounds: NormalizedBounds,
  lightY: number,
  brakeMat: THREE.MeshStandardMaterial,
  options?: { dualExhaust?: boolean; trimScale?: number },
): { headlightMat: THREE.MeshStandardMaterial } {
  const halfLen = Math.max(1.2, Math.min(bounds.maxZ, bounds.bumperMaxZ));
  const frontZ = -Math.max(1.2, Math.min(-bounds.minZ, -bounds.bumperMinZ));
  const halfW = Math.max(0.7, bounds.bumperHalfW);

  const housingGeo = getSharedHousingGeo();
  const projectorGeo = getSharedProjectorGeo();
  const drlGeo = getSharedDrlGeo();
  const indGeo = getSharedIndicatorGeo();
  const exhaustGeo = getSharedExhaustGeo();

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.9,
    roughness: 0.12,
    metalness: 0.25,
  });
  headlightMat.userData.sharedMat = false;

  const darkBezelMat = getSharedDarkTrimMat();
  const chromeMat = getSharedChromeMat();
  const amberMat = getSharedAmberIndMat();
  const reverseMat = getSharedReverseLampMat();

  const xOff = Math.max(0.45, halfW * 0.68);
  const indOff = Math.min(halfW - 0.08, xOff + 0.19);
  const frontFaceZ = frontZ + 0.025;
  const rearFaceZ = halfLen - 0.025;

  for (const sign of [-1, 1] as const) {
    // Headlight dark bezel + dual projector optics + chrome rings + LED DRL strip + amber corner indicator
    const bezel = new THREE.Mesh(housingGeo, darkBezelMat);
    bezel.userData.sharedGeo = true;
    bezel.position.set(sign * xOff, lightY, frontFaceZ);

    const projOuter = new THREE.Mesh(projectorGeo, headlightMat);
    projOuter.userData.sharedGeo = true;
    projOuter.position.set(sign * (xOff + 0.06), lightY + 0.015, frontFaceZ - 0.012);

    const projInner = new THREE.Mesh(projectorGeo, headlightMat);
    projInner.userData.sharedGeo = true;
    projInner.position.set(sign * (xOff - 0.06), lightY + 0.015, frontFaceZ - 0.012);

    const opticRim = new THREE.Mesh(drlGeo, chromeMat);
    opticRim.userData.sharedGeo = true;
    opticRim.position.set(sign * xOff, lightY + 0.052, frontFaceZ - 0.010);

    const drl = new THREE.Mesh(drlGeo, headlightMat);
    drl.userData.sharedGeo = true;
    drl.position.set(sign * xOff, lightY - 0.052, frontFaceZ - 0.015);

    const fInd = new THREE.Mesh(indGeo, amberMat);
    fInd.userData.sharedGeo = true;
    fInd.position.set(sign * indOff, lightY, frontFaceZ + 0.012);

    // Smoked rear taillight bezel + LED tail bar + reverse lamp + metallic exhaust pipe
    const rBezel = new THREE.Mesh(housingGeo, darkBezelMat);
    rBezel.userData.sharedGeo = true;
    rBezel.scale.set(1.08, 1.15, 0.9);
    rBezel.position.set(sign * xOff, lightY + 0.06, rearFaceZ - 0.01);

    const rLamp = new THREE.Mesh(housingGeo, brakeMat);
    rLamp.userData.sharedGeo = true;
    rLamp.position.set(sign * xOff, lightY + 0.06, rearFaceZ);

    const rRev = new THREE.Mesh(indGeo, reverseMat);
    rRev.userData.sharedGeo = true;
    rRev.position.set(sign * Math.max(0.28, xOff - 0.19), lightY + 0.06, rearFaceZ + 0.008);

    wrapper.add(bezel, projOuter, projInner, opticRim, drl, fInd, rBezel, rLamp, rRev);

    if (options?.dualExhaust !== false) {
      const pipe = new THREE.Mesh(exhaustGeo, chromeMat);
      pipe.userData.sharedGeo = true;
      pipe.scale.setScalar(options?.trimScale ?? 1.0);
      pipe.position.set(sign * Math.max(0.38, halfW * 0.56), 0.25, rearFaceZ + 0.05);
      wrapper.add(pipe);
    }
  }

  wrapper.userData.headlightMat = headlightMat;
  wrapper.userData.brakeMat = brakeMat;
  return { headlightMat };
}

function getHierarchyTag(obj: THREE.Object3D, stopAt: THREE.Object3D): {
  tag: string;
  isWheel: boolean;
  isCaliper: boolean;
  isGear: boolean;
  isRotor: boolean;
} {
  const parts: string[] = [];
  let isWheel = false;
  let isCaliper = false;
  let isGear = false;
  let isRotor = false;
  let cur: THREE.Object3D | null = obj;
  while (cur && cur !== stopAt) {
    if (cur.name) {
      const ln = cur.name.toLowerCase();
      parts.push(cur.name);
      if (/^(wheel|tyre|tire)/i.test(ln)) isWheel = true;
      if (/^(caliper|brake|rotor-disc)/i.test(ln)) isCaliper = true;
      if (/^(gear|steer-nose)/i.test(ln)) isGear = true;
      if (/^(prop|rotor|fan|aw101_propellar|aw101_backrotor|tail-fan)/i.test(ln)) isRotor = true;
    }
    cur = cur.parent;
  }
  return { tag: parts.join(' '), isWheel, isCaliper, isGear, isRotor };
}

function isExteriorPaintCandidate(
  hierarchyTag: string,
  mat: THREE.MeshStandardMaterial,
  isWheel: boolean,
  isCaliper: boolean,
): boolean {
  if (isWheel || isCaliper) return false;
  if (mat.map) return false;
  const tag = `${hierarchyTag} ${mat.name}`;
  if (/tire|tyre|wheel|rim|rubber|brake|caliper|exhaust|chrome|trim|grille|grill|interior|seat|dash|light|lamp|beacon|headlight|taillight|indicator|chassis|under|glass|window|windscreen|windshield|canopy|cockpit|transparent/i.test(tag)) {
    return false;
  }
  return true;
}

const MANIFEST_URL_MAP = new Map<string, string>(GLB_ASSET_MANIFEST);

function disposeGroupResources(group: THREE.Object3D, includeShared = false): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  group.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh) return;
    if (m.geometry && (includeShared || !m.userData.sharedGeo)) {
      geos.add(m.geometry);
    }
    if (Array.isArray(m.material)) {
      for (const mat of m.material) {
        if (mat && (includeShared || !mat.userData?.sharedMat)) mats.add(mat);
      }
    } else if (m.material && (includeShared || !m.material.userData?.sharedMat)) {
      mats.add(m.material);
    }
  });
  geos.forEach((g) => g.dispose());
  mats.forEach((mat) => mat.dispose());
}

function addGlbContactShadow(
  parent: THREE.Group,
  tex: THREE.CanvasTexture,
  w: number,
  l: number,
  opacity = 0.62,
): void {
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
  shadow.name = 'glb_contact_shadow';
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  parent.add(shadow);
}

/**
 * Loads requested 3D .glb assets (or the full manifest if omitted) with Meshopt decompression,
 * and supports incremental on-demand streaming via bundle.ensureKeys().
 */
export async function loadGlbAssetBundle(initialKeys?: string[]): Promise<GlbAssetBundle | null> {
  if (typeof window === 'undefined') return null;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);

  try {
    const scenes: Record<string, THREE.Group> = {};
    const stats: GlbAssetStats[] = [];
    const loadedKeys = new Set<string>();
    const inFlight = new Map<string, Promise<GlbAssetStats | null>>();
    const baseMatCache = createBaseGlbMaterialCache();

    const loadSingleKey = (key: string): Promise<GlbAssetStats | null> => {
      if (loadedKeys.has(key) && scenes[key]) {
        return Promise.resolve(null);
      }
      const existingPromise = inFlight.get(key);
      if (existingPromise) return existingPromise;

      const url = MANIFEST_URL_MAP.get(key);
      if (!url) return Promise.resolve(null);

      const p = (async (): Promise<GlbAssetStats | null> => {
        try {
          const t0 = performance.now();
          const gltf = await loader.loadAsync(url);
          const dt = performance.now() - t0;
          const m = measureScene(gltf.scene);
          scenes[key] = gltf.scene;
          loadedKeys.add(key);
          const entry: GlbAssetStats = {
            key,
            url,
            loadDecodeMs: Number(dt.toFixed(2)),
            vertices: m.vertices,
            triangles: m.triangles,
          };
          stats.push(entry);
          return entry;
        } catch (error) {
          // Missing or failed assets should be visible during development instead of silently
          // leaving the game on placeholder geometry.
          if (import.meta.env.DEV) {
            console.warn(`[ZERO40] Could not load 3D asset "${key}" from ${url}.`, error);
          }
          return null;
        } finally {
          inFlight.delete(key);
        }
      })();
      inFlight.set(key, p);
      return p;
    };

    const ensureKeys = async (keys: string[]): Promise<GlbAssetStats[]> => {
      const unique = Array.from(new Set(keys)).filter((k) => MANIFEST_URL_MAP.has(k));
      if (unique.length === 0) return [];
      const results = await Promise.all(unique.map((k) => loadSingleKey(k)));
      const loaded = results.filter((r): r is GlbAssetStats => r !== null);
      if (scenes.car_gt3) bundle.playerCarScene = scenes.car_gt3;
      // Prefer the dedicated Malawi hero assets; generic fleet GLBs remain safe fallbacks.
      if (scenes.police_990 || scenes.car_police) {
        bundle.police990Scene = scenes.police_990 || scenes.car_police;
      }
      if (scenes.directorate_040 || scenes.car_scout_4x4) {
        bundle.directorate040Scene = scenes.directorate_040 || scenes.car_scout_4x4;
      }
      if (scenes.dornier_228 || scenes.regional_turboprop) bundle.dornier228Scene = scenes.dornier_228 || scenes.regional_turboprop;
      return loaded;
    };

    const bundle: GlbAssetBundle = {
      scenes,
      playerCarScene: undefined,
      police990Scene: undefined,
      directorate040Scene: undefined,
      dornier228Scene: undefined,
      stats,
      loadedKeys,
      ensureKeys,
      getBaseMaterialCache: () => baseMatCache,
      dispose: () => {
        Object.values(scenes).forEach((s) => disposeGroupResources(s, true));
        baseMatCache.all.forEach((mat) => mat.dispose());
        baseMatCache.all.clear();
        baseMatCache.entries.clear();
      },
    };

    const keysToFetch =
      initialKeys && initialKeys.length > 0
        ? initialKeys
        : GLB_ASSET_MANIFEST.map(([k]) => k);
    await ensureKeys(keysToFetch);

    if (stats.length === 0) return null;
    return bundle;
  } catch {
    return null;
  }
}

function measureNormalizedBounds(inner: THREE.Group): NormalizedBounds {
  inner.updateMatrixWorld(true);
  const fullBox = new THREE.Box3().setFromObject(inner);
  const width = Math.max(0.5, fullBox.max.x - fullBox.min.x);
  const height = Math.max(0.5, fullBox.max.y - fullBox.min.y);
  const length = Math.max(0.5, fullBox.max.z - fullBox.min.z);

  let bumperMinX = Infinity;
  let bumperMaxX = -Infinity;
  let bumperMinZ = Infinity;
  let bumperMaxZ = -Infinity;
  const v = new THREE.Vector3();
  const minBandY = height * 0.18;
  const maxBandY = height * 0.62;

  inner.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    const pos = m.geometry.attributes.position;
    const step = pos.count > 1200 ? 3 : 1;
    for (let i = 0; i < pos.count; i += step) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      if (v.y >= minBandY && v.y <= maxBandY) {
        if (v.x < bumperMinX) bumperMinX = v.x;
        if (v.x > bumperMaxX) bumperMaxX = v.x;
        if (v.z < bumperMinZ) bumperMinZ = v.z;
        if (v.z > bumperMaxZ) bumperMaxZ = v.z;
      }
    }
  });

  if (!Number.isFinite(bumperMinX)) {
    bumperMinX = fullBox.min.x;
    bumperMaxX = fullBox.max.x;
    bumperMinZ = fullBox.min.z;
    bumperMaxZ = fullBox.max.z;
  }

  return {
    minX: fullBox.min.x,
    maxX: fullBox.max.x,
    minY: fullBox.min.y,
    maxY: fullBox.max.y,
    minZ: fullBox.min.z,
    maxZ: fullBox.max.z,
    width,
    height,
    length,
    bumperHalfW: Math.max(0.6, (bumperMaxX - bumperMinX) * 0.5),
    bumperMinZ,
    bumperMaxZ,
  };
}

/**
 * Normalizes a cloned GLB scene so its nose/front points toward -Z,
 * its XZ center sits at (0, *, 0), and its lowest vertex sits at y = 0.
 */
function buildNormalizedGlbWrapper(
  source: THREE.Group,
  options: {
    rotY?: number;
    targetMaxHoriz?: number;
    uniformScale?: number;
    aspectScale?: [number, number, number];
    groundOnZero?: boolean;
    tintHex?: number;
    paintMode?: number; // 0 = natural, 1 = tintHex, 2 = Directorate 040 white selective
    paintRoughness?: number;
    roughnessMap?: THREE.Texture;
    clearcoat?: number;
    trackWeather?: boolean;
    isAircraft?: boolean;
    matCache?: BaseGlbMaterialCache;
  },
): THREE.Group {
  const clone = source.clone(true);
  const inner = new THREE.Group();
  inner.add(clone);
  const weatherUniforms: VehicleWeatherUniforms | null = options.trackWeather
    ? { uWetness: { value: 0 }, uDirt: { value: 0 }, uDamage: { value: 0 } }
    : null;

  if (options.rotY) {
    clone.rotation.y = options.rotY;
  }

  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const size = new THREE.Vector3();
  box.getSize(size);

  let scale = options.uniformScale ?? 1.0;
  if (options.targetMaxHoriz && options.targetMaxHoriz > 0) {
    const maxHoriz = Math.max(size.x, size.z, 0.01);
    scale = options.targetMaxHoriz / maxHoriz;
  }

  clone.scale.multiplyScalar(scale);
  if (options.aspectScale) {
    clone.scale.x *= options.aspectScale[0];
    clone.scale.y *= options.aspectScale[1];
    clone.scale.z *= options.aspectScale[2];
  }
  inner.updateMatrixWorld(true);

  const scaledBox = new THREE.Box3().setFromObject(inner);
  const scaledCenter = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);

  clone.position.x -= scaledCenter.x;
  clone.position.z -= scaledCenter.z;
  if (options.groundOnZero !== false) {
    clone.position.y -= scaledBox.min.y;
  }

  const bounds = measureNormalizedBounds(inner);
  inner.userData.bounds = bounds;
  const halfDims = new THREE.Vector3(bounds.width * 0.5, bounds.height, bounds.length * 0.5);

  const sharedWetness = weatherUniforms ? weatherUniforms.uWetness : { value: 0 };
  const sharedDirt = weatherUniforms ? weatherUniforms.uDirt : { value: 0 };
  const sharedDamage = weatherUniforms ? weatherUniforms.uDamage : { value: 0 };

  const getCachedBaseStd = (
    srcMat: THREE.MeshStandardMaterial,
    kind: 'standard' | 'window' | 'wheel' | 'aircraft',
  ): THREE.MeshStandardMaterial => {
    const configure = (dst: THREE.MeshStandardMaterial) => {
      copyStandardMaterialProps(srcMat, dst);
      if (kind === 'window') {
        dst.roughness = 0.05;
        dst.metalness = 0.75;
        dst.envMapIntensity = 1.75;
        if (!dst.map && (!dst.vertexColors || /transparent/i.test(dst.name))) {
          dst.color.setHex(0x13222e);
        }
        if (/transparent/i.test(dst.name)) {
          dst.transparent = true;
          dst.opacity = 0.54;
          dst.depthWrite = false;
        }
      } else if (kind === 'wheel') {
        dst.roughness = 0.55;
        dst.metalness = 0.25;
        dst.envMapIntensity = 1.15;
        if (dst.vertexColors) attachWheelPbrShader(dst);
      } else if (kind === 'aircraft') {
        dst.roughness = dst.map ? Math.min(0.34, Math.max(0.22, dst.roughness)) : 0.26;
        dst.metalness = dst.map ? Math.max(0.32, dst.metalness) : 0.45;
        dst.envMapIntensity = 1.4;
        if (dst.vertexColors) attachAircraftPbrShader(dst);
      } else {
        if (options.roughnessMap && !dst.map && !dst.roughnessMap) {
          dst.roughnessMap = options.roughnessMap;
        }
        dst.roughness = options.paintRoughness ?? 0.26;
        dst.metalness = 0.4;
        dst.envMapIntensity = 1.38;
      }
    };

    if (!options.matCache) {
      const base = new THREE.MeshStandardMaterial();
      configure(base);
      return base;
    }

    let rec = options.matCache.entries.get(srcMat);
    if (!rec) {
      rec = {};
      options.matCache.entries.set(srcMat, rec);
    }
    if (!rec[kind]) {
      const m = new THREE.MeshStandardMaterial();
      configure(m);
      m.userData.sharedMat = true;
      rec[kind] = m;
      options.matCache.all.add(m);
    }
    return rec[kind]!;
  };

  clone.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.userData.sharedGeo = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    const { tag, isWheel, isCaliper } = getHierarchyTag(mesh, inner);
    const meshIsWindow = /glass|windscreen|windshield|window|canopy|cockpit/i.test(tag);
    const meshToWrapper = mesh.matrixWorld.clone();

    const applyMatPolish = (mat: THREE.Material): THREE.Material => {
      const m = mat as THREE.MeshStandardMaterial;
      if (!m || !m.isMeshStandardMaterial) return mat;

      const matIsWindow = meshIsWindow || /glass|windscreen|windshield|window|canopy|cockpit|transparent/i.test(m.name);
      if (matIsWindow) {
        return getCachedBaseStd(m, 'window');
      }
      if (isWheel) {
        return getCachedBaseStd(m, 'wheel');
      }
      if (options.isAircraft) {
        return getCachedBaseStd(m, 'aircraft');
      }
      if (isCaliper) {
        const calMat = getCachedBaseStd(m, 'standard').clone();
        calMat.roughness = 0.24;
        calMat.metalness = 0.68;
        calMat.userData.sharedMat = false;
        return calMat;
      }

      const baseStd = getCachedBaseStd(m, 'standard');
      const exteriorPaint = isExteriorPaintCandidate(tag, baseStd, isWheel, isCaliper);
      const paintMode =
        options.paintMode !== undefined
          ? options.paintMode
          : options.tintHex !== undefined
            ? 1
            : 0;
      const needsClearcoat = (options.clearcoat ?? 0) > 0 && exteriorPaint;
      const needsPbrCarShader = exteriorPaint && baseStd.vertexColors;
      const needsTint = paintMode > 0 && exteriorPaint;

      if (!needsClearcoat && !needsPbrCarShader && !needsTint && !weatherUniforms) {
        return baseStd;
      }

      const paintColor = new THREE.Color(options.tintHex ?? 0xffffff);
      const carUniforms: VehiclePbrUniforms = {
        uWetness: sharedWetness,
        uDirt: sharedDirt,
        uDamage: sharedDamage,
        uMeshToWrapper: { value: meshToWrapper },
        uHalfDims: { value: halfDims },
        uPaintTint: { value: paintColor },
        uPaintMode: { value: paintMode },
        uPaintRough: { value: options.paintRoughness ?? (needsClearcoat ? 0.18 : 0.25) },
      };

      if (needsClearcoat) {
        const phys = new THREE.MeshPhysicalMaterial();
        copyStandardMaterialProps(baseStd, phys);
        phys.clearcoat = options.clearcoat!;
        phys.clearcoatRoughness = 0.08;
        phys.roughness = options.paintRoughness ?? 0.18;
        phys.metalness = 0.44;
        phys.envMapIntensity = 1.5;
        phys.userData.sharedMat = false;
        if (phys.vertexColors) {
          attachVehiclePbrAndWeatherShader(phys, carUniforms, true);
        } else if (options.tintHex !== undefined) {
          phys.color.setHex(options.tintHex);
        }
        return phys;
      }

      const cloned = baseStd.clone();
      cloned.userData.sharedMat = false;
      if (cloned.vertexColors) {
        attachVehiclePbrAndWeatherShader(cloned, carUniforms, false);
      } else if (options.tintHex !== undefined && paintMode === 1) {
        cloned.color.setHex(options.tintHex);
      }
      return cloned;
    };

    if (Array.isArray(mesh.material)) {
      mesh.material = mesh.material.map(applyMatPolish);
    } else if (mesh.material) {
      mesh.material = applyMatPolish(mesh.material);
    }
  });

  if (weatherUniforms) {
    inner.userData.weatherUniforms = weatherUniforms;
  }
  inner.name = 'glb_visual';
  return inner;
}

const HERO_NEG_Z_GROUND_KEYS = new Set(['police_990', 'directorate_040', 'player_car']);

function getGroundGlbRotY(sceneKey: string): number {
  return HERO_NEG_Z_GROUND_KEYS.has(sceneKey) ? 0 : Math.PI;
}

const _wheelRootInvQuat = new THREE.Quaternion();
const _wheelWorldQuat = new THREE.Quaternion();
const _wheelAxisX = new THREE.Vector3();

function collectPolyforkWheels(root: THREE.Object3D): {
  wheels: THREE.Mesh[];
  frontSteerPivots: THREE.Group[];
} {
  const wheels: THREE.Mesh[] = [];
  const frontSteerPivots: THREE.Group[] = [];
  root.updateMatrixWorld(true);
  root.getWorldQuaternion(_wheelRootInvQuat).invert();

  for (const name of ['steer-fl', 'steer-fr', 'frontSteerPivot_0', 'frontSteerPivot_1']) {
    const piv = root.getObjectByName(name) as THREE.Group | undefined;
    if (piv && !frontSteerPivots.includes(piv)) frontSteerPivots.push(piv);
  }
  for (const name of ['wheel-fl', 'wheel-fr', 'wheel-rl', 'wheel-rr', 'wheel_FL', 'wheel_FR', 'wheel_RL', 'wheel_RR']) {
    const w = root.getObjectByName(name);
    if (w && !wheels.includes(w as THREE.Mesh)) {
      w.getWorldQuaternion(_wheelWorldQuat);
      _wheelWorldQuat.premultiply(_wheelRootInvQuat);
      _wheelAxisX.set(1, 0, 0).applyQuaternion(_wheelWorldQuat);
      w.userData.wheelSpinSign = _wheelAxisX.x >= 0 ? 1 : -1;
      wheels.push(w as THREE.Mesh);
    }
  }
  return { wheels, frontSteerPivots };
}

/**
 * Upgrades the procedural Player Car rig in-place with any chosen 3D GLB car model from public/models/.
 */
export function upgradePlayerCarWithGlb(
  rig: PlayerCarRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
  paintHex: number,
  carModelOrMuscle: PlayerCarId | boolean = 'car_gt3',
  enableClearcoat = false,
): boolean {
  const carId: PlayerCarId =
    typeof carModelOrMuscle === 'boolean'
      ? carModelOrMuscle
        ? 'car_muscle'
        : 'car_gt3'
      : carModelOrMuscle;
  const spec = getPlayerCarSpec(carId);
  const fallbackMap: Partial<Record<PlayerCarId, string>> = {
    car_rally: 'car_hatchback',
    car_supercar: 'car_gt3',
    car_sprinter_van: 'car_bus',
    car_tanker: 'car_truck',
  };
  const desiredKey = bundle.scenes[carId] ? carId : fallbackMap[carId] ?? 'car_gt3';
  const resolvedKey = bundle.scenes[desiredKey] ? desiredKey : 'car_gt3';
  const src = bundle.scenes[resolvedKey];
  if (!src) return false;

  const existing = rig.root.getObjectByName('glb_visual');
  if (existing) {
    rig.root.remove(existing);
    disposeGroupResources(existing);
  }

  for (const child of rig.root.children) {
    if (
      child === rig.seatMount ||
      child === rig.passengerSeatMount ||
      child === rig.rocketPods ||
      child === rig.boostFlames[0] ||
      child === rig.boostFlames[1] ||
      child.name === 'contact_shadow'
    ) {
      continue;
    }
    if ((child as THREE.Mesh).isMesh && child.position.y < 0.06 && child.rotation.x < -1) continue;
    child.visible = false;
  }

  const aspectScale: [number, number, number] | undefined =
    carId === 'car_suv'
      ? [0.84, 0.76, 1.0]
      : carId === 'car_bus' || carId === 'car_sprinter_van'
        ? [1.18, 1.0, 1.0]
        : carId === 'car_truck' || carId === 'car_tanker'
          ? [0.92, 0.96, 1.04]
          : carId === 'car_supercar'
            ? [1.06, 0.9, 1.04]
            : undefined;

  const applyTint = carId === 'car_taxi' ? undefined : paintHex;
  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: getGroundGlbRotY(resolvedKey),
    targetMaxHoriz: spec.targetHorizM,
    aspectScale,
    groundOnZero: true,
    tintHex: applyTint,
    paintMode: applyTint !== undefined ? 1 : 0,
    paintRoughness: enableClearcoat ? 0.17 : 0.22,
    roughnessMap: textures.vehicleRoughness,
    clearcoat: enableClearcoat ? 0.88 : 0,
    trackWeather: true,
    matCache: bundle.getBaseMaterialCache(),
  });

  const bounds = wrapper.userData.bounds as NormalizedBounds;
  const isHeavy =
    carId === 'car_bus' ||
    carId === 'car_truck' ||
    carId === 'car_sprinter_van' ||
    carId === 'car_tanker';
  const rearPlateZ = Math.min(bounds.maxZ, bounds.bumperMaxZ) + 0.015;
  const frontPlateZ = -Math.min(-bounds.minZ, -bounds.bumperMinZ) - 0.015;

  const plateMat = new THREE.MeshStandardMaterial({ map: textures.platePlayer, roughness: 0.42 });
  const plateGeo = getSharedPlateGeo();
  const rearPlate = new THREE.Mesh(plateGeo, plateMat);
  rearPlate.userData.sharedGeo = true;
  rearPlate.position.set(0, isHeavy ? 0.66 : 0.54, rearPlateZ);
  const frontPlate = new THREE.Mesh(plateGeo, plateMat);
  frontPlate.userData.sharedGeo = true;
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, isHeavy ? 0.52 : 0.36, frontPlateZ);
  wrapper.add(rearPlate, frontPlate);

  rig.brakeLights.userData.sharedMat = true;
  const { headlightMat } = attachVehicleLights(
    wrapper,
    bounds,
    isHeavy ? 0.84 : Math.min(0.74, bounds.height * 0.45),
    rig.brakeLights,
    { dualExhaust: carId !== 'car_bus', trimScale: isHeavy ? 1.25 : 1.0 },
  );
  rig.root.userData.weatherUniforms = wrapper.userData.weatherUniforms;
  rig.root.userData.headlightMat = headlightMat;

  rig.root.add(wrapper);

  const { wheels, frontSteerPivots } = collectPolyforkWheels(wrapper);
  if (wheels.length > 0) {
    rig.wheels.length = 0;
    rig.wheels.push(...wheels);
  }
  if (frontSteerPivots.length > 0) {
    rig.frontSteerPivots.length = 0;
    rig.frontSteerPivots.push(...frontSteerPivots);
  }
  return true;
}

/**
 * Upgrades the Player Cargo Truck rig in-place with the real free Delivery Truck 3D GLB model.
 */
export function upgradeTruckWithGlb(
  rig: PlayerCarRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): boolean {
  const src = bundle.scenes.car_truck;
  if (!src) return false;

  const existing = rig.root.getObjectByName('glb_visual');
  if (existing) {
    rig.root.remove(existing);
    disposeGroupResources(existing);
  }
  for (const child of rig.root.children) {
    if (child === rig.seatMount) continue;
    if ((child as THREE.Mesh).isMesh && child.position.y < 0.06 && child.rotation.x < -1) continue;
    child.visible = false;
  }

  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: getGroundGlbRotY('car_truck'),
    targetMaxHoriz: 6.4,
    aspectScale: [0.88, 0.92, 1.0],
    groundOnZero: true,
    paintMode: 0,
    paintRoughness: 0.28,
    roughnessMap: textures.vehicleRoughness,
    trackWeather: true,
    matCache: bundle.getBaseMaterialCache(),
  });
  const bounds = wrapper.userData.bounds as NormalizedBounds;
  rig.brakeLights.userData.sharedMat = true;
  const { headlightMat } = attachVehicleLights(wrapper, bounds, 0.85, rig.brakeLights, {
    dualExhaust: false,
    trimScale: 1.25,
  });
  rig.root.userData.weatherUniforms = wrapper.userData.weatherUniforms;
  rig.root.userData.headlightMat = headlightMat;
  rig.root.add(wrapper);

  const { wheels, frontSteerPivots } = collectPolyforkWheels(wrapper);
  if (wheels.length > 0) {
    rig.wheels.length = 0;
    rig.wheels.push(...wheels);
  }
  if (frontSteerPivots.length > 0) {
    rig.frontSteerPivots.length = 0;
    rig.frontSteerPivots.push(...frontSteerPivots);
  }
  return true;
}

/**
 * Upgrades Malawi Police 990 patrol vehicle with dedicated Police 990 4x4 GLB (or car_police fallback) + 990 markings & dual blue beacons.
 */
export function upgradePolice990WithGlb(
  rig: PoliceCarRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): boolean {
  const usingHeroGlb = Boolean(bundle.scenes.police_990);
  const srcKey = usingHeroGlb ? 'police_990' : 'car_police';
  const src = bundle.scenes.police_990 || bundle.scenes.car_police;
  if (!src) return false;

  const existing = rig.root.getObjectByName('glb_visual');
  if (existing) {
    rig.root.remove(existing);
    disposeGroupResources(existing);
  }
  for (const child of rig.root.children) {
    if (child === rig.seatMount || child === rig.steeringWheel || child === rig.driverDoorPivot) continue;
    if ((child as THREE.Mesh).isMesh && child.position.y < 0.06 && child.rotation.x < -1) continue;
    child.visible = false;
  }

  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: getGroundGlbRotY(srcKey),
    targetMaxHoriz: 4.95,
    groundOnZero: true,
    paintMode: 0,
    paintRoughness: 0.21,
    roughnessMap: textures.vehicleRoughness,
    matCache: bundle.getBaseMaterialCache(),
  });

  const bounds = wrapper.userData.bounds as NormalizedBounds;
  const sideX = usingHeroGlb ? 0.995 : Math.max(0.92, bounds.bumperHalfW + 0.01);
  const lightbarY = usingHeroGlb ? 1.88 : Math.max(1.5, bounds.maxY - 0.02);
  const lightbarZ = usingHeroGlb ? -0.25 : -0.18;

  if (!usingHeroGlb) {
    // Patrol-specific front protection for generic sedan fallback (hero police_990.glb includes its own sculpted bullbar).
    const policeGuardMat = new THREE.MeshStandardMaterial({ color: 0x202a30, roughness: 0.42, metalness: 0.74 });
    const guardBar = new THREE.Mesh(new THREE.BoxGeometry(sideX * 1.72, 0.12, 0.12), policeGuardMat);
    guardBar.position.set(0, 0.38, bounds.bumperMinZ - 0.16);
    const guardTop = new THREE.Mesh(new THREE.BoxGeometry(sideX * 1.42, 0.1, 0.1), policeGuardMat);
    guardTop.position.set(0, 0.76, bounds.bumperMinZ - 0.2);
    const guardL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.12), policeGuardMat);
    guardL.position.set(-sideX * 0.68, 0.57, bounds.bumperMinZ - 0.2);
    const guardR = guardL.clone();
    guardR.position.x = sideX * 0.68;
    const bumperCore = new THREE.Mesh(new THREE.BoxGeometry(sideX * 1.92, 0.2, 0.16), policeGuardMat);
    bumperCore.position.set(0, 0.24, bounds.bumperMinZ - 0.12);
    wrapper.add(guardBar, guardTop, guardL, guardR, bumperCore);
  }

  // Flush Malawi Police 990 livery panels, roof crest, rear plate, and active blue beacons
  const sideMat = new THREE.MeshStandardMaterial({ map: textures.policeSideLivery, roughness: 0.32 });
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(usingHeroGlb ? 2.15 : 2.3, usingHeroGlb ? 0.4 : 0.44), sideMat);
  sideL.rotation.y = -Math.PI / 2;
  sideL.position.set(-sideX, usingHeroGlb ? 0.88 : 0.72, usingHeroGlb ? 0.22 : -0.05);
  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(usingHeroGlb ? 2.15 : 2.3, usingHeroGlb ? 0.4 : 0.44), sideMat);
  sideR.rotation.y = Math.PI / 2;
  sideR.position.set(sideX, usingHeroGlb ? 0.88 : 0.72, usingHeroGlb ? 0.22 : -0.05);

  const badgeMat = new THREE.MeshStandardMaterial({
    map: textures.policeCanopy990,
    roughness: 0.3,
    emissive: 0x0f172a,
    emissiveIntensity: 0.2,
  });
  const roof990 = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.62), badgeMat);
  roof990.rotation.x = -Math.PI / 2;
  roof990.position.set(0, usingHeroGlb ? 1.93 : lightbarY - 0.01, usingHeroGlb ? 1.48 : 0.26);

  const plateMat = new THREE.MeshStandardMaterial({ map: textures.platePolice, roughness: 0.4 });
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.2), plateMat);
  rearPlate.position.set(0, usingHeroGlb ? 0.72 : 0.62, bounds.bumperMaxZ + 0.018);

  rig.blueBeaconL.userData.sharedMat = true;
  rig.blueBeaconR.userData.sharedMat = true;
  rig.brakeLights.userData.sharedMat = true;
  const barBase = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.06, 0.22),
    getSharedDarkTrimMat(),
  );
  barBase.position.set(0, lightbarY, lightbarZ);
  const domeL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.2), rig.blueBeaconL);
  domeL.position.set(-0.34, lightbarY + 0.065, lightbarZ);
  const domeR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.2), rig.blueBeaconR);
  domeR.position.set(0.34, lightbarY + 0.065, lightbarZ);

  const { headlightMat } = attachVehicleLights(wrapper, bounds, usingHeroGlb ? 0.98 : 0.68, rig.brakeLights, { dualExhaust: true });
  rig.root.userData.headlightMat = headlightMat;
  wrapper.add(sideL, sideR, roof990, rearPlate, barBase, domeL, domeR);
  rig.root.add(wrapper);

  const { wheels, frontSteerPivots } = collectPolyforkWheels(wrapper);
  if (wheels.length > 0) {
    rig.wheels.length = 0;
    rig.wheels.push(...wheels);
  }
  if (frontSteerPivots.length > 0) {
    rig.frontSteerPivots.length = 0;
    rig.frontSteerPivots.push(...frontSteerPivots);
  }
  return true;
}

/**
 * Upgrades Road Traffic Directorate 040 patrol unit with dedicated ANPR patrol sedan GLB (or car_scout_4x4 SUV fallback),
 * outfitted with 040 markings, 040 MG 001-003 plates, and dual-tone blue & amber-red LED lightbar + siren speaker.
 */
export function upgradeDirectorate040WithGlb(
  rig: DirectorateCarRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
  plate: DirectorateFleetId,
): boolean {
  const usingHeroGlb = Boolean(bundle.scenes.directorate_040);
  const srcKey = usingHeroGlb ? 'directorate_040' : 'car_scout_4x4';
  const src = bundle.scenes.directorate_040 || bundle.scenes.car_scout_4x4;
  if (!src) return false;

  const existing = rig.root.getObjectByName('glb_visual');
  if (existing) {
    rig.root.remove(existing);
    disposeGroupResources(existing);
  }
  for (const child of rig.root.children) {
    if (child === rig.seatMount || child === rig.steeringWheel || child === rig.driverDoorPivot) continue;
    if ((child as THREE.Mesh).isMesh && child.position.y < 0.06 && child.rotation.x < -1) continue;
    child.visible = false;
  }

  // Selective paintMode = 2 turns olive Scout fallback panels crisp tactical white; hero sedan already carries livery materials
  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: getGroundGlbRotY(srcKey),
    targetMaxHoriz: 4.58,
    groundOnZero: true,
    paintMode: usingHeroGlb ? 0 : 2,
    paintRoughness: 0.22,
    roughnessMap: textures.vehicleRoughness,
    matCache: bundle.getBaseMaterialCache(),
  });

  const bounds = wrapper.userData.bounds as NormalizedBounds;
  const sideX = usingHeroGlb ? 0.945 : Math.max(0.95, bounds.bumperHalfW + 0.015);
  const roofY = usingHeroGlb ? 1.50 : Math.max(1.88, bounds.maxY - 0.02);

  if (!usingHeroGlb) {
    // Directorate 040 off-road equipment for the car_scout_4x4 SUV fallback.
    const offroadSteel = new THREE.MeshStandardMaterial({ color: 0x26343b, roughness: 0.46, metalness: 0.68 });
    const rackRailL = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 2.35), offroadSteel);
    rackRailL.position.set(-sideX * 0.56, roofY + 0.09, 0.02);
    const rackRailR = rackRailL.clone();
    rackRailR.position.x = sideX * 0.56;
    const rackCrossFront = new THREE.Mesh(new THREE.BoxGeometry(sideX * 1.2, 0.075, 0.09), offroadSteel);
    rackCrossFront.position.set(0, roofY + 0.09, -0.82);
    const rackCrossRear = rackCrossFront.clone();
    rackCrossRear.position.z = 0.82;
    const stepL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 2.25), offroadSteel);
    stepL.position.set(-sideX * 1.02, 0.31, 0.02);
    const stepR = stepL.clone();
    stepR.position.x = sideX * 1.02;
    const snorkel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.05, 8), offroadSteel);
    snorkel.position.set(sideX * 0.86, 1.32, bounds.bumperMinZ * 0.48);
    const snorkelHead = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), offroadSteel);
    snorkelHead.position.set(sideX * 0.86, 1.88, bounds.bumperMinZ * 0.48);
    wrapper.add(rackRailL, rackRailR, rackCrossFront, rackCrossRear, stepL, stepR, snorkel, snorkelHead);
  }

  // Side 040 ROAD TRAFFIC battenburg livery panels
  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.directorateSideLivery,
    roughness: 0.3,
    emissive: 0x0f172a,
    emissiveIntensity: 0.16,
  });
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(usingHeroGlb ? 1.75 : 2.15, usingHeroGlb ? 0.34 : 0.52), sideMat);
  sideL.rotation.y = -Math.PI / 2;
  sideL.position.set(-sideX, usingHeroGlb ? 0.68 : 0.84, usingHeroGlb ? 0.12 : 0.02);
  const sideR = new THREE.Mesh(new THREE.PlaneGeometry(usingHeroGlb ? 1.75 : 2.15, usingHeroGlb ? 0.34 : 0.52), sideMat);
  sideR.rotation.y = Math.PI / 2;
  sideR.position.set(sideX, usingHeroGlb ? 0.68 : 0.84, usingHeroGlb ? 0.12 : 0.02);

  // Prominent 040 bonnet and roof crests (plus rear spare-wheel crest when using SUV fallback)
  const crestMat = new THREE.MeshStandardMaterial({
    map: textures.directorate040Badge,
    roughness: 0.26,
    emissive: 0x1e293b,
    emissiveIntensity: 0.22,
  });
  const bonnet040 = new THREE.Mesh(
    new THREE.PlaneGeometry(usingHeroGlb ? 0.95 : 1.12, usingHeroGlb ? 0.62 : 0.8),
    crestMat,
  );
  bonnet040.rotation.x = -Math.PI / 2 + (usingHeroGlb ? 0.08 : 0.04);
  bonnet040.position.set(0, usingHeroGlb ? 0.91 : 1.32, usingHeroGlb ? -1.16 : -1.36);

  const roof040 = new THREE.Mesh(
    new THREE.PlaneGeometry(usingHeroGlb ? 0.95 : 1.2, usingHeroGlb ? 0.42 : 0.86),
    crestMat,
  );
  roof040.rotation.x = -Math.PI / 2;
  roof040.position.set(0, usingHeroGlb ? roofY + 0.008 : roofY, usingHeroGlb ? 0.60 : 0.5);

  if (!usingHeroGlb) {
    wrapper.updateMatrixWorld(true);
    const spareObj = wrapper.getObjectByName('spare') ?? wrapper.getObjectByName('spare-wheel');
    const spareCenter = new THREE.Vector3(0, 1.12, bounds.maxZ - 0.15);
    let spareRadius = 0.39;
    if (spareObj) {
      const sb = new THREE.Box3().setFromObject(spareObj);
      sb.getCenter(spareCenter);
      spareRadius = Math.max(0.32, (sb.max.y - sb.min.y) * 0.48);
      spareCenter.z = sb.max.z + 0.02;
    }
    const spareCover = new THREE.Mesh(new THREE.CylinderGeometry(spareRadius, spareRadius, 0.08, 20), crestMat);
    spareCover.rotation.x = Math.PI / 2;
    spareCover.position.copy(spareCenter);
    wrapper.add(spareCover);
  }

  const plateTex =
    plate === '040 MG 001'
      ? textures.plate040MG001
      : plate === '040 MG 002'
        ? textures.plate040MG002
        : textures.plate040MG003;
  const plateMat = new THREE.MeshStandardMaterial({
    map: plateTex,
    emissive: 0x3b2e00,
    emissiveIntensity: 0.3,
    roughness: 0.34,
  });
  const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.23), plateMat);
  frontPlate.rotation.y = Math.PI;
  frontPlate.position.set(0, usingHeroGlb ? 0.42 : 0.54, bounds.bumperMinZ - 0.02);
  const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.23), plateMat);
  rearPlate.position.set(0, usingHeroGlb ? 0.52 : 0.54, bounds.bumperMaxZ + 0.02);

  // Dual-tone LED Lightbar + Siren Horn Pod bound to rig.blueBeacon & rig.amberBeacon
  rig.blueBeacon.userData.sharedMat = true;
  if (rig.amberBeacon) rig.amberBeacon.userData.sharedMat = true;
  rig.brakeLights.userData.sharedMat = true;
  const barZ = usingHeroGlb ? 0.18 : -0.22;
  const barFrame = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.07, 0.26), getSharedDarkTrimMat());
  barFrame.position.set(0, roofY + 0.03, barZ);
  const beaconL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.23), rig.blueBeacon);
  beaconL.position.set(-0.37, roofY + 0.1, barZ);
  const beaconRMat = rig.amberBeacon ?? rig.blueBeacon;
  const beaconR = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.23), beaconRMat);
  beaconR.position.set(0.37, roofY + 0.1, barZ);
  const sirenHorn = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.21), getSharedChromeMat());
  sirenHorn.position.set(0, roofY + 0.09, barZ);

  const { headlightMat } = attachVehicleLights(wrapper, bounds, 0.74, rig.brakeLights, { dualExhaust: true });
  rig.root.userData.headlightMat = headlightMat;
  wrapper.add(
    sideL,
    sideR,
    bonnet040,
    roof040,
    frontPlate,
    rearPlate,
    barFrame,
    beaconL,
    beaconR,
    sirenHorn,
  );
  rig.root.add(wrapper);

  const { wheels, frontSteerPivots } = collectPolyforkWheels(wrapper);
  if (wheels.length > 0) {
    rig.wheels.length = 0;
    rig.wheels.push(...wheels);
  }
  if (frontSteerPivots.length > 0) {
    rig.frontSteerPivots.length = 0;
    rig.frontSteerPivots.push(...frontSteerPivots);
  }
  return true;
}

/**
 * Upgrades civilian TrafficActor vehicles with real free 3D GLB car/SUV/pickup/taxi/bus models.
 */

function darkEmergencyTrim(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x202a30, roughness: 0.46, metalness: 0.62 });
}

/** Adds restrained, shared-spec vehicle trim that improves silhouette readability at road distance. */
function addTrafficVehicleDetail(wrapper: THREE.Group, bounds: NormalizedBounds, sceneKey: string): void {
  const halfW = Math.max(0.72, bounds.bumperHalfW);
  const frontZ = bounds.bumperMinZ;
  const rearZ = bounds.bumperMaxZ;
  const height = Math.max(1.25, bounds.maxY - bounds.minY);
  const midZ = (frontZ + rearZ) * 0.5;
  const dark = getSharedDarkTrimMat();
  const chrome = getSharedChromeMat();
  const plateMat = getSharedTrafficPlateMat();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9ec8dc, roughness: 0.14, metalness: 0.45, clearcoat: 0.82 });
  const headlamp = new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffe8a6, emissiveIntensity: 0.85, roughness: 0.16 });
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0x9e2028, emissive: 0xff1728, emissiveIntensity: 0.55, roughness: 0.2 });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.userData.sharedGeo = geometry === unitBox;
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    wrapper.add(mesh);
    return mesh;
  };

  // Narrow lower sill, front splitter, and rear aero valance
  add(unitBox, dark, 0, Math.max(0.16, height * 0.17), midZ, halfW * 1.82, height * 0.085, Math.max(1.2, (rearZ - frontZ) * 0.72));
  add(unitBox, dark, 0, height * 0.22, frontZ - 0.035, halfW * 1.78, height * 0.12, 0.12);
  add(unitBox, dark, 0, height * 0.22, rearZ + 0.035, halfW * 1.78, height * 0.12, 0.12);

  // Recessed grille with horizontal metallic bars & front license plate
  const grilleW = halfW * 0.66;
  add(unitBox, dark, 0, height * 0.39, frontZ - 0.055, grilleW, height * 0.17, 0.055);
  for (let i = 0; i < 4; i++) {
    add(unitBox, chrome, 0, height * (0.34 + i * 0.035), frontZ - 0.09, grilleW * 0.94, height * 0.012, 0.025);
  }

  for (const side of [-1, 1]) {
    const x = side * halfW * 0.88;
    // Recessed headlamp bezel + dual projector rings + combination rear-lamp lenses
    add(unitBox, dark, x, height * 0.48, frontZ - 0.045, halfW * 0.24, height * 0.12, 0.035);
    add(unitBox, headlamp, x, height * 0.48, frontZ - 0.065, halfW * 0.21, height * 0.095, 0.035);
    add(unitBox, tailLamp, x, height * 0.42, rearZ + 0.055, halfW * 0.2, height * 0.14, 0.045);

    // Wing mirrors outside the cabin with swept support + mirror glass
    const mirrorStem = add(unitBox, dark, side * halfW * 0.98, height * 0.61, frontZ * 0.24 + rearZ * 0.04, 0.055, 0.045, 0.34);
    mirrorStem.rotation.y = side * 0.16;
    add(unitBox, glass, side * halfW * 1.07, height * 0.64, frontZ * 0.24 + rearZ * 0.04, 0.19, 0.105, 0.13);

    // Side protection strip and door handles
    add(unitBox, chrome, side * (halfW + 0.012), height * 0.32, midZ, 0.022, 0.025, Math.max(0.9, (rearZ - frontZ) * 0.42));
    for (let door = 0; door < 2; door++) {
      const z = frontZ * 0.18 + rearZ * 0.18 + (door === 0 ? -0.22 : 0.62);
      add(unitBox, chrome, side * (halfW + 0.025), height * 0.53, z, 0.035, 0.045, 0.18);
    }
  }

  // Vehicle-family-specific silhouettes: roof rails for 4x4s, pickup bed rails, shark-fin aerials, and bus destination boards
  if (sceneKey === 'car_ranger_4x4' || sceneKey === 'car_scout_4x4' || sceneKey === 'car_suv') {
    const railLength = Math.max(1.8, (rearZ - frontZ) * 0.62);
    for (const side of [-1, 1]) {
      add(unitBox, dark, side * halfW * 0.62, height * 0.91, midZ, 0.055, 0.055, railLength);
      add(unitBox, chrome, side * halfW * 0.62, height * 0.91 + 0.045, midZ, 0.035, 0.035, railLength * 0.92);
    }
  } else if (sceneKey !== 'car_bus' && sceneKey !== 'car_truck') {
    add(unitBox, dark, 0, height * 0.98, midZ + 0.45, 0.04, 0.09, 0.16);
  }
  if (sceneKey === 'car_pickup' || sceneKey === 'car_truck') {
    const bedStart = frontZ + (rearZ - frontZ) * 0.43;
    for (const side of [-1, 1]) {
      add(unitBox, dark, side * halfW * 0.84, height * 0.54, (bedStart + rearZ) * 0.5, 0.075, height * 0.26, Math.max(0.8, (rearZ - bedStart) * 0.9));
      add(unitBox, chrome, side * halfW * 0.84, height * 0.69, (bedStart + rearZ) * 0.5, 0.045, 0.035, Math.max(0.8, (rearZ - bedStart) * 0.88));
    }
  }
  if (sceneKey === 'car_bus') {
    add(unitBox, dark, 0, height * 0.9, frontZ - 0.08, halfW * 1.18, height * 0.18, 0.12);
    add(unitBox, chrome, 0, height * 0.9, frontZ - 0.15, halfW * 0.78, height * 0.075, 0.035);
  }

  // Printed Malawian registration plate + dual metallic exhaust tips
  const rearPlateMesh = new THREE.Mesh(getSharedPlateGeo(), plateMat);
  rearPlateMesh.userData.sharedGeo = true;
  rearPlateMesh.userData.sharedMat = true;
  rearPlateMesh.position.set(0, height * 0.25, rearZ + 0.07);
  wrapper.add(rearPlateMesh);
  if (halfW < 1.25) {
    const exGeo = getSharedExhaustGeo();
    for (const side of [-1, 1]) {
      const tip = new THREE.Mesh(exGeo, chrome);
      tip.userData.sharedGeo = true;
      tip.userData.sharedMat = true;
      tip.position.set(side * halfW * 0.48, height * 0.16, rearZ + 0.075);
      wrapper.add(tip);
    }
  }
}

export function upgradeTrafficActorWithGlb(
  root: THREE.Group,
  wheels: THREE.Mesh[],
  trafficKind: string,
  index: number,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
  tintHex?: number,
): boolean {
  let sceneKey = 'car_sedan';
  let targetLen = 4.6;
  let hiaceMatolaProportion = false;
  if (trafficKind === 'minibus') {
    if (index % 3 === 0) {
      sceneKey = 'car_bus';
      targetLen = 8.4;
    } else {
      sceneKey = 'car_suv';
      targetLen = 4.92;
      hiaceMatolaProportion = true;
    }
  } else if (trafficKind === 'truck') {
    sceneKey = index % 2 === 0 ? 'car_truck' : 'car_pickup';
    targetLen = sceneKey === 'car_truck' ? 6.1 : 5.3;
  } else if (trafficKind === 'ev') {
    sceneKey = index % 2 === 0 ? 'car_hatchback' : 'car_suv';
    targetLen = 4.35;
  } else if (trafficKind === 'emergency') {
    // Use the SUV GLB for an ambulance and the heavy truck GLB for a fire appliance.
    sceneKey = index % 2 === 0 ? 'car_suv' : 'car_truck';
    targetLen = sceneKey === 'car_truck' ? 6.1 : 4.95;
  } else if (trafficKind === 'sedan') {
    const sedanPool = ['car_sedan', 'car_taxi', 'car_muscle', 'car_hatchback', 'car_ranger_4x4', 'car_scout_4x4', 'car_gt3', 'car_pickup'];
    sceneKey = sedanPool[index % sedanPool.length];
    targetLen = sceneKey === 'car_ranger_4x4' || sceneKey === 'car_scout_4x4' ? 4.82 : 4.65;
  } else {
    return false;
  }

  const src = bundle.scenes[sceneKey];
  if (!src) return false;

  const existing = root.getObjectByName('glb_visual');
  if (existing) {
    root.remove(existing);
    disposeGroupResources(existing);
  }
  for (const child of root.children) {
    if ((child as THREE.Mesh).isMesh && child.position.y < 0.06 && child.rotation.x < -1) continue;
    child.visible = false;
  }

  const aspectScale: [number, number, number] | undefined = hiaceMatolaProportion
    ? [0.82, 0.86, 1.02]
    : sceneKey === 'car_suv'
      ? [0.84, 0.76, 1.0]
      : sceneKey === 'car_bus'
        ? [1.26, 1.04, 1.0]
        : sceneKey === 'car_truck'
          ? [0.88, 0.92, 1.0]
          : undefined;

  const isEmergency = trafficKind === 'emergency';
  const isFireAppliance = isEmergency && sceneKey === 'car_truck';
  const applyTint = isEmergency ? (isFireAppliance ? 0xb91c1c : 0xf8fafc) : sceneKey === 'car_taxi' ? undefined : hiaceMatolaProportion ? 0xf8fafc : tintHex;
  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: getGroundGlbRotY(sceneKey),
    targetMaxHoriz: targetLen,
    aspectScale,
    groundOnZero: true,
    tintHex: applyTint,
    paintMode: sceneKey === 'car_scout_4x4' ? 2 : applyTint !== undefined ? 1 : 0,
    paintRoughness: 0.25,
    roughnessMap: textures.vehicleRoughness,
    matCache: bundle.getBaseMaterialCache(),
  });
  const bounds = wrapper.userData.bounds as NormalizedBounds;
  addTrafficVehicleDetail(wrapper, bounds, sceneKey);

  if (isEmergency) {
    const halfW = Math.max(0.82, bounds.bumperHalfW);
    const height = Math.max(1.4, bounds.maxY - bounds.minY);
    const midZ = (bounds.bumperMinZ + bounds.bumperMaxZ) * 0.5;
    const redLivery = new THREE.MeshStandardMaterial({ color: 0xd62828, roughness: 0.42 });
    const whiteLivery = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
    const yellowLivery = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.12 });
    const beaconRed = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff2020, emissiveIntensity: 1.6, roughness: 0.22 });
    const beaconBlue = new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x2563eb, emissiveIntensity: 1.6, roughness: 0.22 });
    const beaconBase = new THREE.Mesh(new THREE.BoxGeometry(halfW * 0.9, 0.08, 0.3), darkEmergencyTrim());
    beaconBase.position.set(0, height * 0.96, midZ - 0.08);
    const beaconL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.26), beaconRed);
    beaconL.position.set(-halfW * 0.28, height * 0.99, midZ - 0.08);
    const beaconR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.26), beaconBlue);
    beaconR.position.set(halfW * 0.28, height * 0.99, midZ - 0.08);
    wrapper.add(beaconBase, beaconL, beaconR);

    for (const side of [-1, 1]) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.19, Math.max(1.3, bounds.bumperMaxZ - bounds.bumperMinZ) * 0.48), isFireAppliance ? yellowLivery : redLivery);
      stripe.position.set(side * (halfW + 0.025), height * 0.43, midZ);
      wrapper.add(stripe);
      if (!isFireAppliance) {
        const patch = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.62, 0.62), redLivery);
        patch.position.set(side * (halfW + 0.04), height * 0.55, midZ);
        const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.42, 0.13), whiteLivery);
        crossV.position.set(side * (halfW + 0.08), height * 0.55, midZ);
        const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.42), whiteLivery);
        crossH.position.set(side * (halfW + 0.08), height * 0.55, midZ);
        wrapper.add(patch, crossV, crossH);
      } else {
        // Fire appliance roof ladder and rear equipment lockers.
        const ladderRail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.08, 2.35), darkEmergencyTrim());
        ladderRail.position.set(side * halfW * 0.48, height * 0.94, midZ);
        wrapper.add(ladderRail);
        const locker = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.78, 0.9), darkEmergencyTrim());
        locker.position.set(side * (halfW + 0.02), height * 0.56, bounds.bumperMaxZ - 0.72);
        wrapper.add(locker);
      }
    }
    wrapper.userData.emergencyBeaconMats = [beaconRed, beaconBlue];
  }

  if (hiaceMatolaProportion) {
    // Blue/emerald Malawian Matola minibus waist stripe wrapped cleanly around the white Hiace body
    const stripeMat = new THREE.MeshStandardMaterial({
      color: index % 2 === 0 ? 0x1d4ed8 : 0x059669,
      roughness: 0.38,
    });
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(bounds.width + 0.035, 0.14, bounds.length * 0.86),
      stripeMat,
    );
    stripe.position.set(0, 0.9, 0.04);
    wrapper.add(stripe);
  }

  const rearPlateZ = bounds.bumperMaxZ + 0.015;
  const frontPlateZ = bounds.bumperMinZ - 0.015;
  const trPlateGeo = getSharedPlateGeo();
  const trPlateMat = getSharedTrafficPlateMat();
  const trRearPlate = new THREE.Mesh(trPlateGeo, trPlateMat);
  trRearPlate.userData.sharedGeo = true;
  trRearPlate.position.set(0, sceneKey === 'car_bus' ? 0.68 : 0.54, rearPlateZ);
  const trFrontPlate = new THREE.Mesh(trPlateGeo, trPlateMat);
  trFrontPlate.userData.sharedGeo = true;
  trFrontPlate.rotation.y = Math.PI;
  trFrontPlate.position.set(0, sceneKey === 'car_bus' ? 0.54 : 0.4, frontPlateZ);
  wrapper.add(trRearPlate, trFrontPlate);

  const trBrakeMat = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.22,
  });
  const { headlightMat } = attachVehicleLights(
    wrapper,
    bounds,
    sceneKey === 'car_bus' || sceneKey === 'car_truck' ? 0.8 : Math.min(0.74, bounds.height * 0.45),
    trBrakeMat,
    { dualExhaust: sceneKey !== 'car_bus' && trafficKind !== 'ev' },
  );
  root.userData.headlightMat = headlightMat;
  root.userData.brakeMat = trBrakeMat;
  if (wrapper.userData.emergencyBeaconMats) root.userData.emergencyBeaconMats = wrapper.userData.emergencyBeaconMats;
  root.add(wrapper);

  const found = collectPolyforkWheels(wrapper);
  if (found.wheels.length > 0) {
    wheels.length = 0;
    wheels.push(...found.wheels);
  }
  return true;
}

let sharedGearTireMat: THREE.MeshStandardMaterial | null = null;
let sharedGearStrutMat: THREE.MeshStandardMaterial | null = null;

function getSharedGearTireMat(): THREE.MeshStandardMaterial {
  if (!sharedGearTireMat) {
    sharedGearTireMat = new THREE.MeshStandardMaterial({
      color: 0x181c20,
      roughness: 0.84,
      metalness: 0.06,
    });
    sharedGearTireMat.userData.sharedMat = true;
  }
  return sharedGearTireMat;
}

function getSharedGearStrutMat(): THREE.MeshStandardMaterial {
  if (!sharedGearStrutMat) {
    sharedGearStrutMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.36,
      metalness: 0.78,
    });
    sharedGearStrutMat.userData.sharedMat = true;
  }
  return sharedGearStrutMat;
}

/**
 * Computes the local rotation axis & exact retract angle so nose folds aft (+Z),
 * tail folds forward (-Z), and main gear folds INWARD toward fuselage centerline (x=0).
 */
function computeGearRetractAxisAndAngle(
  node: THREE.Object3D,
  kind: LandingGearBinding['kind'],
  wrapper: THREE.Object3D,
): { axis: 'x' | 'z'; retractAngle: number } {
  wrapper.updateMatrixWorld(true);
  const wPos = new THREE.Vector3();
  node.getWorldPosition(wPos);
  wrapper.worldToLocal(wPos);

  const wQuat = new THREE.Quaternion();
  wrapper.getWorldQuaternion(wQuat);
  const wQuatInv = wQuat.clone().invert();
  const nQuat = new THREE.Quaternion();
  node.getWorldQuaternion(nQuat);
  const relQuat = wQuatInv.multiply(nQuat);

  const down = new THREE.Vector3(0, -1, 0);
  if (kind === 'nose' || kind === 'tail') {
    const testPos = down.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), 1.42).applyQuaternion(relQuat);
    const testNeg = down.clone().applyAxisAngle(new THREE.Vector3(1, 0, 0), -1.42).applyQuaternion(relQuat);
    if (kind === 'nose') {
      return { axis: 'x', retractAngle: testPos.z >= testNeg.z ? 1.42 : -1.42 };
    }
    return { axis: 'x', retractAngle: testPos.z <= testNeg.z ? 1.32 : -1.32 };
  }

  // Main left/right: swing INWARD toward x = 0 in wrapper space
  const testPosZ = down.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), 1.38).applyQuaternion(relQuat);
  const testNegZ = down.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), -1.38).applyQuaternion(relQuat);
  const wantSignX = wPos.x < 0 ? 1 : -1;
  return {
    axis: 'z',
    retractAngle: testPosZ.x * wantSignX >= testNegZ.x * wantSignX ? 1.38 : -1.38,
  };
}

function createProceduralWheelMesh(radius: number, width: number, twin: boolean): THREE.Group {
  const wheelGrp = new THREE.Group();
  const tireMat = getSharedGearTireMat();
  const rimMat = getSharedChromeMat();
  const darkTrimMat = getSharedDarkTrimMat();

  const offsets = twin ? [-(width * 0.68), width * 0.68] : [0];
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 22);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 1.03, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width * 1.08, 12);
  hubGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(radius * 0.11, radius * 0.11, width * 1.14, 10);
  capGeo.rotateZ(Math.PI / 2);

  for (const ox of offsets) {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.x = ox;
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.position.x = ox;
    const hub = new THREE.Mesh(hubGeo, darkTrimMat);
    hub.position.x = ox;
    const cap = new THREE.Mesh(capGeo, rimMat);
    cap.position.x = ox;
    wheelGrp.add(tire, rim, hub, cap);
  }
  return wheelGrp;
}

function buildGearLegAssembly(spec: {
  name: string;
  x: number;
  pivotY: number;
  z: number;
  wheelRadius: number;
  wheelWidth: number;
  twinWheels?: boolean;
  hasTaxiLamp?: boolean;
  doorSide?: 'left' | 'right' | 'center';
}): { pivot: THREE.Group; wheelGroup: THREE.Group; door: GearDoorBinding | null } {
  const chromeMat = getSharedChromeMat();
  const strutMat = getSharedGearStrutMat();
  const pivot = new THREE.Group();
  pivot.name = spec.name;
  pivot.position.set(spec.x, spec.pivotY, spec.z);

  const dropLen = Math.max(0.18, spec.pivotY - spec.wheelRadius);
  const upperLen = dropLen * 0.6;
  const lowerLen = dropLen * 0.55;
  const strutR = Math.max(0.032, spec.wheelRadius * 0.2);

  // Upper hydraulic housing + chrome lower oleo piston + diagonal drag brace + scissor torque links
  const upper = new THREE.Mesh(new THREE.CylinderGeometry(strutR * 1.28, strutR * 1.12, upperLen, 12), strutMat);
  upper.position.set(0, -upperLen * 0.5, 0);
  upper.castShadow = true;

  const piston = new THREE.Mesh(new THREE.CylinderGeometry(strutR * 0.85, strutR * 0.82, lowerLen, 12), chromeMat);
  piston.position.set(0, -(dropLen - lowerLen * 0.5), 0);

  const brace = new THREE.Mesh(new THREE.CylinderGeometry(strutR * 0.6, strutR * 0.6, dropLen * 0.68, 8), strutMat);
  const braceZ = spec.name === 'gear-nose' ? 0.16 : -0.14;
  brace.position.set(0, -dropLen * 0.34, braceZ * 0.5);
  brace.rotation.x = Math.atan2(braceZ, dropLen * 0.52);

  const scissorSign = spec.name === 'gear-nose' ? 1 : -1;
  const scissorArmGeo = new THREE.BoxGeometry(strutR * 0.55, dropLen * 0.26, strutR * 0.72);
  const scissorUp = new THREE.Mesh(scissorArmGeo, chromeMat);
  scissorUp.position.set(0, -dropLen * 0.54, scissorSign * strutR * 1.45);
  scissorUp.rotation.x = scissorSign * 0.62;
  const scissorLo = new THREE.Mesh(scissorArmGeo, chromeMat);
  scissorLo.position.set(0, -dropLen * 0.72, scissorSign * strutR * 1.45);
  scissorLo.rotation.x = -scissorSign * 0.62;

  // Axle crossbar & brake caliper assembly
  const axleW = spec.twinWheels ? spec.wheelWidth * 1.9 : spec.wheelWidth * 1.25;
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(strutR * 0.65, strutR * 0.65, axleW, 10), chromeMat);
  axle.rotation.z = Math.PI / 2;
  axle.position.set(0, -dropLen, 0);

  const wheelGroup = createProceduralWheelMesh(spec.wheelRadius, spec.wheelWidth, Boolean(spec.twinWheels));
  wheelGroup.name = `proc-wheel-${spec.name}`;
  wheelGroup.position.set(0, -dropLen, 0);

  pivot.add(upper, piston, brace, scissorUp, scissorLo, axle, wheelGroup);

  if (spec.hasTaxiLamp) {
    const lampBezel = new THREE.Mesh(new THREE.CylinderGeometry(strutR * 1.5, strutR * 1.2, strutR * 1.15, 12), strutMat);
    lampBezel.rotation.x = Math.PI / 2;
    lampBezel.position.set(0, -dropLen * 0.48, -strutR * 1.55);
    const lamp = new THREE.Mesh(
      new THREE.CylinderGeometry(strutR * 1.18, strutR * 0.95, strutR * 1.2, 10),
      new THREE.MeshStandardMaterial({
        color: 0xfffbeb,
        emissive: 0xfef3c7,
        emissiveIntensity: 1.5,
      }),
    );
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(0, -dropLen * 0.48, -strutR * 1.62);
    pivot.add(lampBezel, lamp);
  }

  let door: GearDoorBinding | null = null;
  if (spec.doorSide) {
    const doorPivot = new THREE.Group();
    const doorW = Math.max(0.24, spec.wheelRadius * 1.15);
    const doorL = Math.max(0.42, spec.wheelRadius * 2.5);
    const signX = spec.doorSide === 'left' ? -1 : 1;
    doorPivot.position.set(
      spec.x + (spec.doorSide === 'center' ? -doorW * 0.5 : signX * doorW * 0.45),
      spec.pivotY - 0.04,
      spec.z,
    );
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.045, doorL), strutMat);
    doorMesh.position.set(spec.doorSide === 'center' ? doorW * 0.5 : -signX * doorW * 0.5, 0, 0);
    doorPivot.add(doorMesh);
    // Open downward ~84 deg when gear is down, swing flush (0 rad) when gear retracts
    const openAngle = spec.doorSide === 'right' ? 1.45 : -1.45;
    doorPivot.rotation.z = openAngle;
    door = {
      node: doorPivot,
      axis: 'z',
      openDelta: -openAngle,
      baseRotX: 0,
      baseRotZ: openAngle,
    };
  }

  return { pivot, wheelGroup, door };
}

function attachSynthesizedPlaneGear(
  kind: AircraftKind,
  wrapper: THREE.Group,
  anim: ReturnType<typeof discoverAircraftAnimNodes>,
): void {
  const childScene = wrapper.children[0];
  if (!childScene) return;

  // Hide bare floating non-retractable wheels on warbird so hinged strut+wheel assemblies replace them cleanly
  if (kind === 'warbird') {
    wrapper.traverse((obj) => {
      const ln = obj.name.toLowerCase();
      if (ln === 'wheel-l' || ln === 'wheel-r' || ln === 'wheel-tail') {
        obj.visible = false;
      }
    });
  }

  const liftByKind: Partial<Record<AircraftKind, number>> = {
    fighterJet: 0.88,
    airliner: 1.06,
    glider: 0.36,
    warbird: 0.26,
  };
  const liftY = liftByKind[kind] ?? 0.72;
  childScene.position.y += liftY;
  wrapper.updateMatrixWorld(true);

  type GearLegDef = {
    kind: LandingGearBinding['kind'];
    name: string;
    x: number;
    pivotY: number;
    z: number;
    r: number;
    w: number;
    twin?: boolean;
    lamp?: boolean;
    doorSide?: 'left' | 'right' | 'center';
  };

  let legs: GearLegDef[] = [];
  if (kind === 'fighterJet') {
    legs = [
      { kind: 'nose', name: 'gear-nose', x: 0, pivotY: 1.02, z: -4.55, r: 0.23, w: 0.16, lamp: true, doorSide: 'center' },
      { kind: 'mainL', name: 'gear-main-l', x: -1.36, pivotY: 1.08, z: 0.85, r: 0.32, w: 0.22, doorSide: 'left' },
      { kind: 'mainR', name: 'gear-main-r', x: 1.36, pivotY: 1.08, z: 0.85, r: 0.32, w: 0.22, doorSide: 'right' },
    ];
  } else if (kind === 'airliner') {
    legs = [
      { kind: 'nose', name: 'gear-nose', x: 0, pivotY: 1.24, z: -6.35, r: 0.24, w: 0.16, twin: true, lamp: true, doorSide: 'center' },
      { kind: 'mainL', name: 'gear-main-l', x: -2.05, pivotY: 1.44, z: 0.42, r: 0.38, w: 0.24, twin: true, doorSide: 'left' },
      { kind: 'mainR', name: 'gear-main-r', x: 2.05, pivotY: 1.44, z: 0.42, r: 0.38, w: 0.24, twin: true, doorSide: 'right' },
    ];
  } else if (kind === 'glider') {
    legs = [
      { kind: 'nose', name: 'gear-nose', x: 0, pivotY: 0.48, z: -1.68, r: 0.15, w: 0.10, lamp: false, doorSide: 'center' },
      { kind: 'mainL', name: 'gear-main-l', x: -0.34, pivotY: 0.56, z: -0.15, r: 0.22, w: 0.13, doorSide: 'left' },
      { kind: 'mainR', name: 'gear-main-r', x: 0.34, pivotY: 0.56, z: -0.15, r: 0.22, w: 0.13, doorSide: 'right' },
      { kind: 'tail', name: 'gear-tail', x: 0, pivotY: 0.42, z: 2.75, r: 0.10, w: 0.07 },
    ];
  } else if (kind === 'warbird') {
    legs = [
      { kind: 'mainL', name: 'gear-main-l', x: -1.28, pivotY: 1.14, z: -2.36, r: 0.35, w: 0.18, doorSide: 'left' },
      { kind: 'mainR', name: 'gear-main-r', x: 1.28, pivotY: 1.14, z: -2.36, r: 0.35, w: 0.18, doorSide: 'right' },
      { kind: 'tail', name: 'gear-tail', x: 0, pivotY: 0.54, z: 3.38, r: 0.14, w: 0.09 },
    ];
  } else {
    legs = [
      { kind: 'nose', name: 'gear-nose', x: 0, pivotY: 0.88, z: -3.4, r: 0.22, w: 0.15, lamp: true },
      { kind: 'mainL', name: 'gear-main-l', x: -1.28, pivotY: 0.96, z: 0.25, r: 0.30, w: 0.18 },
      { kind: 'mainR', name: 'gear-main-r', x: 1.28, pivotY: 0.96, z: 0.25, r: 0.30, w: 0.18 },
    ];
  }

  for (const leg of legs) {
    const built = buildGearLegAssembly({
      name: leg.name,
      x: leg.x,
      pivotY: leg.pivotY,
      z: leg.z,
      wheelRadius: leg.r,
      wheelWidth: leg.w,
      twinWheels: leg.twin,
      hasTaxiLamp: leg.lamp,
      doorSide: leg.doorSide,
    });
    wrapper.add(built.pivot);
    if (built.door) {
      wrapper.add(built.door.node);
      anim.gearDoors.push(built.door);
    }
    const { axis, retractAngle } = computeGearRetractAxisAndAngle(built.pivot, leg.kind, wrapper);
    anim.landingGears.push({
      node: built.pivot,
      kind: leg.kind,
      axis,
      retractAngle,
      baseRotX: built.pivot.rotation.x,
      baseRotZ: built.pivot.rotation.z,
    });
    anim.rollingWheels.push({ node: built.wheelGroup, radius: leg.r });
  }
}

/**
 * Discovers animated propellers, turbofans, rotors, control surfaces, and landing gear inside a GLB aircraft hierarchy.
 */
function discoverAircraftAnimNodes(root: THREE.Object3D): {
  propellers: THREE.Object3D[];
  mainRotors: THREE.Object3D[];
  tailRotors: THREE.Object3D[];
  aileronL: THREE.Object3D | null;
  aileronR: THREE.Object3D | null;
  elevator: THREE.Object3D | null;
  rudder: THREE.Object3D | null;
  aileronsL: THREE.Object3D[];
  aileronsR: THREE.Object3D[];
  elevators: THREE.Object3D[];
  rudders: THREE.Object3D[];
  flaps: THREE.Object3D[];
  landingGears: LandingGearBinding[];
  gearDoors: GearDoorBinding[];
  rollingWheels: RollingWheelBinding[];
} {
  const propellers: THREE.Object3D[] = [];
  const mainRotors: THREE.Object3D[] = [];
  const tailRotors: THREE.Object3D[] = [];
  const aileronsL: THREE.Object3D[] = [];
  const aileronsR: THREE.Object3D[] = [];
  const elevators: THREE.Object3D[] = [];
  const rudders: THREE.Object3D[] = [];
  const flaps: THREE.Object3D[] = [];
  const landingGears: LandingGearBinding[] = [];
  const gearDoors: GearDoorBinding[] = [];
  const rollingWheels: RollingWheelBinding[] = [];

  // Prefer centered mesh/skin spin nodes where the GLB parent pivot sits off-center
  const propMeshPrefer: Array<[string, string]> = [
    ['propeller-mesh', 'propeller'],
    ['prop-left-skin', 'prop-left'],
    ['prop-right-skin', 'prop-right'],
    ['prop-l-mesh', 'prop-l'],
    ['prop-r-mesh', 'prop-r'],
    ['fan-l-mesh', 'fan-l'],
    ['fan-r-mesh', 'fan-r'],
  ];
  const rotorMeshPrefer: Array<[string, string, 'main' | 'tail']> = [
    ['aw101_propellar_aw101-aw101_sha_0', 'aw101_propellar', 'main'],
    ['aw101_backrotor_aw101-aw101_sha_0', 'aw101_backrotor', 'tail'],
  ];

  const byLowerName = new Map<string, THREE.Object3D>();
  root.traverse((obj) => {
    const n = obj.name.toLowerCase();
    if (n && !byLowerName.has(n)) byLowerName.set(n, obj);
  });

  const resolvedPropNames = new Set<string>();
  for (const [meshName, parentName] of propMeshPrefer) {
    const node = byLowerName.get(meshName) ?? byLowerName.get(parentName);
    if (node) {
      propellers.push(node);
      resolvedPropNames.add(meshName);
      resolvedPropNames.add(parentName);
    }
  }
  const resolvedRotorNames = new Set<string>();
  for (const [meshName, parentName, kind] of rotorMeshPrefer) {
    const node = byLowerName.get(meshName) ?? byLowerName.get(parentName);
    if (node) {
      if (kind === 'main') mainRotors.push(node);
      else tailRotors.push(node);
      resolvedRotorNames.add(meshName);
      resolvedRotorNames.add(parentName);
    }
  }

  root.traverse((obj) => {
    const n = obj.name.toLowerCase();
    if (!n) return;
    if (!resolvedPropNames.has(n) && (n === 'propeller' || n === 'prop-left' || n === 'prop-right' || n === 'prop-l' || n === 'prop-r' || n === 'fan-l' || n === 'fan-r')) {
      propellers.push(obj);
      return;
    }
    if (!resolvedRotorNames.has(n) && (n === 'rotor' || n === 'rotor-main' || n === 'aw101_propellar')) {
      mainRotors.push(obj);
      return;
    }
    if (!resolvedRotorNames.has(n) && (n === 'rotor-tail' || n === 'tail-fan' || n === 'aw101_backrotor')) {
      tailRotors.push(obj);
      return;
    }
    // Control surfaces & gear use hinge/pivot parents (skip child mesh geometry)
    if (n.endsWith('-mesh') || n.endsWith('-skin') || n.endsWith('-pivot') || n.endsWith('-hinge') || n.endsWith('-mount') || n.endsWith('-frame') || n.endsWith('-leg') || n.includes('_sha_')) {
      return;
    }
    if (n === 'aileron-l' || n === 'aileron-left') {
      aileronsL.push(obj);
    } else if (n === 'aileron-r' || n === 'aileron-right') {
      aileronsR.push(obj);
    } else if (n === 'elevator' || n === 'elevator-l' || n === 'elevator-r') {
      elevators.push(obj);
    } else if (n === 'rudder') {
      rudders.push(obj);
    } else if (n.startsWith('flap-') && !n.includes('door')) {
      flaps.push(obj);
    } else if (n === 'gear-nose' || n === 'gear-main-l' || n === 'gear-main-r') {
      const gearKind = n === 'gear-nose' ? 'nose' : n === 'gear-main-l' ? 'mainL' : 'mainR';
      const { axis, retractAngle } = computeGearRetractAxisAndAngle(obj, gearKind, root);
      landingGears.push({
        node: obj,
        kind: gearKind,
        axis,
        retractAngle,
        baseRotX: obj.rotation.x,
        baseRotZ: obj.rotation.z,
      });
    } else if (/^wheel-(nose|main-l|main-r|l|r|left|right)$/.test(n)) {
      rollingWheels.push({ node: obj, radius: n.includes('nose') ? 0.22 : 0.34 });
    }
  });

  return {
    propellers,
    mainRotors,
    tailRotors,
    aileronL: aileronsL[0] ?? null,
    aileronR: aileronsR[0] ?? null,
    elevator: elevators[0] ?? null,
    rudder: rudders[0] ?? null,
    aileronsL,
    aileronsR,
    elevators,
    rudders,
    flaps,
    landingGears,
    gearDoors,
    rollingWheels,
  };
}

function attachAircraftLightsAndVfx(
  kind: AircraftKind,
  wrapper: THREE.Group,
  anim: Pick<ReturnType<typeof discoverAircraftAnimNodes>, 'propellers' | 'mainRotors' | 'tailRotors'>,
): AircraftVfxRig {
  wrapper.updateMatrixWorld(true);
  const fullBox = new THREE.Box3();
  const isHeli = AIRCRAFT_GLB_SPECS[kind].propSpinAxis === 'y';

  // Scan visible, non-shield meshes for accurate airframe bounds & wingtip nav-light coordinates
  let portTip = new THREE.Vector3(-4, 1.5, 0);
  let stbdTip = new THREE.Vector3(4, 1.5, 0);
  let tailTip = new THREE.Vector3(0, 2.2, 4.5);
  let minVx = Infinity;
  let maxVx = -Infinity;
  let maxVz = -Infinity;
  const vTmp = new THREE.Vector3();

  wrapper.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.visible || !m.geometry?.attributes?.position) return;
    if (m.name === 'shieldBubble' || m.name === 'glb_contact_shadow') return;
    // Skip spinning main rotor on helicopters so wingtip/hull lights sit on sponsons/stabilizers, not rotor tips!
    const ln = m.name.toLowerCase();
    const { isRotor } = getHierarchyTag(m, wrapper);
    if (isHeli && (isRotor || ln.includes('propellar'))) return;
    const pos = m.geometry.attributes.position;
    const step = pos.count > 1600 ? 4 : 1;
    for (let i = 0; i < pos.count; i += step) {
      vTmp.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
      fullBox.expandByPoint(vTmp);
      if (vTmp.x < minVx) {
        minVx = vTmp.x;
        portTip.copy(vTmp);
      }
      if (vTmp.x > maxVx) {
        maxVx = vTmp.x;
        stbdTip.copy(vTmp);
      }
      if (vTmp.z > maxVz) {
        maxVz = vTmp.z;
        tailTip.copy(vTmp);
      }
    }
  });
  if (fullBox.isEmpty()) fullBox.setFromObject(wrapper);
  const spanW = Math.max(2, fullBox.max.x - fullBox.min.x);
  const bodyL = Math.max(2, fullBox.max.z - fullBox.min.z);

  const navPortMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xef4444,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const navStbdMat = new THREE.MeshStandardMaterial({
    color: 0x22ff66,
    emissive: 0x22c55e,
    emissiveIntensity: 1.8,
    roughness: 0.15,
  });
  const strobeMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xffffff,
    emissiveIntensity: 0.4,
    roughness: 0.12,
  });
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xff1e1e,
    emissiveIntensity: 0.4,
    roughness: 0.15,
  });
  const landingMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef08a,
    emissiveIntensity: 0.25,
    roughness: 0.12,
  });

  const navGeo = getSharedNavGeo();
  const navLensGeo = getSharedNavLensGeo();
  const clearLensMat = getSharedClearLensMat();
  const navScale = Math.max(0.65, Math.min(1.45, Math.max(spanW, bodyL) / 13.5));

  const addBeaconWithLens = (mat: THREE.Material, pos: THREE.Vector3, sx: number, sy: number, sz: number) => {
    const bulb = new THREE.Mesh(navGeo, mat);
    bulb.userData.sharedGeo = true;
    bulb.scale.set(sx, sy, sz);
    bulb.position.copy(pos);
    const lens = new THREE.Mesh(navLensGeo, clearLensMat);
    lens.userData.sharedGeo = true;
    lens.userData.sharedMat = true;
    lens.scale.set(sx, sy, sz);
    lens.position.copy(pos);
    wrapper.add(bulb, lens);
  };

  addBeaconWithLens(navPortMat, portTip, navScale, navScale, navScale);
  addBeaconWithLens(navStbdMat, stbdTip, navScale, navScale, navScale);
  addBeaconWithLens(strobeMat, new THREE.Vector3(0, tailTip.y, tailTip.z), navScale * 0.9, navScale * 0.9, navScale * 0.9);
  addBeaconWithLens(
    beaconMat,
    new THREE.Vector3(0, isHeli ? fullBox.max.y * 0.56 : fullBox.max.y * 0.72, isHeli ? bodyL * 0.12 : -bodyL * 0.05),
    navScale * 1.15,
    navScale * 1.15,
    navScale * 1.15,
  );
  addBeaconWithLens(
    landingMat,
    new THREE.Vector3(0, Math.max(0.35, fullBox.max.y * 0.24), fullBox.min.z + 0.18),
    navScale * 1.25,
    navScale * 0.9,
    navScale * 0.65,
  );

  // Translucent motion-blur discs bound inside each propeller / rotor so high RPM looks like real spinning blades!
  const propBlurMats: THREE.MeshBasicMaterial[] = [];
  const blurTex = getSharedRotorBlurTex();
  const discGeo = getSharedDiscGeo();

  const attachBlurDisc = (spinNode: THREE.Object3D, axis: 'x' | 'y' | 'z', radiusScale = 0.49) => {
    const sb = new THREE.Box3().setFromObject(spinNode);
    const sSize = new THREE.Vector3();
    const sCenter = new THREE.Vector3();
    sb.getSize(sSize);
    sb.getCenter(sCenter);
    const diameter =
      axis === 'y'
        ? Math.max(sSize.x, sSize.z)
        : axis === 'z'
          ? Math.max(sSize.x, sSize.y)
          : Math.max(sSize.y, sSize.z);
    if (diameter < 0.25) return;
    const mat = new THREE.MeshBasicMaterial({
      map: blurTex,
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const disc = new THREE.Mesh(discGeo, mat);
    disc.userData.sharedGeo = true;
    disc.scale.setScalar(diameter * radiusScale);
    if (axis === 'y') disc.rotation.x = -Math.PI / 2;
    else if (axis === 'x') disc.rotation.y = Math.PI / 2;
    // Place disc right at spinNode center in spinNode's local space
    spinNode.worldToLocal(sCenter);
    disc.position.copy(sCenter);
    spinNode.add(disc);
    propBlurMats.push(mat);
  };

  for (const p of anim.propellers) attachBlurDisc(p, 'z', 0.48);
  for (const mr of anim.mainRotors) attachBlurDisc(mr, 'y', 0.49);
  for (const tr of anim.tailRotors) attachBlurDisc(tr, 'x', 0.48);

  // Jet / afterburner exhaust glow cones on turbine & VTOL aircraft
  const jetGlowMats: THREE.MeshBasicMaterial[] = [];
  const jetGlowCones: THREE.Mesh[] = [];
  const nozzleSpecs = AIRCRAFT_GLB_SPECS[kind].jetNozzles;
  if (nozzleSpecs && nozzleSpecs.length > 0) {
    const coneGeo = getSharedJetConeGeo();
    for (const [nx, ny, nz, nr] of nozzleSpecs) {
      const jMat = new THREE.MeshBasicMaterial({
        color: kind === 'fighterJet' ? 0xfb923c : kind === 'evtol' ? 0x38bdf8 : 0xfde68a,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const cone = new THREE.Mesh(coneGeo, jMat);
      cone.userData.sharedGeo = true;
      cone.position.set(nx, ny, nz);
      cone.scale.set(nr * 2.1, nr * 2.1, nr * 3.4);
      cone.visible = false;
      wrapper.add(cone);
      jetGlowMats.push(jMat);
      jetGlowCones.push(cone);
    }
  }

  return {
    navPortMat,
    navStbdMat,
    strobeMat,
    beaconMat,
    landingMat,
    propBlurMats,
    jetGlowMats,
    jetGlowCones,
  };
}

/**
 * Updates navigation lights, anti-collision beacon, strobe, landing light, rotor blur discs,
 * jet exhaust plumes, flaps, and landing gear retraction on any aircraft rig.
 */
export function updateAircraftVisualState(
  bodyTilt: THREE.Group,
  options: {
    elapsedSec: number;
    engineProgress: number;
    throttlePct: number;
    airspeedMs: number;
    forwardSpeedMs?: number;
    grounded: boolean;
    aglM: number;
    timeOfDay: string;
    weather: string;
    dt: number;
    gearRetractFraction?: number;
  },
): void {
  const vfx = bodyTilt.userData.aircraftVfx as AircraftVfxRig | undefined;
  const anim = bodyTilt.userData.aircraftAnim as ReturnType<typeof discoverAircraftAnimNodes> | undefined;
  const spin = THREE.MathUtils.clamp(options.engineProgress, 0, 1);

  if (vfx) {
    const lowVis =
      options.timeOfDay === 'night' ||
      options.timeOfDay === 'dawn' ||
      options.weather === 'rain' ||
      options.weather === 'fog';
    const navBoost = lowVis ? 2.4 : 1.55;
    vfx.navPortMat.emissiveIntensity = spin > 0.05 ? navBoost : 0.65;
    vfx.navStbdMat.emissiveIntensity = spin > 0.05 ? navBoost : 0.65;

    // Anti-collision beacon pulse (~1.2 Hz red sweep) + double-flash tail strobe (~0.85 Hz)
    const beaconPulse = spin > 0.05 ? Math.pow(Math.max(0, Math.sin(options.elapsedSec * 7.2)), 4) : 0;
    vfx.beaconMat.emissiveIntensity = 0.2 + beaconPulse * (lowVis ? 3.8 : 2.6);

    const strobePhase = (options.elapsedSec * 1.15) % 1;
    const strobeFlash =
      spin > 0.25 && ((strobePhase > 0.04 && strobePhase < 0.09) || (strobePhase > 0.14 && strobePhase < 0.19))
        ? 1
        : 0;
    vfx.strobeMat.emissiveIntensity = strobeFlash ? (lowVis ? 4.2 : 2.8) : 0.25;

    const landingOn = spin > 0.4 && (options.aglM < 45 || options.grounded || lowVis);
    vfx.landingMat.emissiveIntensity = landingOn ? (lowVis ? 3.2 : 1.9) : 0.2;

    const blurAlpha = spin > 0.25 ? THREE.MathUtils.clamp((spin - 0.25) / 0.75, 0, 1) * 0.5 : 0;
    for (const bm of vfx.propBlurMats) {
      bm.opacity = blurAlpha;
    }

    const tNorm = THREE.MathUtils.clamp(options.throttlePct / 100, 0, 1);
    const jetActive = spin > 0.45 && tNorm > 0.18;
    const flicker = 0.88 + Math.sin(options.elapsedSec * 38) * 0.12;
    for (let i = 0; i < vfx.jetGlowCones.length; i++) {
      const cone = vfx.jetGlowCones[i];
      const mat = vfx.jetGlowMats[i];
      cone.visible = jetActive;
      if (jetActive && mat) {
        mat.opacity = THREE.MathUtils.clamp(0.18 + tNorm * 0.65, 0, 0.85) * flicker;
        cone.scale.z = (0.65 + tNorm * 1.45) * flicker;
      }
    }
  }

  if (anim) {
    // Approach/takeoff flaps deploy cleanly below ~36 m/s when engine is running
    const targetFlap = spin > 0.4 && (options.grounded || options.airspeedMs < 36) ? -0.26 : 0;
    for (const f of anim.flaps) {
      f.rotation.x = THREE.MathUtils.damp(f.rotation.x, targetFlap, 4.5, options.dt);
    }

    // Retract tricycle/taildragger landing gear cleanly once safely airborne or when toggled
    const targetRetract =
      options.gearRetractFraction !== undefined
        ? options.gearRetractFraction
        : !options.grounded && options.aglM > 14
          ? 1
          : 0;
    for (const g of anim.landingGears) {
      if (g.axis === 'x') {
        g.node.rotation.x = THREE.MathUtils.damp(
          g.node.rotation.x,
          g.baseRotX + targetRetract * g.retractAngle,
          4.8,
          options.dt,
        );
      } else {
        g.node.rotation.z = THREE.MathUtils.damp(
          g.node.rotation.z,
          g.baseRotZ + targetRetract * g.retractAngle,
          4.8,
          options.dt,
        );
      }
    }
    if (anim.gearDoors) {
      // Doors close only once gear reaches tucked position (>0.45), open immediately when extending
      const doorCloseFrac = targetRetract > 0.5 ? 1 : 0;
      for (const d of anim.gearDoors) {
        if (d.axis === 'x') {
          d.node.rotation.x = THREE.MathUtils.damp(d.node.rotation.x, d.baseRotX + doorCloseFrac * d.openDelta, 7.5, options.dt);
        } else {
          d.node.rotation.z = THREE.MathUtils.damp(d.node.rotation.z, d.baseRotZ + doorCloseFrac * d.openDelta, 7.5, options.dt);
        }
      }
    }
    if (anim.rollingWheels && options.grounded && Math.abs(options.forwardSpeedMs ?? 0) > 0.15) {
      const fwdSpd = options.forwardSpeedMs ?? 0;
      for (const w of anim.rollingWheels) {
        w.node.rotation.x -= (fwdSpd * options.dt) / Math.max(0.1, w.radius);
      }
    }
  }
}

/**
 * Mounts a real free 3D GLB aircraft/helicopter airframe onto an existing or new aircraft rig.
 */

function attachAircraftCockpitAndRotorDetails(
  kind: AircraftKind,
  wrapper: THREE.Group,
  anim: ReturnType<typeof discoverAircraftAnimNodes>,
): void {
  const hasCockpit = kind !== 'heavyDrone' && kind !== 'evtol';
  if (hasCockpit) {
    wrapper.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(wrapper);
    const width = Math.max(1.1, bounds.max.x - bounds.min.x);
    const height = Math.max(1.0, bounds.max.y - bounds.min.y);
    const length = Math.max(2.0, bounds.max.z - bounds.min.z);
    const isTandem = kind === 'fighterJet' || kind === 'glider';
    const cockpitZ = bounds.min.z + length * (kind === 'puma' || kind === 'medevacHeli' ? 0.17 : 0.22);
    const cockpitY = bounds.min.y + height * 0.56;
    const detail = new THREE.Group();
    detail.name = 'aircraft_cockpit_detail_kit';
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x202b33, roughness: 0.82 });
    const panelMat = getSharedDarkTrimMat();
    const avionicsMat = getSharedAvionicsMat();

    const seatWidth = isTandem ? Math.min(0.3, width * 0.12) : Math.min(0.4, width * 0.16);
    const seatXs = isTandem ? [0] : [-width * 0.11, width * 0.11];
    for (const sx of seatXs) {
      const seat = new THREE.Group();
      seat.position.set(sx, cockpitY - height * 0.2, cockpitZ + length * 0.06);
      const base = new THREE.Mesh(new THREE.BoxGeometry(seatWidth, 0.1, 0.36), seatMat);
      base.position.y = -0.1;
      const back = new THREE.Mesh(new THREE.BoxGeometry(seatWidth, 0.44, 0.11), seatMat);
      back.position.set(0, 0.14, 0.12);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(seatWidth * 0.65, 0.14, 0.09), seatMat);
      headrest.position.set(0, 0.4, 0.14);
      seat.add(base, back, headrest);
      detail.add(seat);
    }

    const panelW = isTandem ? Math.min(width * 0.16, 0.62) : Math.min(width * 0.48, 1.35);
    const panelH = Math.max(0.13, height * 0.11);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(panelW, panelH, 0.13), panelMat);
    panel.userData.sharedMat = true;
    panel.position.set(0, cockpitY + height * 0.02, cockpitZ - length * 0.02);
    panel.rotation.x = -0.18;
    detail.add(panel);

    const avionicsScreen = new THREE.Mesh(new THREE.PlaneGeometry(panelW * 0.88, panelH * 0.8), avionicsMat);
    avionicsScreen.userData.sharedMat = true;
    avionicsScreen.position.set(0, panel.position.y + 0.01, panel.position.z + 0.072);
    avionicsScreen.rotation.x = -0.18;
    detail.add(avionicsScreen);

    // Recessed titanium N1 turbofan compressor faces inside turbine intake nacelles
    const nozzleSpecs = AIRCRAFT_GLB_SPECS[kind].jetNozzles;
    if (nozzleSpecs && nozzleSpecs.length > 0 && kind !== 'fighterJet') {
      const fanMat = getSharedTurbofanFaceMat();
      const heatMat = getSharedHeatMetalMat();
      const discGeo = getSharedDiscGeo();
      for (const [nx, ny, nz, nr] of nozzleSpecs) {
        const intakeFan = new THREE.Mesh(discGeo, fanMat);
        intakeFan.userData.sharedGeo = true;
        intakeFan.userData.sharedMat = true;
        intakeFan.scale.setScalar(nr * 0.88);
        intakeFan.position.set(nx, ny, nz - 1.35);
        intakeFan.rotation.y = Math.PI;
        const nozzleRim = new THREE.Mesh(new THREE.TorusGeometry(nr * 0.94, nr * 0.09, 8, 18), heatMat);
        nozzleRim.userData.sharedMat = true;
        nozzleRim.position.set(nx, ny, nz - 0.02);
        detail.add(intakeFan, nozzleRim);
      }
    }

    wrapper.add(detail);
  }

  const rotorMetal = new THREE.MeshStandardMaterial({ color: 0x53616a, roughness: 0.32, metalness: 0.78 });
  const rotorDark = new THREE.MeshStandardMaterial({ color: 0x202a31, roughness: 0.48, metalness: 0.58 });
  const rotorHydraulic = new THREE.MeshStandardMaterial({ color: 0x9aa8b2, roughness: 0.3, metalness: 0.82 });

  // Add a compact, rotating swashplate, blade-root grips and pitch links to each
  // discovered rotor. All details are parented to the rotor pivot so animation
  // remains synchronised with the blades from the source GLB.
  const addRod = (parent: THREE.Group, from: THREE.Vector3, to: THREE.Vector3, radius: number, material: THREE.Material, name: string) => {
    const delta = new THREE.Vector3().subVectors(to, from);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, delta.length(), 7), material);
    rod.name = name;
    rod.position.copy(from).add(to).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize());
    rod.castShadow = true;
    parent.add(rod);
  };

  for (const rotor of anim.mainRotors) {
    if (!(rotor instanceof THREE.Group) || rotor.userData.zero40RotorDetailAttached) continue;
    rotor.userData.zero40RotorDetailAttached = true;
    rotor.updateMatrixWorld(true);
    const rotorBounds = new THREE.Box3();
    rotor.children.forEach((child) => rotorBounds.expandByObject(child));
    const rotorSize = new THREE.Vector3();
    rotorBounds.getSize(rotorSize);
    const bladeRadius = THREE.MathUtils.clamp(Math.max(rotorSize.x, rotorSize.z) * 0.5, 1.1, 6.2);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.24, 0.28, 14), rotorMetal);
    hub.name = 'hero_main_rotor_hub';
    hub.position.y = 0.04;
    hub.castShadow = true;
    rotor.add(hub);
    const swashplate = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.055, 16), rotorHydraulic);
    swashplate.name = 'hero_main_rotor_swashplate';
    swashplate.position.y = -0.12;
    rotor.add(swashplate);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), rotorMetal);
    cap.name = 'hero_main_rotor_cap';
    cap.position.y = 0.19;
    rotor.add(cap);

    const bladeCount = Math.max(2, rotor.children.filter((child) => {
      const name = child.name.toLowerCase();
      return name.includes('blade') && !name.includes('tip') && !name.includes('grip');
    }).length || 4);
    for (let i = 0; i < bladeCount; i++) {
      const angle = (i * Math.PI * 2) / bladeCount;
      const radial = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle));
      const gripPos = radial.clone().multiplyScalar(bladeRadius * 0.2);
      gripPos.y = 0.025;
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.16), rotorDark);
      grip.name = 'hero_main_blade_grip';
      grip.position.copy(gripPos);
      grip.rotation.y = -angle;
      rotor.add(grip);
      const linkStart = new THREE.Vector3(radial.x * 0.23, -0.1, radial.z * 0.23);
      const linkEnd = new THREE.Vector3(radial.x * bladeRadius * 0.27, 0.11, radial.z * bladeRadius * 0.27);
      addRod(rotor, linkStart, linkEnd, 0.025, rotorHydraulic, 'hero_main_rotor_pitch_link');
      const damperStart = new THREE.Vector3(radial.x * 0.16, -0.04, radial.z * 0.16);
      const damperEnd = new THREE.Vector3(radial.x * bladeRadius * 0.17, 0.015, radial.z * bladeRadius * 0.17);
      addRod(rotor, damperStart, damperEnd, 0.045, rotorDark, 'hero_main_rotor_blade_damper');
    }
  }

  for (const rotor of anim.tailRotors) {
    if (!(rotor instanceof THREE.Group) || rotor.userData.zero40RotorDetailAttached) continue;
    rotor.userData.zero40RotorDetailAttached = true;
    rotor.updateMatrixWorld(true);
    const rotorBounds = new THREE.Box3();
    rotor.children.forEach((child) => rotorBounds.expandByObject(child));
    const rotorSize = new THREE.Vector3();
    rotorBounds.getSize(rotorSize);
    const bladeRadius = THREE.MathUtils.clamp(Math.max(rotorSize.y, rotorSize.z) * 0.48, 0.35, 1.8);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.19, 12), rotorMetal);
    hub.name = 'hero_tail_rotor_hub';
    hub.rotation.z = Math.PI / 2;
    rotor.add(hub);
    const bladeCount = Math.max(2, rotor.children.filter((child) => {
      const name = child.name.toLowerCase();
      return name.includes('tail rotor blade') && !name.includes('grip');
    }).length || 4);
    for (let i = 0; i < bladeCount; i++) {
      const angle = (i * Math.PI * 2) / bladeCount;
      const radial = new THREE.Vector3(0, Math.cos(angle), Math.sin(angle));
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.13), rotorDark);
      grip.name = 'hero_tail_blade_grip';
      grip.position.copy(radial).multiplyScalar(bladeRadius * 0.22);
      grip.rotation.x = -angle;
      rotor.add(grip);
      const start = radial.clone().multiplyScalar(0.12);
      const end = radial.clone().multiplyScalar(bladeRadius * 0.3);
      addRod(rotor, start, end, 0.018, rotorHydraulic, 'hero_tail_rotor_pitch_link');
    }
  }
}

export function upgradeAircraftRigWithGlb(
  kind: AircraftKind,
  bodyTilt: THREE.Group,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): {
  propellers: THREE.Object3D[];
  mainRotors: THREE.Object3D[];
  tailRotors: THREE.Object3D[];
  aileronL: THREE.Object3D | null;
  aileronR: THREE.Object3D | null;
  elevator: THREE.Object3D | null;
  rudder: THREE.Object3D | null;
  aileronsL: THREE.Object3D[];
  aileronsR: THREE.Object3D[];
  elevators: THREE.Object3D[];
  rudders: THREE.Object3D[];
  flaps: THREE.Object3D[];
  landingGears: LandingGearBinding[];
  gearDoors: GearDoorBinding[];
  rollingWheels: RollingWheelBinding[];
} | null {
  const spec = AIRCRAFT_GLB_SPECS[kind];
  if (!spec) return null;
  const src = bundle.scenes[spec.sceneKey];
  if (!src) return null;

  const existing = bodyTilt.getObjectByName('glb_visual');
  if (existing) {
    bodyTilt.remove(existing);
    disposeGroupResources(existing);
  }

  for (const child of bodyTilt.children) {
    if (
      child.name === 'pilotSeatMount' ||
      child.name === 'copilotSeatMount' ||
      child.name === 'shieldBubble' ||
      child.name === 'glb_contact_shadow'
    ) {
      continue;
    }
    child.visible = false;
  }

  const wrapper = buildNormalizedGlbWrapper(src, {
    rotY: spec.rotY,
    targetMaxHoriz: spec.targetMaxSpanOrLen,
    groundOnZero: true,
    isAircraft: true,
    roughnessMap: textures.vehicleRoughness,
    matCache: bundle.getBaseMaterialCache(),
  });
  bodyTilt.add(wrapper);

  const anim = discoverAircraftAnimNodes(wrapper);
  attachAircraftCockpitAndRotorDetails(kind, wrapper, anim);
  if (spec.propSpinAxis === 'z' && (anim.landingGears.length === 0 || kind === 'warbird')) {
    attachSynthesizedPlaneGear(kind, wrapper, anim);
  }
  const vfx = attachAircraftLightsAndVfx(kind, wrapper, anim);
  bodyTilt.userData.aircraftAnim = anim;
  bodyTilt.userData.aircraftVfx = vfx;
  return anim;
}

/**
 * Builds an immediate base rig for any of the 14 flyable aircraft & helicopters
 * (clean procedural silhouette when headless/loading, then seamlessly upgraded with the real GLB!).
 */
export function createBaseAircraftRig(
  kind: AircraftKind,
  textures: ProceduralTextureSet,
): GenericAircraftRig {
  const spec = AIRCRAFT_GLB_SPECS[kind];
  const root = new THREE.Group();
  addGlbContactShadow(root, textures.contactShadow, spec.shadowW, spec.shadowL, 0.56);

  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  const pilotSeatMount = new THREE.Group();
  pilotSeatMount.name = 'pilotSeatMount';
  pilotSeatMount.position.set(...spec.pilotPos);
  bodyTilt.add(pilotSeatMount);

  const copilotSeatMount = new THREE.Group();
  copilotSeatMount.name = 'copilotSeatMount';
  copilotSeatMount.position.set(-spec.pilotPos[0], spec.pilotPos[1], spec.pilotPos[2]);
  bodyTilt.add(copilotSeatMount);

  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(Math.max(4.8, spec.targetMaxSpanOrLen * 0.45), 20, 14),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldBubble.name = 'shieldBubble';
  shieldBubble.position.set(0, 1.5, 0);
  shieldBubble.visible = false;
  bodyTilt.add(shieldBubble);

  // High-detail fallback silhouette (visible headless or before GLB stream completes)
  const isHeli = spec.propSpinAxis === 'y';
  const spanScale = spec.targetMaxSpanOrLen;
  const fuseLen = isHeli ? spanScale * 0.56 : spanScale * 0.72;
  const fuseRadius = isHeli ? 0.85 : THREE.MathUtils.clamp(spanScale * 0.056, 0.52, 1.05);
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color:
      kind === 'fighterJet'
        ? 0x64748b
        : kind === 'medevacHeli'
          ? 0xf8fafc
          : kind === 'evtol' || kind === 'heavyDrone'
            ? 0x0f172a
            : 0xf1f5f9,
    roughness: 0.22,
    metalness: 0.34,
    clearcoat: 0.58,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.25,
  });
  const bellyNavyMat = new THREE.MeshPhysicalMaterial({
    color: kind === 'fighterJet' ? 0x334155 : 0x0f2544,
    roughness: 0.26,
    metalness: 0.36,
    clearcoat: 0.45,
    clearcoatRoughness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: kind === 'medevacHeli' ? 0xdc2626 : kind === 'evtol' ? 0x38bdf8 : 0x166534,
    roughness: 0.32,
    metalness: 0.35,
  });
  const canopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f2230,
    roughness: 0.055,
    metalness: 0.22,
    clearcoat: 0.96,
    clearcoatRoughness: 0.04,
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
  });
  const intakeChromeMat = getSharedChromeMat();
  const darkTrimMat = getSharedDarkTrimMat();
  const avionicsMat = getSharedAvionicsMat();
  const fanFaceMat = getSharedTurbofanFaceMat();
  const heatMat = getSharedHeatMetalMat();

  const fuse = new THREE.Mesh(
    new THREE.CapsuleGeometry(fuseRadius, fuseLen, 10, 18),
    bodyMat,
  );
  fuse.rotation.x = Math.PI / 2;
  fuse.position.set(0, isHeli ? 1.35 : 1.58, 0);
  fuse.castShadow = true;
  bodyTilt.add(fuse);

  // Dorsal VHF blade antenna + nose pitot probe
  const vhfBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.28), darkTrimMat);
  vhfBlade.userData.sharedMat = true;
  vhfBlade.position.set(0, (isHeli ? 1.35 : 1.58) + fuseRadius + 0.16, -0.4);
  vhfBlade.rotation.x = 0.32;
  bodyTilt.add(vhfBlade);

  const propellers: THREE.Object3D[] = [];
  const mainRotors: THREE.Object3D[] = [];
  const tailRotors: THREE.Object3D[] = [];
  const landingGears: LandingGearBinding[] = [];
  const gearDoors: GearDoorBinding[] = [];
  const rollingWheels: RollingWheelBinding[] = [];

  if (!isHeli) {
    const halfSpan = spanScale * 0.48;
    const belly = new THREE.Mesh(
      new THREE.CapsuleGeometry(fuseRadius * 0.92, fuseLen * 0.88, 8, 16),
      bellyNavyMat,
    );
    belly.rotation.x = Math.PI / 2;
    belly.position.set(0, 1.46, 0.1);
    const noseCone = new THREE.Mesh(
      new THREE.ConeGeometry(fuseRadius * 0.92, fuseRadius * 2.2, 18),
      bodyMat,
    );
    noseCone.rotation.x = -Math.PI / 2;
    noseCone.position.set(0, 1.56, -(fuseLen * 0.5 + fuseRadius * 1.1));
    const nosePitot = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, 0.44, 8), intakeChromeMat);
    nosePitot.userData.sharedMat = true;
    nosePitot.rotation.x = Math.PI / 2;
    nosePitot.position.set(0, 1.52, -(fuseLen * 0.5 + fuseRadius * 2.2));
    const cockpitVisor = new THREE.Mesh(
      kind === 'fighterJet'
        ? new THREE.CapsuleGeometry(fuseRadius * 0.62, fuseLen * 0.24, 8, 14)
        : new THREE.BoxGeometry(fuseRadius * 1.25, fuseRadius * 0.44, fuseRadius * 1.25),
      canopyMat,
    );
    if (kind === 'fighterJet') {
      cockpitVisor.rotation.x = Math.PI / 2;
      cockpitVisor.scale.set(0.88, 1.0, 0.72);
      cockpitVisor.position.set(0, 1.58 + fuseRadius * 0.78, -(fuseLen * 0.28));
    } else {
      cockpitVisor.position.set(0, 1.58 + fuseRadius * 0.56, -(fuseLen * 0.42));
      cockpitVisor.rotation.x = 0.45;
    }
    cockpitVisor.renderOrder = 2;

    // Flight-deck PFD/MFD glareshield inside base visor
    const dash = new THREE.Mesh(new THREE.PlaneGeometry(fuseRadius * 0.95, fuseRadius * 0.28), avionicsMat);
    dash.userData.sharedMat = true;
    dash.position.set(0, 1.58 + fuseRadius * 0.46, -(fuseLen * 0.44));
    dash.rotation.x = -0.25;
    bodyTilt.add(belly, noseCone, nosePitot, cockpitVisor, dash);

    // Malawi / ZERO40 livery cheatline + cabin windows on passenger/cargo fixed-wing aircraft
    if (kind === 'airliner' || kind === 'businessJet' || kind === 'cargoPlane' || kind === 'twinProp') {
      const winMat = new THREE.MeshStandardMaterial({ color: 0x0c2233, roughness: 0.08, metalness: 0.85 });
      const winStep = Math.max(0.68, fuseLen / 11);
      for (const sx of [-1, 1]) {
        const cheat = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.16, fuseLen * 0.84), accentMat);
        cheat.position.set(sx * (fuseRadius * 0.98), 1.54, 0);
        bodyTilt.add(cheat);
        const winCount = kind === 'cargoPlane' ? 3 : kind === 'airliner' ? 8 : 5;
        for (let w = 0; w < winCount; w++) {
          const wz = -fuseLen * 0.28 + w * winStep;
          const pane = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.24, 0.34), winMat);
          pane.position.set(sx * (fuseRadius * 0.97), 1.74, wz);
          bodyTilt.add(pane);
        }
      }
    }

    // Swept tapered ExtrudeGeometry wing planform + upturned winglets
    const sweepBack = kind === 'glider' ? 0.5 : halfSpan * 0.28;
    const rootHalfChord = THREE.MathUtils.clamp(fuseLen * 0.14, 0.65, 1.65);
    const tipHalfChord = rootHalfChord * 0.38;
    const wingShape = new THREE.Shape();
    wingShape.moveTo(-halfSpan, sweepBack - tipHalfChord);
    wingShape.lineTo(-fuseRadius * 0.65, -rootHalfChord);
    wingShape.lineTo(fuseRadius * 0.65, -rootHalfChord);
    wingShape.lineTo(halfSpan, sweepBack - tipHalfChord);
    wingShape.lineTo(halfSpan, sweepBack + tipHalfChord);
    wingShape.lineTo(fuseRadius * 0.65, rootHalfChord * 0.85);
    wingShape.lineTo(-fuseRadius * 0.65, rootHalfChord * 0.85);
    wingShape.lineTo(-halfSpan, sweepBack + tipHalfChord);
    wingShape.closePath();
    const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    wingGeo.rotateX(Math.PI / 2);
    wingGeo.computeVertexNormals();
    const wing = new THREE.Mesh(wingGeo, bodyMat);
    const wingY = kind === 'cessna' || kind === 'dornier228' || kind === 'cargoPlane' ? 1.58 + fuseRadius * 0.72 : 1.52;
    wing.position.set(0, wingY, -0.35);
    wing.castShadow = true;
    bodyTilt.add(wing);

    for (const side of [-1, 1]) {
      const winglet = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, tipHalfChord * 1.9), bellyNavyMat);
      winglet.position.set(side * (halfSpan + 0.06), wingY + 0.34, sweepBack - 0.12);
      winglet.rotation.z = side * -0.26;
      winglet.rotation.y = side * -0.14;
      bodyTilt.add(winglet);

      // High-wing bracing struts on Cessna
      if (kind === 'cessna') {
        const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 2.55, 8), darkTrimMat);
        strut.userData.sharedMat = true;
        strut.position.set(side * (halfSpan * 0.24), wingY - 0.62, -0.35);
        strut.rotation.z = side * -0.96;
        bodyTilt.add(strut);
      }

      // Leading-edge root extensions (LERX) on fighter jets
      if (kind === 'fighterJet') {
        const lerx = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.1, 2.6), bellyNavyMat);
        lerx.position.set(side * (fuseRadius * 1.05), 1.62, -1.85);
        lerx.rotation.y = side * -0.22;
        bodyTilt.add(lerx);
      }

      if (kind !== 'glider' && kind !== 'cessna' && kind !== 'warbird') {
        const isRearTwin = kind === 'businessJet';
        const isTailPair = kind === 'fighterJet';
        const podX = isTailPair
          ? side * 0.56
          : isRearTwin
            ? side * (fuseRadius * 1.35)
            : side * (halfSpan * 0.36);
        const podY = isTailPair ? 1.56 : isRearTwin ? 2.05 : wingY - 0.42;
        const podZ = isTailPair ? fuseLen * 0.46 : isRearTwin ? fuseLen * 0.34 : -0.55;
        const pod = new THREE.Mesh(new THREE.CapsuleGeometry(isTailPair ? 0.34 : 0.32, isTailPair ? 2.2 : 1.5, 8, 14), bodyMat);
        pod.rotation.x = Math.PI / 2;
        pod.position.set(podX, podY, podZ);
        const intakeRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 8, 18), intakeChromeMat);
        intakeRing.userData.sharedMat = true;
        intakeRing.position.set(podX, podY, podZ - (isTailPair ? 1.25 : 0.92));
        const fanDisc = new THREE.Mesh(getSharedDiscGeo(), fanFaceMat);
        fanDisc.userData.sharedGeo = true;
        fanDisc.userData.sharedMat = true;
        fanDisc.scale.setScalar(0.26);
        fanDisc.position.set(podX, podY, podZ - (isTailPair ? 1.21 : 0.88));
        fanDisc.rotation.y = Math.PI;
        const exhaustRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 16), heatMat);
        exhaustRing.userData.sharedMat = true;
        exhaustRing.position.set(podX, podY, podZ + (isTailPair ? 1.28 : 0.92));
        const pylon = new THREE.Mesh(
          isRearTwin ? new THREE.BoxGeometry(0.65, 0.14, 0.95) : new THREE.BoxGeometry(0.18, 0.32, 1.05),
          bellyNavyMat,
        );
        pylon.position.set(isRearTwin ? side * (fuseRadius * 0.92) : podX, isRearTwin ? podY : wingY - 0.18, podZ);
        bodyTilt.add(pod, intakeRing, fanDisc, exhaustRing);
        if (!isTailPair) bodyTilt.add(pylon);
      }
    }

    if (kind === 'cessna' || kind === 'warbird') {
      const noseProp = new THREE.Group();
      noseProp.position.set(0, 1.56, -(fuseLen * 0.5 + fuseRadius * 2.15));
      const spinCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 14), intakeChromeMat);
      spinCone.userData.sharedMat = true;
      spinCone.rotation.x = -Math.PI / 2;
      noseProp.add(spinCone);
      for (let i = 0; i < 3; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.52, 0.03), darkTrimMat);
        b.userData.sharedMat = true;
        b.rotation.z = (i * Math.PI * 2) / 3;
        b.rotation.y = 0.22;
        noseProp.add(b);
      }
      bodyTilt.add(noseProp);
      propellers.push(noseProp);
    }

    // Swept dorsal tailfin (twin canted fins on fighter jets, T-tail on business jets) + horizontal stabilizer
    const tailZ = fuseLen * 0.46;
    const hTailSpan = halfSpan * 0.36;
    const hShape = new THREE.Shape();
    hShape.moveTo(-hTailSpan, 0.42);
    hShape.lineTo(-0.35, -0.35);
    hShape.lineTo(0.35, -0.35);
    hShape.lineTo(hTailSpan, 0.42);
    hShape.lineTo(hTailSpan, 0.85);
    hShape.lineTo(-hTailSpan, 0.85);
    hShape.closePath();
    const hGeo = new THREE.ExtrudeGeometry(hShape, { depth: 0.09, bevelEnabled: false });
    hGeo.rotateX(Math.PI / 2);
    const hTail = new THREE.Mesh(hGeo, bodyMat);
    hTail.position.set(0, kind === 'businessJet' ? 4.02 : 1.82, kind === 'businessJet' ? tailZ + 0.52 : tailZ);
    const vTailShape = new THREE.Shape();
    vTailShape.moveTo(0, 0);
    vTailShape.lineTo(1.2, 2.25);
    vTailShape.lineTo(2.05, 2.25);
    vTailShape.lineTo(1.65, 0);
    vTailShape.closePath();
    const vTailGeo = new THREE.ExtrudeGeometry(vTailShape, { depth: 0.14, bevelEnabled: false });
    vTailGeo.translate(0, 0, -0.07);
    vTailGeo.rotateY(-Math.PI / 2);
    if (kind === 'fighterJet') {
      for (const side of [-1, 1]) {
        const fin = new THREE.Mesh(vTailGeo, bellyNavyMat);
        fin.position.set(side * 0.68, 1.82, tailZ - 0.88);
        fin.rotation.z = side * -0.32;
        const finTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.92), accentMat);
        finTip.position.set(side * 1.16, 3.88, tailZ + 0.62);
        finTip.rotation.z = side * -0.32;
        bodyTilt.add(fin, finTip);
      }
      bodyTilt.add(hTail);
    } else {
      const tail = new THREE.Mesh(vTailGeo, bellyNavyMat);
      tail.position.set(0, 1.85, tailZ - 0.85);
      const tailAccent = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.55), accentMat);
      tailAccent.position.set(0, 2.95, tailZ + 0.42);
      tailAccent.rotation.x = 0.42;
      bodyTilt.add(hTail, tail, tailAccent);
    }

    const gScale = THREE.MathUtils.clamp(spec.targetMaxSpanOrLen / 14, 0.72, 1.3);
    const noseZ = -spec.targetMaxSpanOrLen * 0.26;
    const mainX = 1.25 * gScale;
    const mainZ = 0.25 * gScale;
    for (const leg of [
      { kind: 'nose' as const, name: 'gear-nose', x: 0, pivotY: 0.96, z: noseZ, r: 0.22 * gScale, w: 0.14 * gScale, door: 'center' as const },
      { kind: 'mainL' as const, name: 'gear-main-l', x: -mainX, pivotY: 1.05, z: mainZ, r: 0.30 * gScale, w: 0.18 * gScale, door: 'left' as const },
      { kind: 'mainR' as const, name: 'gear-main-r', x: mainX, pivotY: 1.05, z: mainZ, r: 0.30 * gScale, w: 0.18 * gScale, door: 'right' as const },
    ]) {
      const built = buildGearLegAssembly({
        name: leg.name,
        x: leg.x,
        pivotY: leg.pivotY,
        z: leg.z,
        wheelRadius: leg.r,
        wheelWidth: leg.w,
        twinWheels: kind === 'airliner' || kind === 'cargoPlane',
        doorSide: leg.door,
      });
      bodyTilt.add(built.pivot);
      if (built.door) {
        bodyTilt.add(built.door.node);
        gearDoors.push(built.door);
      }
      landingGears.push({
        node: built.pivot,
        kind: leg.kind,
        axis: leg.kind === 'nose' ? 'x' : 'z',
        retractAngle: leg.kind === 'nose' ? 1.42 : leg.kind === 'mainL' ? 1.38 : -1.38,
        baseRotX: built.pivot.rotation.x,
        baseRotZ: built.pivot.rotation.z,
      });
      rollingWheels.push({ node: built.wheelGroup, radius: leg.r });
    }
  } else {
    // Glazed heli nose canopy + avionics console + tail boom + skid struts
    const heliGlaze = new THREE.Mesh(new THREE.SphereGeometry(fuseRadius * 0.95, 16, 12), canopyMat);
    heliGlaze.scale.set(0.95, 0.78, 1.25);
    heliGlaze.position.set(0, 1.42, -fuseLen * 0.48);
    heliGlaze.renderOrder = 2;
    const heliDash = new THREE.Mesh(new THREE.PlaneGeometry(fuseRadius * 1.0, fuseRadius * 0.28), avionicsMat);
    heliDash.userData.sharedMat = true;
    heliDash.position.set(0, 1.32, -fuseLen * 0.56);
    heliDash.rotation.x = -0.25;
    const tailBoom = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.34, fuseLen * 0.72, 12), bodyMat);
    tailBoom.rotation.x = Math.PI / 2;
    tailBoom.position.set(0, 1.55, fuseLen * 0.65);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, 0.52), accentMat);
    tailFin.position.set(0, 2.0, fuseLen * 0.96);
    tailFin.rotation.x = 0.28;
    bodyTilt.add(heliGlaze, heliDash, tailBoom, tailFin);

    for (const sx of [-0.95, 0.95]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.8, 8), darkTrimMat);
      skid.userData.sharedMat = true;
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, 0.14, 0);
      const skidBow = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.42, 8), darkTrimMat);
      skidBow.userData.sharedMat = true;
      skidBow.position.set(sx, 0.25, -2.02);
      skidBow.rotation.x = -0.68;
      bodyTilt.add(skid, skidBow);
    }
    // Cross-tube skid struts connecting skids flush to fuselage underside
    for (const zOff of [-0.95, 0.85]) {
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.95, 0.14, zOff),
        new THREE.Vector3(-0.82, 0.56, zOff),
        new THREE.Vector3(0.82, 0.56, zOff),
        new THREE.Vector3(0.95, 0.14, zOff),
      ]);
      const arch = new THREE.Mesh(new THREE.TubeGeometry(archCurve, 12, 0.044, 6, false), darkTrimMat);
      arch.userData.sharedMat = true;
      bodyTilt.add(arch);
    }

    if (kind === 'evtol' || kind === 'heavyDrone') {
      // Quad ducted lift rotors / armored arms for futuristic vertical-lift craft
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const rx = sx * 2.05;
          const rz = sz * 1.45;
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.24), darkTrimMat);
          arm.userData.sharedMat = true;
          arm.scale.set(9.2, 1.0, 1.2);
          arm.position.set(sx * 1.05, 1.56, rz);
          const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.09, 8, 18), kind === 'evtol' ? accentMat : darkTrimMat);
          shroud.rotation.x = Math.PI / 2;
          shroud.position.set(rx, 1.62, rz);
          const quadHub = new THREE.Group();
          quadHub.position.set(rx, 1.62, rz);
          for (let i = 0; i < 3; i++) {
            const qb = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 1.28), accentMat);
            qb.rotation.y = (i * Math.PI * 2) / 3;
            quadHub.add(qb);
          }
          bodyTilt.add(arm, shroud, quadHub);
          mainRotors.push(quadHub);
        }
      }
    } else {
      const rotorHub = new THREE.Group();
      rotorHub.position.set(0, 2.45, 0);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 12), intakeChromeMat);
      mast.userData.sharedMat = true;
      const swash = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 14), heatMat);
      swash.userData.sharedMat = true;
      swash.position.y = -0.1;
      rotorHub.add(mast, swash);
      for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, spec.targetMaxSpanOrLen * 0.82), accentMat);
        b.rotation.y = (i * Math.PI) / 2;
        rotorHub.add(b);
      }
      bodyTilt.add(rotorHub);
      mainRotors.push(rotorHub);
    }

    const tRotor = new THREE.Group();
    tRotor.position.set(0.22, 2.25, fuseLen * 0.98);
    for (let i = 0; i < 4; i++) {
      const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.9, 0.12), accentMat);
      tb.rotation.x = (i * Math.PI) / 2;
      tRotor.add(tb);
    }
    bodyTilt.add(tRotor);
    tailRotors.push(tRotor);
  }

  const rig: GenericAircraftRig = {
    kind,
    root,
    bodyTilt,
    pilotSeatMount,
    copilotSeatMount,
    propellers,
    mainRotors,
    tailRotors,
    aileronL: null,
    aileronR: null,
    elevator: null,
    rudder: null,
    aileronsL: [],
    aileronsR: [],
    elevators: [],
    rudders: [],
    flaps: [],
    landingGears,
    gearDoors,
    rollingWheels,
    shieldBubble,
  };
  bodyTilt.userData.aircraftAnim = rig;
  bodyTilt.userData.aircraftVfx = attachAircraftLightsAndVfx(kind, bodyTilt, rig);
  return rig;
}

export function instantiatePlayerCarFromGlb(
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
  paintHex: number,
): PlayerCarRig {
  const src = bundle.scenes.car_gt3 || bundle.playerCarScene;
  const root = new THREE.Group();
  addGlbContactShadow(root, textures.contactShadow, 2.75, 5.25, 0.62);
  const rig: PlayerCarRig = {
    root,
    wheels: [],
    frontSteerPivots: [],
    brakeLights: new THREE.MeshStandardMaterial({ color: 0xb91c1c, emissive: 0xff1e1e, emissiveIntensity: 0.65 }),
    bodyMesh: new THREE.Mesh(),
    driverDoorPivot: new THREE.Group(),
    passengerDoorPivot: new THREE.Group(),
    seatMount: new THREE.Group(),
    passengerSeatMount: new THREE.Group(),
    steeringWheel: new THREE.Group(),
    boostFlames: [new THREE.Mesh(), new THREE.Mesh()],
    rocketPods: new THREE.Group(),
  };
  if (src) upgradePlayerCarWithGlb(rig, bundle, textures, paintHex);
  return rig;
}

export function instantiatePolice990FromGlb(
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): PoliceCarRig {
  const root = new THREE.Group();
  addGlbContactShadow(root, textures.contactShadow, 2.95, 5.85, 0.64);
  const rig: PoliceCarRig = {
    root,
    wheels: [],
    frontSteerPivots: [],
    blueBeaconL: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.4 }),
    blueBeaconR: new THREE.MeshStandardMaterial({ color: 0x2563eb, emissive: 0x1d8cff, emissiveIntensity: 1.4 }),
    driverDoorPivot: new THREE.Group(),
    seatMount: new THREE.Group(),
    steeringWheel: new THREE.Group(),
    brakeLights: new THREE.MeshStandardMaterial({ color: 0xcc1111, emissive: 0xff2222, emissiveIntensity: 1.4 }),
  };
  upgradePolice990WithGlb(rig, bundle, textures);
  return rig;
}

export function instantiateDirectorate040FromGlb(
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
  plate: DirectorateFleetId,
): DirectorateCarRig {
  const root = new THREE.Group();
  addGlbContactShadow(root, textures.contactShadow, 2.75, 5.25, 0.62);
  const rig: DirectorateCarRig = {
    root,
    wheels: [],
    frontSteerPivots: [],
    blueBeacon: new THREE.MeshStandardMaterial({ color: 0x1d8cff, emissive: 0x0ea5e9, emissiveIntensity: 1.5 }),
    amberBeacon: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xff9800, emissiveIntensity: 1.45 }),
    plate,
    driverDoorPivot: new THREE.Group(),
    seatMount: new THREE.Group(),
    steeringWheel: new THREE.Group(),
    brakeLights: new THREE.MeshStandardMaterial({ color: 0xcc1111, emissive: 0xff2222, emissiveIntensity: 1.35 }),
  };
  upgradeDirectorate040WithGlb(rig, bundle, textures, plate);
  return rig;
}

export function instantiateDornier228FromGlb(
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): DornierRig {
  const base = createBaseAircraftRig('dornier228', textures);
  const res = upgradeAircraftRigWithGlb('dornier228', base.bodyTilt, bundle, textures);
  return {
    root: base.root,
    propL: (res?.propellers[0] as THREE.Group) || new THREE.Group(),
    propR: (res?.propellers[1] as THREE.Group) || new THREE.Group(),
    bodyTilt: base.bodyTilt,
    pilotSeatMount: base.pilotSeatMount,
    copilotSeatMount: base.copilotSeatMount,
    cabinDoorPivot: new THREE.Group(),
    aileronL: (res?.aileronL as THREE.Mesh) || new THREE.Mesh(),
    aileronR: (res?.aileronR as THREE.Mesh) || new THREE.Mesh(),
    elevator: (res?.elevator as THREE.Mesh) || new THREE.Mesh(),
    rudder: (res?.rudder as THREE.Mesh) || new THREE.Mesh(),
    gearGroup: new THREE.Group(),
    shieldBubble: base.shieldBubble,
  };
}

export function upgradeGazelleWithGlb(
  rig: GazelleRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): boolean {
  const res = upgradeAircraftRigWithGlb('gazelle', rig.bodyTilt, bundle, textures);
  if (!res) return false;
  if (res.mainRotors[0]) rig.mainRotor = res.mainRotors[0] as THREE.Group;
  if (res.tailRotors[0]) rig.tailRotor = res.tailRotors[0] as THREE.Group;
  return true;
}

export function upgradePumaWithGlb(
  rig: PumaRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): boolean {
  const res = upgradeAircraftRigWithGlb('puma', rig.bodyTilt, bundle, textures);
  if (!res) return false;
  if (res.mainRotors[0]) rig.mainRotor = res.mainRotors[0] as THREE.Group;
  if (res.tailRotors[0]) rig.tailRotor = res.tailRotors[0] as THREE.Group;
  return true;
}

export function upgradeDornier228WithGlb(
  rig: DornierRig,
  bundle: GlbAssetBundle,
  textures: ProceduralTextureSet,
): boolean {
  const res = upgradeAircraftRigWithGlb('dornier228', rig.bodyTilt, bundle, textures);
  if (!res) return false;
  if (res.propellers[0]) rig.propL = res.propellers[0] as THREE.Group;
  if (res.propellers[1]) rig.propR = res.propellers[1] as THREE.Group;
  if (res.aileronL) rig.aileronL = res.aileronL as THREE.Mesh;
  if (res.aileronR) rig.aileronR = res.aileronR as THREE.Mesh;
  if (res.elevator) rig.elevator = res.elevator as THREE.Mesh;
  if (res.rudder) rig.rudder = res.rudder as THREE.Mesh;
  return true;
}
