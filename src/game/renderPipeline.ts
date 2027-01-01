import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { SSAOPass } from 'three/addons/postprocessing/SSAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { GraphicsPreset, TargetFps, TimeOfDay, WeatherMode } from '../types/game';

export interface RenderResolutionSpec {
  preset: GraphicsPreset;
  nativeDpr: number;
  relativeScale: number;
  effectiveDpr: number;
  renderWidth: number;
  renderHeight: number;
  msaaSamples: number;
}

export interface WebGpuTrialReport {
  webgpuSupported: boolean;
  forceWebgl: boolean;
  adoptedBackend: 'webgl2';
  trialStatus: 'skipped-force-webgl' | 'unsupported-no-navigator-gpu' | 'adapter-unavailable' | 'benchmarked' | 'failed';
  trialInitMs: number | null;
  trialFrameMs: number | null;
  notes: string;
}

export interface GovernorSnapshot {
  locked: boolean;
  stage: number; // 0 = nominal, 1 = -12% scale, 2 = -24% scale, 3 = postFX off, 4 = shadows off
  scaleDelta: number;
  allowPostFx: boolean;
  allowShadows: boolean;
  frameMsEma: number;
  renderMsEma: number;
  cpuMsEma: number;
  postFxMsEma: number;
}

export interface RenderQualityProfile {
  skyResolutionScale: number;
  shadowMapSize: number;
  ssaoSamples: number;
  ssaoRadius: number;
  bloomStrength: number;
  exposure: number;
  saturation: number;
  contrast: number;
  highlightCompression: number;
}

export function getRenderQualityProfile(
  preset: GraphicsPreset,
  timeOfDay: TimeOfDay = 'day',
  weather: WeatherMode = 'clear',
  beforeVariant = false,
): RenderQualityProfile {
  const high = preset === 'high';
  const medium = preset === 'medium';
  const weatherExposure = weather === 'rain' || weather === 'fog' ? 0.94 : 1.0;
  const timeExposure = timeOfDay === 'night' ? 1.15 : timeOfDay === 'dawn' ? 1.08 : 1.04;
  return {
    skyResolutionScale: high ? 2 : 1,
    shadowMapSize: high ? 4096 : medium ? 2048 : 0,
    ssaoSamples: high ? 20 : medium ? 8 : 0,
    ssaoRadius: high ? 6.2 : medium ? 3.8 : 0,
    bloomStrength: beforeVariant ? 0.12 : timeOfDay === 'night' ? 0.30 : high ? 0.22 : medium ? 0.16 : 0.11,
    exposure: beforeVariant ? 1.0 : THREE.MathUtils.clamp(timeExposure * weatherExposure, 0.9, 1.18),
    saturation: high ? 1.13 : medium ? 1.08 : 1.03,
    contrast: high ? 1.07 : medium ? 1.045 : 1.02,
    highlightCompression: high ? 0.28 : medium ? 0.22 : 0.14,
  };
}

const FORCE_WEBGL_STORAGE_KEY = 'zero40_force_webgl_v1';

