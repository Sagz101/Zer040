import assert from 'node:assert/strict';
import { integrateVehicleLateralSpeed } from '../src/game/vehicleLateralDynamics';

const grounded = integrateVehicleLateralSpeed({ speed: 8, dt: 1 / 60, grip: 1, airborne: false });
const airborne = integrateVehicleLateralSpeed({ speed: 8, dt: 1 / 60, grip: 1, airborne: true });
assert.ok(grounded < 8);
assert.ok(airborne < 8);
assert.ok(airborne > grounded);
assert.equal(integrateVehicleLateralSpeed({ speed: 0, dt: 1 / 60, grip: 1, airborne: false }), 0);

console.log('ZERO40 lateral vehicle dynamics checks passed.');
