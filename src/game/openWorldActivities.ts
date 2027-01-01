import * as THREE from 'three';
import { SCORCHERS_STADIUM_CENTER } from './stadiumState';
import { groundHeightAt } from './worldData';

const BEST_TIME_STORAGE_KEY = 'zero40_hill_trial_best_ms_v1';
const GHOST_STORAGE_KEY = 'zero40_hill_trial_ghost_v1';

export interface FareStop {
  id: string;
  labelEn: string;
  labelNy: string;
  x: number;
  z: number;
}

export const FARE_STOPS: ReadonlyArray<FareStop> = [
  { id: 'capital', labelEn: 'Capital Centre', labelNy: 'Capital Centre', x: -16, z: 295 },
  { id: 'oldtown', labelEn: 'Old Town Market', labelNy: 'Msika wa Old Town', x: 26, z: 325 },
  { id: 'southgate', labelEn: 'Southgate Roundabout', labelNy: 'Southgate', x: 60, z: 392 },
  { id: 'stadium', labelEn: 'Scorchers Stadium Gate', labelNy: 'Bingu Stadium', x: 660, z: 424 },
  { id: 'lakeshore', labelEn: 'Lakeshore Promenade', labelNy: 'Eastbank Waterfront', x: 108, z: -72 },
  { id: 'hills', labelEn: 'Blantyre Hills Overlook', labelNy: 'Blantyre Hills', x: -108, z: 54 },
  { id: 'chisamba', labelEn: 'Chisamba Terminal', labelNy: 'Chisamba Airstrip', x: -16, z: -328 },
];

export interface GhostSample {
  t: number;
  x: number;
  y: number;
  z: number;
  h: number;
}

export interface RaceCheckpointDef {
  x: number;
  z: number;
  label: string;
}

/** Scenic M1-to-Blantyre-Hills checkpoint time trial loop. */
export const MOUNTAIN_PASS_CHECKPOINTS: ReadonlyArray<RaceCheckpointDef> = [
  { x: -18, z: 162, label: 'Start Gate' },
  { x: -58, z: 92, label: 'CP 1 · Ridge Bend' },
  { x: -104, z: 12, label: 'CP 2 · Highland Crest' },
  { x: -116, z: -76, label: 'CP 3 · Escarpment' },
  { x: -82, z: -158, label: 'CP 4 · Pine Hairpin' },
  { x: -12, z: -232, label: 'Finish · M1 North' },
];

export interface ActivitiesTelemetry {
  fareState: 'idle' | 'pickupReady' | 'carrying';
  fareLabel: string;
  fareDistM: number;
  fareRewardKw: number;
  fareTimeLeftSec: number;
  raceActive: boolean;
  raceCheckpointIndex: number;
  raceTotalCheckpoints: number;
  raceElapsedSec: number;
  raceBestSec: number | null;
  raceDistM: number;
  fireworksActive: boolean;
  honkWaveActive: boolean;
}

interface FireworkParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  r: number;
  g: number;
  b: number;
  age: number;
  life: number;
}

const FW_MAX_PARTICLES = 420;
const FW_PALETTE: ReadonlyArray<[number, number, number]> = [
  [0.95, 0.22, 0.22], // Malawi Red
  [0.18, 0.85, 0.36], // Malawi Green
  [0.98, 0.82, 0.22], // Gold
  [0.96, 0.98, 1.0],  // White
  [0.35, 0.78, 0.98], // Lake Blue
];

function createBeaconRing(colorHex: number, radius: number): THREE.Group {
  const g = new THREE.Group();
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 0.55, radius, 28), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.22;
  g.add(ring);

  const pillarMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.16,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.55, radius * 0.72, 18, 14, 1, true), pillarMat);
  pillar.position.y = 9;
  g.add(pillar);
  return g;
}

function createGhostCarMesh(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'mountain-pass-ghost-car';
  const mat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 4.35), mat);
  body.position.y = 0.68;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.56, 2.05), mat);
  cabin.position.set(0, 1.24, 0.18);
  g.add(body, cabin);
  g.visible = false;
  return g;
}

export class OpenWorldActivitiesSystem {
  public readonly group: THREE.Group;

