import assert from 'node:assert/strict';
import { createMixBus, duckMusic, stepMixBus } from '../src/audio/mixBus';

function approx(actual: number, expected: number, eps = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? label + ': ' : ''}expected ${actual} to be within ${eps} of ${expected}`,
  );
}

function run() {
  // 1. Default gains & master scaling
  const bus = createMixBus();
  const initial = stepMixBus(bus, 0);
  approx(initial.master, 1);
  approx(initial.music, 0.75);
  approx(initial.sfx, 1);
  approx(initial.radio, 1);
  approx(initial.ui, 0.9);
  approx(initial.engine, 1);

  bus.gains.master = 0.5;
  const scaled = stepMixBus(bus, 0);
  approx(scaled.master, 0.5);
  approx(scaled.music, 0.375);
  approx(scaled.sfx, 0.5);
  approx(scaled.radio, 0.5);
  approx(scaled.ui, 0.45);
  approx(scaled.engine, 0.5);
  bus.gains.master = 1;

  // 2. Music ducking under radio / pursuit
  duckMusic(bus, 1.5, 0.28);
  const ducked = stepMixBus(bus, 0.5);
  approx(ducked.music, 0.28, 1e-6, 'music ducked during window');
  approx(ducked.radio, 1, 1e-6, 'radio unaffected by music duck');
  approx(ducked.sfx, 1, 1e-6, 'sfx unaffected by music duck');

  // 3. Music restores after duck duration expires
  const restored = stepMixBus(bus, 1.1);
  approx(restored.music, 0.75, 1e-6, 'music restored after duck');

  // 4. Target gain clamped and invalid duration ignored
  duckMusic(bus, -1, 0.1);
  assert.equal(stepMixBus(bus, 0).music, 0.75);
  duckMusic(bus, Number.NaN, 0.1);
  assert.equal(stepMixBus(bus, 0).music, 0.75);
  duckMusic(bus, 1, 0.001);
  approx(stepMixBus(bus, 0.1).music, 0.05, 1e-6, 'duck target floor clamped at 0.05');

  // 5. Ducking never raises music above user-set gain
  bus.gains.music = 0.2;
  duckMusic(bus, 1, 0.6);
  approx(stepMixBus(bus, 0.1).music, 0.2, 1e-6, 'duck respects lower music setting');

  console.log('verifyMixBus: PASS');
}

run();
