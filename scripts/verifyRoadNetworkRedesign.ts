import assert from 'node:assert/strict';
import * as THREE from 'three';
import { getRoadSurfaceAt } from '../src/game/worldData';
import { BILLBOARD_POSITIONS } from '../src/game/malawiLandmarksAndLife';
import { buildRealisticMalawiMountainHorizon } from '../src/game/realisticMountains';
import {
  addMalawiMountainRoadTunnels,
  getMountainTunnels,
  getTunnelRespawnPose,
  getTunnelSurfaceGrip,
  isPointInsideAnyTunnel,
  resolveTunnelWallSlide,
  sampleTunnelAt,
} from '../src/game/mountainTunnels';
import { addHighwayInterchangeExpansion } from '../src/game/highwayInterchangeExpansion';
import { addAfricanVegetationAndMountainForest } from '../src/game/africanVegetation';
import {
  MOUNTAIN_POLYLINES,
  getMountainTerrainHeight,
  isInLakeMalawiBasin,
  isOnMountainRoad,
} from '../src/game/mountainRoads';
import { resolveCircleStaticColliders, type StaticCollider } from '../src/game/collisionPhysics';

// 1. All 5 dynamic billboards sit strictly off tarmac
for (const bp of BILLBOARD_POSITIONS) {
  const surf = getRoadSurfaceAt(bp.x, bp.z);
  assert.equal(
    surf,
    'gravel',
    `Dynamic billboard at (${bp.x}, ${bp.z}) must sit on off-road gravel, not ${surf}`,
  );
}

// 2. Realistic horizon mountain ranges contain zero ConeGeometry pyramids and have vertex colors & smooth normals
const horizon = buildRealisticMalawiMountainHorizon();
assert.ok(horizon.children.length >= 3, 'Expected near range, far range, and forested foothill canopy belt');
let foundHorizonForest = false;
horizon.traverse((obj) => {
  if (obj instanceof THREE.Mesh) {
    assert.ok(!(obj.geometry instanceof THREE.ConeGeometry), 'Mountains must not use ConeGeometry pyramids');
    if (obj.name === 'malawi-horizon-mountain-forest') {
      assert.ok(obj instanceof THREE.InstancedMesh && obj.count > 100, 'Expected instanced horizon forest belt');
      foundHorizonForest = true;
    } else {
      assert.ok(obj.geometry.attributes.color, `Mountain mesh ${obj.name} must have vertex colors`);
      assert.ok(obj.geometry.attributes.normal, `Mountain mesh ${obj.name} must have smooth normals`);
    }
  }
});
assert.ok(foundHorizonForest, 'Expected malawi-horizon-mountain-forest belt on horizon massif');

// 3. Mountain road tunnels: authoritative geometry, spline density, lighting, sampling, wall-slide & respawn
const tunnelColliders: StaticCollider[] = [];
const tunnelGroup = new THREE.Group();
const tunnels = addMalawiMountainRoadTunnels(tunnelGroup, tunnelColliders);
assert.equal(tunnels.length, 4, 'Expected 4 drive-through mountain road tunnels');

const authTunnels = getMountainTunnels();
assert.equal(authTunnels.length, 4, 'Expected 4 authoritative MountainTunnel entries');

let hasMouthOnly = false;
let hasSparseFixtures = false;

