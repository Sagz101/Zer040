import * as THREE from 'three';

const MAX_PARTICLES = 160;
const MAX_SKIDS = 96;
const MAX_STREAKS = 72;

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
const _euler = new THREE.Euler();
const _scale = new THREE.Vector3();
const _col = new THREE.Color();

/**
 * Zero-allocation pooled VFX & ground tyre skid-mark system using InstancedMesh (2 draw calls total).
 * Works uniformly across WebGL2 & WebGPU backends with zero runtime shader compilation.
 */
export class VFXSystem {
  private particleMesh: THREE.InstancedMesh;
  private particleGeo: THREE.BufferGeometry;
  private particleMat: THREE.MeshBasicMaterial;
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
    this.particleGeo = new THREE.IcosahedronGeometry(0.36, 0);
    this.particleMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.particleMesh = new THREE.InstancedMesh(this.particleGeo, this.particleMat, MAX_PARTICLES);
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleMesh.frustumCulled = false;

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
      });
      _mat4.makeScale(0, 0, 0);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _col.setHex(0xb97a56));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    scene.add(this.particleMesh);

    this.skidGeo = new THREE.PlaneGeometry(0.34, 1.35);
    this.skidGeo.rotateX(-Math.PI / 2);
    this.skidMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.skidMesh = new THREE.InstancedMesh(this.skidGeo, this.skidMat, MAX_SKIDS);
    this.skidMesh.frustumCulled = false;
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
      opacity: 0.42,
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
    const slot = this.particles[this.particleCursor];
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

    this.particleMesh.setColorAt((this.particleCursor + MAX_PARTICLES - 1) % MAX_PARTICLES, _col.setHex(colorHex));
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.particlesDirty = true;
  }

  public emitTyreSpray(x: number, y: number, z: number, colorHex: number): void {
    this.spawnParticle(
      x + (Math.random() - 0.5) * 0.9,
      y + 0.22,
      z + (Math.random() - 0.5) * 0.9,
      (Math.random() - 0.5) * 1.8,
      1.1 + Math.random() * 1.1,
      (Math.random() - 0.5) * 1.8,
      colorHex,
      0.58,
      0.55,
      1.75,
      -0.6,
    );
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
      0.65,
      0.7,
      2.3,
      -0.8,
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
      0.42,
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
        0.34,
        0.06,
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
      0.52,
      0.65,
      0.22,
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
        1.1,
        0.7,
        2.1,
        0.65,
      );
    }
  }

  public emitExplosionBurst(x: number, y: number, z: number): void {
    const blastCount = 26;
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
        isSmoke ? 1.35 : 0.75,
        isSmoke ? 0.95 : 1.15,
        isSmoke ? 2.8 : 0.3,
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
      0.24,
      0.72,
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
      2.3,
      1.8,
      3.8,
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
      0.16,
      0.32,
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

  public update(dt: number): void {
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
      const t = p.age / p.maxAge;
      const s = p.startScale + (p.endScale - p.startScale) * t;
      _pos.set(p.x, p.y, p.z);
      _quat.identity();
      _scale.set(s, s * 0.85, s);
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
