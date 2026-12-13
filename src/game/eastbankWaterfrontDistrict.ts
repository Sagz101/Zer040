import * as THREE from 'three';
import type { StaticCollider } from './models';

function box(parent: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Eastbank's waterfront market is a distinct public building, not another generic block. */
export function addEastbankWaterfrontDistrict(parent: THREE.Group, colliders: StaticCollider[]): void {
  const stone = new THREE.MeshStandardMaterial({ color: 0xb7a58a, roughness: 0.88 });
  const terracotta = new THREE.MeshStandardMaterial({ color: 0x8d4934, roughness: 0.78 });
  const steel = new THREE.MeshStandardMaterial({ color: 0x35434a, roughness: 0.48, metalness: 0.62 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x477f8a, roughness: 0.2, metalness: 0.34, clearcoat: 0.8 });
  const warmGlass = new THREE.MeshStandardMaterial({ color: 0xffd18b, emissive: 0x8d4e20, emissiveIntensity: 0.35 });
  const hall = new THREE.Group();
  hall.name = 'eastbank-waterfront-market-hall';

  // Broad market hall with a raised clerestory and ventilated pitched roof.
  box(hall, [36, 1.2, 26], [0, 0.6, 0], stone);
  box(hall, [34, 7.2, 24], [0, 4.8, 0], terracotta);
  box(hall, [31, 4.4, 1.1], [0, 4.6, 12.1], glass);
  box(hall, [31, 4.4, 1.1], [0, 4.6, -12.1], glass);
  box(hall, [34.8, 0.55, 25], [0, 8.5, 0], steel);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(20.4, 6.2, 4), terracotta);
  roof.rotation.y = Math.PI / 4;
  roof.scale.z = 0.68;
  roof.position.set(0, 11.1, 0);
  roof.castShadow = true;
  hall.add(roof);
  // Long ridge lantern brings daylight into the market floor.
  box(hall, [23, 1.7, 3.2], [0, 12.2, 0], glass);
  box(hall, [24, 0.22, 3.8], [0, 13.1, 0], steel);

  // Repeated structural bays, shaded vendor arcade and visible shopfront rhythm.
  for (let x = -15; x <= 15; x += 5) {
    for (const z of [-12.4, 12.4]) {
      const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.42, 7.4, 10), steel);
      pier.position.set(x, 4.0, z);
      hall.add(pier);
    }
    box(hall, [3.9, 0.22, 2.5], [x, 7.9, 14.0], terracotta);
    box(hall, [3.1, 2.7, 0.18], [x, 4.0, 12.65], warmGlass);
  }
  // Loading/service doors on the rear elevation.
  for (const x of [-10, 0, 10]) {
    box(hall, [5.2, 3.8, 0.18], [x, 2.6, -12.18], steel);
    for (let y = 1.0; y <= 4.0; y += 0.55) box(hall, [4.8, 0.055, 0.12], [x, y, -12.3], stone);
  }
  hall.position.set(126, 0, -72);
  parent.add(hall);
  colliders.push({ minX: 107, maxX: 145, minZ: -86, maxZ: -58, minY: 0, maxY: 15, label: 'eastbank-waterfront-market-hall' });

  // Promenade: textured paving strip, low balustrade and river-facing lookout bays.
  const promenade = new THREE.Group();
  promenade.name = 'eastbank-waterfront-promenade';
  const paving = new THREE.MeshStandardMaterial({ color: 0x8a887c, roughness: 0.94 });
  const rail = new THREE.MeshStandardMaterial({ color: 0x46565a, roughness: 0.52, metalness: 0.62 });
  box(promenade, [64, 0.24, 7], [0, 0.12, 0], paving);
  box(promenade, [64, 0.22, 0.28], [0, 0.85, -3.2], rail);
  for (let x = -30; x <= 30; x += 4) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 1.15, 8), rail);
    post.position.set(x, 0.65, -3.2);
    promenade.add(post);
  }
  // Benches and shaded seating bays.
  const timber = new THREE.MeshStandardMaterial({ color: 0x745238, roughness: 0.86 });
  for (const x of [-24, -12, 12, 24]) {
    box(promenade, [2.2, 0.16, 0.55], [x, 0.72, 1.5], timber);
    box(promenade, [2.2, 0.85, 0.14], [x, 1.12, 1.75], timber);
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 2.8), terracotta);
    canopy.position.set(x, 3.0, 1.5);
    canopy.castShadow = true;
    promenade.add(canopy);
    for (const dx of [-1.6, 1.6]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 2.8, 8), steel);
      post.position.set(x + dx, 1.55, 1.5);
      promenade.add(post);
    }
  }
  promenade.position.set(140, 0, -98);
  parent.add(promenade);
}
