import * as THREE from 'three';
import { groundHeightAt } from './worldData';
import { REGIONAL_ROAD_SEGMENTS } from './regionalRoadNetwork';
import { stepRuralAmbientActor, type RuralAmbientActorState, type RuralAmbientActorStep, type RuralVehicleThreat } from './regionalPedestrianLife';
import type { RegionalSettlementSpec } from './regionalWorld';
import {
  buildSculptedQuadrupedTorso,
  buildTaperedHornGeometry,
  getOrganicCoatTexture,
} from './organicCoatTextures';

export interface RegionalAmbientRoute {
  from: { x: number; z: number };
  to: { x: number; z: number };
  width: number;
  roadClass: string;
  distanceToSettlement: number;
}

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

export interface RuralCattlePose {
  gait: number; oppositeGait: number; bodyBob: number; bodyRoll: number;
  neckPitch: number; headPitch: number; headLook: number; earFlick: number; jawChew: number; tailSwish: number; hoofLift: number; hockFlex: number;
}

/** Four-beat cattle gait with bounded hoof clearance and distinct alert/flight posture. */
export function calculateRuralCattlePose(phase: number, gaitPhase: number, speedScale: number, behaviour: 'walking' | 'grazing' | 'alert' | 'fleeing' | 'recovering'): RuralCattlePose {
  const speed = clamp01(speedScale);
  const stride = gaitPhase * 3.4;
  const gait = Math.sin(stride) * speed;
  const alert = behaviour === 'alert';
  const fleeing = behaviour === 'fleeing';
  const grazing = behaviour === 'grazing';
  const chew = grazing ? Math.max(0, Math.sin(phase * 5.2)) : 0;
  return {
    gait,
    oppositeGait: -gait,
    bodyBob: Math.abs(Math.sin(stride * 2)) * speed * (fleeing ? 0.045 : 0.022) + (grazing ? Math.sin(phase * 2.2) * 0.008 : 0),
    bodyRoll: Math.sin(stride) * speed * 0.018,
    neckPitch: alert ? -0.2 : fleeing ? 0.16 : grazing ? 0.34 + Math.sin(phase * 2.1) * 0.035 : behaviour === 'recovering' ? -0.04 : -0.1 + Math.sin(phase * 0.7) * 0.055,
    headPitch: alert ? -0.14 : fleeing ? 0.1 : grazing ? 0.12 + chew * 0.08 : Math.sin(phase * 1.4) * 0.035,
    headLook: alert ? Math.sin(phase * 1.8) * 0.13 : grazing ? Math.sin(phase * 0.9) * 0.09 : Math.sin(phase * 0.65) * 0.055,
    earFlick: alert ? 0.22 + Math.max(0, Math.sin(phase * 7.5)) * 0.18 : Math.pow(Math.max(0, Math.sin(phase * 1.9 + 0.7)), 10) * 0.32,
    jawChew: chew * 0.12,
    tailSwish: Math.sin(phase * (fleeing ? 6.5 : 3.1)) * (alert ? 0.08 : fleeing ? 0.28 : 0.2),
    hoofLift: speed * (fleeing ? 0.16 : 0.09),
    hockFlex: speed * (fleeing ? 0.34 : 0.2),
  };
}

export interface RuralDogPose {
  gait: number; oppositeGait: number; bodyBob: number; headPitch: number;
  headLook: number; tailWag: number; earAlert: number; jawOpen: number; pawLift: number;
}

/** Species-specific dog posture separates a relaxed village trot from alarm and flight. */
export function calculateRuralDogPose(phase: number, gaitPhase: number, speedScale: number, behaviour: 'walking' | 'alert' | 'fleeing' | 'recovering'): RuralDogPose {
  const speed = clamp01(speedScale);
  const stride = gaitPhase * 3.4;
  const gait = Math.sin(stride) * speed;
  const alert = behaviour === 'alert';
  const fleeing = behaviour === 'fleeing';
  return {
    gait, oppositeGait: -gait,
    bodyBob: Math.abs(Math.sin(stride * 2)) * speed * 0.035,
    headPitch: alert ? -0.2 : fleeing ? 0.12 : behaviour === 'recovering' ? -0.05 : Math.sin(phase * 0.8) * 0.07,
    headLook: Math.sin(phase * 0.55) * 0.16,
    tailWag: Math.sin(phase * 5.5) * (alert ? 0.1 : fleeing ? 0.18 : behaviour === 'recovering' ? 0.22 : 0.5),
    earAlert: alert ? 0.12 : fleeing ? -0.08 : 0,
    jawOpen: alert && Math.sin(phase * 11) > 0.15 ? 0.34 : 0,
    pawLift: Math.max(0, Math.sin(stride)) * speed * 0.075,
  };
}

export interface RuralChickenPose {
  peck: number; neckPitch: number; headLook: number; bodyBob: number;
  legStride: number; scratch: number; scratchSide: number; dustBath: number; dustBathKick: number; wingFlap: number;
}

/** Chickens alternate pecking, ground-scratching and brief head-up scans; alarm states interrupt foraging. */
export function calculateRuralChickenPose(phase: number, gaitPhase: number, speedScale: number, behaviour: 'walking' | 'alert' | 'fleeing' | 'recovering'): RuralChickenPose {
  const speed = clamp01(speedScale);
  const fleeing = behaviour === 'fleeing';
  const alert = behaviour === 'alert';
  const cycle = ((phase % 8.4) + 8.4) % 8.4;
  const scratching = behaviour === 'walking' && speed < 0.18 && cycle >= 4.8 && cycle <= 6.2;
  const scratchEnvelope = scratching ? Math.sin(((cycle - 4.8) / 1.4) * Math.PI) : 0;
  const dustBathing = behaviour === 'walking' && speed < 0.18 && cycle >= 6.5 && cycle <= 8.1;
  const dustBathEnvelope = dustBathing ? Math.sin(((cycle - 6.5) / 1.6) * Math.PI) : 0;
  const peckWindow = behaviour === 'walking' && !scratching && !dustBathing && cycle < 4.5;
  const peck = peckWindow ? Math.max(0, Math.sin(phase * 1.7)) * 0.55 : 0;
  return {
    peck,
    neckPitch: alert ? -0.32 : fleeing ? 0.18 : behaviour === 'recovering' ? -0.08 : scratching ? 0.08 : peck,
    headLook: alert ? 0 : scratching ? Math.sin(phase * 2.2) * 0.06 : Math.sin(phase * 0.55) * 0.18,
    bodyBob: Math.abs(Math.sin(gaitPhase * 6.8)) * speed * 0.025 + dustBathEnvelope * 0.012,
    legStride: Math.sin(gaitPhase * 6.8) * speed * 0.42,
    scratch: scratchEnvelope * (0.55 + 0.45 * Math.abs(Math.sin(phase * 17))),
    scratchSide: Math.sin(phase * 17) >= 0 ? 1 : -1,
    dustBath: dustBathEnvelope,
    dustBathKick: dustBathEnvelope * Math.max(0, Math.sin(phase * 13)) * 0.9,
    wingFlap: fleeing ? 0.3 + Math.sin(phase * 24) * 0.16 : alert ? 0.12 : dustBathing ? Math.sin(phase * 13) * 0.22 : scratching ? Math.sin(phase * 17) * 0.035 : Math.sin(phase * 2) * 0.025,
  };
}

export interface RuralIdlePose {
  headDip: number;
  headLook: number;
  jawOpen: number;
  tailWag: number;
  bodyBob: number;
  traderGesture: number;
}

