/**
 * Bottom Speedometer Cluster Zone:
 * - Circular motorsport tachometer/RPM arc with redline band + inner boost arc
 * - Direct rAF SVG stroke-dashoffset bypass for silky needle/arc motion
 * - Gear readout, ABS / ESP / TCS lamps, speed limit sign, Fuel & Hull indicators
 * - Dedicated Hijack Meter priority slot directly above the speedometer when threatened
 *
 * Preserves existing test hooks:
 * - data-hud-element="speed-dial"
 * - data-testid="driving-speed-dial"
 * - data-hud-anchor / data-hud-customized / --hud-scale
 * - title="Hull" rendered only when health < 100
 */

import { useEffect, useRef, type CSSProperties } from 'react';
import { UI_CONFIG, type SpeedUnit } from '../design/uiConfig';
import { formatSpeed } from '../design/i18n';
import { IconFuel, IconShieldAlert } from '../design/icons';
import type { HudElementLayout, TelemetrySnapshot } from '../../types/game';

export interface SpeedometerClusterZoneProps {
  telemetry: TelemetrySnapshot;
  speedUnit?: SpeedUnit;
  speedLabel: string;
  speedLimitTitle: string;
  overSpeedLimit: boolean;
  speeding: boolean;
  layoutCfg: HudElementLayout;
  customized: boolean;
  styleVars: CSSProperties;
}