export function readInitialForceWebgl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('forceWebgl') === '1' || params.get('forceWebgl') === 'true') {
      return true;
    }
    return localStorage.getItem(FORCE_WEBGL_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function persistForceWebgl(val: boolean): void {
  try {
    localStorage.setItem(FORCE_WEBGL_STORAGE_KEY, val ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

/**
 * Native-relative render scale per preset with sensible floors & ceilings.
 * Keeps DOM HUD crisp at native resolution while tuning 3D fill-rate on 1x..3x+ Android screens.
 */
export function computeRenderResolution(
  cssWidth: number,
  cssHeight: number,
  nativeDpr: number,
  preset: GraphicsPreset,
  governorScaleDelta = 0,
): RenderResolutionSpec {
  const safeDpr = Math.max(1, Math.min(4, nativeDpr || 1));
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);

  let baseScale = 0.72;
  let floorDpr = 1.0;
  let ceilDpr = 2.15;
  let msaaSamples = 2;

  if (preset === 'low') {
    baseScale = 0.52;
    floorDpr = 0.85;
    ceilDpr = 1.55;
    msaaSamples = 0;
  } else if (preset === 'high') {
    baseScale = 0.9;
    floorDpr = 1.15;
    ceilDpr = 2.75;
    msaaSamples = 4;
  }

  const adjustedScale = Math.max(0.38, baseScale + governorScaleDelta);
  const effectiveCeiling = Math.max(floorDpr, ceilDpr + governorScaleDelta * 1.1);
  const effectiveDpr = Number(
    Math.min(effectiveCeiling, Math.max(floorDpr, safeDpr * adjustedScale)).toFixed(3),
  );

  return {
    preset,
    nativeDpr: safeDpr,
    relativeScale: Number((effectiveDpr / safeDpr).toFixed(3)),
    effectiveDpr,
    renderWidth: Math.max(1, Math.round(safeW * effectiveDpr)),
    renderHeight: Math.max(1, Math.round(safeH * effectiveDpr)),
    msaaSamples,
  };
}

// Reusable scratch vectors for zero-GC light-space shadow texel snapping
const _snapLightDir = new THREE.Vector3();
const _snapRight = new THREE.Vector3();
const _snapUp = new THREE.Vector3();
const _snapWorldUp = new THREE.Vector3(0, 1, 0);
const _snapPos = new THREE.Vector3();

/**
 * Snaps directional sun target & position onto exact shadow-map texel increments
 * in light-view space, eliminating shadow-edge shimmer during vehicle/aircraft motion.
 */
export function snapSunLightToShadowTexels(
  sunLight: THREE.DirectionalLight,
  focusX: number,
  focusZ: number,
  offsetX: number,
  offsetY: number,
  offsetZ: number,
  frustumHalfSpan = 68,
  shadowMapSize = 2048,
): { snappedX: number; snappedZ: number } {
  const safeSize = Math.max(256, shadowMapSize);
  const texelWorldSize = (frustumHalfSpan * 2) / safeSize;

  _snapLightDir.set(offsetX, offsetY, offsetZ).normalize();
  _snapRight.crossVectors(_snapWorldUp, _snapLightDir);
  if (_snapRight.lengthSq() < 1e-6) {
    _snapRight.set(1, 0, 0);
  } else {
    _snapRight.normalize();
  }
  _snapUp.crossVectors(_snapLightDir, _snapRight).normalize();

  _snapPos.set(focusX, 0, focusZ);
  const uCoord = _snapPos.dot(_snapRight);
  const vCoord = _snapPos.dot(_snapUp);

  const snappedU = Math.round(uCoord / texelWorldSize) * texelWorldSize;
  const snappedV = Math.round(vCoord / texelWorldSize) * texelWorldSize;

  const deltaU = snappedU - uCoord;
  const deltaV = snappedV - vCoord;

  // Project light-plane snap offset onto ground plane along light direction so target stays at y=0
  const dx = _snapRight.x * deltaU + _snapUp.x * deltaV;
  const dy = _snapRight.y * deltaU + _snapUp.y * deltaV;
  const dz = _snapRight.z * deltaU + _snapUp.z * deltaV;

  const tPlane = Math.abs(_snapLightDir.y) > 1e-4 ? -dy / _snapLightDir.y : 0;
  const snappedX = focusX + dx + _snapLightDir.x * tPlane;
  const snappedZ = focusZ + dz + _snapLightDir.z * tPlane;

  sunLight.target.position.set(snappedX, 0, snappedZ);
  sunLight.target.updateMatrixWorld();
  sunLight.position.set(snappedX + offsetX, offsetY, snappedZ + offsetZ);
  return { snappedX, snappedZ };
}

/**
 * Lightweight 5-tap Contrast-Adaptive Sharpen + Warm Malawi Grading + Subtle Vignette pass.
 */
const MalawiGradeSharpenShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uSharpen: { value: 0.24 },
    uVignette: { value: 0.12 },
    uWarmth: { value: 0.012 },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.045 },
    uHighlightCompression: { value: 0.22 },
    uNightLift: { value: 0.0 },
    uTime: { value: 0.0 },
    uHeatHaze: { value: 0.0 },
    uSpeedRatio: { value: 0.0 },
    uProximityRush: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uSharpen;
    uniform float uVignette;
    uniform float uWarmth;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uHighlightCompression;
    uniform float uNightLift;
    uniform float uTime;
    uniform float uHeatHaze;
    uniform float uSpeedRatio;
    uniform float uProximityRush;
    varying vec2 vUv;

    void main() {
      vec2 texel = 1.0 / max(uResolution, vec2(1.0));
      vec2 uv = vUv;

      // Subtle horizon & hot-asphalt shimmering mirage when Heat Haze is active
      float hazeMask = 0.0;
      if (uHeatHaze > 0.001) {
        hazeMask = smoothstep(0.16, 0.52, vUv.y) * (1.0 - smoothstep(0.66, 0.96, vUv.y));
        float waveA = sin(vUv.y * 54.0 - uTime * 5.2 + vUv.x * 14.0);
        float waveB = cos(vUv.y * 86.0 - uTime * 7.4 - vUv.x * 22.0);
        float dx = (waveA * 0.65 + waveB * 0.35) * 0.0021 * uHeatHaze * hazeMask;
        float dy = (waveB * 0.55 - waveA * 0.45) * 0.0014 * uHeatHaze * hazeMask;
        uv = clamp(vUv + vec2(dx, dy), vec2(0.001), vec2(0.999));
      }

      vec3 c = texture2D(tDiffuse, uv).rgb;
      vec3 n = texture2D(tDiffuse, clamp(uv + vec2(0.0, texel.y), vec2(0.001), vec2(0.999))).rgb;
      vec3 s = texture2D(tDiffuse, clamp(uv - vec2(0.0, texel.y), vec2(0.001), vec2(0.999))).rgb;
      vec3 e = texture2D(tDiffuse, clamp(uv + vec2(texel.x, 0.0), vec2(0.001), vec2(0.999))).rgb;
      vec3 w = texture2D(tDiffuse, clamp(uv - vec2(texel.x, 0.0), vec2(0.001), vec2(0.999))).rgb;

      // Contrast-adaptive 5-tap sharpen (clamped so high-contrast edges do not ring)
      vec3 avg = 0.25 * (n + s + e + w);
      vec3 detail = clamp(c - avg, vec3(-0.18), vec3(0.18));
      vec3 col = clamp(c + detail * uSharpen, 0.0, 1.0);

      // Visceral peripheral radial speed blur + micro chromatic pull (center stays razor sharp)
      vec2 centered = vUv - 0.5;
      float radialDist = length(centered);
      float rushDrive = clamp(uSpeedRatio * 0.85 + uProximityRush * 0.65, 0.0, 1.35);
      float edgeMask = smoothstep(0.18, 0.68, radialDist);
      if (rushDrive > 0.18 && edgeMask > 0.001) {
        vec2 radDir = centered / max(radialDist, 0.0001);
        float streakAmp = (rushDrive - 0.18) * edgeMask * 0.0145;
        vec3 s1 = texture2D(tDiffuse, clamp(uv - radDir * streakAmp * 0.55, vec2(0.001), vec2(0.999))).rgb;
        vec3 s2 = texture2D(tDiffuse, clamp(uv - radDir * streakAmp * 1.15, vec2(0.001), vec2(0.999))).rgb;
        float chromaShift = streakAmp * 0.38;
        float rPull = texture2D(tDiffuse, clamp(uv + radDir * chromaShift, vec2(0.001), vec2(0.999))).r;
        float bPull = texture2D(tDiffuse, clamp(uv - radDir * chromaShift, vec2(0.001), vec2(0.999))).b;
        vec3 streakCol = (col * 0.45 + s1 * 0.35 + s2 * 0.20);
        streakCol.r = mix(streakCol.r, rPull, 0.32 * edgeMask);
        streakCol.b = mix(streakCol.b, bPull, 0.32 * edgeMask);
        col = mix(col, streakCol, clamp(edgeMask * rushDrive * 0.72, 0.0, 0.78));
      }

      // Subtle warm golden-afternoon lift / cool night shadow trim (post-OutputPass display sRGB)
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 warmTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.25, 1.0 - uWarmth * 0.85);
      vec3 nightTint = vec3(0.95, 0.99, 1.08);
      col *= mix(warmTint, nightTint, uNightLift);

      // Cinematic display-space finishing: richer but restrained colour separation,
      // controlled midtone contrast and soft highlight roll-off on bright paint/glass.
      float gradeLuma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gradeLuma), col, uSaturation);
      col = (col - vec3(0.5)) * uContrast + vec3(0.5);
      vec3 highlightExcess = max(col - vec3(0.76), vec3(0.0));
      col -= highlightExcess * uHighlightCompression;

      // Warm horizon mirage glare during heat haze
      col += vec3(0.026, 0.016, -0.006) * uHeatHaze * hazeMask;

      // Gentle highlight-preserving contrast boost
      col = mix(col, smoothstep(0.0, 1.0, col), 0.09);

      // Clean edge vignette (tightens subtly during high-speed proximity rush)
      float dynVignette = uVignette + uProximityRush * 0.08 + uSpeedRatio * 0.03;
      float vig = 1.0 - dot(centered, centered) * dynVignette * 2.2;
      col *= clamp(vig, 0.66, 1.0);

      // Preserve soft shadow legibility at night
      col += vec3(0.008, 0.011, 0.018) * uNightLift * (1.0 - smoothstep(0.0, 0.35, luma));

      // Subtle screen-space interleaved gradient dither prevents 8-bit sky & vignette banding
      float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      col += (dither - 0.5) / 255.0;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

