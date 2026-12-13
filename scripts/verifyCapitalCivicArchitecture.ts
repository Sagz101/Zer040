import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addCapitalCivicArchitecture } from '../src/game/capitalCivicArchitecture';

const world = new THREE.Group();
const colliders: Array<{ minX:number; maxX:number; minZ:number; maxZ:number; maxY:number; label:string }> = [];
addCapitalCivicArchitecture(world, colliders);

const tower = world.getObjectByName('capital-centre-signature-civic-tower');
const hall = world.getObjectByName('capital-centre-convention-hall');
const plaza = world.getObjectByName('capital-civic-forecourt');
assert.ok(tower, 'Capital Centre civic tower must be present');
assert.ok(hall, 'Capital Centre convention hall must be present');
assert.ok(plaza, 'Capital Centre civic forecourt must be present');
assert.equal(colliders.length, 2, 'Solid landmark footprints must enter static collision data');
assert.ok(colliders.every((c) => c.maxY > 10 && c.maxX > c.minX && c.maxZ > c.minZ));
const meshes: THREE.Mesh[] = [];
world.traverse((object) => { if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh); });
assert.ok(meshes.length >= 70, 'Civic landmarks must contain authored architectural detail');
assert.ok(meshes.some((mesh) => mesh.geometry.type === 'SphereGeometry'), 'Convention hall needs its sculpted auditorium roof');
console.log(`ZERO40 Capital Centre civic architecture passed (${meshes.length} meshes, ${colliders.length} collision footprints).`);
