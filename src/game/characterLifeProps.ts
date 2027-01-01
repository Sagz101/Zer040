import * as THREE from 'three';
import { PlayerCharacterRig, setCharacterExpression } from './characterRig';

export type CrowdPropKind = 'none' | 'basket' | 'briefcase' | 'phone';

export interface CharacterLifeEntry {
  rig: PlayerCharacterRig;
  seed: number;
  propKind: CrowdPropKind;
  umbrella: THREE.Group;
  umbrellaOpen: number;
  blinkTimer: number;
  blinkPhase: number; // 0 = open, >0 = blinking
  headYawCurrent: number;
  headPitchCurrent: number;
  reactionCooldown: number;
  baseX: number;
  baseZ: number;
}

export interface CharacterLifeStepInput {
  dt: number;
  elapsed: number;
  playerX: number;
  playerY: number;
  playerZ: number;
  playerSpeedMs: number;
  isRaining: boolean;
  sirenNearby: boolean;
  stadiumGoalTeam: 'malawi' | 'argentina' | null;
  stadiumCenterX: number;
  stadiumCenterZ: number;
  getPos: (index: number) => { x: number; y: number; z: number; heading: number; visible: boolean };
}

function hashSeed(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Builds a colourful woven Malawi market basket with fruit/maize for carrying on the head. */
function buildMarketBasket(seed: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ped-market-basket';

  const strawMat = new THREE.MeshStandardMaterial({
    color: seed > 0.5 ? 0xc89a56 : 0xb88444,
    roughness: 0.92,
    metalness: 0.0,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: seed > 0.66 ? 0x16a34a : seed > 0.33 ? 0xdc2626 : 0x2563eb,
    roughness: 0.78,
    metalness: 0.0,
  });

  // Head-wrap cushion ring (nkata)
  const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.018, 6, 12), rimMat);
  cushion.rotation.x = Math.PI / 2;
  cushion.position.y = 0.0;
  g.add(cushion);

  // Flared woven bowl
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.11, 0.11, 12), strawMat);
  bowl.position.y = 0.068;
  g.add(bowl);

  // Woven accent band
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.012, 6, 12), rimMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.105;
  g.add(band);

  // Produce inside (mangoes / tomatoes / oranges / greens)
  const produceColors = [0xf59e0b, 0xef4444, 0x65a30d, 0xeab308, 0x84cc16];
  const produceGeo = new THREE.SphereGeometry(0.042, 7, 6);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + seed * 3;
    const r = i === 0 ? 0 : 0.078;
    const pMat = new THREE.MeshStandardMaterial({
      color: produceColors[(i + Math.floor(seed * 5)) % produceColors.length],
      roughness: 0.58,
      metalness: 0.0,
    });
    const item = new THREE.Mesh(produceGeo, pMat);
    item.position.set(Math.cos(a) * r, i === 0 ? 0.145 : 0.128, Math.sin(a) * r);
    item.scale.set(1.05, 0.85, 1.0);
    g.add(item);
  }
  return g;
}

/** Builds a structured executive briefcase for Capital Centre commuters. */
function buildBriefcase(seed: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ped-briefcase';
  const leatherMat = new THREE.MeshStandardMaterial({
    color: seed > 0.5 ? 0x2b1d14 : 0x1e293b,
    roughness: 0.48,
    metalness: 0.12,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a537,
    roughness: 0.28,
    metalness: 0.85,
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.36), leatherMat);
  body.position.y = -0.14;
  g.add(body);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.008, 5, 10, Math.PI), leatherMat);
  handle.position.y = -0.005;
  handle.rotation.y = Math.PI / 2;
  g.add(handle);
  const claspA = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.025, 0.025), brassMat);
  claspA.position.set(0, -0.03, -0.09);
  const claspB = claspA.clone();
  claspB.position.z = 0.09;
  g.add(claspA, claspB);
  return g;
}

/** Builds a compact glowing smartphone held naturally in hand. */
function buildSmartphone(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ped-smartphone';
  const caseMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.6 });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.75,
    roughness: 0.1,
    metalness: 0.1,
  });
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.125), caseMat);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.004, 0.11), screenMat);
  screen.position.y = 0.006;
  g.add(shell, screen);
  return g;
}

