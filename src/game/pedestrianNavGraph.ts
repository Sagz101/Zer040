import type { StaticCollider } from './collisionPhysics';
import { CITY_SIGNAL_JUNCTIONS, SHUTTLE_STOPS } from './cityNetwork';
import { OUTER_PEDESTRIANS } from './districtLife';
import { PEDESTRIAN_CONFIG, type PedestrianDestinationTag } from './pedestrianConfig';
import {
  isOnProceduralRoad,
  isOutsideAirfieldsAndLake,
  type ProceduralBuildingSpec,
} from './proceduralCity';
import { getRoadSurfaceAt, groundHeightAt } from './worldData';
import type {
  BusinessSidewalkZone,
  NearbyVehicleProbe,
} from './businessPedestrians';

export interface PedestrianNavNode {
  id: number;
  x: number;
  z: number;
  zoneIndex: number;
  waypointIndex: number;
  browseStopIndex: number;
  tag: PedestrianDestinationTag;
  districtId: string;
  safeNormalX: number;
  safeNormalZ: number;
  faceHeading: number;
  allowMarketPavement: boolean;
  isBench?: boolean;
  edges: PedestrianNavEdge[];
}

export interface PedestrianNavEdge {
  to: number;
  distance: number;
  crossingJunctionId?: string;
}

export interface PedestrianNavGraph {
  nodes: PedestrianNavNode[];
  zoneFirstNode: Int32Array;
  componentIds: Int32Array;
  tagBuckets: Record<PedestrianDestinationTag, number[]>;
  benchNodes: number[];
}

export interface VehicleSafetyCheck {
  safeToCross: boolean;
  minTtcSec: number;
  nearestVehicleX: number;
  nearestVehicleZ: number;
  hasThreat: boolean;
}

export function isPointClearOfStaticColliders(
  x: number,
  z: number,
  staticColliders: ReadonlyArray<StaticCollider>,
  margin: number = PEDESTRIAN_CONFIG.navigation.personalRadiusM,
): boolean {
  for (let i = 0; i < staticColliders.length; i++) {
    const c = staticColliders[i];
    if (
      x >= c.minX - margin &&
      x <= c.maxX + margin &&
      z >= c.minZ - margin &&
      z <= c.maxZ + margin
    ) {
      return false;
    }
  }
  return true;
}

export function resolvePedestrianStaticCollisions(
  x: number,
  z: number,
  staticColliders: ReadonlyArray<StaticCollider>,
  radius: number = PEDESTRIAN_CONFIG.navigation.personalRadiusM,
): { x: number; z: number; collided: boolean } {
  let outX = x;
  let outZ = z;
  let collided = false;
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < staticColliders.length; i++) {
      const c = staticColliders[i];
      const minX = c.minX - radius;
      const maxX = c.maxX + radius;
      const minZ = c.minZ - radius;
      const maxZ = c.maxZ + radius;
      if (outX > minX && outX < maxX && outZ > minZ && outZ < maxZ) {
        const dLeft = outX - minX;
        const dRight = maxX - outX;
        const dTop = outZ - minZ;
        const dBottom = maxZ - outZ;
        const minPen = Math.min(dLeft, dRight, dTop, dBottom);
        if (minPen === dLeft) outX = minX - 0.02;
        else if (minPen === dRight) outX = maxX + 0.02;
        else if (minPen === dTop) outZ = minZ - 0.02;
        else outZ = maxZ + 0.02;
        collided = true;
      }
    }
  }
  return { x: outX, z: outZ, collided };
}

