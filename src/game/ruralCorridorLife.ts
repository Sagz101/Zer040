import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import { WORLD_BOUNDS, groundHeightAt, getRoadSurfaceAt } from './worldData';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake } from './proceduralCity';
import { getRegionalRoadAt } from './regionalRoadNetwork';
import { isOnMountainRoad, isInLakeMalawiBasin } from './mountainRoads';
import type { RegionalSettlementSpec } from './regionalWorld';

export type RuralActivityKind = 'homestead' | 'farmShed' | 'fishingHut' | 'forestryYard' | 'teaShed' | 'fuelStop' | 'busStop';
export interface RuralActivityPlacement { kind: RuralActivityKind; x: number; z: number; rotation: number; }
export interface RuralActivityLayout { placements: RuralActivityPlacement[]; }

function randomFor(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => { state = (1664525 * state + 1013904223) >>> 0; return state / 0x100000000; };
}

/** Deterministic, road-aware rural activity distributed beyond the compact trading-centre core. */
export function generateRuralActivityLayout(spec: RegionalSettlementSpec, seed = 2063): RuralActivityLayout {
  const random = randomFor(seed ^ (spec.id.length * 0x45d9f3b));
  const placements: RuralActivityPlacement[] = [];
  const clear = (x: number, z: number, radius: number) =>
    x - radius >= WORLD_BOUNDS.minX && x + radius <= WORLD_BOUNDS.maxX &&
    z - radius >= WORLD_BOUNDS.minZ && z + radius <= WORLD_BOUNDS.maxZ &&
    (spec.id === 'capeMaclear' ? !isInLakeMalawiBasin(x, z) : isOutsideAirfieldsAndLake(x, z, radius + 4)) &&
    getRoadSurfaceAt(x, z) !== 'tarmac' &&
    !isOnProceduralRoad(x, z, radius + 9) &&
    !isOnMountainRoad(x, z, radius + 8) &&
    !getRegionalRoadAt(x, z, radius + 8);

  const homeKind: RuralActivityKind = spec.character === 'lakeshore' ? 'fishingHut'
    : spec.id === 'chikangawa' ? 'forestryYard'
    : spec.id === 'mulanje' || spec.id === 'dedza' || spec.id === 'dedzaEscarpment' ? 'teaShed'
    : 'homestead';
  // Place a loose ring of occupied compounds, not a uniform decorative grid.
  for (let i = 0; i < 18 && placements.filter(p => p.kind === homeKind || p.kind === 'farmShed').length < 7; i++) {
    const angle = (i / 18) * Math.PI * 2 + random() * 0.16;
    const radius = 112 + random() * 58;
    const x = spec.x + Math.cos(angle) * radius;
    const z = spec.z + Math.sin(angle) * radius;
    if (clear(x, z, homeKind === 'forestryYard' ? 8 : 5)) {
      placements.push({ kind: homeKind, x, z, rotation: angle + Math.PI / 2 });
      if (spec.character === 'agricultural' && i % 3 === 0) placements.push({ kind: 'farmShed', x: x + 11, z: z - 8, rotation: angle });
    }
  }
  // Some highland gateways sit on steep terrain with a dense road/pass network.
  // If the first compact ring is constrained, search a wider rural belt for
  // genuine compounds rather than letting the hub contain only its two services.
  let ruralHomes = placements.filter(p => p.kind === homeKind || p.kind === 'farmShed').length;
  for (let ring = 0; ring < 8 && ruralHomes < 3; ring++) {
    const radius = 185 + ring * 34;
    for (let spoke = 0; spoke < 64 && ruralHomes < 3; spoke++) {
      const angle = (spoke / 64) * Math.PI * 2 + 0.173;
      const x = spec.x + Math.cos(angle) * radius;
      const z = spec.z + Math.sin(angle) * radius;
      const footprint = homeKind === 'forestryYard' ? 8 : 5;
      const separated = placements.every(p => Math.hypot(p.x - x, p.z - z) > 18);
      if (separated && clear(x, z, footprint)) {
        placements.push({ kind: homeKind, x, z, rotation: angle + Math.PI / 2 });
        ruralHomes++;
      }
    }
  }
  const serviceKinds: RuralActivityKind[] = ['fuelStop', 'busStop'];
  for (let i = 0; i < serviceKinds.length; i++) {
    const serviceRadius = serviceKinds[i] === 'fuelStop' ? 10 : 4;
    const angleOffset = (random() + i * 0.37) * Math.PI * 2;
    let placed = false;
    // Search a broad deterministic ring so lakeshore geometry and mountain roads
    // cannot leave a whole regional hub without essential roadside services.
    for (let ring = 0; ring < 15 && !placed; ring++) {
      const radius = 72 + ring * 16;
      for (let spoke = 0; spoke < 48; spoke++) {
        const angle = angleOffset + (spoke / 48) * Math.PI * 2;
        const x = spec.x + Math.cos(angle) * radius;
        const z = spec.z + Math.sin(angle) * radius;
        const separated = placements.every(p => Math.hypot(p.x - x, p.z - z) > serviceRadius + 12);
        if (separated && clear(x, z, serviceRadius)) {
          placements.push({ kind: serviceKinds[i], x, z, rotation: angle });
          placed = true;
          break;
        }
      }
    }
  }
  return { placements };
}