/**
 * Hysteresis frame-time governor:
 * Steps down resolution scale first, then post-FX, then shadows after sustained over-budget (>= 2.5s),
 * and restores slowly only after >= 8.0s of sustained headroom to prevent mobile flicker or heat cycling.
 */
export class PerformanceGovernor {
  private locked = false;
  private stage = 0; // 0..4
  private frameMsEma = 16.6;
  private renderMsEma = 8.0;
  private cpuMsEma = 4.0;
  private postFxMsEma = 0;
  private overBudgetSec = 0;
  private headroomSec = 0;
  private cooldownSec = 0;

  public setLocked(locked: boolean): void {
    this.locked = locked;
    if (locked) {
      this.overBudgetSec = 0;
      this.headroomSec = 0;
    }
  }

  public isLocked(): boolean {
    return this.locked;
  }

  public reset(): void {
    this.stage = 0;
    this.overBudgetSec = 0;
    this.headroomSec = 0;
    this.cooldownSec = 0;
  }

  public recordSample(
    renderMs: number,
    postFxMs: number,
    dtSec: number,
    targetFps: TargetFps,
    cpuMs = 0,
  ): boolean {
    const safeRenderMs = Math.min(100, Math.max(1, renderMs));
    const safeCpuMs = Math.min(100, Math.max(0, cpuMs));
    const safeFrameMs = Math.min(100, Math.max(2, safeRenderMs + safeCpuMs));

    this.renderMsEma = this.renderMsEma * 0.9 + safeRenderMs * 0.1;
    this.cpuMsEma = this.cpuMsEma * 0.9 + safeCpuMs * 0.1;
    this.frameMsEma = this.frameMsEma * 0.9 + safeFrameMs * 0.1;
    this.postFxMsEma = this.postFxMsEma * 0.9 + Math.max(0, postFxMs) * 0.1;

    if (this.locked) return false;
    if (this.cooldownSec > 0) {
      this.cooldownSec = Math.max(0, this.cooldownSec - dtSec);
      return false;
    }

    const overThreshold = targetFps === 60 ? 18.8 : 35.5;
    const underThreshold = targetFps === 60 ? 13.5 : 23.5;

    // Only step down render resolution / GPU features when GPU render time itself is the bottleneck.
    // If JS CPU simulation is saturating the frame while GPU renderMs is comfortably under budget, do not punish resolution.
    const isCpuBound = this.cpuMsEma > this.renderMsEma * 1.35 && this.renderMsEma < overThreshold * 0.78;
    const gpuOrTotalExceeded = !isCpuBound && this.renderMsEma > overThreshold;

    if (gpuOrTotalExceeded) {
      this.overBudgetSec += dtSec;
      this.headroomSec = 0;
      if (this.overBudgetSec >= 2.5 && this.stage < 4) {
        this.stage++;
        this.overBudgetSec = 0;
        this.cooldownSec = 3.0;
        return true;
      }
    } else if (this.renderMsEma < underThreshold) {
      this.headroomSec += dtSec;
      this.overBudgetSec = Math.max(0, this.overBudgetSec - dtSec * 0.5);
      if (this.headroomSec >= 8.0 && this.stage > 0) {
        this.stage--;
        this.headroomSec = 0;
        this.cooldownSec = 4.0;
        return true;
      }
    } else {
      this.overBudgetSec = Math.max(0, this.overBudgetSec - dtSec * 0.35);
      this.headroomSec = Math.max(0, this.headroomSec - dtSec * 0.35);
    }

    return false;
  }