export function isWalkablePedestrianPoint(
  x: number,
  z: number,
  staticColliders: ReadonlyArray<StaticCollider>,
  allowMarketPavement = false,
): boolean {
  const onEastbankPromenade =
    allowMarketPavement &&
    x >= 94.2 && x <= 157.8 &&
    z >= -101.3 && z <= -94.7;
  if (!onEastbankPromenade && !isOutsideAirfieldsAndLake(x, z, 16)) return false;

  const absX = Math.abs(x);
  const onOldTownPavement =
    allowMarketPavement &&
    z >= 224 &&
    z <= 406 &&
    absX >= 9.3 &&
    absX <= 15.0;

  if (!onOldTownPavement && !onEastbankPromenade) {
    if (getRoadSurfaceAt(x, z) !== 'gravel') return false;
    if (isOnProceduralRoad(x, z, 1.15)) return false;
  }

  const gy = groundHeightAt(x, z);
  if (gy < -0.1 || gy > 0.55) return false;

  return isPointClearOfStaticColliders(x, z, staticColliders, 0.55);
}

export function isWalkablePedestrianSegment(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  staticColliders: ReadonlyArray<StaticCollider>,
  allowMarketPavement = false,
): boolean {
  const dist = Math.hypot(bx - ax, bz - az);
  const steps = Math.max(2, Math.ceil(dist / 2.8));
  for (let s = 1; s < steps; s++) {
    const u = s / steps;
    const sx = ax + (bx - ax) * u;
    const sz = az + (bz - az) * u;
    if (!isWalkablePedestrianPoint(sx, sz, staticColliders, allowMarketPavement)) {
      return false;
    }
  }
  return true;
}

function classifyZoneTag(zone: BusinessSidewalkZone): PedestrianDestinationTag {
  if (zone.kind === 'marketPromenade' || zone.kind === 'vendorPlaza') return 'market';
  if (zone.kind === 'shopfrontRow') return 'shop';
  if (zone.kind === 'workshopBay' || zone.kind === 'fuelPlaza') return 'workplace';
  return 'home';
}

function addUndirectedEdge(
  nodes: PedestrianNavNode[],
  aIdx: number,
  bIdx: number,
  crossingJunctionId?: string,
): void {
  if (aIdx === bIdx) return;
  const a = nodes[aIdx];
  const b = nodes[bIdx];
  const dist = Math.hypot(b.x - a.x, b.z - a.z);
  if (!a.edges.some((e) => e.to === bIdx && e.crossingJunctionId === crossingJunctionId)) {
    a.edges.push({ to: bIdx, distance: dist, crossingJunctionId });
  }
  if (!b.edges.some((e) => e.to === aIdx && e.crossingJunctionId === crossingJunctionId)) {
    b.edges.push({ to: aIdx, distance: dist, crossingJunctionId });
  }
}

