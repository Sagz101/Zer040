import * as THREE from 'three';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake, type ProceduralBuildingSpec } from './proceduralCity';

/**
 * Street-level furniture for the mixed-use city blocks.
 * All pieces are instanced and placed only on clear ground beyond the building frontage;
 * this pass is decorative and does not alter traffic, collision or pedestrian navigation.
 */
export function addLilongweStreetLife(parent: THREE.Group, buildings: ProceduralBuildingSpec[]): number {
  const concrete = new THREE.MeshStandardMaterial({ color: 0x777b78, roughness: 0.92 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x26343a, roughness: 0.56, metalness: 0.58 });
  const paintedSteel = new THREE.MeshStandardMaterial({ color: 0xc28a35, roughness: 0.62, metalness: 0.24 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x80583b, roughness: 0.84 });
  const foliage = new THREE.MeshStandardMaterial({ color: 0x55794b, roughness: 0.94 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0x31564e, roughness: 0.72, metalness: 0.22 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x8b9698, roughness: 0.62, metalness: 0.28 });

  const planters: THREE.Matrix4[] = [];
  const planterGreens: THREE.Matrix4[] = [];
  const bollards: THREE.Matrix4[] = [];
  const bins: THREE.Matrix4[] = [];
  const benches: THREE.Matrix4[] = [];
  const benchBacks: THREE.Matrix4[] = [];
  const cabinets: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();
  const matrices = (target: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number, yaw = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    target.push(dummy.matrix.clone());
  };
  const hash = (value: string): number => {
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
    return h >>> 0;
  };

  for (const building of buildings) {
    if (building.archetype !== 'urbanBlock' && building.archetype !== 'midrise') continue;
    if (building.width < 9 || building.depth < 8) continue;
    const seed = hash(building.id);
    const c = Math.cos(building.rotY);
    const s = Math.sin(building.rotY);
    const world = (lx: number, lz: number) => ({
      x: building.x + lx * c + lz * s,
      z: building.z - lx * s + lz * c,
    });
    const frontage = building.depth / 2 + 3.15;
    const frontageWidth = Math.min(building.width * 0.72, 20);
    const slots = Math.max(2, Math.min(5, Math.floor(frontageWidth / 4.1)));
    const usable: Array<{ x: number; z: number; localX: number }> = [];
    for (let i = 0; i < slots; i++) {
      const localX = -frontageWidth / 2 + (i + 0.5) * frontageWidth / slots;
      const p = world(localX, frontage);
      if (!isOutsideAirfieldsAndLake(p.x, p.z, 2.2)) continue;
      if (getRoadSurfaceAt(p.x, p.z) === 'tarmac' || isOnProceduralRoad(p.x, p.z, 1.8)) continue;
      usable.push({ ...p, localX });
    }
    if (usable.length < 2) continue;

    // A bench and a planter are placed on alternating frontage bays, leaving the shop entrances clear.
    const isClear = (pt: { x: number; z: number }) =>
      isOutsideAirfieldsAndLake(pt.x, pt.z, 2.2) &&
      getRoadSurfaceAt(pt.x, pt.z) !== 'tarmac' &&
      !isOnProceduralRoad(pt.x, pt.z, 1.8);

    const benchSlot = usable[(seed >>> 3) % usable.length];
    const bench = world(benchSlot.localX, frontage + 0.35);
    if (isClear(bench)) {
      const by = groundHeightAt(bench.x, bench.z);
      matrices(benches, bench.x, by + 0.62, bench.z, 2.0, 0.13, 0.48, building.rotY);
      matrices(benchBacks, bench.x, by + 1.02, bench.z + Math.cos(building.rotY) * 0.2, 2.0, 0.66, 0.12, building.rotY);
    }

    for (let i = 0; i < usable.length; i++) {
      const slot = usable[i];
      const p = world(slot.localX, frontage + 0.55);
      if (!isClear(p)) continue;
      const y = groundHeightAt(p.x, p.z);
      if ((i + seed) % 3 === 0) {
        matrices(planters, p.x, y + 0.28, p.z, 1.35, 0.56, 0.72, building.rotY);
        matrices(planterGreens, p.x, y + 0.76, p.z, 1.12, 0.48, 0.56, building.rotY);
      } else if ((i + seed) % 3 === 1) {
        matrices(bins, p.x, y + 0.52, p.z, 0.48, 1.04, 0.48);
      } else {
        matrices(cabinets, p.x, y + 0.72, p.z, 0.82, 1.44, 0.62);
      }
    }

    // Short protective bollard pairs mark the edge of pedestrian space, not the carriageway.
    for (const edge of [-1, 1]) {
      const localX = edge * Math.min(building.width * 0.38, frontageWidth * 0.48);
      const p = world(localX, frontage + 0.15);
      if (getRoadSurfaceAt(p.x, p.z) !== 'tarmac' && !isOnProceduralRoad(p.x, p.z, 1.8)) {
        matrices(bollards, p.x, groundHeightAt(p.x, p.z) + 0.52, p.z, 0.18, 1.04, 0.18);
      }
    }
  }

  const add = (geometry: THREE.BufferGeometry, material: THREE.Material, data: THREE.Matrix4[], castShadow = false) => {
    if (!data.length) return;
    const mesh = new THREE.InstancedMesh(geometry, material, data.length);
    data.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = true;
    parent.add(mesh);
  };

  const box = new THREE.BoxGeometry(1, 1, 1);
  add(box, concrete, planters, true);
  add(new THREE.IcosahedronGeometry(0.58, 0), foliage, planterGreens, false);
  add(new THREE.CylinderGeometry(0.5, 0.5, 1, 10), paintedSteel, bollards, false);
  add(new THREE.CylinderGeometry(0.42, 0.46, 1, 12), binMat, bins, false);
  add(box, timber, benches, true);
  add(box, darkSteel, benchBacks, false);
  add(box, cabinetMat, cabinets, false);
  return planters.length + planterGreens.length + bollards.length + bins.length + benches.length + benchBacks.length + cabinets.length;
}
