/**
 * Single source of truth for UI stacking order across the entire application.
 * Guarantees: world < windshield crack plane < HUD < ticker < toasts < modals < onboarding < debug.
 */

export const Z_INDEX = Object.freeze({
  world: 0,
  crackPlane: 5,
  guidance3d: 8,
  hud: 10,
  hudFloating: 22,
  radioTicker: 28,
  storyOverlay: 30,
  toasts: 40,
  banners: 45,
  modals: 60,
  confirmModal: 70,
  onboarding: 80,
  orientationHint: 90,
  debug: 100,
} as const);

export type ZIndexLayer = keyof typeof Z_INDEX;
