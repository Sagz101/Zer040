import assert from 'node:assert/strict';
import {
  AIRCRAFT_PROFILES,
  airDensityRatio,
  createInitialFlightState,
  stepRigidBodyFlight,
  type FlightControlInput,
} from '../src/game/flightPhysics';
import {
  computeWrappedCorridorZ,
  getPlayerCarCollisionSpec,
  stepDeterministicGroundKinematic,
  type DeterministicGroundKinematicState,
} from '../src/game/trafficSimulation';
import { PLAYER_CARS, STARTER_UNLOCKED_CARS } from '../src/game/progressionData';
import {
  classifyOpeningRoute,
  findDistrictPath,
  getRouteSightlineModifier,
} from '../src/game/districtRoadGraph';
import { CH1_LOCATIONS, evaluateCh1Beat } from '../src/game/ch1Mission';
import type { StaticCollider } from '../src/game/collisionPhysics';
import {
  applySightingEvidence,
  computeAwarenessState,
  createAdaptiveDifficultyState,
  createBeliefGrid32,
  createInitialEvidenceConfidence,
  getTopBeliefCells,
  isInSpotterCover,
  onOutfitDisguiseSwap,
  onVehicleDisguiseSwap,
  RECOGNITION_THRESHOLD,
  recordEscapeHabit,
  spikeBeliefAt,
  stepBeliefGrid,
} from '../src/game/policeBeliefSystem';
import { computeContainmentAssignments } from '../src/game/pursuitTactics';
import {
  buildBusinessSidewalkZones,
  createBusinessPedestrianPool,
  rebalanceBusinessPedestrians,
  stepBusinessPedestrians,
} from '../src/game/businessPedestrians';
import { createSeededRng } from '../src/game/proceduralCity';
import { TimeOfDayDensityManager } from '../src/game/trafficDensityManager';
import { computeDriverEscapePlan, resolveEscapeActionCue } from '../src/game/escapeGuidance';
import { planTrafficLaneAndOvertake, type SolidObbBody } from '../src/game/trafficSimulation';

