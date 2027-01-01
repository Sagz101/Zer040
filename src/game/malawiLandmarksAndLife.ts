import * as THREE from 'three';
import { LANDMARKS } from './worldData';
import { isInLakeMalawiBasin } from './mountainRoads';

export type BillboardTopic = 'matchDay' | 'weather' | 'civic';

interface DhowEntry {
  root: THREE.Group;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  speed: number;
  phase: number;
  bobAmp: number;
}

interface DynamicBillboardEntry {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  texture: THREE.CanvasTexture;
  screenMat: THREE.MeshStandardMaterial;
}

export const EXTRA_FUEL_BAY = { id: 'eastbankWash', label: 'Eastbank Fuel & Wash', x: 148, z: 32 } as const;

export const ALL_FUEL_AND_WASH_STOPS = [
  ...LANDMARKS.fuelStops,
  EXTRA_FUEL_BAY,
] as const;

export const BILLBOARD_POSITIONS: ReadonlyArray<{ x: number; z: number; rotY: number }> = [
  { x: 24, z: 220, rotY: -Math.PI * 0.08 },
  { x: -44, z: 120, rotY: Math.PI * 0.08 },
  { x: 634, z: 446, rotY: Math.PI * 0.45 },
  { x: 148, z: -22, rotY: -Math.PI * 0.35 },
  { x: -36, z: -260, rotY: Math.PI * 0.06 },
];

/** Builds a traditional wooden Lake Malawi lateen-sail dhow. */
function buildTraditionalDhow(sailColorHex: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'lake-malawi-dhow';

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.82, metalness: 0.0 });
  const sailMat = new THREE.MeshStandardMaterial({
    color: sailColorHex,
    roughness: 0.78,
    metalness: 0.0,
    side: THREE.DoubleSide,
  });

  // Curved timber hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.72, 7.6), woodMat);
  hull.position.y = 0.25;
  g.add(hull);

  // Tapered bow prow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.5, 4), woodMat);
  bow.rotation.x = -Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.42, -4.8);
  g.add(bow);

  // Gunwale trim & cross thwarts
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.14, 6.2), trimMat);
  deck.position.y = 0.56;
  g.add(deck);

  // Tall angled lateen mast + spar
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.2, 6), woodMat);
  mast.position.set(0, 3.6, -0.4);
  mast.rotation.x = 0.12;
  g.add(mast);

  // Triangular lateen sail
  const sailShape = new THREE.Shape();
  sailShape.moveTo(0, 0);
  sailShape.lineTo(0, 5.4);
  sailShape.lineTo(4.2, 1.3);
  sailShape.closePath();
  const sailGeo = new THREE.ShapeGeometry(sailShape);
  const sail = new THREE.Mesh(sailGeo, sailMat);
  sail.position.set(0.08, 1.5, -2.1);
  sail.rotation.y = Math.PI / 2 + 0.18;
  g.add(sail);

  return g;
}

/** Builds a glowing pull-in Fuel & Car Wash bay ring at each service station. */
function buildServiceBayRing(x: number, z: number): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, 0.14, z);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(5.6, 6.4, 30), ringMat);
  ring.rotation.x = -Math.PI / 2;
  g.add(ring);

  // Simple illuminated service canopy arch for Eastbank Wash stop
  const canopyMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    emissive: 0x047857,
    emissiveIntensity: 0.35,
    roughness: 0.38,
    metalness: 0.4,
  });
  const beaconStrip = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.25, 0.45), canopyMat);
  beaconStrip.position.set(0, 4.9, 0);
  g.add(beaconStrip);
  return g;
}

