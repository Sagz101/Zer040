/**
 * HUD Profile definitions controlling zone visibility across play styles:
 * - full: Complete console-grade instrumentation & tactical overlays
 * - minimal: Clean speed/objective/minimap/alerts only
 * - cinematic: Unobstructed chase view (keeps only pursuit bar, speed dial, critical alerts)
 * - cockpit: First-person view (suppresses duplicate speed dial when diegetic dash is active)
 */

import type { HudProfileId } from '../design/uiConfig';
import type { TelemetrySnapshot } from '../../types/game';

export interface HudProfileRules {
  id: HudProfileId;
  showLocationZone: boolean;
  showMissionStrip: boolean;
  showMinimap: boolean;
  showSpeedDial: boolean;
  showRadioTicker: boolean;
  showStyleCard: boolean;
  showAmbientCallouts: boolean;
  showSubtitles: boolean;
  showHints: boolean;
  showTopRightEconomy: boolean;
}

export const HUD_PROFILES: Readonly<Record<HudProfileId, HudProfileRules>> = Object.freeze({
  full: Object.freeze({
    id: 'full',
    showLocationZone: true,
    showMissionStrip: true,
    showMinimap: true,
    showSpeedDial: true,
    showRadioTicker: true,
    showStyleCard: true,
    showAmbientCallouts: true,
    showSubtitles: true,
    showHints: true,
    showTopRightEconomy: true,
  }),
  minimal: Object.freeze({
    id: 'minimal',
    showLocationZone: false,
    showMissionStrip: true,
    showMinimap: true,
    showSpeedDial: true,
    showRadioTicker: false,
    showStyleCard: false,
    showAmbientCallouts: false,
    showSubtitles: true,
    showHints: false,
    showTopRightEconomy: true,
  }),
  cinematic: Object.freeze({
    id: 'cinematic',
    showLocationZone: false,
    showMissionStrip: false,
    showMinimap: false,
    showSpeedDial: true,
    showRadioTicker: false,
    showStyleCard: false,
    showAmbientCallouts: false,
    showSubtitles: false,
    showHints: false,
    showTopRightEconomy: false,
  }),
  cockpit: Object.freeze({
    id: 'cockpit',
    showLocationZone: true,
    showMissionStrip: true,
    showMinimap: true,
    showSpeedDial: true, // compact corner readout stays available while diegetic dash matures in Batch 3
    showRadioTicker: true,
    showStyleCard: false,
    showAmbientCallouts: false,
    showSubtitles: true,
    showHints: false,
    showTopRightEconomy: true,
  }),
});

export function resolveActiveHudProfile(
  minimalHud: boolean,
  explicitProfile?: HudProfileId,
  cameraMode?: TelemetrySnapshot['cameraMode'],
): HudProfileRules {
  if (minimalHud) return HUD_PROFILES.cinematic;
  if (explicitProfile && HUD_PROFILES[explicitProfile]) return HUD_PROFILES[explicitProfile];
  if (cameraMode === 'cockpit') return HUD_PROFILES.cockpit;
  return HUD_PROFILES.full;
}
