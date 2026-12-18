import assert from 'node:assert/strict';
import {
  computeClosingSpeedAlongNormal,
  getTrafficCollisionCenterElevation,
  resolveSolidVehiclePairs,
} from '../src/game/trafficSimulation';

assert.equal(
  getTrafficCollisionCenterElevation(0),
  0.9,
  'ground traffic collision volumes remain centred above the road surface',
);
assert.equal(
  getTrafficCollisionCenterElevation(0, 7.4),
  8.3,
  'flyover collision volumes use the elevated deck rather than the terrain below',
);

const northbound = { heading: 0, speed: 10 };
const southbound = { heading: Math.PI, speed: 10 };
assert.ok(
  computeClosingSpeedAlongNormal(northbound, southbound, 0, -1) > 19.9,
  'opposing traffic has the correct high closing speed when headings already encode travel direction',
);
assert.ok(
  Math.abs(computeClosingSpeedAlongNormal(northbound, { heading: 0, speed: 8 }, 0, -1)) <= 2.1,
  'same-direction traffic produces only the 2 m/s rear-end closing speed, not a head-on impact',
);

const opposingBodies = [
  { id: 'northbound', kind: 'sedan' as const, x: 0, z: 0, heading: 0, speed: 10 },
  { id: 'southbound', kind: 'sedan' as const, x: 0, z: -3, heading: Math.PI, speed: 10 },
];
const resolvedPairs = resolveSolidVehiclePairs(opposingBodies, 2);
assert.ok(resolvedPairs > 0, 'overlapping traffic bodies must enter the pair solver');
assert.ok(opposingBodies[0].speed < 10, 'the first vehicle must exchange momentum');
assert.ok(opposingBodies[1].speed < 10, 'the second vehicle must exchange momentum');
assert.ok(Math.abs(opposingBodies[0].heading) > 2.5, 'the first vehicle heading must reflect collision deflection');
assert.ok(Math.abs(opposingBodies[1].heading) < 0.7, 'the second vehicle heading must reflect collision deflection');

console.log('ZERO40 traffic collision elevation and impact-velocity checks passed.');
