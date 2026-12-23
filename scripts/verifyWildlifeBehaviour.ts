import assert from 'node:assert/strict';
import { getWildlifeGaitPose, getWildlifeImpactImpulse, getWildlifeLegPose, resolveWildlifeHabitatMovement, stepWildlifeMotion, type WildlifeMotionState } from '../src/game/wildlifeBehaviour';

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

const habitatBlocked = resolveWildlifeHabitatMovement(
  9, 4, 12, 4, 6, 0, (x) => x <= 10,
);
assert.equal(habitatBlocked.blocked, true, 'wildlife must detect movement beyond a habitat boundary');
assert.ok(habitatBlocked.x <= 10 && habitatBlocked.x > 9.9,
  'wildlife must stop at the last valid point rather than crossing an excluded surface');
assert.ok(Math.abs(habitatBlocked.velocityX) < 1.3,
  'blocked habitat movement must dissipate outward momentum');

const habitatClear = resolveWildlifeHabitatMovement(
  9, 4, 9.5, 4, 2, 0, (x) => x <= 10,
);
assert.equal(habitatClear.blocked, false, 'valid habitat movement must remain unaffected');
assert.equal(habitatClear.velocityX, 2, 'valid habitat movement must preserve velocity');


const idleGait = getWildlifeGaitPose('impala', 0, 1.2, 0.4, 0, 0);
const runningGait = getWildlifeGaitPose('impala', 6.4, 1.2, 0.4, 1, 1.5);
assert.ok(Math.abs(runningGait.legSwing) > Math.abs(idleGait.legSwing),
  'running antelope must use a stronger articulated stride than an idle animal');
assert.ok(Math.abs(runningGait.bodyBob) <= 0.051,
  'antelope body bounce must remain subtle and bounded');
assert.ok(Number.isFinite(runningGait.headCounterPitch),
  'head counter-motion must remain finite and stable');

const birdGroundGait = getWildlifeGaitPose('guineafowl', 2.8, 1.2, 0.4, 1, 0);
const birdFlightGait = getWildlifeGaitPose('guineafowl', 3.2, 1.2, 0.4, 1, 1.2);
assert.ok(Math.abs(birdFlightGait.wingFlap) > 0,
  'fleeing guineafowl must produce an active wing-flap pose');
assert.equal(idleGait.wingFlap, 0, 'antelope gait must not generate bird wing motion');
assert.ok(Number.isFinite(birdGroundGait.bodyBob) && Number.isFinite(birdFlightGait.legSwing),
  'bird gait and body motion must remain numerically stable');

const idleFrontLeg = getWildlifeLegPose('impala', 0, 0.4, 0.2, 0);
const movingFrontLeg = getWildlifeLegPose('impala', 6, 0.4, 0.2, 0);
const movingOppositeLeg = getWildlifeLegPose('impala', 6, 0.4, 0.2, 1);
assert.equal(idleFrontLeg.footLift, 0, 'stationary wildlife feet must remain planted');
assert.ok(movingFrontLeg.footLift >= 0 && movingFrontLeg.footLift <= 0.23,
  'antelope foot lift must remain bounded during the swing phase');
assert.notEqual(movingFrontLeg.swing, movingOppositeLeg.swing,
  'opposing legs must use alternating gait phases');
const birdLegA = getWildlifeLegPose('guineafowl', 2.8, 0.4, 0.2, 0);
const birdLegB = getWildlifeLegPose('guineafowl', 2.8, 0.4, 0.2, 1);
assert.notEqual(birdLegA.swing, birdLegB.swing,
  'guineafowl legs must alternate rather than move in unison');
assert.ok(Number.isFinite(birdLegA.footLift), 'bird foot contact pose must remain finite');

const stationary = stepWildlifeMotion(base, {
  species: 'bushbuck', homeX: 18, homeZ: 0,
  playerX: -100, playerZ: 0, playerVelocityX: 0, playerVelocityZ: 0,
  dt: 1 / 60, phase: 0, elapsed: 0,
});
assert.equal(stationary.flightTimer, 0, 'distant wildlife must not enter a false flight state');
console.log('ZERO40 active wildlife behaviour checks passed.');
