import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { findRegionalAmbientRoute } from '../src/game/regionalAmbientLife';

let roadTrafficHubs = 0;
for (const settlement of REGIONAL_SETTLEMENTS) {
  const route = findRegionalAmbientRoute(settlement);
  if (route) {
    roadTrafficHubs++;
    assert.ok(route.distanceToSettlement <= 155, settlement.id + ' traffic route remains local to the settlement');
    assert.ok(route.width >= 7, settlement.id + ' route uses a real regional carriageway');
    assert.ok(Math.hypot(route.to.x - route.from.x, route.to.z - route.from.z) > 20, settlement.id + ' route has usable length');
  }
}
assert.ok(roadTrafficHubs >= 8, 'the connected gateway settlements receive moving regional road traffic');
for (const id of ['mchinji', 'dowa', 'salima', 'dedza', 'mponela', 'nkhoma', 'chipoka', 'lifuwu']) {
  const settlement = REGIONAL_SETTLEMENTS.find((item) => item.id === id)!;
  assert.ok(findRegionalAmbientRoute(settlement), id + ' has a moving minibus/pickup corridor');
}
console.log('Regional ambient life route checks passed.');
