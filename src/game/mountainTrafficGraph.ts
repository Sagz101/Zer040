import type { Ch1EscapeRouteId } from '../types/game';
import { MOUNTAIN_POLYLINES } from './mountainRoads';

export interface MountainTrafficNode {
  id: string;
  x: number;
  z: number;
  label: string;
  routeHint: Ch1EscapeRouteId;
  corridorHint: string;
  regional: true;
}
export interface MountainTrafficEdge {
  from: string;
  to: string;
  route: Ch1EscapeRouteId;
  regionalClass: 'secondary' | 'gravel';
  speedLimitKmh: number;
  weightScale?: number;
}

const ANCHORS = new Map<string, { id: string; label: string }>([
  ['140,-760',{id:'northRingEast',label:'Northern Ring Eastern Junction'}],
  ['-145,-760',{id:'northRingWest',label:'Northern Ring Western Junction'}],
  ['-465,260',{id:'westFarCross',label:'Far Western Freight Junction'}],
  ['-465,540',{id:'westFarSouth',label:'Far Western Southern Bypass'}],
  ['365,690',{id:'southBypassEast',label:'Eastern Outer Ring South'}],
  ['0,690',{id:'southBypassCentre',label:'Southern Outer Ring Centre'}],
  ['365,260',{id:'eastOuterCross',label:'Eastern Outer Boulevard Junction'}],
  ['0,-830',{id:'chikangawaGateway',label:'Chikangawa Highland Gateway'}],
  ['25,985',{id:'mulanjeGateway',label:'Mulanje Highlands Gateway'}],
  ['895,-395',{id:'capeMaclearGateway',label:'Cape Maclear Coastal Gateway'}],
  ['-1020,-205',{id:'dedzaEscarpmentPass',label:'Dedza Escarpment Pass'}],
]);

const keyOf = (x:number,z:number) => `${Math.round(x*10)/10},${Math.round(z*10)/10}`;
const nodesByPosition = new Map<string, MountainTrafficNode>();
const edges: MountainTrafficEdge[] = [];
const routeHint = (surface:string): Ch1EscapeRouteId => surface === 'mountainGravel' ? 'service' : 'boulevard';

for (const route of MOUNTAIN_POLYLINES) {
  const chosen = new Set<number>([0, route.points.length - 1]);
  for (let i=3;i<route.points.length-1;i+=3) chosen.add(i);
  for (let i=7;i<route.points.length-1;i+=7) chosen.add(i);
  const indices = [...chosen].sort((a,b)=>a-b);
  const routeNodeIds:string[]=[];
  for (const index of indices) {
    const point=route.points[index], key=keyOf(point.x,point.z), anchor=ANCHORS.get(key);
    let node=nodesByPosition.get(key);
    if (!node) {
      node={
        id:anchor?.id ?? `mountain_${route.id}_${index}`,
        x:point.x,z:point.z,
        label:anchor?.label ?? route.nameEn,
        routeHint:routeHint(route.surface),
        corridorHint:route.id,
        regional:true,
      };
      nodesByPosition.set(key,node);
    }
    routeNodeIds.push(node.id);
  }
  for(let i=0;i<routeNodeIds.length-1;i++) {
    if(routeNodeIds[i]===routeNodeIds[i+1]) continue;
    edges.push({
      from:routeNodeIds[i],to:routeNodeIds[i+1],
      route:routeHint(route.surface),
      regionalClass:route.surface==='mountainGravel'?'gravel':'secondary',
      speedLimitKmh:route.speedLimitKmh,
    });
  }
}

const EXISTING_CITY_NODE_IDS = new Set(['northRingEast','northRingWest','westFarCross','westFarSouth','southBypassEast','southBypassCentre','eastOuterCross']);
export const MOUNTAIN_TRAFFIC_NODES: MountainTrafficNode[] = [...nodesByPosition.values()].filter((node) => !EXISTING_CITY_NODE_IDS.has(node.id));
export const MOUNTAIN_TRAFFIC_EDGES: MountainTrafficEdge[] = edges;
