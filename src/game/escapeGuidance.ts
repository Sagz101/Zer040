import { EscapeCoverKind, EscapeGuidance } from '../types/game';
import { CROSS_CONNECTORS, eastbankRouteX, westernFreightX } from './cityNetwork';
import {
  DISTRICT_GRAPH_EDGES,
  DISTRICT_GRAPH_NODES,
  nearestDistrictNode,
} from './districtRoadGraph';
import { isInSpotterCover, PoliceAwarenessState } from './policeBeliefSystem';
import {
  bonusBranchX,
  CANOPY_ZONES,
  hillsLoopX,
  lakeshoreLoopX,
  roadCenterX,
} from './worldData';

export type PursuerThreatKind =
  | 'police'
  | 'directorate'
  | 'hoverPolice'
  | 'hoverDirectorate'
  | 'roadblock'
  | 'officerFoot'
  | 'military';

export interface PursuerThreat {
  x: number;
  z: number;
  kind: PursuerThreatKind;
}

export interface SpareCarCandidate {
  id?: string;
  label: string;
  x: number;
  z: number;
}

export interface EscapePlanInput {
  playerX: number;
  playerZ: number;
  onFoot: boolean;
  carDisabled?: boolean;
  pursuitLevel: 0 | 1 | 2 | 3;
  plateAlertActive: boolean;
  policeAwareness?: PoliceAwarenessState;
  inCoverNow?: boolean;
  pursuers: PursuerThreat[];
  beliefHotspots?: Array<{ x: number; z: number; prob: number }>;
  spareCars?: SpareCarCandidate[];
}

export interface EscapeAnchor {
  id: string;
  x: number;
  z: number;
  labelEn: string;
  labelNy: string;
  coverKind: EscapeCoverKind;
  decayBonus: number;
}

export interface StaticEscapeCorridor {
  id: string;
  labelEn: string;
  labelNy: string;
  waypoints: Array<[number, number]>;
}

const CANOPY_LABELS_NY: Record<string, string> = {
  'M1 Acacia Grove': 'Mitengo ya Acacia pa M1',
  'Blantyre Pine Bend': 'Mitengo ya Paini ku Blantyre',
  'Hillside Eucalyptus Stand': 'Mitengo ya Bulugamu Mapiri',
  'Lakeshore Palms': 'Mitengo ya Kanjedza Nyanja',
  'Tea Estate Shade': 'Mthunzi wa Munda wa Tiyi',
};

