import type { TelemetrySnapshot } from '../types/game';

interface Props { telemetry: TelemetrySnapshot; language: 'en' | 'ny'; }

export function LandingProcedureHUD({ telemetry, language }: Props) {
  const mode = telemetry.vehicleMode;
  const fixedWing = ['cessna','dornier228','twinProp','businessJet','fighterJet','warbird','cargoPlane','airliner','glider'].includes(mode);
  const helicopter = ['gazelle','puma','medevacHeli','evtol','heavyDrone'].includes(mode);
  if (!fixedWing && !helicopter) return null;
  const nearest = telemetry.landingSites.reduce((best, site) =>
    site.distFromPlayerM < best.distFromPlayerM ? site : best, telemetry.landingSites[0]);
  if (!nearest) return null;
  const nearApproach = nearest.distFromPlayerM < (fixedWing ? 420 : 180);
  if (!nearApproach && !telemetry.goAroundRecommended) return null;
  const warning = telemetry.goAroundRecommended;
  const title = warning
    ? (language === 'ny' ? 'CHOKANI KUTERA' : (fixedWing ? 'GO-AROUND REQUIRED' : 'ABORT LANDING'))
    : (language === 'ny' ? 'NJIRA YOTERA' : (fixedWing ? 'FINAL APPROACH' : 'LANDING APPROACH'));
  const cue = warning
    ? (fixedWing ? 'Climb, stabilise speed and rejoin the approach.' : 'Increase collective and stabilise hover drift.')
    : fixedWing
      ? 'Check runway alignment, approach speed and landing gear.'
      : 'Reduce lateral drift and control descent before touchdown.';
  return (
    <aside data-testid="landing-procedure-hud" className={`pointer-events-none fixed right-3 top-24 z-[78] w-[min(290px,calc(100vw-24px))] overflow-hidden rounded-xl border backdrop-blur-xl shadow-xl ${warning ? 'border-amber-300/60 bg-[#241706]/92' : 'border-sky-300/25 bg-[#071722]/90'}`}>
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
        <span className={`text-[10px] font-black tracking-[.18em] ${warning ? 'text-amber-200' : 'text-sky-200'}`}>FLIGHT DECK · LANDING</span>
        <span className="font-mono text-[10px] text-slate-300">{Math.round(nearest.distFromPlayerM)} m</span>
      </div>
      <div className="space-y-2 p-3">
        <div className={`text-sm font-black tracking-wide ${warning ? 'text-amber-200' : 'text-white'}`}>{title}</div>
        <div className="text-[11px] leading-relaxed text-slate-300">{cue}</div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md bg-black/25 p-2"><div className="text-[9px] tracking-wider text-slate-500">RUNWAY / PAD</div><div className="mt-0.5 text-[10px] font-bold text-slate-100">{nearest.nameEn}</div></div>
          <div className="rounded-md bg-black/25 p-2"><div className="text-[9px] tracking-wider text-slate-500">{fixedWing ? 'ALIGNMENT' : 'HOVER DRIFT'}</div><div className="mt-0.5 text-[10px] font-bold text-slate-100">{fixedWing ? telemetry.runwayAlignmentStatus.toUpperCase() : `${telemetry.hoverDriftMs.toFixed(1)} m/s`}</div></div>
        </div>
        <div className="flex justify-between text-[10px] text-slate-400"><span>Descent rate</span><span className={telemetry.descentRateWarning ? 'font-bold text-amber-200' : 'text-slate-200'}>{telemetry.verticalSpeedMs.toFixed(1)} m/s</span></div>
        {warning && <div className="rounded-md border border-amber-300/30 bg-amber-300/10 px-2 py-1.5 text-[10px] font-bold text-amber-100">Use the GO AROUND control on the flight HUD.</div>}
      </div>
    </aside>
  );
}
