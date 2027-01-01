import { useState } from 'react';
import { FineBreakdown, FineResolution, Language, RecordedOffence } from '../types/game';
import { calculateFineBreakdown } from '../game/worldData';
import { getOffenceLabel, TRANSLATIONS } from '../i18n/translations';
import { CheckCircle2, Receipt, Smartphone } from 'lucide-react';

import { Z_INDEX } from '../ui/design/zIndex';

interface FinePaymentModalProps {
  offences: RecordedOffence[];
  surrendered: boolean;
  fineBreakdown?: FineBreakdown | null;
  ambushFineTotalMk?: number;
  cash: number;
  language: Language;
  onPaySuccess: (resolution: FineResolution) => void;
  onAcceptEmergencyJob: () => void;
  ridgeOfferAvailable?: boolean;
  onOpenRidgeBriefing?: () => void;
}

export function FinePaymentModal({
  offences,
  surrendered,
  fineBreakdown,
  ambushFineTotalMk = 0,
  cash,
  language,
  onPaySuccess,
  onAcceptEmergencyJob,
  ridgeOfferAvailable = false,
  onOpenRidgeBriefing,
}: FinePaymentModalProps) {
  const t = TRANSLATIONS[language];
  const [provider, setProvider] = useState<'kwachapay' | 'nyasawallet'>('kwachapay');
  const [receipt, setReceipt] = useState<FineResolution | null>(null);

  const breakdown = fineBreakdown ?? calculateFineBreakdown(offences, surrendered, 0);
  const payableTotal = breakdown.finalPayable;
  const canAfford = cash >= payableTotal;

  const handleConfirm = () => {
    if (!canAfford) return;
    const refPrefix = provider === 'kwachapay' ? 'KWP' : 'NYW';
    const ref = `${refPrefix}-${Math.floor(100000 + Math.random() * 899999)}`;
    setReceipt({
      receiptRef: ref,
      provider,
      amountPaid: payableTotal,
      surrenderDiscountApplied: surrendered,
      paidAt: new Date().toLocaleTimeString(),
    });
  };

  return (
    <div
      data-ui-screen="fine-payment"
      style={{ zIndex: Z_INDEX.modals }}
      className="fixed inset-0 flex items-center justify-center bg-[#060c11]/92 p-4 pointer-events-auto"
    >
      <div className="ds-panel w-full max-w-lg rounded-[var(--ds-radius-md)] border border-[var(--ds-border-strong)] bg-[#0b1319] overflow-hidden shadow-2xl">
        <div className="chitenje-strip h-1 w-full" />
        <div className="p-6">
        {!receipt ? (
          <>
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-white uppercase tracking-wide">{t.fineHeader}</h2>
                <p className="mt-1 text-xs font-medium text-[var(--ds-accent-text)]">
                  {surrendered ? t.fineSubSurrender : t.fineSubCaught}
                </p>
              </div>
              <div className="text-right font-mono-tabular">
                <div className="text-[11px] text-stone-400">{t.balance}</div>
                <div className="text-sm font-bold text-emerald-400">MK {cash.toLocaleString()}</div>
              </div>
            </div>

            {/* Offences list */}
            <div className="mt-4">
              <div className="text-xs font-semibold text-stone-400 mb-2">{t.offencesLabel}</div>
              <div className="max-h-32 overflow-y-auto divide-y divide-white/10 rounded-lg border border-white/10 bg-[#0b1115]">
                {offences.map((o) => (
                  <div key={o.id} className="flex items-center justify-between px-3.5 py-2 text-xs">
                    <div>
                      <div className="font-medium text-stone-100">{getOffenceLabel(o.type, language)}</div>
                      <div className="text-[11px] text-stone-400">
                        {o.location} · {o.timestamp}
                      </div>
                    </div>
                    <div className="font-mono-tabular font-semibold text-stone-200">
                      MK {o.fineAmount.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Itemized Fine Breakdown (Cap + Surrender + Driving Ring Discount) */}
            <div className="mt-3 rounded-lg border border-white/10 bg-[#0b1115] px-4 py-2.5 text-xs font-mono-tabular space-y-1">
              <div className="flex justify-between text-stone-300">
                <span>{t.originalCharges}</span>
                <span>MK {breakdown.originalCharges.toLocaleString()}</span>
              </div>
              {surrendered && breakdown.surrenderDiscountAmount > 0 && (
                <div className="flex justify-between text-sky-300">
                  <span>{t.surrenderDiscount}</span>
                  <span>-MK {breakdown.surrenderDiscountAmount.toLocaleString()}</span>
                </div>
              )}
              {breakdown.capAdjustment > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span>{t.capAdjustment}</span>
                  <span>-MK {breakdown.capAdjustment.toLocaleString()}</span>
                </div>
              )}
              <div
                className={`flex justify-between ${
                  breakdown.ringDiscountPct > 0 ? 'text-emerald-300 font-semibold' : 'text-stone-400'
                }`}
              >
                <span>
                  {t.ringDiscount} ({breakdown.ringDiscountPct}% · {breakdown.uniqueRings} rings)
                </span>
                <span>-MK {breakdown.ringDiscountAmount.toLocaleString()}</span>
              </div>
              {breakdown.cappedAmount > 0 &&
                breakdown.cappedAmount - breakdown.ringDiscountAmount < 20 &&
                breakdown.finalPayable === 20 && (
                  <div className="text-[10px] text-amber-300 pt-0.5">{t.minimumFineNote}</div>
                )}
              {breakdown.driverSlot !== null && (
                <div className="text-[10px] text-sky-300 pt-0.5">
                  Co-op Driver P{breakdown.driverSlot} ring discount applied
                </div>
              )}
              {ambushFineTotalMk > 0 && (
                <div className="flex justify-between text-amber-300 pt-1 border-t border-white/10">
                  <span>990 Rural Dispatch Ledger</span>
                  <span>MK {ambushFineTotalMk.toLocaleString()}</span>
                </div>
              )}
            </div>

            {/* Total */}
            <div className="mt-3 flex items-center justify-between rounded-lg bg-[#162127] px-4 py-3">
              <span className="text-sm font-semibold text-stone-200">{t.totalFine}</span>
              <div className="text-right font-mono-tabular">
                {breakdown.originalCharges > payableTotal && (
                  <span className="mr-2 text-xs text-stone-400 line-through">
                    MK {breakdown.originalCharges.toLocaleString()}
                  </span>
                )}
                <span className="text-lg font-bold text-amber-400">
                  MK {payableTotal.toLocaleString()}
                </span>
              </div>
            </div>

            {canAfford ? (
              <>
                <div className="mt-4">
                  <div className="text-xs font-semibold text-stone-400 mb-2">{t.payVia}</div>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => setProvider('kwachapay')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-3 px-4 font-display text-sm font-bold transition-colors cursor-pointer ${
                        provider === 'kwachapay'
                          ? 'border-red-500 bg-[#3a0d12] text-white'
                          : 'border-white/15 bg-[#0c1317] text-stone-300 hover:border-white/30'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 text-red-400" />
                      <span>{t.kwachaPay}</span>
                    </button>

                    <button
                      onClick={() => setProvider('nyasawallet')}
                      className={`flex items-center justify-center gap-2 rounded-xl border py-3 px-4 font-display text-sm font-bold transition-colors cursor-pointer ${
                        provider === 'nyasawallet'
                          ? 'border-emerald-500 bg-[#0d3320] text-white'
                          : 'border-white/15 bg-[#0c1317] text-stone-300 hover:border-white/30'
                      }`}
                    >
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <span>{t.nyasaWallet}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-3 rounded-lg border border-white/10 bg-[#0b1115] px-3.5 py-2.5 text-xs text-stone-300 font-mono-tabular">
                  {provider === 'kwachapay'
                    ? 'KwachaPay (Simulated) · Merchant: ZERO40 TRAFFIC FINES · Fee: MK 0'
                    : 'NyasaWallet (Simulated) · Till: 040-NYW · Fee: MK 0'}
                </div>

                <button
                  onClick={handleConfirm}
                  className="mt-5 w-full rounded-xl bg-amber-500 hover:bg-amber-400 py-3 font-display text-sm font-bold text-[#0c1215] transition-colors cursor-pointer"
                >
                  {t.confirmPay} · MK {payableTotal.toLocaleString()}
                </button>
              </>
            ) : (
              <div className="mt-4 rounded-xl border border-amber-500/40 bg-[#23190b] p-4">
                <div className="font-display text-sm font-bold text-amber-300">{t.insufficientFunds}</div>
                <p className="mt-1 text-xs text-stone-300 leading-relaxed">{t.emergencyJobDesc}</p>
                <button
                  onClick={onAcceptEmergencyJob}
                  className="mt-3 w-full rounded-lg bg-emerald-500 hover:bg-emerald-400 py-2.5 font-display text-sm font-bold text-[#09140e] cursor-pointer"
                >
                  {t.acceptEmergencyJob} (+MK 1,500)
                </button>
              </div>
            )}

            {(ridgeOfferAvailable || !canAfford || ambushFineTotalMk + payableTotal >= 40_000) && onOpenRidgeBriefing && (
              <div className="mt-4 rounded-xl border border-amber-400/45 bg-[#1b160c] p-3.5 text-left">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">
                  {language === 'en' ? 'DEBT OF THE PLATE • JOINT TASKING' : 'NGONGOLA YA PLATE'}
                </div>
                <div className="mt-1 font-display text-sm font-bold text-white">
                  {language === 'en' ? 'Work It Off: Op: Ridge Clearance' : 'Chotsani Ngongole: Ridge Clearance'}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-stone-300">
                  {language === 'en'
                    ? 'Mercy says the clone network is funding a highland camp north of the crest. Take a Gazelle helicopter, clear the camp, and wipe your plate debt.'
                    : 'Mercy akuti msasa wa ku phiri ukugwiritsa ntchito ndalama za plate yanu. Ulukani ndi Gazelle, uwonongeni kuti ngongole ichotsedwe.'}
                </p>
                <button
                  type="button"
                  onClick={onOpenRidgeBriefing}
                  className="mt-2.5 min-h-[44px] w-full rounded-xl border border-amber-300/60 bg-amber-500/20 px-3 py-2 font-display text-xs font-bold uppercase tracking-wider text-amber-200 transition hover:bg-amber-500/30 cursor-pointer"
                  data-testid="fine-open-ridge-btn"
                >
                  {language === 'en' ? 'Review Air Op Briefing →' : 'Onani Malangizo a Ndege →'}
                </button>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto mb-3" />
            <h2 className="font-display text-xl font-bold text-white">{t.receiptTitle}</h2>
            <p className="text-xs text-stone-400 mt-1">
              {receipt.provider === 'kwachapay' ? t.kwachaPay : t.nyasaWallet} · {receipt.paidAt}
            </p>

            <div className="mt-4 rounded-xl border border-white/15 bg-[#0b1115] p-4 text-left text-xs font-mono-tabular space-y-2">
              <div className="flex justify-between">
                <span className="text-stone-400">{t.receiptRef}</span>
                <span className="text-emerald-300 font-bold">{receipt.receiptRef}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Vehicle Plate</span>
                <span className="text-stone-100">LL 402 MW</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">{t.totalFine}</span>
                <span className="text-amber-400 font-bold">MK {receipt.amountPaid.toLocaleString()}</span>
              </div>
              <div className="flex items-center gap-1.5 pt-2 border-t border-white/10 text-emerald-400">
                <Receipt className="w-3.5 h-3.5" />
                <span>Status: CLEARED · NO ACTIVE WARRANT</span>
              </div>
            </div>

            <button
              onClick={() => onPaySuccess(receipt)}
              className="mt-5 w-full rounded-[var(--ds-radius-sm)] bg-emerald-500 hover:bg-emerald-400 min-h-[48px] py-3 font-display text-sm font-bold text-[#09140e] cursor-pointer"
            >
              {t.resumeDriving}
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
