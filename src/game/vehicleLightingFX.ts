import * as THREE from 'three';
import type { TimeOfDay, WeatherMode } from '../types/game';

function createSoftRadialPoolTexture(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w = 256,
  h = 256,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createVolumetricBeamMaterial(colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fresnel = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.45);
        // ConeGeometry uv.y = 1 near tip (car headlamp), 0 at far open end
        float along = pow(clamp(vUv.y, 0.0, 1.0), 1.55);
        float tipSoft = smoothstep(1.0, 0.9, vUv.y);
        float alpha = uOpacity * fresnel * along * tipSoft;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
}

export interface VehicleLightingState {
  visible: boolean;
  x: number;
  y: number;
  z: number;
  pitch: number;
  heading: number;
  roll: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  lightsHealthPct: number;
  braking: boolean;
  boosting: boolean;
  emergencyKind: 'none' | 'police' | 'directorate';
  sirenActive: boolean;
  elapsed: number;
  isTruck: boolean;
  beforeVariant: boolean;
}

export interface PursuitSpillTarget {
  x: number;
  y: number;
  z: number;
  heading: number;
  kind: 'police' | 'directorate';
}

export interface GunshipSearchlightState {
  active: boolean;
  x: number;
  y: number;
  z: number;
  heading: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  timeOfDay: TimeOfDay;
  weather: WeatherMode;
  elapsed: number;
  beforeVariant: boolean;
}

export interface GunshipSearchlightResult {
  locked: boolean;
  spotDistM: number;
}

export interface StreetlampLightTarget {
  x: number;
  y: number;
  z: number;
}

const _heliOrigin = new THREE.Vector3();
const _heliTarget = new THREE.Vector3();
const _heliDir = new THREE.Vector3();

/**
 * GTA-style volumetric vehicle headlights, ground light-projection pools,
 * tail/brake road glow, exhaust boost/backfire cones, emergency lightbar spill,
 * gunship tracking searchlight, and instanced streetlamp road illumination pools
 * built with zero extra dynamic Three.js Light allocations.
 */
export class VehicleLightingFX {
  public readonly root = new THREE.Group();

  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly beamMatL: THREE.ShaderMaterial;
  private readonly beamMatR: THREE.ShaderMaterial;
  private readonly headConeL: THREE.Mesh;
  private readonly headConeR: THREE.Mesh;

  private readonly groundPoolMat: THREE.MeshBasicMaterial;
  private readonly groundPoolMesh: THREE.Mesh;

  private readonly tailPoolMat: THREE.MeshBasicMaterial;
  private readonly tailPoolMesh: THREE.Mesh;

  private readonly exhaustMat: THREE.MeshBasicMaterial;
  private readonly exhaustL: THREE.Mesh;
  private readonly exhaustR: THREE.Mesh;

  private readonly sirenBlueMat: THREE.MeshBasicMaterial;
  private readonly sirenAltMat: THREE.MeshBasicMaterial;
  private readonly sirenBlueSpill: THREE.Mesh;
  private readonly sirenAltSpill: THREE.Mesh;

  private readonly gunshipBeamMat: THREE.ShaderMaterial;
  private readonly gunshipBeamMesh: THREE.Mesh;
  private readonly gunshipSpotMat: THREE.MeshBasicMaterial;
  private readonly gunshipSpotMesh: THREE.Mesh;

  private streetlampPoolMesh: THREE.InstancedMesh | null = null;
  private readonly streetlampPoolMat: THREE.MeshBasicMaterial;
  private readonly streetlampGeo: THREE.PlaneGeometry;

  private readonly pursuerSpills: Array<{
    group: THREE.Group;
    blueMat: THREE.MeshBasicMaterial;
    altMat: THREE.MeshBasicMaterial;
  }> = [];

