import assert from 'node:assert/strict';
import { stepRuralAmbientActor, sweptRuralActorHit, type RuralAmbientActorState } from '../src/game/regionalPedestrianLife';

const makeActor = (kind: RuralAmbientActorState['kind'], x: number, z: number): RuralAmbientActorState => ({
  kind, x, z, anchorX: x, anchorZ: z, radiusX: 3, radiusZ: 2,
  heading: 0, phase: 0.7, speed: kind === 'trader' ? 0.72 : 0.38, turnRate: 2,
});

const walker = makeActor('trader', 0, 0);
let sawPause = false;
let sawStartle = false;
for (let i = 0; i < 2400; i++) {
  const result = stepRuralAmbientActor(walker, 1 / 60);
  sawPause ||= result.behaviour === 'grazing';
  sawStartle ||= result.behaviour === 'startled';
  assert.ok(Number.isFinite(result.x) && Number.isFinite(result.z), 'movement remains finite');
  const nx = (result.x - walker.anchorX) / walker.radiusX;
  const nz = (result.z - walker.anchorZ) / walker.radiusZ;
  assert.ok(nx * nx + nz * nz <= 1.000001, 'trader remains inside the settlement footpath area');
}
assert.ok(sawPause, 'traders occasionally pause rather than walking continuously');
assert.ok(sawStartle, 'traders make occasional unpredictable evasive turns');

const goat = makeActor('livestock', 0, 0);
const nearbyTrader = makeActor('trader', 0.8, 0);
const initialDistance = Math.hypot(goat.x - nearbyTrader.x, goat.z - nearbyTrader.z);
for (let i = 0; i < 90; i++) stepRuralAmbientActor(goat, 1 / 60, [nearbyTrader]);
assert.ok(Math.hypot(goat.x - nearbyTrader.x, goat.z - nearbyTrader.z) > initialDistance, 'livestock steers away from a nearby trader');

const startledGoat = makeActor('livestock', 0, 0);
const approachingVehicle = { x: 9, z: 0, velocityX: -7, velocityZ: 0 };
const startledStep = stepRuralAmbientActor(startledGoat, 1 / 30, [], [approachingVehicle]);
assert.equal(startledStep.behaviour, 'startled', 'livestock startles when a vehicle is closing in');
assert.ok(startledStep.x < 0, 'livestock moves away from the approaching vehicle');

const cautiousTrader = makeActor('trader', 0, 0);
const recedingVehicle = { x: 9, z: 0, velocityX: 7, velocityZ: 0 };
const recedingStep = stepRuralAmbientActor(cautiousTrader, 1 / 30, [], [recedingVehicle]);
assert.notEqual(recedingStep.behaviour, 'startled', 'a vehicle moving away does not trigger a false startle');

const distantTrader = makeActor('trader', 0, 0);
const distantStep = stepRuralAmbientActor(distantTrader, 1 / 30, [], [{ x: 40, z: 0, velocityX: -12, velocityZ: 0 }]);
assert.notEqual(distantStep.behaviour, 'startled', 'distant traffic does not trigger a reaction');

const herdA = makeActor('livestock', 0, 0);
const herdB = makeActor('livestock', 3.5, 0);
herdB.heading = 1.2; // a neighbouring animal already moving on a different bearing
const isolated = makeActor('livestock', 0, 0);
for (let i = 0; i < 120; i++) {
  stepRuralAmbientActor(herdA, 1 / 30, [herdB]);
  stepRuralAmbientActor(isolated, 1 / 30);
}
assert.ok(Math.abs(herdA.heading - isolated.heading) > 0.01 || Math.abs(herdA.x - isolated.x) > 0.01 || Math.abs(herdA.z - isolated.z) > 0.01,
  'nearby livestock influences movement through loose herd cohesion');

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
assert.equal(stopped.speedScale, 0, 'zero-delta step does not advance movement');
console.log('Rural pedestrian and livestock simulation checks passed.');

const sweptHit = sweptRuralActorHit(-12, 0, 12, 0, 0, 0, 1.4);
assert.ok(sweptHit, 'a fast vehicle crossing an actor between frames is detected');
assert.equal(sweptHit?.x, 0, 'swept collision reports the closest point on the player path');
assert.equal(sweptRuralActorHit(-12, 4, 12, 4, 0, 0, 1.4), null, 'nearby but separated paths do not collide');
assert.ok(sweptRuralActorHit(0, 0, 0, 0, 0.5, 0, 1.4), 'overlapping actors are detected even when the player is stationary');
const crossingWildlife = sweptRuralActorHit(-8, 0, 8, 0, 0, 8, 1.2, 0, -8);
assert.ok(crossingWildlife, 'crossing vehicle and wildlife paths are detected even when neither endpoint overlaps');
console.log('Swept rural actor collision checks passed.');

const impactedGoat = makeActor('livestock', 0, 0);
impactedGoat.impactVelocityX = 4.8;
impactedGoat.impactVelocityZ = 0;
impactedGoat.impactRemaining = 0.72;
const initialImpactSpeed = Math.hypot(impactedGoat.impactVelocityX, impactedGoat.impactVelocityZ);
for (let i = 0; i < 18; i++) stepRuralAmbientActor(impactedGoat, 1 / 60);
assert.ok(impactedGoat.x > 0.5, 'impact impulse displaces livestock away from the collision');
assert.ok(Math.hypot(impactedGoat.impactVelocityX ?? 0, impactedGoat.impactVelocityZ ?? 0) < initialImpactSpeed,
  'impact velocity is damped over time');
assert.ok(stepRuralAmbientActor(makeActor('trader', 0, 0), 1 / 60).impactSpeed === 0,
  'ordinary movement exposes no impact animation intensity');
const animationActor = makeActor('livestock', 0, 0);
animationActor.impactVelocityX = 4.8;
animationActor.impactRemaining = 0.72;
const impactPose = stepRuralAmbientActor(animationActor, 1 / 60);
assert.ok(impactPose.impactSpeed > 0, 'impact state exposes a non-zero animation intensity');
const laterPose = stepRuralAmbientActor(animationActor, 1 / 60);
assert.ok(laterPose.impactSpeed < impactPose.impactSpeed, 'impact animation intensity fades with physical impulse');
for (let i = 0; i < 180; i++) stepRuralAmbientActor(impactedGoat, 1 / 60);
const impactNx = (impactedGoat.x - impactedGoat.anchorX) / impactedGoat.radiusX;
const impactNz = (impactedGoat.z - impactedGoat.anchorZ) / impactedGoat.radiusZ;
assert.ok(impactNx * impactNx + impactNz * impactNz <= 1.000001, 'impact recovery keeps livestock within its settlement bounds');
assert.equal(impactedGoat.impactRemaining, 0, 'impact response eventually returns control to normal movement');
console.log('Rural actor impact-physics checks passed.');
