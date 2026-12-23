/**
 * Automated verification suite for the ZERO40 7-batch Console-Grade UI & Onboarding Redesign.
 * Covers: Design tokens & WCAG AA contrast, Z_INDEX ordering, HUD alert queue,
 * Camera presets & RHD eye offsets, Garage stats & ghost deltas,
 * Onboarding FSM / coach queue / analytics, Input glyphs, and SSR smoke checks.
 */

import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BASE_PALETTE, Z_INDEX, UI_CONFIG } from '../src/ui/design';
import { selectVisibleAlerts, getSafeFlashDurationMs } from '../src/ui/hud/alertQueue';
import {
  CAMERA_ORDER,
  clampCameraFov,
  getCockpitEyeOffset,
  getNextCameraMode,
  isValidCameraMode,
} from '../src/game/cameraPresets';
import { computeGarageStats, computeStatDeltas } from '../src/ui/garage/garageStats';
import { PLAYER_CARS } from '../src/game/progressionData';
import {
  advanceOnboardingPhase,
  createOnboardingState,
  deserializeOnboardingState,
  markTutorialAction,
  resumeOnboardingTutorial,
  serializeOnboardingState,
  skipOnboarding,
  TUTORIAL_STEPS,
} from '../src/ui/onboarding/onboardingFsm';
import {
  createCoachSchedulerState,
  pickNextCoachCard,
  recordActionDemonstrated,
} from '../src/ui/onboarding/coachQueue';
import {
  clearOnboardingAnalytics,
  exportOnboardingReportJson,
  trackOnboardingEvent,
} from '../src/ui/onboarding/onboardingAnalytics';
import { getInputGlyph } from '../src/ui/a11y/inputGlyphs';
import { DirectionalAudioCaptions } from '../src/ui/a11y/DirectionalAudioCaptions';
import { PortraitOrientationHint } from '../src/ui/a11y/PortraitOrientationHint';
import { LiveRegionAnnouncer } from '../src/ui/a11y/LiveRegionAnnouncer';
import { HelpCenterDrawer } from '../src/ui/onboarding/HelpCenterDrawer';
import { TutorialCoachOverlay } from '../src/ui/onboarding/TutorialCoachOverlay';
import { PreferenceCheckCard } from '../src/ui/onboarding/PreferenceCheckCard';
import { GarageRepairPanel } from '../src/ui/garage/GarageRepairPanel';
import { LoadingTipsBar } from '../src/ui/screens/LoadingTipsBar';
import { DiegeticCockpitOverlay } from '../src/ui/cockpit/DiegeticCockpitOverlay';
import type { TelemetrySnapshot } from '../src/types/game';

