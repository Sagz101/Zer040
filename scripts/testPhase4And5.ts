import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import {
  AIRCRAFT_PROFILES,
  createInitialFlightState,
  stepRigidBodyFlight,
} from '../src/game/flightPhysics';
import {
  resolveCircleStaticColliders,
  sweepCircleStaticColliders,
} from '../src/game/collisionPhysics';
import {
  computeRenderResolution,
  PerformanceGovernor,
  snapSunLightToShadowTexels,
} from '../src/game/renderPipeline';
import { LANDING_SITES, groundHeightAt } from '../src/game/worldData';

const ROOT = path.resolve(process.cwd());

function testPhases1To3Regression(): void {
  // 1. Swept static wall collision prevents high-speed boost tunneling
  const wallColliders = [{ minX: -1, maxX: 1, minZ: -8, maxZ: 8, label: 'wall' }];
  const resSweep = sweepCircleStaticColliders(-10, 0, 10, 0, 1.22, wallColliders);
  assert.equal(resSweep.hit, true, 'Swept circle must hit intervening wall');
  assert.ok(resSweep.x <= -1 - 1.22 + 1e-4, `Vehicle must stop before wall (got x=${resSweep.x})`);

  const resOverlap = resolveCircleStaticColliders(-1.8, 0, 1.22, wallColliders);
  assert.equal(resOverlap.hit, true);
  assert.ok(resOverlap.x <= -1 - 1.22 + 1e-4);

  // 2. Fixed-wing Dornier 228 flight & cruise speed verification
  const dornierState = createInitialFlightState(0, 0, -575, Math.PI);
  dornierState.throttlePct = 100;
  for (let i = 0; i < 60 * 14; i++) {
    const pitchCmd = i > 60 * 3 && i < 60 * 5 ? 0.85 : 0;
    stepRigidBodyFlight(
      dornierState,
      AIRCRAFT_PROFILES.dornier228,
      {
        engineRunning: true,
        pitchInput: pitchCmd,
        rollInput: 0,
        yawInput: 0,
        throttleDelta: 0,
        collectiveDelta: 0,
        manualThrottlePct: 100,
        manualCollectivePct: null,
        wheelBrakeHeld: false,
        yawAssist: true,
        hoverAssist: true,
        landingAssist: true,
        damageHandlingFactor: 1.0,
      },
      { groundY: 0, timeSec: i / 60, weather: 'clear' },
      1 / 60,
    );
  }
  assert.equal(dornierState.grounded, false, 'Dornier 228 should become airborne on full takeoff roll');
  assert.ok(dornierState.y > 10, `Dornier should climb above 10m (got ${dornierState.y.toFixed(1)}m)`);
  assert.ok(
    dornierState.airspeedMs >= 28 && dornierState.airspeedMs <= AIRCRAFT_PROFILES.dornier228.maxAirspeedMs,
    `Dornier cruise speed out of expected band: ${dornierState.airspeedMs.toFixed(2)} m/s`,
  );

  // 3. Gazelle grounded lock + lift off
  const gazelleOff = createInitialFlightState(34, 0, -435, 0);
  stepRigidBodyFlight(
    gazelleOff,
    AIRCRAFT_PROFILES.gazelle,
    {
      engineRunning: false,
      pitchInput: 0,
      rollInput: 0,
      yawInput: 0,
      throttleDelta: 0,
      collectiveDelta: 1,
      manualThrottlePct: null,
      manualCollectivePct: 90,
      wheelBrakeHeld: false,
      yawAssist: true,
      hoverAssist: true,
      landingAssist: true,
      damageHandlingFactor: 1.0,
    },
    { groundY: 0, timeSec: 0, weather: 'clear' },
    1 / 60,
  );
  assert.equal(gazelleOff.grounded, true, 'Gazelle must remain grounded while engineRunning=false');
  assert.equal(gazelleOff.collectivePct, 0, 'Gazelle collective must lock to 0 when engine is off');

  const gazelleOn = createInitialFlightState(34, 0, -435, 0);
  for (let i = 0; i < 180; i++) {
    stepRigidBodyFlight(
      gazelleOn,
      AIRCRAFT_PROFILES.gazelle,
      {
        engineRunning: true,
        pitchInput: 0,
        rollInput: 0,
        yawInput: 0,
        throttleDelta: 0,
        collectiveDelta: 0,
        manualThrottlePct: null,
        manualCollectivePct: 84,
        wheelBrakeHeld: false,
        yawAssist: true,
        hoverAssist: true,
        landingAssist: true,
        damageHandlingFactor: 1.0,
      },
      { groundY: 0, timeSec: i / 60, weather: 'clear' },
      1 / 60,
    );
  }
  assert.ok(gazelleOn.y > 4, `Gazelle should lift off cleanly with engineRunning=true (y=${gazelleOn.y.toFixed(2)})`);

  // 4. Puma cargo weight delta
  const pumaEmpty = createInitialFlightState(-34, 0, -495, 0);
  const pumaLoaded = createInitialFlightState(-34, 0, -495, 0);
  pumaLoaded.cargoLoadKg = 1800;
  for (let i = 0; i < 180; i++) {
    const input = {
      engineRunning: true,
      pitchInput: 0,
      rollInput: 0,
      yawInput: 0,
      throttleDelta: 0,
      collectiveDelta: 0,
      manualThrottlePct: null,
      manualCollectivePct: 76,
      wheelBrakeHeld: false,
      yawAssist: true,
      hoverAssist: false,
      landingAssist: false,
      damageHandlingFactor: 1.0,
    };
    const env = { groundY: 0, timeSec: i / 60, weather: 'clear' as const };
    stepRigidBodyFlight(pumaEmpty, AIRCRAFT_PROFILES.puma, input, env, 1 / 60);
    stepRigidBodyFlight(pumaLoaded, AIRCRAFT_PROFILES.puma, input, env, 1 / 60);
  }
  assert.ok(
    pumaEmpty.y > pumaLoaded.y + 1.5,
    `Loaded Puma (1800 kg) must climb slower than empty Puma (${pumaLoaded.y.toFixed(2)} vs ${pumaEmpty.y.toFixed(2)})`,
  );

  console.log(
    `[OK] Phases 1-3 regression passed (Dornier 14s airspeed=${dornierState.airspeedMs.toFixed(2)} m/s / ${(
      dornierState.airspeedMs * 3.6
    ).toFixed(1)} km/h)`,
  );
}

