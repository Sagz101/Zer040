import assert from 'node:assert/strict';
import { computeRenderResolution } from '../src/game/renderPipeline';
import { validateOutcomeAuthority, validatePlayerMotion, computeServerReward } from '../src/net/authoritativeRules';

const previous = { x: 0, y: 0, z: 100, heading: 0, speed: 20, steer: 0, health: 100 };
const accepted = validatePlayerMotion({ x: 2, y: 0, z: 101, heading: 0.1, speed: 22, steer: 0.2, health: 98 }, previous);
assert.equal(accepted.accepted, true, 'plausible short-range motion should be accepted');
assert.equal(accepted.value?.health, 98);

const teleport = validatePlayerMotion({ x: 120, y: 0, z: 100, heading: 0, speed: 20, steer: 0, health: 100 }, previous);
assert.equal(teleport.accepted, false, 'large per-packet position jumps must be rejected');
assert.equal(teleport.value, null);

const malformed = validatePlayerMotion({ x: Number.NaN }, previous);
assert.equal(malformed.accepted, false, 'non-finite motion must be rejected');

assert.equal(validateOutcomeAuthority('police', 'victory', 'law'), true);
assert.equal(validateOutcomeAuthority('driver', 'victory', 'law'), false);
assert.equal(validateOutcomeAuthority('unknown', 'victory', 'driver'), false);
assert.equal(validateOutcomeAuthority('driver', 'failed', 'law'), true);
assert.equal(computeServerReward('victory', 'coopEscape'), 60000);
assert.equal(computeServerReward('failed', 'coopEscape'), 0);

const low = computeRenderResolution(1920, 1080, 1, 'low');
const medium = computeRenderResolution(1920, 1080, 1, 'medium');
const high = computeRenderResolution(1920, 1080, 1, 'high');
assert.ok(medium.renderWidth > low.renderWidth, 'medium must render above low');
assert.ok(high.renderWidth > medium.renderWidth, 'high must render above medium');
const governed = computeRenderResolution(1920, 1080, 1, 'medium', -0.24);
assert.ok(governed.renderWidth < medium.renderWidth, 'performance governor must reduce 3D render resolution');
console.log('ZERO40 multiplayer-authority and render-quality verification passed.');
