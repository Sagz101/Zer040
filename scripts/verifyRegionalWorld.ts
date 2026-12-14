import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { isOnProceduralRoad } from '../src/game/proceduralCity';
import { getRoadSurfaceAt } from '../src/game/worldData';

assert.equal(REGIONAL_SETTLEMENTS.length, 4, 'four regional corridors must be represented');
assert.deepEqual(
  REGIONAL_SETTLEMENTS.map((s) => s.id),
  ['mchinji', 'dowa', 'salima', 'dedza'],
  'regional hubs have stable, unique identities',
);
assert.equal(new Set(REGIONAL_SETTLEMENTS.map((s) => s.id)).size, REGIONAL_SETTLEMENTS.length);
for (const settlement of REGIONAL_SETTLEMENTS) {
  assert.ok(settlement.x >= -660 && settlement.x <= 660, settlement.id + ' lies within world X bounds');
  assert.ok(settlement.z >= -900 && settlement.z <= 800, settlement.id + ' lies within world Z bounds');
  assert.ok(isOnProceduralRoad(settlement.x, settlement.z), settlement.id + ' gateway remains connected to the regional road grid');
  assert.equal(getRoadSurfaceAt(settlement.x, settlement.z), 'tarmac', settlement.id + ' anchor is on a drivable road');
}
assert.deepEqual(
  REGIONAL_SETTLEMENTS.map((s) => s.corridor),
  ['west', 'north', 'east', 'south'],
  'the four regional exits cover west, north, east and south',
);
console.log('Regional Malawi settlement checks passed.');
