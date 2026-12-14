import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';
import { addRegionalLandscape } from './regionalLandscape';
import { REGIONAL_ROAD_SEGMENTS, getRegionalRoadAt } from './regionalRoadNetwork';
import { isOnMountainRoad } from './mountainRoads';
import { addRuralCorridorLife } from './ruralCorridorLife';
import { addRegionalAmbientLife } from './regionalAmbientLife';

export type RegionalSettlementId = 'mchinji' | 'dowa' | 'salima' | 'dedza' | 'mponela' | 'nkhoma' | 'chipoka' | 'lifuwu' | 'chikangawa' | 'mulanje' | 'capeMaclear' | 'dedzaEscarpment';
export interface RegionalSettlementSpec {
  id: RegionalSettlementId;
  name: string;
  corridor: 'west' | 'north' | 'east' | 'south';
  x: number;
  z: number;
  character: 'border' | 'agricultural' | 'lakeshore' | 'highlands';
  description: string;
}

export const REGIONAL_SETTLEMENTS: readonly RegionalSettlementSpec[] = [
  { id: 'mchinji', name: 'Mchinji Gateway', corridor: 'west', x: -465, z: -480, character: 'border', description: 'Western border-trade and freight corridor' },
  { id: 'dowa', name: 'Dowa Trading Centre', corridor: 'north', x: -226, z: -650, character: 'agricultural', description: 'Northern farming and trading corridor' },
  { id: 'salima', name: 'Salima Lakeshore Road', corridor: 'east', x: 365, z: 310, character: 'lakeshore', description: 'Eastern lakeshore service and market corridor' },
  { id: 'dedza', name: 'Dedza Highlands Gateway', corridor: 'south', x: 0, z: 615, character: 'highlands', description: 'Southern highlands and agricultural corridor' },
  { id: 'mponela', name: 'Mponela Trading Centre', corridor: 'north', x: -215, z: -565, character: 'agricultural', description: 'Northern highway market and farming settlement' },
  { id: 'nkhoma', name: 'Nkhoma Mission', corridor: 'south', x: -105, z: 700, character: 'highlands', description: 'Southern foothill mission and roadside settlement' },
  { id: 'chipoka', name: 'Chipoka Road Junction', corridor: 'east', x: 455, z: 390, character: 'lakeshore', description: 'Eastern rural road junction and lakeshore services' },
  { id: 'lifuwu', name: 'Lifuwu Trading Centre', corridor: 'east', x: 555, z: 475, character: 'lakeshore', description: 'Eastern lakeshore farming and trading settlement' },
  { id: 'chikangawa', name: 'Chikangawa Forestry Gateway', corridor: 'north', x: 0, z: -830, character: 'highlands', description: 'Northern highland forestry and roadside services' },
  { id: 'mulanje', name: 'Mulanje Highlands Gateway', corridor: 'south', x: 25, z: 985, character: 'highlands', description: 'Southern highland tea and mountain communities' },
  { id: 'capeMaclear', name: 'Cape Maclear Lakeshore Gateway', corridor: 'east', x: 895, z: -395, character: 'lakeshore', description: 'Lake Malawi coastal tourism and fishing settlement' },
  { id: 'dedzaEscarpment', name: 'Dedza Escarpment Pass', corridor: 'west', x: -1020, z: -205, character: 'highlands', description: 'Western escarpment pass and highland villages' },
] as const;


/** Render the same connected corridors used by the traffic graph. */
export function buildRegionalRoadCorridors(parent: THREE.Group): void {
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x34383a, roughness: 0.94, metalness: 0.015 });
  const shoulder = new THREE.MeshStandardMaterial({ color: 0x777365, roughness: 1 });
  const centreLine = new THREE.LineBasicMaterial({ color: 0xe4c84d, transparent: true, opacity: 0.9 });
  const makeStrip = (points: Array<{x:number;z:number}>, width: number, yOffset: number, material: THREE.Material, name: string) => {
    const positions: number[] = [], indices: number[] = [], uvs: number[] = [];
    for (let i = 0; i < points.length; i++) {
      const prev = points[Math.max(0, i - 1)], next = points[Math.min(points.length - 1, i + 1)];
      const dx = next.x - prev.x, dz = next.z - prev.z, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len, p = points[i], y = groundHeightAt(p.x,p.z) + yOffset;
      positions.push(p.x + nx * width * .5,y,p.z + nz * width * .5,p.x - nx * width * .5,y,p.z - nz * width * .5);
      uvs.push(0,i/(points.length-1),1,i/(points.length-1));
      if (i < points.length - 1) { const a=i*2,b=a+1,c=a+2,d=a+3; indices.push(a,b,c,b,d,c); }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
    geometry.setIndex(indices); geometry.computeVertexNormals();
    const mesh = new THREE.Mesh(geometry,material); mesh.name=name; mesh.receiveShadow=true; mesh.castShadow=false; parent.add(mesh);
  };
  for (const segment of REGIONAL_ROAD_SEGMENTS) {
    if (!segment.start || !segment.end) continue;
    const points = Array.from({length:25},(_,i)=>({x:segment.start!.x+(segment.end!.x-segment.start!.x)*i/24,z:segment.start!.z+(segment.end!.z-segment.start!.z)*i/24}));
    makeStrip(points,segment.width+3.2,.025,shoulder,'regional-road-shoulder-'+segment.from+'-'+segment.to);
    makeStrip(points,segment.width,.07,asphalt,'regional-road-'+segment.from+'-'+segment.to);
    if (segment.roadClass !== 'gravel') {
      const dashPositions: THREE.Vector3[] = [];
      const dashCount = Math.max(2,Math.floor(Math.hypot(segment.end.x-segment.start.x,segment.end.z-segment.start.z)/13));
      for(let d=0;d<dashCount;d++) {
        const t0=(d+.2)/dashCount,t1=Math.min(1,t0+.34/dashCount);
        for(const t of [t0,t1]) { const x=segment.start.x+(segment.end.x-segment.start.x)*t,z=segment.start.z+(segment.end.z-segment.start.z)*t; dashPositions.push(new THREE.Vector3(x,groundHeightAt(x,z)+.105,z)); }
      }
      const lineGeo=new THREE.BufferGeometry().setFromPoints(dashPositions);
      const line=new THREE.LineSegments(lineGeo,centreLine); line.name='regional-road-marking-'+segment.from+'-'+segment.to; parent.add(line);
    }
  }
}

