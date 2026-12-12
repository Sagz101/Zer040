import * as THREE from 'three';
import type { ProceduralBuildingSpec } from './proceduralCity';

/**
 * Adds a restrained, instanced facade pass to the streamed procedural city.
 * It is deliberately decorative: building footprints, colliders and navigation
 * remain owned by proceduralCity.ts.
 */
export function addProceduralWorldFacadeDetail(
  parent: THREE.Group,
  buildings: ProceduralBuildingSpec[],
): void {
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0x52798a,
    roughness: 0.2,
    metalness: 0.42,
    clearcoat: 0.8,
    clearcoatRoughness: 0.14,
  });
  const frame = new THREE.MeshStandardMaterial({ color: 0xb8b2a5, roughness: 0.68, metalness: 0.12 });
  const sill = new THREE.MeshStandardMaterial({ color: 0x5a6267, roughness: 0.62, metalness: 0.34 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x343b40, roughness: 0.78, metalness: 0.18 });
  const awning = new THREE.MeshStandardMaterial({ color: 0x9a4e32, roughness: 0.72 });
  const sign = new THREE.MeshStandardMaterial({ color: 0xd5b66b, roughness: 0.6, metalness: 0.12 });

  const panes: THREE.Matrix4[] = [];
  const frames: THREE.Matrix4[] = [];
  const sills: THREE.Matrix4[] = [];
  const roofUnits: THREE.Matrix4[] = [];
  const awnings: THREE.Matrix4[] = [];
  const shopSigns: THREE.Matrix4[] = [];
  const balconySlabs: THREE.Matrix4[] = [];
  const balconyRails: THREE.Matrix4[] = [];
  const acUnits: THREE.Matrix4[] = [];
  const solarPanels: THREE.Matrix4[] = [];
  const waterTanks: THREE.Matrix4[] = [];
  const roofSkylights: THREE.Matrix4[] = [];
  const facadeBands: THREE.Matrix4[] = [];
  const verticalFins: THREE.Matrix4[] = [];
  const entrancePortals: THREE.Matrix4[] = [];
  const rooftopAntennas: THREE.Matrix4[] = [];
  const parapetCaps: THREE.Matrix4[] = [];
  const verticalLouvers: THREE.Matrix4[] = [];
  const entryColumns: THREE.Matrix4[] = [];
  const shopShutters: THREE.Matrix4[] = [];
  const warehouseBays: THREE.Matrix4[] = [];
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0x66757c, roughness: 0.62, metalness: 0.42 });
  const acMat = new THREE.MeshStandardMaterial({ color: 0xd8dedf, roughness: 0.48, metalness: 0.24 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x102c46, roughness: 0.24, metalness: 0.68, emissive: 0x071b30, emissiveIntensity: 0.16 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0x343b3e, roughness: 0.66, metalness: 0.18 });
  const skylightMat = new THREE.MeshPhysicalMaterial({ color: 0x8ab7c5, roughness: 0.18, metalness: 0.28, clearcoat: 0.7 });
  const bandMat = new THREE.MeshStandardMaterial({ color: 0x8d9697, roughness: 0.72, metalness: 0.18 });
  const finMat = new THREE.MeshStandardMaterial({ color: 0x394b54, roughness: 0.48, metalness: 0.52 });
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x293b43, roughness: 0.42, metalness: 0.34 });
  const antennaMat = new THREE.MeshStandardMaterial({ color: 0x68777d, roughness: 0.42, metalness: 0.72 });
  const parapetMat = new THREE.MeshStandardMaterial({ color: 0x515e63, roughness: 0.66, metalness: 0.28 });
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x263e49, roughness: 0.36, metalness: 0.68 });
  const columnMat = new THREE.MeshStandardMaterial({ color: 0xd0c6b3, roughness: 0.74, metalness: 0.04 });
  const shutterMat = new THREE.MeshStandardMaterial({ color: 0x66747b, roughness: 0.58, metalness: 0.62 });
  const warehouseBayMat = new THREE.MeshStandardMaterial({ color: 0x39474d, roughness: 0.7, metalness: 0.48 });
  const dummy = new THREE.Object3D();

  const push = (
    target: THREE.Matrix4[],
    building: ProceduralBuildingSpec,
    lx: number, y: number, lz: number,
    sx: number, sy: number, sz: number,
    localYaw = 0,
  ) => {
    const c = Math.cos(building.rotY);
    const s = Math.sin(building.rotY);
    dummy.position.set(
      building.x + lx * c + lz * s,
      y,
      building.z - lx * s + lz * c,
    );
    dummy.rotation.set(0, building.rotY + localYaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    target.push(dummy.matrix.clone());
  };

  for (const building of buildings) {
    const { width, depth, height, archetype } = building;
    const floors = Math.min(12, Math.max(1, Math.floor((height - 1.8) / 2.9)));
    const colsFront = Math.min(8, Math.max(2, Math.floor((width - 1.2) / (archetype === 'skyscraper' ? 2.5 : 2.9))));
    const colsSide = Math.min(6, Math.max(2, Math.floor((depth - 1.2) / 2.8)));
    const frontZ = depth / 2 + 0.045;
    const sideX = width / 2 + 0.045;


    const windowW = archetype === 'warehouse' ? 0.72 : 0.92;
    const windowH = archetype === 'warehouse' ? 0.55 : 1.28;
    const firstFloor = archetype === 'warehouse' ? 3.1 : 2.05;
    const floorStep = archetype === 'warehouse' ? 3.8 : 2.9;

    // Roofline silhouettes are important at street and aerial camera distances.
    // Raised parapets, coping stones and corner returns stop large blocks reading
    // as unbroken rectangular slabs.
    const parapetH = archetype === 'warehouse' ? 0.72 : 0.48;
    const parapetT = archetype === 'warehouse' ? 0.28 : 0.2;
    push(parapetCaps, building, 0, height + parapetH * 0.5, depth / 2 - 0.08, width + 0.32, parapetH, parapetT);
    push(parapetCaps, building, 0, height + parapetH * 0.5, -depth / 2 + 0.08, width + 0.32, parapetH, parapetT);
    push(parapetCaps, building, width / 2 - 0.08, height + parapetH * 0.5, 0, parapetT, parapetH, depth + 0.32);
    push(parapetCaps, building, -width / 2 + 0.08, height + parapetH * 0.5, 0, parapetT, parapetH, depth + 0.32);

    // Architectural articulation: floor slabs, corner piers and recessed entrance portals
    // break the repeated-box silhouette while keeping all detail instanced for low draw cost.
    const bandCount = archetype === 'warehouse' ? 2 : Math.max(2, floors);
    for (let band = 0; band <= bandCount; band++) {
      const y = archetype === 'warehouse' ? 1.15 + band * Math.max(1, (height - 2.2) / bandCount) : 1.0 + band * floorStep;
      if (y > height - 0.25) continue;
      push(facadeBands, building, 0, y, frontZ + 0.035, width + 0.22, 0.12, 0.12);
      push(facadeBands, building, 0, y, -frontZ - 0.035, width + 0.22, 0.12, 0.12);
      push(facadeBands, building, sideX + 0.035, y, 0, 0.12, 0.12, depth + 0.22, Math.PI / 2);
      push(facadeBands, building, -sideX - 0.035, y, 0, 0.12, 0.12, depth + 0.22, Math.PI / 2);
    }
    for (const sx of [-1, 1]) {
      push(verticalFins, building, sx * (width / 2 - 0.18), height * 0.5, frontZ + 0.09, 0.22, height, 0.18);
      push(verticalFins, building, sx * (width / 2 - 0.18), height * 0.5, -frontZ - 0.09, 0.22, height, 0.18);
    }
    if (archetype !== 'warehouse') {
      push(entrancePortals, building, 0, 1.55, frontZ + 0.14, Math.min(2.8, width * 0.22), 3.1, 0.22);
      push(entrancePortals, building, 0, 3.16, frontZ + 0.17, Math.min(3.2, width * 0.26), 0.18, 0.3);
    }

    for (let floor = 0; floor < floors; floor++) {
      const y = firstFloor + floor * floorStep;
      if (y + windowH * 0.5 > height - 0.65) continue;
      for (let col = 0; col < colsFront; col++) {
        const x = -width / 2 + 0.9 + col * ((width - 1.8) / Math.max(1, colsFront - 1));
        for (const side of [-1, 1]) {
          const z = side * frontZ;
          push(panes, building, x, y, z, windowW, windowH, 0.065);
          const frameZ = z + side * 0.065;
          push(frames, building, x, y + windowH * 0.5, frameZ, windowW + 0.12, 0.065, 0.07);
          push(frames, building, x, y - windowH * 0.5, frameZ, windowW + 0.12, 0.065, 0.07);
          push(frames, building, x - windowW * 0.5, y, frameZ, 0.065, windowH, 0.07);
          push(frames, building, x + windowW * 0.5, y, frameZ, 0.065, windowH, 0.07);
          push(sills, building, x, y - windowH * 0.56, z + side * 0.085, windowW + 0.18, 0.075, 0.12);
        }
      }
      for (let col = 0; col < colsSide; col++) {
        const z = -depth / 2 + 0.9 + col * ((depth - 1.8) / Math.max(1, colsSide - 1));
        for (const side of [-1, 1]) {
          const x = side * sideX;
          push(panes, building, x, y, z, windowW, windowH, 0.065, Math.PI / 2);
          const frameX = x + side * 0.065;
          push(frames, building, frameX, y + windowH * 0.5, z, windowW + 0.12, 0.065, 0.07, Math.PI / 2);
          push(frames, building, frameX, y - windowH * 0.5, z, windowW + 0.12, 0.065, 0.07, Math.PI / 2);
          push(frames, building, frameX, y, z - windowW * 0.5, 0.065, windowH, 0.07, Math.PI / 2);
          push(frames, building, frameX, y, z + windowW * 0.5, 0.065, windowH, 0.07, Math.PI / 2);
          push(sills, building, x + side * 0.085, y - windowH * 0.56, z, windowW + 0.18, 0.075, 0.12, Math.PI / 2);
        }
      }
    }

    // Distinctive modern civic and commercial façades: deep vertical solar fins
    // create real shadow rhythm on taller buildings instead of repeating flat panes.
    if (archetype === 'skyscraper' || archetype === 'midrise') {
      const louverCount = Math.max(4, Math.min(12, Math.floor(width / 2.6)));
      for (let i = 0; i < louverCount; i++) {
        const x = -width * 0.43 + i * (width * 0.86 / Math.max(1, louverCount - 1));
        if (i % 2 === 0 || archetype === 'skyscraper') {
          push(verticalLouvers, building, x, height * 0.52, frontZ + 0.16, 0.11, height * 0.92, 0.34);
        }
      }
    }

    // Ground-floor commercial frontage on urban blocks creates recognisable street life.
    if (archetype === 'urbanBlock' || archetype === 'midrise') {
      const shopCount = Math.max(2, Math.min(6, Math.floor(width / 3.4)));
      for (let i = 0; i < shopCount; i++) {
        const x = -width / 2 + (i + 0.5) * (width / shopCount);
        push(panes, building, x, 1.45, frontZ + 0.02, width / shopCount * 0.68, 1.55, 0.09);
        push(awnings, building, x, 2.42, frontZ + 0.38, width / shopCount * 0.9, 0.16, 0.72);
        push(shopSigns, building, x, 3.0, frontZ + 0.11, width / shopCount * 0.82, 0.24, 0.08);
        // Recessed roller shutters and robust shop piers make the frontage read
        // as a usable commercial building, not a single uninterrupted wall.
        push(shopShutters, building, x, 1.28, frontZ + 0.13, width / shopCount * 0.62, 1.72, 0.1);
        if (i > 0) push(entryColumns, building, -width / 2 + i * (width / shopCount), 1.65, frontZ + 0.28, 0.22, 3.3, 0.34);
      }
      push(entryColumns, building, -width / 2 + 0.18, 1.65, frontZ + 0.28, 0.26, 3.3, 0.34);
      push(entryColumns, building, width / 2 - 0.18, 1.65, frontZ + 0.28, 0.26, 3.3, 0.34);
    }

    if (archetype === 'warehouse') {
      const bayCount = Math.max(1, Math.min(5, Math.floor(width / 6.2)));
      for (let bay = 0; bay < bayCount; bay++) {
        const x = -width * 0.38 + (bay + 0.5) * (width * 0.76 / bayCount);
        const bayW = width * 0.76 / bayCount * 0.72;
        push(warehouseBays, building, x, Math.min(3.2, height * 0.28), frontZ + 0.12, bayW, Math.min(5.2, height * 0.48), 0.18);
      }
    }

    // Mid-rise and mixed-use blocks gain balconies and visible external services.
    if (archetype === 'midrise' || archetype === 'urbanBlock') {
      const balconyCount = Math.max(1, Math.floor(colsFront / 2));
      for (let floor = 1; floor < floors; floor += 2) {
        const y = firstFloor + floor * floorStep;
        for (let col = 0; col < balconyCount; col++) {
          const x = -width * 0.34 + col * (width * 0.68 / Math.max(1, balconyCount - 1));
          if ((Math.round(building.x * 3 + building.z * 5 + floor * 7 + col) & 1) !== 0) continue;
          push(balconySlabs, building, x, y - 0.66, frontZ + 0.48, 1.42, 0.13, 0.82);
          push(balconyRails, building, x, y - 0.12, frontZ + 0.83, 1.42, 0.82, 0.075);
          push(balconyRails, building, x - 0.68, y - 0.12, frontZ + 0.48, 0.075, 0.82, 0.7);
          push(balconyRails, building, x + 0.68, y - 0.12, frontZ + 0.48, 0.075, 0.82, 0.7);
        }
      }
      if (height > 8) {
        for (let floor = 0; floor < floors; floor += 2) {
          const y = firstFloor + floor * floorStep - 0.15;
          const side = floor % 2 === 0 ? 1 : -1;
          push(acUnits, building, side * (width / 2 + 0.18), y, -depth * 0.22, 0.72, 0.46, 0.62, Math.PI / 2);
        }
      }
    }

    // Solar arrays and water storage reflect common rooftop infrastructure in Malawi's urban districts.
    const panelCount = archetype === 'warehouse' ? 4 : archetype === 'skyscraper' ? 2 : 2;
    for (let panel = 0; panel < panelCount; panel++) {
      const px = (panel - (panelCount - 1) / 2) * Math.min(2.25, width / (panelCount + 1));
      push(solarPanels, building, px, height + 0.82, -depth * 0.18, 1.72, 0.11, 1.05, -0.16);
    }
    if (archetype === 'urbanBlock' || archetype === 'midrise') {
      push(waterTanks, building, width * 0.27, height + 0.82, depth * 0.24, 1.12, 1.32, 1.12);
    }
    if (archetype === 'warehouse') {
      for (const offset of [-0.28, 0, 0.28]) {
        push(roofSkylights, building, width * offset, height + 0.18, 0, Math.min(2.8, width * 0.2), 0.18, depth * 0.56);
      }
    }

    // Rooftop plant, parapet, aerials and access core break up otherwise flat roof silhouettes.
    push(rooftopAntennas, building, -width * 0.34, height + 1.45, depth * 0.22, 0.055, 2.1, 0.055);
    push(rooftopAntennas, building, -width * 0.34, height + 2.5, depth * 0.22, 0.42, 0.055, 0.055);
    push(rooftopAntennas, building, width * 0.34, height + 0.9, -depth * 0.22, 0.045, 1.0, 0.045);
    push(roofUnits, building, -width * 0.22, height + 0.38, -depth * 0.12, Math.min(3.2, width * 0.28), 0.72, Math.min(2.6, depth * 0.25));
    push(roofUnits, building, width * 0.2, height + 0.28, depth * 0.16, Math.min(2.1, width * 0.2), 0.52, Math.min(1.8, depth * 0.18));
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, matrices: THREE.Matrix4[]) => {
    if (!matrices.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    parent.add(mesh);
  };

  add(new THREE.BoxGeometry(1, 1, 1), glass, panes);
  add(new THREE.BoxGeometry(1, 1, 1), frame, frames);
  add(new THREE.BoxGeometry(1, 1, 1), sill, sills);
  add(new THREE.BoxGeometry(1, 1, 1), roof, roofUnits);
  add(new THREE.BoxGeometry(1, 1, 1), awning, awnings);
  add(new THREE.BoxGeometry(1, 1, 1), sign, shopSigns);
  add(new THREE.BoxGeometry(1, 1, 1), balconyMat, balconySlabs);
  add(new THREE.BoxGeometry(1, 1, 1), balconyMat, balconyRails);
  add(new THREE.BoxGeometry(1, 1, 1), acMat, acUnits);
  add(new THREE.BoxGeometry(1, 1, 1), solarMat, solarPanels);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), tankMat, waterTanks);
  add(new THREE.BoxGeometry(1, 1, 1), skylightMat, roofSkylights);
  add(new THREE.BoxGeometry(1, 1, 1), bandMat, facadeBands);
  add(new THREE.BoxGeometry(1, 1, 1), finMat, verticalFins);
  add(new THREE.BoxGeometry(1, 1, 1), portalMat, entrancePortals);
  add(new THREE.BoxGeometry(1, 1, 1), antennaMat, rooftopAntennas);
  add(new THREE.BoxGeometry(1, 1, 1), parapetMat, parapetCaps);
  add(new THREE.BoxGeometry(1, 1, 1), louverMat, verticalLouvers);
  add(new THREE.BoxGeometry(1, 1, 1), columnMat, entryColumns);
  add(new THREE.BoxGeometry(1, 1, 1), shutterMat, shopShutters);
  add(new THREE.BoxGeometry(1, 1, 1), warehouseBayMat, warehouseBays);
}
