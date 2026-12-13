import * as THREE from 'three';
import { CROSS_CONNECTORS, RIVER_BRIDGES } from './cityNetwork';

type Mark = { x: number; y: number; z: number; sx: number; sy: number; sz: number };

function addInstances(parent: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, items: Mark[]): void {
  if (!items.length) return;
  const mesh = new THREE.InstancedMesh(geometry, material, items.length);
  const dummy = new THREE.Object3D();
  items.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.scale.set(item.sx, item.sy, item.sz);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  parent.add(mesh);
}

function pushBeam(matrices: THREE.Matrix4[], start: THREE.Vector3, end: THREE.Vector3, radius: number): void {
  const delta = new THREE.Vector3().subVectors(end, start);
  const dummy = new THREE.Object3D();
  dummy.position.copy(start).add(end).multiplyScalar(0.5);
  dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
  dummy.scale.set(radius, delta.length(), radius);
  dummy.updateMatrix();
  matrices.push(dummy.matrix.clone());
}

/**
 * Lane-scale markings make the existing connector roads read as divided,
 * multi-lane urban arterials. Bridge trusses are built on the actual bridge spans.
 * No road graph, collision or vehicle-route data is changed.
 */
export function addLilongweRoadEngineering(parent: THREE.Group): void {
  const group = new THREE.Group();
  group.name = 'lilongwe-multilane-road-engineering';
  const white = new THREE.MeshBasicMaterial({ color: 0xf3f0e5 });
  const amber = new THREE.MeshBasicMaterial({ color: 0xf1c35c });
  const steel = new THREE.MeshStandardMaterial({ color: 0x455963, roughness: 0.42, metalness: 0.76 });
  const whiteMarks: Mark[] = [];
  const amberMarks: Mark[] = [];
  const trussBeams: THREE.Matrix4[] = [];

  for (const road of CROSS_CONNECTORS) {
    const halfWidth = road.tier === 'motorway' ? 8 : road.tier === 'local' ? 5.2 : 6.8;
    const laneCount = road.tier === 'local' ? 2 : 4;
    const laneWidth = (halfWidth * 2) / laneCount;
    const segment = 5.6;
    for (let x = road.minX + 5; x < road.maxX - 3; x += 12.5) {
      for (let lane = 1; lane < laneCount; lane++) {
        const offset = -halfWidth + lane * laneWidth;
        if (Math.abs(offset) < 0.35) continue;
        whiteMarks.push({ x: x + segment / 2, y: 0.115, z: road.z + offset, sx: segment, sy: 1, sz: 0.13 });
      }
      if (laneCount === 4) {
        amberMarks.push({ x: x + segment / 2, y: 0.118, z: road.z - 0.28, sx: segment, sy: 1, sz: 0.11 });
        amberMarks.push({ x: x + segment / 2, y: 0.118, z: road.z + 0.28, sx: segment, sy: 1, sz: 0.11 });
      }
    }
    for (const edge of [-1, 1]) {
      whiteMarks.push({ x: (road.minX + road.maxX) / 2, y: 0.112, z: road.z + edge * (halfWidth - 0.25), sx: road.maxX - road.minX, sy: 1, sz: 0.16 });
    }
  }

  for (const bridge of RIVER_BRIDGES) {
    const halfW = bridge.halfWidthX;
    const laneCount = halfW >= 12 ? 4 : 2;
    const laneWidth = (halfW * 2) / laneCount;
    for (let z = bridge.z - bridge.halfSpanZ + 3; z < bridge.z + bridge.halfSpanZ - 2; z += 10) {
      for (let lane = 1; lane < laneCount; lane++) {
        const x = bridge.x - halfW + lane * laneWidth;
        if (Math.abs(x - bridge.x) < 0.4) continue;
        whiteMarks.push({ x, y: 0.255, z: z + 2.5, sx: 0.13, sy: 1, sz: 5.2 });
      }
    }
    amberMarks.push({ x: bridge.x - 0.24, y: 0.26, z: bridge.z, sx: 0.12, sy: 1, sz: bridge.halfSpanZ * 1.72 });
    amberMarks.push({ x: bridge.x + 0.24, y: 0.26, z: bridge.z, sx: 0.12, sy: 1, sz: bridge.halfSpanZ * 1.72 });

    // Steel side trusses, with repeated verticals and alternating diagonals.
    for (const side of [-1, 1]) {
      const x = bridge.x + side * (halfW - 0.9);
      const startZ = bridge.z - bridge.halfSpanZ + 1.5;
      const endZ = bridge.z > 200 ? Math.min(bridge.z + bridge.halfSpanZ - 1.5, 247.2) : bridge.z + bridge.halfSpanZ - 1.5;
      const topY = bridge.isSignatureEastbank ? 5.1 : 3.55;
      pushBeam(trussBeams, new THREE.Vector3(x, topY, startZ), new THREE.Vector3(x, topY, endZ), 0.18);
      for (let z = startZ; z <= endZ; z += 4.2) {
        pushBeam(trussBeams, new THREE.Vector3(x, 1.05, z), new THREE.Vector3(x, topY, z), 0.105);
        const nextZ = Math.min(endZ, z + 4.2);
        if (nextZ > z + 0.5) {
          const fromY = Math.floor((z - startZ) / 4.2) % 2 === 0 ? 1.1 : topY;
          const toY = fromY === 1.1 ? topY : 1.1;
          pushBeam(trussBeams, new THREE.Vector3(x, fromY, z), new THREE.Vector3(x, toY, nextZ), 0.075);
        }
      }
    }
    // Portal beams frame each bridge entrance and visually signal a change in road structure.
    const northPortalZ = bridge.z > 200 ? Math.min(bridge.z + bridge.halfSpanZ - 1.5, 247.2) : bridge.z + bridge.halfSpanZ - 1.5;
    for (const endZ of [bridge.z - bridge.halfSpanZ + 1.5, northPortalZ]) {
      pushBeam(trussBeams, new THREE.Vector3(bridge.x - halfW + 0.8, 1.1, endZ), new THREE.Vector3(bridge.x - halfW + 0.8, bridge.isSignatureEastbank ? 5.1 : 3.55, endZ), 0.18);
      pushBeam(trussBeams, new THREE.Vector3(bridge.x + halfW - 0.8, 1.1, endZ), new THREE.Vector3(bridge.x + halfW - 0.8, bridge.isSignatureEastbank ? 5.1 : 3.55, endZ), 0.18);
      pushBeam(trussBeams, new THREE.Vector3(bridge.x - halfW + 0.8, bridge.isSignatureEastbank ? 5.1 : 3.55, endZ), new THREE.Vector3(bridge.x + halfW - 0.8, bridge.isSignatureEastbank ? 5.1 : 3.55, endZ), 0.18);
    }
  }

  const truss = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), steel, trussBeams.length);
  trussBeams.forEach((matrix, index) => truss.setMatrixAt(index, matrix));
  truss.instanceMatrix.needsUpdate = true;
  truss.castShadow = true;
  truss.computeBoundingSphere();
  group.add(truss);
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), white, whiteMarks);
  addInstances(group, new THREE.BoxGeometry(1, 0.025, 1), amber, amberMarks);
  parent.add(group);
}