/** Builds a deployable colourful umbrella mounted to the right hand pivot. */
function buildUmbrella(seed: number): THREE.Group {
  const g = new THREE.Group();
  g.name = 'ped-umbrella';
  const palette = [0xdc2626, 0x0284c7, 0x16a34a, 0xca8a04, 0x7c3aed, 0x1e293b];
  const canopyMat = new THREE.MeshStandardMaterial({
    color: palette[Math.floor(seed * palette.length) % palette.length],
    roughness: 0.65,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0x374151,
    roughness: 0.35,
    metalness: 0.78,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.88, 6), shaftMat);
  shaft.position.y = 0.44;
  g.add(shaft);

  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.18, 8, 1, true), canopyMat);
  canopy.position.y = 0.82;
  g.add(canopy);

  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.014, 0.08, 6), shaftMat);
  tip.position.y = 0.93;
  g.add(tip);

  g.scale.set(0.001, 0.001, 0.001);
  g.visible = false;
  return g;
}

/**
 * Pure helper computing blink lid scale (0 = open, 1 = closed) from blink phase.
 */
export function computeBlinkClosure(blinkPhase: number): number {
  if (blinkPhase <= 0) return 0;
  // Quick smooth close-then-open over 0.18s
  const t = Math.min(1, blinkPhase / 0.18);
  return Math.sin(t * Math.PI);
}

/**
 * Pure helper choosing an authentic crowd prop based on district coordinates & deterministic seed.
 */
export function chooseCrowdPropKind(x: number, z: number, seed: number): CrowdPropKind {
  // Capital Centre business core -> more briefcases & phones
  const inCapitalCore = Math.abs(x) < 95 && z > 200 && z < 380;
  if (inCapitalCore) {
    if (seed < 0.24) return 'briefcase';
    if (seed < 0.44) return 'phone';
    if (seed < 0.56) return 'basket';
    return 'none';
  }
  // Old Town / Markets / Eastbank -> more vibrant market baskets
  if (seed < 0.34) return 'basket';
  if (seed < 0.46) return 'phone';
  if (seed < 0.54) return 'briefcase';
  return 'none';
}

export class CharacterLifeController {
  private entries: CharacterLifeEntry[] = [];
  private disposed = false;

  public registerRig(rig: PlayerCharacterRig, index: number, x: number, z: number): CharacterLifeEntry {
    const seed = hashSeed(index + 1);
    const propKind = chooseCrowdPropKind(x, z, seed);

    if (propKind === 'basket' && rig.headGroup) {
      const basket = buildMarketBasket(seed);
      // Seated cleanly atop the cranium/headwrap pivot
      basket.position.set(0, 0.155, 0.005);
      rig.headGroup.add(basket);
    } else if (propKind === 'briefcase' && rig.armRPivot) {
      const briefcase = buildBriefcase(seed);
      briefcase.position.set(0.02, -0.50, -0.02);
      rig.armRPivot.add(briefcase);
    } else if (propKind === 'phone' && rig.armLPivot) {
      const phone = buildSmartphone();
      phone.position.set(0.0, -0.46, -0.10);
      phone.rotation.x = -0.35;
      rig.armLPivot.add(phone);
    }

    const umbrella = buildUmbrella(hashSeed(index + 77));
    // Mount to right hand / forearm so it lifts above head while walking in rain
    if (rig.armRPivot) {
      umbrella.position.set(0.02, -0.32, -0.06);
      umbrella.rotation.x = 0.08;
      rig.armRPivot.add(umbrella);
    }

    const entry: CharacterLifeEntry = {
      rig,
      seed,
      propKind,
      umbrella,
      umbrellaOpen: 0,
      blinkTimer: 1.5 + seed * 4.5,
      blinkPhase: 0,
      headYawCurrent: 0,
      headPitchCurrent: 0,
      reactionCooldown: 0,
      baseX: x,
      baseZ: z,
    };
    this.entries.push(entry);
    return entry;
  }

  public getCount(): number {
    return this.entries.length;
  }

