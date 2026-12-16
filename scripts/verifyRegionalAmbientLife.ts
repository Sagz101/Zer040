import assert from 'node:assert/strict';
import * as THREE from 'three';
import { REGIONAL_SETTLEMENTS } from '../src/game/regionalWorld';
import { addRegionalAmbientLife, calculateRuralArticulatedPose, calculateRuralIdlePose, calculateRuralLimbPose, calculateRuralHoofPose, calculateRuralDogPose, calculateRuralChickenPose, calculateRuralCattlePose, findRegionalAmbientRoute } from '../src/game/regionalAmbientLife';
import { advanceRuralGaitPhase, blendRuralGait, stepRuralAmbientActor } from '../src/game/regionalPedestrianLife';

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

const agriculturalSettlement = REGIONAL_SETTLEMENTS.find((item) => item.character === 'agricultural')!;
const villageSettlement = REGIONAL_SETTLEMENTS.find((item) => item.character !== 'agricultural' && item.character !== 'lakeshore')!;
const agriculturalScene = new THREE.Group();
const agriculturalLife = addRegionalAmbientLife(agriculturalScene, agriculturalSettlement, 2);
const villageScene = new THREE.Group();
const villageLife = addRegionalAmbientLife(villageScene, villageSettlement, 3);
assert.equal(agriculturalLife.cattle, 2, 'agricultural settlements include a small cattle herd');
assert.equal(agriculturalLife.dogs, 1, 'agricultural settlements include a village dog');
assert.equal(agriculturalLife.chickens, 4, 'farm settlements include a small free-ranging chicken group');
assert.equal(villageLife.cattle, 0, 'cattle remain concentrated in agricultural and lakeshore settlements');
assert.equal(villageLife.dogs, 1, 'ordinary villages include a roaming dog');
assert.equal(villageLife.chickens, 3, 'ordinary villages include free-ranging chickens');
const species = (agriculturalScene.userData.ruralAmbientActors as Array<{ animalSpecies?: string }>).map((actor) => actor.animalSpecies);
for (const animal of ['goat', 'cattle', 'dog', 'chicken']) assert.ok(species.includes(animal), animal + ' is represented in the rural scene');
console.log('Regional cattle, dog and chicken population checks passed.');

const walkingPose = calculateRuralArticulatedPose(Math.PI / 6.8, 1, 0, false);
assert.ok(walkingPose.gait > 0.99, 'walking gait drives articulated leg joints');
assert.ok(walkingPose.armSwing < 0, 'human arm swing counterbalances the leg gait');
assert.ok(walkingPose.oppositeGait < 0, 'opposing leg joints use an alternating gait');
assert.ok(Math.abs(walkingPose.bodyRoll) <= 0.055 && Math.abs(walkingPose.bodyPitch) <= 0.035, 'body weight transfer remains subtle and bounded');
assert.equal(walkingPose.headCounter, -walkingPose.gait * 0.18, 'the head counter-rotates to stabilise the gaze');
assert.ok(Math.abs(walkingPose.weightShift) <= 0.035, 'pelvic loading stays within a natural lateral range');
assert.ok(walkingPose.kneeFlex >= 0 && walkingPose.kneeFlex <= 0.48, 'lead knee flexion remains bounded');
assert.ok(walkingPose.oppositeKneeFlex >= 0 && walkingPose.oppositeKneeFlex <= 0.48, 'trailing knee flexion remains bounded');
assert.ok(walkingPose.elbowFlex >= 0.12 && walkingPose.elbowFlex <= 0.34, 'elbow flexion remains within a natural range');
assert.ok(walkingPose.footLift > 0 && walkingPose.footLift <= 0.22, 'swinging foot lifts clear of the ground within a bounded stride');
assert.equal(walkingPose.oppositeFootLift, 0, 'the opposite foot remains planted during the first half of the stride');
const oppositeStridePose = calculateRuralArticulatedPose(3 * Math.PI / 6.8, 1, 0, false);
assert.ok(oppositeStridePose.oppositeFootLift > 0 && oppositeStridePose.footLift === 0, 'foot lift alternates cleanly between stride phases');
const pausedPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0, 0, false);
assert.equal(pausedPose.gait, 0, 'paused actors settle their articulated limbs');
const impactPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0.5, 4.8, true);
assert.equal(impactPose.impactBrace, 1, 'full impact produces a bounded brace response');
assert.ok(impactPose.bodyLean < 0 && impactPose.headLift < 0, 'torso and head joints react together to impact');
const recoveringPose = calculateRuralArticulatedPose(Math.PI / 6.8, 0.5, 1.2, true);
assert.ok(Math.abs(recoveringPose.bodyLean) < Math.abs(impactPose.bodyLean), 'joint bracing fades as impact energy decays');
console.log('Regional articulated actor pose checks passed.');

