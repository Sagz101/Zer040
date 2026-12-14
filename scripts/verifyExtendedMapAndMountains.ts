import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as THREE from 'three';
import { MapFleetModal } from '../src/components/MapFleetModal';
import { buildLilongwe2063City } from '../src/game/cityBuilder';
import { StaticCollider } from '../src/game/collisionPhysics';
import {
  MOUNTAIN_PEAKS,
  MOUNTAIN_POLYLINES,
  getMountainRoadSurfaceAt,
  isInLakeMalawiBasin,
  isOnMountainRoad,
  lakeMalawiEastShoreX,
  sampleMountainRoadAt,
} from '../src/game/mountainRoads';
import {
  generateProceduralBuildings,
  getActiveProceduralRoads,
  getActiveProceduralSeed,
} from '../src/game/proceduralCity';
import type { ProceduralTextureSet } from '../src/game/textures';
import {
  WORLD_BOUNDS,
  getDrivableSurfaceDetail,
  getRoadSurfaceAt,
  getZoneInfo,
  groundHeightAt,
  isInLakeMalawiWater,
} from '../src/game/worldData';

function createStubTextures(): ProceduralTextureSet {
  const dummy = new THREE.DataTexture(new Uint8Array([200, 200, 200, 255]), 1, 1);
  dummy.needsUpdate = true;
  const tex = dummy as unknown as THREE.CanvasTexture;
  return {
    asphalt: tex,
    asphaltBump: tex,
    marketRoad: tex,
    gravel: tex,
    runway: tex,
    runwayChisamba: tex,
    runwayLakeshore: tex,
    runwayHighland: tex,
    blastPad: tex,
    apronConcrete: tex,
    airfieldSign: tex,
    terrain: tex,
    contactShadow: tex,
    helipadMain: tex,
    helipadElz: tex,
    platePlayer: tex,
    platePolice: tex,
    plate040MG001: tex,
    plate040MG002: tex,
    plate040MG003: tex,
    policeSideLivery: tex,
    policeCanopy990: tex,
    directorateSideLivery: tex,
    directorate040Badge: tex,
    sign50: tex,
    sign60: tex,
    sign80: tex,
    dirSignMarket: tex,
    dirSignHillside: tex,
    dirSignBonusBranch: tex,
    dirSignAirstrip: tex,
    dirSignRunway: tex,
    buildingFacade: tex,
    teaField: tex,
    corrugatedRoof: tex,
    corrugatedBump: tex,
    plasterWall: tex,
    plasterBump: tex,
    pavementConcrete: tex,
    redEarthShoulder: tex,
    loadingBayMarking: tex,
    roadRoughness: tex,
    vehicleRoughness: tex,
    corrugatedRoughness: tex,
    shopSigns: [tex, tex, tex, tex],
    tripleBoulevard: tex,
    motorwayAsphalt: tex,
    railBallast: tex,
    gantryCapital: tex,
    gantryWestRail: tex,
    gantryEastbank: tex,
    gantryChisamba: tex,
    evCanopySign: tex,
    tireTreadBump: tex,
    brakeRotorBump: tex,
    headlightOptic: tex,
    brickFacade: tex,
    brickBump: tex,
    glassCurtainFacade: tex,
    glassCurtainRoughness: tex,
  };
}

// 1. World bounds extended well beyond old 1320 x 1700 footprint
const spanX = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
const spanZ = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
assert.ok(spanX >= 2200, `Expected extended X span >= 2200m, got ${spanX}`);
assert.ok(spanZ >= 2400, `Expected extended Z span >= 2400m, got ${spanZ}`);

// 2. All 16 mountain highways and connector links stay inside world bounds, climb smoothly (<= 16% grade),
//    match groundHeightAt cleanly without vertical steps/gaps, and avoid Lake Malawi water.
assert.equal(MOUNTAIN_POLYLINES.length, 16);
let maxObservedPassY = 0;
for (const route of MOUNTAIN_POLYLINES) {
  for (let i = 0; i < route.points.length; i++) {
    const pt = route.points[i];
    assert.ok(
      pt.x >= WORLD_BOUNDS.minX && pt.x <= WORLD_BOUNDS.maxX && pt.z >= WORLD_BOUNDS.minZ && pt.z <= WORLD_BOUNDS.maxZ,
      `Mountain point (${pt.x}, ${pt.z}) on ${route.id} fell outside WORLD_BOUNDS`,
    );
    assert.ok(
      !isInLakeMalawiBasin(pt.x, pt.z) && !isInLakeMalawiWater(pt.x, pt.z),
      `Mountain route ${route.id} clipped Lake Malawi water at (${pt.x}, ${pt.z})`,
    );
    const groundY = groundHeightAt(pt.x, pt.z);
    assert.ok(
      Math.abs(groundY - pt.y) < 0.75,
      `Mountain route ${route.id} elevation mismatch at (${pt.x.toFixed(1)}, ${pt.z.toFixed(1)}): road=${pt.y.toFixed(2)}, terrain=${groundY.toFixed(2)}`,
    );
    if (pt.y > maxObservedPassY) maxObservedPassY = pt.y;

    if (i > 0) {
      const prev = route.points[i - 1];
      const horizDist = Math.hypot(pt.x - prev.x, pt.z - prev.z);
      if (horizDist > 0.5) {
        const grade = Math.abs(pt.y - prev.y) / horizDist;
        assert.ok(
          grade <= 0.16,
          `Mountain route ${route.id} segment ${i} too steep (${(grade * 100).toFixed(1)}% > 16%)`,
        );
      }
    }
  }
}
assert.ok(maxObservedPassY >= 60, `Expected high mountain passes >= 60m, got ${maxObservedPassY}`);

