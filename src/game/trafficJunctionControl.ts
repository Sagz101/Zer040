import { CITY_SIGNAL_JUNCTIONS } from './cityNetwork';
import type { CityTrafficApproach, CitySignalAspect, CityTrafficRoute } from './cityTrafficControl';
import { DISTRICT_GRAPH_NODES } from './districtRoadGraph';

export type JunctionMovement = 'left' | 'through' | 'right';
export interface JunctionMovementPlan {
  junctionId: string;
  x: number;
  z: number;
  approach: CityTrafficApproach;
  movement: JunctionMovement;
  routeNodeIndex: number;
  targetLaneOffset: number;
}
export interface JunctionSignalDirective {
  speedLimit: number;
  mustStop: boolean;
  distanceToStopLine: number;
  aspect: CitySignalAspect;
}
const NODES = new Map(DISTRICT_GRAPH_NODES.map((node) => [node.id, node]));
const clamp = (v:number,min:number,max:number) => Math.max(min,Math.min(max,v));

function turnMovement(ax:number,az:number,bx:number,bz:number): JunctionMovement {
  const aLength = Math.hypot(ax, az) || 1;
  const bLength = Math.hypot(bx, bz) || 1;
  const cross = (ax * bz - az * bx) / (aLength * bLength);
  const dot = (ax * bx + az * bz) / (aLength * bLength);
  if (dot < -0.72) return 'through';
  // World Z increases southwards: positive cross is a right turn.
  // Normalising avoids treating short urban links as near-180-degree turns.
  if (cross > 0.18) return 'right';
  if (cross < -0.18) return 'left';
  return 'through';
}

/** Find the next signalised junction on the assigned route and classify the planned turn. */
export function getNextJunctionMovement(
  route: CityTrafficRoute | undefined,
  currentNodeIndex: number,
  x: number,
  z: number,
  laneSign: 1 | -1,
): JunctionMovementPlan | null {
  if (!route || route.nodeIds.length < 3) return null;
  let best: JunctionMovementPlan | null = null;
  let bestDistance = Infinity;
  for (const signal of CITY_SIGNAL_JUNCTIONS) {
    let routeIndex = -1;
    let nodeDistance = Infinity;
    for (let i = Math.max(1, currentNodeIndex + 1); i < route.nodeIds.length - 1; i++) {
      const node = NODES.get(route.nodeIds[i]);
      if (!node) continue;
      const d = Math.hypot(node.x - signal.x, node.z - signal.z);
      if (d < nodeDistance) { nodeDistance = d; routeIndex = i; }
    }
    if (routeIndex < 1 || nodeDistance > 38) continue;
    const node = NODES.get(route.nodeIds[routeIndex]);
    const previous = NODES.get(route.nodeIds[routeIndex - 1]);
    const next = NODES.get(route.nodeIds[routeIndex + 1]);
    if (!node || !previous || !next) continue;
    const distance = Math.hypot(signal.x - x, signal.z - z);
    if (distance > 58 || distance >= bestDistance) continue;
    const inX = node.x - previous.x;
    const inZ = node.z - previous.z;
    const outX = next.x - node.x;
    const outZ = next.z - node.z;
    const movement = turnMovement(inX, inZ, outX, outZ);
    const approach: CityTrafficApproach = Math.abs(inX) > Math.abs(inZ) ? 'eastWest' : 'northSouth';
    // Nearside lane for left turns, offside lane for right turns; through traffic
    // uses the centre lane on multi-lane roads. All offsets remain on the correct
    // left-hand-traffic carriageway.
    const targetLaneOffset = movement === 'left'
      ? laneSign * 3.5
      : movement === 'right'
        ? laneSign * 6.8
        : laneSign * 5.2;
    best = { junctionId: signal.id, x: signal.x, z: signal.z, approach, movement, routeNodeIndex: routeIndex, targetLaneOffset };
    bestDistance = distance;
  }
  return best;
}

/**
 * Signal-aware approach control. Vehicles brake progressively to a stop line,
 * rather than freezing at arbitrary distance when the signal changes.
 */

export interface JunctionExitBody {
  x: number;
  z: number;
  speed: number;
  elevation?: number;
}

