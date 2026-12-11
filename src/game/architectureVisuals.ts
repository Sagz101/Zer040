import * as THREE from 'three';

export interface OfficeFacadeSpec {
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

/**
 * Instanced architectural detailing for the capital-centre office blocks.
 * Geometry is decorative only; it deliberately leaves building footprints and colliders untouched.
 */
export function addCapitalOfficeFacadeDetail(parent: THREE.Group, offices: OfficeFacadeSpec[]): void {
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x263b4b,
    roughness: 0.38,
    metalness: 0.62,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9dc5d7,
    roughness: 0.16,
    metalness: 0.46,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    emissive: 0x102b3b,
    emissiveIntensity: 0.12,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xd6e0e6,
    roughness: 0.58,
    metalness: 0.22,
  });
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x526b7b,
    roughness: 0.42,
    metalness: 0.58,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x344553,
    roughness: 0.68,
    metalness: 0.48,
  });

  const frames: THREE.Matrix4[] = [];
  const panes: THREE.Matrix4[] = [];
  const bands: THREE.Matrix4[] = [];
  const fins: THREE.Matrix4[] = [];
  const roofUnits: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const push = (
    target: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    sx: number,
    sy: number,
    sz: number,
    rotationY = 0,
  ) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotationY, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    target.push(dummy.matrix.clone());
  };

  for (const office of offices) {
    const { x, z, width, height, depth } = office;
    const floors = Math.max(2, Math.floor((height - 3.5) / 3.25));
    const columnsFront = Math.max(2, Math.floor((width - 2) / 3.5));
    const columnsSide = Math.max(2, Math.floor((depth - 2) / 3.5));

    for (let floor = 0; floor < floors; floor++) {
      const y = 4.1 + floor * 3.25;
      if (y + 1.9 > height - 0.7) continue;

      for (let col = 0; col < columnsFront; col++) {
        const px = x - ((columnsFront - 1) * 3.5) / 2 + col * 3.5;
        for (const side of [-1, 1]) {
          const pz = z + side * (depth / 2 + 0.105);
          push(frames, px, y, pz, 2.72, 2.02, 0.16);
          push(panes, px, y, pz + side * 0.09, 2.38, 1.66, 0.055);
        }
      }

      for (let col = 0; col < columnsSide; col++) {
        const pz = z - ((columnsSide - 1) * 3.5) / 2 + col * 3.5;
        for (const side of [-1, 1]) {
          const px = x + side * (width / 2 + 0.105);
          push(frames, px, y, pz, 2.72, 2.02, 0.16, Math.PI / 2);
          push(panes, px + side * 0.09, y, pz, 2.38, 1.66, 0.055, Math.PI / 2);
        }
      }
    }

    for (let y = 3.0; y < height - 0.8; y += 3.25) {
      for (const side of [-1, 1]) {
        push(bands, x, y, z + side * (depth / 2 + 0.12), width + 0.5, 0.14, 0.22);
        push(bands, x + side * (width / 2 + 0.12), y, z, 0.22, 0.14, depth + 0.5);
      }
    }

    for (const side of [-1, 1]) {
      const px = x + side * (width / 2 + 0.13);
      push(fins, px, height / 2, z, 0.22, height - 0.6, depth + 0.42);
    }
    for (const side of [-1, 1]) {
      const pz = z + side * (depth / 2 + 0.13);
      push(fins, x, height / 2, pz, width + 0.42, height - 0.6, 0.22);
    }

    // Roof-top mechanical plant gives the skyline a more believable serviced-building profile.
    for (const offset of [-width * 0.24, width * 0.24]) {
      push(roofUnits, x + offset, height + 0.62, z, 2.3, 1.0, 1.8);
    }
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };

  add(new THREE.BoxGeometry(1, 1, 1), frameMat, frames);
  add(new THREE.BoxGeometry(1, 1, 1), glassMat, panes);
  add(new THREE.BoxGeometry(1, 1, 1), bandMat, bands);
  add(new THREE.BoxGeometry(1, 1, 1), finMat, fins);
  add(new THREE.BoxGeometry(1, 1, 1), roofMat, roofUnits);
}