function hashString32(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Builds a unified walkable city navgraph combining all validated BusinessSidewalkZones,
 * signalised crosswalk links, Minibus/Shuttle stops, outer district footpaths, and street benches.
 */
export function buildPedestrianNavGraph(
  zones: ReadonlyArray<BusinessSidewalkZone>,
  staticColliders: ReadonlyArray<StaticCollider> = [],
  procBuildings: ReadonlyArray<ProceduralBuildingSpec> = [],
): PedestrianNavGraph {
  const nodes: PedestrianNavNode[] = [];
  const zoneFirstNode = new Int32Array(Math.max(1, zones.length));
  zoneFirstNode.fill(-1);
  const tagBuckets: Record<PedestrianDestinationTag, number[]> = {
    home: [],
    workplace: [],
    market: [],
    shop: [],
    shuttleStop: [],
    park: [],
    bench: [],
  };
  const benchNodes: number[] = [];

  const pushNode = (
    node: Omit<PedestrianNavNode, 'id' | 'edges'>,
  ): number => {
    const id = nodes.length;
    nodes.push({ ...node, id, edges: [] });
    tagBuckets[node.tag].push(id);
    if (node.isBench) benchNodes.push(id);
    return id;
  };

  // 1. Add all waypoints from validated BusinessSidewalkZones
  const wpLookup: number[][] = [];
  for (let zi = 0; zi < zones.length; zi++) {
    const z = zones[zi];
    const tag = classifyZoneTag(z);
    const list: number[] = [];
    for (let wi = 0; wi < z.waypoints.length; wi++) {
      const wp = z.waypoints[wi];
      const nodeId = pushNode({
        x: wp.x,
        z: wp.z,
        zoneIndex: zi,
        waypointIndex: wi,
        browseStopIndex: -1,
        tag,
        districtId: z.districtId,
        safeNormalX: z.safeNormalX,
        safeNormalZ: z.safeNormalZ,
        faceHeading: 0,
        allowMarketPavement: z.allowMarketPavement,
      });
      if (wi === 0) zoneFirstNode[zi] = nodeId;
      list.push(nodeId);
      if (wi > 0) addUndirectedEdge(nodes, list[wi - 1], nodeId);
    }
    if (z.loop && list.length >= 3) {
      addUndirectedEdge(nodes, list[list.length - 1], list[0]);
    }
    wpLookup.push(list);

    // Attach browseStops directly onto the nearest waypoint of the zone
    for (let bi = 0; bi < z.browseStops.length; bi++) {
      const stop = z.browseStops[bi];
      const bId = pushNode({
        x: stop.x,
        z: stop.z,
        zoneIndex: zi,
        waypointIndex: -1,
        browseStopIndex: bi,
        tag: z.kind === 'marketPromenade' || z.kind === 'vendorPlaza' ? 'market' : 'shop',
        districtId: z.districtId,
        safeNormalX: z.safeNormalX,
        safeNormalZ: z.safeNormalZ,
        faceHeading: stop.faceHeading,
        allowMarketPavement: z.allowMarketPavement,
      });
      let nearestWpNode = list[0];
      let nearestD = Infinity;
      for (const wpNodeId of list) {
        const d = Math.hypot(nodes[wpNodeId].x - stop.x, nodes[wpNodeId].z - stop.z);
        if (d < nearestD) {
          nearestD = d;
          nearestWpNode = wpNodeId;
        }
      }
      if (nearestWpNode !== undefined) addUndirectedEdge(nodes, nearestWpNode, bId);
    }
  }

  // 2. Port all validated zone connections + signalised crosswalk links
  for (let zi = 0; zi < zones.length; zi++) {
    const zone = zones[zi];
    for (const link of zone.connections) {
      const aId = wpLookup[zi]?.[link.fromWaypointIndex];
      const bId = wpLookup[link.toZoneIndex]?.[link.toWaypointIndex];
      if (aId !== undefined && bId !== undefined) {
        addUndirectedEdge(nodes, aId, bId, link.crossingJunctionId);
      }
    }
  }

  // 3. Add Shuttle/Minibus stop destination nodes & link onto closest walkable sidewalk node
  for (const stop of SHUTTLE_STOPS) {
    if (!isWalkablePedestrianPoint(stop.x, stop.z, staticColliders, true)) continue;
    const stopId = pushNode({
      x: stop.x,
      z: stop.z,
      zoneIndex: -1,
      waypointIndex: -1,
      browseStopIndex: -1,
      tag: 'shuttleStop',
      districtId: stop.z >= 255 ? 'oldTown' : stop.x >= 65 ? 'eastbank' : 'capitalCentre',
      safeNormalX: stop.x >= 0 ? 1 : -1,
      safeNormalZ: 0,
      faceHeading: stop.heading,
      allowMarketPavement: true,
    });
    let bestId = -1;
    let bestD = 36;
    for (let i = 0; i < stopId; i++) {
      const n = nodes[i];
      const d = Math.hypot(n.x - stop.x, n.z - stop.z);
      if (d < bestD && isWalkablePedestrianSegment(n.x, n.z, stop.x, stop.z, staticColliders, true)) {
        bestD = d;
        bestId = i;
      }
    }
    if (bestId >= 0) addUndirectedEdge(nodes, stopId, bestId);
  }

  // 4. Add park & bench destinations derived from city street furniture
  for (const building of procBuildings) {
    if (building.archetype !== 'urbanBlock' && building.archetype !== 'midrise') continue;
    if (building.width < 9 || building.depth < 8) continue;
    const seed = hashString32(building.id);
    const c = Math.cos(building.rotY);
    const s = Math.sin(building.rotY);
    const frontage = building.depth / 2 + 2.35;
    const frontageWidth = Math.min(building.width * 0.72, 20);
    const slots = Math.max(2, Math.min(5, Math.floor(frontageWidth / 4.1)));
    const benchIdx = (seed >>> 3) % slots;
    const localX = -frontageWidth / 2 + (benchIdx + 0.5) * frontageWidth / slots;
    const bx = building.x + localX * c + frontage * s;
    const bz = building.z - localX * s + frontage * c;
    if (!isWalkablePedestrianPoint(bx, bz, staticColliders, false)) continue;

    // Link only if near an existing sidewalk zone so benches are reachable
    let bestId = -1;
    let bestD = 26;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const d = Math.hypot(n.x - bx, n.z - bz);
      if (d < bestD && isWalkablePedestrianSegment(n.x, n.z, bx, bz, staticColliders, false)) {
        bestD = d;
        bestId = i;
      }
    }
    if (bestId < 0) continue;
    const bNodeId = pushNode({
      x: bx,
      z: bz,
      zoneIndex: nodes[bestId].zoneIndex,
      waypointIndex: -1,
      browseStopIndex: -1,
      tag: 'bench',
      districtId: nodes[bestId].districtId,
      safeNormalX: Math.sin(building.rotY),
      safeNormalZ: Math.cos(building.rotY),
      faceHeading: building.rotY,
      allowMarketPavement: false,
      isBench: true,
    });
    addUndirectedEdge(nodes, bNodeId, bestId);
  }

  // 5. Add outer park / residential nodes from OUTER_PEDESTRIANS that connect safely to nearby zones
  for (const op of OUTER_PEDESTRIANS) {
    if (!isWalkablePedestrianPoint(op.x, op.z, staticColliders, false)) continue;
    let bestId = -1;
    let bestD = 32;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const d = Math.hypot(n.x - op.x, n.z - op.z);
      if (d < bestD && d > 3.5 && isWalkablePedestrianSegment(n.x, n.z, op.x, op.z, staticColliders, false)) {
        bestD = d;
        bestId = i;
      }
    }
    if (bestId >= 0) {
      const pNode = pushNode({
        x: op.x,
        z: op.z,
        zoneIndex: nodes[bestId].zoneIndex,
        waypointIndex: -1,
        browseStopIndex: -1,
        tag: op.stationary ? 'park' : 'home',
        districtId: op.district,
        safeNormalX: nodes[bestId].safeNormalX,
        safeNormalZ: nodes[bestId].safeNormalZ,
        faceHeading: op.heading ?? 0,
        allowMarketPavement: false,
      });
      addUndirectedEdge(nodes, pNode, bestId);
    }
  }

  // 6. Extra safe verge links up to navLinkMaxDistM between nearby sidewalk ends in different zones
  const maxLink = PEDESTRIAN_CONFIG.navigation.navLinkMaxDistM;
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[i];
    if (a.waypointIndex < 0) continue;
    for (let j = i + 1; j < nodes.length; j++) {
      const b = nodes[j];
      if (b.waypointIndex < 0 || a.zoneIndex === b.zoneIndex) continue;
      if (a.edges.some((e) => e.to === j)) continue;
      const d = Math.hypot(b.x - a.x, b.z - a.z);
      if (d < 3.5 || d > maxLink) continue;
      const allowMarket = a.allowMarketPavement && b.allowMarketPavement;
      if (isWalkablePedestrianSegment(a.x, a.z, b.x, b.z, staticColliders, allowMarket)) {
        addUndirectedEdge(nodes, i, j);
      }
    }
  }

  // Ensure signalised junctions exist in crosswalk connections if needed
  void CITY_SIGNAL_JUNCTIONS;

  // Compute connected components via BFS for O(1) reachability checks
  const componentIds = new Int32Array(nodes.length);
  componentIds.fill(-1);
  let nextComp = 0;
  const bfsQueue: number[] = [];
  for (let i = 0; i < nodes.length; i++) {
    if (componentIds[i] !== -1) continue;
    const cid = nextComp++;
    componentIds[i] = cid;
    bfsQueue.length = 0;
    bfsQueue.push(i);
    let head = 0;
    while (head < bfsQueue.length) {
      const cur = bfsQueue[head++];
      const edges = nodes[cur].edges;
      for (let ei = 0; ei < edges.length; ei++) {
        const nb = edges[ei].to;
        if (componentIds[nb] === -1) {
          componentIds[nb] = cid;
          bfsQueue.push(nb);
        }
      }
    }
  }

  return {
    nodes,
    zoneFirstNode,
    componentIds,
    tagBuckets,
    benchNodes,
  };
}

