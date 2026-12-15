import assert from 'node:assert/strict';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { calculateRuralArticulatedPose, calculateRuralIdlePose, calculateRuralLimbPose, findRegionalAmbientRoute } from '../src/game/regionalAmbientLife';

let roadTrafficHubs = 0;
for (const settlement of REGIONAL_SETTLEMENTS) {
  const route = findRegionalAmbientRoute(settlement);
  if (route) {
    roadTrafficHubs++;
    assert.ok(route.distanceToSettlement <= 155, settlement.id + ' traffic route remains local to the settlement');
    assert.ok(route.width >= 7, settlement.id + ' route uses a real regional carriageway');
    assert.ok(Math.hypot(route.to.x - route.from.x, route.to.z - route.from.z) > 20, settlement.id + ' route has usable length');
  }
}
assert.ok(roadTrafficHubs >= 8, 'the connected gateway settlements receive moving regional road traffic');
for (const id of ['mchinji', 'dowa', 'salima', 'dedza', 'mponela', 'nkhoma', 'chipoka', 'lifuwu']) {
  const settlement = REGIONAL_SETTLEMENTS.find((item) => item.id === id)!;
  assert.ok(findRegionalAmbientRoute(settlement), id + ' has a moving minibus/pickup corridor');
}
console.log('Regional ambient life route checks passed.');

const walkingPose = calculateRuralArticulatedPose(Math.PI / 6.8, 1, 0, false);
assert.ok(walkingPose.gait > 0.99, 'walking gait drives articulated leg joints');
assert.ok(walkingPose.armSwing < 0, 'human arm swing counterbalances the leg gait');
assert.ok(walkingPose.oppositeGait < 0, 'opposing leg joints use an alternating gait');
const pausedPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0, 0, false);
assert.equal(pausedPose.gait, 0, 'paused actors settle their articulated limbs');
const impactPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0.5, 4.8, true);
assert.equal(impactPose.impactBrace, 1, 'full impact produces a bounded brace response');
assert.ok(impactPose.bodyLean < 0 && impactPose.headLift < 0, 'torso and head joints react together to impact');
const recoveringPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0.5, 1.2, true);
assert.ok(Math.abs(recoveringPose.bodyLean) < Math.abs(impactPose.bodyLean), 'joint bracing fades as impact energy decays');
console.log('Regional articulated actor pose checks passed.');

const goatGrazing = calculateRuralIdlePose(1.2, 'livestock', 'grazing');
assert.ok(goatGrazing.headDip < -0.3, 'a resting goat lowers its head to graze');
assert.ok(goatGrazing.jawOpen >= 0 && goatGrazing.jawOpen <= 0.13, 'goat chewing remains bounded');
assert.notEqual(goatGrazing.tailWag, 0, 'goats animate their tails while grazing');
const traderRest = calculateRuralIdlePose(1.2, 'trader', 'grazing');
assert.ok(Math.abs(traderRest.headLook) <= 0.16, 'resting traders scan their surroundings within a natural range');
assert.notEqual(traderRest.traderGesture, 0, 'resting traders perform a subtle idle hand gesture');
console.log('Regional ambient idle-life checks passed.');

const walkingLimbs = calculateRuralLimbPose(Math.PI / 6.8, 1, 0);
assert.ok(walkingLimbs.kneeFlex > 0.12 && walkingLimbs.oppositeKneeFlex > 0.12, 'human lower-leg joints flex during gait');
assert.ok(walkingLimbs.elbowFlex > 0.18, 'human elbows retain a natural bend while walking');
assert.ok(Math.abs(walkingLimbs.hoofFlex) <= 0.12, 'livestock hoof articulation remains bounded');
const bracedLimbs = calculateRuralLimbPose(0, 0, 1);
assert.ok(bracedLimbs.kneeFlex > walkingLimbs.kneeFlex, 'impact bracing increases secondary knee flex');
console.log('Regional secondary-joint articulation checks passed.');
