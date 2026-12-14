import assert from 'node:assert/strict';
import { CityTrafficControl } from '../src/game/cityTrafficControl';
import { DISTRICT_GRAPH_NODES, DISTRICT_GRAPH_EDGES } from '../src/game/districtRoadGraph';
import { REGIONAL_ROAD_EDGES, REGIONAL_ROAD_NODES, getRegionalRoadAt } from '../src/game/regionalRoadNetwork';
import { groundHeightAt } from '../src/game/worldData';

const ids = new Set(DISTRICT_GRAPH_NODES.map((node) => node.id));
assert.equal(ids.size, DISTRICT_GRAPH_NODES.length, 'regional graph node IDs remain unique');
for (const edge of DISTRICT_GRAPH_EDGES) {
  assert.ok(ids.has(edge.from), edge.from + ' edge origin exists');
  assert.ok(ids.has(edge.to), edge.to + ' edge destination exists');
}
const traffic = new CityTrafficControl();
const destinations = ['mchinjiGateway','dowaGateway','salimaGateway','dedzaGateway','mponelaTradingCentre','nkhomaMission','chipokaJunction','lifuwuTradingCentre'];
for (const destination of destinations) {
  const route = traffic.planRoute('m1Merge', destination);
  assert.ok(route, destination + ' is reachable from Lilongwe');
  assert.equal(route!.nodeIds[0], 'm1Merge');
  assert.equal(route!.nodeIds.at(-1), destination);
  assert.ok(route!.distance > 100, destination + ' requires a genuine regional journey');
  assert.equal(route!.speedLimitsMps?.length, route!.nodeIds.length - 1, destination + ' carries a speed limit for every road segment');
}
for (const edge of REGIONAL_ROAD_EDGES) {
  assert.ok(['primary','secondary','gravel'].includes(edge.roadClass));
  assert.ok(edge.speedLimitKmh >= 35 && edge.speedLimitKmh <= 100);
  assert.ok(edge.width >= 6 && edge.width <= 14);
}
const nkhomaRoute = traffic.planRoute('m1Merge','nkhomaMission');
assert.ok(nkhomaRoute?.speedLimitsMps?.some((limit) => limit <= 45/3.6), 'gravel road speed is enforced on the Nkhoma branch');
const lifuwuRoute = traffic.planRoute('m1Merge','lifuwuTradingCentre');
assert.ok(lifuwuRoute?.speedLimitsMps?.some((limit) => limit <= 40/3.6), 'gravel road speed is enforced on the Lifuwu branch');
for (const node of REGIONAL_ROAD_NODES) {
  assert.ok(getRegionalRoadAt(node.x,node.z,2), node.id + ' lies on its regional road');
}
const terrainSamples = [groundHeightAt(-420,-500),groundHeightAt(-420,-650),groundHeightAt(0,615),groundHeightAt(80,615),groundHeightAt(365,390)];
assert.ok(Math.max(...terrainSamples)-Math.min(...terrainSamples) > 3, 'regional terrain has meaningful elevation variation');
console.log('Regional highway graph, settlement reachability, road classes and terrain checks passed.');