// Pre-allocated A* scratch buffers
let _gScore = new Float64Array(0);
let _fScore = new Float64Array(0);
let _cameFrom = new Int32Array(0);
let _closed = new Uint8Array(0);
let _inOpen = new Uint8Array(0);
const _openList: number[] = [];

function ensureAStarCapacity(size: number): void {
  if (_gScore.length >= size) return;
  const cap = Math.max(256, size);
  _gScore = new Float64Array(cap);
  _fScore = new Float64Array(cap);
  _cameFrom = new Int32Array(cap);
  _closed = new Uint8Array(cap);
  _inOpen = new Uint8Array(cap);
}

/**
 * Finds the nearest node index in the navgraph to `(x, z)`.
 */
export function findNearestNavNode(
  graph: PedestrianNavGraph,
  x: number,
  z: number,
  maxDist = Infinity,
): number {
  let best = -1;
  let bestDistSq = maxDist * maxDist;
  for (let i = 0; i < graph.nodes.length; i++) {
    const n = graph.nodes[i];
    const dx = n.x - x;
    const dz = n.z - z;
    const dSq = dx * dx + dz * dz;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = i;
    }
  }
  return best;
}

/**
 * Deterministic A* pathfinder across the connected pedestrian sidewalk + crosswalk graph.
 * Writes node indices `[startNode, ..., goalNode]` into `outPath`. Returns true if reachable.
 */
