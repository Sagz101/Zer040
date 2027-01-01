import React, { useState } from 'react';
import {
  Crosshair,
  Flame,
  Shield,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Navigation,
  LogOut,
} from 'lucide-react';
import { Language } from '../types/game';
import { RidgeClearanceTelemetry } from '../game/ridgeClearance/ridgeClearanceMission';

interface RidgeClearanceHUDProps {
  telemetry: RidgeClearanceTelemetry;
  language: Language;
  onFireHellfire: () => void;
  onGunHold: (held: boolean) => void;
  onDeployFlare: () => void;
  onAbort: () => void;
}

export const RidgeClearanceHUD: React.FC<RidgeClearanceHUDProps> = ({
  telemetry,
  language,
  onFireHellfire,
  onGunHold,
  onDeployFlare,
  onAbort,
}) => {
  const isEn = language === 'en';
  const [confirmAbort, setConfirmAbort] = useState(false);

  if (!telemetry.active || telemetry.phase === 'debrief') return null;

  const hullPct = Math.max(0, Math.min(100, Math.round((telemetry.heliHp / telemetry.heliMaxHp) * 100)));
  const aaArrowDeg =
    telemetry.priorityAaBearingRad !== null
      ? Math.round((telemetry.priorityAaBearingRad * 180) / Math.PI)
      : null;

  return (
    <div
      className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-2.5 sm:p-4"
      data-testid="ridge-hud"
    >
      {/* Top Bar: Objectives + Center Warning + Debt/Hull */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Compact Objectives A–E */}
        <div className="w-[210px] sm:w-[235px] rounded-md border border-amber-400/35 border-t-2 border-t-amber-400/80 bg-[#081016]/94 p-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.48)]">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.18em] text-amber-400">
            <span>{isEn ? 'Ridge Clearance' : 'Ridge Clearance'}</span>
            <span className="font-mono-tabular text-slate-300">{telemetry.wave.replace('_', ' ')}</span>
          </div>
          <ul className="mt-1.5 space-y-1">
            {telemetry.objectives.map((o) => (
              <li
                key={o.id}
                className={`flex items-center justify-between gap-1.5 text-[11px] leading-tight ${
                  o.done
                    ? 'text-emerald-400 line-through opacity-80'
                    : o.failedOrEscaped
                      ? 'text-red-400/80'
                      : o.bonus
                        ? 'text-amber-200/85'
                        : 'text-slate-100'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  {o.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-amber-400/70" />
                  )}
                  <span className="truncate font-semibold">
                    {o.id}. {isEn ? o.labelEn : o.labelNy}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Center: Single High-Signal Banner / Threat Spotlight */}
        <div className="flex flex-1 flex-col items-center gap-1.5 px-1">
          {telemetry.warningTextEn && (
            <div
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-center text-xs font-bold uppercase tracking-wider shadow-lg ${
                telemetry.noFireWarning
                  ? 'border-emerald-400 bg-emerald-950/95 text-emerald-200'
                  : telemetry.phase === 'extract'
                    ? 'border-amber-400 bg-amber-950/95 text-amber-200'
                    : 'border-red-400 bg-red-950/95 text-red-200'
              }`}
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              <span>{isEn ? telemetry.warningTextEn : telemetry.warningTextNy}</span>
            </div>
          )}

          {aaArrowDeg !== null && telemetry.priorityAaDistM !== null && (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-red-500/65 bg-[#450a0a]/92 px-2.5 py-1 text-[11px] font-bold text-red-200 shadow-lg">
              <Navigation
                className="h-3.5 w-3.5 text-red-400"
                style={{ transform: `rotate(${aaArrowDeg}deg)` }}
              />
              <span className="font-mono-tabular">
                AA {telemetry.priorityAaDistM}m
              </span>
            </div>
          )}

          {telemetry.lockedTargetId && (
            <div className="rounded-md border border-cyan-400/70 bg-[#083344]/92 px-2 py-0.5 font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-cyan-200">
              {`LOCK • ${telemetry.lockedTargetId}`}
            </div>
          )}
        </div>

        {/* Right: Hull, Debt Counter & Abort */}
        <div
          className={`w-[180px] sm:w-[202px] rounded-md border bg-[#081016]/94 p-2.5 text-right shadow-[0_10px_28px_rgba(0,0,0,0.48)] ${
            hullPct < 35 ? 'border-red-500/70' : 'border-white/14'
          }`}
        >
          <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
            {isEn ? 'Debt Remaining' : 'Ngongole Yotsala'}
          </div>
          <div className="font-mono-tabular text-sm font-bold text-amber-300">
            MK {telemetry.debtRemainingMk.toLocaleString()}
          </div>

          <div className="mt-2 flex items-center justify-between text-[10px] font-bold uppercase text-slate-300">
            <span>{isEn ? 'Hull' : 'Chombo'}</span>
            <span className={`font-mono-tabular ${hullPct < 35 ? 'text-red-400' : 'text-emerald-300'}`}>
              {hullPct}%
            </span>
          </div>
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${hullPct}%`,
                backgroundColor: hullPct < 35 ? '#ef4444' : hullPct < 65 ? '#f59e0b' : '#22c55e',
              }}
            />
          </div>

          <div className="mt-2 flex items-center justify-end gap-1.5">
            <span className="font-mono-tabular text-[10px] text-slate-400">
              {telemetry.phase === 'extract'
                ? `LZ ${telemetry.extractDistM}m`
                : `CAMP ${telemetry.campDistM}m`}
            </span>
            <button
              type="button"
              onClick={() => setConfirmAbort((v) => !v)}
              className="pointer-events-auto inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-red-900/50 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              {isEn ? 'Abort' : 'Siyani'}
            </button>
          </div>
          {confirmAbort && (
            <div className="pointer-events-auto mt-2 flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setConfirmAbort(false);
                  onAbort();
                }}
                className="min-h-[44px] rounded-md bg-red-600 px-3 py-1 text-[10px] font-bold text-white hover:bg-red-500 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
              >
                {isEn ? 'Confirm Abort' : 'Inde, Siyani'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmAbort(false)}
                className="min-h-[44px] min-w-[44px] rounded-md border border-white/20 bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
              >
                {isEn ? 'No' : 'Ayi'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Weapons & Action Strip */}
      <div className="flex flex-wrap items-end justify-between gap-2">
        {/* Ammo / Heat Readout */}
        <div className="flex items-center gap-3 rounded-md border border-white/14 bg-[#081016]/94 px-3 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.48)]">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Hellfire
            </div>
            <div className="mt-0.5 flex items-center gap-1">
              {Array.from({ length: telemetry.maxHellfires }).map((_, idx) => (
                <span
                  key={idx}
                  className="h-3 w-1.5 rounded-sm"
                  style={{
                    backgroundColor: idx < telemetry.hellfires ? '#f5b51b' : 'rgba(255,255,255,0.12)',
                  }}
                />
              ))}
              <span className="ml-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
                {telemetry.hellfires}
              </span>
            </div>
          </div>

          <div className="h-7 w-px bg-white/10" />

          <div className="w-20">
            <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
              <span>{telemetry.gunOverheat ? 'HOT' : 'Gun'}</span>
              <span className="font-mono tabular-nums">{telemetry.gunCooldownPct}%</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full"
                style={{
                  width: `${telemetry.gunCooldownPct}%`,
                  backgroundColor: telemetry.gunOverheat ? '#ef4444' : '#f5b51b',
                }}
              />
            </div>
          </div>
        </div>

        {/* Click/Touch Combat Triggers (≥44px) */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onPointerDown={() => onGunHold(true)}
            onPointerUp={() => onGunHold(false)}
            onPointerLeave={() => onGunHold(false)}
            onPointerCancel={() => onGunHold(false)}
            className={`inline-flex min-h-[46px] min-w-[92px] items-center justify-center gap-1.5 rounded-md border px-3.5 text-xs font-bold uppercase tracking-wider shadow-lg transition active:scale-95 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer ${
              telemetry.gunOverheat
                ? 'border-red-500/50 bg-red-950/92 text-red-300'
                : 'border-white/25 bg-[#121c25] text-white hover:bg-[#1a2936]'
            }`}
            data-testid="ridge-gun-btn"
          >
            <Crosshair className="h-4 w-4 text-amber-300" />
            <span>Gun [F]</span>
          </button>

          <button
            type="button"
            onClick={onFireHellfire}
            disabled={telemetry.hellfires <= 0}
            className="inline-flex min-h-[46px] min-w-[112px] items-center justify-center gap-1.5 rounded-md border border-amber-300/70 bg-amber-500 px-3.5 text-xs font-bold uppercase tracking-wider text-slate-950 shadow-lg transition hover:bg-amber-400 active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-300 cursor-pointer"
            data-testid="ridge-hellfire-btn"
          >
            <Flame className="h-4 w-4" />
            <span>Hellfire [J]</span>
          </button>

          <button
            type="button"
            onClick={onDeployFlare}
            disabled={!telemetry.flareReady}
            className="inline-flex min-h-[46px] min-w-[96px] items-center justify-center gap-1.5 rounded-md border border-cyan-400/45 bg-cyan-950/92 px-3 text-xs font-bold uppercase tracking-wider text-cyan-200 shadow-lg transition hover:bg-cyan-900 active:scale-95 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-amber-400 cursor-pointer"
            data-testid="ridge-flare-btn"
          >
            <Shield className="h-4 w-4" />
            <span>{telemetry.flareActiveSec > 0 ? `${telemetry.flareActiveSec}s` : 'Smoke [G]'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