  public update(input: CharacterLifeStepInput): void {
    if (this.disposed || this.entries.length === 0) return;
    const dt = Math.min(0.1, Math.max(0, input.dt));
    const rainTarget = input.isRaining ? 1 : 0;
    const dampK = 1 - Math.exp(-5.0 * dt);
    const headDampK = 1 - Math.exp(-4.2 * dt);

    for (let i = 0; i < this.entries.length; i++) {
      const entry = this.entries[i];
      const pos = input.getPos(i);
      if (!pos.visible) continue;

      const dx = input.playerX - pos.x;
      const dz = input.playerZ - pos.z;
      const distSq = dx * dx + dz * dz;

      // Umbrella unfurl/fold damping
      if (Math.abs(entry.umbrellaOpen - rainTarget) > 0.005) {
        entry.umbrellaOpen += (rainTarget - entry.umbrellaOpen) * dampK;
        if (entry.umbrellaOpen < 0.02) {
          entry.umbrellaOpen = 0;
          entry.umbrella.visible = false;
        } else {
          entry.umbrella.visible = true;
          const s = THREE.MathUtils.clamp(entry.umbrellaOpen, 0.001, 1);
          entry.umbrella.scale.set(s, s, s);
        }
      }

      // Skip detailed facial/head tracking beyond 75m for performance
      if (distSq > 75 * 75) continue;

      // Natural blinking via eyelidL/eyelidR vertical scale
      entry.blinkTimer -= dt;
      if (entry.blinkTimer <= 0 && entry.blinkPhase <= 0) {
        entry.blinkPhase = 0.001;
        entry.blinkTimer = 2.4 + hashSeed(i + input.elapsed * 0.37) * 4.2;
      }
      if (entry.blinkPhase > 0) {
        entry.blinkPhase += dt;
        if (entry.blinkPhase >= 0.18) {
          entry.blinkPhase = 0;
        }
      }
      const blink = computeBlinkClosure(entry.blinkPhase);
      const expr = entry.rig.expressionMeshes;
      if (expr?.eyelidL) {
        expr.eyelidL.scale.y = 0.14 + blink * 0.95;
      }
      if (expr?.eyelidR) {
        expr.eyelidR.scale.y = 0.14 + blink * 0.95;
      }

      // Reactive facial expressions (flinch on near-miss, alert on siren, cheer on Scorchers goal)
      if (entry.reactionCooldown > 0) entry.reactionCooldown -= dt;
      const dist = Math.sqrt(distSq);
      const nearStadium =
        Math.hypot(pos.x - input.stadiumCenterX, pos.z - input.stadiumCenterZ) < 130;

      if (input.stadiumGoalTeam && nearStadium) {
        setCharacterExpression(entry.rig, 'smile');
      } else if (dist < 10.5 && input.playerSpeedMs > 11) {
        setCharacterExpression(entry.rig, 'alert');
        entry.reactionCooldown = 1.6;
      } else if (input.sirenNearby && dist < 34) {
        setCharacterExpression(entry.rig, 'alert');
      } else if (entry.reactionCooldown <= 0) {
        setCharacterExpression(entry.rig, 'neutral');
      }

      // Smooth head-tracking toward passing player vehicle/character within 26m
      let targetYaw = 0;
      let targetPitch = 0;
      if (dist < 26 && dist > 1.2) {
        const angleToPlayer = Math.atan2(-dx, -dz);
        let rel = angleToPlayer - pos.heading;
        while (rel > Math.PI) rel -= Math.PI * 2;
        while (rel < -Math.PI) rel += Math.PI * 2;
        if (Math.abs(rel) < 1.25) {
          targetYaw = THREE.MathUtils.clamp(rel * 0.55, -0.58, 0.58);
          targetPitch = THREE.MathUtils.clamp((input.playerY - pos.y) * 0.03, -0.18, 0.18);
        }
      }
      entry.headYawCurrent += (targetYaw - entry.headYawCurrent) * headDampK;
      entry.headPitchCurrent += (targetPitch - entry.headPitchCurrent) * headDampK;
      if (entry.rig.headGroup) {
        entry.rig.headGroup.rotation.y = entry.headYawCurrent;
        entry.rig.headGroup.rotation.x = entry.headPitchCurrent;
      }
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.entries = [];
  }
}
