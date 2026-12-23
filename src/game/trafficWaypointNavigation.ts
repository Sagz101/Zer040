import { DISTRICT_GRAPH_NODES } from './districtRoadGraph';
import type { CityTrafficRoute } from './cityTrafficControl';

export interface TrafficWaypointState {
  revision: number;
  nodeIndex: number;
  active: boolean;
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
const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));


function wrapAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function lanePoint(route: CityTrafficRoute, index: number): { x: number; z: number } | null {
  const node = NODE_BY_ID.get(route.nodeIds[index]);
  if (!node) return null;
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

/**
 * Follows the assigned city route with left-hand lane placement and bounded
 * steering through ordinary signal-controlled crossroads.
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

  let target = lanePoint(route, nodeIndex + 1);
  if (!target) return null;
  while (nodeIndex + 1 < route.nodeIds.length - 1 && Math.hypot(x - target.x, z - target.z) < WAYPOINT_RADIUS) {
    nodeIndex++;
    state.nodeIndex = nodeIndex;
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

  const current = lanePoint(route, nodeIndex);
  if (!current) return null;
  const segmentX = target.x - current.x;
  const segmentZ = target.z - current.z;
  const segmentLength = Math.hypot(segmentX, segmentZ) || 1;
  // Project the vehicle onto its current route segment and place the look-ahead
  // point ahead of that projection. A fixed point near the segment origin makes
  // vehicles steer back toward a point they have already passed, producing loops.
  const projectionDistance = clamp(
    ((x - current.x) * segmentX + (z - current.z) * segmentZ) / segmentLength,
    0,
    segmentLength,
  );
  const lookAhead = Math.min(LOOKAHEAD_METRES, segmentLength * 0.72);
  const targetDistance = Math.min(segmentLength, projectionDistance + lookAhead);
  const targetX = current.x + (segmentX / segmentLength) * targetDistance;
  const targetZ = current.z + (segmentZ / segmentLength) * targetDistance;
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