export const ESCAPE_ANCHORS: EscapeAnchor[] = [
  // Tree canopies (2.2x pursuit decay + aerial spotter cover)
  ...CANOPY_ZONES.map((c, idx) => ({
    id: `canopy-${idx}`,
    x: c.x,
    z: c.z,
    labelEn: c.label,
    labelNy: CANOPY_LABELS_NY[c.label] ?? c.label,
    coverKind: 'canopy' as EscapeCoverKind,
    decayBonus: 2.2,
  })),
  // Structural aerial cover & garage bays (2.2x decay + spotter cover)
  {
    id: 'cover-capital-garage',
    x: 34,
    z: 350,
    labelEn: 'Capital Garage Cover Bay',
    labelNy: 'Garaji ya Capital (Chobisalira)',
    coverKind: 'garage',
    decayBonus: 2.2,
  },
  {
    id: 'cover-north-arch',
    x: 32,
    z: 324,
    labelEn: 'North Garage Arch',
    labelNy: 'Chipata cha Garaji Kumpoto',
    coverKind: 'garage',
    decayBonus: 2.15,
  },
  {
    id: 'cover-courier-yard',
    x: -74,
    z: 158,
    labelEn: 'West Rail Courier Shed',
    labelNy: 'Shedi ya Sitima Kumadzulo',
    coverKind: 'alley',
    decayBonus: 2.2,
  },
  {
    id: 'cover-west-overpass',
    x: -96,
    z: 115,
    labelEn: 'West Rail Overpass',
    labelNy: 'Mlatho wa Njanji Kumadzulo',
    coverKind: 'alley',
    decayBonus: 2.2,
  },
  {
    id: 'cover-weighbridge',
    x: 0,
    z: -240,
    labelEn: 'M1 Rail Overpass Canopy',
    labelNy: 'Denga la Mlatho pa M1',
    coverKind: 'corridor',
    decayBonus: 2.15,
  },
  // Low-sightline alleys & breakaway side corridors
  {
    id: 'alley-west-entry',
    x: -62,
    z: 260,
    labelEn: 'West Rail Service Entry',
    labelNy: 'Njira ya Njanji Kumadzulo',
    coverKind: 'alley',
    decayBonus: 1.65,
  },
  {
    id: 'alley-west-mid',
    x: -92,
    z: 215,
    labelEn: 'West Rail Cover Alley',
    labelNy: 'Msewu Wobisalira wa Njanji',
    coverKind: 'alley',
    decayBonus: 1.65,
  },
  {
    id: 'alley-west-freight',
    x: -94,
    z: 185,
    labelEn: 'West Rail Freight Junction',
    labelNy: 'Mpambano wa Katundu Kumadzulo',
    coverKind: 'alley',
    decayBonus: 1.65,
  },
  {
    id: 'alley-market-mid',
    x: 24,
    z: 292,
    labelEn: 'Market Street Side Alley',
    labelNy: 'Njira Yaung’ono ya Msika',
    coverKind: 'alley',
    decayBonus: 1.35,
  },
  {
    id: 'corridor-eastbank-bridge',
    x: 74,
    z: 240,
    labelEn: 'Eastbank River Bridge',
    labelNy: 'Mlatho wa Mtsinje Eastbank',
    coverKind: 'corridor',
    decayBonus: 1.45,
  },
  {
    id: 'corridor-eastbank-midtown',
    x: 84,
    z: 185,
    labelEn: 'Eastbank Garden Connector',
    labelNy: 'Njira ya Eastbank',
    coverKind: 'corridor',
    decayBonus: 1.4,
  },
  {
    id: 'corridor-eastbank-north',
    x: 88,
    z: 105,
    labelEn: 'Eastbank Waterfront Loop',
    labelNy: 'Msewu wa Mtsinje Kum’mawa',
    coverKind: 'corridor',
    decayBonus: 1.4,
  },
  {
    id: 'corridor-southgate-west',
    x: -62,
    z: 345,
    labelEn: 'Southgate West Bypass',
    labelNy: 'Njira ya Southgate Kumadzulo',
    coverKind: 'corridor',
    decayBonus: 1.25,
  },
  {
    id: 'corridor-southgate-south',
    x: 0,
    z: 420,
    labelEn: 'Southgate Outer Loop',
    labelNy: 'Msewu wa Southgate Kummwera',
    coverKind: 'corridor',
    decayBonus: 1.2,
  },
  {
    id: 'corridor-hills-loop',
    x: hillsLoopX(-30),
    z: -30,
    labelEn: 'Blantyre Ridge Turnoff',
    labelNy: 'Msewu wa Mapiri a Blantyre',
    coverKind: 'corridor',
    decayBonus: 1.5,
  },
  {
    id: 'corridor-lakeshore-loop',
    x: lakeshoreLoopX(-60),
    z: -60,
    labelEn: 'Lakeshore Gravel Escape',
    labelNy: 'Njira ya Nyanja',
    coverKind: 'corridor',
    decayBonus: 1.45,
  },
  {
    id: 'corridor-bonus-branch',
    x: bonusBranchX(-250),
    z: -250,
    labelEn: 'Highlands Bonus Bypass',
    labelNy: 'Njira Yozungulira Mapiri',
    coverKind: 'corridor',
    decayBonus: 1.55,
  },
  {
    id: 'airstrip-chisamba',
    x: 0,
    z: -355,
    labelEn: 'Chisamba Airstrip Gate',
    labelNy: 'Chipata cha Bwalo la Chisamba',
    coverKind: 'airstrip',
    decayBonus: 1.3,
  },
];