// 1. 60 Hz Determinism: Ground kinematic & Rigid-body flight
{
  const dt = 1 / 60;
  const colliders: StaticCollider[] = [
    { minX: -21, maxX: -15, minZ: 236, maxZ: 244, label: 'test-block' },
  ];
  const surfaceFn = (x: number) => (Math.abs(x) > 40 ? 'gravel' : 'tarmac');

  const runGround = (carId: string) => {
    let state: DeterministicGroundKinematicState = {
      x: 0,
      z: 350,
      heading: 0,
      speed: 0,
      steerSmoothed: 0,
      hitCount: 0,
    };
    for (let i = 0; i < 180; i++) {
      state = stepDeterministicGroundKinematic(
        state,
        {
          accel: i < 120 ? 1 : 0,
          steer: i >= 40 && i < 90 ? 0.45 : i >= 90 && i < 120 ? -0.25 : 0,
          brake: i >= 120,
          boost: i >= 30 && i < 60,
        },
        dt,
        colliders,
        surfaceFn,
        carId,
      );
    }
    return state;
  };

  const gt3A = runGround('car_gt3');
  const gt3B = runGround('car_gt3');
  assert.deepEqual(gt3A, gt3B, '60 Hz ground kinematic step must be bit-for-bit deterministic for car_gt3');

  const suvA = runGround('car_suv');
  const suvB = runGround('car_suv');
  assert.deepEqual(suvA, suvB, '60 Hz ground kinematic step must be bit-for-bit deterministic for car_suv');

  const parkedState: DeterministicGroundKinematicState = {
    x: 2, z: 350, heading: 0.1, speed: 0, steerSmoothed: 0, hitCount: 0,
  };
  const invalidDtResult = stepDeterministicGroundKinematic(
    parkedState, { accel: 1, steer: 0, brake: false, boost: false },
    Number.NaN, [], surfaceFn, 'car_gt3',
  );
  assert.deepEqual(invalidDtResult, parkedState, 'Invalid ground frame delta must be a no-op');
  const guardedGroundResult = stepDeterministicGroundKinematic(
    parkedState, { accel: Number.NaN, steer: Number.NaN, brake: false, boost: false },
    dt, [], surfaceFn, 'car_gt3',
  );
  assert.ok(
    [guardedGroundResult.x, guardedGroundResult.z, guardedGroundResult.heading, guardedGroundResult.speed, guardedGroundResult.steerSmoothed].every(Number.isFinite),
    'Non-finite ground controls must not corrupt vehicle state',
  );

  const runFlight = () => {
    const state = createInitialFlightState(0, 1.5, -450, 0);
    const profile = AIRCRAFT_PROFILES.dornier228;
    for (let i = 0; i < 600; i++) {
      const input: FlightControlInput = {
        engineRunning: true,
        pitchInput: i > 240 ? 0.65 : 0,
        rollInput: i > 360 ? 0.3 : 0,
        yawInput: 0,
        throttleDelta: 1,
        collectiveDelta: 0,
        manualThrottlePct: 100,
        manualCollectivePct: null,
        wheelBrakeHeld: false,
        yawAssist: true,
        hoverAssist: true,
        landingAssist: false,
        damageHandlingFactor: 1,
      };
      stepRigidBodyFlight(
        state,
        profile,
        input,
        { groundY: 1.5, timeSec: i * dt, weather: 'clear', windMultiplier: 1.0 },
        dt,
      );
    }
    return state;
  };

  const flightA = runFlight();
  const flightB = runFlight();
  assert.deepEqual(flightA, flightB, '60 Hz Dornier 228 flight step must be bit-for-bit deterministic');
  assert.ok(flightA.y > 1.5 && !flightA.grounded, 'Dornier 228 should rotate and climb after takeoff roll');

  // Invalid frame deltas must be no-ops, and corrupted rigid-body values must
  // recover to a finite grounded state rather than propagating NaN.
  const guardedState = createInitialFlightState(3, 1.5, -20, 0.2);
  const beforeInvalidStep = { ...guardedState };
  const guardedInput: FlightControlInput = {
    engineRunning: true, pitchInput: 0, rollInput: 0, yawInput: 0,
    throttleDelta: 0, collectiveDelta: 0, manualThrottlePct: 0,
    manualCollectivePct: null, wheelBrakeHeld: false, yawAssist: true,
    hoverAssist: true, landingAssist: false, damageHandlingFactor: 1,
  };
  const guardedEnv = { groundY: 1.5, timeSec: 0, weather: 'clear' as const };
  stepRigidBodyFlight(guardedState, AIRCRAFT_PROFILES.dornier228, guardedInput, guardedEnv, Number.NaN);
  assert.deepEqual(guardedState, beforeInvalidStep, 'NaN dt must not mutate aircraft state');
  stepRigidBodyFlight(guardedState, AIRCRAFT_PROFILES.dornier228, guardedInput, guardedEnv, -0.1);
  assert.deepEqual(guardedState, beforeInvalidStep, 'Negative dt must not mutate aircraft state');

  const damagedState = createInitialFlightState(Number.NaN, 40, -12, 0);
  stepRigidBodyFlight(damagedState, AIRCRAFT_PROFILES.dornier228, guardedInput, guardedEnv, 1 / 60);
  assert.ok(
    [damagedState.x, damagedState.y, damagedState.z, damagedState.vx, damagedState.vy, damagedState.vz].every(Number.isFinite),
    'Corrupted aircraft state must recover to finite values',
  );
  assert.equal(damagedState.grounded, true, 'Corrupted aircraft state must recover in a grounded state');
  assert.equal(airDensityRatio(Number.NaN), 1, 'Invalid altitude must use sea-level density');
}

// 2. Per-car collision sizing & braking divergence
{
  const hatchCol = getPlayerCarCollisionSpec('car_hatchback');
  const suvCol = getPlayerCarCollisionSpec('car_suv');
  const busCol = getPlayerCarCollisionSpec('car_bus');

  assert.ok(hatchCol.halfL < suvCol.halfL, 'Hatchback halfL must be smaller than SUV');
  assert.ok(suvCol.halfL < busCol.halfL, 'SUV halfL must be smaller than Express Coach');
  assert.ok(hatchCol.sweptRadius < busCol.sweptRadius, 'Hatchback sweptRadius must be smaller than Express Coach');

  const dt = 1 / 60;
  const measureBrakeDistance = (carId: string) => {
    let state: DeterministicGroundKinematicState = {
      x: 0,
      z: 300,
      heading: 0,
      speed: 28,
      steerSmoothed: 0,
      hitCount: 0,
    };
    for (let i = 0; i < 180; i++) {
      state = stepDeterministicGroundKinematic(
        state,
        { accel: 0, steer: 0, brake: true, boost: false },
        dt,
        [],
        () => 'tarmac',
        carId,
      );
    }
    return 300 - state.z;
  };

  const gt3StopDist = measureBrakeDistance('car_gt3');
  const busStopDist = measureBrakeDistance('car_bus');
  assert.ok(
    gt3StopDist < busStopDist * 0.9,
    `GT3 brake distance (${gt3StopDist.toFixed(2)}m) should be meaningfully shorter than Express Coach (${busStopDist.toFixed(2)}m)`,
  );
}

