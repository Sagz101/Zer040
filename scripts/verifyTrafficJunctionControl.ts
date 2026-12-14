import assert from 'node:assert/strict';
import { getNextJunctionMovement, getJunctionSignalDirective, isJunctionExitBlocked } from '../src/game/trafficJunctionControl';
import { CityTrafficControl } from '../src/game/cityTrafficControl';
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


const leftRoute: CityTrafficRoute = {
  origin:'capitalRoundabout', destination:'oldTownMarket',
  nodeIds:['capitalRoundabout','oldTownCross','oldTownMarket'],
  distance:95, estimatedSeconds:10, revision:3,
};
const leftTurn = getNextJunctionMovement(leftRoute,0,0,300,-1);
assert.ok(leftTurn);
assert.equal(leftTurn!.movement,'left','left-hand traffic turn is classified in map coordinates');
assert.ok(leftTurn!.targetLaneOffset < 0,'left turn is guided into its nearside lane');

const exitBlocked = isJunctionExitBlocked(leftRoute, leftTurn!, [
  { x: 0, z: 300, speed: 8 },
  { x: 8, z: 328, speed: 0 },
], 0);
assert.equal(exitBlocked, true, 'green movement must wait when its downstream exit lane is occupied');
const chainedRoute: CityTrafficRoute = {
  origin:'oldTownMarket', destination:'boulevardNorth',
  nodeIds:['capitalGarage','oldTownCross','capitalRoundabout','anprGantry','boulevardNorth'],
  distance:260, estimatedSeconds:26, revision:4,
};
const chainedMovement = getNextJunctionMovement(chainedRoute,0,0,350,1);
assert.ok(chainedMovement);
assert.equal(chainedMovement!.junctionId,'sig_old_town');
const downstreamQueue = isJunctionExitBlocked(chainedRoute, chainedMovement!, [
  { x: 0, z: 350, speed: 8 },
  { x: 0, z: 215, speed: 0 },
], 0);
assert.equal(downstreamQueue, true,
  'a stopped queue at the next signal blocks entry even when the immediate exit segment is clear');
const downstreamFlowing = isJunctionExitBlocked(chainedRoute, chainedMovement!, [
  { x: 0, z: 350, speed: 8 },
  { x: 0, z: 215, speed: 7 },
], 0);
assert.equal(downstreamFlowing, false,
  'moving downstream traffic does not create a permanent junction hold');

const exitClear = isJunctionExitBlocked(leftRoute, leftTurn!, [
  { x: 0, z: 300, speed: 8 },
  { x: 30, z: 322, speed: 0 },
], 0);
assert.equal(exitClear, false, 'traffic outside the planned exit lane must not block junction entry');
const gradeSeparatedClear = isJunctionExitBlocked(leftRoute, leftTurn!, [
  { x: 0, z: 300, speed: 8, elevation: 0 },
  { x: 8, z: 328, speed: 0, elevation: 8 },
], 0);
assert.equal(gradeSeparatedClear, false, 'grade-separated traffic must not block the surface junction');

const red = getJunctionSignalDirective(0,350,0,12,'red',0,330,2.4);
assert.ok(red.speedLimit < 12, 'red signal commands progressive braking');
assert.ok(red.distanceToStopLine > 0);
const green = getJunctionSignalDirective(0,350,0,12,'green',0,330,2.4);
assert.equal(green.speedLimit,Infinity,'green signal does not impose a stop');
const amberApproach = getJunctionSignalDirective(0,350,0,12,'amber',0,330,2.4);
assert.ok(amberApproach.speedLimit < 12,'amber signal initiates braking when there is enough distance to stop safely');

const signalControl = new CityTrafficControl();
assert.equal(signalControl.getMovementSignalAspect('sig_old_town','northSouth','through'), 'green');
assert.equal(signalControl.getMovementSignalAspect('sig_old_town','northSouth','left'), 'red',
  'left-turn traffic waits for its protected arrow even while through traffic has green');
for (let i = 0; i < 38; i++) signalControl.step(0.25);
assert.equal(signalControl.getMovementSignalAspect('sig_old_town','northSouth','left'), 'green',
  'protected left-turn phase opens after through traffic');

console.log('ZERO40 junction movement-control checks passed.');
