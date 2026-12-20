import assert from 'node:assert/strict';
import { resolveDynamicVehicleImpulse, resolvePlayerTrafficCollision } from '../src/game/dynamicVehicleCollision';
import { resolveSweptVehiclePairs, type SolidObbBody } from '../src/game/trafficSimulation';

// Normal points from A toward B. A moving along +normal is closing on B.
const headOn = resolveDynamicVehicleImpulse({
  velocityA: { x: 0, z: 20 }, velocityB: { x: 0, z: 0 },
  normalX: 0, normalZ: 1, massA: 1, massB: 1, restitution: 0.05,
});
assert.equal(headOn.collided, true);
assert.ok(headOn.velocityA.z < 20);
assert.ok(headOn.velocityB.z > 0);
assert.ok(Math.abs(headOn.velocityA.z + headOn.velocityB.z - 20) < 1e-8);

const heavyVsLight = resolveDynamicVehicleImpulse({
  velocityA: { x: 0, z: 12 }, velocityB: { x: 0, z: 0 },
  normalX: 0, normalZ: 1, massA: 3, massB: 1, restitution: 0,
});
assert.ok(Math.abs(12 - heavyVsLight.velocityA.z) < Math.abs(heavyVsLight.velocityB.z), 'the heavier vehicle must undergo a smaller velocity change than the lighter vehicle');

const glancing = resolveDynamicVehicleImpulse({
  velocityA: { x: 8, z: 10 }, velocityB: { x: 0, z: 0 },
  normalX: 0, normalZ: 1, massA: 1, massB: 1, friction: 0.5,
});
assert.ok(glancing.tangentImpulse > 0);
assert.ok(glancing.velocityA.x > 8);
assert.ok(glancing.velocityB.x < 0);

const staticWall = resolveDynamicVehicleImpulse({
  velocityA: { x: 0, z: 10 }, velocityB: { x: 0, z: 0 },
  normalX: 0, normalZ: 1, massA: 1, massB: 0, restitution: 0,
});
assert.equal(staticWall.velocityB.z, 0);
assert.equal(staticWall.velocityA.z, 0);

const separating = resolveDynamicVehicleImpulse({
  velocityA: { x: 0, z: -3 }, velocityB: { x: 0, z: 0 },
  normalX: 0, normalZ: 1, massA: 1, massB: 1,
});
assert.equal(separating.collided, false);
console.log('ZERO40 dynamic vehicle collision impulse checks passed.');

const playerVsStoppedCar = resolvePlayerTrafficCollision({
  playerHeading: 0, playerSpeed: 20, playerLateralSpeed: 0, playerMass: 1.15,
  trafficHeading: 0, trafficSpeed: 0, trafficMass: 1.05,
  normalX: 0, normalZ: -1,
});
assert.equal(playerVsStoppedCar.collided, true);
assert.ok(playerVsStoppedCar.playerSpeed < 20);
assert.ok(playerVsStoppedCar.trafficSpeed > 0);
assert.ok(playerVsStoppedCar.impactSpeed > 19);

const playerVsHeavyTruck = resolvePlayerTrafficCollision({
  playerHeading: 0, playerSpeed: 18, playerLateralSpeed: 0, playerMass: 1.15,
  trafficHeading: 0, trafficSpeed: 0, trafficMass: 2.7,
  normalX: 0, normalZ: -1,
});
assert.ok(playerVsHeavyTruck.playerSpeed < playerVsStoppedCar.playerSpeed);
assert.ok(playerVsHeavyTruck.trafficSpeed < playerVsStoppedCar.trafficSpeed);

const glancingPlayerHit = resolvePlayerTrafficCollision({
  playerHeading: 0, playerSpeed: 12, playerLateralSpeed: 5, playerMass: 1.15,
  trafficHeading: 0, trafficSpeed: 0, trafficMass: 1.05,
  normalX: 0, normalZ: -1, friction: 0.32,
});
assert.equal(glancingPlayerHit.collided, true);
assert.ok(Math.abs(glancingPlayerHit.playerLateralSpeed - 5) > 0.01);

const separatingPlayerContact = resolvePlayerTrafficCollision({
  playerHeading: 0, playerSpeed: -4, playerLateralSpeed: 0, playerMass: 1.15,
  trafficHeading: 0, trafficSpeed: 0, trafficMass: 1.05,
  normalX: 0, normalZ: -1,
});
assert.equal(separatingPlayerContact.collided, false);
assert.equal(separatingPlayerContact.playerSpeed, -4);

console.log('ZERO40 player-to-traffic momentum exchange checks passed.');


const sweptA: SolidObbBody = {
  id: 'swept-a', kind: 'sedan', x: 10, z: 0, previousX: -10, previousZ: 0,
  heading: -Math.PI / 2, speed: 40,
};
const sweptB: SolidObbBody = {
  id: 'swept-b', kind: 'sedan', x: 0, z: 10, previousX: 0, previousZ: -10,
  heading: Math.PI, speed: 40,
};
const sweptCount = resolveSweptVehiclePairs([sweptA, sweptB]);
assert.equal(sweptCount, 1, 'vehicles crossing between endpoints must be detected');
assert.ok(Math.hypot(sweptA.x - sweptB.x, sweptA.z - sweptB.z) > 0,
  'swept contact must rewind and separate the vehicles instead of allowing path crossing');
assert.ok(sweptA.speed < 40 && sweptB.speed < 40,
  'swept contact must exchange momentum and reduce the crossing vehicles speeds');

const separatedA: SolidObbBody = {
  id: 'separated-a', kind: 'sedan', x: 10, z: 0, previousX: -10, previousZ: 0,
  heading: -Math.PI / 2, speed: 40,
};
const separatedB: SolidObbBody = {
  id: 'separated-b', kind: 'sedan', x: 0, z: 20, previousX: 0, previousZ: 0,
  heading: Math.PI, speed: 40,
};
assert.equal(resolveSweptVehiclePairs([separatedA, separatedB]), 0,
  'vehicles whose swept paths remain outside collision clearance must not collide');

const gradeSeparatedA: SolidObbBody = {
  id: 'upper-deck', kind: 'sedan', x: 10, z: 0, previousX: -10, previousZ: 0,
  heading: -Math.PI / 2, speed: 40, elevation: 8,
};
const gradeSeparatedB: SolidObbBody = {
  id: 'ground-road', kind: 'sedan', x: 0, z: 10, previousX: 0, previousZ: -10,
  heading: Math.PI, speed: 40, elevation: 0,
};
assert.equal(resolveSweptVehiclePairs([gradeSeparatedA, gradeSeparatedB]), 0,
  'crossing paths on vertically separated road decks must not collide');