/** Procedural idle actions distinguish grazing livestock from resting traders. */
export function calculateRuralIdlePose(phase: number, kind: 'trader' | 'livestock', behaviour: RuralAmbientActorStep['behaviour']): RuralIdlePose {
  const paused = behaviour === 'grazing';
  const grazing = paused && kind === 'livestock';
  return {
    headDip: grazing ? -0.38 + Math.sin(phase * 2.1) * 0.035 : Math.sin(phase * 0.63) * 0.035,
    headLook: kind === 'trader' ? Math.sin(phase * 0.57) * 0.16 : 0,
    jawOpen: grazing ? Math.max(0, Math.sin(phase * 5.2)) * 0.13 : 0,
    tailWag: kind === 'livestock' ? Math.sin(phase * (grazing ? 4.2 : 6.4)) * (grazing ? 0.12 : 0.24) : 0,
    bodyBob: Math.sin(phase * 2.2) * (paused ? 0.008 : 0.018),
    traderGesture: kind === 'trader' && paused ? Math.sin(phase * 2.8) * 0.17 : 0,
  };
}

export interface RuralLimbPose { kneeFlex: number; oppositeKneeFlex: number; elbowFlex: number; hoofFlex: number; }

/** Secondary flex for articulated lower limbs. */
export function calculateRuralLimbPose(phase: number, speedScale: number, impactBrace: number): RuralLimbPose {
  const gait = Math.sin(phase * 3.4) * clamp01(speedScale);
  const lift = Math.max(0, Math.cos(phase * 3.4));
  return {
    kneeFlex: 0.12 + lift * 0.34 * clamp01(speedScale) + clamp01(impactBrace) * 0.16,
    oppositeKneeFlex: 0.12 + Math.max(0, -Math.cos(phase * 3.4)) * 0.34 * clamp01(speedScale) + clamp01(impactBrace) * 0.16,
    elbowFlex: 0.18 + Math.abs(gait) * 0.2 + clamp01(impactBrace) * 0.12,
    hoofFlex: Math.sin(phase * 3.4 + Math.PI / 3) * 0.12 * clamp01(speedScale),
  };
}

export interface RuralHoofPose {
  leadingFlex: number;
  trailingFlex: number;
  leadingLift: number;
  trailingLift: number;
  leadingPlanted: boolean;
  trailingPlanted: boolean;
}

/** Keeps the supporting diagonal pair visually planted while the opposite pair swings. */
export function calculateRuralHoofPose(phase: number, speedScale: number, impactBrace: number): RuralHoofPose {
  const stridePhase = phase * 3.4;
  const speed = clamp01(speedScale);
  const brace = clamp01(impactBrace);
  const poseFor = (offset: number) => {
    const wave = Math.sin(stridePhase + offset);
    const swing = clamp01((wave - 0.05) / 0.25);
    const planted = swing < 0.05;
    const hipPitch = wave * speed * 0.58 * 0.58;
    const lowerLegPitch = Math.max(0, Math.cos(stridePhase + offset)) * 0.34 * speed * 0.45;
    const stanceCompensation = planted ? -(hipPitch + lowerLegPitch) : 0;
    const toeOff = -swing * 0.10 * speed;
    return {
      flex: Math.max(-0.22, Math.min(0.22, stanceCompensation + toeOff + brace * 0.035)),
      lift: swing * 0.028 * speed,
      planted,
    };
  };
  const leading = poseFor(0);
  const trailing = poseFor(Math.PI);
  return {
    leadingFlex: leading.flex,
    trailingFlex: trailing.flex,
    leadingLift: leading.lift,
    trailingLift: trailing.lift,
    leadingPlanted: leading.planted,
    trailingPlanted: trailing.planted,
  };
}

export interface RuralArticulatedPose {
  gait: number;
  oppositeGait: number;
  armSwing: number;
  bodyLean: number;
  headLift: number;
  impactBrace: number;
  footLift: number;
  oppositeFootLift: number;
  bodyRoll: number;
  bodyPitch: number;
  headCounter: number;
  weightShift: number;
  kneeFlex: number;
  oppositeKneeFlex: number;
  elbowFlex: number;
}

/** Deterministic joint pose shared by rural human and livestock rigs. */
export function calculateRuralArticulatedPose(
  phase: number,
  speedScale: number,
  impactSpeed: number,
  startled: boolean,
): RuralArticulatedPose {
  const stridePhase = phase * 3.4;
  const stride = clamp01(speedScale);
  const gait = Math.sin(stridePhase) * stride;
  const footLift = Math.max(0, Math.sin(stridePhase)) * stride * 0.22;
  const oppositeFootLift = Math.max(0, Math.sin(stridePhase + Math.PI)) * stride * 0.22;
  const impactBrace = clamp01(impactSpeed / 4.8);
  return {
    gait,
    oppositeGait: -gait,
    armSwing: -gait * 0.72,
    bodyLean: (startled ? -0.16 : 0) * impactBrace,
    headLift: (startled ? -0.14 : 0) * impactBrace,
    impactBrace,
    footLift,
    oppositeFootLift,
    // Subtle counter-rotation and lateral loading make the torso follow the support leg.
    bodyRoll: gait * 0.055,
    bodyPitch: Math.cos(stridePhase) * stride * 0.035,
    headCounter: -gait * 0.18,
    weightShift: Math.cos(stridePhase) * stride * 0.035,
    kneeFlex: Math.max(0, Math.sin(stridePhase + 0.45)) * stride * 0.48,
    oppositeKneeFlex: Math.max(0, Math.sin(stridePhase + Math.PI + 0.45)) * stride * 0.48,
    elbowFlex: 0.12 + Math.max(0, Math.sin(stridePhase + 0.6)) * stride * 0.22,
  };
}


/** Find the closest authored regional highway or rural road for ambient traffic. */
export function findRegionalAmbientRoute(spec: RegionalSettlementSpec): RegionalAmbientRoute | null {
  let best: RegionalAmbientRoute | null = null;
  for (const segment of REGIONAL_ROAD_SEGMENTS) {
    if (!segment.start || !segment.end) continue;
    const dx = segment.end.x - segment.start.x;
    const dz = segment.end.z - segment.start.z;
    const lengthSq = dx * dx + dz * dz || 1;
    const t = clamp01(((spec.x - segment.start.x) * dx + (spec.z - segment.start.z) * dz) / lengthSq);
    const distanceToSettlement = Math.hypot(spec.x - (segment.start.x + dx * t), spec.z - (segment.start.z + dz * t));
    if (!best || distanceToSettlement < best.distanceToSettlement) {
      best = {
        from: { x: segment.start.x, z: segment.start.z },
        to: { x: segment.end.x, z: segment.end.z },
        width: segment.width,
        roadClass: segment.roadClass,
        distanceToSettlement,
      };
    }
  }
  return best && best.distanceToSettlement <= 155 ? best : null;
}

function attachAmbientMotion(
  _mesh: THREE.Object3D,
  actor: RuralAmbientActorState,
  actors: RuralAmbientActorState[],
  place: (result: RuralAmbientActorStep) => void,
  parent: THREE.Group,
): void {
  const updaters = (parent.userData.ruralAmbientUpdaters ??= []) as Array<(dt: number) => void>;
  updaters.push((dt: number) => {
    const threats = (parent.userData.ruralVehicleThreats ?? []) as RuralVehicleThreat[];
    actor.previousX = actor.x;
    actor.previousZ = actor.z;
    const result = stepRuralAmbientActor(actor, dt, actors, threats);
    place(result);
  });
}

export function stepRegionalAmbientGroup(parent: THREE.Group, dt: number): void {
  const updaters = parent.userData.ruralAmbientUpdaters as Array<(dt: number) => void> | undefined;
  if (!updaters) return;
  for (let i = 0; i < updaters.length; i++) {
    updaters[i](dt);
  }
}


