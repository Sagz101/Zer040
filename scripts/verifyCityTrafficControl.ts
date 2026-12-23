import assert from 'node:assert/strict';
import { CityTrafficControl } from '../src/game/cityTrafficControl';

const traffic = new CityTrafficControl();

const cityRoute = traffic.planRoute('capitalGarage', 'southBypassEast');
assert.ok(cityRoute, 'a route should connect the city core to the southern outer ring');
assert.ok(cityRoute.nodeIds.length >= 4, 'citywide route should traverse intermediate road links');
assert.ok(cityRoute.distance > 0 && cityRoute.estimatedSeconds > 0, 'route should expose distance and travel-time estimates');


const spillbackTraffic = new CityTrafficControl();
const upstreamApproach = spillbackTraffic.getEffectiveEdgeCongestion('boulevardNorth', 'm1Merge');
assert.equal(upstreamApproach, 0, 'an uncongested approach starts without downstream queue pressure');
spillbackTraffic.setEdgeCongestion('m1Merge', 'southgateMain', 1);
assert.ok(
  spillbackTraffic.getEffectiveEdgeCongestion('boulevardNorth', 'm1Merge') >= 0.71,
  'a queue on the next link propagates to the upstream approach',
);
assert.ok(
  spillbackTraffic.getEffectiveEdgeCongestion('anprGantry', 'boulevardNorth') >= 0.47,
  'spillback propagates across a second connected link with attenuation',
);
const emergencyApproach = spillbackTraffic.planRoute('boulevardNorth', 'southgateMain', true);
const ordinaryApproach = spillbackTraffic.planRoute('boulevardNorth', 'southgateMain', false);
assert.ok(emergencyApproach && ordinaryApproach);
assert.ok(
  ordinaryApproach.estimatedSeconds > emergencyApproach.estimatedSeconds,
  'ordinary routing responds more strongly to downstream queues than emergency routing',
);

const directLink = traffic.planRoute('m1Merge', 'southgateMain');
assert.equal(directLink?.nodeIds.length, 2, 'the M1-to-Southgate connection should initially be direct');
traffic.setRoadClosure('m1Merge', 'southgateMain', 2);
const closureDetour = traffic.planRoute('m1Merge', 'southgateMain');
assert.ok(closureDetour, 'the expanded regional network should provide an alternate route around a closed link');
assert.equal(
  closureDetour!.nodeIds.some((id, index, ids) =>
    (id === 'm1Merge' && ids[index + 1] === 'southgateMain') ||
    (id === 'southgateMain' && ids[index + 1] === 'm1Merge')),
  false,
  'closed links must be excluded from the selected route',
);
for (let i = 0; i < 9; i++) traffic.step(0.25);
const reopenedRoute = traffic.planRoute('m1Merge', 'southgateMain');
assert.equal(reopenedRoute?.nodeIds.length, 2, 'expired closures should restore the direct road link');

// The central corridor offsets compensate for travel time between signals.
const oldTownOffset = traffic.getCoordinatedSignalOffset('sig_old_town');
const capitalSouthOffset = traffic.getCoordinatedSignalOffset('sig_capital_south');
const capitalNorthOffset = traffic.getCoordinatedSignalOffset('sig_capital_north');
const westRailOffset = traffic.getCoordinatedSignalOffset('sig_west_rail');
const northboundTravelToSouth = 120 / 10.5;
const northboundTravelToNorth = 205 / 10.5;
const cycle = 32;
const phaseAtArrivalSouth = (northboundTravelToSouth + capitalSouthOffset) % cycle;
const phaseAtArrivalNorth = (northboundTravelToNorth + capitalNorthOffset) % cycle;
assert.ok(oldTownOffset === 0, 'Old Town anchors the coordinated progression');
assert.ok(Math.min(phaseAtArrivalSouth, cycle - phaseAtArrivalSouth) < 1e-9,
  'the Capital South signal aligns its north-south green with northbound arrival');
