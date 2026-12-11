import type { AnprScanOverlayPayload, Language } from '../types/game';
import { ScanLine } from 'lucide-react';

interface AnprScannerOverlayProps {
  payload: AnprScanOverlayPayload;
  language: Language;
}

export function AnprScannerOverlay({ payload, language }: AnprScannerOverlayProps) {
  const gantryLabel = language === 'en' ? payload.gantryLabelEn : payload.gantryLabelNy;
  const clonedDesc = language === 'en' ? payload.clonedProfileLabelEn : payload.clonedProfileLabelNy;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-14 z-20 flex justify-center px-3">
      <div className="w-full max-w-sm rounded-lg border border-amber-400/45 bg-[#0c1317]/78 backdrop-blur-md px-3 py-1.5 shadow-lg">
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular">
          <div className="flex items-center gap-1 font-bold text-amber-300 truncate">
            <ScanLine className="w-3 h-3 text-amber-400 shrink-0" />
            <span className="truncate">{gantryLabel}</span>
          </div>
          <span className="font-bold text-red-300 shrink-0">
            {payload.plate} · {payload.remainingSec.toFixed(1)}s
          </span>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] truncate">
          <span className="truncate text-red-200">
            {language === 'en' ? 'Flag:' : 'Zolembedwa:'} {clonedDesc}
          </span>
          <span className="truncate text-sky-200 shrink-0">
            {language === 'en' ? 'You:' : 'Inu:'} {payload.playerCarLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