function addWalkingTrader(
  parent: THREE.Group,
  x: number,
  z: number,
  phase: number,
  shirtColour: number,
  actors: RuralAmbientActorState[],
): void {
  const actor = new THREE.Group();
  const isWoman = Math.round(phase * 10) % 2 === 1;
  const fabricTex = getOrganicCoatTexture('fabricWeave');
  const chitenjeTex = getOrganicCoatTexture('chitenje');
  const shirt = new THREE.MeshStandardMaterial({
    color: shirtColour,
    map: isWoman ? chitenjeTex ?? fabricTex : fabricTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const trousers = new THREE.MeshStandardMaterial({
    color: isWoman ? 0x223836 : 0x31373a,
    map: isWoman ? chitenjeTex ?? fabricTex : fabricTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const skinTones = [0x4a2c1d, 0x5d3926, 0x6e432c, 0x774a32];
  const skinHex = skinTones[Math.abs(Math.round(phase * 7 + x)) % skinTones.length];
  const skin = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.62, metalness: 0.01 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 0.92, metalness: 0.0 });
  const wrapMat = new THREE.MeshStandardMaterial({
    color: shirtColour,
    map: chitenjeTex,
    roughness: 0.8,
  });
  const beltMat = new THREE.MeshStandardMaterial({ color: 0x261a12, roughness: 0.42, metalness: 0.08 });
  const buckleMat = new THREE.MeshStandardMaterial({ color: 0xc29b48, roughness: 0.3, metalness: 0.82 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xebe6dd, roughness: 0.18 });
  const eyeDarkMat = new THREE.MeshStandardMaterial({ color: 0x120d0a, roughness: 0.1 });
  const lipMat = new THREE.MeshStandardMaterial({ color: 0x6b3b31, roughness: 0.58 });
  const shoesMat = new THREE.MeshStandardMaterial({ color: 0x211b17, roughness: 0.38, metalness: 0.08 });

  // Sculpted anatomical torso (pelvis -> waist -> ribcage -> shoulders)
  const torso = new THREE.Group();
  torso.position.y = 1.08;
  const torsoProfile = [
    new THREE.Vector2(0.001, -0.34),
    new THREE.Vector2(isWoman ? 0.175 : 0.155, -0.31),
    new THREE.Vector2(isWoman ? 0.188 : 0.165, -0.22),
    new THREE.Vector2(isWoman ? 0.145 : 0.152, -0.05),
    new THREE.Vector2(isWoman ? 0.172 : 0.196, 0.16),
    new THREE.Vector2(isWoman ? 0.185 : 0.215, 0.28),
    new THREE.Vector2(0.115, 0.35),
    new THREE.Vector2(0.001, 0.36),
  ];
  const torsoMesh = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 16), shirt);
  torsoMesh.scale.set(1.06, 1.0, 0.72);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Shirt collar / neckline & shoulder yoke
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.105, 0.065, 14), shirt);
  collar.position.set(0, 0.35, 0);
  torso.add(collar);
  const shoulderCap = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, isWoman ? 0.24 : 0.29, 5, 10), shirt);
  shoulderCap.rotation.z = Math.PI / 2;
  shoulderCap.scale.set(1, 1, 0.84);
  shoulderCap.position.set(0, 0.28, 0);
  torso.add(shoulderCap);

  // Belt & brass buckle (or chitenje waist sash for women)
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(isWoman ? 0.172 : 0.168, isWoman ? 0.182 : 0.168, isWoman ? 0.095 : 0.045, 16), isWoman ? wrapMat : beltMat);
  belt.scale.set(1.04, 1, 0.75);
  belt.position.set(0, -0.19, 0);
  torso.add(belt);
  if (!isWoman) {
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.022), buckleMat);
    buckle.position.set(0, -0.19, -0.128);
    torso.add(buckle);
  } else {
    const skirt = new THREE.Mesh(new THREE.LatheGeometry([
      new THREE.Vector2(0.001, -0.26),
      new THREE.Vector2(0.225, -0.24),
      new THREE.Vector2(0.205, 0.0),
      new THREE.Vector2(0.18, 0.2),
      new THREE.Vector2(0.001, 0.22),
    ], 16), trousers);
    skirt.scale.set(1.04, 1, 0.82);
    skirt.position.set(0, -0.37, 0);
    skirt.castShadow = true;
    torso.add(skirt);
  }
  actor.add(torso);

  // Sculpted neck + adult-proportioned head with facial anatomy & hair/headwrap
  const head = new THREE.Group();
  head.position.set(0, 1.46, -0.01);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.12, 12), skin);
  neck.position.y = 0.02;
  head.add(neck);
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.118, 14, 12), skin);
  cranium.scale.set(0.88, 1.06, 0.96);
  cranium.position.y = 0.155;
  cranium.castShadow = true;
  head.add(cranium);
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), skin);
  jaw.scale.set(0.86, 0.72, 0.9);
  jaw.position.set(0, 0.095, -0.022);
  head.add(jaw);
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.028, 4, 6), skin);
  nose.position.set(0, 0.145, -0.112);
  nose.rotation.x = -0.22;
  head.add(nose);
  const mouth = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.032, 3, 6), lipMat);
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, 0.096, -0.098);
  head.add(mouth);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), skin);
    ear.scale.set(0.48, 0.96, 0.75);
    ear.position.set(side * 0.102, 0.15, 0.006);
    head.add(ear);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.005, 0.026, 3, 6), hairMat);
    brow.rotation.z = Math.PI / 2;
    brow.position.set(side * 0.038, 0.184, -0.099);
    head.add(brow);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 8), eyeWhiteMat);
    sclera.scale.set(1.1, 0.65, 0.45);
    sclera.position.set(side * 0.038, 0.165, -0.098);
    head.add(sclera);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.007, 8, 8), eyeDarkMat);
    pupil.scale.set(0.95, 0.9, 0.5);
    pupil.position.set(side * 0.038, 0.165, -0.104);
    head.add(pupil);
  }
  if (isWoman) {
    const wrapCrown = new THREE.Mesh(new THREE.SphereGeometry(0.124, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.64), wrapMat);
    wrapCrown.scale.set(0.92, 1.04, 1.0);
    wrapCrown.position.set(0, 0.17, 0.008);
    head.add(wrapCrown);
    const wrapKnot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), wrapMat);
    wrapKnot.scale.set(1.1, 0.75, 0.9);
    wrapKnot.position.set(0.045, 0.285, -0.035);
    head.add(wrapKnot);
  } else {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.121, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
    hairCap.scale.set(0.9, 1.03, 0.98);
    hairCap.position.set(0, 0.165, 0.008);
    head.add(hairCap);
  }
  actor.add(head);

  // Articulated sculpted legs & arms
  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, 0.76, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.088, 0.36, 10), trousers);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), trousers);
    kneeCap.position.y = -0.37;
    hip.add(kneeCap);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.07, 0.32, 10), isWoman ? skin : trousers);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);
    const shoeUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.13, 5, 8), shoesMat);
    shoeUpper.rotation.x = Math.PI / 2;
    shoeUpper.scale.set(1.0, 1.0, 0.72);
    shoeUpper.position.set(0, -0.34, -0.055);
    knee.add(shoeUpper);
    hip.add(knee);
    actor.add(hip);
    legs.push(hip);
    knees.push(knee);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * (isWoman ? 0.215 : 0.245), 1.36, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.17, 10), shirt);
    sleeve.position.y = -0.08;
    shoulder.add(sleeve);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.24, 10), skin);
    upperArm.position.y = -0.18;
    upperArm.castShadow = true;
    shoulder.add(upperArm);
    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skin);
    elbowJoint.position.y = -0.29;
    shoulder.add(elbowJoint);
    const elbow = new THREE.Group();
    elbow.position.y = -0.30;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.047, 0.26, 10), skin);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 8), skin);
    hand.scale.set(0.75, 1.15, 0.6);
    hand.position.set(0, -0.28, -0.006);
    elbow.add(hand);
    shoulder.add(elbow);
    actor.add(shoulder);
    arms.push(shoulder);
    elbows.push(elbow);
  }

  const state: RuralAmbientActorState = {
    kind: 'trader', x, z, anchorX: x, anchorZ: z, radiusX: 3.5, radiusZ: 2.5,
    heading: 0, phase, speed: 0.72, turnRate: 2.4,
  };
  actors.push(state);
  attachAmbientMotion(torso, state, actors, (result) => {
    actor.position.set(result.x, groundHeightAt(result.x, result.z), result.z);
    actor.rotation.y = result.heading;
    const pose = calculateRuralArticulatedPose(result.gaitPhase, result.speedScale, result.impactSpeed, result.behaviour === 'startled');
    const idle = calculateRuralIdlePose(state.phase, 'trader', result.behaviour);
    actor.position.y = groundHeightAt(result.x, result.z) + idle.bodyBob;
    torso.rotation.z = pose.bodyLean + pose.bodyRoll;
    torso.rotation.x = pose.bodyPitch + (result.behaviour === 'startled' ? 0.07 * pose.impactBrace : 0);
    torso.rotation.y = -pose.bodyRoll * 0.35;
    head.rotation.x = pose.headLift + idle.headDip * 0.18 - pose.bodyPitch * 0.45;
    head.rotation.y = idle.headLook;
    head.rotation.z = pose.headCounter + (result.behaviour === 'startled' ? 0.1 * pose.impactBrace : 0);
    legs[0].rotation.x = pose.gait - pose.impactBrace * 0.12;
    legs[1].rotation.x = pose.oppositeGait - pose.impactBrace * 0.12;
    legs[0].position.y = 0.76 + pose.footLift;
    legs[1].position.y = 0.76 + pose.oppositeFootLift;
    legs[0].position.x = -0.105 - pose.weightShift * 0.18;
    legs[1].position.x = 0.105 + pose.weightShift * 0.18;
    knees[0].rotation.x = pose.kneeFlex;
    knees[1].rotation.x = pose.oppositeKneeFlex;
    arms[0].rotation.x = pose.armSwing;
    arms[1].rotation.x = -pose.armSwing;
    elbows[0].rotation.x = pose.elbowFlex + (result.behaviour === 'startled' ? 0.32 * pose.impactBrace : 0);
    elbows[1].rotation.x = pose.elbowFlex + (result.behaviour === 'startled' ? 0.32 * pose.impactBrace : 0);
    arms[0].rotation.z = result.behaviour === 'startled' ? -0.24 * pose.impactBrace : idle.traderGesture;
    arms[1].rotation.z = result.behaviour === 'startled' ? 0.24 * pose.impactBrace : -idle.traderGesture;
  }, parent);
  parent.add(actor);
}

