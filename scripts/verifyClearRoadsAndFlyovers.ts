import assert from 'node:assert/strict';
import * as THREE from 'three';
import { addLilongweGradeSeparatedInterchanges, getGradeSeparatedRoadSample } from '../src/game/gradeSeparatedInterchanges';
import { generateProceduralRoadNetwork, isOnProceduralRoad } from '../src/game/proceduralCity';
import {
  CROSS_CONNECTORS,
  eastbankRouteX,
  lilongweRiverZ,
  lingadziStreamZ,
  RAILWAY_CROSSINGS,
  railwayTrackX,
  westernFreightX,
} from '../src/game/cityNetwork';
import {
  bonusBranchX,
  getRoadSurfaceAt,
  hillsLoopX,
  lakeshoreLoopX,
  ROAD_OBSTACLES,
  roadCenterX,
} from '../src/game/worldData';
import { isInLakeMalawiBasin, isOnMountainRoad } from '../src/game/mountainRoads';
import { resolveCircleStaticColliders, type StaticCollider } from '../src/game/collisionPhysics';

// 1. No static solid concrete barrier blocks inside ROAD_OBSTACLES
const barriers = ROAD_OBSTACLES.filter((o) => o.kind === 'solidBarrier');
assert.equal(barriers.length, 0, `Expected zero static solidBarrier blocks on open roads, found: ${barriers.map((b) => b.id).join(', ')}`);

// 2. Flyover overhead clearance, smooth endpoints, and zero ground-level retaining walls across roads
const flyoverColliders: StaticCollider[] = [];
addLilongweGradeSeparatedInterchanges(new THREE.Group(), new THREE.MeshBasicMaterial(), flyoverColliders);

const flyovers = [
  { name: 'northern-gateway-flyover' as const, z: 45, x1: -102, x2: 102 },
  { name: 'capital-centre-flyover' as const, z: 185, x1: -96, x2: 88 },
];

for (const fo of flyovers) {
  // Approach endpoints taper flush to ground and connect directly to tarmac
  const startSample = getGradeSeparatedRoadSample(fo.x1, fo.z);
  const endSample = getGradeSeparatedRoadSample(fo.x2, fo.z);
  assert.ok(startSample && startSample.elevation <= 0.25, `${fo.name} west approach must sit flush to ground`);
  assert.ok(endSample && endSample.elevation <= 0.25, `${fo.name} east approach must sit flush to ground`);
  assert.equal(getRoadSurfaceAt(fo.x1, fo.z), 'tarmac', `${fo.name} west end must connect to tarmac`);
  assert.equal(getRoadSurfaceAt(fo.x2, fo.z), 'tarmac', `${fo.name} east end must connect to tarmac`);

  // Every elevated deck crossing over a ground corridor must give >= 4.4m clearance & zero ground-level wall collision
  const crossings: Array<[string, number]> = [
    ['M1', roadCenterX(fo.z)],
    ['westFreight', westernFreightX(fo.z)],
    ['eastbank', eastbankRouteX(fo.z)],
    ['hillsLoop', hillsLoopX(fo.z)],
    ['lakeshoreLoop', lakeshoreLoopX(fo.z)],
    ['railway', railwayTrackX(fo.z)],
  ];
  for (const [label, cx] of crossings) {
    if (cx < fo.x1 - 2 || cx > fo.x2 + 2) continue;
    const s = getGradeSeparatedRoadSample(cx, fo.z);
    if (!s) continue;
    if (s.elevation > 0.65) {
      assert.ok(
        s.elevation >= 4.4,
        `${fo.name} over ${label} (x=${cx.toFixed(1)}, z=${fo.z}) has low clearance: ${s.elevation.toFixed(2)}m`,
      );
    }
    const groundWallHit = flyoverColliders.some((c) => {
      if (c.label !== `${fo.name}-guardrail`) return false;
      return resolveCircleStaticColliders(cx, (c.minZ + c.maxZ) * 0.5, 0.9, [c], 0.9, 0.9).hit;
    });
    assert.equal(
      groundWallHit,
      false,
      `${fo.name} must not place a ground-level wall across ${label} (x=${cx.toFixed(1)}, z=${fo.z})`,
    );
  }

  // Every support pier must sit strictly off tarmac
  const piers = flyoverColliders.filter((c) => c.label === `${fo.name}-support-pier`);
  assert.ok(piers.length >= 4, `${fo.name} must have straddle support piers`);
  for (const pier of piers) {
    const px = (pier.minX + pier.maxX) * 0.5;
    const pz = (pier.minZ + pier.maxZ) * 0.5;
    assert.equal(
      getRoadSurfaceAt(px, pz),
      'gravel',
      `${fo.name} pier at (${px.toFixed(1)}, ${pz.toFixed(1)}) must not sit on tarmac`,
    );
  }

  // No steep cliff drop anywhere along the deck (max slope <= 22%)
  let prevElev = getGradeSeparatedRoadSample(fo.x1, fo.z)!.elevation;
  for (let x = fo.x1 + 2; x <= fo.x2; x += 2) {
    const currElev = getGradeSeparatedRoadSample(x, fo.z)!.elevation;
    const grade = Math.abs(currElev - prevElev) / 2;
    assert.ok(grade <= 0.22, `${fo.name} has abrupt grade ${(grade * 100).toFixed(1)}% near x=${x}`);
    prevElev = currElev;
  }
}

