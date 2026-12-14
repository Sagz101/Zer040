import type { Ch1EscapeRouteId } from '../types/game';
import { REGIONAL_ROAD_NODES, REGIONAL_ROAD_EDGES } from './regionalRoadNetwork';
import { MOUNTAIN_TRAFFIC_NODES, MOUNTAIN_TRAFFIC_EDGES } from './mountainTrafficGraph';

export interface DistrictNode {
  id: string;
  x: number;
  z: number;
  label: string;
  routeHint: Ch1EscapeRouteId;
  corridorHint?: string;
  regional?: boolean;
}

export interface DistrictEdge {
  from: string;
  to: string;
  route: Ch1EscapeRouteId;
  weightScale?: number;
  regionalClass?: 'primary' | 'secondary' | 'gravel';
  speedLimitKmh?: number;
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

  // Citywide arterial and ring-road network. Coordinates follow the existing
  // corridor centre-lines in districtLife.ts rather than decorative shortcuts.
  { id: 'southgateMain', x: 0, z: 458, label: 'Southgate M1 Interchange', routeHint: 'boulevard', corridorHint: 'southM1' },
  { id: 'southgateWest', x: -285, z: 458, label: 'Southgate Western Link', routeHint: 'service', corridorHint: 'southgate458' },
  { id: 'southgateEast', x: 220, z: 458, label: 'Southgate Eastern Link', routeHint: 'market', corridorHint: 'southgate458' },
  { id: 'westOuterSouth', x: -285, z: 540, label: 'Western Bypass South', routeHint: 'service', corridorHint: 'westOuter' },
  { id: 'westOuterCross', x: -285, z: 260, label: 'Western Ring Market Junction', routeHint: 'service', corridorHint: 'westOuter' },
  { id: 'westFarCross', x: -465, z: 260, label: 'Far Western Freight Junction', routeHint: 'service', corridorHint: 'westOuterFar' },
  { id: 'westFarSouth', x: -465, z: 540, label: 'Far Western Southern Bypass', routeHint: 'service', corridorHint: 'westOuterFar' },
  { id: 'eastCapitalSouth', x: 220, z: 540, label: 'Eastern Capital Southern Link', routeHint: 'market', corridorHint: 'eastCapital' },
  { id: 'eastCapitalCross', x: 220, z: 260, label: 'Eastern Capital Crossroads', routeHint: 'market', corridorHint: 'eastCross260' },
  { id: 'eastOuterCross', x: 365, z: 260, label: 'Eastern Outer Boulevard Junction', routeHint: 'market', corridorHint: 'eastCross260' },
  { id: 'eastOuterSouth', x: 365, z: 540, label: 'Eastern Outer Southern Link', routeHint: 'market', corridorHint: 'eastCapitalOuter' },
  { id: 'southBypassWest', x: -285, z: 690, label: 'Western Outer Ring South', routeHint: 'service', corridorHint: 'southOuterRing' },
  { id: 'southBypassCentre', x: 0, z: 690, label: 'Southern Outer Ring Centre', routeHint: 'boulevard', corridorHint: 'southOuterRing' },
  { id: 'southBypassEast', x: 365, z: 690, label: 'Eastern Outer Ring South', routeHint: 'market', corridorHint: 'southOuterRing' },
  { id: 'northWestOuter', x: -145, z: -355, label: 'Northern Western Avenue', routeHint: 'service', corridorHint: 'northWestAvenue' },
  { id: 'northEastOuter', x: 140, z: -355, label: 'Northern Eastern Avenue', routeHint: 'market', corridorHint: 'northEastAvenue' },
  { id: 'northRingWest', x: -145, z: -760, label: 'Northern Ring Western Junction', routeHint: 'service', corridorHint: 'northRing' },
  { id: 'northRingEast', x: 140, z: -760, label: 'Northern Ring Eastern Junction', routeHint: 'market', corridorHint: 'northRing' },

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
  ...REGIONAL_ROAD_NODES.map((node) => ({ ...node, regional: true })),
  ...MOUNTAIN_TRAFFIC_NODES,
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
  { from: 'm1Merge', to: 'southgateMain', route: 'boulevard' },
  { from: 'southgateMain', to: 'southgateWest', route: 'service' },
  { from: 'southgateMain', to: 'southgateEast', route: 'market' },
  { from: 'southgateWest', to: 'westOuterSouth', route: 'service' },
  { from: 'westOuterSouth', to: 'westOuterCross', route: 'service' },
  { from: 'westOuterCross', to: 'westFarCross', route: 'service' },
  { from: 'westFarCross', to: 'westFarSouth', route: 'service' },
  { from: 'westOuterSouth', to: 'westFarSouth', route: 'service', weightScale: 1.08 },
  { from: 'southgateEast', to: 'eastCapitalSouth', route: 'market' },
  { from: 'eastCapitalSouth', to: 'eastCapitalCross', route: 'market' },
  { from: 'eastCapitalCross', to: 'eastOuterCross', route: 'market' },
  { from: 'eastOuterCross', to: 'eastOuterSouth', route: 'market' },
  { from: 'eastCapitalSouth', to: 'eastOuterSouth', route: 'market', weightScale: 1.08 },
  { from: 'westOuterSouth', to: 'southBypassWest', route: 'service' },
  { from: 'southBypassWest', to: 'southBypassCentre', route: 'boulevard' },
  { from: 'southBypassCentre', to: 'southBypassEast', route: 'market' },
  { from: 'southBypassEast', to: 'eastOuterSouth', route: 'market' },
  { from: 'westRailNorth', to: 'northWestOuter', route: 'service' },
  { from: 'northWestOuter', to: 'northRingWest', route: 'service' },
  { from: 'northRingWest', to: 'northRingEast', route: 'boulevard' },
  { from: 'northRingEast', to: 'northEastOuter', route: 'market' },
  { from: 'northWestOuter', to: 'northEastOuter', route: 'boulevard', weightScale: 1.15 },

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
  ...REGIONAL_ROAD_EDGES.map((edge) => ({ ...edge, regionalClass: edge.roadClass, weightScale: edge.weightScale })),
  ...MOUNTAIN_TRAFFIC_EDGES,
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