function addGoat(
  parent: THREE.Group,
  x: number,
  z: number,
  phase: number,
  actors: RuralAmbientActorState[],
): void {
  const goat = new THREE.Group();
  const isLight = Math.round(phase) % 2 === 1;
  const furRough = getOrganicCoatTexture('furRoughness');
  const coat = new THREE.MeshStandardMaterial({
    color: isLight ? 0xe6dcc8 : 0x9b8e7b,
    map: getOrganicCoatTexture(isLight ? 'goatCream' : 'goatBrown'),
    roughnessMap: furRough,
    roughness: 0.9,
    metalness: 0.01,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b3229, roughness: 0.65, metalness: 0.04 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0x382f25, roughness: 0.36, metalness: 0.1 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1d1916, roughness: 0.42, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x17120c, roughness: 0.08, metalness: 0.15 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x261f1b, roughness: 0.32, metalness: 0.05 });

  // Sculpted goat torso (chest -> barrel belly -> arched croup/rump)
  const bodyGeo = buildSculptedQuadrupedTorso([
    { z: -0.58, rx: 0.02, ryTop: 0.02, ryBottom: 0.02, yOffset: 0.02 },
    { z: -0.44, rx: 0.21, ryTop: 0.24, ryBottom: 0.24, yOffset: 0.02 },
    { z: -0.22, rx: 0.25, ryTop: 0.27, ryBottom: 0.30, yOffset: 0.0 },
    { z: 0.08, rx: 0.26, ryTop: 0.25, ryBottom: 0.31, yOffset: 0.0 },
    { z: 0.38, rx: 0.23, ryTop: 0.26, ryBottom: 0.22, yOffset: 0.02 },
    { z: 0.56, rx: 0.14, ryTop: 0.18, ryBottom: 0.14, yOffset: 0.04 },
    { z: 0.62, rx: 0.02, ryTop: 0.02, ryBottom: 0.02, yOffset: 0.04 },
  ], 14);
  const body = new THREE.Mesh(bodyGeo, coat);
  body.position.y = 0.72;
  body.castShadow = true;
  goat.add(body);

  // Articulated neck + sculpted skull + muzzle + beard + curved swept horns
  const neck = new THREE.Group();
  neck.position.set(0, 0.84, -0.44);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.165, 0.42, 10), coat);
  neckMesh.position.set(0, 0.1, -0.1);
  neckMesh.rotation.x = 0.52;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 12, 10), coat);
  head.scale.set(0.84, 0.88, 1.18);
  head.position.set(0, 0.24, -0.25);
  head.castShadow = true;
  neck.add(head);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.095, 0.22, 10), coat);
  snout.rotation.x = Math.PI / 2 + 0.16;
  snout.position.set(0, 0.19, -0.4);
  neck.add(snout);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), noseMat);
  noseTip.scale.set(1.15, 0.78, 0.72);
  noseTip.position.set(0, 0.175, -0.50);
  neck.add(noseTip);

  const beard = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.14, 7), dark);
  beard.rotation.x = Math.PI - 0.18;
  beard.position.set(0, 0.09, -0.41);
  neck.add(beard);

  const hornBaseGeo = buildTaperedHornGeometry([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.025, 0.12, 0.06),
    new THREE.Vector3(0.075, 0.22, 0.16),
    new THREE.Vector3(0.11, 0.26, 0.26),
  ], 10, 6, 0.036, 0.008);
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
    eye.position.set(side * 0.112, 0.26, -0.32);
    neck.add(eye);

    const horn = new THREE.Mesh(hornBaseGeo, hornMat);
    horn.position.set(side * 0.055, 0.34, -0.2);
    if (side < 0) horn.scale.x = -1;
    neck.add(horn);

    const ear = new THREE.Group();
    ear.position.set(side * 0.115, 0.28, -0.17);
    const earMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.14, 4, 8), coat);
    earMesh.scale.set(0.48, 1.0, 0.85);
    earMesh.rotation.set(0.25, 0, side * 0.65);
    earMesh.position.set(side * 0.06, -0.05, 0.02);
    ear.add(earMesh);
    neck.add(ear);
    ears.push(ear);
  }
  goat.add(neck);

  const jaw = new THREE.Group();
  jaw.position.set(0, 0.135, -0.35);
  const jawMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.11, 4, 6), coat);
  jawMesh.rotation.x = Math.PI / 2;
  jawMesh.scale.set(1.0, 1.0, 0.65);
  jaw.add(jawMesh);
  neck.add(jaw);

  const tail = new THREE.Group();
  tail.position.set(0, 0.82, 0.56);
  const tailMesh = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.24, 7), coat);
  tailMesh.position.set(0, 0.09, 0.06);
  tailMesh.rotation.x = 0.52;
  tail.add(tailMesh);
  goat.add(tail);

  const legs: THREE.Group[] = [];
  const hocks: THREE.Group[] = [];
  const hoofs: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.17, 0.52, fore * 0.34);
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.048, fore > 0 ? 0.092 : 0.072, 0.29, 9), coat);
    upperLeg.position.y = -0.14;
    upperLeg.castShadow = true;
    hip.add(upperLeg);
    const hockJoint = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), dark);
    hockJoint.position.y = -0.28;
    hip.add(hockJoint);
    const hock = new THREE.Group();
    hock.position.y = -0.28;
    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.043, 0.24, 8), dark);
    lowerLeg.position.y = -0.115;
    lowerLeg.castShadow = true;
    hock.add(lowerLeg);
    const hoofJoint = new THREE.Group();
    hoofJoint.position.y = -0.23;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.048, 0.075, 8), hoofMat);
    hoof.position.set(0, -0.03, -0.02);
    hoofJoint.add(hoof);
    hock.add(hoofJoint);
    hip.add(hock);
    goat.add(hip);
    legs.push(hip);
    hocks.push(hock);
    hoofs.push(hoofJoint);
  }

  const state: RuralAmbientActorState = {
    kind: 'livestock', animalSpecies: 'goat', x, z, anchorX: x, anchorZ: z, radiusX: 2.0, radiusZ: 1.6,
    heading: 0, phase, speed: 0.38, turnRate: 1.8,
  };
  actors.push(state);
  attachAmbientMotion(body, state, actors, (result) => {
    goat.position.set(result.x, groundHeightAt(result.x, result.z), result.z);
    goat.rotation.y = result.heading;
    const pose = calculateRuralArticulatedPose(state.phase, result.speedScale, result.impactSpeed, result.behaviour === 'startled');
    const idle = calculateRuralIdlePose(state.phase, 'livestock', result.behaviour);
    goat.position.y = groundHeightAt(result.x, result.z) + idle.bodyBob;
    body.rotation.z = pose.bodyLean + pose.bodyRoll * 0.7;
    body.rotation.x = pose.bodyPitch + (result.behaviour === 'startled' ? 0.08 * pose.impactBrace : 0);
    const animalMode = result.animalBehaviour ?? 'walking';
    neck.rotation.x = animalMode === 'alert' ? -0.16 : animalMode === 'fleeing' ? 0.08 : animalMode === 'recovering' ? -0.05 : result.behaviour === 'startled'
      ? pose.headLift - 0.12 * pose.impactBrace
      : idle.headDip + Math.sin(state.phase * 1.7) * 0.025 - pose.bodyPitch * 0.6;
    for (let i = 0; i < ears.length; i++) {
      const side = i === 0 ? -1 : 1;
      ears[i].rotation.z = animalMode === 'alert' ? side * -0.42 : animalMode === 'fleeing' ? side * 0.2 : Math.sin(state.phase * 1.8 + i) * 0.045;
    }
    neck.rotation.z = pose.headCounter * 0.55 + (result.behaviour === 'startled' ? 0.1 * pose.impactBrace : 0);
    jaw.rotation.x = idle.jawOpen;
    tail.rotation.x = animalMode === 'alert' ? -0.18 : animalMode === 'fleeing' ? 0.42 : animalMode === 'recovering' ? 0.18 : idle.tailWag;
    const strideBoost = animalMode === 'fleeing' ? 1.18 : animalMode === 'recovering' ? 0.68 : 1;
    const stride = pose.gait * 0.58 * strideBoost;
    const counterStride = pose.oppositeGait * 0.58 * strideBoost;
    // Diagonal pairs move together in a natural goat trot; the opposite pair
    // supports the body while the swinging pair clears the ground.
    legs[0].rotation.x = stride;
    legs[3].rotation.x = stride;
    legs[1].rotation.x = counterStride;
    legs[2].rotation.x = counterStride;
    const limbPose = calculateRuralLimbPose(result.gaitPhase, result.speedScale, pose.impactBrace);
    hocks[0].rotation.x = limbPose.kneeFlex * 0.45;
    hocks[3].rotation.x = limbPose.kneeFlex * 0.45;
    hocks[1].rotation.x = limbPose.oppositeKneeFlex * 0.45;
    hocks[2].rotation.x = limbPose.oppositeKneeFlex * 0.45;
    const hoofPose = calculateRuralHoofPose(result.gaitPhase, result.speedScale, pose.impactBrace);
    for (let i = 0; i < hoofs.length; i++) {
      const leadingPair = i === 0 || i === 3;
      hoofs[i].rotation.x = leadingPair ? hoofPose.leadingFlex : hoofPose.trailingFlex;
      hoofs[i].position.y = -0.23 + (leadingPair ? hoofPose.leadingLift : hoofPose.trailingLift);
    }
    legs[0].position.y = 0.52 + pose.footLift * 0.45;
    legs[3].position.y = 0.52 + pose.footLift * 0.45;
    legs[1].position.y = 0.52 + pose.oppositeFootLift * 0.45;
    legs[2].position.y = 0.52 + pose.oppositeFootLift * 0.45;
    if (result.behaviour === 'startled') {
      for (let i = 0; i < legs.length; i++) {
        legs[i].rotation.z = (i % 2 === 0 ? -1 : 1) * 0.08 * pose.impactBrace;
      }
    } else {
      for (const leg of legs) leg.rotation.z = 0;
    }
  }, parent);
  parent.add(goat);
}

 
function addCattle(parent: THREE.Group, x: number, z: number, phase: number, actors: RuralAmbientActorState[]): void {
  const animal = new THREE.Group();
  const isTan = Math.round(phase) % 2 === 0;
  const furRough = getOrganicCoatTexture('furRoughness');
  const coat = new THREE.MeshStandardMaterial({
    color: isTan ? 0xd9c2a2 : 0x9b7049,
    map: getOrganicCoatTexture(isTan ? 'cattleTan' : 'cattleBrown'),
    roughnessMap: furRough,
    roughness: 0.88,
    metalness: 0.01,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3b3127, roughness: 0.62, metalness: 0.04 });
  const muzzleMat = new THREE.MeshStandardMaterial({ color: 0x4b3b36, roughness: 0.34, metalness: 0.05 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xcabca4, roughness: 0.36, metalness: 0.08 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.4, metalness: 0.08 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x110e0b, roughness: 0.08, metalness: 0.16 });

  // Sculpted Malawian Zebu torso with authentic shoulder hump, deep brisket & broad rump
  const bodyGeo = buildSculptedQuadrupedTorso([
    { z: -0.96, rx: 0.03, ryTop: 0.03, ryBottom: 0.03, yOffset: 0.06 },
    { z: -0.82, rx: 0.36, ryTop: 0.42, ryBottom: 0.40, yOffset: 0.02 },
    { z: -0.52, rx: 0.46, ryTop: 0.56, ryBottom: 0.48, yOffset: 0.04 }, // Zebu shoulder hump peak
    { z: -0.18, rx: 0.48, ryTop: 0.42, ryBottom: 0.50, yOffset: 0.0 },
    { z: 0.28, rx: 0.50, ryTop: 0.40, ryBottom: 0.48, yOffset: 0.0 },
    { z: 0.68, rx: 0.44, ryTop: 0.42, ryBottom: 0.38, yOffset: 0.02 },
    { z: 0.94, rx: 0.28, ryTop: 0.30, ryBottom: 0.24, yOffset: 0.04 },
    { z: 1.02, rx: 0.03, ryTop: 0.03, ryBottom: 0.03, yOffset: 0.04 },
  ], 16);
  const body = new THREE.Mesh(bodyGeo, coat);
  body.position.set(0, 1.12, 0);
  body.castShadow = true;
  animal.add(body);

  // Subtle pendulous Zebu brisket dewlap
  const dewlap = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.42, 5, 8), coat);
  dewlap.scale.set(0.45, 1.0, 1.1);
  dewlap.rotation.x = 0.48;
  dewlap.position.set(0, -0.26, -0.78);
  body.add(dewlap);

  const neck = new THREE.Group();
  neck.position.set(0, 1.18, -0.74);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.32, 0.68, 12), coat);
  neckMesh.position.set(0, 0.02, -0.24);
  neckMesh.rotation.x = 1.15;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.set(0, 0.14, -0.56);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), coat);
  skull.scale.set(0.88, 0.92, 1.18);
  skull.castShadow = true;
  head.add(skull);

  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.19, 0.32, 12), coat);
  snout.rotation.x = Math.PI / 2 + 0.14;
  snout.position.set(0, -0.09, -0.22);
  head.add(snout);

  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 8), muzzleMat);
  muzzle.scale.set(1.12, 0.78, 0.76);
  muzzle.position.set(0, -0.13, -0.37);
  head.add(muzzle);

  const jaw = new THREE.Group();
  jaw.position.set(0, -0.2, -0.28);
  const jawMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.14, 4, 8), dark);
  jawMesh.rotation.x = Math.PI / 2;
  jawMesh.scale.set(1.05, 1.0, 0.55);
  jaw.add(jawMesh);
  head.add(jaw);

  const cattleHornGeo = buildTaperedHornGeometry([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.14, 0.05, 0.02),
    new THREE.Vector3(0.28, 0.16, -0.03),
    new THREE.Vector3(0.32, 0.32, -0.08),
  ], 12, 7, 0.058, 0.012);

  // Single pair of curved horns, eyes, nostrils & animated drooping ears (fixes duplicate ears bug!)
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(cattleHornGeo, hornMat);
    horn.position.set(side * 0.14, 0.16, -0.02);
    if (side < 0) horn.scale.x = -1;
    head.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeMat);
    eye.position.set(side * 0.19, 0.04, -0.13);
    head.add(eye);

    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), hoofMat);
    nostril.position.set(side * 0.06, -0.115, -0.445);
    head.add(nostril);

    const ear = new THREE.Group();
    ear.position.set(side * 0.21, 0.06, 0.02);
    const earMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.22, 4, 8), coat);
    earMesh.rotation.z = side * -1.18;
    earMesh.scale.set(0.55, 1.0, 0.85);
    earMesh.position.set(side * 0.12, -0.04, 0.02);
    ear.add(earMesh);
    head.add(ear);
    ears.push(ear);
  }
  neck.add(head);
  animal.add(neck);

  // Long hanging tail with dark switch brush
  const tail = new THREE.Group();
  tail.position.set(0, 1.32, 0.9);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.048, 0.64, 7), coat);
  tailMesh.position.set(0, -0.32, 0.06);
  tailMesh.rotation.x = -0.18;
  tail.add(tailMesh);
  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.24, 8), dark);
  tailTuft.rotation.x = Math.PI;
  tailTuft.position.set(0, -0.68, 0.12);
  tail.add(tailTuft);
  animal.add(tail);

  const legs: THREE.Group[] = [];
  const hocks: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.30, 0.84, fore * 0.56);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.088, fore > 0 ? 0.15 : 0.125, 0.44, 10), coat);
    upper.position.y = -0.2;
    upper.castShadow = true;
    hip.add(upper);
    const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 6), coat);
    kneeCap.position.y = -0.43;
    hip.add(kneeCap);
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.074, 0.38, 9), dark);
    lower.position.y = -0.18;
    lower.castShadow = true;
    knee.add(lower);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.084, 0.095, 9), hoofMat);
    hoof.position.set(0, -0.39, -0.025);
    knee.add(hoof);
    hip.add(knee);
    animal.add(hip);
    legs.push(hip);
    hocks.push(knee);
  }
  const state: RuralAmbientActorState = { kind: 'livestock', animalSpecies: 'cattle', x, z, anchorX: x, anchorZ: z, radiusX: 5.2, radiusZ: 4.2, heading: 0, phase, speed: 0.3, turnRate: 1.25 };
  actors.push(state);
  attachAmbientMotion(body, state, actors, (result) => {
    animal.position.set(result.x, groundHeightAt(result.x, result.z), result.z); animal.rotation.y = result.heading;
    const cattleMode = result.animalBehaviour ?? 'walking';
    const pose = calculateRuralCattlePose(state.phase, result.gaitPhase, result.speedScale, cattleMode);
    body.position.y = 1.12 + pose.bodyBob;
    body.rotation.z = pose.bodyRoll;
    body.rotation.x = Math.cos(result.gaitPhase * 3.4) * result.speedScale * 0.018;
    neck.rotation.x = pose.neckPitch;
    head.rotation.x = pose.headPitch;
    head.rotation.y = pose.headLook;
    for (let i = 0; i < ears.length; i++) ears[i].rotation.z = (i === 0 ? -1 : 1) * pose.earFlick;
    jaw.rotation.x = pose.jawChew;
    tail.rotation.z = pose.tailSwish;
    for (let i = 0; i < 4; i++) {
      const foreHindPhase = i === 0 || i === 3 ? 1 : -1;
      const swing = foreHindPhase > 0 ? pose.gait : pose.oppositeGait;
      const liftPhase = Math.max(0, Math.sin(result.gaitPhase * 3.4 + (foreHindPhase > 0 ? 0 : Math.PI)));
      legs[i].rotation.x = swing * (cattleMode === 'fleeing' ? 1.25 : 0.62);
      legs[i].position.y = 0.82 + liftPhase * pose.hoofLift;
      hocks[i].rotation.x = liftPhase * pose.hockFlex;
    }
  }, parent);
  parent.add(animal);
}

