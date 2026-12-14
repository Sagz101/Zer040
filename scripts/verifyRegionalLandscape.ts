import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { generateRegionalLandscapeLayout, REGIONAL_BIOMES } from '../src/game/regionalLandscape';
import { getRoadSurfaceAt } from '../src/game/worldData';
import { isOnProceduralRoad } from '../src/game/proceduralCity';
import { getRegionalRoadAt } from '../src/game/regionalRoadNetwork';
import { isOnMountainRoad } from '../src/game/mountainRoads';
import { WORLD_BOUNDS } from '../src/game/worldData';
assert.deepEqual(REGIONAL_SETTLEMENTS.map(s=>REGIONAL_BIOMES[s.id].id),['miombo','farmland','lakeshore','highlands','farmland','highlands','lakeshore','lakeshore','highlands','highlands','lakeshore','highlands']);
for(const s of REGIONAL_SETTLEMENTS){
 const a=generateRegionalLandscapeLayout(s,[],2063),b=generateRegionalLandscapeLayout(s,[],2063);
 assert.deepEqual(a,b,s.id+' layout is deterministic');assert.ok(a.trees.length>0,s.id+' has trees');
 for(const t of a.trees){assert.ok(t.x>=WORLD_BOUNDS.minX&&t.x<=WORLD_BOUNDS.maxX&&t.z>=WORLD_BOUNDS.minZ&&t.z<=WORLD_BOUNDS.maxZ,s.id+' tree remains inside world bounds');assert.equal(isOnMountainRoad(t.x,t.z,12),false,s.id+' tree clears mountain carriageways');assert.notEqual(getRoadSurfaceAt(t.x,t.z),'tarmac');assert.equal(isOnProceduralRoad(t.x,t.z,12),false,s.id+' tree clears procedural roads');assert.equal(getRegionalRoadAt(t.x,t.z,12),null,s.id+' tree clears regional carriageways');}
 for(const row of a.fieldRows){assert.ok(row.x-row.length/2>=WORLD_BOUNDS.minX&&row.x+row.length/2<=WORLD_BOUNDS.maxX&&row.z-row.length/2>=WORLD_BOUNDS.minZ&&row.z+row.length/2<=WORLD_BOUNDS.maxZ,s.id+' field row remains inside world bounds');for(const along of [-4,0,4]){
  const x=row.x+Math.cos(row.angle)*along,z=row.z+Math.sin(row.angle)*along;
  assert.equal(isOnMountainRoad(x,z,10),false);assert.notEqual(getRoadSurfaceAt(x,z),'tarmac');assert.equal(isOnProceduralRoad(x,z,10),false);
 }}
}
assert.ok(generateRegionalLandscapeLayout(REGIONAL_SETTLEMENTS[1],[],2063).fieldRows.length>0,'Dowa crop rows');
assert.ok(generateRegionalLandscapeLayout(REGIONAL_SETTLEMENTS[3],[],2063).rocks.length>0,'Dedza highland rocks');
console.log('Regional Malawi biome checks passed.');
