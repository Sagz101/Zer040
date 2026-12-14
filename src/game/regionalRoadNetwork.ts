import type { Ch1EscapeRouteId } from '../types/game';

export type RegionalRoadClass = 'primary' | 'secondary' | 'gravel';
export interface RegionalRoadNode {
  id: string;
  x: number;
  z: number;
  label: string;
  routeHint: Ch1EscapeRouteId;
  corridorHint: string;
}
export interface RegionalRoadEdge {
  from: string;
  to: string;
  route: Ch1EscapeRouteId;
  roadClass: RegionalRoadClass;
  speedLimitKmh: number;
  width: number;
  lanes: number;
  weightScale?: number;
}

export const REGIONAL_ROAD_NODES: RegionalRoadNode[] = [
  { id: 'mchinjiWestJunction', x: -260, z: -405, label: 'Mchinji Western Junction', routeHint: 'service', corridorHint: 'mchinji' },
  { id: 'mchinjiFreightTurn', x: -365, z: -450, label: 'Mchinji Freight Turn', routeHint: 'service', corridorHint: 'mchinji' },
  { id: 'mchinjiGateway', x: -465, z: -480, label: 'Mchinji Gateway', routeHint: 'service', corridorHint: 'mchinji' },
  { id: 'dowaRuralJunction', x: -185, z: -475, label: 'Dowa Rural Junction', routeHint: 'market', corridorHint: 'dowa' },
  { id: 'mponelaTradingCentre', x: -215, z: -565, label: 'Mponela Trading Centre', routeHint: 'market', corridorHint: 'dowa' },
  { id: 'dowaGateway', x: -226, z: -650, label: 'Dowa Trading Centre', routeHint: 'market', corridorHint: 'dowa' },
  { id: 'dedzaApproach', x: 18, z: 535, label: 'Dedza Approach', routeHint: 'boulevard', corridorHint: 'dedza' },
  { id: 'dedzaGateway', x: 0, z: 615, label: 'Dedza Highlands Gateway', routeHint: 'boulevard', corridorHint: 'dedza' },
  { id: 'nkhomaMission', x: -105, z: 700, label: 'Nkhoma Mission Road', routeHint: 'service', corridorHint: 'dedza' },
  { id: 'salimaGateway', x: 365, z: 310, label: 'Salima Lakeshore Gateway', routeHint: 'market', corridorHint: 'salima' },
  { id: 'chipokaJunction', x: 455, z: 390, label: 'Chipoka Road Junction', routeHint: 'market', corridorHint: 'salima' },
  { id: 'lifuwuTradingCentre', x: 555, z: 475, label: 'Lifuwu Trading Centre', routeHint: 'service', corridorHint: 'salima' },
];

export const REGIONAL_ROAD_EDGES: RegionalRoadEdge[] = [
  { from: 'northWestOuter', to: 'mchinjiWestJunction', route: 'service', roadClass: 'primary', speedLimitKmh: 90, width: 13, lanes: 2 },
  { from: 'mchinjiWestJunction', to: 'mchinjiFreightTurn', route: 'service', roadClass: 'primary', speedLimitKmh: 90, width: 13, lanes: 2 },
  { from: 'mchinjiFreightTurn', to: 'mchinjiGateway', route: 'service', roadClass: 'secondary', speedLimitKmh: 70, width: 10, lanes: 2 },
  { from: 'northWestOuter', to: 'dowaRuralJunction', route: 'market', roadClass: 'primary', speedLimitKmh: 90, width: 13, lanes: 2 },
  { from: 'dowaRuralJunction', to: 'mponelaTradingCentre', route: 'market', roadClass: 'secondary', speedLimitKmh: 70, width: 10, lanes: 2 },
  { from: 'mponelaTradingCentre', to: 'dowaGateway', route: 'market', roadClass: 'secondary', speedLimitKmh: 60, width: 9, lanes: 2 },
  { from: 'southgateMain', to: 'dedzaApproach', route: 'boulevard', roadClass: 'primary', speedLimitKmh: 90, width: 13, lanes: 2 },
  { from: 'dedzaApproach', to: 'dedzaGateway', route: 'boulevard', roadClass: 'secondary', speedLimitKmh: 70, width: 10, lanes: 2 },
  { from: 'dedzaGateway', to: 'nkhomaMission', route: 'service', roadClass: 'gravel', speedLimitKmh: 45, width: 7, lanes: 1 },
  { from: 'eastOuterCross', to: 'salimaGateway', route: 'market', roadClass: 'primary', speedLimitKmh: 80, width: 12, lanes: 2 },
  { from: 'salimaGateway', to: 'chipokaJunction', route: 'market', roadClass: 'secondary', speedLimitKmh: 65, width: 9, lanes: 2 },
  { from: 'chipokaJunction', to: 'lifuwuTradingCentre', route: 'service', roadClass: 'gravel', speedLimitKmh: 40, width: 7, lanes: 1 },
];

const REGIONAL_ANCHORS: RegionalRoadNode[] = [
  { id: 'northWestOuter', x: -145, z: -355, label: 'Northern Western Avenue', routeHint: 'service', corridorHint: 'mchinji-dowa' },
  { id: 'southgateMain', x: 0, z: 458, label: 'Southgate M1 Interchange', routeHint: 'boulevard', corridorHint: 'dedza' },
  { id: 'eastOuterCross', x: 365, z: 260, label: 'Eastern Outer Boulevard Junction', routeHint: 'market', corridorHint: 'salima' },
];
const ALL_REGIONAL_NODES = [...REGIONAL_ANCHORS, ...REGIONAL_ROAD_NODES];
export const REGIONAL_ROAD_SEGMENTS = REGIONAL_ROAD_EDGES.map((edge) => ({
  ...edge,
  start: ALL_REGIONAL_NODES.find((node) => node.id === edge.from) ?? null,
  end: ALL_REGIONAL_NODES.find((node) => node.id === edge.to) ?? null,
}));

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
export function distanceToRegionalRoad(x: number, z: number, edge: RegionalRoadEdge, nodes: ReadonlyMap<string, {x:number;z:number}>): number {
  const a = nodes.get(edge.from), b = nodes.get(edge.to);
  if (!a || !b) return Infinity;
  const dx = b.x-a.x, dz = b.z-a.z, lengthSq = dx*dx+dz*dz || 1;
  const t = clamp(((x-a.x)*dx+(z-a.z)*dz)/lengthSq,0,1);
  return Math.hypot(x-(a.x+dx*t),z-(a.z+dz*t));
}
export function getRegionalRoadAt(x: number, z: number, margin = 0): RegionalRoadEdge | null {
  const nodes = new Map<string,{x:number;z:number}>();
  for (const node of ALL_REGIONAL_NODES) nodes.set(node.id,node);
  for (const edge of REGIONAL_ROAD_EDGES) {
    if (distanceToRegionalRoad(x,z,edge,nodes) <= edge.width*0.5+margin) return edge;
  }
  return null;
}
