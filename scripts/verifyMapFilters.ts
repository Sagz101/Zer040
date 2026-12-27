import assert from 'node:assert/strict';
import {
  createMapFilters,
  filterTelemetryBlips,
  getLockedMapFilters,
  mapTelemetryBlipKind,
  resolveEffectiveFilters,
  resolveLegendItems,
  shouldDrawLayer,
  toggleMapFilter,
} from '../src/game/mapFilters';

// 1. Defaults & simple toggling
{
  const f = createMapFilters();
  assert.deepEqual(f, {
    roads: true,
    landmarks: true,
    threats: true,
    evidence: true,
    airfields: true,
    routes: true,
  });
  const toggled = toggleMapFilter(f, 'roads');
  assert.equal(toggled.roads, false);
  assert.equal(f.roads, true, 'toggleMapFilter must not mutate prior state');
  assert.equal(shouldDrawLayer('roads', { filters: toggled }), false);
  assert.equal(shouldDrawLayer('player', { filters: toggled }), true);
  assert.equal(shouldDrawLayer('objective', { filters: toggled }), true);
  assert.equal(shouldDrawLayer('waypoint', { filters: toggled }), true);
}

// 2. Pursuit & plate alert force threats + routes on and block toggling them off
{
  const hidden = createMapFilters({ threats: false, routes: false, landmarks: false });
  const pursuitCtx = { filters: hidden, inPursuit: true };
  const eff = resolveEffectiveFilters(pursuitCtx);
  assert.equal(eff.threats, true, 'Pursuit must force threats on');
  assert.equal(eff.routes, true, 'Pursuit must force routes on');
  assert.equal(eff.landmarks, false, 'Pursuit must leave unrelated layers off');
  assert.equal(shouldDrawLayer('anpr', pursuitCtx), true);
  assert.equal(shouldDrawLayer('police', pursuitCtx), true);

  const locked = getLockedMapFilters(pursuitCtx);
  assert.equal(locked.threats, 'pursuit');
  assert.equal(locked.routes, 'pursuit');

  const attemptOff = toggleMapFilter(createMapFilters(), 'threats', { inPursuit: true });
  assert.equal(attemptOff.threats, true, 'Cannot hide threats mid-pursuit');

  const plateEff = resolveEffectiveFilters({ filters: hidden, plateAlert: true });
  assert.equal(plateEff.threats, true, 'Plate alert must force threats on');
  assert.equal(plateEff.routes, true, 'Plate alert must force routes on');
}

// 3. Airborne forces airfields on; Chapter 1 forces evidence + landmarks + threats on
{
  const hidden = createMapFilters({
    roads: false,
    landmarks: false,
    threats: false,
    evidence: false,
    airfields: false,
    routes: false,
  });
  const airEff = resolveEffectiveFilters({ filters: hidden, airborne: true });
  assert.equal(airEff.airfields, true, 'Airborne must force airfields on');
  assert.equal(airEff.threats, false);

  const ch1Eff = resolveEffectiveFilters({ filters: hidden, chapter1: true });
  assert.equal(ch1Eff.evidence, true, 'Chapter 1 must force evidence on');
  assert.equal(ch1Eff.landmarks, true, 'Chapter 1 must force landmarks on');
  assert.equal(ch1Eff.threats, true, 'Chapter 1 must force threats on');
  assert.equal(ch1Eff.roads, false);
  assert.equal(ch1Eff.airfields, false);
}

// 4. Blip kind aliasing and filtering
{
  assert.equal(mapTelemetryBlipKind('hoverPolice'), 'police');
  assert.equal(mapTelemetryBlipKind('hoverDirectorate'), 'directorate');
  assert.equal(mapTelemetryBlipKind('ringBlue'), 'ring');
  assert.equal(mapTelemetryBlipKind('ringGold'), 'ring');
  assert.equal(mapTelemetryBlipKind('ringPurple'), 'ring');
  assert.equal(mapTelemetryBlipKind('highlandStrip'), 'airstrip');

  const sampleBlips = [
    { kind: 'hoverPolice', x: 1, z: 2 },
    { kind: 'hoverDirectorate', x: 3, z: 4 },
    { kind: 'garage', x: 5, z: 6 },
    { kind: 'collectible', x: 7, z: 8 },
    { kind: 'highlandStrip', x: 9, z: 10 },
    { kind: 'ringGold', x: 11, z: 12 },
    { kind: 'job', x: 13, z: 14 },
  ];

  const onlyAlways = filterTelemetryBlips(sampleBlips, {
    filters: createMapFilters({
      roads: false,
      landmarks: false,
      threats: false,
      evidence: false,
      airfields: false,
      routes: false,
    }),
  });
  assert.deepEqual(onlyAlways.map((b) => b.kind), ['job']);

  const pursuitFiltered = filterTelemetryBlips(sampleBlips, {
    filters: createMapFilters({
      roads: false,
      landmarks: false,
      threats: false,
      evidence: false,
      airfields: false,
      routes: false,
    }),
    inPursuit: true,
  });
  assert.deepEqual(
    pursuitFiltered.map((b) => b.kind),
    ['hoverPolice', 'hoverDirectorate', 'ringGold', 'job'],
  );
}

// 5. Legend rows stay strictly in sync with effective filters and always show core markers
{
  const minimal = resolveLegendItems({
    filters: createMapFilters({
      roads: false,
      landmarks: false,
      threats: false,
      evidence: false,
      airfields: false,
      routes: false,
    }),
  });
  assert.deepEqual(minimal.map((i) => i.id), ['player', 'objective', 'waypoint']);

  const pursuitLegend = resolveLegendItems({
    filters: createMapFilters({ threats: false, routes: false, landmarks: false }),
    inPursuit: true,
  });
  const ids = pursuitLegend.map((i) => i.id);
  assert.ok(ids.includes('player') && ids.includes('objective') && ids.includes('waypoint'));
  assert.ok(ids.includes('police') && ids.includes('anpr') && ids.includes('route'));
  assert.ok(!ids.includes('garage'), 'Hidden landmarks must not appear in legend');
  assert.equal(pursuitLegend.find((i) => i.id === 'police')?.locked, true);
}

console.log('verifyMapFilters: all checks passed');
