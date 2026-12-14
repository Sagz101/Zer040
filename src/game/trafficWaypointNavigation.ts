import { DISTRICT_GRAPH_NODES } from './districtRoadGraph';
import type { CityTrafficRoute } from './cityTrafficControl';

export interface TrafficWaypointState {
  revision: number;
  nodeIndex: number;
  active: boolean;
  roundaboutActive?: boolean;
  roundaboutExited?: boolean;
  roundaboutExitX?: number;
  roundaboutExitZ?: number;
  roundaboutExitAngle?: number;
}

export interface TrafficWaypointStep {
  x: number;
  z: number;
  heading: number;
  nodeIndex: number;
  active: boolean;
  completed: boolean;
  speedLimit: number;
  state: TrafficWaypointState;
}

const NODE_BY_ID = new Map(DISTRICT_GRAPH_NODES.map((node) => [node.id, node]));
const LANE_OFFSET = 3.1;
const LOOKAHEAD_METRES = 8.5;
const ACTIVATION_RADIUS = 36;
const WAYPOINT_RADIUS = 5.5;
const ROUNDABOUT = { x: 0, z: 260, radius: 16.2, entryRadius: 23 };
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));


export interface RoundaboutExitBody {
  x: number;
  z: number;
  speed: number;
  elevation?: number;
}

/**
 * Tests the route-selected Capital Roundabout exit corridor. This is used on
 * the approach so a vehicle does not enter the circulating lane without space
 * to leave; unrelated approaches and grade-separated traffic are ignored.
 */
export function isRoundaboutExitBlocked(
  route: CityTrafficRoute | undefined,
  state: TrafficWaypointState | undefined,
  bodies: readonly RoundaboutExitBody[],
  selfIndex = -1,
): boolean {
  if (!route || !state) return false;
  const roundaboutIndex = route.nodeIds[state.nodeIndex] === 'capitalRoundabout'
    ? state.nodeIndex
    : route.nodeIds[state.nodeIndex + 1] === 'capitalRoundabout'
      ? state.nodeIndex + 1
      : -1;
  if (roundaboutIndex < 0 || state.roundaboutActive) return false;
  const exitNode = NODE_BY_ID.get(route.nodeIds[roundaboutIndex + 1]);
  if (!exitNode) return false;

  const dx = exitNode.x - ROUNDABOUT.x;
  const dz = exitNode.z - ROUNDABOUT.z;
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
    const offsetX = body.x - ROUNDABOUT.x;
    const offsetZ = body.z - ROUNDABOUT.z;
    const along = offsetX * forwardX + offsetZ * forwardZ;
    if (along < ROUNDABOUT.radius - 1 || along > ROUNDABOUT.radius + 23) continue;
    const lateral = Math.abs(offsetX * -forwardZ + offsetZ * forwardX);
    if (lateral > 4.8) continue;
    const requiredGap = Math.max(8, Math.min(18, body.speed * 1.1 + 6));
    if (along <= ROUNDABOUT.radius + requiredGap) return true;
  }
  return false;
}

function wrapAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function lanePoint(route: CityTrafficRoute, index: number): { x: number; z: number } | null {
  const node = NODE_BY_ID.get(route.nodeIds[index]);
  if (!node) return null;
  if (node.id === 'capitalRoundabout' && index > 0) {
    const previous = NODE_BY_ID.get(route.nodeIds[index - 1]);
    if (previous) {
      const dx = previous.x - ROUNDABOUT.x;
      const dz = previous.z - ROUNDABOUT.z;
      const length = Math.hypot(dx, dz) || 1;
      return {
        x: ROUNDABOUT.x + (dx / length) * ROUNDABOUT.entryRadius,
        z: ROUNDABOUT.z + (dz / length) * ROUNDABOUT.entryRadius,
      };
    }
  }
  const previous = index > 0 ? NODE_BY_ID.get(route.nodeIds[index - 1]) : undefined;
  const next = index + 1 < route.nodeIds.length ? NODE_BY_ID.get(route.nodeIds[index + 1]) : undefined;
  const normals: Array<{ x: number; z: number }> = [];
  if (previous) {
    const dx = node.x - previous.x;
    const dz = node.z - previous.z;
    const length = Math.hypot(dx, dz) || 1;
    normals.push({ x: dz / length, z: -dx / length });
  }
  if (next) {
    const dx = next.x - node.x;
    const dz = next.z - node.z;
    const length = Math.hypot(dx, dz) || 1;
    normals.push({ x: dz / length, z: -dx / length });
  }
  if (!normals.length) return { x: node.x, z: node.z };
  if (normals.length === 1) return { x: node.x + normals[0].x * LANE_OFFSET, z: node.z + normals[0].z * LANE_OFFSET };
  const mx = normals[0].x + normals[1].x;
  const mz = normals[0].z + normals[1].z;
  const magnitude = Math.hypot(mx, mz);
  if (magnitude < 0.08) return { x: node.x + normals[1].x * LANE_OFFSET, z: node.z + normals[1].z * LANE_OFFSET };
  const nx = mx / magnitude;
  const nz = mz / magnitude;
  const denominator = Math.max(0.35, Math.abs(nx * normals[1].x + nz * normals[1].z));
  const miter = Math.min(LANE_OFFSET * 1.8, LANE_OFFSET / denominator);
  return { x: node.x + nx * miter, z: node.z + nz * miter };
}

