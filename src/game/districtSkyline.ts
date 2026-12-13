import * as THREE from 'three';

type TowerSpec = {
  x: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  district: 'civic' | 'commercial' | 'residential' | 'industrial' | 'airfield';
  profile: 'slab' | 'setback' | 'warehouse' | 'compound' | 'tower';
};

/**
 * Distant skyline architecture is deliberately separate from collision geometry.
 * It replaces anonymous box proxies with district-coded silhouettes and keeps
 * the skyline to a small number of instanced draw calls.
 */
export function addLilongweDistrictSkyline(parent: THREE.Group): void {
  const specs: TowerSpec[] = [
    { x: -44, z: 210, width: 14, height: 52, depth: 14, district: 'civic', profile: 'tower' },
    { x: -62, z: 260, width: 24, height: 16, depth: 18, district: 'civic', profile: 'slab' },
    { x: 34, z: 214, width: 16, height: 22, depth: 14, district: 'commercial', profile: 'slab' },
    { x: 52, z: 214, width: 14, height: 28, depth: 14, district: 'commercial', profile: 'setback' },
    { x: -34, z: 162, width: 14, height: 18, depth: 16, district: 'commercial', profile: 'slab' },
    { x: -58, z: 162, width: 14, height: 25, depth: 14, district: 'commercial', profile: 'setback' },
    { x: 34, z: 162, width: 14, height: 20, depth: 16, district: 'commercial', profile: 'slab' },
    { x: 56, z: 162, width: 14, height: 24, depth: 14, district: 'commercial', profile: 'setback' },
    { x: -72, z: 122, width: 12, height: 21, depth: 12, district: 'civic', profile: 'slab' },
    { x: 56, z: 118, width: 14, height: 23, depth: 14, district: 'commercial', profile: 'setback' },
    { x: 112, z: 190, width: 14, height: 15, depth: 16, district: 'residential', profile: 'compound' },
    { x: 132, z: 190, width: 14, height: 21, depth: 14, district: 'residential', profile: 'compound' },
    { x: 114, z: 142, width: 14, height: 18, depth: 16, district: 'residential', profile: 'compound' },
    { x: 132, z: 142, width: 14, height: 24, depth: 14, district: 'commercial', profile: 'setback' },
    { x: 132, z: 96, width: 14, height: 18, depth: 14, district: 'residential', profile: 'compound' },
    { x: -124, z: 140, width: 8, height: 12, depth: 16, district: 'industrial', profile: 'warehouse' },
    { x: -144, z: 165, width: 14, height: 9, depth: 22, district: 'industrial', profile: 'warehouse' },
    { x: -132, z: 216, width: 16, height: 9, depth: 18, district: 'industrial', profile: 'warehouse' },
    { x: -108, z: 122, width: 22, height: 15, depth: 4, district: 'industrial', profile: 'warehouse' },
    { x: 56, z: 66, width: 14, height: 18, depth: 14, district: 'residential', profile: 'compound' },
    { x: -118, z: -42, width: 20, height: 10, depth: 22, district: 'industrial', profile: 'warehouse' },
    { x: -40, z: -412, width: 9, height: 14, depth: 9, district: 'airfield', profile: 'tower' },
    { x: -42, z: -455, width: 20, height: 9, depth: 24, district: 'airfield', profile: 'warehouse' },
  ];

  const materials = {
    civic: new THREE.MeshStandardMaterial({ color: 0x9aa8ae, roughness: 0.58, metalness: 0.28 }),
    commercial: new THREE.MeshStandardMaterial({ color: 0x547b91, roughness: 0.28, metalness: 0.42 }),
    residential: new THREE.MeshStandardMaterial({ color: 0xc5a77e, roughness: 0.88 }),
    industrial: new THREE.MeshStandardMaterial({ color: 0x737b7d, roughness: 0.82, metalness: 0.16 }),
    airfield: new THREE.MeshStandardMaterial({ color: 0x9a9b92, roughness: 0.78 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x263641, roughness: 0.56, metalness: 0.38 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x9ac8d7, roughness: 0.22, metalness: 0.48, emissive: 0x163746, emissiveIntensity: 0.12 }),
    warmWindows: new THREE.MeshStandardMaterial({ color: 0xf2bd6a, roughness: 0.34, emissive: 0xb56b2a, emissiveIntensity: 0.55 }),
    coolWindows: new THREE.MeshStandardMaterial({ color: 0x8ed8e8, roughness: 0.3, emissive: 0x1b809b, emissiveIntensity: 0.42 }),
  };

  const batches = new Map<THREE.Material, THREE.Matrix4[]>();
  const dummy = new THREE.Object3D();
  const add = (material: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) => {
    const list = batches.get(material) ?? [];
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    list.push(dummy.matrix.clone());
    batches.set(material, list);
  };

  for (const b of specs) {
    const { x, z, width: w, height: h, depth: d, district, profile } = b;
    const body = materials[district];
    const podiumH = profile === 'warehouse' ? 1.1 : Math.min(3.4, h * 0.18);
    add(materials.dark, x, podiumH / 2, z, w * 1.08, podiumH, d * 1.08);
    add(body, x, podiumH + (h - podiumH) / 2, z, w, h - podiumH, d);

    if (profile === 'tower' || profile === 'setback') {
      add(materials.glass, x, podiumH + h * 0.56, z, w * 0.78, h * 0.42, d * 0.78);
      add(materials.dark, x, h + 0.5, z, w * 0.9, 0.8, d * 0.9);
      add(materials.dark, x, h + 1.5, z, 0.24, 2.2, 0.24);
      for (const side of [-1, 1]) {
        add(materials.coolWindows, x + side * (w * 0.5 + 0.03), h * 0.48, z, 0.06, h * 0.68, d * 0.68);
      }
    } else if (profile === 'slab') {
      for (let floor = 1; floor < Math.max(2, Math.floor(h / 4)); floor++) {
        add(materials.glass, x, floor * 4, z + d * 0.5 + 0.035, w * 0.82, 0.72, 0.07);
      }
      add(materials.dark, x, h + 0.28, z, w * 0.78, 0.56, d * 0.78);
    } else if (profile === 'compound') {
      for (let floor = 1; floor < Math.max(2, Math.floor(h / 3.5)); floor++) {
        add(materials.warmWindows, x, floor * 3.2, z + d * 0.5 + 0.035, w * 0.58, 0.72, 0.06);
      }
      add(materials.dark, x, h + 0.35, z, w * 0.9, 0.7, d * 0.9);
    } else if (profile === 'warehouse') {
      const roofY = h + 0.18;
      add(materials.dark, x, roofY, z, w * 1.04, 0.36, d * 1.04);
      for (let bay = -2; bay <= 2; bay++) {
        add(materials.glass, x + bay * (w * 0.28), h * 0.42, z + d * 0.5 + 0.04, Math.max(0.5, w * 0.11), h * 0.46, 0.08);
      }
    }

    // Horizontal floor bands and vertical corner fins make the silhouette legible at distance.
    if (profile !== 'warehouse') {
      const bandCount = Math.max(2, Math.min(7, Math.floor(h / 8)));
      for (let band = 1; band <= bandCount; band++) {
        const y = podiumH + (h - podiumH) * (band / (bandCount + 1));
        add(materials.dark, x, y, z + d * 0.5 + 0.08, w * 1.04, 0.11, 0.12);
      }
      for (const side of [-1, 1]) {
        add(materials.dark, x + side * (w * 0.46), h * 0.5, z + d * 0.5 + 0.1, 0.16, h * 0.92, 0.18);
      }
    }
  }

  const geometry = new THREE.BoxGeometry(1, 1, 1);
  for (const [material, matrices] of batches) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    parent.add(mesh);
  }
}