for (const speed of [0, 0.25, 0.5, 1]) {
  for (const brace of [0, 0.5, 1]) {
    const limbs = calculateRuralLimbPose(Math.PI / 3.4, speed, brace);
    assert.ok(limbs.kneeFlex >= 0.12 && limbs.kneeFlex <= 0.62, 'goat hock flexion stays bounded through gait and impact');
    assert.ok(limbs.oppositeKneeFlex >= 0.12 && limbs.oppositeKneeFlex <= 0.62, 'opposite goat hock flexion stays bounded');
    assert.ok(Math.abs(limbs.hoofFlex) <= 0.12, 'goat hoof articulation remains within its natural range');
    assert.ok(limbs.elbowFlex >= 0.18 && limbs.elbowFlex <= 0.5, 'secondary limb flexion remains bounded');
  }
}
assert.equal(calculateRuralLimbPose(0, 0, 0).hoofFlex, 0, 'stationary goats keep hoof pivots neutral');
console.log('Regional goat hock and hoof articulation checks passed.');

for (const speed of [0, 0.25, 0.5, 1]) {
  for (const brace of [0, 0.5, 1]) {
    const hoof = calculateRuralHoofPose(Math.PI / 6.8, speed, brace);
    assert.ok(Math.abs(hoof.leadingFlex) <= 0.22 && Math.abs(hoof.trailingFlex) <= 0.22, 'ground-contact compensation remains bounded');
    assert.ok(hoof.leadingLift >= 0 && hoof.leadingLift <= 0.028, 'leading hoof lift stays within the stride envelope');
    assert.ok(hoof.trailingLift >= 0 && hoof.trailingLift <= 0.028, 'trailing hoof lift stays within the stride envelope');
  }
}
const plantedHooves = calculateRuralHoofPose(0, 0, 0);
assert.equal(plantedHooves.leadingPlanted, true, 'leading hoof is planted at the neutral support phase');
assert.equal(plantedHooves.trailingPlanted, true, 'trailing hoof is planted at the neutral support phase');
const swingHooves = calculateRuralHoofPose(Math.PI / 6.8, 1, 0);
assert.ok(swingHooves.leadingLift > 0, 'swinging hoof clears the ground');
console.log('Regional hoof-ground contact checks passed.');

// Cattle maintain a wider grazing distance while still responding to herd movement.
const cattleLeader = { kind: 'livestock' as const, animalSpecies: 'cattle' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0, radiusX: 12, radiusZ: 10, heading: 0, phase: 0, speed: 0.3, turnRate: 1.25, animalBehaviour: 'walking' as const };
const cattleFollower = { kind: 'livestock' as const, animalSpecies: 'cattle' as const, x: 8, z: 0, anchorX: 8, anchorZ: 0, radiusX: 12, radiusZ: 10, heading: Math.PI / 2, phase: 1.1, speed: 0.3, turnRate: 1.25, animalBehaviour: 'walking' as const };
const cattleFollowerStart = { x: cattleFollower.x, z: cattleFollower.z };
const cattleSpacingStep = stepRuralAmbientActor(cattleFollower, 0.05, [cattleLeader, cattleFollower], []);
assert.ok(Math.hypot(cattleSpacingStep.x - cattleFollowerStart.x, cattleSpacingStep.z - cattleFollowerStart.z) > 0.00001, 'cattle continue moving while maintaining herd cohesion');
const crowdedCattle = { ...cattleFollower, x: 2.2, z: 0, heading: 0 };
const crowdedCattleStartX = crowdedCattle.x;
const separationStep = stepRuralAmbientActor(crowdedCattle, 0.05, [cattleLeader, crowdedCattle], []);
assert.ok(separationStep.x > crowdedCattleStartX, 'cattle turn away when another herd member enters their wider personal space');
const distantCattle = { ...cattleFollower, x: 16, z: 0, heading: Math.PI / 2 };
const distantStep = stepRuralAmbientActor(distantCattle, 0.05, [cattleLeader, distantCattle], []);
assert.ok(Number.isFinite(distantStep.heading), 'cattle herd steering remains stable across the wider cohesion radius');
console.log('Regional cattle herd-spacing and cohesion checks passed.');

