import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applySceneVisualQuality, auditSceneVisualQuality } from '../src/game/visualQuality';
import { getRenderQualityProfile } from '../src/game/renderPipeline';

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
assert.ok(night.exposure > high.exposure, 'night exposure must lift the darker environment');
assert.ok(rain.exposure < high.exposure, 'rain exposure must avoid washing out overcast scenes');
console.log('ZERO40 visual-quality verification passed.');
