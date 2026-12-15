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
  mesh: THREE.Mesh,
  actor: RuralAmbientActorState,
  actors: RuralAmbientActorState[],
  place: (result: RuralAmbientActorStep) => void,
  parent: THREE.Group,
): void {
  const clock = new THREE.Clock();
  mesh.onBeforeRender = () => {
    const threats = (parent.userData.ruralVehicleThreats ?? []) as RuralVehicleThreat[];
    const result = stepRuralAmbientActor(actor, clock.getDelta(), actors, threats);
    place(result);
  };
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
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.34, 0.92, 7), shirt);
  torso.position.y = 1.12;
  actor.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 7), skin);
  head.position.y = 1.78;
  actor.add(head);
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.11, 0.72, 6), trousers);
    leg.position.set(side * 0.13, 0.38, 0);
    actor.add(leg);
  }
  const state: RuralAmbientActorState = {
    kind: 'trader', x, z, anchorX: x, anchorZ: z, radiusX: 3.5, radiusZ: 2.5,
    heading: 0, phase, speed: 0.72, turnRate: 2.4,
  };
  actors.push(state);
  attachAmbientMotion(torso, state, actors, (result) => {
    actor.position.set(result.x, groundHeightAt(result.x, result.z), result.z);
    actor.rotation.y = result.heading;
    const walk = Math.sin(state.phase * 3.4);
    const impactLean = Math.min(1, result.impactSpeed / 4.8);
    torso.rotation.z = walk * 0.045 + (result.behaviour === 'startled' ? -0.2 * impactLean : 0);
    torso.rotation.x = result.behaviour === 'startled' ? 0.08 * impactLean : 0;
    head.rotation.x = result.behaviour === 'startled' ? -0.12 * impactLean : 0;
    for (const child of actor.children) {
      if (child !== torso && child !== head) {
        child.rotation.x = result.behaviour === 'startled'
          ? -0.16 * impactLean
          : walk * 0.12;
      }
    }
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
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 7), coat);
  head.position.set(0, 1.02, -0.72);
  goat.add(head);
  for (const side of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.38, 5), dark);
    horn.position.set(side * 0.17, 1.35, -0.7);
    horn.rotation.z = side * -0.25;
    goat.add(horn);
  }
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.52, 5), dark);
    leg.position.set(side * 0.34, 0.28, fore * 0.34);
    goat.add(leg);
  }
  const state: RuralAmbientActorState = {
    kind: 'livestock', x, z, anchorX: x, anchorZ: z, radiusX: 2.0, radiusZ: 1.6,
    heading: 0, phase, speed: 0.38, turnRate: 1.8,
  };
  actors.push(state);
  attachAmbientMotion(body, state, actors, (result) => {
    goat.position.set(result.x, groundHeightAt(result.x, result.z), result.z);
    goat.rotation.y = result.heading;
    const impactLean = Math.min(1, result.impactSpeed / 4.8);
    body.rotation.z = result.behaviour === 'startled' ? -0.18 * impactLean : 0;
    body.rotation.x = result.behaviour === 'startled' ? 0.1 * impactLean : 0;
    head.rotation.x = result.behaviour === 'startled'
      ? -0.2 * impactLean
      : Math.sin(state.phase * 1.7) * 0.08;
    for (const child of goat.children) {
      if (child !== body && child !== head && child instanceof THREE.Mesh && child.geometry.type === 'CylinderGeometry') {
        child.rotation.x = result.behaviour === 'startled' ? -0.22 * impactLean : 0;
      }
    }
  }, parent);
  parent.add(goat);
}

/**
 * Adds locally simulated rural activity. Traders and livestock use bounded,
 * fixed-step movement with separation steering and remain inside their streamed
 * roadside compounds; highway vehicles are handled by the main traffic system.
 */
export function addRegionalAmbientLife(parent: THREE.Group, spec: RegionalSettlementSpec, regionIndex: number): {
  vehicles: number;
  traders: number;
  livestock: number;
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
  parent.userData.ruralAmbientActors = actors;
  parent.userData.ruralVehicleThreats = [];
  return { vehicles, traders: traderOffsets.length, livestock: livestockCount, route };
}