/** Hold at the stop line when the routed downstream exit lane is occupied. */
export function isJunctionExitBlocked(
  route: CityTrafficRoute | undefined,
  movement: JunctionMovementPlan,
  bodies: readonly JunctionExitBody[],
  selfIndex = -1,
): boolean {
  if (!route || route.nodeIds[movement.routeNodeIndex] === undefined) return false;
  const junctionNode = NODES.get(route.nodeIds[movement.routeNodeIndex]);
  const exitNode = NODES.get(route.nodeIds[movement.routeNodeIndex + 1]);
  if (!junctionNode || !exitNode) return false;

  const dx = exitNode.x - junctionNode.x;
  const dz = exitNode.z - junctionNode.z;
  const length = Math.hypot(dx, dz);
  if (length < 1) return false;
  const forwardX = dx / length;
  const forwardZ = dz / length;
  const referenceElevation = bodies[selfIndex]?.elevation;

  for (let i = 0; i < bodies.length; i++) {
    if (i === selfIndex) continue;
    const body = bodies[i];
    if (referenceElevation !== undefined && body.elevation !== undefined &&
      Math.abs(body.elevation - referenceElevation) > 2.6) continue;
    const offsetX = body.x - junctionNode.x;
    const offsetZ = body.z - junctionNode.z;
    const along = offsetX * forwardX + offsetZ * forwardZ;
    if (along < -1.5) continue;
    const lateral = Math.abs(offsetX * -forwardZ + offsetZ * forwardX);
    if (lateral > 4.6) continue;
    const requiredGap = Math.max(9, Math.min(19, body.speed * 1.15 + 6));
    if (along <= requiredGap) return true;
  }

  // A clear first few metres are not enough when a queue is trapped at the
  // next signal. Detect a stopped vehicle at that downstream stop line along
  // the same corridor, including a short continuation beyond the route node.
  // This prevents a vehicle entering the first junction only to stop inside it.
  const downstreamSignals = CITY_SIGNAL_JUNCTIONS.filter((signal) => {
    const offsetX = signal.x - junctionNode.x;
    const offsetZ = signal.z - junctionNode.z;
    const along = offsetX * forwardX + offsetZ * forwardZ;
    const lateral = Math.abs(offsetX * -forwardZ + offsetZ * forwardX);
    return along > length - 8 && along <= length + 62 && lateral <= 7.5;
  });
  for (const signal of downstreamSignals) {
    for (let i = 0; i < bodies.length; i++) {
      if (i === selfIndex) continue;
      const body = bodies[i];
      if (referenceElevation !== undefined && body.elevation !== undefined &&
        Math.abs(body.elevation - referenceElevation) > 2.6) continue;
      if (body.speed > 2.2) continue;
      const dxToSignal = body.x - signal.x;
      const dzToSignal = body.z - signal.z;
      const alongFromSignal = dxToSignal * forwardX + dzToSignal * forwardZ;
      const lateralFromSignal = Math.abs(dxToSignal * -forwardZ + dzToSignal * forwardX);
      if (alongFromSignal >= -17 && alongFromSignal <= 3 && lateralFromSignal <= 4.6) return true;
    }
  }
  return false;
}

export function getJunctionSignalDirective(
  x:number,z:number,heading:number,speed:number,aspect:CitySignalAspect,
  junctionX:number,junctionZ:number,vehicleHalfLength=2.4,
): JunctionSignalDirective {
  const forwardX = -Math.sin(heading);
  const forwardZ = -Math.cos(heading);
  const along = (junctionX-x)*forwardX + (junctionZ-z)*forwardZ;
  const distanceToStopLine = along - (vehicleHalfLength + 5.2);
  if (aspect === 'green' || distanceToStopLine < -2) {
    return { speedLimit: Infinity, mustStop: false, distanceToStopLine, aspect };
  }
  const available = Math.max(0,distanceToStopLine);
  const speedLimit = Math.sqrt(2 * 5.2 * available);
  return {
    speedLimit: clamp(speedLimit,0,Math.max(0,speed)),
    mustStop: available < 0.35 || (available < 1.1 && speed < 1.2),
    distanceToStopLine,
    aspect,
  };
}