function roundaboutStep(
  route: CityTrafficRoute,
  x: number,
  z: number,
  heading: number,
  currentSpeed: number,
  dt: number,
  state: TrafficWaypointState,
): TrafficWaypointStep | null {
  const nextNode = NODE_BY_ID.get(route.nodeIds[state.nodeIndex + 1]);
  if (!nextNode) return null;
  const exitAngle = state.roundaboutExitAngle ?? Math.atan2(nextNode.z - ROUNDABOUT.z, nextNode.x - ROUNDABOUT.x);
  const dx = x - ROUNDABOUT.x;
  const dz = z - ROUNDABOUT.z;
  const radiusNow = Math.max(ROUNDABOUT.radius, Math.hypot(dx, dz));
  const angleNow = Math.atan2(dz, dx);
  const remainingClockwise = (angleNow - exitAngle + Math.PI * 2) % (Math.PI * 2);
  const safeDt = clamp(dt, 0, 0.1);
  const speedLimit = 6.2;
  const speed = Math.min(Math.max(0, currentSpeed), speedLimit);
  const angularStep = (speed / radiusNow) * safeDt;
  const exiting = remainingClockwise <= angularStep + 0.08;
  const angle = exiting ? exitAngle : angleNow - angularStep;
  const radius = exiting
    ? ROUNDABOUT.radius
    : Math.max(ROUNDABOUT.radius, radiusNow - Math.min(5 * safeDt, radiusNow - ROUNDABOUT.radius));
  const nextX = ROUNDABOUT.x + Math.cos(angle) * radius;
  const nextZ = ROUNDABOUT.z + Math.sin(angle) * radius;
  const tangentVx = Math.sin(angle) * Math.max(0.1, speed);
  const tangentVz = -Math.cos(angle) * Math.max(0.1, speed);
  const nextHeading = Math.atan2(-tangentVx, -tangentVz);
  const nextState: TrafficWaypointState = exiting
    ? {
        ...state,
        roundaboutActive: false,
        roundaboutExited: true,
        roundaboutExitX: nextX,
        roundaboutExitZ: nextZ,
        roundaboutExitAngle: exitAngle,
      }
    : { ...state, roundaboutActive: true, roundaboutExitAngle: exitAngle };
  return {
    x: nextX,
    z: nextZ,
    heading: nextHeading,
    nodeIndex: state.nodeIndex,
    active: true,
    completed: false,
    speedLimit,
    state: nextState,
  };
}

/**
 * Follows the assigned city route with left-hand lane placement and bounded
 * steering. At Capital Roundabout, vehicles enter the ring, circulate clockwise
 * (Malawi's left-hand traffic convention), then leave at the route-selected exit.
 */
