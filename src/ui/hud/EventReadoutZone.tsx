/**
 * Top-Center HUD Zone: Mission Strip, Drift/Event Readout, Pursuit State Bar,
 * Landing Strip Selector, and Priority-Queued Alert Banners (capped at
 * UI_CONFIG.hud.maxVisibleBanners = 2).
 */

import React from 'react';
import { IconShieldAlert, IconWarning } from '../design/icons';
import { selectVisibleAlerts, type QueuedHudAlert } from './alertQueue';
import type { Language, LandingSiteId, TelemetrySnapshot } from '../../types/game';

export interface EventReadoutZoneProps {
  showMissionStrip: boolean;
  minimalHud: boolean;
  language: Language;
  objectiveLine: string;
  telemetry: TelemetrySnapshot;
  isGround: boolean;
  pursuitMoved: boolean;
  pursuitStateBar: React.ReactNode;
  sitePickerExpanded: boolean;
  activeSite?: TelemetrySnapshot['landingSites'][number];
  showTouchControls: boolean;
  onSelectLandingSite: (site: LandingSiteId) => void;
  onSetSitePickerExpanded: (expanded: boolean) => void;
  queuedAlerts: QueuedHudAlert[];
  showAmbientCallouts: boolean;
}

export function EventReadoutZone({
  showMissionStrip,
  minimalHud,
  language,
  objectiveLine,
  telemetry,
  isGround,
  pursuitMoved,
  pursuitStateBar,
  sitePickerExpanded,
  activeSite,
  showTouchControls,
  onSelectLandingSite,
  onSetSitePickerExpanded,
  queuedAlerts,
  showAmbientCallouts,
}: EventReadoutZoneProps) {
  const visibleAlerts = selectVisibleAlerts(queuedAlerts);

  return (
    <div
      data-hud-element="objective-pursuit"
      data-hud-zone="event-readout"
      className="ds-hud-zone flex flex-col items-center gap-1 flex-1 min-w-[160px] max-w-md sm:max-w-lg text-center px-1 sm:px-2"
    >
      {showMissionStrip && !minimalHud ? (
        <div className="z40-mission-strip w-full max-w-full" data-testid="hud-mission-strip">
          <span className="z40-mission-kicker">{language === 'en' ? 'MISSION' : 'NTCHITO'}</span>
          <span className="truncate font-display text-[11px] font-bold text-[var(--ds-text-primary)] tracking-wide">
            {objectiveLine}
          </span>
        </div>
      ) : null}

      {!minimalHud && isGround && telemetry.driftActive && (telemetry.driftLivePts ?? 0) > 15 ? (
        <div
          data-testid="drift-live-callout"
          className="mt-1 flex items-baseline gap-2 px-3 py-0.5 rounded-[var(--ds-radius-xs)] bg-gradient-to-r from-transparent via-[#0b1318]/85 to-transparent pointer-events-none"
        >
          <span className="font-display text-lg sm:text-xl font-bold tabular-nums text-[var(--ds-text-primary)] ds-text-shadow">
            +{(telemetry.driftLivePts ?? 0).toLocaleString()}
          </span>
          <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-sky-300">
            {language === 'ny' ? 'KUTERERA' : 'DRIFT'}
          </span>
          {(telemetry.styleMultiplier ?? 1) > 1 ? (
            <span className="font-mono-tabular text-[10px] font-bold text-[var(--ds-success-text)]">
              ×{telemetry.styleMultiplier}
            </span>
          ) : null}
        </div>
      ) : null}

      {!pursuitMoved ? pursuitStateBar : null}

      {!minimalHud &&
      (telemetry.vehicleMode === 'dornier228' || telemetry.activeAirMission === 'escapeLanding') ? (
        sitePickerExpanded ? (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
            {telemetry.landingSites.map((site) => {
              const active = telemetry.selectedLandingSite === site.id;
              return (
                <button
                  key={site.id}
                  type="button"
                  onClick={() => {
                    onSelectLandingSite(site.id);
                    onSetSitePickerExpanded(false);
                  }}
                  className={`ds-focus-ring rounded-[var(--ds-radius-sm)] border px-2.5 py-1 text-[10px] font-mono-tabular font-bold cursor-pointer ${
                    showTouchControls ? 'min-h-[44px] min-w-[44px] touch-btn' : 'min-h-[34px]'
                  } ${
                    active
                      ? site.id === 'highland'
                        ? 'border-amber-400 bg-[#291b07]/85 text-amber-200'
                        : 'border-emerald-400 bg-[#0b2619]/85 text-emerald-200'
                      : 'border-white/15 bg-[#0c1317]/78 text-stone-300 hover:text-white'
                  }`}
                >
                  {site.id === 'lakeside' ? 'Lakeside (Easy)' : 'Highland (Hard)'} · {site.distFromPlayerM}m
                </button>
              );
            })}
          </div>
        ) : activeSite ? (
          <button
            type="button"
            onClick={() => onSetSitePickerExpanded(true)}
            className={`ds-focus-ring pointer-events-auto rounded-[var(--ds-radius-sm)] border border-white/15 bg-[#0c1317]/78 px-2.5 text-[10px] font-mono-tabular text-stone-300 hover:text-white cursor-pointer ${
              showTouchControls ? 'min-h-[44px] min-w-[44px] py-2 touch-btn' : 'py-0.5'
            }`}
          >
            Target: {activeSite.id === 'lakeside' ? 'Lakeside' : 'Highland'} · {activeSite.distFromPlayerM}m (Switch)
          </button>
        ) : null
      ) : null}

      {visibleAlerts.map((alert) => (
        <div
          key={alert.id}
          role="alert"
          aria-live={alert.priority === 'critical' ? 'assertive' : 'polite'}
          className={`flex items-center justify-center gap-1.5 rounded-[var(--ds-radius-sm)] border px-2.5 sm:px-3 py-1 text-[10px] sm:text-[11px] leading-tight font-display font-bold shadow max-w-full pointer-events-auto ${
            alert.tone === 'red'
              ? 'border-[var(--ds-danger)]/75 bg-[#32090c]/88 text-red-100'
              : alert.tone === 'amber'
                ? 'border-[var(--ds-warning)]/70 bg-[#291a07]/88 text-amber-100'
                : alert.tone === 'emerald'
                  ? 'border-[var(--ds-success)]/70 bg-[#0c2418]/88 text-emerald-100'
                  : 'border-sky-400/70 bg-[#0b1c28]/88 text-sky-100'
          }`}
        >
          {alert.tone === 'red' ? (
            <IconShieldAlert size={14} className="shrink-0" />
          ) : (
            <IconWarning size={14} className="shrink-0" />
          )}
          <span className="truncate">{alert.text}</span>
          {alert.actionLabel && alert.onAction ? (
            <button
              type="button"
              onClick={alert.onAction}
              className="ds-focus-ring rounded-[var(--ds-radius-xs)] bg-[var(--ds-accent)] hover:brightness-105 px-2.5 py-0.5 min-h-[44px] text-[10px] font-bold text-[var(--ds-text-inverse)] cursor-pointer touch-btn shrink-0"
            >
              {alert.actionLabel}
            </button>
          ) : null}
        </div>
      ))}

      {showAmbientCallouts && !minimalHud ? (
        <>
          {(telemetry.adaptationBannerEn || telemetry.adaptationBannerNy) ? (
            <div className="rounded-[var(--ds-radius-xs)] bg-[#1b1408]/80 px-2.5 py-0.5 text-[10px] font-display font-semibold text-amber-200 max-w-full truncate">
              {language === 'en' ? telemetry.adaptationBannerEn : telemetry.adaptationBannerNy}
            </div>
          ) : null}
          {(telemetry.mercyCalloutEn || telemetry.mercyCalloutNy) ? (
            <div className="rounded-[var(--ds-radius-xs)] bg-[#081f1e]/80 px-2.5 py-0.5 text-[10px] font-medium text-teal-100 max-w-full truncate">
              Auntie Mercy: {language === 'en' ? telemetry.mercyCalloutEn : telemetry.mercyCalloutNy}
            </div>
          ) : null}
          {(telemetry.gripAlertEn || telemetry.gripAlertNy) ? (
            <div className="rounded-[var(--ds-radius-xs)] bg-[#231807]/80 px-2.5 py-0.5 text-[10px] font-display font-bold text-amber-200 max-w-full truncate">
              {language === 'en' ? telemetry.gripAlertEn : telemetry.gripAlertNy}
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
