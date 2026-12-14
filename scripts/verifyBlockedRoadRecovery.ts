import assert from 'node:assert/strict';
import { CityTrafficControl } from '../src/game/cityTrafficControl';
import { advanceTrafficReverse, stepTrafficRecovery } from '../src/game/trafficRecovery';
import { isTrafficReversePathClear, planTrafficLaneAndOvertake, SolidObbBody } from '../src/game/trafficSimulation';

// A transient queue must not trigger a route change.
let state = stepTrafficRecovery(undefined, { dt: 0.1, obstructionAhead: true, madeProgress: true }).state;
assert.equal(state.blockedSeconds, 0, 'movement through a queue resets the blocked timer');

// Persistent obstruction triggers one recovery after the debounce interval.
let recoveryTriggered = false;
for (let i = 0; i < 30; i++) {
  const step = stepTrafficRecovery(state, { dt: 0.1, obstructionAhead: true, madeProgress: false, rearClear: true });
  state = step.state;
  recoveryTriggered ||= step.shouldReplan;
}
assert.equal(recoveryTriggered, true, 'persistent obstruction requests a route recovery');
assert.equal(state.attempts, 1, 'one sustained blockage produces one recovery attempt');
assert.ok(state.reverseSecondsRemaining > 1, 'a clear rear path authorises a short reverse escape');
assert.ok(state.retryCooldownSeconds > 6.5, 'recovery applies a retry cooldown');

// Reverse is cancelled immediately if a vehicle enters the rear swept path.
const blockedReverse = advanceTrafficReverse(state, 0.1, false);
assert.equal(blockedReverse.reversing, false, 'reverse manoeuvre aborts when the rear path becomes occupied');
assert.equal(blockedReverse.state.reverseSecondsRemaining, 0, 'aborted reverse clears its active timer');

// A single-lane obstruction can request recovery without closing the whole road.
let laneOnly = stepTrafficRecovery(undefined, {
  dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: false,
});
let laneRecoveryRequested = false;
let laneRoadClosureRequested = false;
for (let i = 0; i < 30; i++) {
  laneOnly = stepTrafficRecovery(laneOnly.state, {
    dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: false,
  });
  laneRecoveryRequested ||= laneOnly.shouldReplan;
  laneRoadClosureRequested ||= laneOnly.shouldCloseRoad;
}
assert.equal(laneRecoveryRequested, true, 'persistent lane obstruction can still request a local recovery');
assert.equal(laneRoadClosureRequested, false, 'a single blocked lane must not close the mapped road edge');

// Stationary vehicles across all lanes are a traffic queue, not a physical road closure.
let stoppedQueueClosureRequested = false;
let stoppedQueueRecovery = stepTrafficRecovery(undefined, {
  dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: false,
});
for (let i = 0; i < 30; i++) {
  stoppedQueueRecovery = stepTrafficRecovery(stoppedQueueRecovery.state, {
    dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: false,
  });
  stoppedQueueClosureRequested ||= stoppedQueueRecovery.shouldCloseRoad;
}
assert.equal(stoppedQueueClosureRequested, false, 'stationary signal queues must not close the road graph');

let fullRoad = stepTrafficRecovery(undefined, {
  dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: true,
});
let fullRoadClosureRequested = false;
for (let i = 0; i < 30; i++) {
  fullRoad = stepTrafficRecovery(fullRoad.state, {
    dt: 0.1, obstructionAhead: true, madeProgress: false, roadClosureRecommended: true,
  });
  fullRoadClosureRequested ||= fullRoad.shouldCloseRoad;
}
assert.equal(fullRoadClosureRequested, true, 'a confirmed carriageway-wide blockage can close the mapped road edge');

// Cooldown prevents route churn even if the same obstruction remains.
let cooldownTriggered = false;
for (let i = 0; i < 30; i++) {
  const step = stepTrafficRecovery(state, { dt: 0.1, obstructionAhead: true, madeProgress: false });
  state = step.state;
  cooldownTriggered ||= step.shouldReplan;
}
assert.equal(cooldownTriggered, false, 'the retry cooldown suppresses repeated impossible manoeuvres');

// Clearing the obstruction resets accumulated blocked time and retry history.
state = stepTrafficRecovery(state, { dt: 0.1, obstructionAhead: false, madeProgress: true }).state;
assert.equal(state.blockedSeconds, 0, 'cleared road resets blocked duration');
assert.equal(state.attempts, 0, 'cleared road resets recovery attempts');

