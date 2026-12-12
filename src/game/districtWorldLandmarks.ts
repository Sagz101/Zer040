import * as THREE from 'three';

/**
 * Landmark silhouettes for the seven playable Lilongwe-inspired districts.
 * These are presentation meshes only; road graphs, collision footprints and
 * pedestrian navigation remain owned by their existing systems.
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

function addOldTownMarket(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-old-town-market-hall';
  const plaster = material(0xc9b99b);
  const terracotta = material(0x984b32, 0.82);
  const steel = material(0x394b50, 0.48, 0.58);
  const shade = material(0x23634f, 0.76);
  box(g, [24, 5.2, 15], [0, 2.6, 0], plaster);
  box(g, [25.2, 0.42, 16.2], [0, 5.25, 0], steel);
  // Repeated pitched roof bays give the market a recognisable saw-tooth profile.
  for (let i = -2; i <= 2; i++) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2.8, 4), terracotta);
    roof.scale.set(1.25, 1, 1.65);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(i * 4.7, 7.0, 0);
    roof.castShadow = true;
    g.add(roof);
    box(g, [0.18, 4.4, 0.18], [i * 4.7 - 2.1, 2.2, 7.65], steel);
    box(g, [0.18, 4.4, 0.18], [i * 4.7 + 2.1, 2.2, 7.65], steel);
  }
  box(g, [25, 0.28, 2.2], [0, 4.1, 8.1], shade);
  g.position.set(31, 0, 356);
  parent.add(g);
}

function addSouthgateCommunity(parent: THREE.Group): void {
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
}

function addWestRailFreightGantry(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-west-rail-freight-gantry';
  const steel = material(0x34434a, 0.42, 0.78);
  const safety = material(0xe0a32d, 0.58, 0.18);
  for (const x of [-10, 10]) {
    box(g, [0.62, 13, 0.72], [x, 6.5, 0], steel);
    box(g, [1.2, 0.5, 1.1], [x, 0.25, 0], safety);
    box(g, [0.28, 9, 0.32], [x * 0.72, 6.0, 0], steel).rotation.z = x > 0 ? -0.42 : 0.42;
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

function addEastbankWaterfrontPavilion(parent: THREE.Group): void {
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
  g.position.set(126, 0, -72);
  parent.add(g);
}

function addNorthernGatewayCanopy(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-northern-gateway-anpr-canopy';
  const steel = material(0x34434c, 0.42, 0.72);
  const white = material(0xe5e7e4, 0.6, 0.18);
  const amber = new THREE.MeshStandardMaterial({ color: 0xffc45e, emissive: 0xffa51e, emissiveIntensity: 1.25, roughness: 0.28 });
  for (const x of [-12, 12]) {
    box(g, [0.55, 7.6, 0.7], [x, 3.8, 0], steel);
    box(g, [1.0, 0.5, 1.1], [x, 0.25, 0], white);
  }
  box(g, [25, 0.72, 1.0], [0, 7.45, 0], steel);
  box(g, [18, 1.0, 0.16], [0, 6.7, -0.58], white);
  for (const x of [-7, -3.5, 0, 3.5, 7]) {
    const camera = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.24, 0.28), steel);
    camera.position.set(x, 6.25, -0.62);
    g.add(camera);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), amber);
    lamp.position.set(x, 6.2, 0.2);
    g.add(lamp);
  }
  g.position.set(0, 0, 42);
  parent.add(g);
}

function addChisambaControlTower(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = 'district-landmark-chisamba-control-tower';
  const concrete = material(0xc7c9c2, 0.78);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x315d70, roughness: 0.16, metalness: 0.38, clearcoat: 0.82 });
  const dark = material(0x34444d, 0.42, 0.66);
  box(g, [5.4, 15, 5.4], [0, 7.5, 0], concrete);
  box(g, [9.2, 1.1, 9.2], [0, 15.1, 0], dark);
  box(g, [10.5, 2.2, 10.5], [0, 16.7, 0], glass);
  box(g, [11.5, 0.35, 11.5], [0, 18.0, 0], dark);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(6.5, 2.6, 4), dark);
  roof.position.y = 19.35;
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  box(g, [1.0, 0.5, 1.0], [0, 21.0, 0], dark);
  g.position.set(-40, 0, -412);
  parent.add(g);
}


function addCapitalPedestrianOverpass(parent: THREE.Group): void {
  const g = new THREE.Group();
  g.name = 'capital-centre-pedestrian-overpass';
  const concrete = material(0x9da6a6, 0.84);
  const steel = material(0x354b56, 0.44, 0.7);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x79a9b7, roughness: 0.18, metalness: 0.26, clearcoat: 0.7, transparent: true, opacity: 0.72 });
  // Elevated deck clears the boulevard and keeps its columns beyond the carriageway edges.
  box(g, [31, 0.72, 3.4], [0, 6.2, 0], concrete);
  box(g, [30.6, 0.18, 0.16], [0, 6.68, -1.55], steel);
  box(g, [30.6, 0.18, 0.16], [0, 6.68, 1.55], steel);
  box(g, [30.4, 0.95, 0.08], [0, 7.05, -1.62], glass);
  box(g, [30.4, 0.95, 0.08], [0, 7.05, 1.62], glass);
  for (const x of [-14.6, 14.6]) {
    box(g, [0.8, 5.8, 1.0], [x, 2.9, 0], steel);
    // Sloping stair flights are kept outside the 22m boulevard footprint.
    const stair = box(g, [5.8, 0.34, 1.8], [x + (x > 0 ? 2.5 : -2.5), 3.15, 0], concrete);
    stair.rotation.z = x > 0 ? -0.52 : 0.52;
    box(g, [0.12, 2.1, 1.65], [x + (x > 0 ? 2.6 : -2.6), 4.15, 0], steel).rotation.z = x > 0 ? -0.52 : 0.52;
  }
  // Slim canopy ribs create a readable silhouette from the driving camera.
  for (let x = -13; x <= 13; x += 4.3) {
    box(g, [0.12, 0.7, 3.65], [x, 7.55, 0], steel);
  }
  box(g, [29, 0.16, 3.8], [0, 7.92, 0], steel);
  g.position.set(0, 0, 148);
  parent.add(g);
}

/** Adds authored skyline landmarks and a high-clearance gateway gantry. */
export function addDistrictWorldLandmarks(parent: THREE.Group): void {
  const group = new THREE.Group();
  group.name = 'zero40-district-world-landmarks';
  addOldTownMarket(group);
  addSouthgateCommunity(group);
  addWestRailFreightGantry(group);
  addEastbankWaterfrontPavilion(group);
  addNorthernGatewayCanopy(group);
  addChisambaControlTower(group);
  addCapitalPedestrianOverpass(group);
  parent.add(group);
}
