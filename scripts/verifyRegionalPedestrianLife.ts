import assert from 'node:assert/strict';
import { stepRuralAmbientActor, type RuralAmbientActorState } from '../src/game/regionalPedestrianLife';

const makeActor = (kind: RuralAmbientActorState['kind'], x: number, z: number): RuralAmbientActorState => ({
  kind, x, z, anchorX: x, anchorZ: z, radiusX: 3, radiusZ: 2,
  heading: 0, phase: 0.7, speed: kind === 'trader' ? 0.72 : 0.38, turnRate: 2,
});

const walker = makeActor('trader', 0, 0);
for (let i = 0; i < 1200; i++) {
  const result = stepRuralAmbientActor(walker, 1 / 60);
  assert.ok(Number.isFinite(result.x) && Number.isFinite(result.z), 'movement remains finite');
  const nx = (result.x - walker.anchorX) / walker.radiusX;
  const nz = (result.z - walker.anchorZ) / walker.radiusZ;
  assert.ok(nx * nx + nz * nz <= 1.000001, 'trader remains inside the settlement footpath area');
}

const goat = makeActor('livestock', 0, 0);
const nearbyTrader = makeActor('trader', 0.8, 0);
const initialDistance = Math.hypot(goat.x - nearbyTrader.x, goat.z - nearbyTrader.z);
for (let i = 0; i < 90; i++) stepRuralAmbientActor(goat, 1 / 60, [nearbyTrader]);
assert.ok(Math.hypot(goat.x - nearbyTrader.x, goat.z - nearbyTrader.z) > initialDistance, 'livestock steers away from a nearby trader');

const first = makeActor('livestock', 1, -1);
const second = { ...first };
for (let i = 0; i < 180; i++) {
  stepRuralAmbientActor(first, 1 / 60);
  stepRuralAmbientActor(second, 1 / 60);
}
assert.equal(first.x, second.x, 'movement is deterministic for identical initial states');
assert.equal(first.z, second.z, 'movement is deterministic for identical initial states');

const stopped = stepRuralAmbientActor(first, 0);
assert.equal(stopped.x, first.x, 'zero-delta step does not move the actor');
console.log('Rural pedestrian and livestock simulation checks passed.');
