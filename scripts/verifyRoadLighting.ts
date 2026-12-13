import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addLilongweRoadLighting } from '../src/game/districtRoadEngineering';

const root = new THREE.Group();
const nightLighting = addLilongweRoadLighting(root);
const poles = root.getObjectByName('lilongwe-road-light-poles');

assert.ok(poles, 'road-light pole group must be attached to the city');
assert.equal(nightLighting.name, 'lilongwe-night-road-lighting');
assert.equal(nightLighting.visible, false, 'night fixtures and point lights must start disabled');

const poleCount = poles!.children.filter((child) => child instanceof THREE.Mesh && child.geometry instanceof THREE.CylinderGeometry).length;
const pointLights = nightLighting.children.filter((child) => child instanceof THREE.PointLight).length;
const fixtureMeshes = nightLighting.children.filter((child) => child instanceof THREE.Mesh).length;

assert.ok(poleCount >= 80, 'expanded lighting network must include poles, bases and reflective collars');
assert.equal(pointLights, 41, 'all roadside luminaires must have a night-only local light');
assert.equal(fixtureMeshes, 41, 'each pole must have one emissive luminaire fixture');

const allLights = nightLighting.children.filter((child): child is THREE.PointLight => child instanceof THREE.PointLight);
assert.ok(allLights.every((light) => light.distance >= 30), 'roadside light coverage must have a useful local radius');

console.log(`ZERO40 district road lighting passed: ${pointLights} night lights across the central boulevard, Old Town, Southgate and Eastbank.`);
