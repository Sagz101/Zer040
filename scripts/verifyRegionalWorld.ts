import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { isOnProceduralRoad } from '../src/game/proceduralCity';
import { getRoadSurfaceAt } from '../src/game/worldData';
import { getRegionalRoadAt } from '../src/game/regionalRoadNetwork';
import { WORLD_BOUNDS } from '../src/game/worldData';

assert.equal(REGIONAL_SETTLEMENTS.length, 8, 'four gateways and four roadside settlements must be represented');
assert.deepEqual(
  REGIONAL_SETTLEMENTS.map((s) => s.id),
  ['mchinji', 'dowa', 'salima', 'dedza', 'mponela', 'nkhoma', 'chipoka', 'lifuwu'],
  'regional hubs have stable, unique identities',
);
assert.equal(new Set(REGIONAL_SETTLEMENTS.map((s) => s.id)).size, REGIONAL_SETTLEMENTS.length);
for (const settlement of REGIONAL_SETTLEMENTS) {
  assert.ok(settlement.x >= WORLD_BOUNDS.minX && settlement.x <= WORLD_BOUNDS.maxX, settlement.id + ' lies within world X bounds');
  assert.ok(settlement.z >= WORLD_BOUNDS.minZ && settlement.z <= WORLD_BOUNDS.maxZ, settlement.id + ' lies within world Z bounds');
  assert.ok(isOnProceduralRoad(settlement.x, settlement.z) || getRegionalRoadAt(settlement.x, settlement.z, 2), settlement.id + ' gateway remains connected to the regional road grid');
  const regionalRoad = getRegionalRoadAt(settlement.x, settlement.z, 2);
  assert.ok(regionalRoad || getRoadSurfaceAt(settlement.x, settlement.z) === 'tarmac', settlement.id + ' anchor is on a drivable road');
  if (regionalRoad?.roadClass !== 'gravel') assert.equal(getRoadSurfaceAt(settlement.x, settlement.z), 'tarmac', settlement.id + ' paved approach has tarmac surface');
}
assert.deepEqual(
  REGIONAL_SETTLEMENTS.slice(0, 4).map((s) => s.corridor),
  ['west', 'north', 'east', 'south'],
  'the four regional exits cover west, north, east and south',
);
console.log('Regional Malawi settlement checks passed.');
