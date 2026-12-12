import * as THREE from 'three';
import type { ProceduralBuildingSpec } from './proceduralCity';

/**
 * Adds recognisable district silhouettes to the streamed city. These are instanced
 * meshes, so the added detail remains inexpensive and does not change collision
 * footprints, road navigation or building placement.
 */
export function addDistrictSignatureArchitecture(parent: THREE.Group, buildings: ProceduralBuildingSpec[]): void {
  const awningMat = new THREE.MeshStandardMaterial({ color: 0xb95e37, roughness: 0.76 });
  const awningAltMat = new THREE.MeshStandardMaterial({ color: 0xe5bd79, roughness: 0.72 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x344653, roughness: 0.52, metalness: 0.55 });
  const plasterMat = new THREE.MeshStandardMaterial({ color: 0xc9bda7, roughness: 0.88 });
  const gateMat = new THREE.MeshStandardMaterial({ color: 0x303b40, roughness: 0.58, metalness: 0.42 });
  const civicGlass = new THREE.MeshPhysicalMaterial({ color: 0x8bb8c9, roughness: 0.2, metalness: 0.48, clearcoat: 0.8 });
  const safetyMat = new THREE.MeshStandardMaterial({ color: 0xd69a28, roughness: 0.65 });
  const awnings: THREE.Matrix4[] = [];
  const awningPosts: THREE.Matrix4[] = [];
  const shopBands: THREE.Matrix4[] = [];
  const compoundWalls: THREE.Matrix4[] = [];
  const compoundPiers: THREE.Matrix4[] = [];
  const compoundGates: THREE.Matrix4[] = [];
  const civicFins: THREE.Matrix4[] = [];
  const civicBands: THREE.Matrix4[] = [];
  const civicCrowns: THREE.Matrix4[] = [];
  const hangarDoors: THREE.Matrix4[] = [];
  const hangarFrames: THREE.Matrix4[] = [];
  const hangarSlats: THREE.Matrix4[] = [];
  const hangarBollards: THREE.Matrix4[] = [];
  const marketBladeSigns: THREE.Matrix4[] = [];
  const shopSecurityGrilles: THREE.Matrix4[] = [];
  const residentialCanopies: THREE.Matrix4[] = [];
  const civicPorticos: THREE.Matrix4[] = [];
  const balconySlabs: THREE.Matrix4[] = [];
  const balconyRails: THREE.Matrix4[] = [];
  const facadePilasters: THREE.Matrix4[] = [];
  const rooftopPlant: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  const push = (out: THREE.Matrix4[], b: ProceduralBuildingSpec, x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) => {
    const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
    dummy.position.set(b.x + x * c + z * s, y, b.z - x * s + z * c);
    dummy.rotation.set(0, b.rotY + yaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    out.push(dummy.matrix.clone());
  };

  for (const b of buildings) {
    const { width: w, depth: d, height: h, archetype } = b;
    // Old Town market streets: deep shade canopies, striped valances, posts and shop fascia.
    if (b.z > 245 && b.z < 410 && (archetype === 'urbanBlock' || archetype === 'midrise')) {
      const count = Math.max(2, Math.min(5, Math.floor(w / 4)));
      for (let i = 0; i < count; i++) {
        const x = -w * 0.42 + (i + 0.5) * (w * 0.84 / count);
        const span = w * 0.84 / count;
        push(awnings, b, x, 3.25, d / 2 + 1.0, span * 0.94, 0.18, 2.1, -0.08);
        push(shopBands, b, x, 2.78, d / 2 + 1.0, span * 0.9, 0.22, 0.12);
        // Suspended blade signs and security grilles give market frontages a layered street profile.
        if (i % 2 === 0) {
          push(marketBladeSigns, b, x + span * 0.43, 2.45, d / 2 + 1.35, 0.12, 1.05, 0.78);
          push(marketBladeSigns, b, x + span * 0.43, 3.02, d / 2 + 1.35, 0.22, 0.12, 0.86);
        }
        for (let bar = -2; bar <= 2; bar++) {
          push(shopSecurityGrilles, b, x + bar * span * 0.12, 1.42, d / 2 + 0.16, 0.035, 1.48, 0.035);
        }
        for (const side of [-1, 1]) push(awningPosts, b, x + side * span * 0.43, 1.55, d / 2 + 1.75, 0.11, 3.1, 0.11);
      }
    }

    // Southgate residential compounds: perimeter walls, piers and a gated driveway.
    if (b.z > 405 && archetype === 'urbanBlock' && h < 15 && w > 8 && d > 8) {
      const ox = w / 2 + 1.2, oz = d / 2 + 1.2, wallH = 1.65, t = 0.32;
      push(compoundWalls, b, -ox, wallH / 2, 0, t, wallH, d + 2.4);
      push(compoundWalls, b, ox, wallH / 2, 0, t, wallH, d + 2.4);
      push(compoundWalls, b, 0, wallH / 2, -oz, w + 2.4, wallH, t);
      // Leave a central vehicle entrance on the street-facing side.
      push(compoundWalls, b, -(w * 0.24 + 1.1), wallH / 2, oz, w * 0.48 - 1.8, wallH, t);
      push(compoundWalls, b, w * 0.24 + 1.1, wallH / 2, oz, w * 0.48 - 1.8, wallH, t);
      for (const x of [-w * 0.24 - 0.8, w * 0.24 + 0.8]) {
        push(compoundPiers, b, x, 1.35, oz, 0.72, 2.7, 0.72);
        push(compoundGates, b, x, 1.15, oz + 0.18, 0.12, 1.9, 0.12);
      }
      push(compoundGates, b, 0, 2.45, oz, w * 0.48 + 1.6, 0.22, 0.42);
    }

    // Residential and mixed-use blocks gain projecting shade hoods over selected upper windows.
    if (archetype === 'midrise' && h > 10) {
      const count = Math.max(2, Math.min(6, Math.floor(w / 3.4)));
      for (let i = 0; i < count; i++) {
        const x = -w * 0.38 + i * (w * 0.76 / Math.max(1, count - 1));
        for (let floor = 1; floor < Math.min(5, Math.floor(h / 3.2)); floor += 2) {
          push(residentialCanopies, b, x, 2.05 + floor * 2.9, d / 2 + 0.28, Math.min(2.25, w / count * 0.78), 0.12, 0.68);
        }
      }
    }

    // Mid-rise mixed-use buildings receive projecting balconies, metal rails and vertical facade piers.
    if (archetype === 'midrise' && h > 12 && w > 9) {
      const floors = Math.min(7, Math.floor((h - 2) / 3.2));
      const bays = Math.max(2, Math.min(5, Math.floor(w / 3.8)));
      for (let floor = 1; floor < floors; floor++) {
        for (let bay = 0; bay < bays; bay++) {
          const x = -w * 0.36 + bay * (w * 0.72 / Math.max(1, bays - 1));
          const y = 1.9 + floor * 3.05;
          if ((bay + floor) % 2 === 0) {
            push(balconySlabs, b, x, y, d / 2 + 0.72, Math.min(2.15, w / bays * 0.72), 0.16, 1.3);
            push(balconyRails, b, x, y + 0.55, d / 2 + 1.28, Math.min(2.15, w / bays * 0.72), 0.08, 0.08);
            push(balconyRails, b, x - Math.min(1.0, w / bays * 0.34), y + 0.28, d / 2 + 1.28, 0.08, 0.55, 0.08);
            push(balconyRails, b, x + Math.min(1.0, w / bays * 0.34), y + 0.28, d / 2 + 1.28, 0.08, 0.55, 0.08);
          }
        }
      }
      for (let bay = 0; bay <= bays; bay++) {
        const x = -w * 0.42 + bay * (w * 0.84 / bays);
        push(facadePilasters, b, x, h / 2, d / 2 + 0.14, 0.13, Math.max(3, h - 1), 0.16);
      }
      // A screened rooftop plant zone gives the roofline a less generic silhouette.
      push(rooftopPlant, b, w * 0.23, h + 0.7, 0, Math.min(2.8, w * 0.22), 1.25, Math.min(2.6, d * 0.3));
      push(rooftopPlant, b, -w * 0.22, h + 0.45, 0, Math.min(2.2, w * 0.18), 0.75, Math.min(2.4, d * 0.28));
    }

    // Civic centre: strong vertical fins, podium bands and a roof crown.
    if (archetype === 'skyscraper' && b.z > 230 && b.z < 420) {
      for (const side of [-1, 1]) {
        for (let i = -1; i <= 1; i++) push(civicFins, b, i * w * 0.31, h / 2, side * (d / 2 + 0.16), 0.34, h - 1.2, 0.3);
        push(civicBands, b, 0, 3.6, side * (d / 2 + 0.22), w + 0.9, 0.34, 0.44);
        push(civicBands, b, 0, h * 0.56, side * (d / 2 + 0.22), w + 0.55, 0.22, 0.36);
      }
      push(civicCrowns, b, 0, h + 0.65, 0, w * 0.72, 1.25, d * 0.72);
      // Deep entrance canopy and paired piers establish a readable public-facing entrance.
      push(civicPorticos, b, 0, 3.35, d / 2 + 1.2, Math.min(w * 0.78, 13), 0.34, 2.8);
      for (const side of [-1, 1]) push(civicPorticos, b, side * Math.min(w * 0.34, 5.2), 1.7, d / 2 + 2.25, 0.48, 3.4, 0.48);
    }

    // Chisamba airfield and freight district: large sliding hangar doors and safety apron.
    if (archetype === 'warehouse' && (b.z < -300 || b.x < -90)) {
      const bays = Math.max(1, Math.min(3, Math.floor(w / 8)));
      for (let i = 0; i < bays; i++) {
        const x = -w * 0.34 + (i + 0.5) * (w * 0.68 / bays);
        const doorW = Math.min(7.2, w * 0.68 / bays - 0.8);
        const doorH = Math.min(5.8, h * 0.72);
        const front = d / 2 + 0.18;
        push(hangarFrames, b, x, doorH / 2 + 0.45, front, doorW + 0.55, doorH + 0.65, 0.28);
        push(hangarDoors, b, x, doorH / 2 + 0.45, front + 0.16, doorW, doorH, 0.12);
        for (let slat = 0; slat < 12; slat++) push(hangarSlats, b, x, 0.8 + slat * (doorH - 0.7) / 11, front + 0.24, doorW * 0.96, 0.055, 0.045);
        for (const side of [-1, 1]) push(hangarBollards, b, x + side * (doorW / 2 + 0.48), 0.55, front + 0.75, 0.22, 1.1, 0.22);
      }
    }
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
  const box = new THREE.BoxGeometry(1, 1, 1);
  add(box, awningMat, awnings);
  add(box, awningAltMat, shopBands);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), steelMat, awningPosts);
  add(box, plasterMat, compoundWalls);
  add(box, gateMat, compoundPiers);
  add(box, gateMat, compoundGates);
  add(box, steelMat, civicFins);
  add(box, civicGlass, civicBands);
  add(box, steelMat, civicCrowns);
  add(box, steelMat, hangarFrames);
  add(box, new THREE.MeshStandardMaterial({ color: 0x7b8990, roughness: 0.5, metalness: 0.48 }), hangarDoors);
  add(box, gateMat, hangarSlats);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1, 8), safetyMat, hangarBollards);
  add(box, steelMat, marketBladeSigns);
  add(box, gateMat, shopSecurityGrilles);
  add(box, awningAltMat, residentialCanopies);
  add(box, civicGlass, civicPorticos);
  add(box, plasterMat, balconySlabs);
  add(box, steelMat, balconyRails);
  add(box, awningAltMat, facadePilasters);
  add(box, gateMat, rooftopPlant);
}
