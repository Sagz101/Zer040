import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import { roadCenterX, roadTangentAngle } from './worldData';

/**
 * Landmark silhouettes for the seven playable Lilongwe-inspired districts.
 * All landmarks sit clear of active roadways and register solid StaticColliders.
 */
function material(color: number, roughness = 0.72, metalness = 0.08): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(parent: THREE.Group, size: [number, number, number], pos: [number, number, number], mat: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), mat);
  mesh.position.set(...pos);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addOldTownMarket(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-old-town-market-hall';
  const plaster = material(0xc9b99b);
  const terracotta = material(0x984b32, 0.82);
  const steel = material(0x394b50, 0.48, 0.58);
  const shade = material(0x23634f, 0.76);
  box(g, [18, 5.2, 14], [0, 2.6, 0], plaster);
  box(g, [19.2, 0.42, 15.2], [0, 5.25, 0], steel);
  for (let i = -1; i <= 1; i++) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.8, 2.8, 4), terracotta);
    roof.scale.set(1.2, 1, 1.55);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(i * 4.9, 7.0, 0);
    roof.castShadow = true;
    g.add(roof);
    box(g, [0.18, 4.4, 0.18], [i * 4.9 - 2.0, 2.2, 7.1], steel);
    box(g, [0.18, 4.4, 0.18], [i * 4.9 + 2.0, 2.2, 7.1], steel);
  }
  box(g, [18.8, 0.28, 2.0], [0, 4.1, 7.5], shade);
  g.position.set(45, 0, 310);
  parent.add(g);
  staticColliders.push({
    minX: 35.5,
    maxX: 54.5,
    minZ: 302.5,
    maxZ: 317.5,
    minY: 0,
    maxY: 8.5,
    label: 'district-landmark-old-town-market-hall',
  });
}

function addSouthgateCommunity(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-southgate-community';
  const wall = material(0xd7cbb4, 0.9);
  const roof = material(0x3c5550, 0.62, 0.24);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x79a9b7, roughness: 0.2, metalness: 0.32, clearcoat: 0.72 });
  box(g, [19, 4.2, 13], [0, 2.1, 0], wall);
  const canopy = box(g, [21, 0.34, 15], [0, 4.35, 0], roof);
  canopy.rotation.z = 0.015;
  box(g, [8.4, 3.0, 0.16], [0, 2.15, -6.62], glass);
  for (const x of [-7, -3.5, 0, 3.5, 7]) box(g, [0.18, 3.6, 0.18], [x, 1.8, 6.65], roof);
  box(g, [8, 0.28, 2.2], [0, 3.35, 7.1], roof);
  g.position.set(37, 0, 435);
  parent.add(g);
  staticColliders.push({
    minX: 27,
    maxX: 47,
    minZ: 428,
    maxZ: 442,
    minY: 0,
    maxY: 5.5,
    label: 'district-landmark-southgate-community',
  });
}

function addWestRailFreightGantry(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-west-rail-freight-gantry';
  const steel = material(0x34434a, 0.42, 0.78);
  const safety = material(0xe0a32d, 0.58, 0.18);
  for (const x of [-10, 10]) {
    box(g, [0.62, 13, 0.72], [x, 6.5, 0], steel);
    box(g, [1.2, 0.5, 1.1], [x, 0.25, 0], safety);
    box(g, [0.28, 9, 0.32], [x * 0.72, 6.0, 0], steel).rotation.z = x > 0 ? -0.42 : 0.42;
    staticColliders.push({
      minX: -128 + x - 0.65,
      maxX: -128 + x + 0.65,
      minZ: 122 - 0.65,
      maxZ: 122 + 0.65,
      minY: 0,
      maxY: 13.5,
      label: 'district-landmark-west-rail-freight-gantry-leg',
    });
  }
  box(g, [23, 0.8, 1.0], [0, 13, 0], steel);
  box(g, [4.8, 0.48, 0.62], [0, 12.35, 0], safety);
  for (const x of [-6, 0, 6]) {
    box(g, [0.22, 2.8, 0.24], [x, 11.0, 0], steel);
    box(g, [0.18, 0.18, 0.18], [x, 9.5, 0], safety);
  }
  g.position.set(-128, 0, 122);
  parent.add(g);
}

function addEastbankWaterfrontPavilion(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-eastbank-waterfront-pavilion';
  const concrete = material(0xd2d4cc, 0.82);
  const steel = material(0x3b5964, 0.42, 0.62);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x70a9b9, roughness: 0.16, metalness: 0.34, clearcoat: 0.86 });
  box(g, [23, 0.55, 15], [0, 0.28, 0], concrete);
  box(g, [20, 3.5, 0.28], [0, 2.15, -6.9], glass);
  box(g, [0.3, 3.6, 14], [-9.8, 2.1, 0], glass);
  box(g, [0.3, 3.6, 14], [9.8, 2.1, 0], glass);
  const roof = box(g, [25, 0.48, 17], [0, 4.15, 0], steel);
  roof.rotation.z = -0.025;
  for (const x of [-8, -4, 0, 4, 8]) box(g, [0.2, 3.6, 0.2], [x, 2.0, 7.1], steel);
  for (const x of [-7, 0, 7]) box(g, [3.6, 0.16, 0.18], [x, 3.3, 7.18], concrete);
  g.position.set(158, 0, -72);
  parent.add(g);
  staticColliders.push({
    minX: 146.5,
    maxX: 169.5,
    minZ: -79.5,
    maxZ: -64.5,
    minY: 0,
    maxY: 4.5,
    label: 'district-landmark-eastbank-waterfront-pavilion',
  });
}

