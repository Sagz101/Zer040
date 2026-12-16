import * as THREE from 'three';
/**
 * Verification Suite: Unified Crash & Fall Damage System
 * Run with: npx tsx scripts/verifyCrashDamageSystem.ts
 */
import assert from 'node:assert/strict';
import {
  CRASH_DAMAGE_CONFIG,
  ENTITY_DAMAGE_PROFILES,
  type DamageEntityType,
} from '../src/game/damage/crashDamageConfig';
import {
  computeDeltaVImpactSpeed,
  computeImpactDamageAmount,
  computeNormalImpactSpeed,
  DamageableEntity,
} from '../src/game/damage/damageable';
import {
  createFallTrackState,
  stepVerticalFallAndSurface,
} from '../src/game/damage/fallDetector';
import { CrashDamageCoordinator } from '../src/game/damage/crashDamageCoordinator';
import { applyVehicleComponentDamage, createVehicleDamageState, getVehicleDamageModifiers, repairVehicleComponents, createWheelIntegrityState, damageWheelIntegrity, repairWheelIntegrity, getWheelIntegrityModifiers } from '../src/game/vehicleDamage';
import { applyPlayerCarCrumpleVisual, applyPlayerCarComponentDamageVisual } from '../src/game/models';

// 0. Component damage must produce visible, reversible performance/lighting changes.
{
  const pristine = createVehicleDamageState();
  const damaged = applyVehicleComponentDamage(pristine, 90, 'front');
  const wheelPristine = createWheelIntegrityState();
  const wheelDamaged = { ...wheelPristine, frontLeft: 0, rearLeft: 0 };
  const wheelPristineMods = getWheelIntegrityModifiers(wheelPristine);
  const wheelDamagedMods = getWheelIntegrityModifiers(wheelDamaged);
  assert.ok(wheelDamagedMods.brakingStability < wheelPristineMods.brakingStability, 'failed wheels must reduce braking stability');
  assert.equal(wheelPristineMods.brakingStability, 1, 'pristine wheels must retain full braking stability');
  const pristineMods = getVehicleDamageModifiers(pristine);
  const damagedMods = getVehicleDamageModifiers(damaged);
  assert.ok(damagedMods.lighting < pristineMods.lighting, 'front impact should reduce lighting output');
  assert.ok(damagedMods.enginePower < pristineMods.enginePower, 'front impact should reduce engine power');
  assert.ok(damagedMods.tyreInstability > pristineMods.tyreInstability, 'front impact should increase tyre instability');
  assert.equal(pristineMods.tyreInstability, 0, 'undamaged tyres must have no induced instability');
  const criticalTyres = getVehicleDamageModifiers({ ...pristine, tyres: 0 });
  assert.equal(criticalTyres.tyreInstability, 1, 'fully failed tyres must reach maximum instability');
  const repaired = repairVehicleComponents(damaged, 100);
  assert.deepEqual(repaired, pristine, 'component repairs should restore the complete component state');
}

// 1. Front-end deformation is visible, deterministic and reversible after repair.
{
  const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 4), new THREE.MeshStandardMaterial());
  const rig = { bodyMesh: body };
  const pristine = Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>);
  applyPlayerCarCrumpleVisual(rig, 0.8, { x: 0, y: 0, z: 1 }, 0);
  const damaged = Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>);
  assert.notDeepEqual(damaged, pristine, 'a severe crash should deform the front body vertices');
  applyPlayerCarCrumpleVisual(rig, 0.8, { x: 0, y: 0, z: 1 }, 0);
  assert.deepEqual(Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>), damaged, 'repeated updates must not accumulate deformation');
  applyPlayerCarCrumpleVisual(rig, 0, { x: 0, y: 0, z: 1 }, 0);
  assert.deepEqual(Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>), pristine, 'repair must restore pristine body geometry');
  const rearHit = Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>);
  applyPlayerCarCrumpleVisual(rig, 0.8, { x: 0, y: 0, z: -1 }, 0);
  const rearDamaged = Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>);
  assert.notDeepEqual(rearDamaged, rearHit, 'rear impacts must deform the rear body zone');
  applyPlayerCarCrumpleVisual(rig, 0.8, { x: 1, y: 0, z: 0 }, 0);
  const sideDamaged = Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>);
  assert.notDeepEqual(sideDamaged, rearDamaged, 'side impacts must deform the side body zone');
  applyPlayerCarCrumpleVisual(rig, 0, { x: 1, y: 0, z: 0 }, 0);
  assert.deepEqual(Array.from(body.geometry.getAttribute('position').array as ArrayLike<number>), pristine, 'side-zone repair must restore pristine geometry');
  body.geometry.dispose();
  (body.material as THREE.Material).dispose();
}