  public getSnapshot(): GovernorSnapshot {
    const scaleDelta = this.stage === 0 ? 0 : this.stage === 1 ? -0.12 : -0.24;
    return {
      locked: this.locked,
      stage: this.stage,
      scaleDelta,
      allowPostFx: this.stage < 3,
      allowShadows: this.stage < 4,
      frameMsEma: Number(this.frameMsEma.toFixed(2)),
      renderMsEma: Number(this.renderMsEma.toFixed(2)),
      cpuMsEma: Number(this.cpuMsEma.toFixed(2)),
      postFxMsEma: Number(this.postFxMsEma.toFixed(2)),
    };
  }
}

/**
 * Generates an equirectangular procedural sky texture tailored to Malawian daylight,
 * golden hour, night stars, rain clouds, or mist.
 */
function buildProceduralSkyCanvas(timeOfDay: TimeOfDay, weather: WeatherMode, beforeVariant: boolean, resolutionScale = 1): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 512 * resolutionScale;
  c.height = 256 * resolutionScale;
  const ctx = c.getContext('2d')!;
  ctx.scale(resolutionScale, resolutionScale);

  // Crisp sunlit coastal daylight sky inspired by clear high-altitude Rayleigh scattering
  let zenith = '#1f5fad';
  let upperSky = '#3e84cd';
  let midSky = '#7cb6e6';
  let horizon = '#cde2f3';
  let groundTop = '#4b6b7d';
  let groundBot = '#2a3538';
  let sunColor = 'rgba(255, 248, 224, 0.96)';

  if (beforeVariant) {
    zenith = '#6aa7db';
    upperSky = '#8abce2';
    midSky = '#a8cce6';
    horizon = '#dcc9a7';
    groundTop = '#8f5236';
    groundBot = '#3a2216';
  } else if (timeOfDay === 'dawn') {
    zenith = '#233c6e';
    upperSky = '#525f8c';
    midSky = '#9e7590';
    horizon = '#f4b078';
    groundTop = '#6c412d';
    groundBot = '#2c1b14';
    sunColor = 'rgba(255, 198, 132, 0.95)';
  } else if (timeOfDay === 'night') {
    zenith = '#040914';
    upperSky = '#081224';
    midSky = '#0d1b30';
    horizon = '#182b42';
    groundTop = '#0f161f';
    groundBot = '#070b10';
    sunColor = 'rgba(196, 218, 250, 0.5)';
  }

  if (weather === 'rain') {
    if (timeOfDay === 'night') {
      zenith = '#05080d';
      upperSky = '#080c14';
      midSky = '#0b1119';
      horizon = '#151e28';
    } else {
      zenith = '#465766';
      upperSky = '#5b6c7a';
      midSky = '#72828f';
      horizon = '#94a3ae';
      groundTop = '#4d504d';
      groundBot = '#2b2d2c';
      sunColor = 'rgba(226, 236, 244, 0.28)';
    }
  } else if (weather === 'fog') {
    if (timeOfDay === 'night') {
      horizon = '#1e2c3a';
    } else {
      zenith = '#8d9ca6';
      upperSky = '#a3b0b8';
      midSky = '#b8c3ca';
      horizon = '#d5dce0';
      sunColor = 'rgba(255, 246, 230, 0.38)';
    }
  }

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, zenith);
  grad.addColorStop(0.18, upperSky);
  grad.addColorStop(0.36, midSky);
  grad.addColorStop(0.495, horizon);
  grad.addColorStop(0.515, groundTop);
  grad.addColorStop(1.0, groundBot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle horizon atmospheric scattering glow band
  if (timeOfDay !== 'night' && weather !== 'rain') {
    const hazeGrad = ctx.createLinearGradient(0, 108, 0, 134);
    hazeGrad.addColorStop(0, 'rgba(220, 236, 250, 0)');
    hazeGrad.addColorStop(0.7, timeOfDay === 'dawn' ? 'rgba(255, 198, 150, 0.28)' : 'rgba(232, 243, 255, 0.34)');
    hazeGrad.addColorStop(1, 'rgba(220, 236, 250, 0)');
    ctx.fillStyle = hazeGrad;
    ctx.fillRect(0, 108, 512, 26);
  }

  // Crisp luminous sun / moon disc + Mie scattering corona (bright spot powers car clearcoat reflections)
  const sunX = 365;
  const sunY = timeOfDay === 'dawn' ? 114 : timeOfDay === 'night' ? 76 : 82;
  const sunRad = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 104);
  sunRad.addColorStop(0, sunColor);
  sunRad.addColorStop(0.1, sunColor.replace(/[\d.]+\)$/, '0.72)'));
  sunRad.addColorStop(0.28, sunColor.replace(/[\d.]+\)$/, '0.32)'));
  sunRad.addColorStop(0.65, sunColor.replace(/[\d.]+\)$/, '0.09)'));
  sunRad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sunRad;
  ctx.fillRect(sunX - 106, sunY - 106, 212, 212);

  // Two-layer distant atmospheric coastal/highland mountain silhouettes for crisp aerial perspective
  const horizonBandY = 128;
  const drawRidge = (color: string, amp: number, freq: number, phase: number, baseLift: number) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, horizonBandY + 2);
    for (let px = 0; px <= 512; px += 4) {
      const h =
        baseLift +
        Math.sin(px * freq + phase) * amp +
        Math.cos(px * freq * 2.35 + phase * 1.7) * (amp * 0.52) +
        Math.sin(px * freq * 4.9 - phase) * (amp * 0.24);
      ctx.lineTo(px, horizonBandY - Math.max(0, h));
    }
    ctx.lineTo(512, horizonBandY + 4);
    ctx.closePath();
    ctx.fill();
  };
  drawRidge(
    timeOfDay === 'night'
      ? 'rgba(18, 32, 50, 0.65)'
      : timeOfDay === 'dawn'
        ? 'rgba(104, 72, 92, 0.30)'
        : weather === 'rain'
          ? 'rgba(68, 82, 94, 0.38)'
          : 'rgba(110, 146, 178, 0.34)',
    5.6,
    0.021,
    0.4,
    4.5,
  );
  drawRidge(
    timeOfDay === 'night'
      ? 'rgba(12, 22, 36, 0.78)'
      : timeOfDay === 'dawn'
        ? 'rgba(72, 48, 58, 0.38)'
        : weather === 'rain'
          ? 'rgba(54, 66, 76, 0.44)'
          : 'rgba(84, 118, 148, 0.30)',
    3.6,
    0.032,
    2.1,
    2.2,
  );

  // Soft sunlit cirrus wisps & subtle high cumulus (never harsh blobs) or clear night starfield
  let s = 13379;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  if (timeOfDay === 'night' && weather === 'clear') {
    for (let i = 0; i < 160; i++) {
      const sx = rand() * 512;
      const sy = rand() * 108;
      const a = 0.25 + rand() * 0.7;
      const sz = rand() > 0.88 ? 2 : 1.2;
      ctx.fillStyle = `rgba(226, 238, 255, ${a.toFixed(2)})`;
      ctx.fillRect(sx, sy, sz, sz);
    }
  } else {
    const cloudCount = weather === 'rain' ? 38 : 22;
    const cloudAlpha = weather === 'rain' ? 0.34 : timeOfDay === 'night' ? 0.06 : 0.20;
    const cloudTop = timeOfDay === 'dawn' ? '255, 224, 194' : weather === 'rain' ? '106, 118, 130' : '255, 255, 255';
    const cloudBase = timeOfDay === 'dawn' ? '168, 122, 136' : weather === 'rain' ? '64, 76, 88' : '188, 212, 235';
    for (let i = 0; i < cloudCount; i++) {
      const cx = rand() * 512;
      const cy = 44 + rand() * 68;
      const rx = 28 + rand() * 68;
      const ry = 3.5 + rand() * 8.5;
      // Soft cool underside
      ctx.save();
      ctx.translate(cx, cy + ry * 0.35);
      ctx.scale(1, ry / rx);
      const underG = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
      underG.addColorStop(0, `rgba(${cloudBase}, ${(cloudAlpha * 0.72).toFixed(3)})`);
      underG.addColorStop(1, `rgba(${cloudBase}, 0)`);
      ctx.fillStyle = underG;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // Sunlit top wisp
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, (ry * 0.9) / rx);
      const topG = ctx.createRadialGradient(0, 0, 1, 0, 0, rx);
      topG.addColorStop(0, `rgba(${cloudTop}, ${cloudAlpha.toFixed(3)})`);
      topG.addColorStop(1, `rgba(${cloudTop}, 0)`);
      ctx.fillStyle = topG;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return c;
}