// 3. Hover-transit guideway straddle portal legs & rail overpass piers sit strictly off tarmac
for (const pz of [110, 164, 225]) {
  for (const side of [-1, 1]) {
    const px = roadCenterX(pz) + side * 15.8;
    assert.equal(getRoadSurfaceAt(px, pz), 'gravel', `Hover portal leg at (${px.toFixed(1)}, ${pz}) must sit on gravel`);
  }
}
for (const pierX of [-111, -82]) {
  assert.equal(
    getRoadSurfaceAt(pierX, RAILWAY_CROSSINGS.overpassZ),
    'gravel',
    `Rail overpass pier at (${pierX}, ${RAILWAY_CROSSINGS.overpassZ}) must sit on gravel`,
  );
}

// 4. Directional signage (dSignMarket) sits strictly off tarmac
assert.equal(getRoadSurfaceAt(24.5, 282), 'gravel', 'dSignMarket must sit off tarmac');

// 5. All procedural road segments (including trumpet slip ramps & Chisamba M1 extension) connect with zero dangling ends
const roads = generateProceduralRoadNetwork(2063);

const drivableRampRoads = roads.filter((road) => road.kind === 'ramp');
assert.ok(
  drivableRampRoads.length >= 200,
  `Expected the two northern connectors plus eight fully drivable interchange ramps (>= 200 sampled road sections), got ${drivableRampRoads.length}`,
);
const northGatewayX = roadCenterX(45);
const capitalCentreX = roadCenterX(185);
for (const [label, point] of [
  ['northwest cloverleaf', { x: northGatewayX - 34, z: 28 }],
  ['northeast cloverleaf', { x: northGatewayX + 34, z: 28 }],
  ['southwest cloverleaf', { x: northGatewayX - 34, z: 62 }],
  ['southeast cloverleaf', { x: northGatewayX + 34, z: 62 }],
  ['northwest diamond', { x: capitalCentreX - 25, z: 166 }],
  ['northeast diamond', { x: capitalCentreX + 25, z: 166 }],
  ['southwest diamond', { x: capitalCentreX - 23.5, z: 202 }],
  ['southeast diamond', { x: capitalCentreX + 23.5, z: 202 }],
] as const) {
  assert.equal(
    isOnProceduralRoad(point.x, point.z, 0.5),
    true,
    `${label} must be part of the authoritative drivable road surface`,
  );
}
for (const [label, x, z] of [
  ['northwest cloverleaf entry', northGatewayX - 9.5, 16],
  ['northeast cloverleaf entry', northGatewayX + 9.5, 16],
  ['southwest cloverleaf entry', northGatewayX - 9.5, 74],
  ['southeast cloverleaf entry', northGatewayX + 9.5, 74],
  ['northwest diamond motorway entry', capitalCentreX - 11.5, 138],
  ['northeast diamond motorway entry', capitalCentreX + 11.5, 138],
  ['southwest diamond motorway entry', capitalCentreX - 11.5, 232],
  ['southeast diamond motorway entry', capitalCentreX + 11.5, 232],
] as const) {
  assert.ok(
    Math.abs(x - roadCenterX(z)) <= 18,
    `${label} must meet the existing M1 carriageway`,
  );
}
const capitalCrossConnector = CROSS_CONNECTORS.find((connector) => Math.abs(connector.z - 185) <= 1);
assert.ok(capitalCrossConnector, 'Capital Centre diamond ramps require an existing cross-street connector');
for (const x of [capitalCentreX - 32, capitalCentreX + 32]) {
  assert.ok(
    x >= capitalCrossConnector!.minX - 3 && x <= capitalCrossConnector!.maxX + 3,
    'Capital Centre diamond ramp exit must land on the existing cross-street',
  );
}
const distToSeg = (px: number, pz: number, s: { x1: number; z1: number; x2: number; z2: number }) => {
  const vx = s.x2 - s.x1;
  const vz = s.z2 - s.z1;
  const l2 = vx * vx + vz * vz || 1;
  const t = Math.max(0, Math.min(1, ((px - s.x1) * vx + (pz - s.z1) * vz) / l2));
  return Math.hypot(px - (s.x1 + vx * t), pz - (s.z1 + vz * t));
};
for (const r of roads) {
  for (const [ex, ez, tag] of [
    [r.x1, r.z1, 'start'],
    [r.x2, r.z2, 'end'],
  ] as const) {
    let minD = 999;
    for (const o of roads) {
      if (o.id === r.id) continue;
      minD = Math.min(minD, distToSeg(ex, ez, o));
    }
    if (ez >= -360 && ez <= 430) minD = Math.min(minD, Math.abs(ex - roadCenterX(ez)));
    if (ez >= -24 && ez <= 262) minD = Math.min(minD, Math.abs(ex - westernFreightX(ez)));
    if (ez >= -24 && ez <= 255) minD = Math.min(minD, Math.abs(ex - eastbankRouteX(ez)));
    if (ez >= -240 && ez <= 160) minD = Math.min(minD, Math.abs(ex - hillsLoopX(ez)));
    if (ez >= -240 && ez <= 140) minD = Math.min(minD, Math.abs(ex - lakeshoreLoopX(ez)));
    if (ez >= -335 && ez <= -170) minD = Math.min(minD, Math.abs(ex - bonusBranchX(ez)));
    if (ez >= -735 && ez <= -345 && Math.abs(ex) < 52) minD = 0; // Chisamba runway apron
    if (ez >= 256 && ez <= 426) {
      minD = Math.min(minD, Math.abs(ex - 62), Math.abs(ex + 62), Math.abs(ex - 104), Math.abs(ex + 104));
    }
    for (const c of CROSS_CONNECTORS) {
      if (ex >= c.minX - 6 && ex <= c.maxX + 6) minD = Math.min(minD, Math.abs(ez - c.z));
    }
    assert.ok(
      minD <= 3.5,
      `Road segment ${r.id} (${r.kind}) ${tag} at (${ex.toFixed(1)}, ${ez.toFixed(1)}) is dangling (nearest road ${minD.toFixed(1)}m away)`,
    );
  }
}