function testRenderResolutionAndTexelSnap(): void {
  // Phone 3x density (landscape 844x390 CSS)
  const low3x = computeRenderResolution(844, 390, 3, 'low', 0);
  const med3x = computeRenderResolution(844, 390, 3, 'medium', 0);
  const high3x = computeRenderResolution(844, 390, 3, 'high', 0);

  assert.equal(low3x.effectiveDpr, 1.55);
  assert.equal(low3x.msaaSamples, 0);
  assert.equal(med3x.effectiveDpr, 2.15);
  assert.equal(med3x.msaaSamples, 2);
  assert.equal(high3x.effectiveDpr, 2.7);
  assert.equal(high3x.msaaSamples, 4);

  // Desktop 1x density floors
  const low1x = computeRenderResolution(1280, 720, 1, 'low', 0);
  const med1x = computeRenderResolution(1280, 720, 1, 'medium', 0);
  const high1x = computeRenderResolution(1280, 720, 1, 'high', 0);
  assert.equal(low1x.effectiveDpr, 0.85);
  assert.equal(med1x.effectiveDpr, 1.0);
  assert.equal(high1x.effectiveDpr, 1.15);

  // Shadow texel snapping eliminates sub-texel drift
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  const s1 = snapSunLightToShadowTexels(sun, 10.0, 20.0, 95, 58, 55, 68, 2048);
  const s2 = snapSunLightToShadowTexels(sun, 10.005, 20.005, 95, 58, 55, 68, 2048);
  assert.ok(
    Math.abs(s1.snappedX - s2.snappedX) < 1e-6 && Math.abs(s1.snappedZ - s2.snappedZ) < 1e-6,
    'Sub-texel camera motion must snap to identical shadow texel anchor',
  );

  const sJump = snapSunLightToShadowTexels(sun, 10.6, 20.6, 95, 58, 55, 68, 2048);
  assert.ok(
    Math.abs(sJump.snappedX - s1.snappedX) > 0.04 || Math.abs(sJump.snappedZ - s1.snappedZ) > 0.04,
    'Larger motion across texel boundary must update shadow anchor',
  );

  console.log('[OK] Render resolution scaling & shadow texel snapping verified');
}