/** Builds a dynamic highway billboard gantry with a procedural canvas texture. */
function buildDynamicBillboard(x: number, z: number, rotY: number): { group: THREE.Group; entry: DynamicBillboardEntry } {
  const group = new THREE.Group();
  group.name = 'dynamic-malawi-billboard';
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.42, metalness: 0.78 });
  const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 8.6, 8), steelMat);
  postL.position.set(-4.2, 4.3, 0);
  const postR = postL.clone();
  postR.position.x = 4.2;
  const backing = new THREE.Mesh(new THREE.BoxGeometry(11.6, 4.2, 0.42), steelMat);
  backing.position.set(0, 8.8, 0);
  group.add(postL, postR, backing);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshStandardMaterial({
    map: texture,
    emissive: new THREE.Color(0xffffff),
    emissiveMap: texture,
    emissiveIntensity: 0.25,
    roughness: 0.35,
  });
  const screenFront = new THREE.Mesh(new THREE.PlaneGeometry(11.1, 3.8), screenMat);
  screenFront.position.set(0, 8.8, 0.23);
  const screenBack = screenFront.clone();
  screenBack.position.z = -0.23;
  screenBack.rotation.y = Math.PI;
  group.add(screenFront, screenBack);

  return { group, entry: { canvas, ctx, texture, screenMat } };
}

function drawBillboard(
  entry: DynamicBillboardEntry,
  topic: BillboardTopic,
  headline: string,
  subline: string,
): void {
  const ctx = entry.ctx;
  if (!ctx) return;
  const w = entry.canvas.width;
  const h = entry.canvas.height;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  if (topic === 'matchDay') {
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#7f1d1d');
    grad.addColorStop(1, '#14532d');
  } else if (topic === 'weather') {
    grad.addColorStop(0, '#0c4a6e');
    grad.addColorStop(1, '#1e293b');
  } else {
    grad.addColorStop(0, '#14532d');
    grad.addColorStop(1, '#0f172a');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Malawi tricolor top accent bar
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, w, 10);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 10, w, 10);
  ctx.fillStyle = '#16a34a';
  ctx.fillRect(0, 20, w, 10);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  const tag =
    topic === 'matchDay' ? 'BINGU STADIUM · LIVE MATCH DAY' : topic === 'weather' ? 'WEATHER & ROAD ADVISORY' : 'LILONGWE 2063 · CORRIDOR INFO';
  ctx.fillText(tag, w / 2, 68);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText(headline, w / 2, 118);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(subline, w / 2, 158);

  entry.texture.needsUpdate = true;
}

export class MalawiLandmarksAndLife {
  public readonly group: THREE.Group;
  private readonly dhows: DhowEntry[] = [];
  private readonly billboards: DynamicBillboardEntry[] = [];
  private lastBillboardKey = '';

  constructor(private readonly scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'malawi-landmarks-and-life';

    // 1. Glowing service & car-wash bays at every fuel stop
    for (const stop of ALL_FUEL_AND_WASH_STOPS) {
      this.group.add(buildServiceBayRing(stop.x, stop.z));
    }

    // 2. Traditional Lake Malawi sailing dhows
    const dhowDefs: ReadonlyArray<{ x: number; z: number; rx: number; rz: number; spd: number; sail: number; phase: number }> = [
      { x: 278, z: -20, rx: 18, rz: 36, spd: 0.16, sail: 0xfef3c7, phase: 0.2 },
      { x: 315, z: -110, rx: 24, rz: 44, spd: -0.14, sail: 0xfde68a, phase: 1.5 },
      { x: 295, z: 65, rx: 16, rz: 28, spd: 0.19, sail: 0xffffff, phase: 2.8 },
      { x: 355, z: -185, rx: 28, rz: 50, spd: 0.12, sail: 0xfed7aa, phase: 4.1 },
      { x: 340, z: -45, rx: 20, rz: 34, spd: -0.17, sail: 0xe0f2fe, phase: 5.0 },
      { x: 265, z: -145, rx: 14, rz: 26, spd: 0.21, sail: 0xfef9c3, phase: 0.9 },
    ];
    for (const d of dhowDefs) {
      if (!isInLakeMalawiBasin(d.x, d.z)) continue;
      const root = buildTraditionalDhow(d.sail);
      root.position.set(d.x, -1.12, d.z);
      this.group.add(root);
      this.dhows.push({
        root,
        centerX: d.x,
        centerZ: d.z,
        radiusX: d.rx,
        radiusZ: d.rz,
        speed: d.spd,
        phase: d.phase,
        bobAmp: 0.11,
      });
    }

    // 3. Dynamic highway & boulevard billboards
    for (const bp of BILLBOARD_POSITIONS) {
      const { group, entry } = buildDynamicBillboard(bp.x, bp.z, bp.rotY);
      this.group.add(group);
      this.billboards.push(entry);
    }
    this.syncBillboards('matchDay', 'SCORCHERS 2 — 1 ARGENTINA', 'LIVE NOW AT BINGU STADIUM', 0.25);

    this.scene.add(this.group);
  }

