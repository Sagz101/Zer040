import React, { useState } from 'react';
import {
  Crosshair,
  ShieldAlert,
  Award,
  Flame,
  CheckCircle2,
  XCircle,
  Plane,
  AlertTriangle,
} from 'lucide-react';
import { Language } from '../types/game';
import {
  RIDGE_DIFFICULTY_CONFIGS,
  RidgeClearanceOutcomeSummary,
  RidgeDifficulty,
} from '../game/ridgeClearance/ridgeClearanceMission';

interface BriefingProps {
  mode: 'briefing';
  language: Language;
  debtMk: number;
  defaultDifficulty?: RidgeDifficulty;
  defaultAutoExtract?: boolean;
  alreadyCompleted?: boolean;
  scarredInterceptorUnlocked?: boolean;
  onAccept: (difficulty: RidgeDifficulty, autoExtract: boolean) => void;
  onDecline: () => void;
}

interface DebriefProps {
  mode: 'debrief';
  language: Language;
  summary: RidgeClearanceOutcomeSummary;
  onRetry: (difficulty: RidgeDifficulty) => void;
  onClose: () => void;
}

export type RidgeClearanceModalProps = BriefingProps | DebriefProps;

export const RidgeClearanceModal: React.FC<RidgeClearanceModalProps> = (props) => {
  const isEn = props.language === 'en';
  const [difficulty, setDifficulty] = useState<RidgeDifficulty>(
    props.mode === 'briefing' ? props.defaultDifficulty ?? 'normal' : props.summary.difficulty,
  );
  const [autoExtract, setAutoExtract] = useState<boolean>(
    props.mode === 'briefing' ? props.defaultAutoExtract ?? false : false,
  );

  if (props.mode === 'debrief') {
    const { summary } = props;
    const isWin = summary.outcome === 'clean_clear' || summary.outcome === 'partial';
    const isClean = summary.outcome === 'clean_clear';
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#04090d]/92 p-3 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Ridge Clearance Debrief' : 'Lipoti la Ridge Clearance'}
        data-testid="ridge-debrief-modal"
      >
        <div
          className={`w-full max-w-lg rounded-xl border border-t-2 bg-[#0a1219] p-5 sm:p-6 shadow-[0_28px_80px_rgba(0,0,0,0.68)] ${
            isClean
              ? 'border-amber-400/50 border-t-amber-400'
              : isWin
                ? 'border-cyan-400/45 border-t-cyan-400'
                : 'border-red-500/45 border-t-red-500'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: isClean
                    ? 'rgba(245, 181, 27, 0.14)'
                    : isWin
                      ? 'rgba(34, 211, 238, 0.14)'
                      : 'rgba(239, 68, 68, 0.14)',
                  borderColor: isClean ? '#f5b51b' : isWin ? '#22d3ee' : '#ef4444',
                }}
              >
                {isClean ? (
                  <Award className="h-6 w-6 text-amber-400" />
                ) : isWin ? (
                  <CheckCircle2 className="h-6 w-6 text-cyan-300" />
                ) : (
                  <XCircle className="h-6 w-6 text-red-400" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400/90">
                  {isEn ? 'OP: RIDGE CLEARANCE' : 'NTCHITO: RIDGE CLEARANCE'}
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
                  {isEn ? summary.titleEn : summary.titleNy}
                </h2>
              </div>
            </div>
            <span className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[11px] uppercase text-slate-200 tabular-nums">
              {summary.difficulty}
            </span>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {isEn ? summary.noteEn : summary.noteNy}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5 text-sm">
            <div className="rounded-xl border border-white/10 bg-[#141b24] p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {isEn ? 'Debt Cleared' : 'Ngongole Yachotsedwa'}
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                MK {summary.debtClearedMk.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141b24] p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {isEn ? (summary.penaltyMk > 0 ? 'Penalty Logged' : 'Cash Bonus') : summary.penaltyMk > 0 ? 'Chindapusa' : 'Bonasi'}
              </div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  summary.penaltyMk > 0 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {summary.penaltyMk > 0
                  ? `+MK ${summary.penaltyMk.toLocaleString()}`
                  : `MK ${summary.cashAwardMk.toLocaleString()}`}
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141b24] p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {isEn ? 'Objectives Hit' : 'Zolinga'}
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {summary.objectivesCompleted}/5
              </div>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#141b24] p-3">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {isEn ? 'Flight Time' : 'Nthawi'}
              </div>
              <div className="mt-1 font-mono text-base font-bold text-white tabular-nums">
                {summary.elapsedSec}s
              </div>
            </div>
          </div>

          {(summary.evidenceFragment || summary.scarredInterceptorUnlocked) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {summary.evidenceFragment && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/35 bg-cyan-950/60 px-3 py-1.5 text-xs font-semibold text-cyan-200">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  {isEn ? '+1 Clone Network Evidence Fragment' : '+1 Umboni wa Cloned Plate'}
                </span>
              )}
              {summary.scarredInterceptorUnlocked && (
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-950/60 px-3 py-1.5 text-xs font-semibold text-amber-200">
                  <Award className="h-3.5 w-3.5" />
                  {isEn ? 'Scarred Interceptor Unlocked' : 'Scarred Interceptor Yatsegulidwa'}
                </span>
              )}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2.5">
            {!isClean && (
              <button
                type="button"
                onClick={() => props.onRetry(summary.difficulty)}
                className="min-h-[44px] flex-1 rounded-xl border border-amber-400/50 bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                {isEn ? 'Retry Briefing' : 'Yesaninso'}
              </button>
            )}
            <button
              type="button"
              onClick={props.onClose}
              className={`min-h-[44px] flex-1 rounded-xl border px-4 py-2.5 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                isClean
                  ? 'border-amber-400/50 bg-amber-500 text-slate-950 hover:bg-amber-400'
                  : 'border-white/20 bg-white/10 text-white hover:bg-white/15'
              }`}
            >
              {isEn ? 'Return to Lilongwe' : 'Bwererani ku Lilongwe'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const cfg = RIDGE_DIFFICULTY_CONFIGS[difficulty];
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04090d]/92 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Op: Ridge Clearance Briefing' : 'Malangizo a Ridge Clearance'}
      data-testid="ridge-briefing-modal"
    >
      <div className="max-h-[94vh] w-full max-w-xl overflow-y-auto rounded-xl border border-amber-400/45 border-t-2 border-t-amber-400 bg-[#0a1219] p-4 sm:p-6 shadow-[0_28px_80px_rgba(0,0,0,0.68)]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.22em] text-amber-400">
              {isEn ? 'DEBT OF THE PLATE • JOINT TASKING' : 'NGONGOLA YA PLATE • NTCHITO YOPHATIKIZANA'}
            </div>
            <h2 className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]">
              {isEn ? 'OP: RIDGE CLEARANCE' : 'NTCHITO: RIDGE CLEARANCE'}
            </h2>
          </div>
          <div className="rounded-xl border border-amber-400/35 bg-amber-950/40 px-3 py-1.5 text-right">
            <div className="text-[10px] uppercase tracking-wider text-amber-300/80">
              {isEn ? 'Debt at Stake' : 'Ngongole'}
            </div>
            <div className="font-mono text-sm font-bold text-amber-300 tabular-nums">
              MK {props.debtMk.toLocaleString()}
            </div>
          </div>
        </div>

        <p className="mt-3 rounded-xl border border-white/10 bg-[#141b24] p-3 text-xs sm:text-sm leading-relaxed text-slate-200">
          <span className="font-bold text-cyan-300">Mercy:</span>{' '}
          {isEn
            ? '“They’re offering a way to work it off. The clone-plate network is funding a highland camp north of the west crest. Wipe their logistics and the plate debt drops.”'
            : '“Akukupatsa njira yolipira ngongole. Msasa wa ku phiri kumpoto ukugwiritsa ntchito ndalama za plate yanu. Uwoniwoni bwino ndipo ngongole ichotsedwa.”'}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {[
            { id: 'A', icon: Flame, en: 'Camp HQ / Radio Hut', ny: 'Likulu / Wailesi' },
            { id: 'B', icon: Flame, en: 'Fuel & Ammo Dump (chain blast)', ny: 'Mafuta ndi Zida' },
            { id: 'C', icon: Crosshair, en: 'Armed Technicals (2 AA + 1 soft)', ny: 'Magalimoto a AA' },
            { id: 'D', icon: Plane, en: 'Pad Light Aircraft (before escape)', ny: 'Ndege Yaing’ono' },
          ].map((obj) => (
            <div
              key={obj.id}
              className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#141b24] px-3 py-2 text-xs text-slate-100"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/20 font-mono font-bold text-amber-300">
                {obj.id}
              </span>
              <span className="truncate">{isEn ? obj.en : obj.ny}</span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-start gap-2 rounded-xl border border-emerald-400/35 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
          <span>
            {isEn
              ? 'NO-FIRE RULE: Keep the marked green hillside village west of the camp completely clear. Friendly-fire aborts the op.'
              : 'LAMULO: Musamenye mudzi wa anthu womwe uli mu mzere wobiriwira kumadzulo.'}
          </span>
        </div>

        <div className="mt-4">
          <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {isEn ? 'Difficulty & Loadout' : 'Zida ndi Mulingo'}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(['easy', 'normal', 'hard'] as RidgeDifficulty[]).map((d) => {
              const c = RIDGE_DIFFICULTY_CONFIGS[d];
              const active = difficulty === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`min-h-[48px] rounded-xl border px-2 py-2 text-center transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
                    active
                      ? 'border-amber-400 bg-amber-500/18 text-white'
                      : 'border-white/10 bg-[#141b24] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <div className="text-xs font-bold uppercase">{d}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-amber-300 tabular-nums">
                    {c.hellfires} Hellfires
                  </div>
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>
              {isEn
                ? `Gazelle staged • ${cfg.hellfires} Hellfires • Nose gun • 1 repair smoke • Bonus: Escape Truck (E)`
                : `Gazelle yokonzeka • ${cfg.hellfires} Hellfires • Mfuti • Utsi woteteza 1`}
            </span>
            <span className="font-mono text-amber-300 tabular-nums">
              {isEn ? `Reward: +MK ${cfg.cashBonusMk.toLocaleString()}` : `Mphotho: +MK ${cfg.cashBonusMk.toLocaleString()}`}
            </span>
          </div>
        </div>

        <label className="mt-3 flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-xl border border-white/10 bg-[#141b24] px-3 py-2 text-xs text-slate-200">
          <input
            type="checkbox"
            checked={autoExtract}
            onChange={(e) => setAutoExtract(e.target.checked)}
            className="h-4 w-4 accent-amber-400"
          />
          <span>
            {isEn
              ? 'Accessibility: Auto-complete extraction on entering return corridor'
              : 'Mwayi wofewetsa: Malizani pomwe mufika pa njira yobwerera'}
          </span>
        </label>

        {props.scarredInterceptorUnlocked && (
          <div className="mt-2 text-xs text-amber-300/90">
            {isEn
              ? 'Scarred Interceptor already unlocked — replaying activates the bandit counter-heli.'
              : 'Scarred Interceptor yatsegulidwa kale — kuyesanso kumabweretsa helikopita ya adani.'}
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => props.onAccept(difficulty, autoExtract)}
            className="min-h-[46px] flex-1 rounded-xl border border-amber-300/70 bg-amber-500 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            data-testid="ridge-accept-btn"
          >
            {isEn ? 'Launch Op: Ridge Clearance' : 'Yambani Ridge Clearance'}
          </button>
          <button
            type="button"
            onClick={props.onDecline}
            className="min-h-[46px] rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            data-testid="ridge-decline-btn"
          >
            {isEn ? 'Keep Running' : 'Pitirizani Kuthawa'}
          </button>
        </div>

        <div className="mt-2.5 text-center text-[11px] text-slate-400">
          {isEn
            ? 'Flight: WASD / Arrows • Climb Space • Descend C/Shift • Yaw Q/Z • Gun [F] • Hellfire [J] • Repair Smoke [G]'
            : 'Kuwuluka: WASD • Kukwera Space • Kutsika C • Mfuti [F] • Hellfire [J] • Utsi [G]'}
        </div>
      </div>
    </div>
  );
};
