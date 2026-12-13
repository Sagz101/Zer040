import assert from 'node:assert/strict';
import {
  computeClosingSpeedAlongNormal,
  getTrafficCollisionCenterElevation,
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
  Math.abs(computeClosingSpeedAlongNormal(northbound, { heading: 0, speed: 8 }, 0, -1)) < 1e-9,
  'same-direction traffic at different speeds is not treated as a head-on impact',
);

console.log('ZERO40 traffic collision elevation and impact-velocity checks passed.');
