import assert from 'node:assert/strict';
import {
  applyRadialDeadzone,
  rampDigitalInput,
  responseCurve,
  speedSensitiveSteerScale,
} from '../src/game/inputShaping';

function approx(actual: number, expected: number, eps = 1e-6, label = '') {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `${label ? label + ': ' : ''}expected ${actual} to be within ${eps} of ${expected}`,
  );
}

function run() {
  // 1. Radial deadzone & renormalization
  assert.deepEqual(applyRadialDeadzone(0.1, 0.1), { x: 0, y: 0 }); // mag ~0.141 <= 0.18
  assert.deepEqual(applyRadialDeadzone(Number.NaN, 0.5), { x: 0, y: 0 });
  assert.deepEqual(applyRadialDeadzone(0.5, Number.POSITIVE_INFINITY), { x: 0, y: 0 });

  const fullX = applyRadialDeadzone(1, 0, 0.18);
  approx(fullX.x, 1, 1e-6, 'fullX.x');
  approx(fullX.y, 0, 1e-6, 'fullX.y');

  const diag = applyRadialDeadzone(1, 1, 0.18);
  approx(Math.hypot(diag.x, diag.y), 1, 1e-6, 'diag clamped to unit circle');
  approx(diag.x, diag.y, 1e-6, 'diag preserves direction');

  const mid = applyRadialDeadzone(0.59, 0, 0.18); // (0.59 - 0.18) / 0.82 = 0.5
  approx(mid.x, 0.5, 1e-6, 'mid renormalized');

  // 2. Response curve
  approx(responseCurve(0), 0, 1e-6, 'curve zero');
  approx(responseCurve(1, 1.6), 1, 1e-6, 'curve +1');
  approx(responseCurve(-1, 1.6), -1, 1e-6, 'curve -1');
  approx(responseCurve(Number.NaN), 0, 1e-6, 'curve NaN');
  assert.ok(responseCurve(0.5, 1.6) < 0.5, 'exponent > 1 softens mid-stick');
  approx(responseCurve(-0.5, 1.6), -responseCurve(0.5, 1.6), 1e-6, 'curve symmetric');
  approx(responseCurve(2, 1.6), 1, 1e-6, 'curve clamps above 1');

  // 3. Digital ramp
  approx(rampDigitalInput(0, 1, 0.1, 5, 10), 0.5, 1e-6, 'ramp rise');
  approx(rampDigitalInput(1, 0, 0.05, 5, 10), 0.5, 1e-6, 'ramp fall faster');
  approx(rampDigitalInput(0.9, 1, 0.5, 5, 10), 1, 1e-6, 'ramp does not overshoot');
  approx(rampDigitalInput(0.2, 0, 0.5, 5, 10), 0, 1e-6, 'ramp fall stops at target');
  approx(rampDigitalInput(0.2, -1, 0, 5, 10), -1, 1e-6, 'zero dt snaps to target');
  approx(rampDigitalInput(0, 1, Number.NaN, 5, 10), 1, 1e-6, 'NaN dt returns finite target');

  // 4. Speed-sensitive steering scale
  approx(speedSensitiveSteerScale(0), 1, 1e-6, 'stopped full authority');
  approx(speedSensitiveSteerScale(12), 1, 1e-6, 'threshold full authority');
  approx(speedSensitiveSteerScale(-12), 1, 1e-6, 'reverse threshold full authority');
  approx(speedSensitiveSteerScale(42), 0.38, 1e-6, 'high speed min scale');
  approx(speedSensitiveSteerScale(90), 0.38, 1e-6, 'above high speed clamped');
  approx(speedSensitiveSteerScale(27), 0.69, 1e-6, 'midpoint scale');
  approx(speedSensitiveSteerScale(Number.NaN), 1, 1e-6, 'NaN speed safe fallback');

  console.log('verifyInputShaping: PASS');
}

run();