assert.ok(Math.min(phaseAtArrivalNorth, cycle - phaseAtArrivalNorth) < 1e-9,
  'the Capital North signal aligns its north-south green with northbound arrival');
assert.equal(westRailOffset, 6, 'the non-corridor West Rail signal retains its local offset');

assert.equal(traffic.getSignalAspect('sig_old_town', 'northSouth'), 'green');
assert.equal(traffic.getSignalAspect('sig_old_town', 'eastWest'), 'red');
traffic.requestEmergencyPriority('sig_old_town', 'eastWest', 8);
assert.equal(traffic.getSignalAspect('sig_old_town', 'eastWest'), 'red', 'emergency pre-emption must include an all-red clearance');
for (let i = 0; i < 7; i++) traffic.step(0.25);
assert.equal(traffic.getSignalAspect('sig_old_town', 'eastWest'), 'green', 'emergency approach should receive priority after clearance');
assert.equal(traffic.getSignalAspect('sig_old_town', 'northSouth'), 'red', 'conflicting approach must remain red');


// Demand-responsive signal splits retain a fixed cycle and minimum green for
// both approaches while shifting service toward the more heavily queued arm.
const adaptiveSignals = new CityTrafficControl();
const northboundQueue = Array.from({ length: 8 }, (_, i) => ({
  x: 0, z: 295 + i * 4, heading: Math.PI, speed: 0,
}));
for (let i = 0; i < 8; i++) adaptiveSignals.updateCongestionFromBodies(northboundQueue);
for (let i = 0; i < 60; i++) adaptiveSignals.step(0.25);
assert.equal(adaptiveSignals.getSignalAspect('sig_old_town', 'northSouth'), 'green',
  'heavy north-south demand receives a longer green within its cycle');
assert.equal(adaptiveSignals.getSignalAspect('sig_old_town', 'eastWest'), 'red',
  'the conflicting arm remains red while the extended green is active');
const noDemandSignals = new CityTrafficControl();
for (let i = 0; i < 60; i++) noDemandSignals.step(0.25);
assert.equal(noDemandSignals.getSignalAspect('sig_old_town', 'northSouth'), 'red',
  'without measured demand, the standard phase timing remains unchanged');

const capitalNorthSouth = traffic.getSignalAspect(
  'sig_capital_centre', 'northSouth', traffic.getCoordinatedSignalOffset('sig_capital_centre'),
);
const capitalEastWest = traffic.getSignalAspect(
  'sig_capital_centre', 'eastWest', traffic.getCoordinatedSignalOffset('sig_capital_centre'),
);
assert.notEqual(capitalNorthSouth, capitalEastWest,
  'Capital Centre crossroads must give conflicting approaches complementary signal aspects');
const capitalEmergency = new CityTrafficControl();
capitalEmergency.requestEmergencyPriority('sig_capital_centre', 'northSouth', 8);
assert.equal(capitalEmergency.getSignalAspect('sig_capital_centre', 'northSouth'), 'red',
  'Capital Centre emergency pre-emption begins with an all-red clearance');
for (let i = 0; i < 7; i++) capitalEmergency.step(0.25);
assert.equal(capitalEmergency.getSignalAspect('sig_capital_centre', 'northSouth'), 'green',
  'Capital Centre gives the emergency approach priority after clearance');
assert.ok(
  traffic.getDistrictDemandMultiplier('capitalCentre', 'morningRush') >
  traffic.getDistrictDemandMultiplier('chisamba', 'nightQuiet'),
  'traffic demand should reflect district activity and time period',
);

const destinationRoute = traffic.planFromPosition(0, 340, 'oldTown', 'morningRush', 17);
assert.ok(destinationRoute && destinationRoute.destination !== destinationRoute.origin, 'ambient vehicles should receive a destination route');

console.log('City traffic control verification passed.');