export function findPedestrianNavPath(
  graph: PedestrianNavGraph,
  startNode: number,
  goalNode: number,
  outPath: number[],
): boolean {
  outPath.length = 0;
  const nCount = graph.nodes.length;
  if (startNode < 0 || goalNode < 0 || startNode >= nCount || goalNode >= nCount) {
    return false;
  }
  if (startNode === goalNode) {
    outPath.push(startNode);
    return true;
  }

  ensureAStarCapacity(nCount);
  _gScore.fill(Infinity, 0, nCount);
  _fScore.fill(Infinity, 0, nCount);
  _cameFrom.fill(-1, 0, nCount);
  _closed.fill(0, 0, nCount);
  _inOpen.fill(0, 0, nCount);
  _openList.length = 0;

  const gx = graph.nodes[goalNode].x;
  const gz = graph.nodes[goalNode].z;
  _gScore[startNode] = 0;
  _fScore[startNode] = Math.hypot(gx - graph.nodes[startNode].x, gz - graph.nodes[startNode].z);
  _openList.push(startNode);
  _inOpen[startNode] = 1;

  while (_openList.length > 0) {
    let bestPos = 0;
    let current = _openList[0];
    let bestF = _fScore[current];
    for (let i = 1; i < _openList.length; i++) {
      const candidate = _openList[i];
      if (_fScore[candidate] < bestF) {
        bestF = _fScore[candidate];
        current = candidate;
        bestPos = i;
      }
    }

    if (current === goalNode) {
      let cursor = goalNode;
      while (cursor >= 0) {
        outPath.push(cursor);
        cursor = _cameFrom[cursor];
      }
      outPath.reverse();
      return true;
    }

    _openList[bestPos] = _openList[_openList.length - 1];
    _openList.pop();
    _inOpen[current] = 0;
    _closed[current] = 1;

    const edges = graph.nodes[current].edges;
    for (let ei = 0; ei < edges.length; ei++) {
      const edge = edges[ei];
      const neighbor = edge.to;
      if (_closed[neighbor]) continue;
      // Add slight preference to avoid unnecessary road crossings unless shorter/required
      const stepCost = edge.distance + (edge.crossingJunctionId ? 6.0 : 0);
      const tentativeG = _gScore[current] + stepCost;
      if (tentativeG < _gScore[neighbor]) {
        _cameFrom[neighbor] = current;
        _gScore[neighbor] = tentativeG;
        const nb = graph.nodes[neighbor];
        _fScore[neighbor] = tentativeG + Math.hypot(gx - nb.x, gz - nb.z);
        if (!_inOpen[neighbor]) {
          _openList.push(neighbor);
          _inOpen[neighbor] = 1;
        }
      }
    }
  }

  return false;
}

