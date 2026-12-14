import { CITY_SIGNAL_JUNCTIONS, DISTRICT_TRAFFIC_PROFILES } from './cityNetwork';
import type { CityDistrictId, TrafficTimePeriod } from './cityNetwork';
import { DISTRICT_GRAPH_EDGES, DISTRICT_GRAPH_NODES, nearestDistrictNode } from './districtRoadGraph';
import type { DistrictEdge, DistrictNode } from './districtRoadGraph';

export type CityTrafficApproach = 'northSouth' | 'eastWest';
export type CitySignalAspect = 'green' | 'amber' | 'red';

export interface CityTrafficRoute {
  origin: string;
  destination: string;
  nodeIds: string[];
  distance: number;
  estimatedSeconds: number;
  revision: number;
  speedLimitsMps?: number[];
}

export interface CityTrafficBody {
  x: number;
  z: number;
  heading: number;
  speed: number;
}

interface RuntimeEdge extends DistrictEdge {
  key: string;
  distance: number;
}

const SIGNAL_CYCLE_SECONDS = 32;
const SIGNAL_GREEN_SECONDS = 13;
const SIGNAL_AMBER_SECONDS = 2;
const SIGNAL_ALL_RED_SECONDS = 2;
const ROUNDABOUT = { x: 0, z: 260, innerRadius: 9.5, outerRadius: 20.5, approachRadius: 29 };

const edgeKey = (a: string, b: string): string => a < b ? `${a}|${b}` : `${b}|${a}`;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * City-scale traffic control shared by ambient traffic and emergency fleets.
 * Routes use the existing Lilongwe road graph; edge cost is travel time rather
 * than geometric distance, so congestion and closures can change route choice.
 */
export class CityTrafficControl {
  private readonly nodes = new Map<string, DistrictNode>(DISTRICT_GRAPH_NODES.map((n): [string, DistrictNode] => [n.id, n]));
  private readonly edges: RuntimeEdge[] = DISTRICT_GRAPH_EDGES.map((edge) => {
    const a = this.nodes.get(edge.from)!;
    const b = this.nodes.get(edge.to)!;
    return { ...edge, key: edgeKey(edge.from, edge.to), distance: Math.hypot(b.x - a.x, b.z - a.z) * (edge.weightScale ?? 1) };
  });
  private readonly edgesByNode = new Map<string, RuntimeEdge[]>(
    DISTRICT_GRAPH_NODES.map((node) => [node.id, this.edges.filter((edge) => edge.from === node.id || edge.to === node.id)]),
  );
  private readonly edgeByKey = new Map(this.edges.map((edge) => [edge.key, edge]));
  private readonly congestion = new Map<string, number>();
  private readonly blockedUntil = new Map<string, number>();
  private readonly emergencyRequests = new Map<string, { approach: CityTrafficApproach; requestedAt: number; expiresAt: number }>();
  private readonly signalDemand = new Map<string, number>();
  private routeRevision = 1;
  private simulationSeconds = 0;

  step(dt: number): void {
    this.simulationSeconds += clamp(dt, 0, 0.25);
    for (const [key, expiry] of this.blockedUntil) {
      if (expiry <= this.simulationSeconds) {
        this.blockedUntil.delete(key);
        this.routeRevision++;
      }
    }
    for (const [id, request] of this.emergencyRequests) {
      if (request.expiresAt <= this.simulationSeconds) this.emergencyRequests.delete(id);
    }
  }

  setEdgeCongestion(from: string, to: string, level: number): void {
    const key = edgeKey(from, to);
    if (this.edges.some((edge) => edge.key === key)) this.congestion.set(key, clamp(level, 0, 1));
  }

  setRoadClosure(from: string, to: string, durationSeconds = 90): void {
    const key = edgeKey(from, to);
    if (!this.edges.some((edge) => edge.key === key)) return;
    const existingExpiry = this.blockedUntil.get(key) ?? 0;
    const nextExpiry = this.simulationSeconds + Math.max(1, durationSeconds);
    if (existingExpiry > this.simulationSeconds) {
      this.blockedUntil.set(key, Math.max(existingExpiry, nextExpiry));
      return;
    }
    this.blockedUntil.set(key, nextExpiry);
    this.routeRevision++;
  }

