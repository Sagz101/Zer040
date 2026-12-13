import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';

function addBox(parent: THREE.Group, size: [number, number, number], position: [number, number, number], material: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Purpose-built civic landmarks: original game architecture, not exact replicas of real buildings. */
export function addCapitalCivicArchitecture(parent: THREE.Group, colliders: StaticCollider[]): void {
  const stone = new THREE.MeshStandardMaterial({ color: 0xc7b99f, roughness: 0.78 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0x343d40, roughness: 0.38, metalness: 0.72 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x477b8b, roughness: 0.18, metalness: 0.42, clearcoat: 0.85 });
  const darkGlass = new THREE.MeshPhysicalMaterial({ color: 0x173b4a, roughness: 0.14, metalness: 0.52, clearcoat: 0.9 });
  const warmLight = new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xb96a22, emissiveIntensity: 0.55, roughness: 0.28 });

  // Civic Tower: stepped public podium, articulated curtain wall, vertical bronze fins and crown.
  const tower = new THREE.Group();
  tower.name = 'capital-centre-signature-civic-tower';
  addBox(tower, [31, 2.2, 27], [0, 1.1, 0], stone);
  addBox(tower, [27, 5.2, 23], [0, 4.8, 0], bronze);
  addBox(tower, [23.5, 47, 20], [0, 30.9, 0], glass);
  addBox(tower, [24.4, 1.2, 21], [0, 54.9, 0], stone);
  addBox(tower, [20, 2.4, 17], [0, 56.7, 0], bronze);
  for (let x = -10; x <= 10; x += 4) {
    addBox(tower, [0.42, 46, 0.55], [x, 30.9, 10.28], bronze);
    addBox(tower, [0.42, 46, 0.55], [x, 30.9, -10.28], bronze);
  }
  for (let y = 9; y <= 50; y += 5.2) {
    addBox(tower, [23.7, 0.16, 0.18], [0, y, 10.22], bronze);
    addBox(tower, [23.7, 0.16, 0.18], [0, y, -10.22], bronze);
  }
  // Deep entrance portal and paired piers establish a readable street-level base.
  addBox(tower, [10, 5.4, 1.0], [0, 5.1, 11.7], darkGlass);
  for (const x of [-7.2, 7.2]) addBox(tower, [1.1, 6.8, 1.6], [x, 4.2, 12.0], stone);
  addBox(tower, [15, 0.32, 2.2], [0, 8.3, 12.2], bronze);
  const crownBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 4.5, 12), warmLight);
  crownBeacon.position.set(0, 60.1, 0);
  tower.add(crownBeacon);
  tower.position.set(-44, 0, 210);
  parent.add(tower);
  colliders.push({ minX: -60, maxX: -28, minZ: 195, maxZ: 225, maxY: 60, label: 'capital-civic-tower' });

  // Civic convention hall: broad low public podium, faceted auditorium roof and glazed foyer.
  const hall = new THREE.Group();
  hall.name = 'capital-centre-convention-hall';
  addBox(hall, [34, 1.2, 27], [0, 0.6, 0], stone);
  addBox(hall, [31, 7.2, 23], [0, 4.8, 0], stone);
  addBox(hall, [25, 5.4, 1.0], [0, 4.4, 11.55], glass);
  addBox(hall, [28, 0.55, 25], [0, 8.55, 0], bronze);
  const auditorium = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), stone);
  auditorium.scale.set(13.8, 5.4, 10.5);
  auditorium.position.set(0, 11.0, -1.2);
  auditorium.castShadow = true;
  auditorium.receiveShadow = true;
  hall.add(auditorium);
  // Radial roof ribs and a glazed entrance lantern break up the otherwise generic massing.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.45, 12.2), bronze);
    rib.position.set(Math.cos(a) * 5.8, 14.0, -1.2 + Math.sin(a) * 4.4);
    rib.rotation.y = -a;
    hall.add(rib);
  }
  addBox(hall, [8, 1.1, 5], [0, 12.3, 5.2], darkGlass);
  for (const x of [-12, -6, 0, 6, 12]) {
    const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 7.2, 12), bronze);
    pier.position.set(x, 4.0, 12.1);
    hall.add(pier);
  }
  hall.position.set(34, 0, 214);
  parent.add(hall);
  colliders.push({ minX: 16, maxX: 52, minZ: 199, maxZ: 229, maxY: 17, label: 'capital-convention-hall' });

  // Forecourt: hardscape, planted islands and low bollards flanking each side of Capital Boulevard.
  const plaza = new THREE.Group();
  plaza.name = 'capital-civic-forecourt';
  const paving = new THREE.MeshStandardMaterial({ color: 0x827f72, roughness: 0.92 });
  const green = new THREE.MeshStandardMaterial({ color: 0x345d3d, roughness: 0.94 });
  addBox(plaza, [29.5, 0.18, 14], [-26.25, 0.09, 0], paving);
  addBox(plaza, [27.5, 0.18, 14], [35.25, 0.09, 0], paving);
  for (const x of [-33, -17, 27, 41]) {
    const planter = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.72, 12), green);
    planter.position.set(x, 0.45, 0);
    plaza.add(planter);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 3.4, 8), stone);
    trunk.position.set(x, 2.4, 0);
    plaza.add(trunk);
    const crown = new THREE.Mesh(new THREE.SphereGeometry(1.8, 10, 8), green);
    crown.position.set(x, 4.3, 0);
    plaza.add(crown);
  }
  plaza.position.set(-5, 0, 239);
  parent.add(plaza);
}
