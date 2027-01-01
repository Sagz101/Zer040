import * as THREE from 'three';

const RAIN_STREAK_COUNT = 520;
const SPRAY_PARTICLE_COUNT = 180;

interface SprayParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
}

/**
 * Deeper Atmosphere & Night Glow FX:
 * - Camera-locked wind-slanted volumetric rain streaks
 * - Wet-road tire spray & laterite gravel dust plumes
 * - Warm night/golden-hour building window illumination manager
 */
export class AtmosphereFXSystem {
  public readonly rainStreaks: THREE.LineSegments;
  public readonly tireSpray: THREE.Points;

  private readonly rainPos: Float32Array;
  private readonly rainSpeeds: Float32Array;
  private readonly sprayPos: Float32Array;
  private readonly sprayParticles: SprayParticle[] = [];
  private sprayCursor = 0;
  private readonly sprayMat: THREE.PointsMaterial;
  private nightWindowMats: Array<{ mat: THREE.MeshStandardMaterial; baseEmissive: number }> = [];
  private windowScanDone = false;
  private lastWindowGlow = -1;

  constructor(private readonly scene: THREE.Scene) {
    // 1. Slanted rain streak LineSegments
    this.rainPos = new Float32Array(RAIN_STREAK_COUNT * 6);
    this.rainSpeeds = new Float32Array(RAIN_STREAK_COUNT);
    for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 86;
      const ry = Math.random() * 38;
      const rz = (Math.random() - 0.5) * 86;
      this.rainSpeeds[i] = 32 + Math.random() * 14;
      const idx = i * 6;
      this.rainPos[idx] = rx;
      this.rainPos[idx + 1] = ry;
      this.rainPos[idx + 2] = rz;
      this.rainPos[idx + 3] = rx - 0.25;
      this.rainPos[idx + 4] = ry + 1.65;
      this.rainPos[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPos, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainStreaks = new THREE.LineSegments(rainGeo, rainMat);
    this.rainStreaks.frustumCulled = false;
    this.rainStreaks.visible = false;
    this.scene.add(this.rainStreaks);

    // 2. Pooled wet-road tire spray & gravel dust plume Points
    this.sprayPos = new Float32Array(SPRAY_PARTICLE_COUNT * 3);
    for (let i = 0; i < SPRAY_PARTICLE_COUNT; i++) {
      this.sprayPos[i * 3 + 1] = -999;
      this.sprayParticles.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, age: 10, life: 1 });
    }
    const sprayGeo = new THREE.BufferGeometry();
    sprayGeo.setAttribute('position', new THREE.BufferAttribute(this.sprayPos, 3));
    this.sprayMat = new THREE.PointsMaterial({
      color: 0xe2e8f0,
      size: 0.68,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.tireSpray = new THREE.Points(sprayGeo, this.sprayMat);
    this.tireSpray.frustumCulled = false;
    this.scene.add(this.tireSpray);
  }

  /**
   * Scans the scene once to identify architectural glass/window materials for warm night lighting.
   */
  public indexBuildingWindows(): void {
    if (this.windowScanDone) return;
    this.windowScanDone = true;
    const seen = new Set<THREE.Material>();
    this.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const name = (obj.name || obj.parent?.name || '').toLowerCase();
      if (name.includes('car') || name.includes('aircraft') || name.includes('player') || name.includes('lake')) {
        return;
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!(m instanceof THREE.MeshStandardMaterial) || seen.has(m)) continue;
        // Identify glass/facade window materials by subtle blue-gray tint & low roughness or emissiveMap
        const mName = (m.name || '').toLowerCase();
        const isLikelyWindow =
          mName.includes('window') ||
          mName.includes('glass') ||
          mName.includes('glaz') ||
          (m.roughness <= 0.25 && m.metalness >= 0.4 && m.color.r < 0.45 && m.color.b > 0.25);
        if (isLikelyWindow) {
          seen.add(m);
          if (m.emissive.getHex() === 0x000000) {
            m.emissive.setHex(0xffd089);
          }
          this.nightWindowMats.push({ mat: m, baseEmissive: m.emissiveIntensity });
        }
      }
    });
  }

  public update(opts: {
    dt: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    playerHeading: number;
    playerSpeedMs: number;
    isRaining: boolean;
    roadWetness: number;
    surface: 'tarmac' | 'mountainGravel' | 'gravel';
    nightFactor: number;
    goldenFactor: number;
    windX: number;
    windZ: number;
    drivingCar: boolean;
  }): void {
    const dt = Math.min(0.1, Math.max(0, opts.dt));

    // Update rain streaks
    this.rainStreaks.visible = opts.isRaining;
    if (opts.isRaining) {
      this.rainStreaks.position.set(opts.playerX, opts.playerY, opts.playerZ);
      const streakLen = 1.85;
      const windDx = opts.windX * 0.14;
      const windDz = opts.windZ * 0.14;
      for (let i = 0; i < RAIN_STREAK_COUNT; i++) {
        const idx = i * 6;
        let x = this.rainPos[idx] + opts.windX * dt * 1.4;
        let y = this.rainPos[idx + 1] - this.rainSpeeds[i] * dt;
        let z = this.rainPos[idx + 2] + opts.windZ * dt * 1.4;
        if (y < -2) {
          y = 36 + Math.random() * 6;
          x = (Math.random() - 0.5) * 86;
          z = (Math.random() - 0.5) * 86;
        }
        if (x < -43) x += 86;
        else if (x > 43) x -= 86;
        if (z < -43) z += 86;
        else if (z > 43) z -= 86;

        this.rainPos[idx] = x;
        this.rainPos[idx + 1] = y;
        this.rainPos[idx + 2] = z;
        this.rainPos[idx + 3] = x - windDx;
        this.rainPos[idx + 4] = y + streakLen;
        this.rainPos[idx + 5] = z - windDz;
      }
      (this.rainStreaks.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Emit wet-road tire spray OR gravel dust plumes behind rear tyres
    const absSpeed = Math.abs(opts.playerSpeedMs);
    const wetSpray = opts.drivingCar && opts.roadWetness > 0.25 && absSpeed > 4.5;
    const dustPlume =
      opts.drivingCar &&
      !wetSpray &&
      (opts.surface === 'mountainGravel' || opts.surface === 'gravel') &&
      absSpeed > 4.0;

    if (wetSpray || dustPlume) {
      if (wetSpray) {
        this.sprayMat.color.setHex(0xe0f2fe);
        this.sprayMat.size = 0.72;
        this.sprayMat.opacity = THREE.MathUtils.clamp(0.28 + opts.roadWetness * 0.28, 0.2, 0.55);
      } else {
        this.sprayMat.color.setHex(opts.surface === 'mountainGravel' ? 0xb47b52 : 0x9e7d62);
        this.sprayMat.size = 1.05;
        this.sprayMat.opacity = 0.34;
      }

      const emitCount = Math.min(4, Math.ceil((absSpeed / 14) * 2));
      const sinH = Math.sin(opts.playerHeading);
      const cosH = Math.cos(opts.playerHeading);
      const backX = sinH;
      const backZ = cosH;
      const rightX = cosH;
      const rightZ = -sinH;

      for (let e = 0; e < emitCount; e++) {
        const side = e % 2 === 0 ? -0.82 : 0.82;
        const p = this.sprayParticles[this.sprayCursor];
        this.sprayCursor = (this.sprayCursor + 1) % SPRAY_PARTICLE_COUNT;
        p.x = opts.playerX + backX * 1.9 + rightX * side + (Math.random() - 0.5) * 0.25;
        p.y = opts.playerY + 0.22 + Math.random() * 0.14;
        p.z = opts.playerZ + backZ * 1.9 + rightZ * side + (Math.random() - 0.5) * 0.25;
        p.vx = backX * (2.5 + absSpeed * 0.12) + rightX * side * 0.8 + (Math.random() - 0.5) * 1.1;
        p.vy = (wetSpray ? 1.55 : 0.95) + Math.random() * 0.85;
        p.vz = backZ * (2.5 + absSpeed * 0.12) + rightZ * side * 0.8 + (Math.random() - 0.5) * 1.1;
        p.age = 0;
        p.life = wetSpray ? 0.52 + Math.random() * 0.22 : 0.78 + Math.random() * 0.32;
      }
    }

    let anySprayChanged = false;
    for (let i = 0; i < SPRAY_PARTICLE_COUNT; i++) {
      const p = this.sprayParticles[i];
      if (p.age >= p.life) continue;
      p.age += dt;
      if (p.age >= p.life) {
        this.sprayPos[i * 3 + 1] = -999;
      } else {
        p.vy -= (opts.isRaining ? 2.4 : 0.45) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        this.sprayPos[i * 3] = p.x;
        this.sprayPos[i * 3 + 1] = p.y;
        this.sprayPos[i * 3 + 2] = p.z;
      }
      anySprayChanged = true;
    }
    if (anySprayChanged) {
      (this.tireSpray.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Smoothly ramp warm night window glow across Lilongwe skyline & districts
    const targetGlow = THREE.MathUtils.clamp(opts.nightFactor * 0.88 + opts.goldenFactor * 0.35, 0, 1);
    if (Math.abs(targetGlow - this.lastWindowGlow) > 0.015 && this.nightWindowMats.length > 0) {
      this.lastWindowGlow = targetGlow;
      for (let i = 0; i < this.nightWindowMats.length; i++) {
        const entry = this.nightWindowMats[i];
        entry.mat.emissiveIntensity = Math.max(entry.baseEmissive, targetGlow * 0.92);
      }
    }
  }

  public dispose(): void {
    this.rainStreaks.geometry.dispose();
    (this.rainStreaks.material as THREE.Material).dispose();
    this.tireSpray.geometry.dispose();
    this.sprayMat.dispose();
    this.scene.remove(this.rainStreaks, this.tireSpray);
  }
}
