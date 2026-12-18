import * as THREE from 'three';

const MAX_PARTICLES = 240;
const MAX_SKIDS = 180;
const MAX_STREAKS = 96;

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  gravity: number;
  spin: number;
  angle: number;
}

interface StreakSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  age: number;
  maxAge: number;
  lengthScale: number;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _spinQuat = new THREE.Quaternion();
const _camQuat = new THREE.Quaternion();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();

function createSoftParticleTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const half = size * 0.5;
    const g = ctx.createRadialGradient(half, half, 2, half, half, half);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    g.addColorStop(0.38, 'rgba(255, 255, 255, 0.68)');
    g.addColorStop(0.72, 'rgba(255, 255, 255, 0.22)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Zero-allocation pooled VFX & ground tyre skid-mark system using InstancedMesh.
 * Uses soft camera-aligned billboard sprites for smoke, dust, spray, sparks, and flames.
 */
export class VFXSystem {
  private particleMesh: THREE.InstancedMesh;
  private particleGeo: THREE.BufferGeometry;
  private particleMat: THREE.MeshBasicMaterial;
  private particleTex: THREE.CanvasTexture | null;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private skidMesh: THREE.InstancedMesh;
  private skidGeo: THREE.BufferGeometry;
  private skidMat: THREE.MeshBasicMaterial;
  private skidCursor = 0;
  private skidsDirty = false;
  private particlesDirty = true;

  private streakMesh: THREE.InstancedMesh;
  private streakGeo: THREE.BufferGeometry;
  private streakMat: THREE.MeshBasicMaterial;
  private streaks: StreakSlot[] = [];
  private streakCursor = 0;
  private streaksDirty = false;

  constructor(scene: THREE.Scene) {
    this.particleTex = createSoftParticleTexture();
    this.particleGeo = new THREE.PlaneGeometry(1.15, 1.15);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      map: this.particleTex ?? undefined,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.renderOrder = 5;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -200,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        age: 0,
        maxAge: 1,
        startScale: 0.5,
        endScale: 1.2,
        gravity: 0,
        spin: 0,
        angle: 0,
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _col.setHex(0xb97a56));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    scene.add(this.particleMesh);

    this.skidGeo = new THREE.PlaneGeometry(0.36, 1.45);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKIDS);
    this.skidMesh.frustumCulled = false;
    this.skidMesh.renderOrder = 2;
    for (let i = 0; i < MAX_SKIDS; i++) {
      _mat4.makeScale(0, 0, 0);
      this.skidMesh.setMatrixAt(i, _mat4);
      this.skidMesh.setColorAt(i, _col.setHex(0x18191c));
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
    scene.add(this.skidMesh);

    this.streakGeo = new THREE.BoxGeometry(0.036, 0.028, 3.2);
    this.streakMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.streakMesh = new THREE.InstancedMesh(this.streakGeo, this.streakMat, MAX_STREAKS);
    this.streakMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.streakMesh.frustumCulled = false;
    for (let i = 0; i < MAX_STREAKS; i++) {
      this.streaks.push({
        active: false,
        x: 0,
        y: -200,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        yaw: 0,
        pitch: 0,
        age: 0,
        maxAge: 0.25,
        lengthScale: 1,
      });
      _mat4.makeScale(0, 0, 0);
      this.streakMesh.setMatrixAt(i, _mat4);
      this.streakMesh.setColorAt(i, _col.setHex(0xfef3c7));
    }
    this.streakMesh.instanceMatrix.needsUpdate = true;
    if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    scene.add(this.streakMesh);
  }

  private spawnParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    colorHex: number,
    maxAge: number,
    startScale: number,
    endScale: number,
    gravity: number,
  ): void {
    const idx = this.particleCursor;
    const slot = this.particles[idx];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.age = 0;
    slot.maxAge = maxAge;
    slot.startScale = startScale;
    slot.endScale = endScale;
    slot.gravity = gravity;
    slot.angle = Math.random() * Math.PI * 2;
    slot.spin = (Math.random() - 0.5) * 2.2;

    this.particleMesh.setColorAt(idx, _col.setHex(colorHex));
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.particlesDirty = true;
  }

  public emitTyreSpray(x: number, y: number, z: number, colorHex: number): void {
    this.spawnParticle(
      x + (Math.random() - 0.5) * 0.9,
      y + 0.25,
      z + (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 1.8,
      1.1 + Math.random() * 1.1,
      (Math.random() - 0.5) * 1.8,
      colorHex,
      0.66,
      0.62,
      2.15,
      -0.45,
    );
  }

  public emitWaterSplash(x: number, y: number, z: number, vx: number, vz: number): void {
    this.spawnParticle(
      x + (Math.random() - 0.5) * 0.65,
      y + 0.16,
      z + (Math.random() - 0.5) * 0.65,
      vx * 0.16 + (Math.random() - 0.5) * 2.6,
      1.8 + Math.random() * 1.9,
      vz * 0.16 + (Math.random() - 0.5) * 2.6,
      0xdbeafe,
      0.48,
      0.45,
      1.85,
      -4.2,
    );
  }

  public emitExhaustBackfire(x: number, y: number, z: number, backX: number, backZ: number): void {
    for (let i = 0; i < 3; i++) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.22,
        y + 0.34,
        z + (Math.random() - 0.5) * 0.22,
        backX * (4.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 0.9,
        0.35 + Math.random() * 0.5,
        backZ * (4.5 + Math.random() * 3.5) + (Math.random() - 0.5) * 0.9,
        i === 0 ? 0xfef08a : i === 1 ? 0xf97316 : 0x38bdf8,
        0.22,
        0.58,
        0.12,
        0.5,
      );
    }
  }

  public emitRotorWash(x: number, groundY: number, z: number, strength = 1): void {
    const angle = Math.random() * Math.PI * 2;
    const rad = 1.6 + Math.random() * 2.2;
    const outSpeed = (3.8 + Math.random() * 3.2) * strength;
    this.spawnParticle(
      x + Math.cos(angle) * rad,
      groundY + 0.25,
      z + Math.sin(angle) * rad,
      Math.cos(angle) * outSpeed,
      0.9 + Math.random() * 0.8,
      Math.sin(angle) * outSpeed,
      0xb97a56,
      0.72,
      0.85,
      2.65,
      -0.75,
    );
  }

  public emitBoostSparks(x: number, y: number, z: number, backX: number, backZ: number): void {
    this.spawnParticle(
      x + (Math.random() - 0.5) * 0.5,
      y + 0.38,
      z + (Math.random() - 0.5) * 0.5,
      backX * (6 + Math.random() * 4) + (Math.random() - 0.5) * 1.5,
      0.6 + Math.random() * 1.1,
      backZ * (6 + Math.random() * 4) + (Math.random() - 0.5) * 1.5,
      Math.random() > 0.35 ? 0x38bdf8 : 0xfbbf24,
      0.28,
      0.46,
      0.08,
      -2.0,
    );
  }

  public emitCollisionSparks(x: number, y: number, z: number, count = 8): void {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 4.2 + Math.random() * 5.2;
      this.spawnParticle(
        x,
        y + 0.75,
        z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 3.5,
        Math.sin(a) * spd,
        i % 3 === 0 ? 0xfef08a : 0xf97316,
        0.46,
        0.38,
        0.07,
        -12.0,
      );
    }
  }

  public emitFireFlame(x: number, y: number, z: number): void {
    const flameColors = [0xfef08a, 0xf97316, 0xef4444];
    const col = flameColors[Math.floor(Math.random() * flameColors.length)];
    this.spawnParticle(
      x + (Math.random() - 0.5) * 0.7,
      y + 0.55,
      z + (Math.random() - 0.5) * 0.7,
      (Math.random() - 0.5) * 1.1,
      2.6 + Math.random() * 2.4,
      (Math.random() - 0.5) * 1.1,
      col,
      0.54,
      0.75,
      0.26,
      1.8,
    );
    if (Math.random() < 0.6) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.85,
        y + 1.05,
        z + (Math.random() - 0.5) * 0.85,
        (Math.random() - 0.5) * 1.4,
        1.8 + Math.random() * 1.6,
        (Math.random() - 0.5) * 1.4,
        0x1f2937,
        1.25,
        0.85,
        2.45,
        0.65,
      );
    }
  }

  public emitExplosionBurst(x: number, y: number, z: number): void {
    const blastCount = 30;
    for (let i = 0; i < blastCount; i++) {
      const angle = (i / blastCount) * Math.PI * 2 + Math.random() * 0.35;
      const spd = 4.5 + Math.random() * 8.5;
      const isSmoke = i % 3 === 0;
      const color = isSmoke ? 0x18181b : i % 2 === 0 ? 0xfbbf24 : 0xef4444;
      this.spawnParticle(
        x + (Math.random() - 0.5) * 0.6,
        y + 0.85,
        z + (Math.random() - 0.5) * 0.6,
        Math.cos(angle) * spd,
        4.0 + Math.random() * 6.5,
        Math.sin(angle) * spd,
        color,
        isSmoke ? 1.45 : 0.78,
        isSmoke ? 1.1 : 1.3,
        isSmoke ? 3.2 : 0.35,
        isSmoke ? 0.8 : -7.5,
      );
    }
  }

  public emitWindDustStreak(x: number, y: number, z: number, vx: number, vz: number, colorHex = 0xc9936a): void {
    this.spawnParticle(
      x,
      y,
      z,
      vx + (Math.random() - 0.5) * 1.6,
      0.35 + Math.random() * 0.9,
      vz + (Math.random() - 0.5) * 1.6,
      colorHex,
      1.15,
      0.3,
      0.92,
      -0.35,
    );
  }

  public emitMistWisp(x: number, y: number, z: number, vx: number, vz: number, colorHex = 0xdce4ea): void {
    this.spawnParticle(
      x,
      y,
      z,
      vx,
      0.12 + Math.random() * 0.25,
      vz,
      colorHex,
      2.4,
      2.1,
      4.4,
      0.0,
    );
  }

  public emitHeatShimmerDust(x: number, y: number, z: number): void {
    this.spawnParticle(
      x,
      y,
      z,
      (Math.random() - 0.5) * 0.9,
      1.35 + Math.random() * 0.95,
      (Math.random() - 0.5) * 0.9,
      0xfde68a,
      1.05,
      0.18,
      0.36,
      0.45,
    );
  }

  public emitSlipstreamStreak(
    x: number,
    y: number,
    z: number,
    backX: number,
    backY: number,
    backZ: number,
    yaw: number,
    pitch: number,
    speedAbs: number,
    colorHex = 0xfef3c7,
  ): void {
    const idx = this.streakCursor;
    this.streakCursor = (this.streakCursor + 1) % MAX_STREAKS;
    const slot = this.streaks[idx];
    const slipSpeed = Math.max(18, speedAbs * 0.95);
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = backX * slipSpeed;
    slot.vy = backY * slipSpeed;
    slot.vz = backZ * slipSpeed;
    slot.yaw = yaw;
    slot.pitch = pitch;
    slot.age = 0;
    slot.maxAge = 0.22 + Math.random() * 0.14;
    slot.lengthScale = THREE.MathUtils.clamp(speedAbs / 24, 0.75, 2.35);
    this.streakMesh.setColorAt(idx, _col.setHex(colorHex));
    if (this.streakMesh.instanceColor) this.streakMesh.instanceColor.needsUpdate = true;
    this.streaksDirty = true;
  }

  public emitSkidMark(x: number, y: number, z: number, heading: number, isGravel: boolean): void {
    const halfTrack = 0.82;
    const rightX = Math.cos(heading) * halfTrack;
    const rightZ = -Math.sin(heading) * halfTrack;
    const colorHex = isGravel ? 0x6f3e24 : 0x16181c;

    for (const side of [-1, 1]) {
      const idx = this.skidCursor;
      this.skidCursor = (this.skidCursor + 1) % MAX_SKIDS;
      _pos.set(x + rightX * side, y + 0.04, z + rightZ * side);
      _euler.set(0, heading, 0);
      _quat.setFromEuler(_euler);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      this.skidMesh.setMatrixAt(idx, _mat4);
      this.skidMesh.setColorAt(idx, _col.setHex(colorHex));
    }
    this.skidsDirty = true;
  }

  public clearSkidMarks(): void {
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX_SKIDS; i++) {
      this.skidMesh.setMatrixAt(i, _mat4);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
    this.skidsDirty = false;
  }

  public update(dt: number, cameraQuaternion?: THREE.Quaternion): void {
    if (cameraQuaternion) {
      _camQuat.copy(cameraQuaternion);
    } else {
      _camQuat.identity();
    }

    let anyUpdated = this.particlesDirty;
    this.particlesDirty = false;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        anyUpdated = true;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.angle += p.spin * dt;
      const t = p.age / p.maxAge;
      const fadeScale = t > 0.72 ? 1 - (t - 0.72) / 0.28 : 1;
      const s = (p.startScale + (p.endScale - p.startScale) * t) * Math.max(0.08, fadeScale);
      _pos.set(p.x, p.y, p.z);
      _spinQuat.setFromAxisAngle(_zAxis, p.angle);
      _quat.copy(_camQuat).multiply(_spinQuat);
      _scale.set(s, s, s);
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      anyUpdated = true;
    }

    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.skidsDirty) {
      this.skidMesh.instanceMatrix.needsUpdate = true;
      if (this.skidMesh.instanceColor) this.skidMesh.instanceColor.needsUpdate = true;
      this.skidsDirty = false;
    }

    let anyStreaks = this.streaksDirty;
    this.streaksDirty = false;
    for (let i = 0; i < MAX_STREAKS; i++) {
      const s = this.streaks[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        _mat4.makeScale(0, 0, 0);
        this.streakMesh.setMatrixAt(i, _mat4);
        anyStreaks = true;
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const life = 1 - s.age / s.maxAge;
      const thin = 0.45 + 0.55 * life;
      _pos.set(s.x, s.y, s.z);
      _euler.set(s.pitch, s.yaw, 0, 'YXZ');
      _quat.setFromEuler(_euler);
      _scale.set(thin, thin, s.lengthScale * (0.55 + 0.45 * life));
      _mat4.compose(_pos, _quat, _scale);
      this.streakMesh.setMatrixAt(i, _mat4);
      anyStreaks = true;
    }
    if (anyStreaks) {
      this.streakMesh.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose(): void {
    this.particleTex?.dispose();
    this.particleGeo.dispose();
    this.particleMat.dispose();
    this.particleMesh.dispose();
    this.skidGeo.dispose();
    this.skidMat.dispose();
    this.skidMesh.dispose();
    this.streakGeo.dispose();
    this.streakMat.dispose();
    this.streakMesh.dispose();
  }
}