export function createMalawiEnvTexture(
  renderer: THREE.WebGLRenderer,
  timeOfDay: TimeOfDay,
  weather: WeatherMode,
  beforeVariant = false,
  resolutionScale = 1,
): { envTex: THREE.Texture; skyTex: THREE.CanvasTexture } {
  const skyCanvas = buildProceduralSkyCanvas(timeOfDay, weather, beforeVariant, resolutionScale);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.needsUpdate = true;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRt = pmrem.fromEquirectangular(skyTex);
  pmrem.dispose();

  return { envTex: envRt.texture, skyTex };
}

/**
 * Performs a safe, bounded side-by-side probe of three/webgpu vs WebGL2 when supported
 * so real devices can measure WebGPU init + single-frame cost without breaking fallback.
 */
export async function runWebGpuTrialDiagnostic(forceWebgl: boolean): Promise<WebGpuTrialReport> {
  if (forceWebgl) {
    return {
      webgpuSupported: typeof navigator !== 'undefined' && 'gpu' in navigator,
      forceWebgl: true,
      adoptedBackend: 'webgl2',
      trialStatus: 'skipped-force-webgl',
      trialInitMs: null,
      trialFrameMs: null,
      notes: 'Force-WebGL switch active (?forceWebgl=1 or Settings). Using WebGL2 + EffectComposer.',
    };
  }
  const nav = typeof navigator !== 'undefined' ? (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }) : undefined;
  if (!nav || !nav.gpu) {
    return {
      webgpuSupported: false,
      forceWebgl: false,
      adoptedBackend: 'webgl2',
      trialStatus: 'unsupported-no-navigator-gpu',
      trialInitMs: null,
      trialFrameMs: null,
      notes: 'navigator.gpu unavailable in this browser/WebView; staying on WebGL2.',
    };
  }
  try {
    const adapter = await nav.gpu.requestAdapter();
    if (!adapter) {
      return {
        webgpuSupported: false,
        forceWebgl: false,
        adoptedBackend: 'webgl2',
        trialStatus: 'adapter-unavailable',
        trialInitMs: null,
        trialFrameMs: null,
        notes: 'No WebGPU adapter returned; automatic fallback to WebGL2.',
      };
    }
    const t0 = performance.now();
    const { WebGPURenderer } = await import('three/webgpu');
    const trialCanvas = document.createElement('canvas');
    trialCanvas.width = 64;
    trialCanvas.height = 64;
    const wgpu = new WebGPURenderer({ canvas: trialCanvas, antialias: false });
    await wgpu.init();
    const tInit = performance.now() - t0;

    const testScene = new THREE.Scene();
    const testCam = new THREE.PerspectiveCamera(50, 1, 0.1, 20);
    testCam.position.z = 3;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xf59e0b }));
    testScene.add(mesh, new THREE.DirectionalLight(0xffffff, 1));
    const f0 = performance.now();
    wgpu.render(testScene, testCam);
    const tFrame = performance.now() - f0;

    mesh.geometry.dispose();
    mesh.material.dispose();
    wgpu.dispose();

    return {
      webgpuSupported: true,
      forceWebgl: false,
      adoptedBackend: 'webgl2',
      trialStatus: 'benchmarked',
      trialInitMs: Number(tInit.toFixed(2)),
      trialFrameMs: Number(tFrame.toFixed(2)),
      notes: 'WebGPU probe succeeded; keeping WebGL2 primary for Android WebView compatibility & MSAA EffectComposer parity.',
    };
  } catch (err) {
    return {
      webgpuSupported: false,
      forceWebgl: false,
      adoptedBackend: 'webgl2',
      trialStatus: 'failed',
      trialInitMs: null,
      trialFrameMs: null,
      notes: `WebGPU probe fell back to WebGL2 (${err instanceof Error ? err.message : 'error'}).`,
    };
  }
}

