import * as THREE from 'three';

export interface WetRoadUniforms {
  uRoadWetness: { value: number };
  uRoadTime: { value: number };
  uRainDropIntensity: { value: number };
}

export function createWetRoadUniforms(): WetRoadUniforms {
  return {
    uRoadWetness: { value: 0 },
    uRoadTime: { value: 0 },
    uRainDropIntensity: { value: 0 },
  };
}

/**
 * Patches a Three.js MeshStandardMaterial via onBeforeCompile so asphalt,
 * highway, and runway surfaces dynamically form organic rain puddles,
 * specular reflections, soaked-tarmac darkening, and subtle raindrop ripples
 * without breaking PBR shadows, fog, or environment maps.
 */
export function applyWetRoadShader(
  material: THREE.MeshStandardMaterial,
  uniforms: WetRoadUniforms,
): void {
  if (material.userData?.wetRoadPatched) return;
  material.userData = { ...material.userData, wetRoadPatched: true };

  const prevCompile = material.onBeforeCompile;
  const prevCacheKey = material.customProgramCacheKey;
  material.customProgramCacheKey = () =>
    `${prevCacheKey ? `${prevCacheKey.call(material)}-` : ''}zero40-wet-road-v2`;

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) {
      prevCompile.call(material, shader, renderer);
    }

    shader.uniforms.uRoadWetness = uniforms.uRoadWetness;
    shader.uniforms.uRoadTime = uniforms.uRoadTime;
    shader.uniforms.uRainDropIntensity = uniforms.uRainDropIntensity;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWetRoadWorldPos;
varying vec3 vWetRoadUpView;
varying vec3 vWetRoadRightView;
varying vec3 vWetRoadFwdView;`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
vec4 wetRoadWp = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  wetRoadWp = batchingMatrix * wetRoadWp;
#endif
#ifdef USE_INSTANCING
  wetRoadWp = instanceMatrix * wetRoadWp;
#endif
vWetRoadWorldPos = (modelMatrix * wetRoadWp).xyz;
vWetRoadUpView = normalize(normalMatrix * vec3(0.0, 1.0, 0.0));
vWetRoadRightView = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));
vWetRoadFwdView = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uRoadWetness;
uniform float uRoadTime;
uniform float uRainDropIntensity;
varying vec3 vWetRoadWorldPos;
varying vec3 vWetRoadUpView;
varying vec3 vWetRoadRightView;
varying vec3 vWetRoadFwdView;

float roadHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float roadNoise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = roadHash21(i);
  float b = roadHash21(i + vec2(1.0, 0.0));
  float c = roadHash21(i + vec2(0.0, 1.0));
  float d = roadHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float roadPuddleFbm(vec2 p) {
  float v = 0.0;
  v += 0.55 * roadNoise2(p * 0.12);
  v += 0.30 * roadNoise2(p * 0.29 + vec2(13.7, -7.1));
  v += 0.15 * roadNoise2(p * 0.68 + vec2(-4.3, 19.2));
  return v;
}

vec2 roadRainRippleOffset(vec2 wp, float t) {
  vec2 cell = floor(wp * 1.85);
  vec2 local = fract(wp * 1.85) - 0.5;
  float h = roadHash21(cell);
  float phase = fract(t * 1.35 + h * 6.2831);
  vec2 center = vec2(roadHash21(cell + 1.3) - 0.5, roadHash21(cell + 7.9) - 0.5) * 0.42;
  vec2 delta = local - center;
  float dist = length(delta);
  float ring = exp(-abs(dist - phase * 0.46) * 26.0) * (1.0 - phase) * sin((dist - phase * 0.46) * 52.0);
  vec2 dir = dist > 0.001 ? delta / dist : vec2(0.0);
  return dir * ring * 0.14;
}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
float roadWetClamped = clamp(uRoadWetness, 0.0, 1.0);
float roadPuddleNoise = roadPuddleFbm(vWetRoadWorldPos.xz);
float roadPuddleMask = smoothstep(0.49 - roadWetClamped * 0.11, 0.68 - roadWetClamped * 0.07, roadPuddleNoise) * roadWetClamped;
if (roadWetClamped > 0.005) {
  float soakDarken = mix(1.0, 0.54, clamp(roadWetClamped * 0.42 + roadPuddleMask * 0.52, 0.0, 0.85));
  diffuseColor.rgb *= soakDarken;
}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
// Subtle dry-day specular sheen variation across worn asphalt & concrete lanes
float dryPatchSheen = smoothstep(0.42, 0.78, roadPuddleNoise);
roughnessFactor = mix(roughnessFactor, min(roughnessFactor, 0.56), dryPatchSheen * 0.42);
if (roadWetClamped > 0.005) {
  float dampRoughness = mix(roughnessFactor, min(roughnessFactor, 0.34), roadWetClamped * 0.8);
  roughnessFactor = mix(dampRoughness, 0.045, roadPuddleMask);
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
if (roadPuddleMask > 0.02) {
  vec2 ripple = vec2(0.0);
  if (uRainDropIntensity > 0.02) {
    ripple = (roadRainRippleOffset(vWetRoadWorldPos.xz, uRoadTime) +
              roadRainRippleOffset(vWetRoadWorldPos.xz + vec2(3.7, 8.2), uRoadTime + 0.47)) *
              uRainDropIntensity;
  }
  vec3 flatPuddleNormal = normalize(vWetRoadUpView + vWetRoadRightView * ripple.x + vWetRoadFwdView * ripple.y);
  normal = normalize(mix(normal, flatPuddleNormal, roadPuddleMask * 0.9));
}`,
      );
  };

  material.needsUpdate = true;
}

/**
 * Traverses the built scene once and hooks every road, tarmac, apron, and runway
 * MeshStandardMaterial matching the procedural road textures into the shared wet-road uniforms.
 */
export function patchSceneRoadMaterials(
  scene: THREE.Scene,
  roadTextureSet: Set<THREE.Texture>,
  uniforms: WetRoadUniforms,
): number {
  let count = 0;
  const seen = new Set<THREE.Material>();
  scene.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || seen.has(mat)) continue;
      seen.add(mat);
      if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
      const matchesRoadTex =
        (mat.roughnessMap && roadTextureSet.has(mat.roughnessMap)) ||
        (mat.bumpMap && roadTextureSet.has(mat.bumpMap)) ||
        (mat.map && roadTextureSet.has(mat.map));
      if (matchesRoadTex) {
        applyWetRoadShader(mat, uniforms);
        count++;
      }
    }
  });
  return count;
}
