import assert from 'node:assert/strict';
import {
  resolveVehicleBodiesAgainstStaticColliders,
  SolidObbBody,
} from '../src/game/trafficSimulation';

const bodies: SolidObbBody[] = [
  { id: 'traffic', kind: 'sedan', x: 0, z: 0, heading: 0, speed: 8, elevation: 0.9 },
  { id: 'player', kind: 'playerCar', x: 0, z: 0, heading: 0, speed: 8, elevation: 0.9 },
  { id: 'static', kind: 'sedan', x: 0, z: 0, heading: 0, speed: 0, isStaticObstacle: true, elevation: 0.9 },
];
const calls: Array<{ id: string; radius: number; elevation: number }> = [];
const corrected = resolveVehicleBodiesAgainstStaticColliders(
  bodies,
  (x, z, radius, elevation) => {
    calls.push({ id: calls.length === 0 ? 'traffic' : 'unexpected', radius, elevation });
    return x === 0 && z === 0
      ? { x: radius + 1, z, hit: true }
      : { x, z, hit: false };
  },
  1,
);
assert.equal(corrected, 1, 'only the overlapping dynamic AI body is depenetrated');
assert.ok(bodies[0].x > 0, 'AI vehicle is moved out of static geometry');
assert.equal(bodies[0].speed, 0, 'corrected vehicle is stopped to prevent immediate re-entry');
assert.equal(bodies[0].staticCollisionResolved, true, 'correction is flagged for actor stun recovery');
assert.equal(bodies[1].x, 0, 'player body is left to its dedicated collision handling');
assert.equal(bodies[2].x, 0, 'static obstacle bodies are not moved');
assert.equal(calls.length, 1, 'resolver is not called for skipped or static bodies');
assert.ok(calls[0].radius > 2.5, 'depenetration radius covers the vehicle footprint');
assert.equal(calls[0].elevation, 0.9, 'static resolution uses the vehicle collision elevation');

console.log('ZERO40 post-solve static collision checks passed.');