export interface WarehouseFacadeSpec {
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

/** Adds loading-bay shutters, dock bumpers, safety bollards and wall lights to freight halls. */
export function addWarehouseFacadeDetail(parent: THREE.Group, warehouses: WarehouseFacadeSpec[]): void {
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x34424d, roughness: 0.55, metalness: 0.58 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x9ba7ae, roughness: 0.48, metalness: 0.62 });
  const slatMat = new THREE.MeshStandardMaterial({ color: 0x596873, roughness: 0.56, metalness: 0.5 });
  const safetyMat = new THREE.MeshStandardMaterial({ color: 0xe3a321, roughness: 0.58, metalness: 0.18 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffedc2,
    emissive: 0xffc66b,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const frameMatrices: THREE.Matrix4[] = [];
  const shutterMatrices: THREE.Matrix4[] = [];
  const slatMatrices: THREE.Matrix4[] = [];
  const bumperMatrices: THREE.Matrix4[] = [];
  const bollardMatrices: THREE.Matrix4[] = [];
  const lampMatrices: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const push = (target: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    target.push(dummy.matrix.clone());
  };

  for (const hall of warehouses) {
    const bays = Math.max(2, Math.min(4, Math.floor(hall.width / 4.2)));
    const frontZ = hall.z + hall.depth / 2 + 0.12;
    for (let bay = 0; bay < bays; bay++) {
      const x = hall.x - ((bays - 1) * 3.8) / 2 + bay * 3.8;
      const doorY = Math.min(3.7, hall.height * 0.42);
      push(frameMatrices, x, doorY, frontZ, 3.25, 3.95, 0.24);
      push(shutterMatrices, x, doorY, frontZ + 0.14, 2.88, 3.58, 0.12);
      for (let slat = 0; slat < 9; slat++) {
        push(slatMatrices, x, doorY - 1.55 + slat * 0.38, frontZ + 0.22, 2.82, 0.045, 0.035);
      }
      push(bumperMatrices, x, 0.22, frontZ + 0.65, 3.3, 0.28, 1.05);
      for (const side of [-1, 1]) {
        push(bollardMatrices, x + side * 1.78, 0.48, frontZ + 0.34, 0.18, 0.96, 0.18);
      }
      push(lampMatrices, x, doorY + 2.45, frontZ + 0.18, 0.55, 0.22, 0.12);
    }
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  add(new THREE.BoxGeometry(1, 1, 1), frameMat, frameMatrices);
  add(new THREE.BoxGeometry(1, 1, 1), shutterMat, shutterMatrices);
  add(new THREE.BoxGeometry(1, 1, 1), slatMat, slatMatrices);
  add(new THREE.BoxGeometry(1, 1, 1), frameMat, bumperMatrices);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), safetyMat, bollardMatrices);
  add(new THREE.BoxGeometry(1, 1, 1), lampMat, lampMatrices);
}


export interface ApartmentFacadeSpec {
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
}

/** Fine mullions, balcony edge bands and discreet rooftop plant for the Eastbank residences. */
export function addEastbankFacadeDetail(parent: THREE.Group, apartments: ApartmentFacadeSpec[]): void {
  const mullionMat = new THREE.MeshStandardMaterial({
    color: 0x315465,
    roughness: 0.32,
    metalness: 0.64,
  });
  const balconyMat = new THREE.MeshStandardMaterial({
    color: 0xd8d2c5,
    roughness: 0.62,
    metalness: 0.12,
  });
  const plantMat = new THREE.MeshStandardMaterial({
    color: 0x46545d,
    roughness: 0.58,
    metalness: 0.48,
  });
  const mullions: THREE.Matrix4[] = [];
  const transoms: THREE.Matrix4[] = [];
  const balconyEdges: THREE.Matrix4[] = [];
  const roofPlant: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const push = (target: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    target.push(dummy.matrix.clone());
  };

  for (const apt of apartments) {
    const { x, z, width, height, depth } = apt;
    const front = depth * 0.37;
    const side = width * 0.48;
    const columns = Math.max(2, Math.floor(width / 3.2));
    for (let i = 0; i <= columns; i++) {
      const px = x - width * 0.43 + (width * 0.86 * i) / columns;
      for (const face of [-1, 1]) {
        push(mullions, px, height * 0.58, z + face * front, 0.105, height * 0.62, 0.16);
      }
    }
    for (const floor of [0.34, 0.68]) {
      for (const face of [-1, 1]) {
        push(transoms, x, height * floor, z + face * front, width * 0.92, 0.12, 0.2);
        push(transoms, x + face * side, height * floor, z, 0.2, 0.12, depth * 0.82);
      }
    }

    // A restrained balcony fascia on the street-facing elevation, with slim end returns.
    push(balconyEdges, x, height * 0.46, z + depth * 0.43, width + 0.65, 0.2, 0.42);
    for (const face of [-1, 1]) {
      push(balconyEdges, x + face * (width / 2 + 0.2), height * 0.46, z + depth * 0.2, 0.18, 0.2, depth * 0.48);
    }
    for (const offset of [-width * 0.22, width * 0.22]) {
      push(roofPlant, x + offset, height + 0.72, z, 1.7, 1.15, 1.35);
    }
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
  };
  add(new THREE.BoxGeometry(1, 1, 1), mullionMat, mullions);
  add(new THREE.BoxGeometry(1, 1, 1), mullionMat, transoms);
  add(new THREE.BoxGeometry(1, 1, 1), balconyMat, balconyEdges);
  add(new THREE.BoxGeometry(1, 1, 1), plantMat, roofPlant);
}
