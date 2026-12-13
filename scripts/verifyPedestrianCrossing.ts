import assert from 'node:assert/strict';
import { buildSignalisedCrosswalkSpawns, stepSignalisedCrossing } from '../src/game/pedestrianCrossing';

const junctions = [
  { id: 'sig_old_town', x: 0, z: 330 },
  { id: 'sig_capital_south', x: 0, z: 210 },
  { id: 'sig_capital_north', x: 0, z: 125 },
  { id: 'sig_west_rail', x: -96, z: 145 },
];
const spawns = buildSignalisedCrosswalkSpawns(junctions);
assert.equal(spawns.length, 8, 'Every configured signal junction should receive two crossing agents');
for (const junction of junctions) {
  const local = spawns.filter((spawn) => spawn.junctionId === junction.id);
  assert.equal(local.length, 2, `${junction.id} should have two opposing crossing agents`);
  assert.deepEqual(local.map((spawn) => [spawn.x, spawn.z]), [
    [junction.x - 7.5, junction.z + 11],
    [junction.x + 7.5, junction.z - 11],
  ]);
}

let state = { x: -7.5, sideX: -7.5, crossedThisPhase: false };
for (let i = 0; i < 100; i++) {
  const next = stepSignalisedCrossing(state, 'red', 0.1);
  state = next;
}
assert.equal(state.x, 8.5, 'Pedestrian should reach the far kerb during a sustained red phase');
assert.equal(state.sideX, 8.5);
assert.equal(state.crossedThisPhase, true);

// A sustained red phase must not make the pedestrian reverse direction.
const held = stepSignalisedCrossing(state, 'red', 0.1);
assert.equal(held.x, 8.5);
assert.equal(held.sideX, 8.5);

// Green resets the phase latch but keeps the pedestrian safely on the far side.
const green = stepSignalisedCrossing(state, 'green', 0.1);
assert.equal(green.sideX, 8.5);
assert.equal(green.crossedThisPhase, false);

// The next red phase allows a return crossing, but amber does not.
const amber = stepSignalisedCrossing(green, 'amber', 0.1);
assert.equal(amber.x, 8.5);
let returnState = green;
for (let i = 0; i < 100; i++) returnState = stepSignalisedCrossing(returnState, 'red', 0.1);
assert.equal(returnState.x, -8.5);
assert.equal(returnState.crossedThisPhase, true);

// If red ends mid-crossing, the pedestrian retreats to the original kerb.
const partial = stepSignalisedCrossing(
  { x: -2, sideX: -7.5, crossedThisPhase: false },
  'amber',
  0.1,
);
assert.ok(partial.x < -2 && partial.x > -7.5);
console.log('ZERO40 signalised pedestrian crossing checks passed.');