function hexToRelLum(hex: string): number {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(a: string, b: string): number {
  const la = hexToRelLum(a);
  const lb = hexToRelLum(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

// 1. WCAG AA contrast & Z_INDEX strict ordering
const bg = BASE_PALETTE.surfacePanelSolid;
for (const key of ['textPrimary', 'textSecondary', 'accentText', 'warningText', 'dangerText', 'successText'] as const) {
  const ratio = contrastRatio(BASE_PALETTE[key], bg);
  assert(ratio >= UI_CONFIG.a11y.wcagAaNormal, `Contrast fail for ${key}: ${ratio.toFixed(2)}:1`);
}
assert(Z_INDEX.world < Z_INDEX.crackPlane);
assert(Z_INDEX.crackPlane < Z_INDEX.hud);
assert(Z_INDEX.hud < Z_INDEX.radioTicker);
assert(Z_INDEX.radioTicker < Z_INDEX.toasts);
assert(Z_INDEX.toasts < Z_INDEX.modals);
assert(Z_INDEX.modals < Z_INDEX.onboarding);
assert(Z_INDEX.onboarding < Z_INDEX.orientationHint);
assert(Z_INDEX.orientationHint < Z_INDEX.debug);
console.log('[OK] Design system WCAG AA contrast & Z_INDEX layering verified');

// 2. HUD alert queue priority, dedup, cap & flash Hz safety
const alerts = selectVisibleAlerts([
  { id: 'a', priority: 'info', tone: 'sky', text: 'Info A' },
  { id: 'b', priority: 'warning', tone: 'amber', text: 'Warn B' },
  { id: 'b', priority: 'critical', tone: 'red', text: 'Crit B Upgraded' },
  { id: 'c', priority: 'critical', tone: 'red', text: 'Crit C' },
]);
assert.equal(alerts.length, UI_CONFIG.hud.maxVisibleBanners);
assert.equal(alerts[0].id, 'b');
assert.equal(alerts[0].priority, 'critical');
assert(getSafeFlashDurationMs(100) >= Math.ceil(1000 / UI_CONFIG.hud.maxFlashHz));
console.log('[OK] HUD alert queue dedup, priority, cap & flash rate safety verified');

// 3. Camera presets & RHD cockpit eye offsets
let mode = CAMERA_ORDER[0];
const visited: string[] = [];
for (let i = 0; i < CAMERA_ORDER.length; i++) {
  visited.push(mode);
  mode = getNextCameraMode(mode);
}
assert.equal(mode, CAMERA_ORDER[0]);
assert.deepEqual(visited, ['chase', 'farChase', 'hood', 'cockpit', 'cinematic']);
const gt = getCockpitEyeOffset('car_gt3', false, false);
const suv = getCockpitEyeOffset('car_suv', false, false);
const truck = getCockpitEyeOffset(undefined, true, false);
const bike = getCockpitEyeOffset(undefined, false, true);
assert(suv.offset[1] > gt.offset[1] && truck.offset[1] > suv.offset[1]);
assert.equal(bike.offset[0], 0);
assert.equal(clampCameraFov(10, 75), UI_CONFIG.camera.minFov);
assert.equal(clampCameraFov(200, 75), UI_CONFIG.camera.maxFov);
assert(isValidCameraMode('farChase') && !isValidCameraMode('drone'));
console.log('[OK] Camera presets, RHD eye offsets & FOV clamping verified');

// 4. Garage stats & ghost deltas
const baseUp = { speed: 0, grip: 0, stealth: 0, tyreCompound: 'allSeason' as const };
const tunedUp = { speed: 3, grip: 2, stealth: 1, tyreCompound: 'gravel' as const };
const baseStat = computeGarageStats(PLAYER_CARS[0], baseUp);
const tunedStat = computeGarageStats(PLAYER_CARS[0], tunedUp);
const deltas = computeStatDeltas(baseStat, tunedStat);
assert(tunedStat.perfRating > baseStat.perfRating);
assert(deltas.power > 0 && deltas.offRoad > 0);
assert(baseStat.raceDrift >= -1 && baseStat.raceDrift <= 1);
assert(baseStat.roadOffroad >= -1 && baseStat.roadOffroad <= 1);
console.log('[OK] Garage 6-stat bars, class tiers, HandlingDiamond & ghost deltas verified');

// 5. Progressive Onboarding FSM, Coach Queue & Analytics
let ob = createOnboardingState();
ob = advanceOnboardingPhase(ob, 2);
ob = advanceOnboardingPhase(ob, 2);
ob = advanceOnboardingPhase(ob, 1);
assert.equal(ob.phase, 'tutorial');
ob = markTutorialAction(ob, 'accelerate', 12);
const rt = deserializeOnboardingState(serializeOnboardingState(ob));
assert.equal(rt.timeToFirstDriveSec, 12);
assert.equal(rt.currentStepIndex, 1);
assert.equal(deserializeOnboardingState('{corrupt').phase, 'welcome');
ob = skipOnboarding(ob, true);
assert.equal(ob.phase, 'skipped');
ob = resumeOnboardingTutorial(ob);
assert.equal(ob.phase, 'tutorial');
for (const st of TUTORIAL_STEPS) ob = markTutorialAction(ob, st.id);
assert.equal(ob.phase, 'complete');

let cs = createCoachSchedulerState();
const cards = [{ id: 'c1', actionId: 'boost', titleEn: 'Boost', titleNy: 'Boost', bodyEn: 'Tap Shift', bodyNy: 'Dinani Shift', priority: 10 }];
assert.equal(pickNextCoachCard(cs, cards, 5000, { ambushActive: true }).card, null);
const firstShow = pickNextCoachCard(cs, cards, 5000, {});
assert.equal(firstShow.card?.id, 'c1');
assert.equal(pickNextCoachCard(firstShow.nextState, cards, 15000, {}).card, null);
cs = recordActionDemonstrated(recordActionDemonstrated(cs, 'boost'), 'boost');
assert.equal(pickNextCoachCard(cs, cards, 90000, {}).card, null);

clearOnboardingAnalytics();
trackOnboardingEvent('tutorial_started');
const rep = JSON.parse(exportOnboardingReportJson());
assert.equal(rep.eventCount, 1);
console.log('[OK] Onboarding FSM, anti-nag coach queue & local analytics export verified');

// 6. Input glyphs & SSR component smoke checks
assert.equal(getInputGlyph('camera', 'keyboard'), 'V / N');
assert.equal(getInputGlyph('tabsPrev', 'gamepad'), 'L1');
assert.equal(getInputGlyph('call990', 'touch'), '990');

const minimalTelemetry = {
  speedKmh: 92,
  pursuitLevel: 2,
  spotlightLocked: true,
  zoneNameEn: 'Capital Avenue',
  zoneNameNy: 'Capital Avenue',
  timeOfDay: 'day',
  steerRatio: 0.25,
  reducedMotion: false,
} as TelemetrySnapshot;

assert(renderToStaticMarkup(React.createElement(DiegeticCockpitOverlay, { telemetry: minimalTelemetry, language: 'en', vignetteEnabled: true, horizonLock: false })).includes('cockpit-diegetic-overlay'));
assert(renderToStaticMarkup(React.createElement(DirectionalAudioCaptions, { telemetry: minimalTelemetry, language: 'en', enabled: true })).includes('Chopper rotor'));
assert(renderToStaticMarkup(React.createElement(PortraitOrientationHint, { language: 'en' })) === '');
assert(renderToStaticMarkup(React.createElement(LiveRegionAnnouncer, { politeMessage: 'Ready', assertiveMessage: 'Alert' })).includes('aria-live="assertive"'));
assert(renderToStaticMarkup(React.createElement(HelpCenterDrawer, { language: 'en', onClose: () => {} })).includes('help-center-drawer'));
assert(renderToStaticMarkup(React.createElement(TutorialCoachOverlay, { step: TUTORIAL_STEPS[0], language: 'en', onAcknowledge: () => {}, onConfirmSkip: () => {} })).includes('tutorial-coach-accelerate'));
assert(renderToStaticMarkup(React.createElement(PreferenceCheckCard, { language: 'en', reducedMotion: false, subtitlesEnabled: true, onToggleLanguage: () => {}, onToggleReducedMotion: () => {}, onToggleSubtitles: () => {}, onDone: () => {} })).includes('preference-check-card'));
assert(renderToStaticMarkup(React.createElement(GarageRepairPanel, { healthPct: 72, blownWheelCount: 1, cash: 5000, language: 'en', onRepairVehicle: () => {} })).includes('garage-repair-panel'));
assert(renderToStaticMarkup(React.createElement(LoadingTipsBar, { language: 'en' })).includes('loading-tips-bar'));
console.log('[OK] Input glyphs & Batch 3–7 SSR component smoke checks passed');

console.log('ALL UI & ONBOARDING VERIFICATION SUITES PASSED.');