/**
 * Checks oncoming vehicle TTC around a kerb/crosswalk point so pedestrians
 * look both ways and avoid stepping in front of closing vehicles.
 */
export function evaluateCrossingVehicleSafety(
  pedX: number,
  pedZ: number,
  targetX: number,
  targetZ: number,
  vehicles: ReadonlyArray<NearbyVehicleProbe> | undefined,
  playerProbe?: { x: number; z: number; speed: number; heading: number; active: boolean },
): VehicleSafetyCheck {
  let minTtc = Infinity;
  let nearestX = pedX;
  let nearestZ = pedZ;
  let hasThreat = false;

  const crossMidX = (pedX + targetX) * 0.5;
  const crossMidZ = (pedZ + targetZ) * 0.5;

  const inspectVehicle = (vx: number, vz: number, speed: number, heading: number) => {
    const absSpd = Math.abs(speed);
    const sign = speed >= 0 ? 1 : -1;
    const fx = -Math.sin(heading) * sign;
    const fz = -Math.cos(heading) * sign;
    // Measure distance to both the pedestrian's kerb and the crossing midpoint
    const toPedX = pedX - vx;
    const toPedZ = pedZ - vz;
    const toMidX = crossMidX - vx;
    const toMidZ = crossMidZ - vz;
    const distMid = Math.hypot(toMidX, toMidZ);
    const distPed = Math.hypot(toPedX, toPedZ);

    if (distPed < 4.5) {
      minTtc = Math.min(minTtc, 0.2);
      nearestX = vx;
      nearestZ = vz;
      hasThreat = true;
      return;
    }

    if (distMid > 36) return;
    if (absSpd < 0.7) return;
    const closingMid = toMidX * fx + toMidZ * fz;
    const lateralMid = Math.abs(toMidX * (-fz) + toMidZ * fx);
    if (closingMid > -1.0 && lateralMid < 5.4) {
      const ttc = Math.max(0.1, closingMid / Math.max(1.0, absSpd));
      if (ttc < minTtc) {
        minTtc = ttc;
        nearestX = vx;
        nearestZ = vz;
        hasThreat = true;
      }
    }
  };

  if (playerProbe?.active) {
    inspectVehicle(playerProbe.x, playerProbe.z, playerProbe.speed, playerProbe.heading);
  }
  if (vehicles) {
    for (let i = 0; i < vehicles.length; i++) {
      const v = vehicles[i];
      inspectVehicle(v.x, v.z, v.speed, v.heading);
    }
  }

  return {
    safeToCross: minTtc >= PEDESTRIAN_CONFIG.navigation.minSafeTtcSec,
    minTtcSec: minTtc,
    nearestVehicleX: nearestX,
    nearestVehicleZ: nearestZ,
    hasThreat,
  };
}

export interface RvoNeighborProbe {
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
}

