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
