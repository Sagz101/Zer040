import assert from 'node:assert/strict';
import { buildBusinessSidewalkZones } from '../src/game/businessPedestrians';

// Build the real authored sidewalk network with no optional procedural blockers.
const zones = buildBusinessSidewalkZones([]);
assert.ok(zones.length >= 8, 'Core and outer districts should expose pedestrian sidewalk zones');

const byId = new Map(zones.map((zone, index) => [zone.id, { zone, index }]));
let connectionCount = 0;
for (let zi = 0; zi < zones.length; zi++) {
  const zone = zones[zi];
  for (const link of zone.connections) {
    connectionCount++;
    assert.ok(link.toZoneIndex >= 0 && link.toZoneIndex < zones.length, 'Connector destination zone must exist');
    assert.ok(link.fromWaypointIndex === 0 || link.fromWaypointIndex === zone.waypoints.length - 1,
      'Connectors must attach only to sidewalk-strip endpoints');
    const target = zones[link.toZoneIndex];
    assert.ok(link.toWaypointIndex === 0 || link.toWaypointIndex === target.waypoints.length - 1,
      'Connector destination must be a sidewalk-strip endpoint');
    const a = zone.waypoints[link.fromWaypointIndex];
    const b = target.waypoints[link.toWaypointIndex];
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - link.distance) < 0.01,
      'Connector length must match its endpoint geometry');
    assert.ok(link.distance <= 38, 'Connector must remain within the validated walking-link limit');
    assert.ok(target.connections.some((reverse) =>
      reverse.fromWaypointIndex === link.toWaypointIndex &&
      reverse.toZoneIndex === zi &&
      reverse.toWaypointIndex === link.fromWaypointIndex),
    'Every pedestrian connector must be bidirectional');
  }
}
assert.ok(connectionCount > 0, 'The city sidewalk strips must form a connected pedestrian network');

const north = byId.get('ot_west_north');
const south = byId.get('ot_west_south');
assert.ok(north && south, 'Old Town north and south market promenades must exist');
const reachable = new Set<number>([north.index]);
const frontier = [north.index];
while (frontier.length > 0) {
  const current = frontier.shift()!;
  for (const link of zones[current].connections) {
    if (reachable.has(link.toZoneIndex)) continue;
    reachable.add(link.toZoneIndex);
    frontier.push(link.toZoneIndex);
  }
}
assert.ok(reachable.has(south.index),
  'Old Town north and south market promenades should share a continuous pedestrian route');

console.log(`ZERO40 connected pedestrian network passed: ${zones.length} zones, ${connectionCount} directed links.`);
