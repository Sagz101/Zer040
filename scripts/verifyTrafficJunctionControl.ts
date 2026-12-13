import assert from 'node:assert/strict';
import { getNextJunctionMovement, getJunctionSignalDirective } from '../src/game/trafficJunctionControl';
import type { CityTrafficRoute } from '../src/game/cityTrafficControl';

const route: CityTrafficRoute = {
  origin:'oldTownMarket', destination:'eastbankBridge',
  nodeIds:['oldTownCross','capitalRoundabout','anprGantry','courierCrossEast','boulevardNorth','m1Merge'],
  distance:180, estimatedSeconds:18, revision:2,
};
const turn = getNextJunctionMovement(route,3,0,150,1);
assert.ok(turn, 'finds next signalised route junction');
assert.equal(turn!.junctionId,'sig_capital_north');
assert.equal(turn!.movement,'through');
assert.ok(turn!.targetLaneOffset > 0, 'keeps through traffic on its carriageway');

const red = getJunctionSignalDirective(0,350,0,12,'red',0,330,2.4);
assert.ok(red.speedLimit < 12, 'red signal commands progressive braking');
assert.ok(red.distanceToStopLine > 0);
const green = getJunctionSignalDirective(0,350,0,12,'green',0,330,2.4);
assert.equal(green.speedLimit,Infinity,'green signal does not impose a stop');
const amberAtLine = getJunctionSignalDirective(0,338,0,2,'amber',0,330,2.4);
assert.ok(amberAtLine.mustStop || amberAtLine.speedLimit < 2,'amber signal prevents entering the junction when stopping is safe');
console.log('ZERO40 junction movement-control checks passed.');