// 3. Verify surface classification, Lake Malawi coastal headland & peaks
assert.equal(getRoadSurfaceAt(-1020, -205), 'tarmac');
assert.equal(getDrivableSurfaceDetail(-1020, -205), 'tarmac');
assert.equal(getRoadSurfaceAt(-520, 1010), 'gravel');
assert.equal(getMountainRoadSurfaceAt(-520, 1010), 'mountainGravel');
assert.equal(getDrivableSurfaceDetail(-520, 1010), 'mountainGravel');
assert.equal(getRoadSurfaceAt(895, -395), 'tarmac');
assert.equal(isInLakeMalawiWater(400, -250), true);
assert.equal(isInLakeMalawiWater(895, -395), false);
assert.ok(lakeMalawiEastShoreX(-395) < 760, 'Lake Malawi eastern bay must end west of Cape Maclear Coastal Highway');

// Mountain peaks exceed 80m & zones report mountain regions accurately
assert.ok(MOUNTAIN_PEAKS.length >= 10);
for (const pk of MOUNTAIN_PEAKS) {
  assert.ok(groundHeightAt(pk.x, pk.z) >= 75, `Peak ${pk.label} should elevate >= 75m`);
}
assert.ok(getZoneInfo(-1020, -205).nameEn.includes('Dedza'));
assert.ok(getZoneInfo(-520, 1010).nameEn.includes('Mulanje'));
assert.ok(getZoneInfo(-550, -1145).nameEn.includes('Chikangawa'));
assert.ok(getZoneInfo(895, -395).nameEn.includes('Cape Maclear'));

// 4. Procedural city roads connect cleanly to mountain entry points & zero procedural buildings block mountain roads
const procRoads = getActiveProceduralRoads();
const hasWestLink = procRoads.some((r) => r.x1 === -585 && r.x2 === -585);
assert.ok(hasWestLink, 'Expected procedural West Foothills ring road connecting to Dedza/Mulanje');

const colliders: StaticCollider[] = [];
const buildings = generateProceduralBuildings(
  getActiveProceduralSeed(),
  (x, z) => getRoadSurfaceAt(x, z) === 'tarmac',
  colliders,
  [],
);
for (const b of buildings) {
  assert.equal(
    isOnMountainRoad(b.x, b.z, 3.5),
    false,
    `Procedural building ${b.id} overlapped mountain road at (${b.x}, ${b.z})`,
  );
}

// 5. Full 3D city build includes mountain scenery and disposes cleanly; no collider sits inside mountain pass carriageways
const cityColliders: StaticCollider[] = [];
const city = buildLilongwe2063City(createStubTextures(), cityColliders);
const mountainGroup = city.infrastructureGroup.getObjectByName('lilongwe-mountain-roads-scenery');
assert.ok(mountainGroup, 'Expected lilongwe-mountain-roads-scenery group inside infrastructureGroup');
assert.ok((mountainGroup?.children.length ?? 0) >= 7, 'Expected 3D mountain road ribbons & instanced scenery');

for (const c of cityColliders) {
  const cx = (c.minX + c.maxX) * 0.5;
  const cz = (c.minZ + c.maxZ) * 0.5;
  const sample = sampleMountainRoadAt(cx, cz);
  if (sample && sample.dist < sample.halfWidth + 0.5) {
    assert.fail(`Collider "${c.label}" sits inside mountain road carriageway at (${cx.toFixed(1)}, ${cz.toFixed(1)})`);
  }
}
city.dispose();

// 6. MapFleetModal overview renders extended mountain passes & Lake Malawi
const mapModalHtml = renderToStaticMarkup(
  React.createElement(MapFleetModal, { initialTab: 'map', onClose: () => {} }),
);
assert(mapModalHtml.includes('DEDZA PASS'), 'MapFleetModal missing DEDZA PASS label');
assert(mapModalHtml.includes('MULANJE GRAVEL PASS'), 'MapFleetModal missing MULANJE GRAVEL PASS label');
assert(mapModalHtml.includes('CHIKANGAWA CREST'), 'MapFleetModal missing CHIKANGAWA CREST label');
assert(mapModalHtml.includes('CAPE MACLEAR'), 'MapFleetModal missing CAPE MACLEAR label');
assert(mapModalHtml.includes('CHIKANGAWA GATEWAY'), 'MapFleetModal missing Chikangawa settlement marker');
assert(mapModalHtml.includes('MULANJE GATEWAY'), 'MapFleetModal missing Mulanje settlement marker');
assert(mapModalHtml.includes('CAPE MACLEAR SETTLEMENT'), 'MapFleetModal missing Cape Maclear settlement marker');
assert(mapModalHtml.includes('DEDZA ESCARPMENT GATEWAY'), 'MapFleetModal missing Dedza escarpment settlement marker');

console.log('ZERO40 extended map bounds, mountain passes (tarmac & laterite gravel), headland shoreline, and 3D scenery verified.');