export class RenderPipeline {
  public readonly renderer: THREE.WebGLRenderer;
  public readonly isSoftwareGl: boolean;
  public readonly governor = new PerformanceGovernor();

  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private composer: EffectComposer | null = null;
  private composerTarget: THREE.WebGLRenderTarget | null = null;
  private renderPass: RenderPass | null = null;
  private ssaoPass: SSAOPass | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private gradePass: ShaderPass | null = null;
  private fxaaPass: FXAAPass | null = null;
  private outputPass: OutputPass | null = null;

  private skyDomeMesh: THREE.Mesh;
  private skyDomeMat: THREE.MeshBasicMaterial;
  private envCacheKey = '';
  private currentEnvTex: THREE.Texture | null = null;
  private currentSkyTex: THREE.CanvasTexture | null = null;

  private cssW = 1280;
  private cssH = 720;
  private preset: GraphicsPreset = 'medium';
  private postProcessingEnabled = true;
  private budgetPostFxAllowed = true;
  private reflectionsEnabled = true;
  private forceWebgl: boolean;
  private resolutionSpec: RenderResolutionSpec;
  private lastPostFxMs = 0;
  private composerDirty = true;

  constructor(
    container: HTMLElement,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isSoftwareGl: boolean,
    forceWebgl: boolean,
  ) {
    this.scene = scene;
    this.camera = camera;
    this.isSoftwareGl = isSoftwareGl;
    this.forceWebgl = forceWebgl;
    this.cssW = Math.max(1, container.clientWidth);
    this.cssH = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Lightweight Sky Dome centered on camera
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    this.skyDomeMesh = new THREE.Mesh(new THREE.SphereGeometry(780, 48, 24), this.skyDomeMat);
    this.skyDomeMesh.renderOrder = -10;
    this.skyDomeMesh.frustumCulled = false;
    this.scene.add(this.skyDomeMesh);

    this.resolutionSpec = computeRenderResolution(
      this.cssW,
      this.cssH,
      isSoftwareGl ? 1 : window.devicePixelRatio || 1,
      this.preset,
      0,
    );
    this.applyResolution();
  }

  public getForceWebgl(): boolean {
    return this.forceWebgl;
  }

  public setForceWebgl(val: boolean): void {
    this.forceWebgl = val;
    persistForceWebgl(val);
  }

  public isPostProcessingEnabled(): boolean {
    return this.postProcessingEnabled;
  }

  public setPostProcessingEnabled(enabled: boolean): void {
    if (this.postProcessingEnabled === enabled) return;
    this.postProcessingEnabled = enabled;
    this.composerDirty = true;
  }

  public setBudgetPostFxAllowed(allowed: boolean): void {
    if (this.budgetPostFxAllowed === allowed) return;
    this.budgetPostFxAllowed = allowed;
    this.composerDirty = true;
  }

