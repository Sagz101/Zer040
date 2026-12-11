import type { Ch1EscapeRouteId } from '../types/game';

export interface DistrictNode {
  id: string;
  x: number;
  z: number;
  label: string;
  routeHint: Ch1EscapeRouteId;
}

export interface DistrictEdge {
  from: string;
  to: string;
  route: Ch1EscapeRouteId;
  weightScale?: number;
}

export const DISTRICT_GRAPH_NODES: DistrictNode[] = [
  { id: 'capitalGarage', x: 34, z: 350, label: 'Capital Garage', routeHint: 'market' },
  { id: 'northGarageBay', x: 30.3, z: 324, label: 'North Garage Entrance', routeHint: 'market' },
  { id: 'oldTownMarket', x: 22, z: 325, label: 'Old Town Market', routeHint: 'market' },
  { id: 'oldTownCross', x: 0, z: 330, label: 'Old Town Crossroads', routeHint: 'boulevard' },
  { id: 'capitalRoundabout', x: 0, z: 260, label: 'Capital Roundabout', routeHint: 'boulevard' },
  { id: 'anprGantry', x: 0, z: 205, label: 'M1 ANPR Gantry', routeHint: 'boulevard' },
  { id: 'boulevardNorth', x: 0, z: 125, label: 'Capital Boulevard North', routeHint: 'boulevard' },
  { id: 'm1Merge', x: 0, z: 45, label: 'Northern M1 Merge', routeHint: 'boulevard' },

  // Market Street Route (tight urban corners & eastbank connectors)
  { id: 'marketAlleyMid', x: 30.3, z: 292, label: 'Market Street Alley', routeHint: 'market' },
  { id: 'eastMarketExit', x: 30.3, z: 260, label: 'East Market Junction', routeHint: 'market' },
  { id: 'eastbankBridge', x: 74, z: 240, label: 'Eastbank River Bridge', routeHint: 'market' },
  { id: 'midtownEast', x: 84, z: 185, label: 'Eastbank Midtown Cross', routeHint: 'market' },
  { id: 'courierCrossEast', x: 0, z: 158, label: 'Capital Centre Cross', routeHint: 'boulevard' },

  // West Rail Service Road (low sightline cover corridor)
  { id: 'westRailEntry', x: -62, z: 260, label: 'West Rail Service Entry', routeHint: 'service' },
  { id: 'westRailMid', x: -92, z: 215, label: 'West Rail Service Road', routeHint: 'service' },
  { id: 'midtownWest', x: -94, z: 185, label: 'West Rail Freight Junction', routeHint: 'service' },
  { id: 'courierYard', x: -74, z: 158, label: 'Courier Service Yard', routeHint: 'service' },
  { id: 'westRailNorth', x: -96, z: 115, label: 'West Rail North Overpass', routeHint: 'service' },
];

export const DISTRICT_GRAPH_EDGES: DistrictEdge[] = [
  { from: 'capitalGarage', to: 'northGarageBay', route: 'market' },
  { from: 'northGarageBay', to: 'oldTownMarket', route: 'market' },
  { from: 'oldTownMarket', to: 'oldTownCross', route: 'boulevard' },
  { from: 'oldTownCross', to: 'capitalRoundabout', route: 'boulevard' },
  { from: 'capitalRoundabout', to: 'anprGantry', route: 'boulevard' },
  { from: 'anprGantry', to: 'courierCrossEast', route: 'boulevard' },
  { from: 'courierCrossEast', to: 'boulevardNorth', route: 'boulevard' },
  { from: 'boulevardNorth', to: 'm1Merge', route: 'boulevard' },

  // Market Street tight urban path & cross-connectors
  { from: 'oldTownMarket', to: 'marketAlleyMid', route: 'market' },
  { from: 'marketAlleyMid', to: 'eastMarketExit', route: 'market' },
  { from: 'capitalRoundabout', to: 'eastMarketExit', route: 'market' },
  { from: 'eastMarketExit', to: 'eastbankBridge', route: 'market' },
  { from: 'eastbankBridge', to: 'midtownEast', route: 'market' },
  { from: 'midtownEast', to: 'anprGantry', route: 'market', weightScale: 1.05 },
  { from: 'midtownEast', to: 'courierCrossEast', route: 'market' },

  // West Rail Service Road path
  { from: 'capitalRoundabout', to: 'westRailEntry', route: 'service' },
  { from: 'westRailEntry', to: 'westRailMid', route: 'service' },
  { from: 'westRailMid', to: 'midtownWest', route: 'service' },
  { from: 'midtownWest', to: 'courierYard', route: 'service' },
  { from: 'courierCrossEast', to: 'courierYard', route: 'service' },
  { from: 'courierYard', to: 'westRailNorth', route: 'service' },
  { from: 'westRailNorth', to: 'm1Merge', route: 'service' },
];

