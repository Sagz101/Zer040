import * as THREE from 'three';
import type { GraphicsPreset } from '../types/game';

export interface SceneVisualQualityReport {
  meshes: number;
  triangles: number;
  materials: number;
  texturedMaterials: number;
  shadowCasters: number;
  shadowReceivers: number;
  missingNormals: number;
  anisotropyApplied: number;
}

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'aoMap',
  'emissiveMap',
  'bumpMap',
  'displacementMap',
  'alphaMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
] as const;

/**
 * Applies a consistent, conservative PBR finishing pass to the assembled world.
 * It deliberately preserves authored roughness, paint, weather and damage values.
 */
export function applySceneVisualQuality(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  preset: GraphicsPreset,
): SceneVisualQualityReport {
  const maxAnisotropy = Math.max(1, renderer.capabilities.getMaxAnisotropy());
  const targetAnisotropy = Math.min(maxAnisotropy, preset === 'high' ? 12 : preset === 'medium' ? 8 : 4);
  const materials = new Set<THREE.Material>();
  let meshes = 0;
  let triangles = 0;
  let texturedMaterials = 0;
  let shadowCasters = 0;
  let shadowReceivers = 0;
  let missingNormals = 0;
  let anisotropyApplied = 0;

  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    meshes++;
    const geometry = mesh.geometry;
    const positions = geometry.getAttribute('position');
    if (positions && !geometry.getAttribute('normal')) {
      geometry.computeVertexNormals();
    }
    if (positions && !geometry.getAttribute('normal')) missingNormals++;
    if (!geometry.boundingSphere && positions) geometry.computeBoundingSphere();
    triangles += geometry.index ? geometry.index.count / 3 : positions ? positions.count / 3 : 0;

    if (mesh.userData.zero40NoReceiveShadow !== true) mesh.receiveShadow = true;
    if (mesh.castShadow) shadowCasters++;
    if (mesh.receiveShadow) shadowReceivers++;

    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      const pbr = material as THREE.MeshStandardMaterial;
      if (pbr.isMeshStandardMaterial) {
        // Give metallic trim and clear-coated paint a stronger response to the outdoor PMREM.
        if (pbr.envMapIntensity <= 1.001) {
          pbr.envMapIntensity = pbr.metalness >= 0.3 ? 1.2 : pbr.roughness <= 0.28 ? 1.08 : 1.0;
        }
      }
      let hasTexture = false;
      for (const slot of TEXTURE_SLOTS) {
        const texture = (material as unknown as Record<string, unknown>)[slot] as THREE.Texture | null;
        if (!texture?.isTexture) continue;
        hasTexture = true;
        if (texture.anisotropy < targetAnisotropy) {
          texture.anisotropy = targetAnisotropy;
          texture.needsUpdate = true;
          anisotropyApplied++;
        }
      }
      if (hasTexture) texturedMaterials++;
    }
  });

  return {
    meshes,
    triangles: Math.round(triangles),
    materials: materials.size,
    texturedMaterials,
    shadowCasters,
    shadowReceivers,
    missingNormals,
    anisotropyApplied,
  };
}

export function auditSceneVisualQuality(scene: THREE.Scene): SceneVisualQualityReport {
  const materials = new Set<THREE.Material>();
  let meshes = 0;
  let triangles = 0;
  let texturedMaterials = 0;
  let shadowCasters = 0;
  let shadowReceivers = 0;
  let missingNormals = 0;
  scene.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    meshes++;
    const positions = mesh.geometry.getAttribute('position');
    if (positions && !mesh.geometry.getAttribute('normal')) missingNormals++;
    triangles += mesh.geometry.index ? mesh.geometry.index.count / 3 : positions ? positions.count / 3 : 0;
    if (mesh.castShadow) shadowCasters++;
    if (mesh.receiveShadow) shadowReceivers++;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of list) {
      if (!material) continue;
      materials.add(material);
      if (TEXTURE_SLOTS.some((slot) => {
        const value = (material as unknown as Record<string, unknown>)[slot] as THREE.Texture | null;
        return Boolean(value?.isTexture);
      })) texturedMaterials++;
    }
  });
  return {
    meshes,
    triangles: Math.round(triangles),
    materials: materials.size,
    texturedMaterials,
    shadowCasters,
    shadowReceivers,
    missingNormals,
    anisotropyApplied: 0,
  };
}
