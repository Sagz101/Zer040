import assert from 'node:assert/strict';
import { advanceFixedSteps } from '../src/game/fixedStepSimulation';

{
  const deltas: number[] = [];
  const result = advanceFixedSteps(0, 1 / 30, 1 / 60, 5, (dt) => {
    deltas.push(dt);
  });
  assert.equal(result.steps, 2, '30 Hz rendering advances two 60 Hz simulation steps');
  assert.deepEqual(deltas, [1 / 60, 1 / 60]);
  assert.equal(result.accumulator, 0);
  assert.equal(result.interpolationAlpha, 0);
}

{
  const deltas: number[] = [];
  const result = advanceFixedSteps(0, 0.2, 1 / 60, 5, (dt) => {
    deltas.push(dt);
  });
  assert.equal(result.steps, 5, 'catch-up work is bounded by the configured step limit');
  assert.equal(deltas.length, 5);
  assert.ok(result.accumulator < 1 / 60, 'excess backlog is discarded rather than causing a spiral of death');
}

{
  let calls = 0;
  const result = advanceFixedSteps(0, 5 / 60, 1 / 60, 5, () => {
    calls += 1;
    return calls === 2;
  });
  assert.equal(result.steps, 2, 'the batch stops immediately when the simulation requests it');
  assert.equal(result.accumulator, 0, 'pause/hit-stop clears accumulated simulation time');
  assert.equal(result.interpolationAlpha, 1);
  assert.equal(result.stopped, true);
}

{
  const result = advanceFixedSteps(1 / 120, 1 / 120, 1 / 60, 5, () => undefined);
  assert.equal(result.steps, 1, 'partial frame deltas combine to produce a fixed step');
  assert.equal(result.accumulator, 0);
}

{
  const result = advanceFixedSteps(Number.NaN, 0.1, 1 / 60, 5, () => {
    throw new Error('invalid scheduler input must not invoke the callback');
  });
  assert.equal(result.steps, 0);
  assert.equal(result.accumulator, 0);
}

console.log('ZERO40 fixed-step scheduler checks passed.');