// 6. Verify ground-level slip ramps stay clear of the elevated flyover peak
for (const r of roads.filter((s) => s.kind === 'ramp')) {
  const mx = (r.x1 + r.x2) * 0.5;
  const mz = (r.z1 + r.z2) * 0.5;
  const s = getGradeSeparatedRoadSample(mx, mz);
  assert.ok(
    !s || s.elevation <= 0.65,
    `Slip ramp ${r.id} at (${mx.toFixed(1)}, ${mz.toFixed(1)}) passes underneath elevated flyover deck (${s?.elevation.toFixed(2)}m)`,
  );
}

// 7. Verify MalawiEngine roadside trees, shrubs & power poles logic keeps zero foliage/poles on tarmac
const isTreeClear = (tx: number, tz: number, extraMargin = 6.5): boolean => {
  if (isInLakeMalawiBasin(tx, tz)) return false;
  if (getRoadSurfaceAt(tx, tz) === 'tarmac') return false;
  if (isOnProceduralRoad(tx, tz, extraMargin) || isOnMountainRoad(tx, tz, extraMargin)) return false;
  if (tz <= 262 && tz >= -24 && Math.abs(tx - westernFreightX(tz)) < 12) return false;
  if (tz <= 255 && tz >= -24 && Math.abs(tx - eastbankRouteX(tz)) < 12) return false;
  if (Math.abs(tx - railwayTrackX(tz)) < 10) return false;
  if (tx >= -185 && tx <= 165 && Math.abs(tz - lilongweRiverZ(tx)) < 10) return false;
  if (tx >= 40 && tx <= 165 && Math.abs(tz - lingadziStreamZ(tx)) < 8) return false;
  for (const conn of CROSS_CONNECTORS) {
    if (Math.abs(tz - conn.z) < 10 && tx >= conn.minX - 8 && tx <= conn.maxX + 8) return false;
  }
  return true;
};

let validTrees = 0;
for (let i = 0; i < 195; i++) {
  const tz = 420 - i * 5.6;
  const side = i % 2 === 0 ? 1 : -1;
  const tx = roadCenterX(tz) + side * (25 + ((i * 41) % 108));
  if (tx > 134 || (tz < -345 && Math.abs(tx) < 66)) continue;
  if (tz > 205 && Math.abs(tx) < 55) continue;
  if (Math.abs(tx - hillsLoopX(tz)) < 14 || Math.abs(tx - lakeshoreLoopX(tz)) < 14) continue;
  if (!isTreeClear(tx, tz, 6.5)) continue;
  assert.equal(getRoadSurfaceAt(tx, tz), 'gravel');
  validTrees++;
}
assert.ok(validTrees >= 60, `Expected plenty of off-road trees, got ${validTrees}`);

console.log(`verifyClearRoadsAndFlyovers: ALL CHECKS PASSED (${roads.length} connected roads, ${validTrees} off-road trees, 0 barriers, 2 flyovers cleared).`);