// 0b. Component damage must visibly flatten tyres, lower front suspension and fracture glass.
{
  const root = new THREE.Group();
  const wheelA = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  const wheelB = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial());
  const pivotA = new THREE.Group();
  const pivotB = new THREE.Group();
  pivotA.position.y = 0.42; pivotB.position.y = 0.42;
  pivotA.add(wheelA); root.add(pivotA, pivotB, wheelB);
  const crackMaterial = new THREE.LineBasicMaterial({ transparent: true, opacity: 0 });
  const cracks = new THREE.Group();
  cracks.add(new THREE.LineSegments(new THREE.BufferGeometry(), crackMaterial));
  const rig = { wheels: [wheelA, wheelB], frontSteerPivots: [pivotA], windshieldCracks: cracks };
  applyPlayerCarComponentDamageVisual(rig, 0, 0, 0);
  assert.ok(wheelA.scale.y < 1, 'failed tyres should visibly flatten wheels');
  assert.ok(pivotA.position.y < 0.42, 'failed suspension should lower the front wheel assembly');
  assert.ok(crackMaterial.opacity > 0, 'damaged body/glass integrity should reveal windscreen fractures');
  applyPlayerCarComponentDamageVisual(rig, 100, 100, 100);
  assert.equal(wheelA.scale.y, 1, 'repair should restore tyre profile');
  assert.equal(pivotA.position.y, 0.42, 'repair should restore suspension ride height');
  assert.equal(crackMaterial.opacity, 0, 'repair should clear windscreen fracture visibility');
  root.traverse((o) => { if ((o as THREE.Mesh).geometry) (o as THREE.Mesh).geometry.dispose(); });
  crackMaterial.dispose();
}

// 1. Exact formula: damage = (impactSpeed - tolerance)^1.5 * fragility (ignored below tolerance)
{
  const carProfile = ENTITY_DAMAGE_PROFILES.car;
  assert.equal(computeImpactDamageAmount(carProfile.toleranceMs - 1, carProfile.toleranceMs, carProfile.fragility), 0);
  assert.equal(computeImpactDamageAmount(carProfile.toleranceMs, carProfile.toleranceMs, carProfile.fragility), 0);

  const speed = 20.5;
  const expected = Math.pow(speed - carProfile.toleranceMs, 1.5) * carProfile.fragility;
  const actual = computeImpactDamageAmount(speed, carProfile.toleranceMs, carProfile.fragility);
  assert.ok(Math.abs(actual - expected) < 1e-9, `Formula mismatch: ${actual} !== ${expected}`);
}

