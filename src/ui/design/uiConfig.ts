/**
 * Single deep-frozen configuration source for ZERO40 UI, HUD, camera, garage,
 * and onboarding timings/thresholds. No magic numbers in UI components.
 */

export type HudProfileId = 'full' | 'minimal' | 'cinematic' | 'cockpit';
export type InputDeviceKind = 'keyboard' | 'gamepad' | 'touch';
export type SpeedUnit = 'kmh' | 'mph';
export type ColorBlindPreset = 'none' | 'deuteranopia' | 'protanopia' | 'tritanopia';

export interface HudZoneBounds {
  id: string;
  anchor: 'top-left' | 'top-center' | 'top-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'left-edge';
  width: number;
  height: number;
}

export const UI_CONFIG = Object.freeze({
  version: 1,
  hud: Object.freeze({
    maxTextHz: 20,
    needleRafHz: 60,
    frameBudgetMs: 1.0,
    locationFadeIdleMs: 6000,
    locationFadeOpacity: 0.4,
    radioTickerShowMs: 4000,
    maxVisibleBanners: 2,
    maxFlashHz: 3,
    minScalePct: 75,
    maxScalePct: 150,
    defaultScalePct: 100,
    minTouchTargetPx: 48,
    minTouchTargetCompactPx: 44,
    safeAreaDefaultPx: 12,
    minimapZoomMin: 0.72,
    minimapZoomMax: 1.35,
    lowFuelThresholdPct: 20,
    criticalHealthThresholdPct: 30,
    ambushHijackWarningPct: 50,
    defaultProfile: 'full' as HudProfileId,
    supportedResolutions: Object.freeze([
      Object.freeze({ name: 'phone-portrait-narrow', width: 360, height: 640 }),
      Object.freeze({ name: 'phone-landscape', width: 640, height: 360 }),
      Object.freeze({ name: 'hd-720p', width: 1280, height: 720 }),
      Object.freeze({ name: 'fhd-1080p', width: 1920, height: 1080 }),
      Object.freeze({ name: 'ultrawide-1080p', width: 2560, height: 1080 }),
    ]),
  }),
  motion: Object.freeze({
    fastMs: 120,
    normalMs: 200,
    slowMs: 320,
    cameraBlendMs: 320,
    garageSwapMs: 480,
    toastDefaultMs: 3600,
    undoWindowMs: 5000,
    graphicsRevertSec: 10,
    attractIdleSec: 30,
  }),
  camera: Object.freeze({
    defaultFov: 75,
    minFov: 60,
    maxFov: 100,
    cockpitBaseFov: 76,
    maxSpeedFovBonus: 12,
    maxLookAheadYawRad: 0.24,
    mirrorTargetFpsLow: 0,
    mirrorTargetFpsMid: 15,
    mirrorTargetFpsHigh: 30,
    wheelMaxDeg: 270,
  }),
  garage: Object.freeze({
    autoRotateIdleMs: 5000,
    maxMobileDpr: 1.5,
    statScaleMax: 100,
    revAnimMs: 650,
  }),
  onboarding: Object.freeze({
    welcomeMaxSec: 10,
    targetTimeToFirstDriveSec: 30,
    minCoachGapMs: 20000,
    maxVisibleCoachCards: 1,
    suppressAfterDemonstratedCount: 2,
    ruralAlertAfterDriveSec: 240,
    totalTutorialSteps: 8,
  }),
  breakpoints: Object.freeze({
    mobilePortraitMax: 520,
    mobileLandscapeMax: 900,
    tabletMax: 1199,
    desktopMin: 1200,
    ultrawideMin: 2100,
  }),
  a11y: Object.freeze({
    wcagAaNormal: 4.5,
    wcagAaLarge: 3.0,
    minCaptionScale: 0.85,
    maxCaptionScale: 1.4,
  }),
});

export type UiConfig = typeof UI_CONFIG;
