import * as THREE from 'three';
import type { StaticCollider } from './collisionPhysics';
import { isOnProceduralRoad, isOutsideAirfieldsAndLake } from './proceduralCity';
import { getRoadSurfaceAt, groundHeightAt, WORLD_BOUNDS } from './worldData';
import { getRegionalRoadAt } from './regionalRoadNetwork';
import { isOnMountainRoad, isInLakeMalawiBasin } from './mountainRoads';
import type { RegionalSettlementSpec } from './regionalWorld';

export type RegionalBiomeId = 'miombo' | 'farmland' | 'lakeshore' | 'highlands';
export const REGIONAL_BIOMES: Record<RegionalSettlementSpec['id'], { id: RegionalBiomeId; density: number; canopy: number; secondary: number; trunk: number; fields: boolean; rocks: boolean }> = {
  mchinji: { id: 'miombo', density: 0.31, canopy: 0x456d3e, secondary: 0x6e8a4b, trunk: 0x5e4937, fields: false, rocks: false },
  dowa: { id: 'farmland', density: 0.12, canopy: 0x557746, secondary: 0x82965a, trunk: 0x68513b, fields: true, rocks: false },
  salima: { id: 'lakeshore', density: 0.18, canopy: 0x66844a, secondary: 0x9a9a55, trunk: 0x70523b, fields: false, rocks: false },
  dedza: { id: 'highlands', density: 0.22, canopy: 0x42654a, secondary: 0x72845a, trunk: 0x584737, fields: true, rocks: true },
  mponela: { id: 'farmland', density: 0.10, canopy: 0x557746, secondary: 0x82965a, trunk: 0x68513b, fields: true, rocks: false },
  nkhoma: { id: 'highlands', density: 0.18, canopy: 0x42654a, secondary: 0x72845a, trunk: 0x584737, fields: true, rocks: true },
  chipoka: { id: 'lakeshore', density: 0.15, canopy: 0x66844a, secondary: 0x9a9a55, trunk: 0x70523b, fields: false, rocks: false },
  lifuwu: { id: 'lakeshore', density: 0.12, canopy: 0x66844a, secondary: 0x9a9a55, trunk: 0x70523b, fields: true, rocks: false },
  chikangawa: { id: 'highlands', density: 0.24, canopy: 0x42654a, secondary: 0x72845a, trunk: 0x584737, fields: false, rocks: true },
  mulanje: { id: 'highlands', density: 0.2, canopy: 0x42654a, secondary: 0x72845a, trunk: 0x584737, fields: true, rocks: true },
  capeMaclear: { id: 'lakeshore', density: 0.17, canopy: 0x66844a, secondary: 0x9a9a55, trunk: 0x70523b, fields: false, rocks: true },
  dedzaEscarpment: { id: 'highlands', density: 0.23, canopy: 0x42654a, secondary: 0x72845a, trunk: 0x584737, fields: true, rocks: true },
};
export interface TreePlacement { x:number; z:number; scale:number; tone:number; }
export interface FieldRow { x:number; z:number; angle:number; length:number; }
export interface RockPlacement { x:number; z:number; scale:number; angle:number; }
export interface RegionalLandscapeLayout { biome: typeof REGIONAL_BIOMES[RegionalSettlementSpec['id']]; trees:TreePlacement[]; fieldRows:FieldRow[]; rocks:RockPlacement[]; }

function rngFor(seed:number):()=>number { let state=(seed>>>0)||1; return ()=>{state=(1664525*state+1013904223)>>>0;return state/0x100000000;}; }
function overlaps(x:number,z:number,r:number,colliders:readonly StaticCollider[]):boolean {
  return colliders.some(c=>x+r>c.minX&&x-r<c.maxX&&z+r>c.minZ&&z-r<c.maxZ);
}
export function generateRegionalLandscapeLayout(spec:RegionalSettlementSpec,colliders:readonly StaticCollider[],seed=2063):RegionalLandscapeLayout {
  const biome=REGIONAL_BIOMES[spec.id], random=rngFor(seed^(spec.id.length*0x45d9f3b));
  const trees:TreePlacement[]=[],fieldRows:FieldRow[]=[],rocks:RockPlacement[]=[];
  const clear=(x:number,z:number,r:number)=>x-r>=WORLD_BOUNDS.minX&&x+r<=WORLD_BOUNDS.maxX&&z-r>=WORLD_BOUNDS.minZ&&z+r<=WORLD_BOUNDS.maxZ&&(spec.id==='capeMaclear'?!isInLakeMalawiBasin(x,z):isOutsideAirfieldsAndLake(x,z,r+8))&&getRoadSurfaceAt(x,z)!=='tarmac'&&!isOnMountainRoad(x,z,r+12)&&!isOnProceduralRoad(x,z,r+16)&&!getRegionalRoadAt(x,z,r+12)&&!overlaps(x,z,r+1.5,colliders);
  for(let dx=-205;dx<=205;dx+=17) for(let dz=-205;dz<=205;dz+=17){
    if(Math.hypot(dx,dz)<72||Math.hypot(dx,dz)>215||random()>biome.density)continue;
    const x=spec.x+dx+(random()-.5)*8,z=spec.z+dz+(random()-.5)*8,scale=.78+random()*.82;
    if(clear(x,z,1.35*scale))trees.push({x,z,scale,tone:Math.floor(random()*4)});
  }
  if(biome.fields){
    const plots=spec.id==='dowa'?[[-165,-130,-.12],[-160,145,.18],[-190,0,.06]]:[[-126,-112,-.18],[132,92,.14],[120,-142,-.08]];
    for(const [ox,oz,angle] of plots)for(let row=-5;row<=5;row++){
      const lateral=row*2.25,x=spec.x+ox+Math.cos(angle+Math.PI/2)*lateral,z=spec.z+oz+Math.sin(angle+Math.PI/2)*lateral;
      const samples=[-4,0,4].map(along=>[x+Math.cos(angle)*along,z+Math.sin(angle)*along] as const);
      if(samples.every(([sx,sz])=>clear(sx,sz,.7)))fieldRows.push({x,z,angle,length:8+random()*3});
    }
  }
  if(biome.rocks)for(let i=0;i<38;i++){
    const angle=random()*Math.PI*2,r=92+random()*125,x=spec.x+Math.cos(angle)*r,z=spec.z+Math.sin(angle)*r;
    if(clear(x,z,2.2))rocks.push({x,z,scale:.55+random()*1.1,angle:random()*Math.PI});
  }
  return {biome,trees,fieldRows,rocks};
}