export interface RvoSteerInput {
  x: number;
  z: number;
  vx: number;
  vz: number;
  prefVx: number;
  prefVz: number;
  maxSpeed: number;
  personalRadius: number;
  allowCarriageway: boolean;
  allowMarketPavement: boolean;
  safeNormalX: number;
  safeNormalZ: number;
  neighbors: ReadonlyArray<RvoNeighborProbe>;
  selfIndex: number;
  vehicles: ReadonlyArray<NearbyVehicleProbe> | undefined;
  playerVehicle?: { x: number; z: number; vx: number; vz: number; radius: number } | null;
  staticColliders: ReadonlyArray<StaticCollider>;
}

const CANDIDATE_ANGLES = [0, 0.42, -0.42, 0.85, -0.85, 1.35, -1.35, Math.PI * 0.75, -Math.PI * 0.75];
const CANDIDATE_SCALES = [1.0, 0.58];

/**
 * Computes a collision-free 2D RVO velocity vector avoiding other pedestrians,
 * approaching vehicles (predicted trajectory TTC), static buildings/trees/benches,
 * and non-crosswalk road carriageways.
 */
export function computePedestrianRvoVelocity(input: RvoSteerInput): { vx: number; vz: number; hazardStop: boolean } {
  const prefSpeed = Math.hypot(input.prefVx, input.prefVz);
  if (prefSpeed < 0.04) {
    return { vx: 0, vz: 0, hazardStop: false };
  }

  const baseAngle = Math.atan2(input.prefVz, input.prefVx);
  const tauPed = PEDESTRIAN_CONFIG.navigation.rvoTimeHorizonSec;
  const tauVeh = PEDESTRIAN_CONFIG.navigation.rvoVehicleHorizonSec;
  const pedRadius = input.personalRadius;
  const lookAheadStep = 0.55;

  let bestVx = 0;
  let bestVz = 0;
  let bestPenalty = 1e9;
  let bestIsZero = true;

  // Evaluate candidate velocities including stop (0, 0)
  const evaluateCandidate = (cvx: number, cvz: number, isZero: boolean): number => {
    const speed = Math.hypot(cvx, cvz);
    // Goal tracking cost
    const dvx = cvx - input.prefVx;
    const dvz = cvz - input.prefVz;
    let penalty = Math.hypot(dvx, dvz) * 1.15;
    if (isZero) penalty += prefSpeed * 1.35;

    // 1. Pedestrian reciprocal collision avoidance (RVO half-plane / TTC penalty)
    for (let j = 0; j < input.neighbors.length; j++) {
      if (j === input.selfIndex) continue;
      const nb = input.neighbors[j];
      const rx = nb.x - input.x;
      const rz = nb.z - input.z;
      const distSq = rx * rx + rz * rz;
      if (distSq > PEDESTRIAN_CONFIG.navigation.rvoNeighborRadiusM * PEDESTRIAN_CONFIG.navigation.rvoNeighborRadiusM) {
        continue;
      }
      const combR = pedRadius + nb.radius;
      // Reciprocal velocity: 2*v_cand - v_self - v_neighbor -> shifts half burden to neighbor
      const rvx = 2 * cvx - input.vx - nb.vx;
      const rvz = 2 * cvz - input.vz - nb.vz;
      const rvSq = rvx * rvx + rvz * rvz;
      let minDistSq = distSq;
      let tClosest = 0;
      if (rvSq > 1e-5) {
        tClosest = Math.max(0, Math.min(tauPed, (rx * rvx + rz * rvz) / rvSq));
        const px = rx - rvx * tClosest;
        const pz = rz - rvz * tClosest;
        minDistSq = px * px + pz * pz;
      }
      if (minDistSq < combR * combR) {
        const pen = combR - Math.sqrt(Math.max(0, minDistSq));
        penalty += (14.0 / (tClosest + 0.25)) * pen + 6.0;
      }
    }

    // 2. Predictive vehicle trajectory avoidance (do not step in front of moving cars)
    const testVehicle = (vxPos: number, vzPos: number, vvx: number, vvz: number, vRadius: number) => {
      const rx = vxPos - input.x;
      const rz = vzPos - input.z;
      const distSq = rx * rx + rz * rz;
      if (distSq > PEDESTRIAN_CONFIG.navigation.rvoVehicleRadiusM * PEDESTRIAN_CONFIG.navigation.rvoVehicleRadiusM) {
        return;
      }
      const combR = pedRadius + vRadius + 0.55;
      const rvx = cvx - vvx;
      const rvz = cvz - vvz;
      const rvSq = rvx * rvx + rvz * rvz;
      let minDistSq = distSq;
      let tClosest = 0;
      if (rvSq > 1e-4) {
        tClosest = Math.max(0, Math.min(tauVeh, (rx * rvx + rz * rvz) / rvSq));
        const px = rx - rvx * tClosest;
        const pz = rz - rvz * tClosest;
        minDistSq = px * px + pz * pz;
      }
      if (minDistSq < combR * combR) {
        const clearanceDeficit = combR - Math.sqrt(Math.max(0, minDistSq));
        penalty += (65.0 / (tClosest + 0.18)) * clearanceDeficit + 32.0;
      }
    };

    if (input.playerVehicle) {
      testVehicle(
        input.playerVehicle.x,
        input.playerVehicle.z,
        input.playerVehicle.vx,
        input.playerVehicle.vz,
        input.playerVehicle.radius,
      );
    }
    if (input.vehicles) {
      for (let v = 0; v < input.vehicles.length; v++) {
        const veh = input.vehicles[v];
        const vvx = -Math.sin(veh.heading) * veh.speed;
        const vvz = -Math.cos(veh.heading) * veh.speed;
        testVehicle(veh.x, veh.z, vvx, vvz, 1.55);
      }
    }

    // 3. Static building/tree/bench obstacle avoidance + road tarmac prohibition
    if (speed > 0.05) {
      const probeDist = Math.max(0.45, speed * lookAheadStep);
      const nx = input.x + (cvx / speed) * probeDist;
      const nz = input.z + (cvz / speed) * probeDist;
      if (!isPointClearOfStaticColliders(nx, nz, input.staticColliders, pedRadius + 0.12)) {
        penalty += 180.0;
      }
      if (!input.allowCarriageway) {
        const curOnRoad =
          getRoadSurfaceAt(input.x, input.z) === 'tarmac' || isOnProceduralRoad(input.x, input.z, 1.0);
        const nextOnRoad =
          (getRoadSurfaceAt(nx, nz) === 'tarmac' || isOnProceduralRoad(nx, nz, 1.0)) &&
          !(input.allowMarketPavement && Math.abs(nx) >= 9.3 && Math.abs(nx) <= 15.0 && nz >= 224 && nz <= 406) &&
          !(input.allowMarketPavement && nx >= 94.2 && nx <= 157.8 && nz >= -101.3 && nz <= -94.7);
        if (nextOnRoad && !curOnRoad) {
          penalty += 140.0;
        } else if (curOnRoad && (cvx * input.safeNormalX + cvz * input.safeNormalZ) < 0) {
          // If already on tarmac, discourage walking deeper into road
          penalty += 48.0;
        }
      }
    }

    return penalty;
  };

  // Evaluate zero velocity as emergency stop baseline
  bestPenalty = evaluateCandidate(0, 0, true);

  for (let si = 0; si < CANDIDATE_SCALES.length; si++) {
    const candSpeed = Math.min(input.maxSpeed, prefSpeed) * CANDIDATE_SCALES[si];
    for (let ai = 0; ai < CANDIDATE_ANGLES.length; ai++) {
      const ang = baseAngle + CANDIDATE_ANGLES[ai];
      const cvx = Math.cos(ang) * candSpeed;
      const cvz = Math.sin(ang) * candSpeed;
      const p = evaluateCandidate(cvx, cvz, false);
      if (p < bestPenalty) {
        bestPenalty = p;
        bestVx = cvx;
        bestVz = cvz;
        bestIsZero = false;
      }
    }
  }

  return { vx: bestVx, vz: bestVz, hazardStop: bestIsZero };
}
