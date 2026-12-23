import assert from 'node:assert/strict';
import type { StaticCollider } from '../src/game/collisionPhysics';
import {
  buildBusinessSidewalkZones,
  createBusinessPedestrianPool,
  rebalanceBusinessPedestrians,
  stepBusinessPedestrians,
  triggerBusinessPedestrianImpact,
} from '../src/game/businessPedestrians';
import { PEDESTRIAN_CONFIG, resolveDailyPeriodFromHour } from '../src/game/pedestrianConfig';
import {
  buildPedestrianNavGraph,
  computePedestrianRvoVelocity,
  evaluateCrossingVehicleSafety,
  findNearestNavNode,
  findPedestrianNavPath,
  isPointClearOfStaticColliders,
} from '../src/game/pedestrianNavGraph';
import {
  createSeededRng,
  generateProceduralBuildings,
  setActiveProceduralSeed,
} from '../src/game/proceduralCity';
import { getRoadSurfaceAt } from '../src/game/worldData';

// 1. Time-of-day period resolver & config sanity
assert.equal(resolveDailyPeriodFromHour(8), 'morningRush');
assert.equal(resolveDailyPeriodFromHour(13), 'midday');
assert.equal(resolveDailyPeriodFromHour(18), 'eveningRush');
assert.equal(resolveDailyPeriodFromHour(23), 'nightQuiet');
assert.ok(PEDESTRIAN_CONFIG.speeds.walkMinMs >= 1.1 && PEDESTRIAN_CONFIG.speeds.walkMaxMs <= 1.6);

// 2. NavGraph construction & A* pathfinding
setActiveProceduralSeed(2063);
const procBuildings = generateProceduralBuildings(
  2063,
  (x, z) => getRoadSurfaceAt(x, z) === 'tarmac',
  [],
  [],
);
const testStaticColliders: StaticCollider[] = [
  ...procBuildings.slice(0, 24).map((b) => ({
    minX: b.x - b.width * 0.5,
    maxX: b.x + b.width * 0.5,
    minZ: b.z - b.depth * 0.5,
    maxZ: b.z + b.depth * 0.5,
    label: `building-${b.id}`,
  })),
  { minX: -14.2, maxX: -12.2, minZ: 344, maxZ: 346, label: 'kiosk-blocker' },
];

const zones = buildBusinessSidewalkZones(testStaticColliders, procBuildings);
assert.ok(zones.length >= 8, 'Should build connected business sidewalk zones');

const navGraph = buildPedestrianNavGraph(zones, testStaticColliders, procBuildings);
assert.ok(navGraph.nodes.length >= 40, 'Pedestrian NavGraph must contain connected sidewalk, shop, stop, and bench nodes');
assert.ok(navGraph.tagBuckets.bench.length > 0 || navGraph.tagBuckets.market.length > 0, 'NavGraph must include daily-life destinations');

const startNode = findNearestNavNode(navGraph, -11.0, 360, 45);
assert.ok(startNode >= 0, 'Old Town market start node must exist');
const startComp = navGraph.componentIds[startNode];
const reachableShop = navGraph.tagBuckets.shop.find(
  (id) => id !== startNode && navGraph.componentIds[id] === startComp,
);
const goalNode =
  reachableShop ??
  navGraph.nodes.find((n) => n.id !== startNode && navGraph.componentIds[n.id] === startComp)?.id ??
  startNode;
const astarPath: number[] = [];
const found = findPedestrianNavPath(navGraph, startNode, goalNode, astarPath);
assert.equal(found, true, 'A* must find a valid path along connected sidewalks');
assert.ok(astarPath.length >= 1 && astarPath[0] === startNode && astarPath[astarPath.length - 1] === goalNode);

// 3. Multi-period simulation: collider safety, daily-life variety, speeds, and stuck recovery
const pool = createBusinessPedestrianPool(44, 2063);
const rng = createSeededRng(2063);
rebalanceBusinessPedestrians(pool, zones, -11, 355, 'high', 'day', true, rng);

const periods = [8, 12, 18, 23];
const observedStates = new Set<string>();
const observedArchetypes = new Set<string>();