export interface RegionalStreamSector {
  spec: RegionalSettlementSpec;
  group: THREE.Group;
  active: boolean;
}

/** Expand the regional-sector load radius while airborne so distant settlements do not pop in late. */
export function getRegionalStreamingThresholds(altitudeM = 0): { enter: number; exit: number } {
  const altitudeBoost = Math.min(280, Math.max(0, altitudeM - 10) * 6.5);
  return { enter: 245 + altitudeBoost, exit: 305 + altitudeBoost };
}

/** Build compact, recognisable rural trading hubs along the four regional exits from Lilongwe. */
export function buildMalawiRegionalSettlements(
  parent: THREE.Group,
  staticColliders: StaticCollider[],
): RegionalStreamSector[] {
  const wallMats = [
    new THREE.MeshStandardMaterial({ color: 0xd8c4a1, roughness: 0.94 }),
    new THREE.MeshStandardMaterial({ color: 0xc5b18d, roughness: 0.96 }),
    new THREE.MeshStandardMaterial({ color: 0xe0d5bd, roughness: 0.92 }),
  ];
  const roofMats = [
    new THREE.MeshStandardMaterial({ color: 0x8f3f2e, roughness: 0.9 }),
    new THREE.MeshStandardMaterial({ color: 0x59636a, roughness: 0.82, metalness: 0.18 }),
    new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: 0.94 }),
  ];
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x604b37, roughness: 0.9 });
  const marketMat = new THREE.MeshStandardMaterial({ color: 0xc76b32, roughness: 0.88 });
  const signMats = [
    new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.7 }),
  ];
  const sectors: RegionalStreamSector[] = [];
  buildRegionalRoadCorridors(parent);

  const overlaps = (x: number, z: number, halfW: number, halfD: number): boolean => {
    for (const c of staticColliders) {
      if (x + halfW + 2 > c.minX && x - halfW - 2 < c.maxX &&
          z + halfD + 2 > c.minZ && z - halfD - 2 < c.maxZ) return true;
    }
    return false;
  };

  const addBuilding = (
    group: THREE.Group, spec: RegionalSettlementSpec, x: number, z: number,
    width: number, depth: number, height: number, index: number, warehouse = false,
  ): boolean => {
    const halfW = width * 0.5;
    const halfD = depth * 0.5;
    const footprintSamples: Array<[number, number]> = [[x, z], [x - halfW, z - halfD], [x + halfW, z - halfD], [x - halfW, z + halfD], [x + halfW, z + halfD]];
    if (overlaps(x, z, halfW, halfD) || footprintSamples.some(([sx, sz]) => getRoadSurfaceAt(sx, sz) === 'tarmac' || getRegionalRoadAt(sx, sz, 2) !== null || isOnMountainRoad(sx, sz, 2))) return false;
    const y = groundHeightAt(x, z);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMats[index % wallMats.length]);
    wall.position.set(x, y + height * 0.5, z);
    wall.castShadow = true;
    wall.receiveShadow = true;
    const roof = new THREE.Mesh(
      warehouse ? new THREE.BoxGeometry(width + 0.8, 0.55, depth + 0.8) : new THREE.ConeGeometry(Math.max(width, depth) * 0.72, 2.2, 4),
      roofMats[(index + (spec.character === 'highlands' ? 1 : 0)) % roofMats.length],
    );
    roof.position.set(x, y + height + (warehouse ? 0.25 : 0.9), z);
    if (!warehouse) roof.rotation.y = Math.PI * 0.25;
    roof.castShadow = true;
    group.add(wall, roof);

    // Recessed-looking entrance and two shaded shopfront windows.
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.0, 0.12), trimMat);
    door.position.set(x - width * 0.22, y + 1.0, z + halfD + 0.07);
    group.add(door);
    for (const side of [-1, 1]) {
      const window = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.12), trimMat);
      window.position.set(x + side * width * 0.22, y + height * 0.58, z + halfD + 0.07);
      group.add(window);
    }
    staticColliders.push({
      minX: x - halfW, maxX: x + halfW, minZ: z - halfD, maxZ: z + halfD,
      maxY: y + height + 2.2, label: 'regional-settlement-building',
    });
    return true;
  };

  REGIONAL_SETTLEMENTS.forEach((spec, regionIndex) => {
    const group = new THREE.Group();
    group.name = 'regional-settlement-' + spec.id;
    group.visible = false;
    addRegionalLandscape(group, spec, staticColliders, 2063);
    addRuralCorridorLife(group, spec, staticColliders, 2063);
    addRegionalAmbientLife(group, spec, regionIndex);
    // Roadside gateway sign: a legible landmark that marks the transition out of the capital.
    const signX = spec.x + (spec.corridor === 'west' ? 20 : spec.corridor === 'east' ? -20 : 20);
    const signZ = spec.z + (spec.corridor === 'south' ? -20 : 20);
    const signY = groundHeightAt(signX, signZ);
    const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.2, 0.42), trimMat);
    signPost.position.set(signX - 4.2, signY + 2.1, signZ);
    const signBoard = new THREE.Mesh(new THREE.BoxGeometry(8.8, 2.0, 0.42), signMats[regionIndex]);
    signBoard.position.set(signX, signY + 4.0, signZ);
    group.add(signPost, signBoard);

    // A modest trading centre: homes/shops, a market shelter, and a region-specific service building.
    const candidates: Array<[number, number, number, number, number, boolean]> = [];
    for (const radius of [28, 39, 51, 63]) {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + regionIndex * 0.19;
        const x = spec.x + Math.cos(angle) * radius;
        const z = spec.z + Math.sin(angle) * radius;
        const warehouse = i % 5 === 0;
        candidates.push([x, z, warehouse ? 14 : 9 + (i % 3), warehouse ? 10 : 8, warehouse ? 5.2 : 3.2 + (i % 2) * 0.25, warehouse]);
      }
    }
    let placed = 0;
    for (const [x, z, w, d, h, warehouse] of candidates) {
      if (placed >= 7) break;
      if (addBuilding(group, spec, x, z, w, d, h, placed + regionIndex, warehouse)) placed++;
    }

    // Open-sided market shelter, with visible awning and posts.
    const marketX = spec.x + (spec.corridor === 'west' ? -34 : 34);
    const marketZ = spec.z + (spec.corridor === 'north' ? 34 : -34);
    const marketCorners: Array<[number, number]> = [[marketX, marketZ], [marketX - 7, marketZ - 5], [marketX + 7, marketZ - 5], [marketX - 7, marketZ + 5], [marketX + 7, marketZ + 5]];
    if (!overlaps(marketX, marketZ, 7, 5) && marketCorners.every(([sx, sz]) => getRoadSurfaceAt(sx, sz) !== 'tarmac' && getRegionalRoadAt(sx, sz, 2) === null && !isOnMountainRoad(sx, sz, 2))) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.42, 10), marketMat);
      roof.position.set(marketX, groundHeightAt(marketX, marketZ) + 4.0, marketZ);
      roof.castShadow = true;
      group.add(roof);
      for (const dx of [-6.2, 6.2]) for (const dz of [-4.2, 4.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 4, 7), trimMat);
        post.position.set(marketX + dx, groundHeightAt(marketX, marketZ) + 2, marketZ + dz);
        group.add(post);
      }
      staticColliders.push({
        minX: marketX - 6.8, maxX: marketX + 6.8, minZ: marketZ - 4.8, maxZ: marketZ + 4.8,
        maxY: 4.5, label: 'regional-market-shelter',
      });
    }

    // Water tower and elevated grain-storage marker vary the skyline of the four hubs.
    const utilityX = spec.x + (spec.corridor === 'east' ? 18 : -18);
    const utilityZ = spec.z + (spec.corridor === 'north' ? -24 : 24);
    if (getRoadSurfaceAt(utilityX, utilityZ) !== 'tarmac' && getRegionalRoadAt(utilityX, utilityZ, 2) === null && !isOnMountainRoad(utilityX, utilityZ, 2) && !overlaps(utilityX, utilityZ, 2.5, 2.5)) {
      const utilityY = groundHeightAt(utilityX, utilityZ);
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.25, 5.8, 10), signMats[regionIndex]);
      tower.position.set(utilityX, utilityY + 8.2, utilityZ);
      const legs = new THREE.Group();
      for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 5.2, 6), trimMat);
        leg.position.set(utilityX + dx, utilityY + 2.6, utilityZ + dz);
        legs.add(leg);
      }
      group.add(tower, legs);
      staticColliders.push({
        minX: utilityX - 2.5, maxX: utilityX + 2.5, minZ: utilityZ - 2.5, maxZ: utilityZ + 2.5,
        maxY: utilityY + 11.1, label: 'regional-water-tower',
      });
    }
    parent.add(group);
    sectors.push({ spec, group, active: false });
  });

  return sectors;
}