// 2. Normal-projected speed vs raw speed & delta-V
{
  // Moving parallel to a wall (normal perpendicular to velocity) -> 0 normal impact speed
  const glancing = computeNormalImpactSpeed({ x: 30, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
  assert.equal(glancing, 0, 'Parallel scrape should yield 0 normal impact speed');

  // Head-on into wall normal
  const headOn = computeNormalImpactSpeed({ x: 0, y: 0, z: -24 }, { x: 0, y: 0, z: 1 });
  assert.equal(headOn, 24);

  // Delta-V across sudden stop
  const dv = computeDeltaVImpactSpeed({ x: 18, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });
  assert.equal(dv, 18);
}

// 3. All 5 entity types & 4 severity tiers + signals
{
  const entityTypes: DamageEntityType[] = ['car', 'truck', 'person', 'smallAnimal', 'largeAnimal'];
  for (const kind of entityTypes) {
    const ent = new DamageableEntity(`test_${kind}`, kind);
    let impacts = 0;
    let damaged = 0;
    let destroyed = 0;
    ent.on('onImpact', () => impacts++);
    ent.on('onDamaged', () => damaged++);
    ent.on('onDestroyed', () => destroyed++);

    // Below tolerance: no damage
    const safeRes = ent.takeImpact({ impactSpeedMs: ent.toleranceMs * 0.8 });
    assert.equal(safeRes.appliedDamage, 0);
    assert.equal(ent.health, ent.maxHealth);

    // Lethal impact
    const lethalSpeed = ent.toleranceMs + Math.pow((ent.maxHealth * 1.5) / ent.fragility, 2 / 3);
    const lethalRes = ent.takeImpact({ impactSpeedMs: lethalSpeed, source: 'cliff' });
    assert.equal(lethalRes.tier, 'lethal');
    assert.equal(ent.isDestroyed, true);
    assert.equal(impacts >= 1, true);
    assert.equal(damaged >= 1, true);
    assert.equal(destroyed, 1);
  }

  // Minor -> Moderate -> Severe progression on a fresh car
  const car = new DamageableEntity('tier_car', 'car');
  const minor = car.takeImpact({ impactSpeedMs: 11.0 });
  assert.equal(minor.tier, 'minor');
  car.impactCooldownRemaining = 0;

  const moderate = car.takeImpact({ impactSpeedMs: 17.5 });
  assert.equal(moderate.tier, 'moderate');
  car.impactCooldownRemaining = 0;

  const severe = car.takeImpact({ impactSpeedMs: 24.0 });
  assert.equal(severe.tier, 'severe');
  assert.ok(car.state === 'wrecked' || car.state === 'burning');
}

// 4. Cliff/edge fall detection + swept anti-tunneling + safeFallHeight
{
  const cliffSurface = (x: number) => (x < 10 ? 24 : 0); // 24m drop cliff edge at x=10
  const car = new DamageableEntity('cliff_car', 'car');
  const fall = createFallTrackState(24);
  let y = 24;
  let x = 9;
  let landedDrop = 0;
  let landed = false;

  for (let i = 0; i < 180; i++) {
    const nextX = x + 15 * 0.016;
    const res = stepVerticalFallAndSurface({
      dt: 0.016,
      prevX: x,
      prevY: y,
      prevZ: 0,
      nextX,
      nextZ: 0,
      vx: 15,
      vz: 0,
      fallState: fall,
      damageable: car,
      sampleSurfaceY: (sx) => cliffSurface(sx),
    });
    x = nextX;
    y = res.y;
    if (res.landed) {
      landed = true;
      landedDrop = res.fallDropM;
      break;
    }
  }

  assert.equal(landed, true, 'Car driving off cliff edge must land cleanly');
  assert.ok(landedDrop >= 23.5, `Expected ~24m fall drop, got ${landedDrop}`);
  assert.ok(car.health < car.maxHealth, 'Car must take fall damage after 24m cliff drop');
  assert.ok(y >= 0, 'Anti-tunneling must prevent passing below ground surface');

  // Kill-zone destruction is idempotent and emits its terminal event only once.
  {
    const doomed = new DamageableEntity('killzone_once', 'car');
    let destroyedEvents = 0;
    doomed.on('onDestroyed', () => destroyedEvents++);
    doomed.triggerKillZone({ x: 0, y: -18, z: 0 });
    doomed.triggerKillZone({ x: 0, y: -25, z: 0 });
    assert.equal(destroyedEvents, 1, 'kill-zone should destroy an entity exactly once');
  }

  // Swept anti-tunneling check with huge velocity / large dt
  const fastCar = new DamageableEntity('tunnel_car', 'car');
  const fastFall = createFallTrackState(30);
  fastFall.grounded = false;
  fastFall.airborne = true;
  fastFall.leaveGroundY = 30;
  fastFall.peakY = 30;
  fastFall.vy = -55;
  const swept = stepVerticalFallAndSurface({
    dt: 0.1,
    prevX: 0,
    prevY: 2.0,
    prevZ: 0,
    nextX: 1,
    nextZ: 0,
    vx: 10,
    vz: 0,
    fallState: fastFall,
    damageable: fastCar,
    sampleSurfaceY: () => 0,
  });
  assert.equal(swept.landed, true, 'Swept substep must catch ground intersection even at high downward speed');
  assert.equal(swept.y, 0);
}

// 5. Kill-zone below -18m destroys entity without ejection
{
  const coord = new CrashDamageCoordinator();
  let destroyedPayloadKillZone = false;
  let ejectedFlag = true;
  coord.setCallbacks({
    onVehicleDestroyed: (payload, eject) => {
      destroyedPayloadKillZone = payload.killZone;
      ejectedFlag = eject;
    },
  });
  coord.vehicleFall.grounded = false;
  coord.vehicleFall.airborne = true;
  coord.vehicleFall.vy = -40;
  const kz = coord.stepVehicleFall(0.05, 0, -17.5, 0, 0, 0, 0, 0, () => -40);
  assert.equal(kz.hitKillZone, true);
  assert.equal(coord.playerVehicle.isDestroyed, true);
  assert.equal(destroyedPayloadKillZone, true);
  assert.equal(ejectedFlag, false);
}

// 6. Seatbelt damage transfer (40% vs 75%), debug drop 18m/32m, & ejected ragdoll physics
{
  const belted = new CrashDamageCoordinator();
  belted.seatbeltFastened = true;
  belted.applyPlayerVehicleImpact({ impactSpeedMs: 18, source: 'wall' });
  const beltedDmg = 100 - belted.playerOccupant.health;

  const unbelted = new CrashDamageCoordinator();
  unbelted.seatbeltFastened = false;
  unbelted.applyPlayerVehicleImpact({ impactSpeedMs: 18, source: 'wall' });
  const unbeltedDmg = 100 - unbelted.playerOccupant.health;

  assert.ok(unbeltedDmg > beltedDmg * 1.75, 'Unbuckled occupant must suffer ~75% vs 40% buckled damage');

  // Debug 32m lethal drop -> destroyed -> ejects ragdoll carrying velocity -> ragdoll lands
  const dropCoord = new CrashDamageCoordinator();
  let ejectTriggered = false;
  dropCoord.setCallbacks({
    onVehicleDestroyed: (_p, eject) => {
      ejectTriggered = eject;
      if (eject) {
        dropCoord.ejectOccupantRagdoll(0, 0, 0, 0, 12, dropCoord.vehicleFall.vy, 0);
      }
    },
  });
  let dropY = dropCoord.prepareDebugDrop(0, CRASH_DAMAGE_CONFIG.debug.lethalDropTestHeightM);
  let prevY = dropY;
  for (let i = 0; i < 200; i++) {
    const stepRes = dropCoord.stepVehicleFall(0.02, 0, prevY, 0, 0, 0, 12, 0, () => 0);
    prevY = dropY;
    dropY = stepRes.y;
    if (stepRes.landed) break;
  }
  assert.equal(dropCoord.playerVehicle.isDestroyed, true, '32m drop should destroy car');
  assert.equal(ejectTriggered, true, 'Lethal non-killZone crash should trigger occupant ejection');
  assert.equal(dropCoord.ejectedRagdoll.active, true);
  assert.ok(dropCoord.ejectedRagdoll.vx >= 10, 'Ejected ragdoll must inherit car horizontal speed');

  let ragSettled = false;
  for (let i = 0; i < 400; i++) {
    const ragStep = dropCoord.stepEjectedRagdoll(0.02, () => 0);
    if (ragStep.settled) {
      ragSettled = true;
      break;
    }
  }
  assert.equal(ragSettled, true, 'Ejected ragdoll must tumble and settle cleanly on terrain');
}

console.log('✅ verifyCrashDamageSystem passed (formula, normal speed, 5 profiles, 4 tiers, cliff fall, anti-tunneling, kill-zone, seatbelt, ragdoll ejection).');