  public setReflectionsEnabled(enabled: boolean): void {
    if (this.reflectionsEnabled === enabled) return;
    this.reflectionsEnabled = enabled;
    this.scene.environment = enabled ? this.currentEnvTex : null;
  }

  public areReflectionsEnabled(): boolean {
    return this.reflectionsEnabled;
  }

  public getResolutionSpec(): RenderResolutionSpec {
    return this.resolutionSpec;
  }

  public getLastPostFxMs(): number {
    return this.lastPostFxMs;
  }

  public updateAtmosphereProbe(timeOfDay: TimeOfDay, weather: WeatherMode, beforeVariant: boolean): void {
    const profile = getRenderQualityProfile(this.preset, timeOfDay, weather, beforeVariant);
    const key = `${timeOfDay}:${weather}:${beforeVariant ? 'before' : 'after'}:${profile.skyResolutionScale}`;
    if (key !== this.envCacheKey) {
      this.envCacheKey = key;
      const prevEnv = this.currentEnvTex;
      const prevSky = this.currentSkyTex;
      const { envTex, skyTex } = createMalawiEnvTexture(this.renderer, timeOfDay, weather, beforeVariant, profile.skyResolutionScale);
      this.currentEnvTex = envTex;
      this.currentSkyTex = skyTex;
      this.scene.environment = this.reflectionsEnabled ? envTex : null;
      this.skyDomeMat.map = skyTex;
      this.skyDomeMat.needsUpdate = true;
      prevEnv?.dispose();
      prevSky?.dispose();
    }

    this.renderer.toneMappingExposure = profile.exposure;
    if (this.bloomPass) {
      this.bloomPass.strength = profile.bloomStrength;
      this.bloomPass.threshold = timeOfDay === 'night' ? 0.72 : 0.88;
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uWarmth.value = beforeVariant ? 0.0 : timeOfDay === 'dawn' ? 0.068 : 0.012;
      this.gradePass.uniforms.uNightLift.value = timeOfDay === 'night' ? 1.0 : 0.0;
      this.gradePass.uniforms.uVignette.value = beforeVariant ? 0.04 : 0.12;
      this.gradePass.uniforms.uSaturation.value = beforeVariant ? 1.0 : profile.saturation;
      this.gradePass.uniforms.uContrast.value = beforeVariant ? 1.0 : profile.contrast;
      this.gradePass.uniforms.uHighlightCompression.value = profile.highlightCompression;
    }
  }

  public updateDynamicWeatherFX(
    timeOfDay: TimeOfDay,
    beforeVariant: boolean,
    timeSec: number,
    heatHazeStrength: number,
    warmthShift: number,
    bloomBoost: number,
    speedRatio = 0,
    proximityRush = 0,
  ): void {
    if (this.bloomPass) {
      const baseBloom = getRenderQualityProfile(this.preset, timeOfDay, 'clear', beforeVariant).bloomStrength;
      this.bloomPass.strength = beforeVariant ? baseBloom : baseBloom + bloomBoost;
    }
    if (this.gradePass) {
      const baseWarmth = beforeVariant ? 0.0 : timeOfDay === 'dawn' ? 0.068 : 0.012;
      this.gradePass.uniforms.uWarmth.value = beforeVariant ? 0.0 : baseWarmth + warmthShift;
      this.gradePass.uniforms.uTime.value = timeSec;
      this.gradePass.uniforms.uHeatHaze.value = beforeVariant ? 0.0 : heatHazeStrength;
      this.gradePass.uniforms.uSpeedRatio.value = beforeVariant ? 0.0 : THREE.MathUtils.clamp(speedRatio, 0, 1);
      this.gradePass.uniforms.uProximityRush.value = beforeVariant ? 0.0 : THREE.MathUtils.clamp(proximityRush, 0, 1);
    }
  }

  public setPresetAndResize(preset: GraphicsPreset, cssW: number, cssH: number): void {
    const presetChanged = this.preset !== preset;
    this.preset = preset;
    this.cssW = Math.max(1, cssW);
    this.cssH = Math.max(1, cssH);
    if (presetChanged) {
      this.composerDirty = true;
    }
    this.applyResolution();
  }

  public applyResolution(): void {
    const gov = this.governor.getSnapshot();
    const nativeDpr = this.isSoftwareGl ? 1 : window.devicePixelRatio || 1;
    this.resolutionSpec = computeRenderResolution(
      this.cssW,
      this.cssH,
      nativeDpr,
      this.preset,
      this.isSoftwareGl ? 0 : gov.scaleDelta,
    );

    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : this.resolutionSpec.effectiveDpr);
    this.renderer.setSize(this.cssW, this.cssH, false);