  // Kabaza / Minibus fare state
  private fareState: 'idle' | 'pickupReady' | 'carrying' = 'pickupReady';
  private farePickupIdx = 0;
  private fareDropIdx = 2;
  private fareTimeLeft = 0;
  private fareRewardKw = 0;
  private fareCooldown = 0;
  private readonly fareBeacon: THREE.Group;
  private readonly farePassengerMarker: THREE.Mesh;

  // Mountain Pass Time Trial + Ghost Car
  private raceActive = false;
  private raceCpIndex = 0;
  private raceElapsed = 0;
  private raceBestSec: number | null = null;
  private raceCooldown = 0;
  private readonly raceBeacon: THREE.Group;
  private readonly ghostCar: THREE.Group;
  private ghostBestSamples: GhostSample[] = [];
  private ghostRecordSamples: GhostSample[] = [];
  private ghostRecordAccum = 0;

  // Scorchers Match-Day Fireworks
  private readonly fwPoints: THREE.Points;
  private readonly fwPos: Float32Array;
  private readonly fwCol: Float32Array;
  private readonly fwParticles: FireworkParticle[] = [];
  private fwCursor = 0;
  private fwBurstQueue = 0;
  private fwBurstTimer = 0;
  private honkWaveTimer = 0;
  private readonly reducedMotion: boolean;

