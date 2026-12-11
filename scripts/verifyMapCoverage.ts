/**
 * Map QA: road completeness, connectivity and building coverage.
 * Run with: npx tsx scripts/verifyMapCoverage.ts
 */
import assert from 'node:assert/strict';
import {
  distPointToSegmentSqXZ,
  droppedProceduralSegments,
  generateProceduralBuildings,
  generateProceduralRoadNetwork,
} from '../src/game/proceduralCity';
import { getRoadSurfaceAt } from '../src/game/worldData';

// 1. No procedural road may be silently dropped, for any supported seed.
const baseline = generateProceduralRoadNetwork(2063).length;
for (let seed = 1; seed <= 300; seed++) {
  const roads = generateProceduralRoadNetwork(seed);
  assert.equal(droppedProceduralSegments.length, 0, `seed ${seed}: dropped ${JSON.stringify(droppedProceduralSegments)}`);
  assert.equal(roads.length, baseline, `seed ${seed}: expected ${baseline} segments, got ${roads.length}`);
}
console.log(`[OK] 300 seeds generate all ${baseline} road segments with none dropped`);

// 2. The procedural network must form one connected graph (no isolated road islands).
const roads = generateProceduralRoadNetwork(2063);
const parent = roads.map((_, i) => i);
const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
const touches = (a: (typeof roads)[number], b: (typeof roads)[number]): boolean => {
  const reach = Math.max(a.halfWidth, b.halfWidth);
  for (let s = 0; s <= 40; s++) {
    const u = s / 40;
    const px = a.x1 + (a.x2 - a.x1) * u;
    const pz = a.z1 + (a.z2 - a.z1) * u;
    if (distPointToSegmentSqXZ(px, pz, b.x1, b.z1, b.x2, b.z2) <= reach * reach) return true;
  }
  return false;
};
for (let i = 0; i < roads.length; i++) {
  for (let j = i + 1; j < roads.length; j++) {
    if (find(i) !== find(j) && touches(roads[i], roads[j])) parent[find(i)] = find(j);
  }
}
const components = new Set(roads.map((_, i) => find(i)));
assert.equal(components.size, 1, `procedural road network has ${components.size} disconnected islands`);
console.log('[OK] procedural road network is a single connected graph');

// 3. Building coverage: every district must receive buildings (no starved zones).
const isTarmacAt = (x: number, z: number) => getRoadSurfaceAt(x, z) === 'tarmac';
const buildings = generateProceduralBuildings(2063, isTarmacAt, [], []);
const perZone: Record<string, number> = {};
for (const b of buildings) {
  const zone = b.id.split('_')[2];
  perZone[zone] = (perZone[zone] ?? 0) + 1;
}
const MIN_PER_ZONE: Record<string, number> = {
  innerInfill: 40,
  westMetro: 30,
  eastCapital: 25,
  southUrban: 30,
  westNorth: 20,
  northTown: 20,
};
for (const [zone, min] of Object.entries(MIN_PER_ZONE)) {
  assert.ok((perZone[zone] ?? 0) >= min, `zone ${zone} has ${perZone[zone] ?? 0} buildings, expected at least ${min}`);
}
console.log('[OK] every district is populated', perZone);

// 4. Report (not fail): 40 m map cells that are far from any road, to guide dead-spot fixes.
let empty = 0;
let total = 0;
for (let x = -640; x <= 640; x += 40) {
  for (let z = -880; z <= 780; z += 40) {
    total++;
    const nearRoad = isTarmacAt(x, z) || roads.some((r) => distPointToSegmentSqXZ(x, z, r.x1, r.z1, r.x2, r.z2) < 60 * 60);
    if (!nearRoad) empty++;
  }
}
console.log(`[INFO] ${empty}/${total} map cells (${((100 * empty) / total).toFixed(1)}%) have no road within 60 m`);
console.log('MAP COVERAGE CHECKS PASSED.');