export function addRuralCorridorLife(parent: THREE.Group, spec: RegionalSettlementSpec, colliders: StaticCollider[], seed = 2063): RuralActivityLayout {
  const layout = generateRuralActivityLayout(spec, seed);
  const earth = new THREE.MeshStandardMaterial({ color: 0xb99b70, roughness: 1 });
  const wall = new THREE.MeshStandardMaterial({ color: spec.character === 'lakeshore' ? 0xd4c39c : 0xc8b18b, roughness: 0.96 });
  const thatch = new THREE.MeshStandardMaterial({ color: 0x766044, roughness: 1 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.78, metalness: 0.18 });
  const red = new THREE.MeshStandardMaterial({ color: 0x9d4932, roughness: 0.9 });
  for (const p of layout.placements) {
    const y = groundHeightAt(p.x, p.z);
    const group = new THREE.Group();
    group.position.set(p.x, y, p.z);
    group.rotation.y = p.rotation;
    if (p.kind === 'fuelStop') {
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(15, 0.55, 9), red);
      canopy.position.y = 4.5; canopy.castShadow = true;
      group.add(canopy);
      for (const x of [-6.5, 6.5]) for (const z of [-3.5, 3.5]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 4.3, 0.28), metal);
        post.position.set(x, 2.15, z); group.add(post);
      }
      for (const x of [-3.2, 3.2]) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.65, 0.75), wall);
        pump.position.set(x, 0.9, 0); group.add(pump);
      }
      colliders.push({ minX:p.x-9,maxX:p.x+9,minZ:p.z-6,maxZ:p.z+6,maxY:y+5,label:'rural-fuel-stop' });
    } else if (p.kind === 'busStop') {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 3.2), metal);
      roof.position.y = 2.9; group.add(roof);
      for (const x of [-3, 3]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.8, 0.16), metal);
        post.position.set(x, 1.4, 0); group.add(post);
      }
      const bench = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.18, 0.55), earth);
      bench.position.set(0, 0.65, 0.7); group.add(bench);
    } else {
      const isYard = p.kind === 'forestryYard' || p.kind === 'teaShed' || p.kind === 'farmShed';
      const radius = p.kind === 'fishingHut' ? 2.7 : isYard ? 4.3 : 3.2;
      const body = new THREE.Mesh(
        p.kind === 'fishingHut' || p.kind === 'homestead' ? new THREE.CylinderGeometry(radius, radius * 1.04, 2.7, 8) : new THREE.BoxGeometry(radius * 2.4, 3.1, radius * 1.8),
        p.kind === 'farmShed' || isYard ? earth : wall,
      );
      body.position.y = 1.35; body.castShadow = true; body.receiveShadow = true; group.add(body);
      const roof = new THREE.Mesh(
        p.kind === 'fishingHut' || p.kind === 'homestead' ? new THREE.ConeGeometry(radius * 1.25, 2.1, 8) : new THREE.BoxGeometry(radius * 2.55, 0.4, radius * 1.95),
        p.kind === 'teaShed' ? red : thatch,
      );
      roof.position.y = 3.65; roof.castShadow = true; group.add(roof);
      if (p.kind === 'fishingHut') {
        const canoe = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.28, 0.9), red);
        canoe.position.set(4.3, 0.22, 2.8); canoe.rotation.y = 0.18; group.add(canoe);
      }
      colliders.push({ minX:p.x-radius-0.5,maxX:p.x+radius+0.5,minZ:p.z-radius-0.5,maxZ:p.z+radius+0.5,maxY:y+5,label:'rural-compound' });
    }
    group.traverse(object => { if (object instanceof THREE.Mesh) { object.castShadow = true; object.receiveShadow = true; } });
    parent.add(group);
  }
  return layout;
}
