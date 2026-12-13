import assert from 'node:assert/strict';
import { getLilongweArchitectureProfile } from '../src/game/proceduralCity';

const capital = getLilongweArchitectureProfile(0, 190);
const oldTown = getLilongweArchitectureProfile(0, 330);
const eastbank = getLilongweArchitectureProfile(88, 145);
const westRail = getLilongweArchitectureProfile(-96, 145);
const southgate = getLilongweArchitectureProfile(0, 420);
const chisamba = getLilongweArchitectureProfile(0, -500);

assert.equal(capital.districtId, 'capitalCentre');
assert.ok(capital.archetypeWeights[0] >= 0.4, 'Capital Centre must be tower-led');
assert.ok(capital.heightScale > 1.15, 'Capital Centre needs a stronger vertical skyline');
assert.equal(oldTown.districtId, 'oldTown');
assert.ok(oldTown.archetypeWeights[3] >= 0.7, 'Old Town must remain predominantly low-rise mixed-use');
assert.ok(oldTown.archetypeWeights[0] < 0.05, 'Old Town should not be dominated by skyscrapers');
assert.equal(eastbank.districtId, 'eastbank');
assert.ok(eastbank.archetypeWeights[1] >= 0.6, 'Eastbank should favour mid-rise residential/commercial buildings');
assert.equal(westRail.districtId, 'westRail');
assert.ok(westRail.archetypeWeights[2] >= 0.2, 'West Rail should retain a visible industrial building mix');
assert.equal(southgate.districtId, 'southgate');
assert.ok(southgate.archetypeWeights[3] >= 0.75, 'Southgate should be predominantly low-rise residential');
assert.equal(chisamba.districtId, 'chisamba');
assert.ok(chisamba.archetypeWeights[2] >= 0.45, 'Chisamba should have a warehouse/airfield character');
assert.ok(chisamba.footprintScale > capital.footprintScale, 'Industrial footprints should be larger than central civic footprints');

console.log('ZERO40 district-specific architecture profiles passed.');
