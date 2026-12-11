import * as THREE from 'three';
import { roadCenterX, roadTangentAngle } from './worldData';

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

  for (let z = 224; z >= 112; z -= 28) {
    const angle = roadTangentAngle(z);
    const cx = roadCenterX(z);
    for (const side of [-1, 1]) {
      const px = cx + Math.cos(angle) * side * 15.8;
      const pz = z - Math.sin(angle) * side * 15.8;
      const armYaw = angle + (side > 0 ? Math.PI : 0);
      const lampOffset = 0.82;
      poles.push({ x: px, y: 3.15, z: pz });
      arms.push({ x: px, y: 6.22, z: pz, yaw: armYaw });
      lamps.push({
        x: px + Math.cos(armYaw) * lampOffset,
        y: 6.12,
        z: pz - Math.sin(armYaw) * lampOffset,
        yaw: armYaw,
      });
    }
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

  parent.add(roadFurniture);
}