    if (this.composer) {
      this.applyComposerSize(this.cssW, this.cssH);
    }
    if (this.gradePass) {
      this.gradePass.uniforms.uResolution.value.set(
        this.resolutionSpec.renderWidth,
        this.resolutionSpec.renderHeight,
      );
      this.gradePass.uniforms.uSharpen.value =
        this.preset === 'high' ? 0.30 : this.preset === 'medium' ? 0.22 : 0.14;
    }
  }

  private ensureComposer(): boolean {
    const gov = this.governor.getSnapshot();
    const shouldUseComposer =
      !this.isSoftwareGl &&
      this.postProcessingEnabled &&
      this.budgetPostFxAllowed &&
      gov.allowPostFx;

    if (!shouldUseComposer) {
      if (this.composer) {
        this.disposeComposer();
      }
      return false;
    }

    if (this.composer && !this.composerDirty) {
      return true;
    }

    this.disposeComposer();
    this.composerDirty = false;

    const samples = this.renderer.capabilities.isWebGL2 ? this.resolutionSpec.msaaSamples : 0;
    const target = new THREE.WebGLRenderTarget(
      this.resolutionSpec.renderWidth,
      this.resolutionSpec.renderHeight,
      {
        type: THREE.HalfFloatType,
        samples,
      },
    );
    this.composerTarget = target;

    const composer = new EffectComposer(this.renderer, target);

    const renderPass = new RenderPass(this.scene, this.camera);
    composer.addPass(renderPass);
    this.renderPass = renderPass;

    // Medium and High receive contact shading; High uses a denser kernel.
    // The performance governor removes post-FX first when GPU frame time is over budget.
    const quality = getRenderQualityProfile(this.preset);
    if (quality.ssaoSamples > 0 && gov.stage === 0) {
      const ssao = new SSAOPass(
        this.scene,
        this.camera,
        Math.max(128, Math.round(this.resolutionSpec.renderWidth * 0.5)),
        Math.max(128, Math.round(this.resolutionSpec.renderHeight * 0.5)),
        quality.ssaoSamples,
      );
      ssao.kernelRadius = quality.ssaoRadius;
      ssao.minDistance = 0.002;
      ssao.maxDistance = this.preset === 'high' ? 0.082 : 0.056;
      composer.addPass(ssao);
      this.ssaoPass = ssao;
    }

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(this.resolutionSpec.renderWidth, this.resolutionSpec.renderHeight),
      getRenderQualityProfile(this.preset).bloomStrength,
      0.35,
      0.88,
    );
    composer.addPass(bloom);
    this.bloomPass = bloom;

    // Tone-map & linear->sRGB before FXAA and final display-space grading/sharpen
    const output = new OutputPass();
    composer.addPass(output);
    this.outputPass = output;

    if (samples === 0) {
      const fxaa = new FXAAPass();
      composer.addPass(fxaa);
      this.fxaaPass = fxaa;
    }

    const grade = new ShaderPass(MalawiGradeSharpenShader);
    grade.uniforms.uResolution.value.set(
      this.resolutionSpec.renderWidth,
      this.resolutionSpec.renderHeight,
    );
    grade.uniforms.uSharpen.value = this.preset === 'high' ? 0.30 : this.preset === 'medium' ? 0.22 : 0.14;
    grade.uniforms.uSaturation.value = quality.saturation;
    grade.uniforms.uContrast.value = quality.contrast;
    grade.uniforms.uHighlightCompression.value = quality.highlightCompression;
    composer.addPass(grade);
    this.gradePass = grade;

    this.composer = composer;
    this.applyComposerSize(this.cssW, this.cssH);
    return true;
  }

  private applyComposerSize(w: number, h: number): void {
    if (!this.composer) return;
    this.composer.setPixelRatio(this.resolutionSpec.effectiveDpr);
    this.composer.setSize(w, h);
    if (this.ssaoPass) {
      const halfW = Math.max(128, Math.round(this.resolutionSpec.renderWidth * 0.5));
      const halfH = Math.max(128, Math.round(this.resolutionSpec.renderHeight * 0.5));
      this.ssaoPass.setSize(halfW, halfH);
    }
  }

  public render(
    frameDtSec: number,
    targetFps: TargetFps,
    activeGameplay: boolean,
    cpuUpdateMs = 0,
  ): GovernorSnapshot {
    // Keep sky dome centered on camera without rotating it
    this.skyDomeMesh.position.copy(this.camera.position);

    const frameStart = performance.now();
    const usingComposer = this.ensureComposer();

    if (usingComposer && this.composer) {
      const fxStart = performance.now();
      this.composer.render(frameDtSec);
      this.lastPostFxMs = performance.now() - fxStart;
    } else {
      this.lastPostFxMs = 0;
      this.renderer.render(this.scene, this.camera);
    }

    const totalRenderMs = performance.now() - frameStart;
    if (activeGameplay && !this.isSoftwareGl) {
      const changed = this.governor.recordSample(
        totalRenderMs,
        this.lastPostFxMs,
        frameDtSec,
        targetFps,
        cpuUpdateMs,
      );
      if (changed) {
        this.composerDirty = true;
        this.applyResolution();
      }
    }
    return this.governor.getSnapshot();
  }

  private disposeComposer(): void {
    this.renderPass?.dispose?.();
    this.ssaoPass?.dispose?.();
    this.bloomPass?.dispose?.();
    this.gradePass?.dispose?.();
    this.fxaaPass?.dispose?.();
    this.outputPass?.dispose?.();
    this.composer?.dispose();
    this.composerTarget?.dispose();
    this.renderPass = null;
    this.ssaoPass = null;
    this.bloomPass = null;
    this.gradePass = null;
    this.fxaaPass = null;
    this.outputPass = null;
    this.composer = null;
    this.composerTarget = null;
  }

  public dispose(): void {
    this.disposeComposer();
    this.currentEnvTex?.dispose();
    this.currentSkyTex?.dispose();
    this.currentEnvTex = null;
    this.currentSkyTex = null;
    this.skyDomeMesh.geometry.dispose();
    this.skyDomeMat.dispose();
  }
}
