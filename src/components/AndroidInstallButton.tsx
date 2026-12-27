import { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Language } from '../types/game';

interface AndroidInstallButtonProps {
  language?: Language;
}

export function AndroidInstallButton({ language = 'en' }: AndroidInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        data-testid="pwa-install-button"
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/55 bg-amber-500/18 hover:bg-amber-500/28 px-3 min-h-[44px] font-display text-xs font-bold text-amber-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
        <span>{language === 'en' ? 'Install App' : 'Ikani App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          data-testid="pwa-ios-install-button"
          className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#091218]/80 hover:bg-[#112029] px-3 min-h-[44px] font-display text-xs font-semibold text-stone-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
          <span>{language === 'en' ? 'Add App' : 'Ikani App'}</span>
        </button>
        {showIOSGuide && (
          <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-[#0b1318] p-5 text-stone-100 shadow-2xl space-y-3">
              <h3 className="font-display text-base font-bold text-amber-300">
                {language === 'en' ? 'Install ZERO40' : 'Ikani ZERO40'}
              </h3>
              <p className="text-xs leading-relaxed text-stone-300">
                {language === 'en'
                  ? 'Tap Share in Safari, then choose Add to Home Screen for fullscreen play.'
                  : 'Dinani Share mu Safari, kenako sankhani Add to Home Screen.'}
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full min-h-[44px] rounded-lg bg-amber-500 font-display text-xs font-bold text-[#091218] cursor-pointer"
              >
                {language === 'en' ? 'Done' : 'Chabwino'}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
