import assert from 'node:assert/strict';
import { resolveDynamicVehicleImpulse, resolvePlayerTrafficCollision } from '../src/game/dynamicVehicleCollision';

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
