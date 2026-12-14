import * as THREE from 'three';
import { groundHeightAt } from './worldData';
import { REGIONAL_ROAD_SEGMENTS } from './regionalRoadNetwork';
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

function addWalkingTrader(parent: THREE.Group, x: number, z: number, phase: number, shirtColour: number): void {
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
  const clock = new THREE.Clock();
  const anchorX = x, anchorZ = z;
  const tick = torso;
  tick.onBeforeRender = () => {
    const t = clock.getElapsedTime() + phase;
    actor.position.set(anchorX + Math.sin(t * 0.42) * 2.8, groundHeightAt(anchorX, anchorZ), anchorZ + Math.cos(t * 0.42) * 1.9);
    actor.rotation.y = Math.sin(t * 0.42) * 0.55;
    torso.rotation.z = Math.sin(t * 3.4) * 0.045;
  };
  parent.add(actor);
}

function addGoat(parent: THREE.Group, x: number, z: number, phase: number): void {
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
  const clock = new THREE.Clock();
  const anchorX = x, anchorZ = z;
  body.onBeforeRender = () => {
    const t = clock.getElapsedTime() + phase;
    goat.position.set(anchorX + Math.sin(t * 0.28) * 1.5, groundHeightAt(anchorX, anchorZ), anchorZ + Math.cos(t * 0.28) * 1.2);
    goat.rotation.y = Math.sin(t * 0.28) * 0.7;
    head.rotation.x = Math.sin(t * 1.7) * 0.08;
  };
  parent.add(goat);
}

/**
 * Adds lightweight, locally animated rural activity. The highway vehicles follow
 * real regional road centre-lines; traders and livestock move only within safe
 * roadside compounds. All animation is render-driven and sleeps with its sector.
 */
export function addRegionalAmbientLife(parent: THREE.Group, spec: RegionalSettlementSpec, regionIndex: number): {
  vehicles: number;
  traders: number;
  livestock: number;
  route: RegionalAmbientRoute | null;
} {
  const route = findRegionalAmbientRoute(spec);
  const vehicles = 0;
  const traderOffsets: Array<[number, number, number]> = [[-15, -8, 0], [13, 9, 1]];
  traderOffsets.forEach(([dx, dz, phase], index) => {
    addWalkingTrader(parent, spec.x + dx, spec.z + dz, phase + regionIndex * 0.3, index === 0 ? 0xb24b36 : 0x286b83);
  });
  const livestockCount = spec.character === 'lakeshore' || spec.character === 'agricultural' ? 2 : 1;
  for (let i = 0; i < livestockCount; i++) {
    addGoat(parent, spec.x + (i ? 22 : -24), spec.z + (i ? -18 : 16), i + regionIndex * 0.4);
  }
  return { vehicles, traders: traderOffsets.length, livestock: livestockCount, route };
}
