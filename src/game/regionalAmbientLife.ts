import * as THREE from 'three';
import { groundHeightAt } from './worldData';
import { REGIONAL_ROAD_SEGMENTS } from './regionalRoadNetwork';
import { stepRuralAmbientActor, type RuralAmbientActorState, type RuralAmbientActorStep, type RuralVehicleThreat } from './regionalPedestrianLife';
import type { RegionalSettlementSpec } from './regionalWorld';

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
  _mesh: THREE.Mesh,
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
  const shirt = new THREE.MeshStandardMaterial({ color: shirtColour, roughness: 0.9 });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x353c3d, roughness: 1 });
  const skin = new THREE.MeshStandardMaterial({ color: 0x70452f, roughness: 0.95 });
  const boots = new THREE.MeshStandardMaterial({ color: 0x242321, roughness: 1 });
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.34, 0.92, 7), shirt);
  torso.position.y = 1.12;
  actor.add(torso);
  const head = new THREE.Group();
  head.position.set(0, 1.68, -0.015);
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), skin);
  headMesh.position.y = 0.1;
  head.add(headMesh);
  actor.add(head);

  const legs: THREE.Group[] = [];
  const knees: THREE.Group[] = [];
  const arms: THREE.Group[] = [];
  const elbows: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.13, 0.76, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.105, 0.38, 6), trousers);
    thigh.position.y = -0.19;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.38;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.34, 6), trousers);
    shin.position.y = -0.17;
    knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.12, 0.34), trousers);
    shoe.position.set(0, -0.37, -0.105);
    knee.add(shoe);
    hip.add(knee);
    actor.add(hip);
    legs.push(hip);
    knees.push(knee);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 1.48, 0);
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.31, 6), skin);
    upperArm.position.y = -0.155;
    shoulder.add(upperArm);
    const elbow = new THREE.Group();
    elbow.position.y = -0.31;
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.29, 6), skin);
    forearm.position.y = -0.145;
    elbow.add(forearm);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), skin);
    hand.position.y = -0.3;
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
    legs[0].position.x = -0.13 - pose.weightShift * 0.18;
    legs[1].position.x = 0.13 + pose.weightShift * 0.18;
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
  const coat = new THREE.MeshStandardMaterial({ color: phase % 2 ? 0xe0d5bd : 0x8c8170, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x40382f, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 9, 7), coat);
  body.scale.set(1.35, 0.78, 0.78);
  body.position.y = 0.72;
  goat.add(body);
  const neck = new THREE.Group();
  neck.position.set(0, 0.91, -0.55);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), coat);
  head.position.set(0, 0.08, -0.22);
  neck.add(head);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 5), dark);
    horn.position.set(side * 0.17, 0.42, -0.2);
    horn.rotation.z = side * -0.25;
    neck.add(horn);
  }
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(side * 0.22, 0.18, -0.12);
    const earMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 6, 5), coat);
    earMesh.scale.set(0.55, 0.48, 1.65);
    earMesh.rotation.x = -0.22;
    ear.add(earMesh);
    neck.add(ear);
    ears.push(ear);
  }
  goat.add(neck);
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.12, -0.36);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 5), coat);
  jawMesh.scale.set(1, 0.55, 1.25);
  jaw.add(jawMesh);
  neck.add(jaw);
  const tail = new THREE.Group();
  tail.position.set(0, 0.82, 0.72);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.075, 0.34, 5), coat);
  tailMesh.position.y = 0.15;
  tailMesh.rotation.x = -0.35;
  tail.add(tailMesh);
  goat.add(tail);

  const legs: THREE.Group[] = [];
  const hocks: THREE.Group[] = [];
  const hoofs: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.34, 0.48, fore * 0.34);
    const upperLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.28, 5), dark);
    upperLeg.position.y = -0.14;
    hip.add(upperLeg);
    const hock = new THREE.Group();
    hock.position.y = -0.28;
    const lowerLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.23, 5), dark);
    lowerLeg.position.y = -0.115;
    hock.add(lowerLeg);
    const hoofJoint = new THREE.Group();
    hoofJoint.position.y = -0.23;
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, 0.12, 5), dark);
    hoof.position.set(0, -0.06, -0.035);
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
    legs[0].position.y = 0.48 + pose.footLift * 0.45;
    legs[3].position.y = 0.48 + pose.footLift * 0.45;
    legs[1].position.y = 0.48 + pose.oppositeFootLift * 0.45;
    legs[2].position.y = 0.48 + pose.oppositeFootLift * 0.45;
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
  const coat = new THREE.MeshStandardMaterial({ color: phase % 2 ? 0x9a7654 : 0xd0b995, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x40372d, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.78, 10, 8), coat);
  body.scale.set(1.55, 0.92, 0.88); body.position.set(0, 1.12, 0); animal.add(body);
  const neck = new THREE.Group(); neck.position.set(0, 1.22, -0.62);
  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 0.82, 8), coat);
  neckMesh.position.set(0, -0.04, -0.18); neckMesh.rotation.x = -0.42; neck.add(neckMesh);
  const head = new THREE.Group(); head.position.set(0, 0.12, -0.48);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.31, 8, 7), coat); skull.scale.set(0.9, 0.9, 1.15); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.19, 7, 6), dark); muzzle.position.set(0, -0.12, -0.27); head.add(muzzle);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.2, -0.31);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 5), dark); jawMesh.scale.set(1.15, 0.48, 1.25); jaw.add(jawMesh); head.add(jaw);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.36, 6), dark);
    horn.position.set(side * 0.23, 0.28, -0.03); horn.rotation.z = side * -0.8; head.add(horn);
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), coat);
    ear.scale.set(1.7, 0.45, 0.65); ear.position.set(side * 0.32, 0.02, 0.02); head.add(ear);
  }
  neck.add(head); animal.add(neck);
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(side * 0.31, 0.08, -0.02);
    const earMesh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), coat);
    earMesh.scale.set(1.7, 0.45, 0.65); earMesh.position.x = side * 0.04; ear.add(earMesh);
    head.add(ear); ears.push(ear);
  }
  const tail = new THREE.Group(); tail.position.set(0, 1.38, 0.92);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.62, 5), coat);
  tailMesh.position.y = -0.27; tailMesh.rotation.x = -0.45; tail.add(tailMesh); animal.add(tail);
  const legs: THREE.Group[] = [], hocks: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(side * 0.48, 0.82, fore * 0.48);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.48, 6), coat); upper.position.y = -0.22; hip.add(upper);
    const knee = new THREE.Group(); knee.position.y = -0.45;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.4, 6), dark); lower.position.y = -0.19; knee.add(lower);
    const hoof = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.2), dark); hoof.position.set(0, -0.42, -0.035); knee.add(hoof);
    hip.add(knee); animal.add(hip); legs.push(hip); hocks.push(knee);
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
  const fur = new THREE.MeshStandardMaterial({ color: phase % 2 ? 0x76543b : 0x4b4035, roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x28231f, roughness: 1 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.42, 9, 7), fur); body.scale.set(1.45, 0.82, 0.82); body.position.y = 0.62; dog.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.82, -0.48);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.25, 8, 7), fur); skull.scale.set(0.9, 0.92, 1.1); head.add(skull);
  const muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.13, 7, 6), dark); muzzle.position.set(0, -0.1, -0.23); head.add(muzzle);
  const jaw = new THREE.Group(); jaw.position.set(0, -0.16, -0.23);
  const jawMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 7, 5), fur); jawMesh.scale.set(1, 0.48, 1.2); jaw.add(jawMesh); head.add(jaw);
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(side * 0.18, 0.2, -0.02);
    const earMesh = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.28, 5), fur); earMesh.position.y = 0.1; ear.add(earMesh); head.add(ear); ears.push(ear);
  }
  dog.add(head);
  const tail = new THREE.Group(); tail.position.set(0, 0.82, 0.58);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 0.48, 5), fur); tailMesh.position.y = 0.2; tailMesh.rotation.x = -0.65; tail.add(tailMesh); dog.add(tail);
  const legs: THREE.Group[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.24, 0.48, fore * 0.28);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.065, 0.29, 6), fur); upper.position.y = -0.14; leg.add(upper);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.075, 6, 5), dark); paw.position.set(0, -0.3, -0.025); leg.add(paw);
    dog.add(leg); legs.push(leg);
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
  const feathers = new THREE.MeshStandardMaterial({ color: phase % 2 ? 0xb58a55 : 0xe0d7c4, roughness: 1 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9e3027, roughness: 1 });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xd5a23d, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 7), feathers); body.scale.set(1.35, 0.95, 1.65); body.position.y = 0.34; bird.add(body);
  const wingGroups: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Group(); wing.position.set(side * 0.2, 0.42, 0.02);
    const feather = new THREE.Mesh(new THREE.SphereGeometry(0.16, 7, 6), feathers); feather.scale.set(0.42, 0.72, 1.15); wing.add(feather); bird.add(wing); wingGroups.push(wing);
  }
  const neck = new THREE.Group(); neck.position.set(0, 0.42, -0.22);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), feathers); head.position.set(0, 0.12, -0.12); neck.add(head);
  const comb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 5), red); comb.scale.set(0.65, 1.4, 0.6); comb.position.set(0, 0.24, -0.12); neck.add(comb);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.13, 5), beakMat); beak.rotation.x = -Math.PI / 2; beak.position.set(0, 0.08, -0.25); neck.add(beak);
  bird.add(neck);
  // A few faint, low dust puffs make the dust-bathing action legible without
  // creating a persistent particle system or obscuring the chicken silhouette.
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
    const leg = new THREE.Group(); leg.position.set(side * 0.1, 0.22, 0.02);
    const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.2, 5), beakMat); shank.position.y = -0.1; leg.add(shank);
    const toes = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.025, 0.08), beakMat); toes.position.set(0, -0.2, -0.035); leg.add(toes); bird.add(leg); legs.push(leg);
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
