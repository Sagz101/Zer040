import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addEastbankWaterfrontDistrict } from '../src/game/eastbankWaterfrontDistrict';

const world = new THREE.Group();
const colliders: Array<{ minX:number; maxX:number; minZ:number; maxZ:number; minY?:number; maxY?:number; label:string }> = [];
addEastbankWaterfrontDistrict(world, colliders);
assert.ok(world.getObjectByName('eastbank-waterfront-market-hall'));
assert.ok(world.getObjectByName('eastbank-waterfront-promenade'));
assert.equal(colliders.length, 1);
assert.deepEqual(
  [colliders[0].minX, colliders[0].maxX, colliders[0].minZ, colliders[0].maxZ],
  [107, 145, -86, -58],
);
assert.equal(colliders[0].maxY, 15);
let meshCount = 0;
world.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshCount++; });
assert.ok(meshCount >= 90, `Expected detailed market and promenade geometry, received ${meshCount} meshes`);
console.log(`ZERO40 Eastbank waterfront architecture passed (${meshCount} meshes).`);