// 3. Starter garage unlocks & progression lock costs
{
  assert.deepEqual(
    STARTER_UNLOCKED_CARS,
    ['car_gt3', 'car_hatchback', 'car_suv'],
    'Starter unlocked roster must contain GT3, Hot Hatch, and Urban SUV',
  );
  const purchasable = PLAYER_CARS.filter((c) => c.unlockCostMk > 0);
  assert.equal(purchasable.length, 12, 'Exactly 12 cars in the 15-car roster must require Kwacha unlock');
}

// 4. District road graph pathing & sightline cover modifiers
{
  const path = findDistrictPath('capitalJunction', 'courierYard');
  assert.ok(path.length >= 3, 'District road graph must find a multi-node path from Capital Centre signal junction to Courier Yard');
  assert.equal(path[0].id, 'capitalJunction');
  assert.equal(path[path.length - 1].id, 'courierYard');

  assert.equal(classifyOpeningRoute(-92, 215), 'service');
  assert.equal(classifyOpeningRoute(24, 292), 'market');
  assert.equal(classifyOpeningRoute(0, 205), 'boulevard');

  const serviceDecay = getRouteSightlineModifier(-92, 215);
  const marketDecay = getRouteSightlineModifier(24, 292);
  const boulevardDecay = getRouteSightlineModifier(0, 205);
  assert.ok(serviceDecay > marketDecay && marketDecay > boulevardDecay, 'Sightline cover modifier must rank service > market > boulevard');
}

// 5. Corridor wrap stability (no per-frame re-wrap thrashing)
{
  const lockedRes = computeWrappedCorridorZ({
    z: 180,
    dir: -1,
    minZ: 120,
    maxZ: 340,
    playerZ: 450,
    lockedCorridor: true,
    windowRadius: 220,
  });
  assert.equal(lockedRes.wrapped, false, 'Locked corridor vehicle inside [minZ, maxZ] must not wrap regardless of playerZ');

  // Unlocked corridor spanning -400..400 around playerZ=100 -> clamped window [-105, 305]
  const step1 = computeWrappedCorridorZ({
    z: 360,
    dir: -1,
    minZ: -400,
    maxZ: 400,
    playerZ: 100,
    lockedCorridor: false,
    windowRadius: 220,
  });
  assert.equal(step1.wrapped, true);
  assert.ok(
    step1.baseWrapZ >= step1.effMinZ && step1.baseWrapZ <= step1.effMaxZ,
    'Wrapped Z must land inside clamped window',
  );
  const step2 = computeWrappedCorridorZ({
    z: step1.baseWrapZ - 1.5,
    dir: -1,
    minZ: -400,
    maxZ: 400,
    playerZ: 100,
    lockedCorridor: false,
    windowRadius: 220,
  });
  assert.equal(step2.wrapped, false, 'Vehicle immediately after wrapping must NOT re-wrap on the next frame');
}