export const STATIC_ESCAPE_CORRIDORS: StaticEscapeCorridor[] = [
  {
    id: 'esc_west_rail',
    labelEn: 'West Rail Low-Sightline Cover',
    labelNy: 'Njira Yobisala ya Njanji',
    waypoints: [
      [0, 260],
      [-62, 260],
      [-92, 215],
      [-94, 185],
      [-74, 158],
      [-96, 115],
      [0, 45],
    ],
  },
  {
    id: 'esc_market_eastbank',
    labelEn: 'Market Alley -> Eastbank Bridge',
    labelNy: 'Msika -> Mlatho wa Eastbank',
    waypoints: [
      [34, 350],
      [24, 292],
      [28, 260],
      [74, 240],
      [84, 185],
      [88, 95],
      [0, -18],
    ],
  },
  {
    id: 'esc_hills_canopy',
    labelEn: 'Blantyre Ridge Canopy Loop',
    labelNy: 'Mitengo ya Mapiri a Blantyre',
    waypoints: [
      [-96, 115],
      [hillsLoopX(70) - 6, 70],
      [hillsLoopX(-30), -30],
      [hillsLoopX(-110) - 5, -110],
      [0, -240],
    ],
  },
  {
    id: 'esc_highlands_bypass',
    labelEn: 'Southern Highlands Bypass -> Chisamba',
    labelNy: 'Njira ya Mapiri -> Chisamba',
    waypoints: [
      [0, -170],
      [bonusBranchX(-214), -214],
      [bonusBranchX(-260), -260],
      [bonusBranchX(-310), -310],
      [0, -355],
    ],
  },
];

function pointToSegmentDist(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): number {
  const vx = bx - ax;
  const vz = bz - az;
  const lenSq = vx * vx + vz * vz;
  if (lenSq < 1e-4) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / lenSq));
  const cx = ax + vx * t;
  const cz = az + vz * t;
  return Math.hypot(px - cx, pz - cz);
}

function getThreatWeight(kind: PursuerThreatKind): number {
  switch (kind) {
    case 'directorate':
      return 1.35;
    case 'police':
      return 1.3;
    case 'roadblock':
      return 1.45;
    case 'hoverDirectorate':
    case 'hoverPolice':
      return 1.2;
    case 'military':
      return 1.25;
    default:
      return 1.0;
  }
}

const NODE_MAP = Object.fromEntries(DISTRICT_GRAPH_NODES.map((n) => [n.id, n]));
const GRAPH_ADJ: Record<string, Array<{ to: string; dist: number; ax: number; az: number; bx: number; bz: number }>> =
  {};
for (const n of DISTRICT_GRAPH_NODES) GRAPH_ADJ[n.id] = [];
for (const e of DISTRICT_GRAPH_EDGES) {
  const a = NODE_MAP[e.from];
  const b = NODE_MAP[e.to];
  if (!a || !b) continue;
  const dist = Math.hypot(b.x - a.x, b.z - a.z) * (e.weightScale ?? 1);
  GRAPH_ADJ[a.id].push({ to: b.id, dist, ax: a.x, az: a.z, bx: b.x, bz: b.z });
  GRAPH_ADJ[b.id].push({ to: a.id, dist, ax: b.x, az: b.z, bx: a.x, bz: a.z });
}

