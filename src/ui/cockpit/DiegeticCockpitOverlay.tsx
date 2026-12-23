/**
 * Diegetic First-Person Cockpit Frame Overlay (RHD Malawi spec):
 * - Subtle interior visor/vignette framing (respects cockpitVignette toggle)
 * - Compact upper-center rearview mirror readout strip (awareness / behind threat)
 * - Right-hand dash cluster preview + left-side infotainment screen showing live
 *   route cue, radio track, ambush warning & 990 status
 * - Animated steering wheel rim coupled directly to telemetry.steerRatio
 *
 * Original ZERO40 styling only — zero real car brand badges or logos.
 */

import { UI_CONFIG } from '../design/uiConfig';
import { getRadioTrackMeta } from '../../game/radioData';
import { IconRadio, IconShieldAlert } from '../design/icons';
import type { Language, TelemetrySnapshot } from '../../types/game';

export interface DiegeticCockpitOverlayProps {
  telemetry: TelemetrySnapshot;
  language: Language;
  vignetteEnabled: boolean;
  horizonLock: boolean;
}

export function DiegeticCockpitOverlay({
  telemetry,
  language,
  vignetteEnabled,
  horizonLock,
}: DiegeticCockpitOverlayProps) {
  const steerDeg = Math.max(
    -UI_CONFIG.camera.wheelMaxDeg,
    Math.min(UI_CONFIG.camera.wheelMaxDeg, (telemetry.steerRatio ?? 0) * 145),
  );
  const trackMeta =
    telemetry.activeRadioTrack && telemetry.activeRadioTrack !== 'off'
      ? getRadioTrackMeta(telemetry.activeRadioTrack)
      : null;
  const ambushActive = telemetry.ambush?.phase === 'WARNING' || telemetry.ambush?.phase === 'AMBUSH';
  const threatBehind = telemetry.pursuitLevel > 0 || telemetry.spotlightLocked;

  const gearLabel =
    telemetry.currentGear ??
    (telemetry.speedKmh < 2 ? 'N' : String(Math.min(6, Math.max(1, Math.ceil(telemetry.speedKmh / 28)))));

  return (
    <div
      data-hud-zone="cockpit-overlay"
      data-testid="cockpit-diegetic-overlay"
      data-horizon-lock={horizonLock ? 'true' : 'false'}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 overflow-hidden select-none"
      style={{ zIndex: 7 }}
    >
      {/* Subtle windshield depth vignette */}
      {vignetteEnabled ? (
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 44%, transparent 56%, rgba(4, 8, 12, 0.56) 100%)',
          }}
        />
      ) : null}

      {/* Compact upper-center rearview mirror threat housing */}
      <div className="hidden md:flex justify-center pt-14">
        <div
          className={`flex items-center justify-between gap-4 w-56 h-8 px-3 rounded-b-[var(--ds-radius-md)] border-x border-b shadow-lg ${
            threatBehind
              ? 'border-[var(--ds-danger)]/60 bg-[#1a0a0d]/78'
              : 'border-white/15 bg-[#070e13]/70'
          }`}
        >
          <span className="font-mono-tabular text-[9px] uppercase tracking-wider text-[var(--ds-text-muted)]">
            REAR
          </span>
          <span
            className={`font-display text-[10px] font-bold uppercase tracking-wider ${
              threatBehind ? 'text-[var(--ds-danger-text)]' : 'text-[var(--ds-text-secondary)]'
            }`}
          >
            {telemetry.spotlightLocked
              ? 'Chopper Overhead'
              : telemetry.pursuitLevel > 0
                ? `Pursuit L${telemetry.pursuitLevel}`
                : 'Clear'}
          </span>
        </div>
      </div>

      {/* Bottom RHD Cockpit Dash: Left Infotainment Screen + Right Wheel/Cluster */}
      <div className="hidden md:flex items-end justify-between gap-6 px-8 pb-3 absolute inset-x-0 bottom-0">
        {/* Infotainment Nav & Radio Screen (left side of dash in RHD car) */}
        <div className="w-60 rounded-t-[var(--ds-radius-md)] border-x border-t border-white/15 bg-[#060d12]/88 px-3 py-2.5 shadow-2xl space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[9px] font-mono-tabular text-[var(--ds-text-muted)]">
            <span className="truncate uppercase">
              {language === 'en' ? telemetry.zoneNameEn : telemetry.zoneNameNy}
            </span>
            <span className="shrink-0 text-[var(--ds-accent-text)] font-bold">
              {telemetry.timeClockLabel || telemetry.timeOfDay.toUpperCase()}
            </span>
          </div>

          {ambushActive && telemetry.ambush ? (
            <div className="flex items-center gap-1.5 rounded-[var(--ds-radius-xs)] border border-[var(--ds-danger)]/55 bg-[#290b0f]/90 px-2 py-1 text-[10px] font-display font-bold text-[var(--ds-danger-text)]">
              <IconShieldAlert size={13} className="shrink-0" />
              <span className="truncate">
                {telemetry.ambush.policeStatus === 'DISPATCHED'
                  ? `990 ETA ${telemetry.ambush.policeEtaSec ?? 0}s`
                  : 'Ambush · Call 990'}
              </span>
            </div>
          ) : telemetry.escapeGuidance?.active ? (
            <div className="rounded-[var(--ds-radius-xs)] border border-emerald-400/35 bg-[#081f18]/85 px-2 py-1 text-[10px] font-mono-tabular text-[var(--ds-success-text)] truncate">
              {language === 'ny' ? telemetry.escapeGuidance.targetLabelNy : telemetry.escapeGuidance.targetLabelEn} · {telemetry.escapeGuidance.distM}m
            </div>
          ) : (
            <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-[var(--ds-accent)]/75"
                style={{ width: `${Math.min(100, Math.max(12, telemetry.speedKmh * 0.6))}%` }}
              />
            </div>
          )}

          {trackMeta ? (
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--ds-text-secondary)] truncate">
              <IconRadio size={12} className="shrink-0 text-[var(--ds-accent-text)]" />
              <span className="truncate font-semibold">
                {language === 'ny' ? trackMeta.titleNy : trackMeta.titleEn}
              </span>
              <span className="font-mono-tabular text-[9px] text-[var(--ds-text-muted)] shrink-0">
                {trackMeta.freqLabel}
              </span>
            </div>
          ) : (
            <div className="text-[9px] font-mono-tabular text-[var(--ds-text-muted)]">
              ZERO40 NAV · STANDBY
            </div>
          )}
        </div>

        {/* RHD Steering Wheel & Diegetic Digital Cluster */}
        <div className="relative flex flex-col items-center">
          {/* Digital cluster readout behind wheel rim */}
          <div className="mb-1 flex items-center gap-3 rounded-[var(--ds-radius-sm)] border border-white/12 bg-[#050b10]/85 px-3 py-1 font-mono-tabular text-[11px] shadow-lg">
            <span className="font-display font-bold text-[var(--ds-accent-text)]">G{gearLabel}</span>
            <span className="font-bold text-[var(--ds-text-primary)]">{telemetry.speedKmh}</span>
            <span className="text-[9px] text-[var(--ds-text-muted)]">km/h</span>
            <span className={telemetry.absActive ? 'text-[var(--ds-warning-text)] text-[9px]' : 'text-stone-600 text-[9px]'}>
              ABS
            </span>
            <span className={telemetry.espActive ? 'text-sky-300 text-[9px]' : 'text-stone-600 text-[9px]'}>
              ESP
            </span>
          </div>

          {/* Original geometric steering wheel arc (no brand emblem) */}
          <svg
            width="184"
            height="58"
            viewBox="0 0 184 58"
            className="opacity-75"
            style={{
              transform: `rotate(${steerDeg.toFixed(1)}deg)`,
              transformOrigin: '92px 86px',
              transition: telemetry.reducedMotion ? 'none' : 'transform 60ms linear',
            }}
          >
            <path
              d="M 16 56 A 78 78 0 0 1 168 56"
              fill="none"
              stroke="#1a242c"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 16 56 A 78 78 0 0 1 168 56"
              fill="none"
              stroke="rgba(255,255,255,0.18)"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Top-dead-center motorsport marker */}
            <rect x="89" y="1" width="6" height="12" rx="1" fill="var(--ds-accent)" />
          </svg>
        </div>
      </div>
    </div>
  );
}