for (const hour of periods) {
  for (let step = 0; step < 300; step++) {
    stepBusinessPedestrians(pool, zones, {
      dt: 1 / 60,
      playerX: -11,
      playerZ: 355,
      playerSpeed: 0,
      playerInVehicle: false,
      canTriggerNearMiss: false,
      staticColliders: testStaticColliders,
      navGraph,
      clockHour: hour,
      elapsedSec: step / 60,
      crossingSignals: { sig_old_town: step % 180 < 90 ? 'green' : 'red' },
    });
  }
}

let activeCount = 0;
let basketCount = 0;
for (const ag of pool) {
  if (!ag.active) continue;
  activeCount++;
  observedStates.add(ag.dailyState);
  observedArchetypes.add(ag.gaitArchetype);
  if (ag.hasHeadBasket) basketCount++;

  assert.ok(Number.isFinite(ag.x) && Number.isFinite(ag.z) && Number.isFinite(ag.heading), 'Agent coordinates must stay finite');
  assert.ok(
    isPointClearOfStaticColliders(ag.x, ag.z, testStaticColliders, PEDESTRIAN_CONFIG.navigation.personalRadiusM * 0.8),
    `Active pedestrian ${ag.id} must not overlap static colliders at (${ag.x.toFixed(2)}, ${ag.z.toFixed(2)})`,
  );
  if (!ag.transferCrossingStarted) {
    const surface = getRoadSurfaceAt(ag.x, ag.z);
    const onMarket = Math.abs(ag.x) >= 9.3 && Math.abs(ag.x) <= 15.2 && ag.z >= 224 && ag.z <= 406;
    if (!onMarket && surface !== 'gravel') {
      console.log('Unexpected non-crossing pedestrian on road', JSON.stringify({ id: ag.id, x: ag.x, z: ag.z, zoneId: ag.zoneId, surface, transferCrossingStarted: ag.transferCrossingStarted }));
    }
    if (!onMarket) {
      assert.equal(surface, 'gravel', `Non-crossing pedestrian ${ag.id} must stay off tarmac roadbed`);
    }
  }
  assert.ok(ag.currentSpeed <= ag.runSpeed * 1.35, 'Speed must stay realistically bounded');
}

assert.ok(activeCount >= 20, 'High preset should keep a populated pedestrian sidewalk stream');
assert.ok(observedStates.size >= 2, `Should exhibit rich daily-life states, got: ${[...observedStates].join(', ')}`);
assert.ok(observedArchetypes.size >= 3, `Should assign diverse gait archetypes, got: ${[...observedArchetypes].join(', ')}`);
assert.ok(basketCount >= 1, 'Market carriers with head baskets should appear in Lilongwe simulation');

// 4. Kerb look-both-ways & 2D RVO local avoidance against oncoming vehicle
const unsafeCheck = evaluateCrossingVehicleSafety(
  -8.5,
  300,
  8.5,
  300,
  [
    {
      id: 'oncoming-bus',
      kind: 'minibus',
      x: 0,
      z: 324,
      heading: 0, // moving northbound (-Z) toward z=300 at 18 m/s (~1.3s TTC)
      speed: 18,
    },
  ],
);
assert.equal(unsafeCheck.safeToCross, false, 'Kerb safety check must block stepping in front of fast oncoming vehicle');

const rvoAvoid = computePedestrianRvoVelocity({
  x: -10.5,
  z: 320,
  vx: 0,
  vz: -1.35,
  prefVx: 0,
  prefVz: -1.35,
  maxSpeed: 1.5,
  personalRadius: PEDESTRIAN_CONFIG.navigation.personalRadiusM,
  allowCarriageway: false,
  allowMarketPavement: true,
  safeNormalX: -1,
  safeNormalZ: 0,
  neighbors: [],
  selfIndex: 0,
  vehicles: [
    { id: 'car-headon', kind: 'sedan', x: -10.5, z: 312, heading: Math.PI, speed: 10 },
  ],
  staticColliders: testStaticColliders,
});
assert.ok(
  rvoAvoid.hazardStop || Math.hypot(rvoAvoid.vx, rvoAvoid.vz) < 1.2 || Math.abs(rvoAvoid.vx) > 0.15,
  'RVO steering must brake or step sideways away from oncoming vehicle',
);

// 5. Chaos reactions (gunfire, explosion) + fear decay + Ragdoll impact & limp recovery
const chaosPool = createBusinessPedestrianPool(18, 991);
rebalanceBusinessPedestrians(chaosPool, zones, -11, 355, 'medium', 'day', true, createSeededRng(991));
const targetAgent = chaosPool.find((a) => a.active)!;
assert.ok(targetAgent);
targetAgent.fear = 0;