function findThreatAwareDistrictPath(
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  pursuers: PursuerThreat[],
): Array<[number, number]> {
  const startNode = nearestDistrictNode(startX, startZ);
  const goalNode = nearestDistrictNode(targetX, targetZ);

  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  for (const n of DISTRICT_GRAPH_NODES) {
    dist[n.id] = Infinity;
    prev[n.id] = null;
  }
  dist[startNode.id] = 0;

  while (visited.size < DISTRICT_GRAPH_NODES.length) {
    let cur: string | null = null;
    let curDist = Infinity;
    for (const n of DISTRICT_GRAPH_NODES) {
      if (!visited.has(n.id) && dist[n.id] < curDist) {
        curDist = dist[n.id];
        cur = n.id;
      }
    }
    if (!cur || cur === goalNode.id) break;
    visited.add(cur);

    for (const edge of GRAPH_ADJ[cur]) {
      if (visited.has(edge.to)) continue;
      let threatPenalty = 0;
      for (let i = 0; i < pursuers.length; i++) {
        const p = pursuers[i];
        const segD = pointToSegmentDist(p.x, p.z, edge.ax, edge.az, edge.bx, edge.bz);
        if (segD < 38) {
          threatPenalty += (38 - segD) * 16 * getThreatWeight(p.kind);
        }
      }
      const alt = curDist + edge.dist + threatPenalty;
      if (alt < dist[edge.to]) {
        dist[edge.to] = alt;
        prev[edge.to] = cur;
      }
    }
  }

  const chain: Array<[number, number]> = [[startX, startZ]];
  const nodeChain: Array<{ x: number; z: number }> = [];
  let step: string | null = goalNode.id;
  while (step) {
    const node = NODE_MAP[step];
    if (node) nodeChain.unshift({ x: node.x, z: node.z });
    step = prev[step];
  }
  for (let i = 0; i < nodeChain.length; i++) {
    const pt = nodeChain[i];
    const last = chain[chain.length - 1];
    if (Math.hypot(pt.x - last[0], pt.z - last[1]) > 8) {
      chain.push([pt.x, pt.z]);
    }
  }
  const tail = chain[chain.length - 1];
  if (Math.hypot(targetX - tail[0], targetZ - tail[1]) > 6) {
    chain.push([targetX, targetZ]);
  }
  return chain;
}

function sampleCorridorX(targetX: number, targetZ: number, z: number): number {
  if (targetX < -100 && targetZ <= 160 && targetZ >= -240 && z <= 160 && z >= -240) {
    return hillsLoopX(z);
  }
  if (targetX > 95 && targetZ <= 140 && targetZ >= -240 && z <= 140 && z >= -240) {
    return lakeshoreLoopX(z);
  }
  if (targetZ <= -170 && targetZ >= -335 && targetX > roadCenterX(targetZ) + 18 && z <= -170 && z >= -335) {
    return bonusBranchX(z);
  }
  if (targetX < -42 && z >= -20 && z <= 260) {
    return westernFreightX(z);
  }
  if (targetX > 42 && z >= -20 && z <= 250) {
    return eastbankRouteX(z);
  }
  return roadCenterX(z);
}

function pickCrossConnectorZ(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  pursuers: PursuerThreat[],
): number | null {
  let bestZ: number | null = null;
  let bestScore = Infinity;
  const minSpanX = Math.min(px, targetX);
  const maxSpanX = Math.max(px, targetX);

  for (let i = 0; i < CROSS_CONNECTORS.length; i++) {
    const conn = CROSS_CONNECTORS[i];
    if (conn.minX > minSpanX + 24 || conn.maxX < maxSpanX - 24) continue;
    let cost = Math.abs(pz - conn.z) + Math.abs(targetZ - conn.z);
    for (let j = 0; j < pursuers.length; j++) {
      const p = pursuers[j];
      const d = pointToSegmentDist(p.x, p.z, px, conn.z, targetX, conn.z);
      if (d < 36) cost += (36 - d) * 14;
    }
    if (cost < bestScore) {
      bestScore = cost;
      bestZ = conn.z;
    }
  }
  return bestZ;
}