export function addRegionalLandscape(parent:THREE.Group,spec:RegionalSettlementSpec,colliders:readonly StaticCollider[],seed=2063):RegionalLandscapeLayout {
  const layout=generateRegionalLandscapeLayout(spec,colliders,seed),b=layout.biome;
  if(layout.trees.length){
    const trunkMat=new THREE.MeshStandardMaterial({color:b.trunk,roughness:.96}),leafMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.94});
    const trunks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.2,.32,3.2,7),trunkMat,layout.trees.length);
    const canopy=new THREE.InstancedMesh(b.id==='highlands'?new THREE.ConeGeometry(1.45,4.8,7):new THREE.IcosahedronGeometry(1.35,1),leafMat,layout.trees.length*(b.id==='miombo'?2:1));
    const colors=[b.canopy,b.secondary,b.canopy,b.secondary].map(v=>new THREE.Color(v)),dummy=new THREE.Object3D();let ci=0;
    layout.trees.forEach((t,i)=>{
      const y=groundHeightAt(t.x,t.z),h=3.2*t.scale;
      dummy.position.set(t.x,y+h*.5,t.z);dummy.rotation.set(0,t.tone*.7,0);dummy.scale.setScalar(t.scale);dummy.updateMatrix();trunks.setMatrixAt(i,dummy.matrix);
      const lobes=b.id==='miombo'?2:1;
      for(let l=0;l<lobes;l++){
        dummy.position.set(t.x+(l ? 0.68*t.scale : 0),y+h+(l ? 0.45 : 0.9)*t.scale,t.z+(l ? -0.28*t.scale : 0));
        dummy.rotation.set(0,t.tone*.7+l*.8,0);
        dummy.scale.set(t.scale*(b.id==='lakeshore' ? 0.7 : 1.05),t.scale*(b.id==='highlands' ? 1.35 : 0.82),t.scale*(b.id==='lakeshore' ? 0.7 : 1));
        dummy.updateMatrix();canopy.setMatrixAt(ci,dummy.matrix);canopy.setColorAt(ci,colors[(t.tone+l)%colors.length]);ci++;
      }
    });
    trunks.instanceMatrix.needsUpdate=true;canopy.instanceMatrix.needsUpdate=true;if(canopy.instanceColor)canopy.instanceColor.needsUpdate=true;
    trunks.castShadow=true;canopy.castShadow=true;trunks.receiveShadow=true;canopy.receiveShadow=true;parent.add(trunks,canopy);
  }
  if(layout.fieldRows.length){
    const rows=new THREE.InstancedMesh(new THREE.BoxGeometry(.34,.2,1),new THREE.MeshStandardMaterial({color:b.id==='highlands'?0x8a9a48:0x9c9b45,roughness:1}),layout.fieldRows.length),dummy=new THREE.Object3D();
    layout.fieldRows.forEach((r,i)=>{dummy.position.set(r.x,groundHeightAt(r.x,r.z)+.13,r.z);dummy.rotation.set(0,-r.angle,0);dummy.scale.set(1,1,r.length);dummy.updateMatrix();rows.setMatrixAt(i,dummy.matrix);});
    rows.instanceMatrix.needsUpdate=true;parent.add(rows);
  }
  if(layout.rocks.length){
    const mesh=new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1,0),new THREE.MeshStandardMaterial({color:0x77766c,roughness:1}),layout.rocks.length),dummy=new THREE.Object3D();
    layout.rocks.forEach((r,i)=>{dummy.position.set(r.x,groundHeightAt(r.x,r.z)+r.scale*.45,r.z);dummy.rotation.set(.18,r.angle,.12);dummy.scale.set(r.scale*1.4,r.scale*.8,r.scale);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);});
    mesh.instanceMatrix.needsUpdate=true;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);
  }
  return layout;
}
