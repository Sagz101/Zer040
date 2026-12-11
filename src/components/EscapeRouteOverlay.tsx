import { Navigation, ShieldCheck, Trees } from 'lucide-react';
import { ColorBlindMode, Language, TelemetrySnapshot } from '../types/game';
import { isAirVehicleMode } from '../game/flightPhysics';
import { resolveEscapeActionCue } from '../game/escapeGuidance';

interface EscapeRouteOverlayProps {
  telemetry: TelemetrySnapshot;
  language: Language;
  colorBlindMode?: ColorBlindMode;
}

const COMPASS_8 = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const;

function bearingToCardinal(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  return COMPASS_8[Math.round(norm / 45) % 8];
}

export function EscapeRouteOverlay({
  telemetry,
  language,
  colorBlindMode = 'off',
}: EscapeRouteOverlayProps) {
  const esc = telemetry.escapeGuidance;
  if (
    telemetry.playerRole !== 'driver' ||
    isAirVehicleMode(telemetry.vehicleMode) ||
    !esc?.active
  ) {
    return null;
  }

  const holdingCover = Boolean(esc.inCoverNow && esc.distM <= 16);
  const fallbackCues =
    esc.actionCueEn && esc.actionCueNy
      ? { actionCueEn: esc.actionCueEn, actionCueNy: esc.actionCueNy }
      : resolveEscapeActionCue({
          playerX: telemetry.playerX,
          playerZ: telemetry.playerZ,
          onFoot: telemetry.vehicleMode === 'onFoot',
          guidance: esc,
        });

  const actionText = language === 'ny' ? fallbackCues.actionCueNy : fallbackCues.actionCueEn;
  const targetLabel = language === 'ny' ? esc.targetLabelNy : esc.targetLabelEn;
  const cardinal = bearingToCardinal(esc.bearingDeg);
  const isOkabeSafe = colorBlindMode !== 'off';

  const headerText = holdingCover
    ? language === 'ny'
      ? 'POBISALA'
      : 'IN COVER'
    : language === 'ny'
      ? 'NJIRA YOTHAWIRA'
      : 'ESCAPE ROUTE';

  const borderTone = isOkabeSafe
    ? 'border-cyan-400/55 bg-[#071921]/80 backdrop-blur-sm text-cyan-50'
    : esc.urgency === 'plateAlert' && !holdingCover
      ? 'border-amber-400/55 bg-[#1e1507]/80 backdrop-blur-sm text-amber-50'
      : 'border-emerald-400/55 bg-[#071b13]/80 backdrop-blur-sm text-emerald-50';

  const badgeTone = isOkabeSafe
    ? 'bg-cyan-500/20 text-cyan-300'
    : esc.urgency === 'plateAlert' && !holdingCover
      ? 'bg-amber-500/20 text-amber-300'
      : 'bg-emerald-500/20 text-emerald-300';

  const subtext = holdingCover
    ? language === 'ny'
      ? `${targetLabel} · Apolisi sakuona`
      : `${targetLabel} · Sight broken`
    : `→ ${targetLabel}`;

  return (
    <div
      data-testid="escape-route-overlay"
      role="status"
      aria-live="polite"
      className={`pointer-events-none w-full max-w-[196px] sm:max-w-[224px] rounded-lg border px-2 py-1 shadow-lg text-left ${borderTone}`}
    >
      <div className="flex items-center justify-between gap-1.5 text-[9px] font-mono-tabular">
        <span className={`rounded px-1 py-0.5 font-bold tracking-wider uppercase leading-none ${badgeTone}`}>
          {headerText}
        </span>
        <span className="font-bold text-stone-200 shrink-0 leading-none">
          {holdingCover ? 'COVER' : `${cardinal} · ${esc.distM}m`}
        </span>
      </div>
      <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
        {holdingCover ? (
          <ShieldCheck
            className={`w-3.5 h-3.5 shrink-0 ${isOkabeSafe ? 'text-cyan-300' : 'text-emerald-300'}`}
          />
        ) : esc.coverKind === 'canopy' ? (
          <Trees
            className={`w-3.5 h-3.5 shrink-0 ${isOkabeSafe ? 'text-cyan-300' : 'text-emerald-300'}`}
          />
        ) : (
          <Navigation
            className={`w-3.5 h-3.5 shrink-0 ${
              isOkabeSafe
                ? 'text-cyan-300'
                : esc.urgency === 'plateAlert'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
            style={{ transform: `rotate(${esc.bearingDeg}deg)` }}
          />
        )}
        <span className="font-display text-[11px] sm:text-xs font-bold text-white truncate leading-tight">
          {actionText}
        </span>
      </div>
      <div className="pl-5 text-[9px] font-mono-tabular text-stone-300 truncate leading-tight">
        {subtext}
      </div>
    </div>
  );
}
