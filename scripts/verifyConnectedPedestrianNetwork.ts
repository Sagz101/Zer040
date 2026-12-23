import assert from 'node:assert/strict';
import { buildBusinessSidewalkZones, choosePedestrianDestinationConnection, choosePedestrianJourneyConnection, isPedestrianCrossingPermitted, shouldPedestrianWaitAtCrossing } from '../src/game/businessPedestrians';
import type { BusinessSidewalkZone } from '../src/game/businessPedestrians';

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
    const target = zones[link.toZoneIndex];
    if (!link.crossingJunctionId) {
      assert.ok(link.fromWaypointIndex === 0 || link.fromWaypointIndex === zone.waypoints.length - 1,
        'Ordinary connectors must attach only to sidewalk-strip endpoints');
      assert.ok(link.toWaypointIndex === 0 || link.toWaypointIndex === target.waypoints.length - 1,
        'Ordinary connector destination must be a sidewalk-strip endpoint');
    } else {
      const fromInterior = link.fromWaypointIndex > 0 && link.fromWaypointIndex < zone.waypoints.length - 1;
      const toInterior = link.toWaypointIndex > 0 && link.toWaypointIndex < target.waypoints.length - 1;
      if (!fromInterior || !toInterior) {
        console.log('Invalid signalised kerb link', JSON.stringify({ source: zone.id, target: target.id, link, sourceWaypoints: zone.waypoints, targetWaypoints: target.waypoints }));
      }
      assert.ok(fromInterior, 'Signalised crosswalks should attach to inserted kerb waypoints within the sidewalk strip');
      assert.ok(toInterior, 'Signalised crosswalk destinations should attach to inserted kerb waypoints');
    }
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
const signalisedLinks = zones.flatMap((zone, sourceIndex) => zone.connections
  .filter((link) => link.crossingJunctionId)
  .map((link) => ({ sourceIndex, link })));
assert.ok(signalisedLinks.length >= 2, 'At least one pair of sidewalk strips must connect through a signalised crosswalk');
assert.ok(signalisedLinks.some(({ link }) => link.crossingJunctionId === 'sig_capital_centre'),
  'Capital Centre crossroads must expose a functional pedestrian crossing controlled by its traffic signal');
for (const { sourceIndex, link } of signalisedLinks) {
  const reverse = zones[link.toZoneIndex].connections.find((candidate) =>
    candidate.crossingJunctionId === link.crossingJunctionId &&
    candidate.toZoneIndex === sourceIndex &&
    candidate.fromWaypointIndex === link.toWaypointIndex &&
    candidate.toWaypointIndex === link.fromWaypointIndex);
  assert.ok(reverse, 'Signalised crosswalk links must be bidirectional');
}
assert.equal(isPedestrianCrossingPermitted('red'), true, 'Pedestrians may enter when conflicting traffic is stopped');
assert.equal(isPedestrianCrossingPermitted('amber'), false, 'Amber must not release pedestrians into traffic');
assert.equal(isPedestrianCrossingPermitted('green'), false, 'Pedestrians must wait while conflicting traffic has green');
assert.equal(isPedestrianCrossingPermitted(undefined), false, 'Missing signal state must fail safe');
assert.equal(shouldPedestrianWaitAtCrossing('green', false), true, 'Pedestrians must wait before entering on green');
assert.equal(shouldPedestrianWaitAtCrossing('amber', false), true, 'Pedestrians must wait before entering on amber');
assert.equal(shouldPedestrianWaitAtCrossing(undefined, false), true, 'Unknown signal state must keep pedestrians at the kerb');
assert.equal(shouldPedestrianWaitAtCrossing('red', false), false, 'Red permits a pedestrian to begin crossing');
assert.equal(shouldPedestrianWaitAtCrossing('green', true), false, 'A pedestrian already in the road must finish crossing after the signal changes');
assert.equal(shouldPedestrianWaitAtCrossing('amber', true), false, 'An in-progress crossing must not stop mid-carriageway on amber');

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

const makeZone = (id: string, kind: BusinessSidewalkZone['kind'], browseStops: BusinessSidewalkZone['browseStops']): BusinessSidewalkZone => ({
  id, districtId: 'test', kind, centerX: 0, centerZ: 0,
  waypoints: [{ x: 0, z: 0 }, { x: 1, z: 0 }],
  safeNormalX: 0, safeNormalZ: 1, browseStops, densityWeight: 1,
  loop: false, allowMarketPavement: false, connections: [],
});
const source = makeZone('source', 'commercialBlock', []);
const residential = makeZone('residential', 'commercialBlock', []);
const market = makeZone('market', 'marketPromenade', [{ x: 0, z: 0, faceHeading: 0, label: 'Market' }]);
const intentZones = [source, residential, market];
source.connections = [
  { fromWaypointIndex: 1, toZoneIndex: 1, toWaypointIndex: 0, distance: 8 },
  { fromWaypointIndex: 1, toZoneIndex: 2, toWaypointIndex: 0, distance: 8 },
];
assert.equal(choosePedestrianDestinationConnection(source, intentZones, 1, 'windowBrowse', 0.7)?.toZoneIndex, 2,
  'Window shoppers should favour connected commercial destinations');
assert.equal(choosePedestrianDestinationConnection(source, intentZones, 1, 'sidewalkStroll', 0.5)?.toZoneIndex, 1,
  'General walkers should favour non-commercial walking destinations');
assert.equal(choosePedestrianDestinationConnection(source, intentZones, 0, 'sidewalkStroll'), null,
  'A pedestrian must not select a destination from a non-connected endpoint');


const detour = makeZone('detour', 'commercialBlock', []);
const shortPath = makeZone('short-path', 'commercialBlock', []);
const middle = makeZone('middle', 'commercialBlock', []);
const destination = makeZone('destination', 'marketPromenade', [{ x: 0, z: 0, faceHeading: 0, label: 'Destination' }]);
const routeZones = [source, detour, shortPath, middle, destination];
source.connections = [
  { fromWaypointIndex: 1, toZoneIndex: 1, toWaypointIndex: 0, distance: 9 },
  { fromWaypointIndex: 1, toZoneIndex: 2, toWaypointIndex: 0, distance: 11 },
];
detour.connections = [{ fromWaypointIndex: 1, toZoneIndex: 3, toWaypointIndex: 0, distance: 9 }];
shortPath.connections = [{ fromWaypointIndex: 1, toZoneIndex: 4, toWaypointIndex: 0, distance: 11 }];
middle.connections = [{ fromWaypointIndex: 1, toZoneIndex: 4, toWaypointIndex: 0, distance: 9 }];
destination.connections = [
  { fromWaypointIndex: 0, toZoneIndex: 2, toWaypointIndex: 1, distance: 11 },
  { fromWaypointIndex: 0, toZoneIndex: 3, toWaypointIndex: 1, distance: 9 },
];
const journey = choosePedestrianJourneyConnection(source, routeZones, 1, 'sidewalkStroll', 4, 0.5);
assert.equal(journey?.destinationZoneIndex, 4, 'Pedestrian journey should retain its selected destination');
assert.equal(journey?.connection.toZoneIndex, 2, 'Pedestrian should choose the shortest connected route to its destination');

console.log(`ZERO40 pedestrian network passed: ${zones.length} zones, ${connectionCount} sidewalk links, ${signalisedLinks.length} signalised crossing links; destination intent and signal gating verified.`);