const goatState = {
  kind: 'livestock' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0,
  radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.38, turnRate: 1.8,
};
const approachingVehicle = { x: 0, z: 8, velocityX: 0, velocityZ: -8 };
const alertStep = stepRuralAmbientActor(goatState, 0.05, [goatState], [approachingVehicle]);
assert.equal(alertStep.animalBehaviour, 'alert', 'goats enter an alert posture when a vehicle closes in');
let fleeStep = alertStep;
for (let i = 0; i < 8; i++) fleeStep = stepRuralAmbientActor(goatState, 0.05, [goatState], []);
assert.equal(fleeStep.animalBehaviour, 'fleeing', 'goats transition from alert to flight');
for (let i = 0; i < 25; i++) fleeStep = stepRuralAmbientActor(goatState, 0.05, [goatState], []);
assert.equal(fleeStep.animalBehaviour, 'recovering', 'goats recover after the flight response');
const leadGoat = {
  kind: 'livestock' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0,
  radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.38, turnRate: 1.8,
  animalBehaviour: 'fleeing' as const,
};
const herdGoat = {
  kind: 'livestock' as const, x: 2, z: 0, anchorX: 2, anchorZ: 0,
  radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.38, turnRate: 1.8,
};
const herdReaction = stepRuralAmbientActor(herdGoat, 0.05, [leadGoat, herdGoat], []);

assert.equal(herdReaction.animalBehaviour, 'alert', 'nearby goats copy a herd alarm with a short delay');
const chickenLead = { kind: 'livestock' as const, animalSpecies: 'chicken' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0, radiusX: 4, radiusZ: 4, heading: 0, phase: 0, speed: 0.2, turnRate: 3, animalBehaviour: 'fleeing' as const };
const chickenFollower = { kind: 'livestock' as const, animalSpecies: 'chicken' as const, x: 2, z: 0, anchorX: 2, anchorZ: 0, radiusX: 4, radiusZ: 4, heading: 0, phase: 0, speed: 0.2, turnRate: 3 };
const chickenFlockReaction = stepRuralAmbientActor(chickenFollower, 0.05, [chickenLead, chickenFollower], []);
assert.equal(chickenFlockReaction.animalBehaviour, 'alert', 'nearby chickens copy a flock alarm and scatter');
const dogLead = { kind: 'livestock' as const, animalSpecies: 'dog' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.58, turnRate: 2.2, animalBehaviour: 'alert' as const };
const dogFollower = { kind: 'livestock' as const, animalSpecies: 'dog' as const, x: 3, z: 0, anchorX: 3, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.58, turnRate: 2.2 };
const dogPackReaction = stepRuralAmbientActor(dogFollower, 0.05, [dogLead, dogFollower], []);
assert.equal(dogPackReaction.animalBehaviour, 'alert', 'nearby village dogs react to another dog’s alarm');
const alertDog = { kind: 'livestock' as const, animalSpecies: 'dog' as const, x: 0, z: 0, anchorX: 0, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.58, turnRate: 2.2, animalBehaviour: 'alert' as const };
const cattleNearDog = { kind: 'livestock' as const, animalSpecies: 'cattle' as const, x: 8, z: 0, anchorX: 8, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.3, turnRate: 1.25 };
const cattleDogReaction = stepRuralAmbientActor(cattleNearDog, 0.05, [alertDog, cattleNearDog], []);
assert.equal(cattleDogReaction.animalBehaviour, 'alert', 'nearby cattle react to an alert village dog');
const goatNearDog = { kind: 'livestock' as const, animalSpecies: 'goat' as const, x: 7, z: 0, anchorX: 7, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.38, turnRate: 1.8 };
const goatDogReaction = stepRuralAmbientActor(goatNearDog, 0.05, [alertDog, goatNearDog], []);
assert.equal(goatDogReaction.animalBehaviour, 'alert', 'nearby goats react to an alert village dog');
const chickenNearDog = { kind: 'livestock' as const, animalSpecies: 'chicken' as const, x: 5, z: 0, anchorX: 5, anchorZ: 0, radiusX: 4, radiusZ: 4, heading: 0, phase: 0, speed: 0.2, turnRate: 3 };
const chickenDogReaction = stepRuralAmbientActor(chickenNearDog, 0.05, [alertDog, chickenNearDog], []);
assert.equal(chickenDogReaction.animalBehaviour, 'alert', 'nearby chickens react to an alert village dog');
const distantCattleFromDog = { kind: 'livestock' as const, animalSpecies: 'cattle' as const, x: 20, z: 0, anchorX: 20, anchorZ: 0, radiusX: 5, radiusZ: 5, heading: 0, phase: 0, speed: 0.3, turnRate: 1.25, vehicleReactCooldown: 0, startleRemaining: 0 };
const distantDogReaction = stepRuralAmbientActor(distantCattleFromDog, 0.05, [alertDog, distantCattleFromDog], []);
assert.notEqual(distantDogReaction.animalBehaviour, 'alert', 'distant cattle do not react to a dog outside their hearing range');
console.log('Regional livestock threat-response checks passed.');

