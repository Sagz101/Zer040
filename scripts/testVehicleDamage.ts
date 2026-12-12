import assert from 'node:assert/strict';
import {
  applyVehicleComponentDamage,
  createVehicleDamageState,
  getVehicleDamageModifiers,
  repairVehicleComponents,
} from '../src/game/vehicleDamage';

const fresh = createVehicleDamageState();
assert.deepEqual(fresh, { body: 100, engine: 100, tyres: 100, brakes: 100, suspension: 100, lights: 100 });

const frontImpact = applyVehicleComponentDamage(fresh, 40, 'front');
assert.equal(frontImpact.body, 66);
assert.equal(frontImpact.engine, 83.2);
assert.equal(frontImpact.lights, 78);
assert.ok(getVehicleDamageModifiers(frontImpact).enginePower < 1);
assert.ok(getVehicleDamageModifiers(frontImpact).brakePower < 1);

const sideImpact = applyVehicleComponentDamage(fresh, 50, 'side');
assert.equal(sideImpact.suspension, 74);
assert.equal(sideImpact.tyres, 76);

const repaired = repairVehicleComponents(frontImpact, 20);
assert.equal(repaired.body, 86);
assert.equal(repaired.engine, 100);
assert.equal(repaired.lights, 98);
assert.equal(repairVehicleComponents(fresh, 100).body, 100);

const invalid = applyVehicleComponentDamage(fresh, Number.NaN);
assert.deepEqual(invalid, fresh);
console.log('[OK] Component damage, handling modifiers and repairs verified');
