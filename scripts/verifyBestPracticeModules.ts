/**
 * Deterministic checks for best-practice modules. Run:
 *   bunx tsx scripts/verifyBestPracticeModules.ts
 */
import { advanceFixedSteps } from '../src/game/fixedStepSimulation';
import {
  applyRadialDeadzone,
  responseCurve,
  rampDigitalInput,
  speedSensitiveSteerScale,
} from '../src/game/inputShaping';
import {
  createFrameBudgetState,
  tickFrameBudget,
  qualityMultiplier,
} from '../src/game/frameBudget';
import {
  createGameFeelState,
  triggerHitStop,
  stepGameFeel,
  triggerShake,
  sampleShakeOffset,
} from '../src/game/gameFeelRuntime';
import { ObjectPool } from '../src/game/objectPool';
import { createMixBus, duckMusic, stepMixBus } from '../src/audio/mixBus';
import { resolveLaunchPerfProfile } from '../src/game/launchPerfProfile';

function assert(cond: boolean, msg: string) {
  if (!cond) throw new Error(msg);
}

{
  let steps = 0;
  const r = advanceFixedSteps(0, 1.0, 1 / 60, 4, () => {
    steps += 1;
  });
  assert(steps === 4, `expected max 4 catch-up steps, got ${steps}`);
  assert(r.steps === 4, 'steps field mismatch');
}

{
  const z = applyRadialDeadzone(0.05, 0.05, 0.18);
  assert(z.x === 0 && z.y === 0, 'deadzone should zero small sticks');
  const o = applyRadialDeadzone(1, 0, 0.18);
  assert(Math.abs(o.x - 1) < 1e-6, 'full stick should stay near 1');
}

assert(responseCurve(0) === 0, 'curve 0');
assert(Math.abs(responseCurve(1, 2) - 1) < 1e-9, 'curve 1');
assert(speedSensitiveSteerScale(0) === 1, 'low speed full steer');
assert(speedSensitiveSteerScale(50) < 0.5, 'high speed reduced steer');

{
  let v = 0;
  v = rampDigitalInput(v, 1, 0.05, 6.5, 9);
  assert(v > 0 && v < 1, 'ramp should approach target');
}

{
  const s = createFrameBudgetState('high');
  for (let i = 0; i < 30; i++) tickFrameBudget(s, 0.04);
  assert(s.tier === 'medium' || s.tier === 'low', `expected degrade, got ${s.tier}`);
  const m = qualityMultiplier(s.tier);
  assert(m.trafficDensity < 1, 'low tier should reduce traffic');
}

{
  const f = createGameFeelState();
  triggerHitStop(f, 0.1, 0.2);
  const scaled = stepGameFeel(f, 0.016);
  assert(scaled < 0.016, 'hit-stop should scale dt');
  triggerShake(f, 0.5, 0.2);
  const off = sampleShakeOffset(f, 0.65);
  assert(Number.isFinite(off.x) && Number.isFinite(off.y), 'shake offset');
}

{
  const pool = new ObjectPool(
    () => ({ v: 0 }),
    (o) => {
      o.v = 0;
    },
    2,
    8,
  );
  const a = pool.acquire();
  a.v = 3;
  pool.release(a);
  const b = pool.acquire();
  assert(b.v === 0, 'reset on release');
}

{
  const bus = createMixBus();
  duckMusic(bus, 2, 0.25);
  const g = stepMixBus(bus, 0.1);
  assert(g.music <= 0.25 * g.master + 1e-6, 'music ducked');
}

{
  const mobile = resolveLaunchPerfProfile({ isMobile: true, hardwareConcurrency: 4 });
  assert(mobile.tier === 'low', 'mobile low tier');
  const desktop = resolveLaunchPerfProfile({
    hardwareConcurrency: 12,
    deviceMemoryGb: 16,
    preferQuality: true,
  });
  assert(desktop.tier === 'high', 'desktop high tier');
}

console.log('verifyBestPracticeModules: all checks passed');