const goatGrazing = calculateRuralIdlePose(1.2, 'livestock', 'grazing');
assert.ok(goatGrazing.headDip < -0.3, 'a resting goat lowers its head to graze');
assert.ok(goatGrazing.jawOpen >= 0 && goatGrazing.jawOpen <= 0.13, 'goat chewing remains bounded');
assert.notEqual(goatGrazing.tailWag, 0, 'goats animate their tails while grazing');
const traderRest = calculateRuralIdlePose(1.2, 'trader', 'grazing');
assert.ok(Math.abs(traderRest.headLook) <= 0.16, 'resting traders scan their surroundings within a natural range');
assert.notEqual(traderRest.traderGesture, 0, 'resting traders perform a subtle idle hand gesture');
console.log('Regional ambient idle-life checks passed.');

const gaitStarting = blendRuralGait(0, 1, 0.05);
assert.ok(gaitStarting > 0 && gaitStarting < 1, 'walking gait blends in progressively rather than snapping on');
const gaitSettling = blendRuralGait(gaitStarting, 0, 0.05);
assert.ok(gaitSettling > 0 && gaitSettling < gaitStarting, 'paused gait settles progressively rather than snapping off');
assert.equal(blendRuralGait(1.2, 1.2, 0.05), 1.2, 'steady gait preserves its target speed');
assert.equal(blendRuralGait(0, 9, 0.1), 1.75 * (1 - Math.exp(-0.8)), 'gait acceleration remains within the livestock startle bound');
console.log('Regional gait-transition checks passed.');

const strideAtRest = advanceRuralGaitPhase(2, 0, 0.1);
assert.equal(strideAtRest, 2, 'the limb cycle holds its planted phase when the actor is stationary');
const slowStride = advanceRuralGaitPhase(2, 0.25, 0.1);
assert.equal(slowStride, 2.025, 'slow movement advances the stride proportionally');
const fullStride = advanceRuralGaitPhase(2, 1, 0.1);
assert.equal(fullStride, 2.1, 'normal walking advances the stride at its full cadence');
assert.ok(slowStride - 2 < fullStride - 2, 'slower locomotion produces a proportionally slower limb cycle');
console.log('Regional stride-motion synchronization checks passed.');

