import * as THREE from 'three';
import { getRoadSurfaceAt, groundHeightAt, roadCenterX, roadTangentAngle } from './worldData';

type InstanceTransform = {
  x: number;
  y: number;
  z: number;
  yaw?: number;
  scaleX?: number;
  scaleY?: number;
  scaleZ?: number;
};

function addInstanced(
  parent: THREE.Group,
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: InstanceTransform[],
  castShadow = false,
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  const dummy = new THREE.Object3D();
  transforms.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(0, item.yaw ?? 0, 0);
    dummy.scale.set(item.scaleX ?? 1, item.scaleY ?? 1, item.scaleZ ?? 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(index, dummy.matrix);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export interface StreetlampPlacement {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export function getCapitalStreetlampPositions(): StreetlampPlacement[] {
  const out: StreetlampPlacement[] = [];
  for (let z = 224; z >= 112; z -= 28) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const px = cx + Math.cos(angle) * side * 16.4;
      const pz = z - Math.sin(angle) * side * 16.4;
      if (getRoadSurfaceAt(px, pz) !== 'gravel') continue;
      const armYaw = angle + (side > 0 ? Math.PI : 0);
      const lampOffset = 0.82;
      out.push({
        x: px + Math.cos(armYaw) * lampOffset,
        y: 6.12,
        z: pz - Math.sin(armYaw) * lampOffset,
        yaw: armYaw,
      });
    }
  }
  return out;
}

/**
 * Adds a lightweight, instanced road-furniture pass to the capital M1 corridor.
 * The pass is decorative only: it does not alter road geometry, collision or navigation.
 */
export function addLilongweRoadVisuals(parent: THREE.Group): void {
  const roadFurniture = new THREE.Group();
  roadFurniture.name = 'lilongwe-road-visual-polish';

  const lanePaint = new THREE.MeshStandardMaterial({
    color: 0xe7e5dc,
    roughness: 0.82,
    metalness: 0.02,
  });
  const centrePaint = new THREE.MeshStandardMaterial({
    color: 0xf4bd45,
    roughness: 0.78,
    metalness: 0.02,
  });
  const crosswalkPaint = new THREE.MeshStandardMaterial({
    color: 0xf4f2e9,
    roughness: 0.86,
  });

  const laneDashes: InstanceTransform[] = [];
  const edgeDashes: InstanceTransform[] = [];
  const centreDashes: InstanceTransform[] = [];

  for (let z = 238; z >= -332; z -= 11.5) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const offset of [-4.15, 4.15]) {
      laneDashes.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.085,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
    for (const offset of [-10.55, 10.55]) {
      edgeDashes.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.082,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
    for (const offset of [-0.22, 0.22]) {
      centreDashes.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.087,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
  }

  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(0.14, 0.025, 3.25),
    lanePaint,
    laneDashes,
  );
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(0.13, 0.025, 6.4),
    lanePaint,
    edgeDashes,
  );
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(0.16, 0.028, 4.5),
    centrePaint,
    centreDashes,
  );

  const zebraBars: InstanceTransform[] = [];
  for (const z of [190, 148, 88, 28, -42, -118, -208]) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (let offset = -10.5; offset <= 10.5; offset += 1.55) {
      zebraBars.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.092,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
  }
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(0.92, 0.035, 0.62),
    crosswalkPaint,
    zebraBars,
  );

  // Junction control markings: stop bars and directional arrows make intersections
  // legible from the driving camera and visually communicate lane discipline.
  const stopLineMat = new THREE.MeshStandardMaterial({ color: 0xf1eee4, roughness: 0.78 });
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xe5e2d8,
    roughness: 0.82,
    metalness: 0.01,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const stopBars: InstanceTransform[] = [];
  const turnArrows: InstanceTransform[] = [];
  const arrowShape = new THREE.Shape();
  arrowShape.moveTo(-0.42, -0.92);
  arrowShape.lineTo(0.42, -0.92);
  arrowShape.lineTo(0.42, 0.12);
  arrowShape.lineTo(0.82, 0.12);
  arrowShape.lineTo(0, 1.12);
  arrowShape.lineTo(-0.82, 0.12);
  arrowShape.lineTo(-0.42, 0.12);
  arrowShape.closePath();
  const arrowGeo = new THREE.ShapeGeometry(arrowShape);
  arrowGeo.rotateX(-Math.PI / 2);
  for (const z of [190, 148, 88, 28, -42, -118, -208]) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const direction of [-1, 1]) {
      const approachZ = z + direction * 8.2;
      stopBars.push({
        x: cx,
        y: 0.098,
        z: approachZ,
        yaw: angle,
        scaleX: 21.4,
        scaleY: 1,
        scaleZ: 1,
      });
      for (const laneOffset of [-4.1, 4.1]) {
        turnArrows.push({
          x: cx + Math.cos(angle) * laneOffset,
          y: 0.101,
          z: approachZ + direction * 2.7,
          yaw: angle + (direction > 0 ? Math.PI : 0),
        });
      }
    }
  }
  addInstanced(roadFurniture, new THREE.BoxGeometry(1, 0.028, 0.46), stopLineMat, stopBars);
  addInstanced(roadFurniture, arrowGeo, arrowMat, turnArrows);

  // Raised reflective lane studs improve road readability at night and in rain.
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xf8e8b0,
    emissive: 0x7a6332,
    emissiveIntensity: 0.28,
    roughness: 0.28,
    metalness: 0.42,
  });
  const studs: InstanceTransform[] = [];
  for (let z = 232; z >= -326; z -= 8) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const offset of [-10.9, -0.22, 0.22, 10.9]) {
      studs.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.105,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
  }
  addInstanced(roadFurniture, new THREE.SphereGeometry(0.075, 6, 5), studMat, studs);

  // Capital-centre streetlights: shared geometry/material keeps draw-call growth low.
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x303a42,
    roughness: 0.42,
    metalness: 0.72,
  });
  const armMat = new THREE.MeshStandardMaterial({
    color: 0x46535d,
    roughness: 0.38,
    metalness: 0.76,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfff1c2,
    emissive: 0xffc766,
    emissiveIntensity: 1.8,
    roughness: 0.25,
  });
  const poles: InstanceTransform[] = [];
  const arms: InstanceTransform[] = [];
  const lamps: InstanceTransform[] = [];

  for (const lamp of getCapitalStreetlampPositions()) {
    const px = lamp.x - Math.cos(lamp.yaw) * 0.82;
    const pz = lamp.z + Math.sin(lamp.yaw) * 0.82;
    poles.push({ x: px, y: 3.15, z: pz });
    arms.push({ x: px, y: 6.22, z: pz, yaw: lamp.yaw });
    lamps.push(lamp);
  }

  const poleMesh = addInstanced(
    roadFurniture,
    new THREE.CylinderGeometry(0.075, 0.12, 6.3, 8),
    poleMat,
    poles,
    true,
  );
  poleMesh.receiveShadow = false;
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(1.65, 0.11, 0.12),
    armMat,
    arms,
    true,
  );
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(0.62, 0.16, 0.32),
    lampMat,
    lamps,
  );


  // Raised kerbs and continuous pedestrian promenades along the Capital Centre boulevard.
  // These are deliberately instanced and remain outside the existing vehicle collision lanes.
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0x9ca3a8, roughness: 0.88 });
  const pavingMat = new THREE.MeshStandardMaterial({ color: 0xb8b6aa, roughness: 0.94 });
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xd6a84b, roughness: 0.9 });
  const kerbs: InstanceTransform[] = [];
  const pavements: InstanceTransform[] = [];
  const tactilePads: InstanceTransform[] = [];
  for (let z = 238; z >= 112; z -= 7) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const offset = side * 13.85;
      kerbs.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.14,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
      const walkOffset = side * 16.25;
      pavements.push({
        x: cx + Math.cos(angle) * walkOffset,
        y: 0.075,
        z: z - Math.sin(angle) * walkOffset,
        yaw: angle,
      });
    }
  }
  addInstanced(roadFurniture, new THREE.BoxGeometry(0.28, 0.22, 7.1), kerbMat, kerbs);
  addInstanced(roadFurniture, new THREE.BoxGeometry(4.45, 0.12, 7.1), pavingMat, pavements);

  // Tactile warning pads at the principal pedestrian crossings.
  for (const z of [190, 148, 88, 28, -42, -118, -208]) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const offset = side * 13.4;
      tactilePads.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.105,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
  }
  addInstanced(roadFurniture, new THREE.BoxGeometry(1.0, 0.035, 1.5), tactileMat, tactilePads);

  // Street trees and planted verges: varied canopy sizes/colours, with shared geometry.
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x66503b, roughness: 0.96 });
  const canopyMats = [
    new THREE.MeshStandardMaterial({ color: 0x47764b, roughness: 0.92 }),
    new THREE.MeshStandardMaterial({ color: 0x5d8750, roughness: 0.94 }),
    new THREE.MeshStandardMaterial({ color: 0x78915a, roughness: 0.94 }),
  ];
  const trunks: InstanceTransform[] = [];
  const canopies: InstanceTransform[][] = [[], [], []];
  const planters: InstanceTransform[] = [];
  for (let z = 224, i = 0; z >= 112; z -= 28, i++) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const offset = side * 22.8;
      const x = cx + Math.cos(angle) * offset;
      const tz = z - Math.sin(angle) * offset;
      if (getRoadSurfaceAt(x, tz) !== 'gravel') continue;
      trunks.push({ x, y: 2.0, z: tz, scaleX: 0.78, scaleY: 1.0, scaleZ: 0.78 });
      canopies[i % 3].push({
        x, y: 4.35 + (i % 2) * 0.25, z: tz,
        scaleX: 1.45 + (i % 2) * 0.16,
        scaleY: 1.25,
        scaleZ: 1.42 + (i % 2) * 0.12,
      });
      planters.push({ x, y: 0.18, z: tz, scaleX: 1.0, scaleY: 1.0, scaleZ: 1.0 });
    }
  }
  addInstanced(roadFurniture, new THREE.CylinderGeometry(0.19, 0.28, 4.0, 7), trunkMat, trunks, true);
  const canopyGeo = new THREE.SphereGeometry(1, 9, 7);
  canopies.forEach((items, i) => addInstanced(roadFurniture, canopyGeo, canopyMats[i], items, true));
  addInstanced(
    roadFurniture,
    new THREE.BoxGeometry(2.2, 0.34, 2.2),
    new THREE.MeshStandardMaterial({ color: 0x777d73, roughness: 0.95 }),
    planters,
  );

  // Four-way traffic signal assemblies at the principal urban junctions.
  // The three lenses are visible as physical fixtures; signal timing remains decorative.
  const signalPoleMat = new THREE.MeshStandardMaterial({ color: 0x34424a, roughness: 0.48, metalness: 0.58 });
  const signalHousingMat = new THREE.MeshStandardMaterial({ color: 0x17212a, roughness: 0.55 });
  const redLensMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.42 });
  const amberLensMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, emissive: 0xf59e0b, emissiveIntensity: 0.24 });
  const greenLensMat = new THREE.MeshStandardMaterial({ color: 0x14532d, emissive: 0x22c55e, emissiveIntensity: 0.22 });
  const signalLocations = [
    { x: 0, z: 210 }, { x: 0, z: 125 }, { x: -96, z: 145 }, { x: 0, z: 330 },
  ];
  for (const junction of signalLocations) {
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        let z = junction.z + sz * 10.5;
        let x = junction.x === 0 ? roadCenterX(z) + sx * 16.5 : junction.x + sx * 12.2;
        for (let step = 0; step < 6 && getRoadSurfaceAt(x, z) !== 'gravel'; step++) {
          x += sx * 2.0;
          if (getRoadSurfaceAt(x, z) !== 'gravel') z += sz * 2.0;
        }
        if (getRoadSurfaceAt(x, z) !== 'gravel') continue;
        const assembly = new THREE.Group();
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 4.6, 8), signalPoleMat);
        pole.position.set(x, 2.3, z);
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.09, 0.09), signalPoleMat);
        arm.position.set(x - sx * 0.72, 4.45, z);
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.22, 0.38), signalHousingMat);
        housing.position.set(x - sx * 1.42, 3.78, z);
        const lenses = [redLensMat, amberLensMat, greenLensMat];
        lenses.forEach((mat, index) => {
          const lens = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 6), mat);
          lens.position.set(x - sx * 1.42, 4.16 - index * 0.38, z + 0.205);
          assembly.add(lens);
        });
        assembly.add(pole, arm, housing);
        roadFurniture.add(assembly);
      }
    }
  }

  // Drainage grates along kerb lines add scale and visual texture without adding collision bodies.
  const drainMat = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 0.82, metalness: 0.28 });
  const drains: InstanceTransform[] = [];
  for (let z = 218; z >= 126; z -= 23) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const offset = side * 13.65;
      drains.push({
        x: cx + Math.cos(angle) * offset,
        y: 0.255,
        z: z - Math.sin(angle) * offset,
        yaw: angle,
      });
    }
  }
  addInstanced(roadFurniture, new THREE.BoxGeometry(0.42, 0.025, 1.15), drainMat, drains);

  parent.add(roadFurniture);
}