for (const t of authTunnels) {
  assert.ok(t.lengthM >= 40 && t.lengthM <= 180, `${t.code} length ${t.lengthM.toFixed(1)}m must be in [40, 180]m`);
  assert.ok(t.totalBendDeg <= 20, `${t.code} bend ${t.totalBendDeg.toFixed(1)} deg must be <= 20 deg`);
  assert.ok(t.clearanceHeightM >= 4.5, `${t.code} clearance must be >= 4.5m`);
  assert.ok(t.driveableHalfWidthM * 2 >= 7.5, `${t.code} driveable width must be >= 7.5m`);
  assert.ok(t.centerline.length >= 16, `${t.code} centerline must be densely sampled`);

  // Sample spacing ~2–4 m (allow minor rounding tolerance up to 4.5 m)
  for (let i = 0; i < t.centerline.length - 1; i++) {
    const a = t.centerline[i];
    const b = t.centerline[i + 1];
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    assert.ok(d <= 4.5, `${t.code} spline step ${d.toFixed(2)}m must stay <= 4.5m`);
  }

  if (t.lighting === 'mouth-only') {
    hasMouthOnly = true;
    assert.equal(t.fixturePositions.length, 0, `${t.code} mouth-only tunnel should have 0 ceiling fixtures`);
  } else {
    hasSparseFixtures = true;
    assert.ok(
      t.fixturePositions.length >= 3 && t.fixturePositions.length <= 7,
      `${t.code} sparse-fixture count ${t.fixturePositions.length} must be in [3, 7]`,
    );
  }

  // Entry, midpoint, and exit centerlines must have zero static collider obstructions
  const midIdx = Math.floor(t.centerline.length * 0.5);
  const mid = t.centerline[midIdx];
  for (const [label, pt] of [
    ['entry', t.centerline[0]],
    ['midpoint', mid],
    ['exit', t.centerline[t.centerline.length - 1]],
  ] as const) {
    const hit = resolveCircleStaticColliders(pt.x, pt.z, 1.5, tunnelColliders, pt.y + 0.5, pt.y + 2.2);
    assert.equal(hit.hit, false, `${t.code} ${label} carriageway must have zero collider obstruction`);
  }

  // sampleTunnelAt inside check, overhead fly-safe check, and approach zone check
  const midSample = sampleTunnelAt(mid.x, mid.y + 0.5, mid.z);
  assert.equal(midSample.inTunnel, true, `${t.code} midpoint must report inTunnel === true`);
  assert.equal(midSample.tunnel?.id, t.id);
  assert.equal(isPointInsideAnyTunnel(mid.x, mid.z), true);
  assert.equal(
    getTunnelSurfaceGrip(midSample),
    t.wet ? 0.85 : 0.95,
    `${t.code} grip mismatch`,
  );

  const overheadSample = sampleTunnelAt(mid.x, mid.y + t.clearanceHeightM + 18, mid.z);
  assert.equal(overheadSample.inTunnel, false, `${t.code} overhead aircraft must NOT report inTunnel`);

  const appX = t.portalA.x + t.portalA.nx * 12;
  const appZ = t.portalA.z + t.portalA.nz * 12;
  const appSample = sampleTunnelAt(appX, t.portalA.y + 0.5, appZ);
  assert.equal(appSample.inTunnel, false, `${t.code} outside approach must not report inTunnel`);
  assert.equal(appSample.inApproach, true, `${t.code} 12m outside portal A must report inApproach`);

  // Wall-slide clamping & low-bounce verification
  const rx = midSample.right.x;
  const rz = midSample.right.z;
  const pushDist = t.driveableHalfWidthM + 0.8;
  const hitWall = resolveTunnelWallSlide(
    mid.x + rx * pushDist,
    mid.y + 0.5,
    mid.z + rz * pushDist,
    rx * 18 + midSample.tangent.x * 20,
    rz * 18 + midSample.tangent.z * 20,
    1.1,
  );
  assert.equal(hitWall.hit, true, `${t.code} wall push must trigger spline-aligned slide`);
  const clampedSample = sampleTunnelAt(hitWall.x, mid.y + 0.5, hitWall.z);
  assert.ok(
    Math.abs(clampedSample.lateralOffsetM) <= t.driveableHalfWidthM - 1.05,
    `${t.code} wall slide must clamp car cleanly inside corridor`,
  );
  const outNormalSpeed = hitWall.vx * hitWall.nx + hitWall.vz * hitWall.nz;
  assert.ok(outNormalSpeed <= 2.5, `${t.code} bounce velocity ${outNormalSpeed.toFixed(2)} m/s must stay damped`);

  // Respawn pose faces cleanly toward exit direction on centerline
  const respawnNearB = getTunnelRespawnPose(t, t.lengthM * 0.72);
  const fwdX = -Math.sin(respawnNearB.headingRad);
  const fwdZ = -Math.cos(respawnNearB.headingRad);
  const dotB = fwdX * t.portalB.nx + fwdZ * t.portalB.nz;
  assert.ok(dotB > 0.7, `${t.code} respawn near exit B must face portal B`);
}

assert.ok(hasMouthOnly && hasSparseFixtures, 'Expected mix of mouth-only and sparse-fixture lighting models');
tunnelGroup.userData.dispose?.();

