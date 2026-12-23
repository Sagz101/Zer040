import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applySceneVisualQuality, auditSceneVisualQuality } from '../src/game/visualQuality';
import { getRenderQualityProfile } from '../src/game/renderPipeline';
import {
  createDirectorateCar,
  createDirectorateOfficerCharacter,
  createDornier228,
  createEvSedan,
  createGazelleHelicopter,
  createMercyCharacter,
  createMilitaryGunship,
  createPlayerCar,
  createPlayerCharacter,
  createPoliceCar,
  createPoliceOfficerCharacter,
  createPumaHelicopter,
  playCharacterClip,
  posePlayerCharacter,
} from '../src/game/models';
import { createBaseAircraftRig, updateAircraftVisualState } from '../src/game/gltfAssets';
import type { ProceduralTextureSet } from '../src/game/textures';

function createStubTextures(): ProceduralTextureSet {
  const dummy = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
  dummy.needsUpdate = true;
  const tex = dummy as unknown as THREE.CanvasTexture;
  return {
    asphalt: tex,
    asphaltBump: tex,
    marketRoad: tex,
    gravel: tex,
    runway: tex,
    runwayChisamba: tex,
    runwayLakeshore: tex,
    runwayHighland: tex,
    blastPad: tex,
    apronConcrete: tex,
    airfieldSign: tex,
    terrain: tex,
    contactShadow: tex,
    helipadMain: tex,
    helipadElz: tex,
    platePlayer: tex,
    platePolice: tex,
    plate040MG001: tex,
    plate040MG002: tex,
    plate040MG003: tex,
    policeSideLivery: tex,
    policeCanopy990: tex,
    directorateSideLivery: tex,
    sign50: tex,
    sign60: tex,
    sign80: tex,
    dirSignMarket: tex,
    dirSignHillside: tex,
    dirSignBonusBranch: tex,
    dirSignAirstrip: tex,
    dirSignRunway: tex,
    buildingFacade: tex,
    teaField: tex,
    corrugatedRoof: tex,
    corrugatedBump: tex,
    plasterWall: tex,
    plasterBump: tex,
    pavementConcrete: tex,
    redEarthShoulder: tex,
    loadingBayMarking: tex,
    roadRoughness: tex,
    vehicleRoughness: tex,
    corrugatedRoughness: tex,
    shopSigns: [tex, tex, tex, tex],
    tripleBoulevard: tex,
    motorwayAsphalt: tex,
    railBallast: tex,
    gantryCapital: tex,
    gantryWestRail: tex,
    gantryEastbank: tex,
    gantryChisamba: tex,
    evCanopySign: tex,
    directorate040Badge: tex,
    tireTreadBump: tex,
    brakeRotorBump: tex,
    headlightOptic: tex,
    brickFacade: tex,
    brickBump: tex,
    glassCurtainFacade: tex,
    glassCurtainRoughness: tex,
  };
}

const scene = new THREE.Scene();
const geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute([
  -1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1,
], 3));
geometry.setIndex([0, 1, 2, 0, 2, 3]);
const texture = new THREE.Texture();
const material = new THREE.MeshStandardMaterial({ map: texture, metalness: 0.5, roughness: 0.3 });
const mesh = new THREE.Mesh(geometry, material);
mesh.castShadow = true;
scene.add(mesh);

const renderer = {
  capabilities: { getMaxAnisotropy: () => 16 },
} as unknown as THREE.WebGLRenderer;
const report = applySceneVisualQuality(scene, renderer, 'high');
assert.equal(report.meshes, 1);
assert.equal(report.triangles, 2);
assert.equal(report.materials, 1);
assert.equal(report.texturedMaterials, 1);
assert.equal(report.shadowCasters, 1);
assert.equal(report.shadowReceivers, 1);
assert.equal(report.missingNormals, 0, 'the visual pass should generate missing vertex normals');
assert.equal(texture.anisotropy, 12, 'high quality should use anisotropic filtering where supported');
assert.ok(material.envMapIntensity > 1, 'metallic materials should receive stronger outdoor environment reflections');

const audit = auditSceneVisualQuality(scene);
assert.equal(audit.meshes, 1);
assert.equal(audit.missingNormals, 0);
assert.equal(audit.shadowReceivers, 1);
const medium = getRenderQualityProfile('medium', 'day', 'clear');
const high = getRenderQualityProfile('high', 'day', 'clear');
const night = getRenderQualityProfile('high', 'night', 'clear');
const rain = getRenderQualityProfile('high', 'day', 'rain');
assert.ok(high.shadowMapSize > medium.shadowMapSize, 'High must use denser shadow maps than Medium');
assert.ok(high.skyResolutionScale > medium.skyResolutionScale, 'High must use a higher-resolution sky/environment texture');
assert.ok(high.ssaoSamples > medium.ssaoSamples, 'High must use a denser ambient-occlusion kernel');
assert.ok(high.saturation > medium.saturation, 'High must use richer but controlled colour separation');
assert.ok(high.contrast > medium.contrast, 'High must use stronger cinematic midtone contrast');
assert.ok(high.highlightCompression > medium.highlightCompression, 'High must roll off bright highlights more smoothly');
assert.ok(night.exposure > high.exposure, 'night exposure must lift the darker environment');
assert.ok(rain.exposure < high.exposure, 'rain exposure must avoid washing out overcast scenes');