export function stepTrafficWaypointNavigation(
  route: CityTrafficRoute | undefined,
  x: number,
  z: number,
  heading: number,
  currentSpeed: number,
  cruiseSpeed: number,
  dt: number,
  previousState?: TrafficWaypointState,
): TrafficWaypointStep | null {
  if (!route || route.nodeIds.length < 2) return null;
  const state: TrafficWaypointState = previousState?.revision === route.revision
    ? { ...previousState }
    : { revision: route.revision, nodeIndex: 0, active: false };
  let nodeIndex = clamp(state.nodeIndex, 0, route.nodeIds.length - 1);
  state.nodeIndex = nodeIndex;
  const origin = lanePoint(route, 0);
  if (!origin) return null;
  if (!state.active) {
    if (Math.hypot(x - origin.x, z - origin.z) > ACTIVATION_RADIUS) return null;
    state.active = true;
  }

  if (state.roundaboutActive) {
    return roundaboutStep(route, x, z, heading, currentSpeed, dt, state);
  }
  if (route.nodeIds[nodeIndex] === 'capitalRoundabout' && !state.roundaboutExited) {
    return roundaboutStep(route, x, z, heading, currentSpeed, dt, {
      ...state,
      roundaboutActive: true,
      roundaboutExitAngle: undefined,
    });
  }

  let target = lanePoint(route, nodeIndex + 1);
  if (!target) return null;
  while (nodeIndex + 1 < route.nodeIds.length - 1 && Math.hypot(x - target.x, z - target.z) < WAYPOINT_RADIUS) {
    nodeIndex++;
    state.nodeIndex = nodeIndex;
    if (route.nodeIds[nodeIndex] !== 'capitalRoundabout') {
      state.roundaboutExited = false;
      state.roundaboutExitX = undefined;
      state.roundaboutExitZ = undefined;
      state.roundaboutExitAngle = undefined;
    }
    if (route.nodeIds[nodeIndex] === 'capitalRoundabout' && !state.roundaboutExited) {
      return roundaboutStep(route, x, z, heading, currentSpeed, dt, {
        ...state,
        roundaboutActive: true,
        roundaboutExitAngle: undefined,
      });
    }
    target = lanePoint(route, nodeIndex + 1);
    if (!target) return null;
  }
  if (nodeIndex + 1 === route.nodeIds.length - 1 && Math.hypot(x - target.x, z - target.z) < WAYPOINT_RADIUS) {
    return {
      x, z, heading, nodeIndex: route.nodeIds.length - 1, active: false,
      completed: true, speedLimit: cruiseSpeed,
      state: { revision: route.revision, nodeIndex: route.nodeIds.length - 1, active: false },
    };
  }

  const current = route.nodeIds[nodeIndex] === 'capitalRoundabout' && state.roundaboutExited
    ? { x: state.roundaboutExitX ?? x, z: state.roundaboutExitZ ?? z }
    : lanePoint(route, nodeIndex);
  if (!current) return null;
  const segmentX = target.x - current.x;
  const segmentZ = target.z - current.z;
  const segmentLength = Math.hypot(segmentX, segmentZ) || 1;
  const lookAhead = Math.min(LOOKAHEAD_METRES, segmentLength * 0.72);
  const targetX = current.x + (segmentX / segmentLength) * lookAhead;
  const targetZ = current.z + (segmentZ / segmentLength) * lookAhead;
  const toTargetX = targetX - x;
  const toTargetZ = targetZ - z;
  const desiredHeading = Math.atan2(-toTargetX, -toTargetZ);
  const headingError = wrapAngle(desiredHeading - heading);
  const maxTurn = 1.65 * clamp(dt, 0, 0.1);
  const nextHeading = heading + clamp(headingError, -maxTurn, maxTurn);
  const turnLoad = clamp(Math.abs(headingError) / 1.45, 0, 1);
  const roadSpeedLimit = route.speedLimitsMps?.[nodeIndex] ?? cruiseSpeed;
  const speedLimit = Math.max(3.8, Math.min(cruiseSpeed, roadSpeedLimit) * (1 - turnLoad * 0.52));
  const speed = Math.min(Math.max(0, currentSpeed), speedLimit);
  const safeDt = clamp(dt, 0, 0.1);
  return {
    x: x - Math.sin(nextHeading) * speed * safeDt,
    z: z - Math.cos(nextHeading) * speed * safeDt,
    heading: nextHeading,
    nodeIndex,
    active: true,
    completed: false,
    speedLimit,
    state: { ...state, nodeIndex, active: true },
  };
}