/**
 * Practical road lighting: physical poles remain visible in daylight; luminaires
 * and local lights are toggled by the city streaming update for night and rain.
 */
export function addLilongweRoadLighting(parent: THREE.Group): THREE.Group {
  const poles = new THREE.Group();
  poles.name = 'lilongwe-road-light-poles';
  const activeGlow = new THREE.Group();
  activeGlow.name = 'lilongwe-night-road-lighting';
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x45545b, roughness: 0.5, metalness: 0.68 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffd89a,
    emissive: 0xffb84d,
    emissiveIntensity: 2.1,
    roughness: 0.28,
  });
  // Continuous lighting coverage now extends beyond the central boulevard into
  // Old Town, Southgate and the Eastbank connector. Positions remain on the
  // established roadside verges rather than in carriageways.
  const positions: Array<[number, number, number]> = [
    [-16.5, 228, 0], [16.5, 228, Math.PI], [-16.5, 202, 0], [16.5, 202, Math.PI],
    [-16.5, 174, 0], [16.5, 174, Math.PI], [-16.5, 155, 0], [16.5, 155, Math.PI],
    [-7.6, 108, 0], [25.4, 108, Math.PI], [7.9, 75, 0], [40.9, 75, Math.PI],
    [15.4, 30, 0], [48.4, 30, Math.PI], [105, 145, Math.PI / 2], [105, 105, Math.PI / 2],
    [105, 65, Math.PI / 2], [92, 5, Math.PI / 2],
    ...[224, 296, 305, 320, 362, 380, 405, 430].flatMap((z): Array<[number, number, number]> => [
      [-16.5, z, 0], [16.5, z, Math.PI],
    ]),
    [105, -35, Math.PI / 2], [95, -75, Math.PI / 2], [105, -115, Math.PI / 2],
    [-16.5, 444, 0], [16.5, 444, Math.PI], [-16.5, 480, 0], [16.5, 480, Math.PI],
  ];
  for (const [x, z, yaw] of positions) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.17, 6.4, 9), poleMat);
    pole.position.set(x, 3.2, z);
    pole.castShadow = true;
    poles.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.18, 10), poleMat);
    base.position.set(x, 0.09, z);
    poles.add(base);
    const accessPanel = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.52, 0.12), poleMat);
    accessPanel.position.set(x + 0.13, 1.0, z);
    poles.add(accessPanel);
    const reflectiveBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.119, 0.125, 0.12, 9),
      new THREE.MeshStandardMaterial({ color: 0xd8d1b9, roughness: 0.46, metalness: 0.12 }),
    );
    reflectiveBand.position.set(x, 1.45, z);
    poles.add(reflectiveBand);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.12), poleMat);
    arm.position.set(x + Math.cos(yaw) * 1.05, 6.28, z + Math.sin(yaw) * 1.05);
    arm.rotation.y = yaw;
    poles.add(arm);
    const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.15, 7), poleMat);
    brace.position.set(x + Math.cos(yaw) * 0.68, 5.88, z + Math.sin(yaw) * 0.68);
    brace.rotation.z = -0.58;
    brace.rotation.y = yaw;
    poles.add(brace);
    const fixtureHousing = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.48), poleMat);
    fixtureHousing.position.set(x + Math.cos(yaw) * 2.0, 6.29, z + Math.sin(yaw) * 2.0);
    fixtureHousing.rotation.y = yaw;
    poles.add(fixtureHousing);
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.045, 0.34), lampMat);
    fixture.position.set(x + Math.cos(yaw) * 2.0, 6.18, z + Math.sin(yaw) * 2.0);
    fixture.rotation.y = yaw;
    activeGlow.add(fixture);
    const light = new THREE.PointLight(0xffc879, 2.15, 32, 2);
    light.position.copy(fixture.position);
    activeGlow.add(light);
  }
  parent.add(poles, activeGlow);
  activeGlow.visible = false;
  return activeGlow;
}
