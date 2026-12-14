import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS, getRegionalStreamingThresholds } from '../src/game/regionalWorld';
import { isOnProceduralRoad } from '../src/game/proceduralCity';
import { getRoadSurfaceAt } from '../src/game/worldData';
import { getRegionalRoadAt } from '../src/game/regionalRoadNetwork';
import { WORLD_BOUNDS } from '../src/game/worldData';
import { isOnMountainRoad } from '../src/game/mountainRoads';

assert.equal(REGIONAL_SETTLEMENTS.length, 12, 'regional gateways, roadside settlements and remote highland hubs must be represented');
assert.deepEqual(
  REGIONAL_SETTLEMENTS.map((s) => s.id),
  ['mchinji', 'dowa', 'salima', 'dedza', 'mponela', 'nkhoma', 'chipoka', 'lifuwu', 'chikangawa', 'mulanje', 'capeMaclear', 'dedzaEscarpment'],
  'regional hubs have stable, unique identities',
);
assert.equal(new Set(REGIONAL_SETTLEMENTS.map((s) => s.id)).size, REGIONAL_SETTLEMENTS.length);
assert.deepEqual(getRegionalStreamingThresholds(0), { enter: 245, exit: 305 }, 'ground streaming keeps the normal enter/exit radii');
assert.deepEqual(getRegionalStreamingThresholds(50), { enter: 505, exit: 565 }, 'airborne streaming loads regional hubs earlier');
assert.ok(getRegionalStreamingThresholds(100).exit > getRegionalStreamingThresholds(50).exit, 'higher altitude expands the regional preview radius');
for (const settlement of REGIONAL_SETTLEMENTS) {
  assert.ok(settlement.x >= WORLD_BOUNDS.minX && settlement.x <= WORLD_BOUNDS.maxX, settlement.id + ' lies within world X bounds');
  assert.ok(settlement.z >= WORLD_BOUNDS.minZ && settlement.z <= WORLD_BOUNDS.maxZ, settlement.id + ' lies within world Z bounds');
  assert.ok(isOnProceduralRoad(settlement.x, settlement.z) || getRegionalRoadAt(settlement.x, settlement.z, 2) || isOnMountainRoad(settlement.x, settlement.z, 3), settlement.id + ' gateway remains connected to a drivable road');
  const regionalRoad = getRegionalRoadAt(settlement.x, settlement.z, 2);
  assert.ok(regionalRoad || isOnMountainRoad(settlement.x, settlement.z, 3) || getRoadSurfaceAt(settlement.x, settlement.z) === 'tarmac', settlement.id + ' anchor is on a drivable road');
  if (regionalRoad?.roadClass !== 'gravel' && !isOnMountainRoad(settlement.x, settlement.z, 3)) assert.equal(getRoadSurfaceAt(settlement.x, settlement.z), 'tarmac', settlement.id + ' paved approach has tarmac surface');
}
assert.deepEqual(
  REGIONAL_SETTLEMENTS.slice(0, 4).map((s) => s.corridor),
  ['west', 'north', 'east', 'south'],
  'the four regional exits cover west, north, east and south',
);
console.log('Regional Malawi settlement checks passed.');