function addVillageDog(parent: THREE.Group, x: number, z: number, phase: number, actors: RuralAmbientActorState[]): void {
  const dog = new THREE.Group();
  const isBrown = Math.round(phase) % 2 === 1;
  const furRough = getOrganicCoatTexture('furRoughness');
  const fur = new THREE.MeshStandardMaterial({
    color: isBrown ? 0x8e623f : 0x56473a,
    map: getOrganicCoatTexture(isBrown ? 'dogBrown' : 'dogDark'),
    roughnessMap: furRough,
    roughness: 0.89,
    metalness: 0.01,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x221c18, roughness: 0.35, metalness: 0.05 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x110d0a, roughness: 0.08, metalness: 0.18 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0x9b2c24, roughness: 0.55 });

  // Sculpted canine torso: deep chest curving into a sleek tucked waist
  const bodyGeo = buildSculptedQuadrupedTorso([
    { z: -0.50, rx: 0.02, ryTop: 0.02, ryBottom: 0.02, yOffset: 0.03 },
    { z: -0.36, rx: 0.18, ryTop: 0.18, ryBottom: 0.22, yOffset: 0.01 },
    { z: -0.14, rx: 0.19, ryTop: 0.18, ryBottom: 0.24, yOffset: 0.0 },
    { z: 0.12, rx: 0.14, ryTop: 0.16, ryBottom: 0.14, yOffset: 0.02 },
    { z: 0.34, rx: 0.16, ryTop: 0.17, ryBottom: 0.15, yOffset: 0.02 },
    { z: 0.48, rx: 0.08, ryTop: 0.10, ryBottom: 0.09, yOffset: 0.03 },
    { z: 0.53, rx: 0.02, ryTop: 0.02, ryBottom: 0.02, yOffset: 0.03 },
  ], 14);
  const body = new THREE.Mesh(bodyGeo, fur);
  body.position.y = 0.60;
  body.castShadow = true;
  dog.add(body);

  const head = new THREE.Group();
  head.position.set(0, 0.72, -0.40);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.145, 0.26, 10), fur);
  neck.rotation.x = 0.65;
  neck.position.set(0, 0.02, 0.04);
  head.add(neck);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.018, 6, 14), collarMat);
  collar.rotation.x = Math.PI / 2 - 0.55;
  collar.position.set(0, 0.01, 0.05);
  head.add(collar);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 10), fur);
  skull.scale.set(0.86, 0.88, 1.08);
  skull.position.set(0, 0.12, -0.10);
  skull.castShadow = true;
  head.add(skull);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.086, 0.21, 9), fur);
  muzzle.rotation.x = Math.PI / 2;
  muzzle.position.set(0, 0.085, -0.25);
  head.add(muzzle);

  const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.038, 8, 6), dark);
  noseTip.scale.set(1.1, 0.82, 0.72);
  noseTip.position.set(0, 0.098, -0.35);
  head.add(noseTip);

  const jaw = new THREE.Group();
  jaw.position.set(0, 0.04, -0.21);
  const jawMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.10, 4, 6), fur);
  jawMesh.rotation.x = Math.PI / 2;
  jawMesh.scale.set(1, 1, 0.55);
  jaw.add(jawMesh);
  head.add(jaw);

  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
    eye.position.set(side * 0.088, 0.155, -0.195);
    head.add(eye);

    const ear = new THREE.Group();
    ear.position.set(side * 0.105, 0.21, -0.05);
    const earMesh = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.18, 6), fur);
    earMesh.position.set(side * 0.02, 0.05, -0.01);
    earMesh.rotation.set(0.28, 0, side * -0.24);
    ear.add(earMesh);
    head.add(ear);
    ears.push(ear);
  }
  dog.add(head);

  // Curved tapered wagging tail
  const tailGeo = buildTaperedHornGeometry([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, 0.12),
    new THREE.Vector3(0, 0.28, 0.18),
    new THREE.Vector3(0, 0.40, 0.13),
  ], 10, 6, 0.044, 0.016);
  const tail = new THREE.Group();
  tail.position.set(0, 0.68, 0.44);
  const tailMesh = new THREE.Mesh(tailGeo, fur);
  tail.add(tailMesh);
  dog.add(tail);

  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.145, 0.48, fore * 0.29);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.048, fore > 0 ? 0.082 : 0.068, 0.24, 9), fur);
    upper.position.y = -0.11;
    upper.rotation.x = fore > 0 ? -0.18 : 0.08;
    upper.castShadow = true;
    leg.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.24, 8), fur);
    lower.position.set(0, -0.32, fore > 0 ? 0.04 : -0.01);
    lower.rotation.x = fore > 0 ? 0.22 : -0.04;
    lower.castShadow = true;
    leg.add(lower);
    const paw = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.055, 4, 6), dark);
    paw.rotation.x = Math.PI / 2;
    paw.scale.set(1.05, 1.0, 0.62);
    paw.position.set(0, -0.44, -0.025);
    leg.add(paw);
    dog.add(leg);
    legs.push(leg);
  }
  const state: RuralAmbientActorState = { kind: 'livestock', animalSpecies: 'dog', x, z, anchorX: x, anchorZ: z, radiusX: 6.5, radiusZ: 5.5, heading: phase * 0.3, phase, speed: 0.58, turnRate: 2.2 };
  actors.push(state);
  attachAmbientMotion(body, state, actors, (result) => {
    dog.position.set(result.x, groundHeightAt(result.x, result.z), result.z); dog.rotation.y = result.heading;
    const dogMode = result.animalBehaviour === 'grazing' ? 'walking' : result.animalBehaviour ?? 'walking';
    const pose = calculateRuralDogPose(state.phase, result.gaitPhase, result.speedScale, dogMode);
    body.position.y = 0.62 + pose.bodyBob;
    body.rotation.z = Math.sin(state.phase * 2) * 0.025;
    head.rotation.x = pose.headPitch;
    head.rotation.y = pose.headLook;
    jaw.rotation.x = pose.jawOpen;
    for (let i = 0; i < ears.length; i++) ears[i].rotation.z = Math.sin(state.phase * 3 + i) * 0.08 + (i ? -pose.earAlert : pose.earAlert);
    tail.rotation.x = pose.tailWag;
    const flightBoost = dogMode === 'fleeing' ? 1.4 : dogMode === 'recovering' ? 0.65 : 0.7;
    for (let i = 0; i < 4; i++) {
      const diagonalGait = i === 0 || i === 3 ? pose.gait : pose.oppositeGait;
      legs[i].rotation.x = diagonalGait * flightBoost;
      legs[i].position.y = 0.48 + (i === 0 || i === 3 ? pose.pawLift : Math.max(0, -Math.sin(result.gaitPhase * 3.4)) * result.speedScale * 0.075);
    }
  }, parent);
  parent.add(dog);
}

