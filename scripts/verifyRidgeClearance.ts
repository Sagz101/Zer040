import { SIGNATURE_MISSIONS } from '../src/game/worldData';

const ridgeClearance = SIGNATURE_MISSIONS.find((mission) => mission.id === 'mission_ridge_clearance');

if (!ridgeClearance) throw new Error('Ridge Clearance mission is missing from signature missions.');
if (ridgeClearance.stops.length !== 6) throw new Error('Ridge Clearance must contain six route objectives.');
if (ridgeClearance.timeLimitSec !== 720) throw new Error('Ridge Clearance must have a 12-minute operation window.');
if (ridgeClearance.basePay !== 85000) throw new Error('Ridge Clearance base reward must be MK 85,000.');
if (!ridgeClearance.triggersFlightStep) throw new Error('Ridge Clearance must be flagged as a flight-step mission.');
if (ridgeClearance.stops[0].label !== 'Chisamba Forward Helipad — launch') {
  throw new Error('Ridge Clearance must begin at the Chisamba forward helipad.');
}
if (!ridgeClearance.stops[ridgeClearance.stops.length - 1]?.label.includes('extraction')) {
  throw new Error('Ridge Clearance must finish at an extraction point.');
}

console.log('Ridge Clearance mission data verified.');