function addNorthernGatewayCanopy(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-northern-gateway-anpr-canopy';
  const steel = material(0x34434c, 0.42, 0.72);
  const white = material(0xe5e7e4, 0.6, 0.18);
  const amber = new THREE.MeshStandardMaterial({ color: 0xffc45e, emissive: 0xffa51e, emissiveIntensity: 1.25, roughness: 0.28 });
  const z = -90;
  const cx = roadCenterX(z);
  const yaw = roadTangentAngle(z);
  const halfSpan = 15.2;
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  for (const x of [-halfSpan, halfSpan]) {
    box(g, [0.6, 7.6, 0.75], [x, 3.8, 0], steel);
    box(g, [1.05, 0.5, 1.1], [x, 0.25, 0], white);
    const wx = cx + x * cos;
    const wz = z - x * sin;
    staticColliders.push({
      minX: wx - 0.65,
      maxX: wx + 0.65,
      minZ: wz - 0.65,
      maxZ: wz + 0.65,
      minY: 0,
      maxY: 7.6,
      label: 'district-landmark-northern-gateway-anpr-canopy-post',
    });
  }
  box(g, [halfSpan * 2 + 1.4, 0.72, 1.0], [0, 7.45, 0], steel);
  box(g, [18, 1.0, 0.16], [0, 6.7, -0.58], white);
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    const camera = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.28), steel);
    camera.position.set(x, 6.25, -0.62);
    g.add(camera);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), amber);
    lamp.position.set(x, 6.2, 0.2);
    g.add(lamp);
  }
  g.position.set(cx, 0, z);
  g.rotation.y = yaw;
  parent.add(g);
}

function addCapitalPedestrianOverpass(parent: THREE.Group, staticColliders: StaticCollider[]): void {
  const g = new THREE.Group();
  g.name = 'capital-centre-pedestrian-overpass';
  const concrete = material(0x9da6a6, 0.84);
  const steel = material(0x354b56, 0.44, 0.7);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x79a9b7, roughness: 0.18, metalness: 0.26, clearcoat: 0.7, transparent: true, opacity: 0.72 });
  // Elevated deck clears the 28m Capital boulevard and keeps piers strictly on roadside gravel.
  box(g, [33, 0.72, 3.4], [0, 6.2, 0], concrete);
  box(g, [32.6, 0.18, 0.16], [0, 6.68, -1.55], steel);
  box(g, [32.6, 0.18, 0.16], [0, 6.68, 1.55], steel);
  box(g, [32.4, 0.95, 0.08], [0, 7.05, -1.62], glass);
  box(g, [32.4, 0.95, 0.08], [0, 7.05, 1.62], glass);
  for (const x of [-15.5, 15.5]) {
    box(g, [0.8, 5.8, 1.0], [x, 2.9, 0], steel);
    const stair = box(g, [5.4, 0.34, 1.8], [x + (x > 0 ? 2.4 : -2.4), 3.15, 0], concrete);
    stair.rotation.z = x > 0 ? -0.52 : 0.52;
    box(g, [0.12, 2.1, 1.65], [x + (x > 0 ? 2.5 : -2.5), 4.15, 0], steel).rotation.z = x > 0 ? -0.52 : 0.52;
    staticColliders.push({
      minX: x < 0 ? -20.2 : 14.9,
      maxX: x < 0 ? -14.9 : 20.2,
      minZ: 158.8,
      maxZ: 161.2,
      minY: 0,
      maxY: 6.2,
      label: 'capital-centre-pedestrian-overpass-pier',
    });
  }
  for (let x = -14; x <= 14; x += 4.6) {
    box(g, [0.12, 0.7, 3.65], [x, 7.55, 0], steel);
  }
  box(g, [31, 0.16, 3.8], [0, 7.92, 0], steel);
  g.position.set(0, 0, 160);
  parent.add(g);
}

/** Adds authored skyline landmarks and high-clearance gateway gantries with static colliders. */
export function addDistrictWorldLandmarks(
  parent: THREE.Group,
  staticColliders: StaticCollider[] = [],
): void {
  const group = new THREE.Group();
  group.name = 'zero40-district-world-landmarks';
  addOldTownMarket(group, staticColliders);
  addSouthgateCommunity(group, staticColliders);
  addWestRailFreightGantry(group, staticColliders);
  addEastbankWaterfrontPavilion(group, staticColliders);
  addNorthernGatewayCanopy(group, staticColliders);
  addCapitalPedestrianOverpass(group, staticColliders);
  parent.add(group);
}