function buildEscapeWaypoints(
  px: number,
  pz: number,
  targetX: number,
  targetZ: number,
  pursuers: PursuerThreat[],
): Array<[number, number]> {
  const inOpeningStart = pz >= 28 && pz <= 425 && Math.abs(px) <= 140;
  const inOpeningEnd = targetZ >= 28 && targetZ <= 425 && Math.abs(targetX) <= 140;
  if (inOpeningStart && inOpeningEnd) {
    return findThreatAwareDistrictPath(px, pz, targetX, targetZ, pursuers);
  }

  const pts: Array<[number, number]> = [[px, pz]];
  let curZ = pz;

  // If moving across corridors, snap via an east-west cross-connector when available
  if (Math.abs(targetX - px) > 45 && pz >= -125 && pz <= 425) {
    const connZ = pickCrossConnectorZ(px, pz, targetX, targetZ, pursuers);
    if (connZ !== null && Math.abs(connZ - pz) < 200) {
      if (Math.abs(connZ - pz) > 10) {
        pts.push([px, connZ]);
      }
      const turnX = sampleCorridorX(targetX, targetZ, connZ);
      if (Math.hypot(turnX - pts[pts.length - 1][0], connZ - pts[pts.length - 1][1]) > 10) {
        pts.push([turnX, connZ]);
      }
      curZ = connZ;
    }
  }

  const dz = targetZ - curZ;
  const steps = Math.min(6, Math.max(1, Math.round(Math.abs(dz) / 48)));
  for (let i = 1; i < steps; i++) {
    const u = i / steps;
    const sz = curZ + dz * u;
    const sx = sampleCorridorX(targetX, targetZ, sz);
    const last = pts[pts.length - 1];
    if (Math.hypot(sx - last[0], sz - last[1]) > 10) {
      pts.push([Math.round(sx * 10) / 10, Math.round(sz * 10) / 10]);
    }
  }

  const tail = pts[pts.length - 1];
  if (Math.hypot(targetX - tail[0], targetZ - tail[1]) > 5) {
    pts.push([targetX, targetZ]);
  } else if (pts.length === 1) {
    pts.push([targetX, targetZ]);
  }
  return pts;
}

interface ScoredCandidate {
  id: string;
  x: number;
  z: number;
  labelEn: string;
  labelNy: string;
  coverKind: EscapeCoverKind;
  score: number;
  waypoints: Array<[number, number]>;
}

/**
 * Derives concise, position-aware escape route instructions (e.g. "Take M1 North",
 * "Cut Through Alley", "Cross Eastbank River Bridge") from the driver's current coordinates
 * and chosen breakaway route.
 */