function addChicken(parent: THREE.Group, x: number, z: number, phase: number, actors: RuralAmbientActorState[]): void {
  const bird = new THREE.Group();
  const isGold = Math.round(phase) % 2 === 1;
  const feathers = new THREE.MeshStandardMaterial({
    color: isGold ? 0xc08245 : 0xe4dac6,
    map: getOrganicCoatTexture(isGold ? 'chickenGold' : 'chickenCream'),
    roughnessMap: getOrganicCoatTexture('furRoughness'),
    roughness: 0.9,
    metalness: 0.01,
  });
  const red = new THREE.MeshStandardMaterial({ color: 0xb12922, roughness: 0.48, metalness: 0.02 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xd9a137, roughness: 0.55, metalness: 0.05 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f0c09, roughness: 0.08, metalness: 0.2 });

  const bodyGeo = buildSculptedQuadrupedTorso([
    { z: -0.26, rx: 0.02, ryTop: 0.02, ryBottom: 0.02, yOffset: 0.04 },
    { z: -0.18, rx: 0.14, ryTop: 0.13, ryBottom: 0.17, yOffset: 0.02 },
    { z: 0.0, rx: 0.18, ryTop: 0.15, ryBottom: 0.20, yOffset: 0.0 },
    { z: 0.20, rx: 0.14, ryTop: 0.14, ryBottom: 0.14, yOffset: 0.03 },
    { z: 0.28, rx: 0.04, ryTop: 0.05, ryBottom: 0.04, yOffset: 0.06 },
  ], 12);
  const body = new THREE.Mesh(bodyGeo, feathers);
  body.position.y = 0.34;
  body.castShadow = true;
  // Layered fanned upright tail feathers
  for (let i = -1; i <= 1; i++) {
    const tailFeather = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.16, 4, 6), feathers);
    tailFeather.scale.set(0.32, 1.0, 1.25);
    tailFeather.position.set(i * 0.036, 0.12, 0.26);
    tailFeather.rotation.set(-0.55 + Math.abs(i) * 0.12, i * 0.22, i * -0.18);
    body.add(tailFeather);
  }
  bird.add(body);

  const wingGroups: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(side * 0.155, 0.38, 0.0);
    const wingMain = new THREE.Mesh(new THREE.SphereGeometry(0.14, 9, 8), feathers);
    wingMain.scale.set(0.34, 0.72, 1.28);
    wingMain.position.set(side * 0.02, -0.02, 0.02);
    wingMain.castShadow = true;
    wing.add(wingMain);
    bird.add(wing);
    wingGroups.push(wing);
  }

  const neck = new THREE.Group();
  neck.position.set(0, 0.42, -0.18);
  const neckTube = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.095, 0.16, 9), feathers);
  neckTube.position.set(0, 0.06, -0.04);
  neckTube.rotation.x = 0.32;
  neck.add(neckTube);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), feathers);
  head.scale.set(0.88, 0.96, 1.12);
  head.position.set(0, 0.16, -0.08);
  head.castShadow = true;
  neck.add(head);
  // Serrated comb + twin wattles
  for (let c = -1; c <= 1; c++) {
    const combLobe = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), red);
    combLobe.scale.set(0.55, 1.25 + (c === 0 ? 0.3 : 0), 0.95);
    combLobe.position.set(0, 0.23 + (c === 0 ? 0.01 : 0), -0.075 + c * 0.032);
    neck.add(combLobe);
  }
  for (const side of [-1, 1]) {
    const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), red);
    wattle.scale.set(0.65, 1.45, 0.8);
    wattle.position.set(side * 0.016, 0.11, -0.135);
    neck.add(wattle);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 7, 6), eyeMat);
    eye.position.set(side * 0.056, 0.175, -0.112);
    neck.add(eye);
  }
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 6), beakMat);
  beak.rotation.x = -Math.PI / 2 - 0.14;
  beak.position.set(0, 0.15, -0.175);
  neck.add(beak);
  bird.add(neck);

  // Subtle dust-bathing puffs
  const dustPuffs: THREE.Mesh[] = [];
  const dustMaterial = new THREE.MeshStandardMaterial({
    color: 0xc2a47d, roughness: 1, transparent: true, opacity: 0,
    depthWrite: false,
  });
  for (let i = 0; i < 3; i++) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.105 + i * 0.018, 7, 5), dustMaterial.clone());
    puff.position.set((i - 1) * 0.22, 0.055, 0.18 + (i % 2) * 0.12);
    puff.scale.set(1.25, 0.42, 0.85);
    bird.add(puff);
    dustPuffs.push(puff);
  }

  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(side * 0.085, 0.22, 0.02);
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.018, 0.21, 7), beakMat);
    shank.position.y = -0.105;
    leg.add(shank);
    for (const toeAngle of [-0.42, 0, 0.42]) {
      const toe = new THREE.Mesh(new THREE.CapsuleGeometry(0.008, 0.068, 3, 5), beakMat);
      toe.rotation.x = Math.PI / 2;
      toe.rotation.z = toeAngle;
      toe.position.set(Math.sin(toeAngle) * 0.028, -0.21, -0.038);
      leg.add(toe);
    }
    bird.add(leg);
    legs.push(leg);
  }
  const state: RuralAmbientActorState = { kind: 'livestock', animalSpecies: 'chicken', x, z, anchorX: x, anchorZ: z, radiusX: 2.6, radiusZ: 2.2, heading: phase, phase, speed: 0.2, turnRate: 3.4 };
  actors.push(state);
  attachAmbientMotion(body, state, actors, (result) => {
    bird.position.set(result.x, groundHeightAt(result.x, result.z), result.z); bird.rotation.y = result.heading;
    const birdMode = result.animalBehaviour === 'grazing' ? 'walking' : result.animalBehaviour ?? 'walking';
    const pose = calculateRuralChickenPose(state.phase, result.gaitPhase, result.speedScale, birdMode);
    neck.rotation.x = pose.neckPitch;
    neck.rotation.y = pose.headLook;
    body.position.y = 0.34 + pose.bodyBob;
    body.rotation.z = Math.sin(state.phase * 2.8) * 0.035 + pose.dustBath * 0.18;
    for (let i = 0; i < dustPuffs.length; i++) {
      const puff = dustPuffs[i];
      const pulse = Math.max(0, Math.sin(state.phase * 13 + i * 1.7));
      const amount = pose.dustBath * (0.35 + pulse * 0.65);
      puff.visible = amount > 0.025;
      puff.position.y = 0.055 + amount * (0.12 + i * 0.035);
      puff.position.x = (i - 1) * (0.22 + amount * 0.1);
      puff.scale.set(1.25 + amount * 1.5, 0.42 + amount * 0.55, 0.85 + amount);
      (puff.material as THREE.MeshStandardMaterial).opacity = amount * 0.2;
    }
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const scratchLeg = side === pose.scratchSide ? pose.scratch : 0;
      const dustKick = side === pose.scratchSide ? pose.dustBathKick : pose.dustBathKick * 0.35;
      legs[i].rotation.x = side * pose.legStride - scratchLeg * 0.42 + dustKick * 0.34;
      legs[i].rotation.z = scratchLeg * side * 0.08 + pose.dustBath * side * 0.045;
      wingGroups[i].rotation.z = side * pose.wingFlap + pose.dustBath * side * 0.12;
    }
  }, parent);
  parent.add(bird);
}