// 6. Chapter 1 · The Duplicate 5-beat flow
{
  const b1 = evaluateCh1Beat({
    currentBeat: 'leaveGarage',
    currentRoute: null,
    playerX: 30,
    playerZ: 334,
    inVehicle: true,
    onFoot: false,
    hasEvidence: false,
    pursuitLevel: 0,
  });
  assert.equal(b1.beat, 'passScanner', 'Leaving garage bay in car advances to passScanner');

  const b2 = evaluateCh1Beat({
    currentBeat: b1.beat,
    currentRoute: b1.routeChoice,
    playerX: CH1_LOCATIONS.anprGantry.x,
    playerZ: CH1_LOCATIONS.anprGantry.z,
    inVehicle: true,
    onFoot: false,
    hasEvidence: false,
    pursuitLevel: 0,
  });
  assert.equal(b2.beat, 'chooseRoute', 'Crossing M1 ANPR Gantry advances to chooseRoute');
  assert.equal(b2.triggerAnprScan, true, 'Crossing ANPR Gantry must trigger live scanner overlay');

  const b3 = evaluateCh1Beat({
    currentBeat: b2.beat,
    currentRoute: b2.routeChoice,
    playerX: -68,
    playerZ: 185,
    inVehicle: true,
    onFoot: false,
    hasEvidence: false,
    pursuitLevel: 1,
  });
  assert.equal(b3.beat, 'recoverEvidence', 'Committing down West Rail Service Road advances to recoverEvidence');
  assert.equal(b3.routeChoice, 'service');

  const b4 = evaluateCh1Beat({
    currentBeat: b3.beat,
    currentRoute: b3.routeChoice,
    playerX: CH1_LOCATIONS.courierTerminal.x,
    playerZ: CH1_LOCATIONS.courierTerminal.z,
    inVehicle: false,
    onFoot: true,
    hasEvidence: false,
    pursuitLevel: 1,
  });
  assert.equal(b4.beat, 'returnToMercy', 'Reaching Courier Terminal on foot collects evidence and advances to returnToMercy');
  assert.equal(b4.triggerEvidencePickup, true);

  const b5Blocked = evaluateCh1Beat({
    currentBeat: b4.beat,
    currentRoute: b4.routeChoice,
    playerX: CH1_LOCATIONS.northGarageReturn.x,
    playerZ: CH1_LOCATIONS.northGarageReturn.z,
    inVehicle: true,
    onFoot: false,
    hasEvidence: true,
    pursuitLevel: 1,
  });
  assert.equal(b5Blocked.blockedByPursuitAtReturn, true, 'Active pursuit at garage return must block clean clear');
  assert.equal(b5Blocked.triggerChapterClear, false);

  const b5Clear = evaluateCh1Beat({
    currentBeat: b4.beat,
    currentRoute: b4.routeChoice,
    playerX: CH1_LOCATIONS.northGarageReturn.x,
    playerZ: CH1_LOCATIONS.northGarageReturn.z,
    inVehicle: true,
    onFoot: false,
    hasEvidence: true,
    pursuitLevel: 0,
  });
  assert.equal(b5Clear.triggerChapterClear, true, 'Returning with evidence and 0 pursuit clears Chapter 1');
}

// 7. Police Belief Grid (32x32), Evidence Confidence, Awareness States, Unit Roles & Capped Adaptation
{
  const grid = createBeliefGrid32();
  assert.equal(grid.size, 32, 'Belief grid must be 32x32');
  assert.equal(grid.probs.length, 1024);
  spikeBeliefAt(grid, 0, 205, 1.0, 1);
  for (let i = 0; i < 6; i++) stepBeliefGrid(grid, 0.2, 0.06);
  const peaks = getTopBeliefCells(grid, 3);
  assert.ok(peaks.length >= 1, 'Belief grid must maintain spread probability peaks');
  assert.ok(peaks[0].prob > 0.05 && peaks[0].prob <= 1.0, 'Peak belief probability must remain bounded');

  const ev = createInitialEvidenceConfidence();
  applySightingEvidence(ev, { source: 'camera', onFoot: false, distM: 12, dt: 0.5 });
  applySightingEvidence(ev, { source: 'camera', onFoot: false, distM: 12, dt: 0.5 });
  assert.ok(ev.vehicle >= 60 && ev.overall >= RECOGNITION_THRESHOLD, 'Repeated ANPR camera hits must pass recognition threshold');
  const alertedState = computeAwarenessState({
    current: 'suspicious',
    pursuitLevel: 1,
    plateAlertActive: true,
    evidenceOverall: ev.overall,
    hasLiveSight: true,
    peakBeliefProb: peaks[0].prob,
    evadedTimerSec: 0,
    minorAlertActive: false,
  });
  assert.equal(alertedState, 'alerted');

  // Vehicle swap drops vehicle confidence below threshold; losing sight enters searching on belief peaks
  onVehicleDisguiseSwap(ev, false);
  assert.ok(ev.vehicle <= 20 && ev.overall < RECOGNITION_THRESHOLD, 'Vehicle swap must drop recognition confidence below threshold');
  onOutfitDisguiseSwap(ev, true);
  assert.ok(ev.outfit <= 20, 'Outfit swap must drop outfit confidence');

  const searchingState = computeAwarenessState({
    current: 'alerted',
    pursuitLevel: 1,
    plateAlertActive: true,
    evidenceOverall: ev.overall,
    hasLiveSight: false,
    peakBeliefProb: peaks[0].prob,
    evadedTimerSec: 0,
    minorAlertActive: false,
  });
  assert.equal(searchingState, 'searching');

  // Units in searching mode target belief grid peak rather than player's hidden position
  const searchContainment = computeContainmentAssignments({
    playerX: -92,
    playerZ: 158,
    playerHeading: 0,
    playerSpeed: 10,
    onFoot: false,
    pursuitLevel: 1,
    plateAlertActive: true,
    awarenessState: 'searching',
    searchPeaks: peaks,
    units: [
      { id: 'dir_0', kind: 'directorate', x: 0, z: 260, chasing: true },
      { id: 'pol_0', kind: 'police', x: 5, z: 250, chasing: true },
      { id: 'hb_0', kind: 'police', x: -5, z: 245, chasing: true, isHoverBike: true },
    ],
  });
  assert.ok(searchContainment.roleCounts.blockers >= 1 && searchContainment.roleCounts.chasers >= 1, 'Units must be assigned blocker and chaser roles');
  assert.equal(searchContainment.isBoxedIn, false, 'Blind searching units must not falsely trigger box-in capture');
  const polAssign = searchContainment.assignments.find((a) => a.id === 'pol_0');
  assert.ok(polAssign && Math.hypot(polAssign.targetX - peaks[0].x, polAssign.targetZ - peaks[0].z) < 55, 'Searching chasers must navigate toward belief peaks, not hidden player coords');

  // Spotter cover blocks aerial lock inside garage/overpass/canopy
  assert.equal(isInSpotterCover(34, 350), true, 'Capital Garage bay must provide aerial spotter cover');

  // Adaptive difficulty caps speed and sensor boosts
  const adapt = createAdaptiveDifficultyState();
  for (let i = 0; i < 10; i++) recordEscapeHabit(adapt, 'service');
  assert.equal(adapt.dominantHabit, 'service');
  assert.ok(adapt.speedCapBoost <= 0.15, 'Adaptive speed boost must stay capped at <= 15%');
  assert.ok(adapt.sensorCapBoost <= 0.25, 'Adaptive sensor boost must stay capped at <= 25%');
}