export function resolveEscapeActionCue(params: {
  playerX: number;
  playerZ: number;
  onFoot: boolean;
  guidance: Pick<
    EscapeGuidance,
    'inCoverNow' | 'targetX' | 'targetZ' | 'targetLabelEn' | 'coverKind' | 'distM' | 'waypoints'
  >;
}): { actionCueEn: string; actionCueNy: string } {
  const { playerX, playerZ, onFoot, guidance } = params;
  const { inCoverNow, targetX, targetZ, coverKind, distM, waypoints } = guidance;

  if (inCoverNow && distM <= 16) {
    if (coverKind === 'canopy') {
      return { actionCueEn: 'Hold Canopy Cover', actionCueNy: 'Bisalani Pansi pa Mitengo' };
    }
    if (coverKind === 'garage') {
      return { actionCueEn: 'Hold Cover Inside Garage', actionCueNy: 'Bisalani m’Garaji' };
    }
    return { actionCueEn: 'Hold Tactical Cover', actionCueNy: 'Bisalani Pomwepa' };
  }

  if (coverKind === 'spareCar') {
    return onFoot
      ? { actionCueEn: 'Sprint to Spare Car', actionCueNy: 'Thamangirani ku Galimoto Yina' }
      : { actionCueEn: 'Switch to Spare Car', actionCueNy: 'Sinthani Galimoto' };
  }

  if (coverKind === 'canopy') {
    if (distM <= 55) {
      return { actionCueEn: 'Duck Under Tree Canopy', actionCueNy: 'Bisalani Pansi pa Mitengo' };
    }
    if (targetX < -95) {
      return { actionCueEn: 'Cut West to Pine Canopy', actionCueNy: 'Thawirani ku Mitengo ya Mapiri' };
    }
    return { actionCueEn: 'Head for Tree Canopy', actionCueNy: 'Pitani Pansi pa Mitengo' };
  }

  if (coverKind === 'garage') {
    return { actionCueEn: 'Slip Into Covered Garage', actionCueNy: 'Lowani m’Garaji Yobisala' };
  }

  const nextPt = waypoints?.[1] ?? [targetX, targetZ];

  if (coverKind === 'alley') {
    if (Math.abs(playerX) < 35 && Math.abs(targetX) >= 20) {
      return {
        actionCueEn: onFoot ? 'Cut Through Alley on Foot' : 'Cut Through Alley',
        actionCueNy: 'Dulani m’Njira Yaung’ono',
      };
    }
    if (playerX <= -40 && targetX <= -40) {
      if (nextPt[1] < playerZ - 12) {
        return { actionCueEn: 'Take West Rail North', actionCueNy: 'Yendani Njira ya Njanji Kumpoto' };
      }
      return { actionCueEn: 'Follow West Rail Alley', actionCueNy: 'Tsatirani Njira ya Njanji' };
    }
    return { actionCueEn: 'Cut Through Side Alley', actionCueNy: 'Dulani m’Njira Yaung’ono' };
  }

  if (coverKind === 'airstrip') {
    return { actionCueEn: 'Take M1 North to Chisamba', actionCueNy: 'Yendani M1 Kumpoto ku Chisamba' };
  }

  if (targetX >= 55 && targetZ >= 60 && targetZ <= 265) {
    if (playerX < 55) {
      return { actionCueEn: 'Cross Eastbank River Bridge', actionCueNy: 'Wolokani Mlatho wa Eastbank' };
    }
    if (targetZ < playerZ - 15) {
      return { actionCueEn: 'Take Eastbank North', actionCueNy: 'Yendani Eastbank Kumpoto' };
    }
    return { actionCueEn: 'Follow Eastbank Waterfront', actionCueNy: 'Tsatirani Msewu wa Eastbank' };
  }

  if (targetX < -100 && targetZ <= 160 && targetZ >= -240) {
    return { actionCueEn: 'Break West on Blantyre Ridge', actionCueNy: 'Thawirani Kumadzulo Mapiri' };
  }

  if (targetX > 95 && targetZ <= 140 && targetZ >= -240) {
    return { actionCueEn: 'Take Lakeshore Gravel Loop', actionCueNy: 'Yendani Njira ya Nyanja' };
  }

  if (targetZ <= -165 && targetX > 25) {
    return { actionCueEn: 'Take Highlands Bonus Bypass', actionCueNy: 'Yendani Njira ya Mapiri' };
  }

  if (targetZ >= 335) {
    return { actionCueEn: 'Take Southgate Outer Loop', actionCueNy: 'Yendani Msewu wa Southgate' };
  }

  if (Math.abs(targetX) <= 35 && targetZ < playerZ - 20) {
    return { actionCueEn: 'Take M1 North', actionCueNy: 'Yendani pa M1 Kumpoto' };
  }

  if (Math.abs(targetX) <= 35 && targetZ > playerZ + 20) {
    return { actionCueEn: 'Break South on M1', actionCueNy: 'Thawirani Kummwera pa M1' };
  }

  return {
    actionCueEn: `Take ${guidance.targetLabelEn}`,
    actionCueNy: `Yendani ku ${guidance.targetLabelEn}`,
  };
}

/**
 * Pure deterministic escape route solver for the Driver role.
 * Ranks refuges (tree canopies, spotter bays, low-sightline side alleys, off-corridor loops,
 * and spare getaway cars when on foot) away from active Police 990 and 040 Directorate units.
 */