for (const speed of [0, 0.25, 0.6, 1]) {
  const relaxedDog = calculateRuralDogPose(1.1, 0.8, speed, 'walking');
  const alarmedDog = calculateRuralDogPose(1.1, 0.8, speed, 'alert');
  const fleeingDog = calculateRuralDogPose(1.1, 0.8, speed, 'fleeing');
  assert.ok(Math.abs(relaxedDog.gait) <= 1 && Math.abs(relaxedDog.oppositeGait) <= 1, 'dog diagonal trot stays bounded');
  assert.ok(relaxedDog.bodyBob >= 0 && relaxedDog.bodyBob <= 0.035, 'dog body bounce remains subtle');
  assert.ok(relaxedDog.pawLift >= 0 && relaxedDog.pawLift <= 0.075, 'dog paw clearance remains bounded');
  assert.equal(alarmedDog.headPitch, -0.2, 'alert dog raises its head into an attentive posture');
  assert.ok(alarmedDog.jawOpen === 0 || alarmedDog.jawOpen === 0.34, 'dog bark jaw animation uses a discrete bounded opening');
  assert.equal(fleeingDog.headPitch, 0.12, 'fleeing dog leans its head forward');
  assert.ok(Math.abs(fleeingDog.tailWag) <= 0.18, 'flight tail motion remains controlled');
}
const restingChicken = calculateRuralChickenPose(1.2, 0.4, 0, 'walking');
const alarmChicken = calculateRuralChickenPose(1.2, 0.4, 0.8, 'alert');
const fleeingChicken = calculateRuralChickenPose(1.2, 0.4, 1, 'fleeing');
assert.ok(restingChicken.peck >= 0 && restingChicken.peck <= 0.55, 'chicken peck depth remains bounded');
assert.equal(restingChicken.legStride, 0, 'stationary chicken legs do not cycle');
assert.equal(alarmChicken.peck, 0, 'alert chickens stop pecking');
assert.equal(alarmChicken.neckPitch, -0.32, 'alert chickens lift their head and neck');
assert.ok(fleeingChicken.wingFlap >= 0.14 && fleeingChicken.wingFlap <= 0.46, 'chicken escape wingbeats remain within the authored range');
assert.ok(Math.abs(fleeingChicken.legStride) <= 0.42, 'chicken escape steps remain bounded');
const scratchingChicken = calculateRuralChickenPose(5.5, 0, 0, 'walking');
assert.ok(scratchingChicken.scratch > 0 && scratchingChicken.scratch <= 1, 'stationary chickens perform a bounded alternating ground-scratch action');
assert.ok(scratchingChicken.scratchSide === -1 || scratchingChicken.scratchSide === 1, 'ground scratching alternates between the two feet');
assert.ok(Math.abs(scratchingChicken.headLook) <= 0.06, 'scratching chickens make short head-up scans');
assert.equal(alarmChicken.scratch, 0, 'alarm response interrupts ground foraging');
assert.equal(fleeingChicken.scratch, 0, 'flight response interrupts ground foraging');
const dustBathingChicken = calculateRuralChickenPose(7.3, 0, 0, 'walking');
assert.ok(dustBathingChicken.dustBath > 0 && dustBathingChicken.dustBath <= 1, 'stationary chickens perform a bounded dust-bathing action');
assert.ok(dustBathingChicken.dustBathKick >= 0 && dustBathingChicken.dustBathKick <= 0.9, 'dust-bathing leg kicks remain bounded');
assert.equal(alarmChicken.dustBath, 0, 'alarm response interrupts dust bathing');
assert.equal(fleeingChicken.dustBath, 0, 'flight response interrupts dust bathing');
assert.equal(calculateRuralChickenPose(7.3, 0, 0.3, 'walking').dustBath, 0, 'moving chickens do not dust bathe while travelling');
assert.equal(calculateRuralChickenPose(7.3, 0, 0, 'recovering').dustBath, 0, 'recovering chickens do not resume dust bathing prematurely');
console.log('Regional dog trot and chicken peck/escape pose checks passed.');

for (const speed of [0, 0.25, 0.6, 1]) {
  const calmCattle = calculateRuralCattlePose(0.9, 0.7, speed, 'walking');
  const alertCattle = calculateRuralCattlePose(0.9, 0.7, speed, 'alert');
  const fleeingCattle = calculateRuralCattlePose(0.9, 0.7, speed, 'fleeing');
  const grazingCattle = calculateRuralCattlePose(0.9, 0.7, 0, 'grazing');
  assert.ok(Math.abs(calmCattle.gait) <= 1 && Math.abs(calmCattle.oppositeGait) <= 1, 'cattle alternating gait remains bounded');
  assert.ok(calmCattle.bodyBob >= 0 && calmCattle.bodyBob <= 0.022, 'walking cattle body bounce remains subtle');
  assert.ok(calmCattle.hoofLift >= 0 && calmCattle.hoofLift <= 0.09, 'cattle hoof clearance remains bounded');
  assert.equal(alertCattle.neckPitch, -0.2, 'alert cattle raise the neck');
  assert.ok(Math.abs(grazingCattle.headLook) <= 0.09, 'grazing cattle scan their surroundings subtly');
  assert.ok(alertCattle.earFlick >= 0.22 && alertCattle.earFlick <= 0.4, 'alert cattle raise and flick their ears');
  assert.ok(calmCattle.earFlick >= 0 && calmCattle.earFlick <= 0.32, 'relaxed ear flicks remain bounded');
  assert.ok(grazingCattle.neckPitch >= 0.305 && grazingCattle.neckPitch <= 0.375, 'grazing cattle lower the neck towards forage');
  assert.ok(grazingCattle.jawChew >= 0 && grazingCattle.jawChew <= 0.12, 'grazing cattle chew within a bounded jaw cycle');
  assert.equal(grazingCattle.hoofLift, 0, 'stationary grazing cattle keep their hooves planted');
  assert.equal(fleeingCattle.neckPitch, 0.16, 'fleeing cattle extend the neck');
  assert.ok(fleeingCattle.hockFlex <= 0.34, 'flight hock flex remains bounded');
}
console.log('Regional cattle locomotion and threat-pose checks passed.');