// 8. Dynamic Business-Sidewalk Pedestrian & Reaction Determinism
{
  const zones = buildBusinessSidewalkZones([], []);
  const runPedSim = () => {
    const pool = createBusinessPedestrianPool(32, 2063);
    const rng = createSeededRng(2063);
    rebalanceBusinessPedestrians(pool, zones, 0, 345, 'high', 'day', true, rng);
    for (let i = 0; i < 240; i++) {
      stepBusinessPedestrians(pool, zones, {
        dt: 1 / 60,
        playerX: 0,
        playerZ: 345 - i * 0.6,
        playerSpeed: 10,
        playerInVehicle: true,
        canTriggerNearMiss: true,
        playerHeading: 0,
        nearbyVehicles: [
          { id: 'traf_0', kind: 'minibus', x: 6, z: 320 - i * 0.35, heading: 0, speed: 7.5 },
        ],
      });
      if (i === 120) {
        rebalanceBusinessPedestrians(pool, zones, 0, 270, 'high', 'day', false, rng);
      }
    }
    return pool.map((p) => ({
      active: p.active,
      zoneId: p.zoneId,
      state: p.actionState,
      reactionKind: p.reactionKind,
      headLookYaw: Number(p.headLookYaw.toFixed(6)),
      x: Number(p.x.toFixed(6)),
      z: Number(p.z.toFixed(6)),
      heading: Number(p.heading.toFixed(6)),
    }));
  };
  assert.deepEqual(runPedSim(), runPedSim(), 'Business-sidewalk pedestrian spawning, movement & reactions must be bit-for-bit deterministic');
}

// 9. Time-of-Day Density Manager 24h Rush-Hour Determinism
{
  const runTodSim = () => {
    const mgr = new TimeOfDayDensityManager('dawn', true, 12); // starts 07:45 AM rush, steps 12 min/sec
    const samples: Array<{ period: string; targetCount: number; spawnRate: number; time: string }> = [];
    let lighting: 'day' | 'dawn' | 'night' = 'dawn';
    for (let i = 0; i < 90; i++) {
      const next = mgr.step(0.1, true);
      if (next) lighting = next;
      if (i % 15 === 0) {
        const snap = mgr.evaluate('capitalCentre', 'high', lighting, false, 42);
        samples.push({
          period: snap.period,
          targetCount: snap.targetCount,
          spawnRate: snap.spawnRateMultiplier,
          time: snap.formattedTime,
        });
      }
    }
    return samples;
  };
  assert.deepEqual(runTodSim(), runTodSim(), 'TimeOfDayDensityManager clock progression & rush-hour budgets must be bit-for-bit deterministic');
}