export function computeDriverEscapePlan(input: EscapePlanInput): EscapeGuidance | undefined {
  const {
    playerX,
    playerZ,
    onFoot,
    carDisabled = false,
    pursuitLevel,
    plateAlertActive,
    policeAwareness = 'unaware',
    pursuers,
    beliefHotspots = [],
    spareCars = [],
  } = input;

  let minPlayerThreatDist = Infinity;
  for (let i = 0; i < pursuers.length; i++) {
    const d = Math.hypot(pursuers[i].x - playerX, pursuers[i].z - playerZ);
    if (d < minPlayerThreatDist) minPlayerThreatDist = d;
  }

  const needsEscape =
    pursuitLevel > 0 ||
    plateAlertActive ||
    policeAwareness === 'alerted' ||
    policeAwareness === 'searching' ||
    minPlayerThreatDist <= 140;

  if (!needsEscape) return undefined;

  const inCoverNow = Boolean(input.inCoverNow || isInSpotterCover(playerX, playerZ));

  const urgency: EscapeGuidance['urgency'] =
    pursuitLevel > 0 ||
    policeAwareness === 'alerted' ||
    policeAwareness === 'searching' ||
    minPlayerThreatDist < 80
      ? 'evade'
      : plateAlertActive
        ? 'plateAlert'
        : 'precaution';

  // Compute inverse-distance-weighted escape direction away from active 990/040 threats
  let repX = 0;
  let repZ = 0;
  for (let i = 0; i < pursuers.length; i++) {
    const p = pursuers[i];
    const dx = playerX - p.x;
    const dz = playerZ - p.z;
    const d = Math.max(12, Math.hypot(dx, dz));
    const w = getThreatWeight(p.kind) / Math.pow(Math.max(18, d), 1.35);
    repX += (dx / d) * w;
    repZ += (dz / d) * w;
  }
  const repLen = Math.hypot(repX, repZ);
  const escDirX = repLen > 1e-5 ? repX / repLen : 0;
  const escDirZ = repLen > 1e-5 ? repZ / repLen : 0;

  const candidates: Array<EscapeAnchor> = [...ESCAPE_ANCHORS];
  if (onFoot || carDisabled) {
    for (let i = 0; i < spareCars.length; i++) {
      const sc = spareCars[i];
      candidates.push({
        id: sc.id ?? `spare-${i}`,
        x: sc.x,
        z: sc.z,
        labelEn: `Spare Car · ${sc.label}`,
        labelNy: `Galimoto Yina · ${sc.label}`,
        coverKind: 'spareCar',
        decayBonus: 2.35,
      });
    }
  }

  const scored: ScoredCandidate[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    const dx = c.x - playerX;
    const dz = c.z - playerZ;
    const dist = Math.hypot(dx, dz);

    // Filter out extremely distant anchors unless nothing closer exists (> 580m)
    if (dist > 580) continue;

    // Ideal escape leg length depends on whether on foot or driving
    const idealDist = onFoot ? 55 : 135;
    const distScore = 62 - Math.abs(dist - idealDist) * (onFoot ? 0.45 : 0.22);

    // Minimum clearance from 990 / 040 / roadblock at target
    let minEndThreatDist = Infinity;
    for (let j = 0; j < pursuers.length; j++) {
      const td = Math.hypot(c.x - pursuers[j].x, c.z - pursuers[j].z);
      if (td < minEndThreatDist) minEndThreatDist = td;
    }

    let endpointSafety = 0;
    if (Number.isFinite(minEndThreatDist)) {
      endpointSafety = Math.min(85, minEndThreatDist * 0.65);
      if (minEndThreatDist < 42) {
        endpointSafety -= (42 - minEndThreatDist) * 4.5;
      }
    }

    // Build candidate road-aware waypoints and check whether any segment cuts near a 990/040/roadblock
    const waypoints = buildEscapeWaypoints(playerX, playerZ, c.x, c.z, pursuers);
    let pathInterceptPenalty = 0;
    for (let s = 0; s < waypoints.length - 1; s++) {
      const [ax, az] = waypoints[s];
      const [bx, bz] = waypoints[s + 1];
      for (let j = 0; j < pursuers.length; j++) {
        const p = pursuers[j];
        const segD = pointToSegmentDist(p.x, p.z, ax, az, bx, bz);
        if (segD < 36) {
          // Only strongly penalize if the threat is between player and target or closer to path than start
          const distFromStart = Math.hypot(p.x - playerX, p.z - playerZ);
          if (segD < distFromStart - 4 || distFromStart < 50) {
            pathInterceptPenalty += (36 - segD) * 4.8 * getThreatWeight(p.kind);
          }
        }
      }
    }

    // Vector alignment away from pursuers
    let vecBonus = 0;
    if (repLen > 1e-5 && dist > 6) {
      const dot = (dx / dist) * escDirX + (dz / dist) * escDirZ;
      vecBonus = dot * 68;
    }

    // Penalize candidates inside active police belief search hotspots
    let hotspotPenalty = 0;
    for (let k = 0; k < beliefHotspots.length; k++) {
      const spot = beliefHotspots[k];
      const hd = Math.hypot(c.x - spot.x, c.z - spot.z);
      if (hd < 45) {
        hotspotPenalty += (45 - hd) * spot.prob * 1.8;
      }
    }

    // Strong hold-cover bias when already under canopy/spotter cover and pursuers are > 52m away
    let coverHoldBonus = 0;
    if (dist <= 16 && (c.coverKind === 'canopy' || c.coverKind === 'garage' || c.coverKind === 'alley')) {
      if (!Number.isFinite(minEndThreatDist) || minEndThreatDist >= 52) {
        coverHoldBonus = 85;
      } else {
        coverHoldBonus = -90; // Pursuer closing right onto current cover -> move!
      }
    } else if (dist < 14 && c.coverKind === 'corridor') {
      coverHoldBonus = -35; // Already at this generic corridor node; guide onward!
    }

    // Spare car priority when on foot or car disabled
    const spareBonus = c.coverKind === 'spareCar' && (onFoot || carDisabled) ? 54 : 0;

    // Small deterministic tie-breaker so identical states never flip randomly
    const tieBreaker = -i * 0.001;

    const totalScore =
      distScore +
      c.decayBonus * 26 +
      endpointSafety +
      vecBonus +
      coverHoldBonus +
      spareBonus -
      pathInterceptPenalty -
      hotspotPenalty +
      tieBreaker;

    scored.push({
      id: c.id,
      x: c.x,
      z: c.z,
      labelEn: c.labelEn,
      labelNy: c.labelNy,
      coverKind: c.coverKind,
      score: totalScore,
      waypoints,
    });
  }

  if (scored.length === 0) return undefined;

  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];

  // Pick a distinct secondary backup escape corridor pointing at least 55m away / different angle
  let altWaypoints: Array<[number, number]> | undefined;
  const bestDx = best.x - playerX;
  const bestDz = best.z - playerZ;
  const bestLen = Math.max(1, Math.hypot(bestDx, bestDz));
  for (let i = 1; i < scored.length; i++) {
    const alt = scored[i];
    if (Math.hypot(alt.x - best.x, alt.z - best.z) < 55) continue;
    const altDx = alt.x - playerX;
    const altDz = alt.z - playerZ;
    const altLen = Math.max(1, Math.hypot(altDx, altDz));
    const dot = (bestDx / bestLen) * (altDx / altLen) + (bestDz / bestLen) * (altDz / altLen);
    if (dot < 0.65) {
      altWaypoints = alt.waypoints;
      break;
    }
  }

  const dx = best.x - playerX;
  const dz = best.z - playerZ;
  const distM = Math.round(Math.hypot(dx, dz));
  const bearingDeg = (Math.round((Math.atan2(dx, -dz) * 180) / Math.PI) + 360) % 360;
  const { actionCueEn, actionCueNy } = resolveEscapeActionCue({
    playerX,
    playerZ,
    onFoot,
    guidance: {
      inCoverNow,
      targetX: best.x,
      targetZ: best.z,
      targetLabelEn: best.labelEn,
      coverKind: best.coverKind,
      distM,
      waypoints: best.waypoints,
    },
  });

  return {
    active: true,
    urgency,
    inCoverNow,
    targetX: best.x,
    targetZ: best.z,
    targetLabelEn: best.labelEn,
    targetLabelNy: best.labelNy,
    actionCueEn,
    actionCueNy,
    coverKind: best.coverKind,
    distM,
    bearingDeg,
    waypoints: best.waypoints,
    altWaypoints,
  };
}