// 4. Highway interchange expansion: cloverleaf, diamond ramps & gantries with off-road posts
const highwayColliders: StaticCollider[] = [];
const stats = addHighwayInterchangeExpansion(new THREE.Group(), new THREE.MeshBasicMaterial(), highwayColliders);
assert.equal(stats.cloverleafRamps, 4, 'Expected 4 cloverleaf loop ramps');
assert.equal(stats.diamondRamps, 4, 'Expected 4 diamond slip ramps');
assert.equal(stats.gantries, 3, 'Expected 3 overhead highway gantries');
for (const c of highwayColliders) {
  const px = (c.minX + c.maxX) * 0.5;
  const pz = (c.minZ + c.maxZ) * 0.5;
  assert.equal(
    getRoadSurfaceAt(px, pz),
    'gravel',
    `Highway gantry post at (${px.toFixed(1)}, ${pz.toFixed(1)}) must sit strictly off tarmac`,
  );
}

// 5. Mountain pass centerline terrain flatness (no terrain protruding through road surface)
for (const poly of MOUNTAIN_POLYLINES) {
  for (let i = 1; i < poly.points.length - 1; i++) {
    const pt = poly.points[i];
    const th = getMountainTerrainHeight(pt.x, pt.z);
    assert.ok(
      Math.abs(th - pt.y) <= 1.25,
      `Terrain deviates by ${(th - pt.y).toFixed(2)}m at ${poly.id} (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)})`,
    );
  }
}

// 6. African tree cover & highland vegetation: all 8 species present, low draw calls, zero road/tunnel/water encroachment
const vegParent = new THREE.Group();
const veg = addAfricanVegetationAndMountainForest(vegParent, [], 206380);
assert.ok(veg.stats.acaciaCount > 20, `Expected African acacias, got ${veg.stats.acaciaCount}`);
assert.ok(veg.stats.miomboCount > 20, `Expected Malawian miombo trees, got ${veg.stats.miomboCount}`);
assert.ok(veg.stats.cedarCount > 15, `Expected Mulanje cedars, got ${veg.stats.cedarCount}`);
assert.ok(veg.stats.baobabCount >= 5, `Expected iconic baobabs, got ${veg.stats.baobabCount}`);
assert.ok(veg.stats.palmCount > 5, `Expected Lake Malawi coastal palms, got ${veg.stats.palmCount}`);
assert.ok(veg.stats.shrubCount > 50, `Expected highland shrubs, got ${veg.stats.shrubCount}`);
assert.ok(veg.stats.grassCount > 100, `Expected savanna elephant grass, got ${veg.stats.grassCount}`);
assert.ok(veg.stats.aloeCount > 10, `Expected highland rock aloes, got ${veg.stats.aloeCount}`);
assert.ok(veg.stats.drawCalls <= 15, `Expected <= 15 vegetation draw calls, got ${veg.stats.drawCalls}`);
for (const p of veg.placements) {
  assert.equal(getRoadSurfaceAt(p.x, p.z), 'gravel', `Vegetation (${p.kind}) must sit off tarmac at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  assert.equal(isOnMountainRoad(p.x, p.z, 7.6), false, `Vegetation (${p.kind}) must stay off mountain pass at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  assert.equal(isPointInsideAnyTunnel(p.x, p.z, 12), false, `Vegetation (${p.kind}) must stay clear of tunnels at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
  assert.equal(isInLakeMalawiBasin(p.x, p.z), false, `Vegetation (${p.kind}) must stay out of Lake Malawi water`);
}

console.log(
  `verifyRoadNetworkRedesign: ALL CHECKS PASSED (${tunnels.length} tunnels: ${authTunnels.map((t) => `${t.code}=${Math.round(t.lengthM)}m/${t.totalBendDeg.toFixed(1)}deg/${t.lighting}`).join(', ')}; ${stats.cloverleafRamps} cloverleaf + ${stats.diamondRamps} diamond ramps, ${stats.gantries} gantries, ${BILLBOARD_POSITIONS.length} off-road billboards, ${veg.stats.totalInstances} African flora instances in ${veg.stats.drawCalls} draw calls, 0 pyramid mountains).`,
);