for (let i = 0; i < 15; i++) {
  stepBusinessPedestrians(chaosPool, zones, {
    dt: 1 / 60,
    playerX: -11,
    playerZ: 355,
    playerSpeed: 0,
    playerInVehicle: false,
    canTriggerNearMiss: false,
    staticColliders: testStaticColliders,
    navGraph,
    elapsedSec: 10 + i / 60,
    chaosEvents: [
      {
        id: 'gunfire-test-1',
        kind: 'explosion',
        x: targetAgent.x + 2.5,
        z: targetAgent.z + 2.5,
        radius: 36,
        intensity: 1.0,
        createdAtSec: 10.0,
      },
    ],
  });
}

assert.ok(targetAgent.fear > 0.3, 'Nearby explosion must elevate pedestrian fear');
assert.ok(
  targetAgent.dailyState === 'fleeing' ||
    targetAgent.dailyState === 'takingCover' ||
    targetAgent.dailyState === 'recording',
  `Explosion should trigger realistic emergency reaction, got: ${targetAgent.dailyState}`,
);

const impactRes = triggerBusinessPedestrianImpact(targetAgent, 5.5, 1, 0);
assert.equal(impactRes.knockedDown, true, 'Vehicle hit >= 4.2 m/s must launch ragdoll');
assert.equal(targetAgent.dailyState, 'ragdoll');
assert.ok(impactRes.damageDealt > 0);

// Step simulation long enough for ragdoll settle + ragdollRecoverWaitSec (4.5s) -> limping
targetAgent.damageable.reset(70);
targetAgent.ragdollRecoverTimer = 0;
for (let i = 0; i < 600; i++) {
  stepBusinessPedestrians(chaosPool, zones, {
    dt: 1 / 60,
    playerX: -11,
    playerZ: 355,
    playerSpeed: 0,
    playerInVehicle: false,
    canTriggerNearMiss: false,
    staticColliders: testStaticColliders,
    navGraph,
    elapsedSec: 15 + i / 60,
  });
}
assert.equal(targetAgent.dailyState, 'limping', 'Moderately struck pedestrian should recover from ragdoll into limping');
assert.equal(targetAgent.animStyle, 'limp');

// 6. Deterministic Multiplayer Sync Verification (shared seed + multi-player anchorPoints + worldEvents)
const runMultiClientSyncSim = () => {
  const mpPool = createBusinessPedestrianPool(30, 7777);
  const mpRng = createSeededRng(7777);
  const anchors = [
    { x: -11, z: 360 },
    { x: 11, z: 245 },
  ];
  rebalanceBusinessPedestrians(mpPool, zones, -11, 360, 'medium', 'day', true, mpRng, anchors);
  for (let step = 0; step < 240; step++) {
    stepBusinessPedestrians(mpPool, zones, {
      dt: 1 / 60,
      playerX: -11,
      playerZ: 360,
      playerSpeed: 0,
      playerInVehicle: false,
      canTriggerNearMiss: false,
      staticColliders: testStaticColliders,
      navGraph,
      clockHour: 11,
      elapsedSec: step / 60,
      anchorPoints: anchors,
      chaosEvents: step >= 60 && step < 120
        ? [{ id: 'sync-shot-1', kind: 'gunfire', x: -10, z: 355, radius: 30, intensity: 0.9, createdAtSec: 1.0 }]
        : [],
    });
  }
  return mpPool.map((a) => ({
    active: a.active,
    x: a.x,
    z: a.z,
    vx: a.vx,
    vz: a.vz,
    heading: a.heading,
    dailyState: a.dailyState,
    fear: a.fear,
    destinationTag: a.destinationTag,
  }));
};

const clientA = runMultiClientSyncSim();
const clientB = runMultiClientSyncSim();
assert.deepEqual(clientA, clientB, 'Seeded pedestrian simulation + multiplayer anchors + world events must match bit-for-bit');

console.log(
  `ZERO40 pedestrian simulation passed: ${navGraph.nodes.length} nav nodes, ` +
    `${activeCount} active agents, states=[${[...observedStates].join(',')}], zero overlaps, RVO & ragdoll recovery verified, multiplayer deterministic.`,
);
