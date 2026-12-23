/**
 * Restyled Rural Bandit Ambush & 990 Dispatch compact panel using design tokens
 * and consistent original SVG icons. Preserves data-testid="rural-ambush-hud"
 * and data-testid="call-990-btn" and >=48px touch target.
 */

import { UI_CONFIG } from '../design/uiConfig';
import { IconPhoneCall, IconShieldAlert, IconSignal } from '../design/icons';
import type { TelemetrySnapshot } from '../../types/game';

export interface RuralAmbushPanelProps {
  ambush: NonNullable<TelemetrySnapshot['ambush']>;
  showKeyHints: boolean;
  callKey: string;
  muteSafeCues: boolean;
  hintsDisabled: boolean;
  onCallPolice?: () => void;
}

export function RuralAmbushPanel({
  ambush,
  showKeyHints,
  callKey,
  muteSafeCues,
  hintsDisabled,
  onCallPolice,
}: RuralAmbushPanelProps) {
  const activeThreat = ambush.phase === 'WARNING' || ambush.phase === 'AMBUSH';
  const lowFuel = ambush.fuelPct <= UI_CONFIG.hud.lowFuelThresholdPct || ambush.fuelLeaking;
  const callDisabled = ambush.policeStatus === 'DISPATCHED' || (ambush.lockoutRemainingSec ?? 0) > 0;

  return (
    <div
      data-testid="rural-ambush-hud"
      data-hud-zone="rural-ambush"
      className={`ds-hud-zone w-[228px] sm:w-[252px] rounded-[var(--ds-radius-sm)] border px-2.5 py-2 text-[10px] space-y-1.5 shadow-lg ${
        activeThreat
          ? 'border-[var(--ds-danger)]/65 bg-[#1b0b0d]/92 text-red-50'
          : 'ds-panel text-[var(--ds-text-primary)]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-display font-bold truncate">
          <IconShieldAlert
            size={15}
            className={activeThreat ? 'text-[var(--ds-danger-text)] shrink-0' : 'text-[var(--ds-accent-text)] shrink-0'}
          />
          <span className="truncate">
            {ambush.phase === 'WARNING'
              ? 'AMBUSH AHEAD'
              : ambush.phase === 'AMBUSH'
                ? 'RURAL AMBUSH'
                : ambush.phase === 'RESOLUTION'
                  ? ambush.outcome
                  : 'RURAL CORRIDOR'}
          </span>
        </div>
        <div
          className="flex items-center gap-1 font-mono-tabular shrink-0"
          aria-label={`Cellular signal ${ambush.signalBars} of 4 bars`}
        >
          <IconSignal
            size={14}
            bars={ambush.signalBars}
            className={ambush.signalBars >= 2 ? 'text-[var(--ds-success-text)]' : 'text-[var(--ds-warning-text)]'}
          />
          <span className="text-[10px] text-[var(--ds-text-secondary)]">{ambush.signalBars}/4</span>
        </div>
      </div>

      {muteSafeCues && activeThreat ? (
        <div className="rounded-[var(--ds-radius-xs)] bg-amber-500/20 border border-[var(--ds-warning)]/45 px-1.5 py-0.5 text-[9px] font-bold text-[var(--ds-warning-text)]">
          VISUAL ALERT · SHOTS / ROADBLOCK ACTIVE
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-1 font-mono-tabular text-[9px] text-[var(--ds-text-secondary)]">
        <span>
          Wheels {4 - ambush.puncturedWheels}/4 · Eng {ambush.enginePct}%
        </span>
        <span className={lowFuel ? 'text-[var(--ds-warning-text)] font-bold' : ''}>
          Fuel {ambush.fuelPct}%{ambush.fuelLeaking ? ' LEAK' : ''}
        </span>
      </div>

      {ambush.policeStatus === 'DISPATCHED' && ambush.policeEtaSec !== null ? (
        <div className="font-mono-tabular text-[10px] font-bold text-sky-300">
          990 En Route · ETA {ambush.policeEtaSec}s
        </div>
      ) : null}
      {ambush.lockoutRemainingSec !== null && ambush.lockoutRemainingSec > 0 ? (
        <div className="font-mono-tabular text-[10px] font-bold text-[var(--ds-warning-text)]">
          990 Lockout · {ambush.lockoutRemainingSec}s
        </div>
      ) : null}

      {!hintsDisabled && ambush.tutorialHint ? (
        <div className="text-[9px] leading-snug text-teal-200 bg-black/30 rounded-[var(--ds-radius-xs)] px-1.5 py-1">
          {ambush.tutorialHint}
        </div>
      ) : null}

      {onCallPolice ? (
        <button
          type="button"
          data-testid="call-990-btn"
          onClick={onCallPolice}
          disabled={callDisabled}
          className={`ds-focus-ring w-full min-h-[48px] rounded-[var(--ds-radius-xs)] border px-2.5 flex items-center justify-center gap-1.5 font-display text-[11px] font-bold cursor-pointer touch-btn ${
            callDisabled
              ? 'bg-stone-800/80 border-white/10 text-stone-400 cursor-not-allowed'
              : activeThreat
                ? 'bg-sky-500 hover:bg-sky-400 border-sky-300 text-[#06131c]'
                : 'bg-[#122029] hover:bg-[#192c38] border-sky-400/35 text-sky-200'
          }`}
        >
          <IconPhoneCall size={14} className="shrink-0" />
          <span>
            {ambush.policeStatus === 'DISPATCHED'
              ? `990 ETA ${ambush.policeEtaSec ?? 0}s`
              : (ambush.lockoutRemainingSec ?? 0) > 0
                ? `Locked ${ambush.lockoutRemainingSec}s`
                : `Call 990${showKeyHints ? ` [${callKey}]` : ''}`}
          </span>
        </button>
      ) : null}
    </div>
  );
}