  constructor(private readonly scene: THREE.Scene, reducedMotion = false) {
    this.reducedMotion = reducedMotion;
    this.group = new THREE.Group();
    this.group.name = 'open-world-activities';

    // Fare beacon (golden amber)
    this.fareBeacon = createBeaconRing(0xf59e0b, 4.6);
    this.farePassengerMarker = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 0.95, 5, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.5 }),
    );
    this.farePassengerMarker.position.y = 0.95;
    this.fareBeacon.add(this.farePassengerMarker);
    this.group.add(this.fareBeacon);

    // Race checkpoint beacon (electric cyan)
    this.raceBeacon = createBeaconRing(0x06b6d4, 6.2);
    this.group.add(this.raceBeacon);

    // Ghost car replay mesh
    this.ghostCar = createGhostCarMesh();
    this.group.add(this.ghostCar);

    // Fireworks GPU buffer
    this.fwPos = new Float32Array(FW_MAX_PARTICLES * 3);
    this.fwCol = new Float32Array(FW_MAX_PARTICLES * 3);
    for (let i = 0; i < FW_MAX_PARTICLES; i++) {
      this.fwPos[i * 3 + 1] = -999;
      this.fwParticles.push({ x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, r: 1, g: 1, b: 1, age: 99, life: 1 });
    }
    const fwGeo = new THREE.BufferGeometry();
    fwGeo.setAttribute('position', new THREE.BufferAttribute(this.fwPos, 3));
    fwGeo.setAttribute('color', new THREE.BufferAttribute(this.fwCol, 3));
    const fwMat = new THREE.PointsMaterial({
      size: 2.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.fwPoints = new THREE.Points(fwGeo, fwMat);
    this.fwPoints.frustumCulled = false;
    this.group.add(this.fwPoints);

    this.loadRaceBest();
    this.placeFareBeacon();
    this.placeRaceBeacon();
    this.scene.add(this.group);
  }

  private loadRaceBest(): void {
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      const saved = window.localStorage.getItem(BEST_TIME_STORAGE_KEY);
      if (saved) {
        const ms = Number(saved);
        if (Number.isFinite(ms) && ms > 3000) this.raceBestSec = ms / 1000;
      }
      const ghostRaw = window.localStorage.getItem(GHOST_STORAGE_KEY);
      if (ghostRaw) {
        const parsed = JSON.parse(ghostRaw) as GhostSample[];
        if (Array.isArray(parsed) && parsed.length > 2) this.ghostBestSamples = parsed;
      }
    } catch {
      // Ignore storage errors in private/SSR contexts
    }
  }

  private saveRaceBest(sec: number, samples: GhostSample[]): void {
    this.raceBestSec = sec;
    this.ghostBestSamples = samples.slice(0, 180);
    try {
      if (typeof window === 'undefined' || !window.localStorage) return;
      window.localStorage.setItem(BEST_TIME_STORAGE_KEY, String(Math.round(sec * 1000)));
      window.localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(this.ghostBestSamples));
    } catch {
      // Ignore quota errors
    }
  }

  private placeFareBeacon(): void {
    const target = this.fareState === 'carrying' ? FARE_STOPS[this.fareDropIdx] : FARE_STOPS[this.farePickupIdx];
    const y = groundHeightAt(target.x, target.z);
    this.fareBeacon.position.set(target.x, y, target.z);
    this.fareBeacon.visible = this.fareState !== 'idle';
    this.farePassengerMarker.visible = this.fareState === 'pickupReady';
    const ring = this.fareBeacon.children[0] as THREE.Mesh | undefined;
    const pillar = this.fareBeacon.children[1] as THREE.Mesh | undefined;
    const hex = this.fareState === 'carrying' ? 0x22c55e : 0xf59e0b;
    if (ring) (ring.material as THREE.MeshBasicMaterial).color.setHex(hex);
    if (pillar) (pillar.material as THREE.MeshBasicMaterial).color.setHex(hex);
  }

  private placeRaceBeacon(): void {
    const cp = MOUNTAIN_PASS_CHECKPOINTS[this.raceCpIndex];
    const y = groundHeightAt(cp.x, cp.z);
    this.raceBeacon.position.set(cp.x, y, cp.z);
    const isFinish = this.raceCpIndex === MOUNTAIN_PASS_CHECKPOINTS.length - 1;
    const isStart = !this.raceActive && this.raceCpIndex === 0;
    const hex = isFinish ? 0x22c55e : isStart ? 0xf43f5e : 0x06b6d4;
    const ring = this.raceBeacon.children[0] as THREE.Mesh | undefined;
    const pillar = this.raceBeacon.children[1] as THREE.Mesh | undefined;
    if (ring) (ring.material as THREE.MeshBasicMaterial).color.setHex(hex);
    if (pillar) (pillar.material as THREE.MeshBasicMaterial).color.setHex(hex);
  }

  /** Triggers a festive burst of stadium sky-fireworks (e.g. Scorchers goal!). */
  public triggerStadiumFireworks(burstCount = 5): void {
    this.fwBurstQueue = Math.max(this.fwBurstQueue, burstCount);
    this.honkWaveTimer = Math.max(this.honkWaveTimer, 9.0);
  }

  private spawnFireworkShell(): void {
    const angle = Math.random() * Math.PI * 2;
    const rad = 18 + Math.random() * 44;
    const cx = SCORCHERS_STADIUM_CENTER.x + Math.cos(angle) * rad;
    const cy = 54 + Math.random() * 34;
    const cz = SCORCHERS_STADIUM_CENTER.z + Math.sin(angle) * rad;
    const [r, g, b] = FW_PALETTE[Math.floor(Math.random() * FW_PALETTE.length)];
    const sparks = 46;
    for (let i = 0; i < sparks; i++) {
      const p = this.fwParticles[this.fwCursor];
      this.fwCursor = (this.fwCursor + 1) % FW_MAX_PARTICLES;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 12 + Math.random() * 14;
      p.x = cx;
      p.y = cy;
      p.z = cz;
      p.vx = Math.sin(phi) * Math.cos(theta) * spd;
      p.vy = Math.cos(phi) * spd + 4;
      p.vz = Math.sin(phi) * Math.sin(theta) * spd;
      p.r = r;
      p.g = g;
      p.b = b;
      p.age = 0;
      p.life = 1.45 + Math.random() * 0.75;
    }
  }

  public update(opts: {
    dt: number;
    elapsed: number;
    playerX: number;
    playerY: number;
    playerZ: number;
    playerHeading: number;
    playerSpeedMs: number;
    drivingCar: boolean;
    onCashAward: (amountKw: number, title: string, msg: string) => void;
    onEventCue: (kind: 'farePickup' | 'fareDrop' | 'checkpoint' | 'raceFinish' | 'firework') => void;
  }): ActivitiesTelemetry {
    const dt = Math.min(0.1, Math.max(0, opts.dt));
    const absSpeed = Math.abs(opts.playerSpeedMs);

    // 1. Animate beacons gently
    if (!this.reducedMotion) {
      const pulse = 1 + Math.sin(opts.elapsed * 3.4) * 0.06;
      this.fareBeacon.scale.set(pulse, 1, pulse);
      this.raceBeacon.scale.set(pulse, 1, pulse);
    }

    // 2. Kabaza / Minibus passenger fares
    if (this.fareState === 'idle') {
      this.fareCooldown -= dt;
      if (this.fareCooldown <= 0) {
        this.farePickupIdx = (this.farePickupIdx + 1) % FARE_STOPS.length;
        this.fareDropIdx = (this.farePickupIdx + 2 + (Math.floor(opts.elapsed) % 3)) % FARE_STOPS.length;
        if (this.fareDropIdx === this.farePickupIdx) {
          this.fareDropIdx = (this.farePickupIdx + 1) % FARE_STOPS.length;
        }
        this.fareState = 'pickupReady';
        this.placeFareBeacon();
      }
    } else if (this.fareState === 'pickupReady' && opts.drivingCar) {
      const pStop = FARE_STOPS[this.farePickupIdx];
      const d = Math.hypot(opts.playerX - pStop.x, opts.playerZ - pStop.z);
      if (d < 8.5 && absSpeed < 10.5) {
        const dropStop = FARE_STOPS[this.fareDropIdx];
        const tripDist = Math.hypot(dropStop.x - pStop.x, dropStop.z - pStop.z);
        this.fareRewardKw = Math.round(Math.max(2500, Math.min(18000, tripDist * 24)));
        this.fareTimeLeft = Math.round(Math.max(38, tripDist / 11 + 22));
        this.fareState = 'carrying';
        this.placeFareBeacon();
        opts.onEventCue('farePickup');
        opts.onCashAward(0, 'Passenger Onboard', `Take your passenger to ${dropStop.labelEn} for MK ${this.fareRewardKw.toLocaleString()}.`);
      }
    } else if (this.fareState === 'carrying') {
      this.fareTimeLeft -= dt;
      const dStop = FARE_STOPS[this.fareDropIdx];
      const d = Math.hypot(opts.playerX - dStop.x, opts.playerZ - dStop.z);
      if (opts.drivingCar && d < 9.5 && absSpeed < 12) {
        const timeBonus = Math.round(Math.max(0, this.fareTimeLeft) * 65);
        const total = this.fareRewardKw + timeBonus;
        this.fareState = 'idle';
        this.fareCooldown = 14;
        this.placeFareBeacon();
        opts.onEventCue('fareDrop');
        opts.onCashAward(total, 'Fare Completed', `Dropped off at ${dStop.labelEn}! Earned MK ${total.toLocaleString()}.`);
      } else if (this.fareTimeLeft <= 0) {
        this.fareState = 'idle';
        this.fareCooldown = 10;
        this.placeFareBeacon();
      }
    }

    // 3. Mountain Pass Checkpoint Time Trial + Ghost Car
    if (this.raceCooldown > 0) this.raceCooldown -= dt;
    const activeCp = MOUNTAIN_PASS_CHECKPOINTS[this.raceCpIndex];
    const raceDistM = Math.hypot(opts.playerX - activeCp.x, opts.playerZ - activeCp.z);
    if (!this.raceActive) {
      this.ghostCar.visible = false;
      if (opts.drivingCar && this.raceCooldown <= 0 && raceDistM < 8.5 && absSpeed > 1.5) {
        this.raceActive = true;
        this.raceCpIndex = 1;
        this.raceElapsed = 0;
        this.ghostRecordSamples = [{ t: 0, x: opts.playerX, y: opts.playerY, z: opts.playerZ, h: opts.playerHeading }];
        this.ghostRecordAccum = 0;
        this.placeRaceBeacon();
        opts.onEventCue('checkpoint');
        opts.onCashAward(0, 'Hill Trial Started', 'Hit all checkpoints to the M1 North Finish!');
      }
    } else {
      this.raceElapsed += dt;
      this.ghostRecordAccum += dt;
      if (this.ghostRecordAccum >= 0.35 && this.ghostRecordSamples.length < 180) {
        this.ghostRecordAccum = 0;
        this.ghostRecordSamples.push({
          t: this.raceElapsed,
          x: opts.playerX,
          y: opts.playerY,
          z: opts.playerZ,
          h: opts.playerHeading,
        });
      }

      // Replay saved ghost car linearly interpolated between samples
      if (this.ghostBestSamples.length >= 2) {
        const gs = this.ghostBestSamples;
        let idx = 0;
        while (idx < gs.length - 2 && gs[idx + 1].t < this.raceElapsed) idx++;
        const a = gs[idx];
        const b = gs[idx + 1];
        const span = Math.max(0.01, b.t - a.t);
        const f = THREE.MathUtils.clamp((this.raceElapsed - a.t) / span, 0, 1);
        this.ghostCar.visible = true;
        this.ghostCar.position.set(
          THREE.MathUtils.lerp(a.x, b.x, f),
          THREE.MathUtils.lerp(a.y, b.y, f),
          THREE.MathUtils.lerp(a.z, b.z, f),
        );
        this.ghostCar.rotation.y = a.h;
      }

      if (raceDistM < 11) {
        if (this.raceCpIndex >= MOUNTAIN_PASS_CHECKPOINTS.length - 1) {
          const isNewBest = this.raceBestSec === null || this.raceElapsed < this.raceBestSec;
          const prize = isNewBest ? 25000 : 12000;
          if (isNewBest) this.saveRaceBest(this.raceElapsed, this.ghostRecordSamples);
          const timeStr = this.raceElapsed.toFixed(1);
          this.raceActive = false;
          this.raceCpIndex = 0;
          this.raceCooldown = 12;
          this.ghostCar.visible = false;
          this.placeRaceBeacon();
          opts.onEventCue('raceFinish');
          opts.onCashAward(
            prize,
            isNewBest ? 'New Hill Record!' : 'Hill Trial Complete',
            `Finished in ${timeStr}s — earned MK ${prize.toLocaleString()}.`,
          );
        } else {
          this.raceCpIndex += 1;
          this.placeRaceBeacon();
          opts.onEventCue('checkpoint');
        }
      }
    }

    // 4. Scorchers Match-Day Fireworks
    if (this.honkWaveTimer > 0) this.honkWaveTimer = Math.max(0, this.honkWaveTimer - dt);
    if (this.fwBurstQueue > 0) {
      this.fwBurstTimer -= dt;
      if (this.fwBurstTimer <= 0) {
        this.fwBurstQueue -= 1;
        this.fwBurstTimer = 0.65 + Math.random() * 0.45;
        this.spawnFireworkShell();
        opts.onEventCue('firework');
      }
    }
    let fwDirty = false;
    for (let i = 0; i < FW_MAX_PARTICLES; i++) {
      const p = this.fwParticles[i];
      if (p.age >= p.life) continue;
      p.age += dt;
      if (p.age >= p.life) {
        this.fwPos[i * 3 + 1] = -999;
      } else {
        p.vy -= 9.2 * dt;
        p.vx *= 1 - 0.85 * dt;
        p.vz *= 1 - 0.85 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fade = Math.max(0, 1 - p.age / p.life);
        this.fwPos[i * 3] = p.x;
        this.fwPos[i * 3 + 1] = p.y;
        this.fwPos[i * 3 + 2] = p.z;
        this.fwCol[i * 3] = p.r * fade;
        this.fwCol[i * 3 + 1] = p.g * fade;
        this.fwCol[i * 3 + 2] = p.b * fade;
      }
      fwDirty = true;
    }
    if (fwDirty) {
      (this.fwPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.fwPoints.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    }

    const fareStop = this.fareState === 'carrying' ? FARE_STOPS[this.fareDropIdx] : FARE_STOPS[this.farePickupIdx];
    return {
      fareState: this.fareState,
      fareLabel: fareStop.labelEn,
      fareDistM: Math.round(Math.hypot(opts.playerX - fareStop.x, opts.playerZ - fareStop.z)),
      fareRewardKw: this.fareRewardKw,
      fareTimeLeftSec: Math.max(0, Math.ceil(this.fareTimeLeft)),
      raceActive: this.raceActive,
      raceCheckpointIndex: this.raceCpIndex,
      raceTotalCheckpoints: MOUNTAIN_PASS_CHECKPOINTS.length,
      raceElapsedSec: Number(this.raceElapsed.toFixed(1)),
      raceBestSec: this.raceBestSec !== null ? Number(this.raceBestSec.toFixed(1)) : null,
      raceDistM: Math.round(raceDistM),
      fireworksActive: this.fwBurstQueue > 0 || fwDirty,
      honkWaveActive: this.honkWaveTimer > 0,
    };
  }

  public dispose(): void {
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      }
    });
    this.scene.remove(this.group);
  }
}
