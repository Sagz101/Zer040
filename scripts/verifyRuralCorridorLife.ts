import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { generateRuralActivityLayout } from '../src/game/ruralCorridorLife';
import { WORLD_BOUNDS, getRoadSurfaceAt } from '../src/game/worldData';
import { isOnProceduralRoad } from '../src/game/proceduralCity';
import { getRegionalRoadAt } from '../src/game/regionalRoadNetwork';
import { isOnMountainRoad } from '../src/game/mountainRoads';

for (const settlement of REGIONAL_SETTLEMENTS) {
  const first = generateRuralActivityLayout(settlement, 2063);
  const second = generateRuralActivityLayout(settlement, 2063);
  assert.deepEqual(first, second, settlement.id + ' rural activity is deterministic');
  assert.ok(first.placements.length >= 3, settlement.id + ' has rural activity beyond the trading centre');
  assert.ok(first.placements.some(p => p.kind === 'fuelStop'), settlement.id + ' has a fuel stop');
  assert.ok(first.placements.some(p => p.kind === 'busStop'), settlement.id + ' has a rural bus stop');
  for (const p of first.placements) {
    assert.ok(p.x >= WORLD_BOUNDS.minX && p.x <= WORLD_BOUNDS.maxX && p.z >= WORLD_BOUNDS.minZ && p.z <= WORLD_BOUNDS.maxZ, settlement.id + ' activity remains inside world bounds');
    assert.notEqual(getRoadSurfaceAt(p.x, p.z), 'tarmac', settlement.id + ' activity clears paved roads');
    assert.equal(isOnProceduralRoad(p.x, p.z, 10), false, settlement.id + ' activity clears city roads');
    assert.equal(isOnMountainRoad(p.x, p.z, 10), false, settlement.id + ' activity clears mountain roads');
    assert.equal(getRegionalRoadAt(p.x, p.z, 10), null, settlement.id + ' activity clears regional roads');
  }
}
assert.ok(generateRuralActivityLayout(REGIONAL_SETTLEMENTS.find(s => s.id === 'salima')!, 2063).placements.some(p => p.kind === 'fishingHut'), 'lakeshore settlements gain fishing compounds');
assert.ok(generateRuralActivityLayout(REGIONAL_SETTLEMENTS.find(s => s.id === 'chikangawa')!, 2063).placements.some(p => p.kind === 'forestryYard'), 'Chikangawa gains forestry activity');
assert.ok(generateRuralActivityLayout(REGIONAL_SETTLEMENTS.find(s => s.id === 'mulanje')!, 2063).placements.some(p => p.kind === 'teaShed'), 'Mulanje gains tea-estate activity');
console.log('Rural corridor activity checks passed.');