const NODE_MAP: Record<string, DistrictNode> = Object.fromEntries(
  DISTRICT_GRAPH_NODES.map((n) => [n.id, n]),
);

const ADJACENCY: Record<string, Array<{ to: string; cost: number }>> = {};
for (const n of DISTRICT_GRAPH_NODES) ADJACENCY[n.id] = [];
for (const e of DISTRICT_GRAPH_EDGES) {
  const a = NODE_MAP[e.from];
  const b = NODE_MAP[e.to];
  if (!a || !b) continue;
  const dist = Math.hypot(b.x - a.x, b.z - a.z) * (e.weightScale ?? 1);
  ADJACENCY[a.id].push({ to: b.id, cost: dist });
  ADJACENCY[b.id].push({ to: a.id, cost: dist });
}

export function nearestDistrictNode(x: number, z: number): DistrictNode {
  let best = DISTRICT_GRAPH_NODES[0];
  let bestD = Infinity;
  for (let i = 0; i < DISTRICT_GRAPH_NODES.length; i++) {
    const n = DISTRICT_GRAPH_NODES[i];
    const d = (n.x - x) * (n.x - x) + (n.z - z) * (n.z - z);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

export function findDistrictPath(fromId: string, toId: string): DistrictNode[] {
  if (!NODE_MAP[fromId] || !NODE_MAP[toId]) return [];
  if (fromId === toId) return [NODE_MAP[fromId]];

  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  for (const n of DISTRICT_GRAPH_NODES) {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  }
  dist[fromId] = 0;

  while (visited.size < DISTRICT_GRAPH_NODES.length) {
    let cur: string | null = null;
    let curDist = Infinity;
    for (const n of DISTRICT_GRAPH_NODES) {
      if (!visited.has(n.id) && dist[n.id] < curDist) {
        curDist = dist[n.id];
        cur = n.id;
      }
    }
    if (!cur || cur === toId) break;
    visited.add(cur);

    for (const edge of ADJACENCY[cur]) {
      if (visited.has(edge.to)) continue;
      const alt = curDist + edge.cost;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = cur;
      }
    }
  }

  const path: DistrictNode[] = [];
  let step: string | null = toId;
  while (step) {
    path.unshift(NODE_MAP[step]);
    step = prev[step];
  }
  return path.length > 0 && path[0].id === fromId ? path : [];
}

/**
 * Returns the next intermediate road-graph waypoint from (fromX, fromZ) to (toX, toZ)
 * inside the opening Lilongwe district so pursuit units turn down real roads rather than walls.
 */
export function getNextGraphWaypoint(
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): { x: number; z: number } {
  const start = nearestDistrictNode(fromX, fromZ);
  const goal = nearestDistrictNode(toX, toZ);
  const path = findDistrictPath(start.id, goal.id);
  if (path.length <= 1) return { x: toX, z: toZ };

  const distToStart = Math.hypot(start.x - fromX, start.z - fromZ);
  const nextNode = distToStart > 12 ? path[0] : path[1];
  return { x: nextNode.x, z: nextNode.z };
}

/**
 * Classifies which of the 3 opening-district escape routes the player is using.
 */
export function classifyOpeningRoute(x: number, z: number): Ch1EscapeRouteId {
  if (x <= -38) return 'service';
  if (x >= 18 && z >= 150 && z <= 360) return 'market';
  return 'boulevard';
}

/**
 * Sightline escape-decay multiplier per opening-district corridor:
 * - West Rail Service Road (alleyways / freight cover): 1.65x faster pursuit loss
 * - Market Street (tight corners): 1.35x faster pursuit loss
 * - Open Boulevard (ANPR sightlines): 0.9x (exposed)
 */
export function getRouteSightlineModifier(x: number, z: number): number {
  if (z < 35 || z > 420 || Math.abs(x) > 135) return 1.0;
  const route = classifyOpeningRoute(x, z);
  if (route === 'service') return 1.65;
  if (route === 'market') return 1.35;
  return 0.9;
}
