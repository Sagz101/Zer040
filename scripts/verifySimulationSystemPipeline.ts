import assert from 'node:assert/strict';
import { SimulationSystemPipeline } from '../src/game/simulationSystemPipeline';

{
  const pipeline = new SimulationSystemPipeline();
  const order: string[] = [];
  pipeline.register({ id: 'traffic', update: (dt) => { assert.equal(dt, 1 / 60); order.push('traffic'); } });
  pipeline.register({ id: 'weather', update: () => order.push('weather') });
  pipeline.register({ id: 'disabled', enabled: false, update: () => order.push('disabled') });
  pipeline.update(1 / 60);
  assert.deepEqual(order, ['traffic', 'weather'], 'systems update in registration order and disabled systems are skipped');
}

{
  const pipeline = new SimulationSystemPipeline();
  pipeline.register({ id: 'weather', update: () => undefined });
  assert.throws(
    () => pipeline.register({ id: 'weather', update: () => undefined }),
    /already registered/,
    'duplicate system identifiers are rejected',
  );
  assert.equal(pipeline.unregister('weather'), true);
  assert.equal(pipeline.unregister('weather'), false);
  assert.deepEqual(pipeline.getSystemIds(), []);
  pipeline.register({ id: 'weather', update: () => undefined });
  pipeline.update(1 / 60);
}

{
  const pipeline = new SimulationSystemPipeline();
  pipeline.register({ id: 'invalid', update: () => { throw new Error('system failure'); } });
  assert.throws(() => pipeline.update(1 / 60), /system failure/, 'system errors are not silently swallowed');
}

console.log('ZERO40 simulation system pipeline checks passed.');