// Verify GTA 6 fidelity rigs: Humans, Cars, and Aircraft (SSR/Node-safe)
const stubTex = createStubTextures();

const auditObj = (obj: THREE.Object3D) => {
  const s = new THREE.Scene();
  s.add(obj);
  return auditSceneVisualQuality(s);
};

const playerRig = createPlayerCharacter(0xf59e0b, 0x1e293b);
const policeRig = createPoliceOfficerCharacter();
const dirRig = createDirectorateOfficerCharacter();
const mercyRig = createMercyCharacter();
for (const [label, cRig] of [
  ['player', playerRig],
  ['police', policeRig],
  ['directorate', dirRig],
  ['mercy', mercyRig],
] as const) {
  assert.ok(cRig.expressionMeshes?.eyelidL && cRig.expressionMeshes?.eyelidR, `${label} must include upper eyelids`);
  assert.ok(cRig.headGroup && cRig.spineBone && cRig.hips, `${label} must preserve anatomical skeleton`);
  playCharacterClip(cRig, 'talk', 0.16);
  posePlayerCharacter(cRig, 'walk', 1.4, 2.5);
  const cAudit = auditObj(cRig.root);
  assert.equal(cAudit.missingNormals, 0, `${label} must have clean vertex normals`);
  assert.ok(cAudit.triangles >= 1500, `${label} must meet hero triangle fidelity (${cAudit.triangles})`);
}

const playerCar = createPlayerCar(stubTex, 0x0ea5e9, true);
const policeCar = createPoliceCar(stubTex);
const dirCar = createDirectorateCar(stubTex, '040 MG 001');
const evSedan = createEvSedan(stubTex, 0x2563eb);
assert.equal(playerCar.wheels.length, 4);
assert.equal(policeCar.wheels.length, 4);
assert.equal(dirCar.wheels.length, 4);
for (const [label, obj] of [
  ['playerCar', playerCar.root],
  ['policeCar', policeCar.root],
  ['directorateCar', dirCar.root],
  ['evSedan', evSedan],
] as const) {
  const vAudit = auditObj(obj);
  assert.equal(vAudit.missingNormals, 0, `${label} must have clean vertex normals`);
  assert.ok(vAudit.triangles >= 900, `${label} must meet car geometry fidelity (${vAudit.triangles})`);
}

const dornier = createDornier228(stubTex);
const gazelle = createGazelleHelicopter(stubTex);
const puma = createPumaHelicopter(stubTex);
const gunship = createMilitaryGunship(stubTex);
const fighterBase = createBaseAircraftRig('fighterJet', stubTex);
const airlinerBase = createBaseAircraftRig('airliner', stubTex);

for (const [label, airRoot, animTarget, expectBlur] of [
  ['dornier228', dornier.root, dornier.bodyTilt, true],
  ['gazelle', gazelle.root, gazelle.bodyTilt, true],
  ['puma', puma.root, puma.bodyTilt, true],
  ['gunship', gunship.root, gunship.root, true],
  ['fighterBase', fighterBase.root, fighterBase.bodyTilt, false],
  ['airlinerBase', airlinerBase.root, airlinerBase.bodyTilt, false],
] as const) {
  assert.ok(animTarget.userData.aircraftVfx, `${label} must attach aircraftVfx`);
  assert.ok(animTarget.userData.aircraftVfx.navPortMat && animTarget.userData.aircraftVfx.strobeMat, `${label} must expose nav & strobe materials`);
  if (expectBlur) {
    assert.ok(animTarget.userData.aircraftVfx.propBlurMats.length >= 1, `${label} must attach blur discs`);
  } else {
    assert.ok(animTarget.userData.aircraftVfx.jetGlowCones.length >= 1, `${label} must attach jet afterburner/exhaust cones`);
  }
  updateAircraftVisualState(animTarget, {
    elapsedSec: 2.08,
    engineProgress: 0.95,
    throttlePct: 82,
    airspeedMs: 55,
    forwardSpeedMs: 55,
    grounded: false,
    aglM: 120,
    timeOfDay: 'night',
    weather: 'clear',
    dt: 0.016,
  });
  const aAudit = auditObj(airRoot);
  assert.equal(aAudit.missingNormals, 0, `${label} must have clean vertex normals`);
  assert.ok(aAudit.triangles >= 400, `${label} must meet aircraft geometry fidelity (${aAudit.triangles})`);
}

console.log('ZERO40 visual-quality verification passed.');