  public syncBillboards(topic: BillboardTopic, headline: string, subline: string, nightFactor: number): void {
    const key = `${topic}|${headline}|${subline}`;
    if (key !== this.lastBillboardKey) {
      this.lastBillboardKey = key;
      for (const b of this.billboards) {
        drawBillboard(b, topic, headline, subline);
      }
    }
    const glow = THREE.MathUtils.clamp(0.24 + nightFactor * 0.95, 0.2, 1.25);
    for (const b of this.billboards) {
      b.screenMat.emissiveIntensity = glow;
    }
  }

  public update(opts: {
    elapsed: number;
    malawiGoals: number;
    argentinaGoals: number;
    matchMinute: number;
    weather: string;
    activeWeatherEvent: string;
    nightFactor: number;
  }): void {
    // Animate Lake Malawi dhows along smooth ellipses with gentle pitch/roll
    for (let i = 0; i < this.dhows.length; i++) {
      const d = this.dhows[i];
      const t = opts.elapsed * d.speed + d.phase;
      const nx = d.centerX + Math.cos(t) * d.radiusX;
      const nz = d.centerZ + Math.sin(t) * d.radiusZ;
      const vx = -Math.sin(t) * d.radiusX * d.speed;
      const vz = Math.cos(t) * d.radiusZ * d.speed;
      d.root.position.set(nx, -1.12 + Math.sin(opts.elapsed * 1.4 + d.phase) * d.bobAmp, nz);
      d.root.rotation.y = Math.atan2(-vx, -vz);
      d.root.rotation.z = Math.sin(opts.elapsed * 1.1 + d.phase) * 0.065;
      d.root.rotation.x = Math.cos(opts.elapsed * 0.9 + d.phase) * 0.032;
    }

    // Dynamic billboard rotation between match-day, weather alerts & civic messages
    const cycle = Math.floor(opts.elapsed / 12) % 3;
    if (opts.weather === 'rain' || opts.activeWeatherEvent === 'highlandMist' || opts.activeWeatherEvent === 'lakeBreeze') {
      const head =
        opts.weather === 'rain'
          ? 'HEAVY RAIN — WET ROADS'
          : opts.activeWeatherEvent === 'highlandMist'
            ? 'HIGHLAND MIST ADVISORY'
            : 'LAKE BREEZE CROSSWINDS';
      const sub =
        opts.weather === 'rain'
          ? 'PULL IN FOR FREE CAR WASH AFTER'
          : 'REDUCE SPEED ON MOUNTAIN PASSES';
      this.syncBillboards('weather', head, sub, opts.nightFactor);
    } else if (cycle === 0) {
      this.syncBillboards(
        'matchDay',
        `SCORCHERS ${opts.malawiGoals} — ${opts.argentinaGoals} ARGENTINA`,
        `LIVE ${Math.min(90, Math.floor(opts.matchMinute))}' · BINGU STADIUM`,
        opts.nightFactor,
      );
    } else if (cycle === 1) {
      this.syncBillboards('civic', 'DRIVE CLEAN · FUEL & WASH', 'M1 · LAKESHORE · EASTBANK BAYS', opts.nightFactor);
    } else {
      this.syncBillboards('civic', 'BLANTYRE HILLS TIME TRIAL', 'START AT M1 WEST RAMP', opts.nightFactor);
    }
  }

  public dispose(): void {
    const disposedMats = new Set<THREE.Material>();
    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (const b of this.billboards) {
      b.texture.dispose();
      disposedMats.add(b.screenMat);
      b.screenMat.dispose();
    }
    this.group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
    this.scene.remove(this.group);
  }
}
