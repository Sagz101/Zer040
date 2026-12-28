import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import type { ProceduralBuildingSpec } from './proceduralCity';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake } from './proceduralCity';
import { lilongweRiverZ, lingadziStreamZ, railwayTrackX } from './cityNetwork';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';
import { isInLakeMalawiBasin, isOnMountainRoad } from './mountainRoads';

/** Instanced green spaces placed only in vacant parcels and road-side pockets. */
export function addLilongweDistrictLandscape(
  parent: THREE.Group,
  buildings: ProceduralBuildingSpec[],
  colliders: readonly StaticCollider[],
  seed = 2063,
): number {
  let state = (seed ^ 0x51ed270b) >>> 0;
  const random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
  const cellSize = 28;
  const buckets = new Map<string, StaticCollider[]>();
  for (const c of colliders) {
    for (let ix = Math.floor(c.minX / cellSize); ix <= Math.floor(c.maxX / cellSize); ix++) {
      for (let iz = Math.floor(c.minZ / cellSize); iz <= Math.floor(c.maxZ / cellSize); iz++) {
        const key = ix + ':' + iz;
        const bucket = buckets.get(key);
        if (bucket) bucket.push(c);
        else buckets.set(key, [c]);
      }
    }
  }
  const blockedByStructure = (x: number, z: number, radius: number): boolean => {
    const ix = Math.floor(x / cellSize);
    const iz = Math.floor(z / cellSize);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const bucket = buckets.get((ix + dx) + ':' + (iz + dz));
      if (!bucket) continue;
      for (const c of bucket) {
        if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) return true;
      }
    }
    return false;
  };
  const clearGround = (x: number, z: number, allowHeadland = false): boolean => {
    if (isInLakeMalawiBasin(x, z)) return false;
    if (!allowHeadland && !isOutsideAirfieldsAndLake(x, z, 13)) return false;
    if (allowHeadland) {
      // Still strictly avoid Chisamba, Lakeshore & Highland runways
      if (Math.abs(x) < 105 && z <= -325 && z >= -655) return false;
      if (x >= 45 && x <= 170 && z >= -310 && z <= -75) return false;
      if (x >= -200 && x <= -105 && z >= -250 && z <= 25) return false;
    }
    if (getRoadSurfaceAt(x, z) === 'tarmac' || isOnProceduralRoad(x, z, 8) || isOnMountainRoad(x, z, 8)) return false;
    if (Math.abs(x - railwayTrackX(z)) < 13) return false;
    if (x >= -185 && x <= 165 && Math.abs(z - lilongweRiverZ(x)) < 14) return false;
    if (x >= 40 && x <= 165 && Math.abs(z - lingadziStreamZ(x)) < 12) return false;
    return !blockedByStructure(x, z, 2.4);
  };

  const trees: Array<{x:number;y:number;z:number;scale:number;tone:number}> = [];
  // Inner & mid-city lush parkland + tree-lined Capital boulevard flanking
  for (let x = -570; x <= 630; x += 24) {
    for (let z = -805; z <= 760; z += 24) {
      const nearCapitalBlvd = Math.abs(x) < 88 && z >= 85 && z <= 395;
      if (random() > (nearCapitalBlvd ? 0.24 : 0.125)) continue;
      const px = x + (random() - 0.5) * 15;
      const pz = z + (random() - 0.5) * 15;
      if (!clearGround(px, pz)) continue;
      trees.push({x:px,y:groundHeightAt(px,pz),z:pz,scale:0.78+random()*0.72,tone:Math.floor(random()*4)});
    }
  }
  // Outer foothills, coastal headland & mountain valley groves
  for (let x = -1060; x <= 1060; x += 38) {
    for (let z = -1240; z <= 1060; z += 38) {
      if (x >= -570 && x <= 630 && z >= -805 && z <= 760) continue;
      if (random() > 0.22) continue;
      const px = x + (random() - 0.5) * 22;
      const pz = z + (random() - 0.5) * 22;
      const h = groundHeightAt(px, pz);
      if (h < 0.2 || h > 68) continue;
      if (!clearGround(px, pz, true)) continue;
      trees.push({x:px,y:h,z:pz,scale:0.95+random()*0.95,tone:Math.floor(random()*4)});
    }
  }
  for (const b of buildings) {
    if (random() > 0.65) continue;
    const side = random() > 0.5 ? -1 : 1;
    const x = b.x + side * (b.width * 0.5 + 5.8);
    const z = b.z + (random() - 0.5) * b.depth * 0.62;
    if (!clearGround(x,z)) continue;
    trees.push({x,y:groundHeightAt(x,z),z,scale:0.82+random()*0.52,tone:Math.floor(random()*4)});
  }
  if (!trees.length) return 0;

  const group = new THREE.Group();
  group.name = 'lilongwe-district-greenery';
  const trunkMat = new THREE.MeshStandardMaterial({color:0x66503b,roughness:0.96});
  const foliageMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.94});
  const shrubMat = new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.96});
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18,0.28,3.3,7),trunkMat,trees.length);
  const canopies = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.45,1),foliageMat,trees.length*3);
  const shrubs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.72,1),shrubMat,Math.ceil(trees.length*0.38));
  const greens = [0x47764b,0x5d8750,0x78915a,0x3f6d4a];
  const shrubGreens = [0x64824c,0x87975c,0x55764b];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let canopyIndex = 0;
  let shrubCount = 0;
  trees.forEach((tree,index) => {
    const h = 3.3*tree.scale;
    dummy.position.set(tree.x,tree.y+h*0.5,tree.z);
    dummy.rotation.set(0,random()*Math.PI*2,0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index,dummy.matrix);
    const crownY = tree.y+h+1.05*tree.scale;
    for(let lobe=0;lobe<3;lobe++){
      const angle=lobe/3*Math.PI*2+random()*0.45;
      const radius=lobe===0?0:0.72*tree.scale;
      dummy.position.set(tree.x+Math.cos(angle)*radius,crownY+(lobe===0?0.38:-0.12)*tree.scale,tree.z+Math.sin(angle)*radius);
      dummy.rotation.set(random()*0.2,random()*Math.PI*2,random()*0.2);
      dummy.scale.set(tree.scale*(0.88+random()*0.18),tree.scale*(0.78+random()*0.22),tree.scale*(0.88+random()*0.18));
      dummy.updateMatrix();
      canopies.setMatrixAt(canopyIndex,dummy.matrix);
      color.setHex(greens[(tree.tone+lobe)%greens.length]);
      canopies.setColorAt(canopyIndex,color);
      canopyIndex++;
    }
    if (shrubCount < shrubs.count && random() < 0.38) {
      const sx = tree.x + (random() - 0.5) * 3.2;
      const sz = tree.z + (random() - 0.5) * 3.2;
      if (getRoadSurfaceAt(sx, sz) !== 'tarmac' && !isOnProceduralRoad(sx, sz, 3.5) && !isOnMountainRoad(sx, sz, 3.5)) {
        dummy.position.set(sx, tree.y + 0.48, sz);
        dummy.rotation.set(0, random() * Math.PI * 2, 0);
        dummy.scale.set(0.75 + random() * 0.55, 0.55 + random() * 0.35, 0.75 + random() * 0.55);
        dummy.updateMatrix();
        shrubs.setMatrixAt(shrubCount, dummy.matrix);
        color.setHex(shrubGreens[Math.floor(random() * shrubGreens.length)]);
        shrubs.setColorAt(shrubCount, color);
        shrubCount++;
      }
    }
  });
  trunks.instanceMatrix.needsUpdate=true;
  canopies.instanceMatrix.needsUpdate=true;
  if(trunks.instanceColor) trunks.instanceColor.needsUpdate=true;
  if(canopies.instanceColor) canopies.instanceColor.needsUpdate=true;
  shrubs.count=shrubCount;
  shrubs.instanceMatrix.needsUpdate=true;
  if(shrubs.instanceColor) shrubs.instanceColor.needsUpdate=true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  shrubs.computeBoundingSphere();
  trunks.castShadow=true; canopies.castShadow=true; shrubs.castShadow=true;
  trunks.receiveShadow=true; canopies.receiveShadow=true;
  group.add(trunks,canopies);
  if(shrubCount) group.add(shrubs);
  parent.add(group);
  return trees.length;
}
