import assert from 'node:assert/strict';
import { getWildlifeImpactImpulse, stepWildlifeMotion, type WildlifeMotionState } from '../src/game/wildlifeBehaviour';

const base: WildlifeMotionState = {
  x: 18, z: 0, heading: Math.PI / 2,
  velocityX: 0, velocityZ: 0, alert: 0, flightTimer: 0,
};
const fleeing = stepWildlifeMotion(base, {
  species: 'impala', homeX: 18, homeZ: 0,
  playerX: 0, playerZ: 0, playerVelocityX: 12, playerVelocityZ: 0,
  dt: 1 / 60, phase: 0.8, elapsed: 1,
});
assert.ok(fleeing.flightTimer > 0, 'approaching vehicles must trigger a flight response');
assert.ok(fleeing.velocityX > 0, 'wildlife must accelerate away from the approaching vehicle');
assert.ok(fleeing.alert > 0, 'threat response must raise the alert state');
assert.ok(fleeing.x > base.x, 'wildlife must move away rather than remain a static roadside prop');

const bird = stepWildlifeMotion({ ...base, x: 12 }, {
  species: 'guineafowl', homeX: 12, homeZ: 0,
  playerX: 0, playerZ: 0, playerVelocityX: 0, playerVelocityZ: 0,
  dt: 1 / 60, phase: 1.2, elapsed: 2,
});
assert.ok(bird.flightTimer > 0, 'guineafowl must react to a vehicle entering close range');
assert.ok(Math.hypot(bird.velocityX, bird.velocityZ) < 3.2, 'guineafowl flight speed must remain species-appropriate');

let recovering: WildlifeMotionState = {
  x: 45, z: 0, heading: Math.PI / 2,
  velocityX: 4, velocityZ: 0, alert: 1, flightTimer: 0.01,
};
for (let i = 0; i < 240; i++) {
  recovering = stepWildlifeMotion(recovering, {
    species: 'kudu', homeX: 0, homeZ: 0,
    playerX: -200, playerZ: -200, playerVelocityX: 0, playerVelocityZ: 0,
    dt: 1 / 60, phase: 0.4, elapsed: i / 60,
  });
}
assert.ok(recovering.x < 45, 'wildlife must steer back toward its home range after the threat clears');
assert.ok(Number.isFinite(recovering.heading) && Number.isFinite(recovering.x), 'wildlife motion must remain numerically stable');

const impactState: WildlifeMotionState = {
  x: 18, z: 0, heading: Math.PI / 2,
  velocityX: 0, velocityZ: 0, alert: 1, flightTimer: 1.5,
};
const normalFlight = stepWildlifeMotion(impactState, {
  species: 'kudu', homeX: 18, homeZ: 0,
  playerX: 0, playerZ: 0, playerVelocityX: 12, playerVelocityZ: 0,
  dt: 1 / 60, phase: 0.8, elapsed: 1,
});
const impactRecovery = stepWildlifeMotion(impactState, {
  species: 'kudu', homeX: 18, homeZ: 0,
  playerX: 0, playerZ: 0, playerVelocityX: 12, playerVelocityZ: 0,
  dt: 1 / 60, phase: 0.8, elapsed: 1, impactRecoveryTimer: 1.2,
});
assert.ok(impactRecovery.velocityX > 0, 'an impacted animal must continue moving away');
assert.ok(impactRecovery.velocityX < normalFlight.velocityX,
  'post-impact recovery must preserve momentum with a gradual steering response');


const lowImpact = getWildlifeImpactImpulse('kudu', 2);
const highImpact = getWildlifeImpactImpulse('kudu', 18);
const birdImpact = getWildlifeImpactImpulse('guineafowl', 18);
assert.ok(highImpact > lowImpact, 'higher-speed impacts must produce a stronger wildlife escape impulse');
assert.ok(highImpact <= 1.8 * 2.4, 'wildlife impact impulse must remain bounded at extreme speeds');
assert.ok(birdImpact < highImpact, 'small birds must retain a lower species-scaled impact response');
assert.equal(getWildlifeImpactImpulse('kudu', Number.NaN), 1.8 * 0.35,
  'invalid impact speeds must fall back to the bounded minimum response');

const stationary = stepWildlifeMotion(base, {
  species: 'bushbuck', homeX: 18, homeZ: 0,
  playerX: -100, playerZ: 0, playerVelocityX: 0, playerVelocityZ: 0,
  dt: 1 / 60, phase: 0, elapsed: 0,
});
assert.equal(stationary.flightTimer, 0, 'distant wildlife must not enter a false flight state');
console.log('ZERO40 active wildlife behaviour checks passed.');
