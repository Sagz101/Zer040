import assert from 'node:assert/strict';
import { CityTrafficControl } from '../src/game/cityTrafficControl';
import { stepTrafficRecovery } from '../src/game/trafficRecovery';

// A transient queue must not trigger a route change.
let state = stepTrafficRecovery(undefined, { dt: 0.1, obstructionAhead: true, madeProgress: true }).state;
assert.equal(state.blockedSeconds, 0, 'movement through a queue resets the blocked timer');

// Persistent obstruction triggers one recovery after the debounce interval.
let recoveryTriggered = false;
for (let i = 0; i < 30; i++) {
  const step = stepTrafficRecovery(state, { dt: 0.1, obstructionAhead: true, madeProgress: false });
  state = step.state;
  recoveryTriggered ||= step.shouldReplan;
}
assert.equal(recoveryTriggered, true, 'persistent obstruction requests a route recovery');
assert.equal(state.attempts, 1, 'one sustained blockage produces one recovery attempt');
assert.ok(state.retryCooldownSeconds > 6.5, 'recovery applies a retry cooldown');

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

console.log('ZERO40 blocked-road recovery checks passed.');