  /** Close the graph edge nearest a physical roadblock or major obstruction. */
  setRoadClosureNear(x: number, z: number, radius = 16, durationSeconds = 2): string | null {
    let best: RuntimeEdge | null = null;
    let bestDistance = Infinity;
    for (const edge of this.edges) {
      const a = this.nodes.get(edge.from)!;
      const b = this.nodes.get(edge.to)!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lengthSq = dx * dx + dz * dz || 1;
      const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / lengthSq, 0, 1);
      const distance = Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t));
      if (distance < bestDistance) { bestDistance = distance; best = edge; }
    }
    if (!best || bestDistance > radius) return null;
    this.setRoadClosure(best.from, best.to, durationSeconds);
    return best.key;
  }

  isEdgeBlocked(from: string, to: string): boolean {
    return (this.blockedUntil.get(edgeKey(from, to)) ?? 0) > this.simulationSeconds;
  }

  /**
   * Congestion on the next one or two links feeds back into the approach cost.
   * This models queue spillback across connected junctions without declaring
   * the whole corridor closed or changing a vehicle's destination.
   */
  getEffectiveEdgeCongestion(from: string, to: string): number {
    const local = this.congestion.get(edgeKey(from, to)) ?? 0;
    const firstHopEdges = (this.edgesByNode.get(to) ?? []).filter((edge) => edge.from !== from && edge.to !== from);
    let firstHop = 0;
    let secondHop = 0;
    for (const edge of firstHopEdges) {
      firstHop = Math.max(firstHop, this.congestion.get(edge.key) ?? 0);
      const next = edge.from === to ? edge.to : edge.from;
      for (const downstream of this.edgesByNode.get(next) ?? []) {
        if (downstream.key === edge.key || downstream.from === to || downstream.to === to) continue;
        secondHop = Math.max(secondHop, this.congestion.get(downstream.key) ?? 0);
      }
    }
    return clamp(Math.max(local, firstHop * 0.72, secondHop * 0.48), 0, 1);
  }

  planRoute(originId: string, destinationId: string, emergency = false): CityTrafficRoute | null {
    if (!this.nodes.has(originId) || !this.nodes.has(destinationId)) return null;
    if (originId === destinationId) return { origin: originId, destination: destinationId, nodeIds: [originId], distance: 0, estimatedSeconds: 0, revision: this.routeRevision, speedLimitsMps: [] };

    const costs = new Map<string, number>();
    const distances = new Map<string, number>();
    const previous = new Map<string, string>();
    const pending = new Set(this.nodes.keys());
    for (const id of pending) { costs.set(id, Infinity); distances.set(id, 0); }
    costs.set(originId, 0);

    while (pending.size) {
      let current: string | null = null;
      let currentCost = Infinity;
      for (const id of pending) {
        const cost = costs.get(id)!;
        if (cost < currentCost) { current = id; currentCost = cost; }
      }
      if (!current || !Number.isFinite(currentCost)) break;
      if (current === destinationId) break;
      pending.delete(current);

      for (const edge of this.edgesByNode.get(current) ?? []) {
        const next = edge.from === current ? edge.to : edge.from;
        if (!pending.has(next) || this.isEdgeBlocked(edge.from, edge.to)) continue;
        const congestion = this.getEffectiveEdgeCongestion(current, next);
        // Emergency vehicles still account for spillback, but receive a smaller penalty.
        const trafficPenalty = emergency ? 1 + congestion * 0.25 : 1 + congestion * 2.8;
        const roadLimitMps = (edge.speedLimitKmh ?? 90) / 3.6;
        const speedMps = Math.min(emergency ? 13.5 : 9.5, roadLimitMps);
        const edgeSeconds = (edge.distance / speedMps) * trafficPenalty;
        const candidate = currentCost + edgeSeconds;
        if (candidate < costs.get(next)!) {
          costs.set(next, candidate);
          distances.set(next, distances.get(current)! + edge.distance);
          previous.set(next, current);
        }
      }
    }

    if (!previous.has(destinationId)) return null;
    const nodeIds = [destinationId];
    let cursor = destinationId;
    while (cursor !== originId) {
      const parent = previous.get(cursor);
      if (!parent) return null;
      nodeIds.unshift(parent);
      cursor = parent;
    }
    const speedLimitsMps = nodeIds.slice(0, -1).map((from, index) => {
      const to = nodeIds[index + 1];
      const edge = this.edgeByKey.get(edgeKey(from, to));
      return (edge?.speedLimitKmh ?? 90) / 3.6;
    });
    return {
      origin: originId,
      destination: destinationId,
      nodeIds,
      distance: distances.get(destinationId) ?? 0,
      estimatedSeconds: costs.get(destinationId) ?? 0,
      revision: this.routeRevision,
      speedLimitsMps,
    };
  }

  /** Plan from the nearest graph node while preserving an actor's existing destination. */
  planRouteFromPosition(x: number, z: number, destinationId: string, emergency = false): CityTrafficRoute | null {
    const origin = nearestDistrictNode(x, z);
    return this.planRoute(origin.id, destinationId, emergency);
  }

  chooseDestination(originId: string, district: CityDistrictId, period: TrafficTimePeriod, seed: number): string {
    const profile = DISTRICT_TRAFFIC_PROFILES[district];
    const candidates = DISTRICT_GRAPH_NODES.filter((node) => node.id !== originId);
    const weights = candidates.map((node) => {
      const hintWeight = node.routeHint === 'market'
        ? (district === 'oldTown' || period === 'morningRush' ? 1.65 : 1.05)
        : node.routeHint === 'service'
          ? (district === 'westRail' || period === 'nightQuiet' ? 1.45 : 0.9)
          : (district === 'capitalCentre' || period === 'eveningRush' ? 1.55 : 1.0);
      const activity = profile.densityTier === 'rushHour' ? 1.15 : profile.densityTier === 'minimal' ? 0.7 : 1;
      return hintWeight * activity;
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let cursor = ((Math.abs(seed * 0.61803398875) % 1) * total);
    for (let i = 0; i < candidates.length; i++) {
      cursor -= weights[i];
      if (cursor <= 0) return candidates[i].id;
    }
    return candidates[candidates.length - 1]?.id ?? originId;
  }

  planFromPosition(x: number, z: number, district: CityDistrictId, period: TrafficTimePeriod, seed: number, emergency = false): CityTrafficRoute | null {
    const origin = nearestDistrictNode(x, z);
    const destination = this.chooseDestination(origin.id, district, period, seed);
    return this.planRoute(origin.id, destination, emergency) ?? this.planRoute(origin.id, 'oldTownCross', emergency);
  }

  requestEmergencyPriority(junctionId: string, approach: CityTrafficApproach, durationSeconds = 12): void {
    if (!CITY_SIGNAL_JUNCTIONS.some((junction) => junction.id === junctionId)) return;
    const existing = this.emergencyRequests.get(junctionId);
    if (existing && existing.expiresAt > this.simulationSeconds) {
      if (existing.approach === approach) {
        existing.expiresAt = Math.max(existing.expiresAt, this.simulationSeconds + Math.max(2, durationSeconds));
      }
      return;
    }
    this.emergencyRequests.set(junctionId, { approach, requestedAt: this.simulationSeconds, expiresAt: this.simulationSeconds + Math.max(2, durationSeconds) });
  }

  /**
   * Coordinate the central north-south corridor for a northbound platoon.
   * Offsets are derived from junction spacing and a 10.5 m/s progression speed,
   * so a vehicle released at Old Town reaches each downstream signal near the
   * start of its north-south green. West Rail retains its local offset because
   * it is not on this straight corridor.
   */
  getCoordinatedSignalOffset(junctionId: string): number {
    const junction = CITY_SIGNAL_JUNCTIONS.find((item) => item.id === junctionId);
    if (!junction) return 0;
    const anchor = CITY_SIGNAL_JUNCTIONS.find((item) => item.id === 'sig_old_town');
    if (!anchor || junction.id === anchor.id || junction.id === 'sig_west_rail') return junction.phaseOffsetSec;
    const progressionSpeedMps = 10.5;
    const travelSeconds = Math.abs(anchor.z - junction.z) / progressionSpeedMps;
    const offset = anchor.phaseOffsetSec - travelSeconds;
    return ((offset % SIGNAL_CYCLE_SECONDS) + SIGNAL_CYCLE_SECONDS) % SIGNAL_CYCLE_SECONDS;
  }

  getSignalAspect(junctionId: string, approach: CityTrafficApproach, phaseOffsetSec = 0): CitySignalAspect {
    const request = this.emergencyRequests.get(junctionId);
    if (request && request.expiresAt > this.simulationSeconds) {
      // A short all-red clearance precedes emergency pre-emption.
      if (this.simulationSeconds - request.requestedAt < 1.5) return 'red';
      return request.approach === approach ? 'green' : 'red';
    }
    const phase = ((this.simulationSeconds + phaseOffsetSec) % SIGNAL_CYCLE_SECONDS + SIGNAL_CYCLE_SECONDS) % SIGNAL_CYCLE_SECONDS;
    const northSouthDemand = this.signalDemand.get(`${junctionId}:northSouth`) ?? 0;
    const eastWestDemand = this.signalDemand.get(`${junctionId}:eastWest`) ?? 0;
    // Reallocate up to four seconds within the fixed cycle. A busy approach
    // gains green time, while the opposing approach retains a minimum service.
    const mainGreenDuration = clamp(
      SIGNAL_GREEN_SECONDS + (northSouthDemand - eastWestDemand) * 4,
      9,
      17,
    );
    const mainGreenEnd = mainGreenDuration;
    const mainAmberEnd = mainGreenEnd + SIGNAL_AMBER_SECONDS;
    const crossGreenStart = mainAmberEnd + SIGNAL_ALL_RED_SECONDS;
    const crossGreenEnd = SIGNAL_CYCLE_SECONDS - SIGNAL_AMBER_SECONDS;
    const crossAmberEnd = SIGNAL_CYCLE_SECONDS;
    if (approach === 'northSouth') {
      if (phase < mainGreenEnd) return 'green';
      if (phase < mainAmberEnd) return 'amber';
      return 'red';
    }
    if (phase >= crossGreenStart && phase < crossGreenEnd) return 'green';
    if (phase >= crossGreenEnd && phase < crossAmberEnd) return 'amber';
    return 'red';
  }

  getMovementSignalAspect(
    junctionId: string,
    approach: CityTrafficApproach,
    movement: 'left' | 'through' | 'right',
    phaseOffsetSec = 0,
  ): CitySignalAspect {
    const baseAspect = this.getSignalAspect(junctionId, approach, phaseOffsetSec);
    if (baseAspect !== 'green' || movement !== 'left') return baseAspect;
    const emergency = this.emergencyRequests.get(junctionId);
    if (emergency && emergency.expiresAt > this.simulationSeconds && emergency.approach === approach &&
      this.simulationSeconds - emergency.requestedAt >= 1.5) return 'green';
    const phase = ((this.simulationSeconds + phaseOffsetSec) % SIGNAL_CYCLE_SECONDS + SIGNAL_CYCLE_SECONDS) % SIGNAL_CYCLE_SECONDS;
    // Protected left-turn arrow window at the end of each approach's green.
    // Through/right traffic receives the earlier portion of the same green.
    const northSouthDemand = this.signalDemand.get(`${junctionId}:northSouth`) ?? 0;
    const eastWestDemand = this.signalDemand.get(`${junctionId}:eastWest`) ?? 0;
    const mainGreenDuration = clamp(SIGNAL_GREEN_SECONDS + (northSouthDemand - eastWestDemand) * 4, 9, 17);
    const crossGreenStart = mainGreenDuration + SIGNAL_AMBER_SECONDS + SIGNAL_ALL_RED_SECONDS;
    const crossGreenEnd = SIGNAL_CYCLE_SECONDS - SIGNAL_AMBER_SECONDS;
    const leftWindow = approach === 'northSouth'
      ? phase >= mainGreenDuration - 4 && phase < mainGreenDuration
      : phase >= crossGreenEnd - 4 && phase < crossGreenEnd;
    return leftWindow ? 'green' : 'red';
  }

  shouldYieldAtRoundabout(x: number, z: number, heading: number, vehicles: readonly CityTrafficBody[], selfIndex = -1): boolean {
    const dx = x - ROUNDABOUT.x;
    const dz = z - ROUNDABOUT.z;
    const radius = Math.hypot(dx, dz);
    if (radius < ROUNDABOUT.innerRadius || radius > ROUNDABOUT.approachRadius) return false;
    // In Malawi's left-hand traffic environment, circulating traffic already
    // on the roundabout has priority over entering traffic.
    for (let i = 0; i < vehicles.length; i++) {
      if (i === selfIndex) continue;
      const vehicle = vehicles[i];
      const ox = vehicle.x - ROUNDABOUT.x;
      const oz = vehicle.z - ROUNDABOUT.z;
      const otherRadius = Math.hypot(ox, oz);
      if (otherRadius < ROUNDABOUT.innerRadius || otherRadius > ROUNDABOUT.outerRadius || vehicle.speed < 1.2) continue;
      const tangentX = oz / Math.max(0.01, otherRadius);
      const tangentZ = -ox / Math.max(0.01, otherRadius);
      const forwardX = -Math.sin(vehicle.heading);
      const forwardZ = -Math.cos(vehicle.heading);
      if (Math.abs(forwardX * tangentX + forwardZ * tangentZ) > 0.18) return true;
    }
    return false;
  }

  getDistrictDemandMultiplier(district: CityDistrictId, period: TrafficTimePeriod): number {
    const profile = DISTRICT_TRAFFIC_PROFILES[district];
    const tier = profile.densityTier;
    const activity = tier === 'rushHour' ? 1.22 : tier === 'busy' ? 1.12 : tier === 'sparse' ? 0.72 : tier === 'minimal' ? 0.42 : 0.88;
    const periodFactor = period === 'morningRush' || period === 'eveningRush' ? 1.2 : period === 'nightQuiet' ? profile.nightFactor : 1;
    return Number(clamp(activity * periodFactor, 0.25, 1.55).toFixed(3));
  }

  updateCongestionFromBodies(vehicles: readonly CityTrafficBody[]): void {
    for (const signal of CITY_SIGNAL_JUNCTIONS) {
      for (const approach of ['northSouth', 'eastWest'] as const) {
        let approaching = 0;
        for (const vehicle of vehicles) {
          const dx = signal.x - vehicle.x;
          const dz = signal.z - vehicle.z;
          const forwardX = -Math.sin(vehicle.heading);
          const forwardZ = -Math.cos(vehicle.heading);
          const forwardDistance = dx * forwardX + dz * forwardZ;
          if (forwardDistance < 4 || forwardDistance > 48) continue;
          const lateralDistance = Math.abs(dx * -forwardZ + dz * forwardX);
          if (lateralDistance > 9) continue;
          const isNorthSouth = Math.abs(dx) < Math.abs(dz);
          if ((approach === 'northSouth') !== isNorthSouth) continue;
          if (vehicle.speed < 18) approaching++;
        }
        const key = `${signal.id}:${approach}`;
        const previous = this.signalDemand.get(key) ?? 0;
        const measured = clamp(approaching / 6, 0, 1);
        this.signalDemand.set(key, previous * 0.65 + measured * 0.35);
      }
    }
    for (const edge of this.edges) {
      const a = this.nodes.get(edge.from)!;
      const b = this.nodes.get(edge.to)!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const lengthSq = dx * dx + dz * dz || 1;
      let count = 0;
      for (const vehicle of vehicles) {
        const t = clamp(((vehicle.x - a.x) * dx + (vehicle.z - a.z) * dz) / lengthSq, 0, 1);
        const distance = Math.hypot(vehicle.x - (a.x + dx * t), vehicle.z - (a.z + dz * t));
        if (distance < 8.5 && vehicle.speed < 18) count++;
      }
      const measured = clamp((count - 1) / 5, 0, 1);
      const previous = this.congestion.get(edge.key) ?? 0;
      const next = previous * 0.62 + measured * 0.38;
      this.congestion.set(edge.key, next);
      if (Math.abs(next - previous) > 0.22) this.routeRevision++;
    }
  }

  getNearestRouteNode(route: CityTrafficRoute, x: number, z: number): string {
    let bestId = route.nodeIds[0] ?? route.origin;
    let bestDistance = Infinity;
    for (const id of route.nodeIds) {
      const node = this.nodes.get(id);
      if (!node) continue;
      const distance = (node.x - x) ** 2 + (node.z - z) ** 2;
      if (distance < bestDistance) { bestDistance = distance; bestId = id; }
    }
    return bestId;
  }

  getRouteDirection(route: CityTrafficRoute, currentNodeId: string, axis: 'x' | 'z'): 1 | -1 | null {
    const next = this.getRouteNextNode(route, currentNodeId);
    const current = this.nodes.get(currentNodeId);
    if (!next || !current) return null;
    const dx = next.x - current.x;
    const dz = next.z - current.z;
    if (axis === 'x') return Math.abs(dx) > Math.abs(dz) ? (dx >= 0 ? 1 : -1) : null;
    return Math.abs(dz) >= Math.abs(dx) ? (dz >= 0 ? 1 : -1) : null;
  }

  getRouteNextNode(route: CityTrafficRoute, currentNodeId: string): DistrictNode | null {
    const index = route.nodeIds.indexOf(currentNodeId);
    return index >= 0 && index + 1 < route.nodeIds.length ? this.nodes.get(route.nodeIds[index + 1]) ?? null : null;
  }

  getRouteRevision(): number { return this.routeRevision; }
  getCurrentTimeSeconds(): number { return this.simulationSeconds; }
}