  constructor(scene: THREE.Scene) {
    this.root.name = 'zero40-vehicle-lighting-fx';

    // Volumetric dual headlight cones extending along -Z (vehicle forward)
    const beamGeo = new THREE.ConeGeometry(2.55, 16.5, 22, 1, true);
    // Shift tip to origin and rotate -Y open end toward -Z (forward)
    beamGeo.translate(0, -8.25, 0);
    beamGeo.rotateX(Math.PI / 2);
    this.disposables.push(beamGeo);

    this.beamMatL = createVolumetricBeamMaterial(0xfff1cc);
    this.beamMatR = createVolumetricBeamMaterial(0xfff1cc);
    this.disposables.push(this.beamMatL, this.beamMatR);

    this.headConeL = new THREE.Mesh(beamGeo, this.beamMatL);
    this.headConeR = new THREE.Mesh(beamGeo, this.beamMatR);
    this.headConeL.position.set(-0.66, 0.68, -2.02);
    this.headConeR.position.set(0.66, 0.68, -2.02);
    this.headConeL.rotation.set(-0.075, 0.04, 0);
    this.headConeR.rotation.set(-0.075, -0.04, 0);
    this.headConeL.renderOrder = 4;
    this.headConeR.renderOrder = 4;
    this.root.add(this.headConeL, this.headConeR);

    // Dual-ellipse road surface projection pool ahead of bumper
    const headPoolTex = createSoftRadialPoolTexture((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      for (const cx of [w * 0.34, w * 0.66]) {
        const grad = ctx.createRadialGradient(cx, h * 0.78, 4, cx, h * 0.44, w * 0.42);
        grad.addColorStop(0, 'rgba(255, 243, 210, 0.88)');
        grad.addColorStop(0.45, 'rgba(255, 232, 185, 0.38)');
        grad.addColorStop(1, 'rgba(255, 224, 170, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }
    }, 256, 256);
    this.disposables.push(headPoolTex);

    const headPoolGeo = new THREE.PlaneGeometry(8.6, 22);
    headPoolGeo.rotateX(-Math.PI / 2);
    this.disposables.push(headPoolGeo);

    this.groundPoolMat = new THREE.MeshBasicMaterial({
      map: headPoolTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(this.groundPoolMat);
    this.groundPoolMesh = new THREE.Mesh(headPoolGeo, this.groundPoolMat);
    this.groundPoolMesh.position.set(0, 0.08, -11.5);
    this.groundPoolMesh.renderOrder = 3;
    this.root.add(this.groundPoolMesh);

    // Tail & Brake crimson road glow behind vehicle (+Z)
    const tailPoolTex = createSoftRadialPoolTexture((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.35, 3, w * 0.5, h * 0.5, w * 0.48);
      grad.addColorStop(0, 'rgba(255, 56, 56, 0.92)');
      grad.addColorStop(0.5, 'rgba(239, 36, 36, 0.36)');
      grad.addColorStop(1, 'rgba(200, 20, 20, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 128, 128);
    this.disposables.push(tailPoolTex);

    const tailPoolGeo = new THREE.PlaneGeometry(4.4, 5.2);
    tailPoolGeo.rotateX(-Math.PI / 2);
    this.disposables.push(tailPoolGeo);

    this.tailPoolMat = new THREE.MeshBasicMaterial({
      map: tailPoolTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(this.tailPoolMat);
    this.tailPoolMesh = new THREE.Mesh(tailPoolGeo, this.tailPoolMat);
    this.tailPoolMesh.position.set(0, 0.08, 2.85);
    this.tailPoolMesh.renderOrder = 3;
    this.root.add(this.tailPoolMesh);

    // Exhaust boost/backfire additive cones (+Z rear)
    const exhaustGeo = new THREE.ConeGeometry(0.18, 1.35, 12, 1, true);
    exhaustGeo.translate(0, -0.675, 0);
    exhaustGeo.rotateX(-Math.PI / 2);
    this.disposables.push(exhaustGeo);

    this.exhaustMat = new THREE.MeshBasicMaterial({
      color: 0x60d5ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.disposables.push(this.exhaustMat);
    this.exhaustL = new THREE.Mesh(exhaustGeo, this.exhaustMat);
    this.exhaustR = new THREE.Mesh(exhaustGeo, this.exhaustMat);
    this.exhaustL.position.set(-0.52, 0.34, 2.15);
    this.exhaustR.position.set(0.52, 0.34, 2.15);
    this.exhaustL.visible = false;
    this.exhaustR.visible = false;
    this.root.add(this.exhaustL, this.exhaustR);

    // Player emergency lightbar road/air spill (990 / 040)
    const sirenSpillTex = createSoftRadialPoolTexture((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.49);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.35)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 128, 128);
    this.disposables.push(sirenSpillTex);

    const sirenGeo = new THREE.PlaneGeometry(11.5, 11.5);
    sirenGeo.rotateX(-Math.PI / 2);
    this.disposables.push(sirenGeo);

    this.sirenBlueMat = new THREE.MeshBasicMaterial({
      map: sirenSpillTex,
      color: 0x3b82f6,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.sirenAltMat = new THREE.MeshBasicMaterial({
      map: sirenSpillTex,
      color: 0xef4444,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(this.sirenBlueMat, this.sirenAltMat);

    this.sirenBlueSpill = new THREE.Mesh(sirenGeo, this.sirenBlueMat);
    this.sirenAltSpill = new THREE.Mesh(sirenGeo, this.sirenAltMat);
    this.sirenBlueSpill.position.set(-2.4, 0.09, 0.2);
    this.sirenAltSpill.position.set(2.4, 0.09, 0.2);
    this.root.add(this.sirenBlueSpill, this.sirenAltSpill);

    scene.add(this.root);

    // Helicopter gunship long-range volumetric tracking searchlight + ground spot
    const heliBeamGeo = new THREE.ConeGeometry(5.5, 1.0, 20, 1, true);
    // Normalized height 1 along -Y (tip at y=0, open circle at y=-1), rotated to +Z for Mesh.lookAt
    heliBeamGeo.translate(0, -0.5, 0);
    heliBeamGeo.rotateX(-Math.PI / 2);
    this.disposables.push(heliBeamGeo);

    this.gunshipBeamMat = createVolumetricBeamMaterial(0xdbeafe);
    this.disposables.push(this.gunshipBeamMat);
    this.gunshipBeamMesh = new THREE.Mesh(heliBeamGeo, this.gunshipBeamMat);
    this.gunshipBeamMesh.visible = false;
    this.gunshipBeamMesh.renderOrder = 4;
    scene.add(this.gunshipBeamMesh);

    const heliSpotGeo = new THREE.PlaneGeometry(14.5, 14.5);
    heliSpotGeo.rotateX(-Math.PI / 2);
    this.disposables.push(heliSpotGeo);
    this.gunshipSpotMat = new THREE.MeshBasicMaterial({
      map: sirenSpillTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(this.gunshipSpotMat);
    this.gunshipSpotMesh = new THREE.Mesh(heliSpotGeo, this.gunshipSpotMat);
    this.gunshipSpotMesh.visible = false;
    this.gunshipSpotMesh.renderOrder = 3;
    scene.add(this.gunshipSpotMesh);

    // Warm sodium/LED streetlamp road illumination pool material
    const lampPoolTex = createSoftRadialPoolTexture((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 3, w * 0.5, h * 0.5, w * 0.49);
      grad.addColorStop(0, 'rgba(255, 224, 155, 0.85)');
      grad.addColorStop(0.5, 'rgba(255, 198, 108, 0.34)');
      grad.addColorStop(1, 'rgba(255, 180, 80, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 128, 128);
    this.disposables.push(lampPoolTex);

    this.streetlampGeo = new THREE.PlaneGeometry(11.8, 11.8);
    this.streetlampGeo.rotateX(-Math.PI / 2);
    this.disposables.push(this.streetlampGeo);
    this.streetlampPoolMat = new THREE.MeshBasicMaterial({
      map: lampPoolTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.disposables.push(this.streetlampPoolMat);

    // Pooled siren road spill for up to 2 nearest pursuing law units
    for (let i = 0; i < 2; i++) {
      const group = new THREE.Group();
      group.visible = false;
      const blueMat = this.sirenBlueMat.clone();
      const altMat = this.sirenAltMat.clone();
      this.disposables.push(blueMat, altMat);
      const blueMesh = new THREE.Mesh(sirenGeo, blueMat);
      const altMesh = new THREE.Mesh(sirenGeo, altMat);
      blueMesh.position.set(-2.2, 0.09, 0);
      altMesh.position.set(2.2, 0.09, 0);
      group.add(blueMesh, altMesh);
      scene.add(group);
      this.pursuerSpills.push({ group, blueMat, altMat });
    }
  }

  public initStreetlampPools(scene: THREE.Scene, lamps: StreetlampLightTarget[]): void {
    if (this.streetlampPoolMesh) {
      this.streetlampPoolMesh.removeFromParent();
      this.streetlampPoolMesh = null;
    }
    if (lamps.length === 0) return;
    const mesh = new THREE.InstancedMesh(this.streetlampGeo, this.streetlampPoolMat, lamps.length);
    mesh.name = 'zero40-streetlamp-pools';
    mesh.renderOrder = 3;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < lamps.length; i++) {
      const l = lamps[i];
      dummy.position.set(l.x, l.y + 0.08, l.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.visible = false;
    scene.add(mesh);
    this.streetlampPoolMesh = mesh;
  }

  public updateStreetlampPools(timeOfDay: TimeOfDay, weather: WeatherMode, beforeVariant: boolean): void {
    if (!this.streetlampPoolMesh) return;
    if (beforeVariant) {
      this.streetlampPoolMesh.visible = false;
      return;
    }
    const base =
      timeOfDay === 'night'
        ? 0.42
        : timeOfDay === 'dawn'
          ? 0.24
          : weather === 'rain' || weather === 'fog'
            ? 0.2
            : 0;
    this.streetlampPoolMat.opacity = base;
    this.streetlampPoolMesh.visible = base > 0.015;
  }

  public updateGunshipSearchlight(state: GunshipSearchlightState): GunshipSearchlightResult {
    if (!state.active || state.beforeVariant) {
      this.gunshipBeamMesh.visible = false;
      this.gunshipSpotMesh.visible = false;
      return { locked: false, spotDistM: 999 };
    }
    const nightBoost = state.timeOfDay === 'night' ? 1.0 : state.timeOfDay === 'dawn' ? 0.68 : 0.34;
    const weatherBoost = state.weather === 'rain' ? 0.28 : state.weather === 'fog' ? 0.42 : 0;
    const beamStrength = Math.min(1.15, nightBoost + weatherBoost);

    // Sweeping tracking offset that tightens as helicopter closes on target
    const horizDist = Math.hypot(state.targetX - state.x, state.targetZ - state.z);
    const sweepAmp = THREE.MathUtils.clamp((horizDist - 30) * 0.09, 1.4, 8.5);
    const spotX = state.targetX + Math.sin(state.elapsed * 1.85) * sweepAmp;
    const spotZ = state.targetZ + Math.cos(state.elapsed * 1.35) * sweepAmp * 0.7;
    const spotY = state.targetY + 0.1;

    const spotDistM = Math.hypot(spotX - state.targetX, spotZ - state.targetZ);
    const locked = spotDistM <= 7.2 && horizDist <= 165;

    // Turret origin near nose FLIR gimbal
    const fwdX = -Math.sin(state.heading);
    const fwdZ = -Math.cos(state.heading);
    _heliOrigin.set(state.x + fwdX * 3.55, state.y + 0.62, state.z + fwdZ * 3.55);
    _heliTarget.set(spotX, spotY, spotZ);
    _heliDir.subVectors(_heliTarget, _heliOrigin);
    const rayLen = Math.max(2, _heliDir.length());
    _heliDir.divideScalar(rayLen);

    this.gunshipBeamMesh.position.copy(_heliOrigin);
    this.gunshipBeamMesh.lookAt(_heliTarget);
    const radiusScale = THREE.MathUtils.clamp(rayLen / 34, 0.7, 1.6);
    this.gunshipBeamMesh.scale.set(radiusScale, radiusScale, rayLen);
    this.gunshipBeamMat.uniforms.uOpacity.value = (locked ? 0.27 : 0.2) * beamStrength;
    this.gunshipBeamMesh.visible = true;

    this.gunshipSpotMesh.position.set(spotX, spotY, spotZ);
    this.gunshipSpotMesh.scale.setScalar(radiusScale);
    this.gunshipSpotMat.color.setHex(locked ? 0xf8fafc : 0xe0f2fe);
    this.gunshipSpotMat.opacity = (locked ? 0.64 : 0.46) * beamStrength;
    this.gunshipSpotMesh.visible = true;

    return { locked, spotDistM };
  }

  public update(state: VehicleLightingState, nearestPursuers: PursuitSpillTarget[] = []): void {
    this.root.visible = state.visible && !state.beforeVariant;
    if (!this.root.visible) {
      for (const p of this.pursuerSpills) p.group.visible = false;
      return;
    }

    this.root.position.set(state.x, state.y, state.z);
    this.root.rotation.order = 'YXZ';
    this.root.rotation.set(state.pitch, state.heading, state.roll);

    const zFront = state.isTruck ? -2.85 : -2.02;
    const yHead = state.isTruck ? 0.95 : 0.68;
    this.headConeL.position.set(-0.66, yHead, zFront);
    this.headConeR.position.set(0.66, yHead, zFront);
    this.groundPoolMesh.position.set(0, 0.08, zFront - 9.4);
    this.tailPoolMesh.position.set(0, 0.08, state.isTruck ? 3.55 : 2.85);
    this.exhaustL.position.set(-0.52, 0.34, state.isTruck ? 2.85 : 2.15);
    this.exhaustR.position.set(0.52, 0.34, state.isTruck ? 2.85 : 2.15);

    const lightsHealth = THREE.MathUtils.clamp(state.lightsHealthPct / 100, 0, 1);
    const nightBoost = state.timeOfDay === 'night' ? 1.0 : state.timeOfDay === 'dawn' ? 0.65 : 0.16;
    const weatherBoost = state.weather === 'rain' ? 0.42 : state.weather === 'fog' ? 0.55 : 0;
    const beamStrength = Math.min(1.15, nightBoost + weatherBoost) * (0.04 + lightsHealth * 0.96);

    const flickerL = lightsHealth < 0.32 && Math.sin(state.elapsed * 37.0) > 0.6 ? 0.22 : 1;
    const flickerR = lightsHealth < 0.45 && Math.cos(state.elapsed * 29.0) > 0.65 ? 0.18 : 1;

    this.beamMatL.uniforms.uOpacity.value = beamStrength * 0.22 * flickerL;
    this.beamMatR.uniforms.uOpacity.value = beamStrength * 0.22 * flickerR;
    this.headConeL.visible = beamStrength * flickerL > 0.02;
    this.headConeR.visible = beamStrength * flickerR > 0.02;

    this.groundPoolMat.opacity = beamStrength * 0.42 * ((flickerL + flickerR) * 0.5);
    this.groundPoolMesh.visible = this.groundPoolMat.opacity > 0.015;

    // Brake / tail light ground splash
    const tailBase = state.timeOfDay === 'night' ? 0.22 : state.timeOfDay === 'dawn' ? 0.14 : 0.05;
    const tailPower = (state.braking ? 0.52 : tailBase) * (0.1 + lightsHealth * 0.9);
    this.tailPoolMat.opacity = tailPower;
    this.tailPoolMesh.visible = tailPower > 0.015;

    // Boost exhaust jet cones
    if (state.boosting) {
      const pulse = 0.72 + Math.sin(state.elapsed * 48) * 0.28;
      this.exhaustMat.opacity = 0.55 * pulse;
      this.exhaustL.scale.set(1, 1, 0.75 + pulse * 0.65);
      this.exhaustR.scale.set(1, 1, 0.75 + pulse * 0.65);
      this.exhaustL.visible = true;
      this.exhaustR.visible = true;
    } else {
      this.exhaustL.visible = false;
      this.exhaustR.visible = false;
    }

    // Player emergency vehicle lightbar spill
    const flash = Math.floor(state.elapsed * 9) % 2 === 0;
    const sirenAmbient = state.timeOfDay === 'night' ? 0.36 : state.weather === 'rain' || state.weather === 'fog' ? 0.28 : 0.15;
    if (state.emergencyKind !== 'none' && state.sirenActive) {
      this.sirenAltMat.color.setHex(state.emergencyKind === 'directorate' ? 0xf59e0b : 0xef4444);
      this.sirenBlueMat.opacity = flash ? sirenAmbient : sirenAmbient * 0.12;
      this.sirenAltMat.opacity = flash ? sirenAmbient * 0.12 : sirenAmbient;
      this.sirenBlueSpill.visible = true;
      this.sirenAltSpill.visible = true;
    } else {
      this.sirenBlueSpill.visible = false;
      this.sirenAltSpill.visible = false;
    }

    // Nearest active pursuing 990 / 040 lightbar road spills
    for (let i = 0; i < this.pursuerSpills.length; i++) {
      const slot = this.pursuerSpills[i];
      const target = nearestPursuers[i];
      if (!target) {
        slot.group.visible = false;
        continue;
      }
      slot.group.visible = true;
      slot.group.position.set(target.x, target.y, target.z);
      slot.group.rotation.set(0, target.heading, 0);
      slot.altMat.color.setHex(target.kind === 'directorate' ? 0xf59e0b : 0xef4444);
      slot.blueMat.opacity = flash ? sirenAmbient * 0.95 : sirenAmbient * 0.1;
      slot.altMat.opacity = flash ? sirenAmbient * 0.1 : sirenAmbient * 0.95;
    }
  }

  public dispose(): void {
    this.root.removeFromParent();
    this.gunshipBeamMesh.removeFromParent();
    this.gunshipSpotMesh.removeFromParent();
    if (this.streetlampPoolMesh) {
      this.streetlampPoolMesh.removeFromParent();
    }
    for (const p of this.pursuerSpills) {
      p.group.removeFromParent();
    }
    for (const d of this.disposables) {
      d.dispose();
    }
  }
}