// 10. Driver Escape Guidance Routing Determinism (avoiding 990 & 040)
{
  const safePlan = computeDriverEscapePlan({
    playerX: 0,
    playerZ: 345,
    onFoot: false,
    pursuitLevel: 0,
    plateAlertActive: false,
    policeAwareness: 'unaware',
    pursuers: [{ x: 0, z: 120, kind: 'police' }],
  });
  assert.equal(safePlan, undefined, 'Driver outside pursuit/alert and >140m from threats should not receive escape guidance');

  // Police 990 and Directorate 040 blocking north M1 ahead of driver at Capital Centre signal junction (0, 260)
  const evasionInput = {
    playerX: 0,
    playerZ: 260,
    onFoot: false,
    pursuitLevel: 2 as const,
    plateAlertActive: true,
    policeAwareness: 'alerted' as const,
    pursuers: [
      { x: 0, z: 205, kind: 'police' as const },
      { x: 4, z: 190, kind: 'directorate' as const },
      { x: -2, z: 220, kind: 'roadblock' as const },
    ],
  };
  const escapeA = computeDriverEscapePlan(evasionInput);
  const escapeB = computeDriverEscapePlan(evasionInput);
  assert.deepEqual(escapeA, escapeB, 'Driver escape guidance calculation must be deterministic');
  assert.ok(escapeA && escapeA.active, 'Active pursuit must produce escape guidance');
  assert.ok(escapeA.waypoints.length >= 2, 'Escape guidance must emit multi-point waypoints for map arrows');
  assert.ok(
    Math.abs(escapeA.targetX) >= 24 || escapeA.targetZ > 260,
    `Escape route should branch off blocked M1 corridor (got target (${escapeA.targetX}, ${escapeA.targetZ}))`,
  );
  // None of the escape waypoints should sit directly atop the 990/040/roadblock blockade
  for (const [wx, wz] of escapeA.waypoints) {
    assert.ok(
      Math.hypot(wx - 0, wz - 205) > 25,
      `Escape waypoint (${wx}, ${wz}) must avoid Police 990 blockade at (0, 205)`,
    );
  }

  // On-foot escape favors nearby cover/spare car away from 990/040
  const footPlan = computeDriverEscapePlan({
    playerX: -72,
    playerZ: 162,
    onFoot: true,
    carDisabled: true,
    pursuitLevel: 1,
    plateAlertActive: false,
    policeAwareness: 'searching',
    pursuers: [
      { x: 0, z: 160, kind: 'police' },
      { x: 20, z: 200, kind: 'directorate' },
    ],
    spareCars: [{ id: 'spare-west', label: 'West Rail Spare', x: -94, z: 185 }],
  });
  assert.ok(footPlan && footPlan.active && footPlan.inCoverNow, 'On-foot near Courier Shed cover should detect cover and plan safely');

  // Contextual Escape Route action cue text matches driver position & chosen corridor
  assert.equal(typeof escapeA.actionCueEn, 'string');
  assert.ok(escapeA.actionCueEn && escapeA.actionCueEn.length > 0, 'Escape plan should include non-empty actionCueEn');

  const alleyCue = resolveEscapeActionCue({
    playerX: 0,
    playerZ: 260,
    onFoot: false,
    guidance: {
      inCoverNow: false,
      targetX: -92,
      targetZ: 215,
      targetLabelEn: 'West Rail Cover Alley',
      coverKind: 'alley',
      distM: 102,
      waypoints: [
        [0, 260],
        [-62, 260],
        [-92, 215],
      ],
    },
  });
  assert.equal(alleyCue.actionCueEn, 'Cut Through Alley');

  const m1NorthCue = resolveEscapeActionCue({
    playerX: 0,
    playerZ: 45,
    onFoot: false,
    guidance: {
      inCoverNow: false,
      targetX: 0,
      targetZ: -240,
      targetLabelEn: 'M1 Rail Overpass Canopy',
      coverKind: 'corridor',
      distM: 285,
      waypoints: [
        [0, 45],
        [0, -240],
      ],
    },
  });
  assert.equal(m1NorthCue.actionCueEn, 'Take M1 North');

  const holdCanopyCue = resolveEscapeActionCue({
    playerX: -8,
    playerZ: 190,
    onFoot: false,
    guidance: {
      inCoverNow: true,
      targetX: -9,
      targetZ: 190,
      targetLabelEn: 'M1 Acacia Grove',
      coverKind: 'canopy',
      distM: 1,
      waypoints: [[-8, 190], [-9, 190]],
    },
  });
  assert.equal(holdCanopyCue.actionCueEn, 'Hold Canopy Cover');
}

