import assert from 'node:assert/strict';
import { computeRenderResolution } from '../src/game/renderPipeline';
import { validateOutcomeAuthority, validatePlayerMotion, computeServerReward, validateSharedEntityMotion, canUpdateOnlineObjective, isConvoyArrival, isWithinExitCheckpoint, resolveOnlinePursuitOutcome } from '../src/net/authoritativeRules';
import { CAMPAIGN_CHAPTERS, CAMPAIGN_CAST, resolveCampaignEnding } from '../src/game/storyData';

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

const low = computeRenderResolution(1920, 1080, 2, 'low');
const medium = computeRenderResolution(1920, 1080, 2, 'medium');
const high = computeRenderResolution(1920, 1080, 2, 'high');
assert.ok(medium.renderWidth > low.renderWidth, 'medium must render above low');
assert.ok(high.renderWidth > medium.renderWidth, 'high must render above medium');
const governed = computeRenderResolution(1920, 1080, 2, 'medium', -0.24);
assert.ok(governed.renderWidth < medium.renderWidth, 'performance governor must reduce 3D render resolution');
assert.equal(Object.keys(CAMPAIGN_CHAPTERS).length, 5, 'the five playable campaign chapters remain available');
const antagonist = CAMPAIGN_CAST.find((character) => character.id === 'nkhoma');
assert.ok(antagonist?.summaryEn.includes('temporary') && antagonist.summaryEn.includes('contractors and officials'), 'Nkhoma has a stated rationalisation and accountable motive');
assert.equal(resolveCampaignEnding({
  allFirstFourNoPursuit: true,
  sharedLedgerWithKachingwe: true,
  totalPursuitTriggersThisRun: 0,
  offencesCount: 0,
  kachingweTrust: 1,
}), 'theOpenRoad', 'the clean witness route remains reachable');

const sharedPrevious = { x: 0, y: 0, z: 100, heading: 0, speed: 25, steer: 0, health: 100 };
const sharedAccepted = validateSharedEntityMotion({ x: 3, y: 0, z: 102, heading: 0.05, speed: 28, steer: 0.1, health: 96 }, sharedPrevious, 250);
assert.equal(sharedAccepted.accepted, true, 'plausible shared-car motion should be accepted');
assert.equal(sharedAccepted.value?.health, 96);
const sharedTeleport = validateSharedEntityMotion({ x: 100, y: 0, z: 100, heading: 0, speed: 25, steer: 0, health: 100 }, sharedPrevious, 250);
assert.equal(sharedTeleport.accepted, false, 'shared cars must not teleport');
const sharedRepair = validateSharedEntityMotion({ x: 1, y: 0, z: 100, heading: 0, speed: 25, steer: 0, health: 101 }, sharedPrevious, 250);
assert.equal(sharedRepair.value?.health, 100, 'entity health is bounded before the server applies monotonic damage');
assert.equal(canUpdateOnlineObjective('directorate', 'plateConfirmed'), true);
assert.equal(canUpdateOnlineObjective('police', 'plateConfirmed'), false);
assert.equal(canUpdateOnlineObjective('directorate', 'attemptingCapture'), false);
assert.equal(canUpdateOnlineObjective('police', 'attemptingCapture'), true);
assert.equal(isConvoyArrival({ x: 0, z: -440, speed: 10 }), true);
assert.equal(isConvoyArrival({ x: 90, z: -440, speed: 10 }), false);
assert.equal(isConvoyArrival({ x: 0, z: -440, speed: 20 }), false);


const exitCheckpoint = { x: 68, z: -15, radius: 10 };
assert.equal(isWithinExitCheckpoint({ x: 70, z: -18, speed: 12 }, exitCheckpoint), true);
assert.equal(isWithinExitCheckpoint({ x: 90, z: -18, speed: 12 }, exitCheckpoint), false);
assert.equal(isWithinExitCheckpoint({ x: 70, z: -18, speed: 24 }, exitCheckpoint), false);
assert.deepEqual(resolveOnlinePursuitOutcome({ driverZ: -440, policeCaptureProgress: 0 }), {
  status: 'failed', winnerFaction: 'driver', reason: 'suspectEscaped',
});
assert.deepEqual(resolveOnlinePursuitOutcome({ driverZ: 0, policeCaptureProgress: 100 }), {
  status: 'victory', winnerFaction: 'law', reason: 'captured',
});
assert.equal(resolveOnlinePursuitOutcome({ driverZ: 0, policeCaptureProgress: 99 }), null);

console.log('ZERO40 multiplayer-authority, render-quality and campaign verification passed.');