// The city route planner can retain the original destination while avoiding a
// newly closed road edge, rather than assigning an unrelated destination.
const control = new CityTrafficControl();
const original = control.planRoute('oldTownCross', 'm1Merge');
assert.ok(original && original.nodeIds.length > 2, 'test route exists');
const blockedFrom = original.nodeIds[0];
const blockedTo = original.nodeIds[1];
control.setRoadClosure(blockedFrom, blockedTo, 60);
const rerouted = control.planRouteFromPosition(0, 330, 'm1Merge');
assert.ok(rerouted, 'alternate route remains reachable');
assert.equal(rerouted.destination, 'm1Merge', 'reroute preserves destination');
for (let i = 0; i < rerouted.nodeIds.length - 1; i++) {
  assert.notDeepEqual(
    [rerouted.nodeIds[i], rerouted.nodeIds[i + 1]],
    [blockedFrom, blockedTo],
    'reroute does not traverse the closed edge',
  );
  assert.notDeepEqual(
    [rerouted.nodeIds[i], rerouted.nodeIds[i + 1]],
    [blockedTo, blockedFrom],
    'reroute does not traverse the closed edge in reverse',
  );
}

const self: SolidObbBody = { id: 'self', kind: 'sedan', x: 0, z: 0, heading: 0, speed: 0, dir: 1, elevation: 0, halfHeight: 0.9 };
const clearBodies: SolidObbBody[] = [self];
assert.equal(isTrafficReversePathClear(0, 'z', 0, 0, 1, clearBodies, []), true, 'empty rear lane permits a controlled reverse');
const rearVehicle: SolidObbBody = { ...self, id: 'rear', x: 0, z: -5, dir: 1 };
assert.equal(isTrafficReversePathClear(0, 'z', 0, 0, 1, [self, rearVehicle], []), false, 'vehicle behind blocks reverse');
const rearObstacle = { x: 0, z: -5, radius: 1, blocksLane: true } as const;
assert.equal(isTrafficReversePathClear(0, 'z', 0, 0, 1, clearBodies, [rearObstacle]), false, 'static obstacle behind blocks reverse');

const lanePlannerInput = {
  selfIndex: 0,
  selfKind: 'sedan' as const,
  corridor: 'main',
  axis: 'z' as const,
  x: 3.5,
  z: 0,
  dir: 1 as const,
  laneOffset: 3.5,
  targetLaneOffset: 3.5,
  desiredCruiseSpeed: 12,
  currentSpeed: 8,
  laneChangeCooldown: 0,
  multiLaneAllowed: true,
  roadCenterAtZ: 0,
  candidateLanes: [3.5, 6.8],
  vehicles: [self],
  obstacles: [
    { x: 3.5, z: 15, radius: 1, blocksLane: true },
    { x: 6.8, z: 15, radius: 1, blocksLane: true },
  ],
};
const fullyBlocked = planTrafficLaneAndOvertake(lanePlannerInput);
assert.equal(fullyBlocked.carriagewayBlocked, true, 'obstructions across all usable lanes are recognised');
assert.equal(fullyBlocked.blockedLaneCount, 2, 'both candidate lanes are counted as blocked');
assert.equal(fullyBlocked.targetSpeed, 0, 'vehicle stops rather than attempting an unsafe pass');

const singleLaneBlocked = planTrafficLaneAndOvertake({
  ...lanePlannerInput,
  obstacles: [{ x: 3.5, z: 15, radius: 1, blocksLane: true }],
});
assert.equal(singleLaneBlocked.carriagewayBlocked, false, 'a clear adjacent lane prevents a false full-road blockage');
assert.equal(singleLaneBlocked.laneChanged, true, 'vehicle selects a clear adjacent lane when safe');

const stoppedInBothLanes: SolidObbBody[] = [
  self,
  { ...self, id: 'queue-a', x: 3.5, z: 12, speed: 0, dir: 1, corridor: 'main' },
  { ...self, id: 'queue-b', x: 6.8, z: 12, speed: 0, dir: 1, corridor: 'main' },
];
const stoppedQueue = planTrafficLaneAndOvertake({
  ...lanePlannerInput,
  obstacles: [],
  vehicles: stoppedInBothLanes,
});
assert.equal(stoppedQueue.carriagewayBlocked, true, 'stationary vehicles occupying every lane are a full carriageway blockage');

const movingQueue = planTrafficLaneAndOvertake({
  ...lanePlannerInput,
  obstacles: [],
  vehicles: stoppedInBothLanes.map((body) => ({ ...body, speed: 5 })),
});
assert.equal(movingQueue.carriagewayBlocked, false, 'moving traffic queues are not misclassified as impassable roadblocks');

console.log('ZERO40 blocked-road, carriageway detection and safe-reverse checks passed.');