console.log('verifyDeterminism: all 10 deterministic simulation, physics, progression, Ch.1, police belief, pedestrian, Time-of-Day & driver escape routing tests passed.');


 // 11. Conflict-aware junction yielding: approaching traffic must give way to a vehicle
 // already occupying the intersection, then proceed when the conflict zone clears.
 {
   const self: SolidObbBody = {
     id: 'approaching-car', kind: 'sedan', x: 0, z: 340,
     heading: 0, speed: 12, dir: -1, laneOffset: 0,
   };
   const crossing: SolidObbBody = {
     id: 'crossing-car', kind: 'sedan', x: 0, z: 330,
     heading: Math.PI / 2, speed: 7, dir: 1,
   };
   const plan = (vehicles: SolidObbBody[]) => planTrafficLaneAndOvertake({
     selfIndex: 0, selfKind: 'sedan', corridor: 'test', axis: 'z',
     x: self.x, z: self.z, dir: -1, laneOffset: 0, targetLaneOffset: 0,
     desiredCruiseSpeed: 20, currentSpeed: 12, laneChangeCooldown: 3,
     multiLaneAllowed: true, roadCenterAtZ: 0, candidateLanes: [-3.5, 3.5],
     vehicles, obstacles: [],
   });
   const occupied = plan([self, crossing]);
   const clear = plan([self]);
   assert.equal(occupied.targetSpeed, 0, 'Approaching traffic must stop while cross traffic occupies the junction');
   assert.ok(clear.targetSpeed > occupied.targetSpeed, 'Traffic must resume once the conflict zone clears');
 }

console.log('verifyDeterminism: conflict-aware junction yielding verified.');


 // 12. Speed-sensitive steering: the same steering command must produce a calmer
 // heading response at motorway speed than at urban speed.
 {
   const runSteer = (speed: number) => {
     let state: DeterministicGroundKinematicState = {
       x: 0, z: 0, heading: 0, speed, steerSmoothed: 0, hitCount: 0,
     };
     for (let i = 0; i < 30; i++) {
       state = stepDeterministicGroundKinematic(
         state, { accel: 1, steer: 0.8, brake: false, boost: false },
         1 / 60, [], () => 'tarmac', 'car_gt3',
       );
     }
     return state;
   };
   const urban = runSteer(8);
   const motorway = runSteer(34);
   assert.ok(Math.abs(urban.heading) > Math.abs(motorway.heading),
     'High-speed steering should be more stable than low-speed steering');
   assert.ok(urban.steerSmoothed > 0 && urban.steerSmoothed < 0.8,
     'Steering input should be filtered rather than applied instantaneously');
 }

console.log('verifyDeterminism: speed-sensitive steering response verified.');

// 13. Tactical PIT maneuver rear-quarter commitment at pursuitLevel >= 2
{
  const pitPlan = computeContainmentAssignments({
    playerX: 0,
    playerZ: 120,
    playerHeading: 0,
    playerSpeed: 24,
    onFoot: false,
    pursuitLevel: 2,
    plateAlertActive: false,
    awarenessState: 'alerted',
    units: [
      { id: 'dir_0', kind: 'directorate', x: 1, z: 25, chasing: true },
      { id: 'dir_1', kind: 'directorate', x: -3.2, z: 125, chasing: true },
      { id: 'pol_0', kind: 'police', x: 3.4, z: 126, chasing: true },
    ],
  });
  const flanker = pitPlan.assignments.find((a) => a.role === 'flankLeft' || a.role === 'flankRight');
  assert.ok(flanker && (flanker.pitTargetSide === -1 || flanker.pitTargetSide === 1), 'Closing flank unit at pursuitLevel >= 2 should commit to rear-quarter PIT vector');
}
console.log('verifyDeterminism: tactical PIT rear-quarter targeting verified.');