function testPerformanceGovernorHysteresis(): void {
  const gov = new PerformanceGovernor();

  // Brief 1.0s spike should NOT step down (hysteresis >= 2.5s)
  for (let i = 0; i < 60; i++) {
    gov.recordSample(24, 3, 1 / 60, 60);
  }
  assert.equal(gov.getSnapshot().stage, 0, 'Brief 1s spike must not trigger governor step-down');

  // Sustained 3.5s spike over 18.8ms should step down stage 0 -> 1
  for (let i = 0; i < 210; i++) {
    gov.recordSample(24, 4, 1 / 60, 60);
  }
  assert.ok(gov.getSnapshot().stage >= 1, 'Sustained 3.5s slow frames must step down governor');

  // Locked mode must prevent any changes
  gov.reset();
  gov.setLocked(true);
  for (let i = 0; i < 300; i++) {
    gov.recordSample(42, 6, 1 / 60, 60);
  }
  assert.equal(gov.getSnapshot().stage, 0, 'Locked governor must keep stage fixed at 0');

  // Step down to stage 4 then verify slow recovery requires >= 8s headroom
  gov.setLocked(false);
  gov.reset();
  for (let step = 0; step < 5; step++) {
    for (let i = 0; i < 360; i++) {
      gov.recordSample(28, 5, 1 / 60, 60);
    }
  }
  assert.equal(gov.getSnapshot().stage, 4, 'Sustained overload should reach stage 4');
  assert.equal(gov.getSnapshot().allowShadows, false, 'Stage 4 disables dynamic shadows');
  assert.equal(gov.getSnapshot().allowPostFx, false, 'Stage >= 3 disables heavy post-FX');

  // 4s headroom is not enough to step back up (requires >= 8s)
  for (let i = 0; i < 240; i++) {
    gov.recordSample(9, 1, 1 / 60, 60);
  }
  assert.equal(gov.getSnapshot().stage, 4, '4s headroom must not prematurely step up');

  // After another 6s (total 10s headroom), stage steps back up to 3
  for (let i = 0; i < 360; i++) {
    gov.recordSample(9, 1, 1 / 60, 60);
  }
  assert.equal(gov.getSnapshot().stage, 3, 'Sustained >= 8s headroom should recover one stage smoothly');

  console.log('[OK] PerformanceGovernor hysteresis & lock verified');
}

function testBakedAssetsAndReportOnlyInvariants(): void {
  const glbs = [
    'public/models/car_gt3.glb',
    'public/models/car_police.glb',
    'public/models/car_scout_4x4.glb',
    'public/models/regional_turboprop.glb',
  ];
  for (const rel of glbs) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing baked GLB asset: ${rel}`);
    const buf = fs.readFileSync(abs);
    assert.ok(buf.byteLength > 512, `Baked GLB too small: ${rel} (${buf.byteLength} bytes)`);
    assert.equal(buf.toString('ascii', 0, 4), 'glTF', `Invalid GLB magic header in ${rel}`);
  }

  const oggs = [
    'public/audio/engine_car_loop.ogg',
    'public/audio/turboprop_loop.ogg',
    'public/audio/rotor_loop.ogg',
    'public/audio/ambience_malawi_loop.ogg',
    'public/audio/siren_wail_loop.ogg',
    'public/audio/impact_crash.ogg',
  ];
  for (const rel of oggs) {
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing baked OGG asset: ${rel}`);
    const buf = fs.readFileSync(abs);
    assert.ok(buf.byteLength > 256, `Baked OGG too small: ${rel} (${buf.byteLength} bytes)`);
    assert.equal(buf.toString('ascii', 0, 4), 'OggS', `Invalid OggS magic header in ${rel}`);
  }

  // Verify report-only SAM & getaway timer parameters remain untouched
  assert.equal(LANDING_SITES.highland.responseTimerSec, 30);
  assert.equal(LANDING_SITES.lakeside.responseTimerSec, 42);
  assert.ok(groundHeightAt(0, -575) === 0);

  const engineSrc = fs.readFileSync(path.join(ROOT, 'src/game/MalawiEngine.ts'), 'utf8');
  assert.ok(engineSrc.includes('private samDangerRadius = 32;'), 'samDangerRadius (32m) must remain unchanged');
  assert.ok(
    engineSrc.includes('Math.sin(this.playerHeading) * 30') && engineSrc.includes('this.samCountdownSec = 3.4 * hazardScale'),
    'SAM lead distance (30m) and countdown (3.4s) must remain unchanged',
  );

  console.log('[OK] Baked GLB/OGG headers & report-only invariants verified');
}

testPhases1To3Regression();
testRenderResolutionAndTexelSnap();
testPerformanceGovernorHysteresis();
testBakedAssetsAndReportOnlyInvariants();
console.log('ALL PHASE 4 & PHASE 5 CHECKS PASSED');