export function SpeedometerClusterZone({
  telemetry,
  speedUnit = 'kmh',
  speedLabel,
  speedLimitTitle,
  overSpeedLimit,
  speeding,
  layoutCfg,
  customized,
  styleVars,
}: SpeedometerClusterZoneProps) {
  const rpmArcRef = useRef<SVGCircleElement | null>(null);
  const boostArcRef = useRef<SVGCircleElement | null>(null);
  const targetRpmRef = useRef(0.14);
  const currentRpmRef = useRef(0.14);
  const targetBoostRef = useRef(100);
  const currentBoostRef = useRef(100);

  const gearLabel =
    telemetry.currentGear ??
    (telemetry.speedKmh < 2
      ? 'N'
      : telemetry.speedKmh < 28
        ? '1'
        : telemetry.speedKmh < 56
          ? '2'
          : telemetry.speedKmh < 86
            ? '3'
            : telemetry.speedKmh < 118
              ? '4'
              : telemetry.speedKmh < 150
                ? '5'
                : '6');

  const rpmRatio = Math.max(
    0.08,
    Math.min(
      1,
      telemetry.engineRpmRatio ??
        (telemetry.speedKmh < 2 ? 0.14 : Math.min(0.96, 0.3 + ((telemetry.speedKmh % 32) / 32) * 0.65)),
    ),
  );
  const boostPct = Math.max(0, Math.min(100, telemetry.boostCharge));

  const rpmR = 32;
  const rpmCirc = 2 * Math.PI * rpmR;
  const rpmArcSpan = rpmCirc * 0.72;
  const rpmDashOffset = rpmArcSpan * (1 - rpmRatio);
  const rpmRedline = rpmRatio > 0.84;

  const boostR = 25;
  const boostCirc = 2 * Math.PI * boostR;
  const boostArcSpan = boostCirc * 0.72;
  const boostDashOffset = boostArcSpan * (1 - boostPct / 100);

  // Push latest targets to rAF loop (zero React re-render overhead for needle smoothing)
  targetRpmRef.current = rpmRatio;
  targetBoostRef.current = boostPct;

  useEffect(() => {
    if (typeof window === 'undefined' || telemetry.reducedMotion) return;
    let rafId = 0;
    const tick = () => {
      currentRpmRef.current += (targetRpmRef.current - currentRpmRef.current) * 0.24;
      currentBoostRef.current += (targetBoostRef.current - currentBoostRef.current) * 0.22;
      if (rpmArcRef.current) {
        const nextOffset = rpmArcSpan * (1 - currentRpmRef.current);
        rpmArcRef.current.setAttribute('stroke-dashoffset', nextOffset.toFixed(2));
      }
      if (boostArcRef.current) {
        const nextBoostOffset = boostArcSpan * (1 - currentBoostRef.current / 100);
        boostArcRef.current.setAttribute('stroke-dashoffset', nextBoostOffset.toFixed(2));
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [telemetry.reducedMotion, rpmArcSpan, boostArcSpan]);

  const formattedSpeed = formatSpeed(telemetry.speedKmh, speedUnit);
  const amb = telemetry.ambush;
  const showHijackPriority = Boolean(amb && (amb.hijackMeterPct > 0 || amb.hijackInGrace));
  const fuelPct = amb?.fuelPct;
  const lowFuel =
    typeof fuelPct === 'number' && (fuelPct <= UI_CONFIG.hud.lowFuelThresholdPct || Boolean(amb?.fuelLeaking));

  return (
    <div
      data-hud-zone="speedometer-cluster"
      className="ds-hud-zone flex flex-col items-center gap-1.5"
    >
      {/* Dedicated Hijack Meter priority slot directly above speedometer */}
      {showHijackPriority && amb ? (
        <div
          data-testid="hijack-priority-meter"
          role="alert"
          aria-live="assertive"
          className="w-[216px] sm:w-[244px] rounded-[var(--ds-radius-sm)] border border-[var(--ds-danger)]/80 bg-[#26090c]/94 px-2.5 py-1.5 shadow-xl space-y-1"
        >
          <div className="flex items-center justify-between gap-2 font-display text-[10px] font-bold uppercase tracking-wider text-[var(--ds-danger-text)]">
            <span className="flex items-center gap-1 truncate">
              <IconShieldAlert size={14} className="shrink-0" />
              {amb.hijackInGrace ? 'Stalled · Move Now' : 'Hijack Risk'}
            </span>
            <span className="font-mono-tabular shrink-0">{amb.hijackMeterPct}%</span>
          </div>
          <div className="h-1.5 w-full rounded-[var(--ds-radius-xs)] bg-black/55 overflow-hidden">
            <div
              className="h-full bg-[var(--ds-danger)] transition-[width] duration-75"
              style={{ width: `${Math.min(100, amb.hijackMeterPct)}%` }}
            />
          </div>
        </div>
      ) : null}

      <div
        data-hud-element="speed-dial"
        data-testid="driving-speed-dial"
        data-hud-anchor={layoutCfg.position}
        data-hud-customized={customized ? 'true' : undefined}
        data-rpm-redline={rpmRedline ? 'true' : undefined}
        data-speeding={speeding ? 'true' : undefined}
        data-over-limit={overSpeedLimit ? 'true' : undefined}
        data-boosting={telemetry.boosting ? 'true' : undefined}
        style={styleVars}
        className="z40-driving-instrument ds-animate flex items-center gap-2.5 rounded-[var(--ds-radius-sm)] border border-[var(--ds-border-subtle)] bg-gradient-to-b from-[#0f181f]/94 to-[#080d11]/95 px-2.5 py-1.5 shadow-2xl"
      >
        <div className="relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center shrink-0">
          <svg viewBox="0 0 80 80" className="w-full h-full rotate-[140deg]" aria-label="Tachometer and Boost">
            <circle
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke="rgba(255,255,255,0.12)"
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan} ${rpmCirc}`}
              strokeLinecap="butt"
            />
            <circle
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke="rgba(239,68,68,0.52)"
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan * 0.18} ${rpmCirc}`}
              strokeDashoffset={-rpmArcSpan * 0.82}
              strokeLinecap="butt"
            />
            <circle
              ref={rpmArcRef}
              cx="40"
              cy="40"
              r={rpmR}
              fill="none"
              stroke={rpmRedline ? 'var(--ds-danger)' : telemetry.boosting ? '#d946ef' : '#38bdf8'}
              strokeWidth="4.5"
              strokeDasharray={`${rpmArcSpan} ${rpmCirc}`}
              strokeDashoffset={rpmDashOffset}
              strokeLinecap="butt"
            />
            <circle
              cx="40"
              cy="40"
              r={boostR}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="3"
              strokeDasharray={`${boostArcSpan} ${boostCirc}`}
            />
            <circle
              ref={boostArcRef}
              cx="40"
              cy="40"
              r={boostR}
              fill="none"
              stroke={telemetry.boosting ? '#22d3ee' : telemetry.boostReady ? '#2dd4bf' : 'var(--ds-accent)'}
              strokeWidth="3"
              strokeDasharray={`${boostArcSpan} ${boostCirc}`}
              strokeDashoffset={boostDashOffset}
              strokeLinecap="round"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
            <span className="font-display text-sm sm:text-base font-bold tabular-nums text-[var(--ds-text-primary)]">
              G{gearLabel}
            </span>
            <span className="text-[8px] font-mono-tabular text-sky-300/90 mt-0.5">
              {Math.round(boostPct)}%
            </span>
          </div>
        </div>

        <div className="min-w-[82px] sm:min-w-[100px]">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-display text-2xl sm:text-3xl font-bold tabular-nums leading-none ${
                speeding ? 'text-[var(--ds-danger-text)]' : overSpeedLimit ? 'text-[var(--ds-warning-text)]' : 'text-[var(--ds-text-primary)]'
              }`}
            >
              {formattedSpeed.value}
            </span>
            <span className="text-[10px] font-mono-tabular text-[var(--ds-text-muted)] uppercase">
              {speedUnit === 'mph' ? formattedSpeed.unitLabel : speedLabel}
            </span>
          </div>

          <div className="mt-1 flex items-center gap-1.5 font-mono-tabular text-[8px] font-bold tracking-wider">
            <span className={telemetry.absActive ? 'text-[var(--ds-warning-text)]' : 'text-stone-600'}>ABS</span>
            <span className={telemetry.espActive ? 'text-sky-300' : 'text-stone-600'}>ESP</span>
            <span className={telemetry.tcsActive ? 'text-rose-400' : 'text-stone-600'}>TCS</span>
            {telemetry.boosting ? <span className="text-fuchsia-300">NOS</span> : null}
            {lowFuel ? (
              <span className="inline-flex items-center gap-0.5 text-[var(--ds-warning-text)]">
                <IconFuel size={10} />
                {amb?.fuelLeaking ? 'LEAK' : `${fuelPct}%`}
              </span>
            ) : null}
          </div>

          {telemetry.health < 100 && (
            <div className="mt-1 h-1 w-full rounded-[1px] bg-stone-800 overflow-hidden" title="Hull">
              <div
                className={`h-full ${telemetry.health > UI_CONFIG.hud.criticalHealthThresholdPct ? 'bg-[var(--ds-accent)]' : 'bg-[var(--ds-danger)]'}`}
                style={{ width: `${Math.max(0, Math.min(100, telemetry.health))}%` }}
              />
            </div>
          )}
          {(telemetry.blownWheelCount ?? 0) > 0 && (
            <div className="mt-0.5 font-mono-tabular text-[9px] font-bold tracking-wide text-[var(--ds-danger-text)]">
              {telemetry.blownWheelCount === 1 ? 'TYRE BLOWN' : `${telemetry.blownWheelCount} TYRES BLOWN`}
            </div>
          )}
        </div>

        <div
          className={`z40-speed-limit-sign flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 rounded-full border-[3px] border-red-600 bg-stone-100 text-[#111518] shrink-0${
            speeding || overSpeedLimit ? ' is-alert' : ''
          }`}
          title={speedLimitTitle}
        >
          <span className="font-display text-[11px] sm:text-xs font-bold tabular-nums">
            {telemetry.speedLimitKmh}
          </span>
        </div>
      </div>
    </div>
  );
}