/**
 * Adds locally simulated rural activity. Traders, goats, cattle, dogs and chickens
 * use bounded, fixed-step movement with species-aware steering and remain inside
 * their streamed roadside compounds; highway vehicles use the main traffic system.
 */
export function addRegionalAmbientLife(parent: THREE.Group, spec: RegionalSettlementSpec, regionIndex: number): {
  vehicles: number;
  traders: number;
  livestock: number;
  cattle: number;
  dogs: number;
  chickens: number;
  route: RegionalAmbientRoute | null;
} {
  const route = findRegionalAmbientRoute(spec);
  const vehicles = 0;
  const actors: RuralAmbientActorState[] = [];
  const traderOffsets: Array<[number, number, number]> = [[-15, -8, 0], [13, 9, 1]];
  traderOffsets.forEach(([dx, dz, phase], index) => {
    addWalkingTrader(parent, spec.x + dx, spec.z + dz, phase + regionIndex * 0.3, index === 0 ? 0xb24b36 : 0x286b83, actors);
  });
  const livestockCount = spec.character === 'lakeshore' || spec.character === 'agricultural' ? 2 : 1;
  for (let i = 0; i < livestockCount; i++) {
    addGoat(parent, spec.x + (i ? 22 : -24), spec.z + (i ? -18 : 16), i + regionIndex * 0.4, actors);
  }
  const cattleCount = spec.character === 'lakeshore' || spec.character === 'agricultural' ? 2 : 0;
  // Small, loosely spaced cattle groups create visible herd cohesion without crowding compounds.
  const cattleOffsets: Array<[number, number]> = [[30, 28], [35, 29]];
  for (let i = 0; i < cattleCount; i++) {
    const [dx, dz] = cattleOffsets[i];
    addCattle(parent, spec.x + dx, spec.z + dz, i + regionIndex * 0.7, actors);
  }
  const dogCount = 1;
  addVillageDog(parent, spec.x + 7, spec.z - 24, regionIndex * 0.9 + 0.4, actors);
  const chickenCount = spec.character === 'agricultural' || spec.character === 'lakeshore' ? 4 : 3;
  for (let i = 0; i < chickenCount; i++) {
    const angle = (i / chickenCount) * Math.PI * 2 + regionIndex * 0.35;
    addChicken(parent, spec.x + Math.cos(angle) * 7, spec.z + Math.sin(angle) * 5, i * 0.7 + regionIndex, actors);
  }
  parent.userData.ruralAmbientActors = actors;
  parent.userData.ruralVehicleThreats = [];
  return { vehicles, traders: traderOffsets.length, livestock: livestockCount, cattle: cattleCount, dogs: dogCount, chickens: chickenCount, route };
}
