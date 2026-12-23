import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Eye,
  Gamepad2,
  Gauge,
  Keyboard,
  MapPin,
  Play,
  ShieldCheck,
  Smartphone,
  Trees,
  X,
} from 'lucide-react';
import { KeyBindings, Language } from '../types/game';
import { DEFAULT_KEY_BINDINGS } from '../game/gameConfig';
import { TRANSLATIONS } from '../i18n/translations';
import { HelpCenterDrawer, trackOnboardingEvent } from '../ui/onboarding';

export type OnboardingStep = 0 | 1 | 2;
export type OnboardingInputTab = 'keyboard' | 'touch' | 'gamepad';

interface OnboardingModalProps {
  language: Language;
  keyBindings?: Partial<KeyBindings>;
  dontShowOnLaunch: boolean;
  initialStep?: OnboardingStep;
  initialInputTab?: OnboardingInputTab;
  showStartButton?: boolean;
  onToggleDontShow: (checked: boolean) => void;
  onClose: () => void;
  onStartDriving: () => void;
  onReplayTutorial?: () => void;
}

function formatKeyCode(code: string): string {
  return code
    .replace(/^Key/, '')
    .replace(/^Digit/, '')
    .replace(/^Arrow/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('ShiftRight', 'Shift')
    .replace('Space', 'Space')
    .replace('BracketLeft', '[')
    .replace('BracketRight', ']')
    .replace('Escape', 'Esc');
}

export function OnboardingModal({
  language,
  keyBindings = DEFAULT_KEY_BINDINGS,
  dontShowOnLaunch,
  initialStep = 0,
  initialInputTab = 'keyboard',
  showStartButton = true,
  onToggleDontShow,
  onClose,
  onStartDriving,
  onReplayTutorial,
}: OnboardingModalProps) {
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [inputTab, setInputTab] = useState<OnboardingInputTab>(initialInputTab);
  const [helpOpen, setHelpOpen] = useState(false);
  const t = TRANSLATIONS[language];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && step < 2) {
        e.preventDefault();
        setStep((prev) => Math.min(2, prev + 1) as OnboardingStep);
      } else if (e.key === 'ArrowLeft' && step > 0) {
        e.preventDefault();
        setStep((prev) => Math.max(0, prev - 1) as OnboardingStep);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, step]);

  const stepLabels = [
    t.onboardStep1Label,
    t.onboardStep2Label,
    t.onboardStep3Label,
  ];

  const mergedKeys: KeyBindings = { ...DEFAULT_KEY_BINDINGS, ...(keyBindings ?? {}) };

  const keyPairs: Array<[string, string]> = [
    ['W A S D', t.briefKeyMove],
    [formatKeyCode(mergedKeys.interact), t.briefKeyInteract],
    [formatKeyCode(mergedKeys.boost), t.briefKeyBoost],
    [formatKeyCode(mergedKeys.brake), language === 'en' ? 'Brake / Climb' : 'Buleki / Kwera'],
    [formatKeyCode(mergedKeys.pullOver), language === 'en' ? 'Pull Over (990)' : 'Imani (990)'],
    ['M', language === 'en' ? 'Map & Fleet' : 'Mapu & Ndege'],
    ['H', language === 'en' ? 'Minimal HUD' : 'Chepetsani HUD'],
    ['Esc', t.briefKeyPause],
  ];

  return (
    <div
      data-ui-screen="onboarding-modal"
      data-testid="onboarding-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04090d]/84 backdrop-blur-md p-3 sm:p-6 pointer-events-auto overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-xl border border-white/15 bg-[#091218]/98 shadow-[0_32px_90px_rgba(0,0,0,0.68)] overflow-hidden flex flex-col max-h-[92vh]">
        <div className="chitenje-strip h-1 w-full shrink-0" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-amber-300">
              ZERO40 · {language === 'en' ? 'Onboarding' : 'Malangizo'}
            </div>
            <h2
              id="onboarding-title"
              className="mt-1 font-display text-xl sm:text-2xl font-bold tracking-tight text-white [text-wrap:balance]"
            >
              {t.onboardTitle}
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="onboarding-help-btn"
              onClick={() => {
                setHelpOpen((v) => !v);
                trackOnboardingEvent('help_center_toggled', { open: !helpOpen });
              }}
              className="min-h-[44px] px-3 rounded-lg border border-white/15 bg-[#101c24] hover:bg-[#192b36] text-xs font-display font-bold text-teal-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              {language === 'en' ? 'Help Center' : 'Thandizo'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t.onboardSkip}
              className="flex items-center justify-center min-w-[44px] min-h-[44px] rounded-lg border border-white/15 bg-[#101c24] hover:bg-[#192b36] text-stone-200 transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Step Navigation */}
        <div
          role="tablist"
          aria-label={t.onboardTitle}
          className="grid grid-cols-3 border-b border-white/10 bg-[#070f14]"
        >
          {stepLabels.map((label, idx) => {
            const active = step === idx;
            const completed = idx < step;
            return (
              <button
                key={label}
                type="button"
                role="tab"
                aria-selected={active}
                data-testid={`onboarding-step-${idx + 1}`}
                onClick={() => setStep(idx as OnboardingStep)}
                className={`relative flex items-center justify-center gap-2 min-h-[48px] px-3 text-xs sm:text-sm font-display font-bold tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'text-white bg-[#101d26]'
                    : completed
                      ? 'text-teal-300 hover:bg-[#0c171f]'
                      : 'text-stone-400 hover:text-stone-200 hover:bg-[#0c171f]'
                }`}
              >
                <span className="font-mono-tabular text-[11px] opacity-80">0{idx + 1}</span>
                <span>{label}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-amber-400"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Step Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6 space-y-5">
          {helpOpen && (
            <HelpCenterDrawer
              language={language}
              onReplayTutorial={() => {
                trackOnboardingEvent('tutorial_replayed');
                setHelpOpen(false);
                setStep(0);
                onReplayTutorial?.();
              }}
              onClose={() => setHelpOpen(false)}
            />
          )}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white [text-wrap:balance]">
                  {t.onboardStep1Title}
                </h3>
                <p className="mt-1.5 text-sm text-stone-300 leading-relaxed max-w-2xl">
                  {t.onboardStep1Sub}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    num: '01',
                    title: t.onboardRoute1Title,
                    desc: t.onboardRoute1Desc,
                    icon: MapPin,
                    meta: language === 'en' ? 'Start on foot' : 'Yambani wapansi',
                  },
                  {
                    num: '02',
                    title: t.onboardRoute2Title,
                    desc: t.onboardRoute2Desc,
                    icon: Compass,
                    meta: language === 'en' ? 'Keep left · 50 km/h' : 'Kumanzere · 50 km/h',
                  },
                  {
                    num: '03',
                    title: t.onboardRoute3Title,
                    desc: t.onboardRoute3Desc,
                    icon: ShieldCheck,
                    meta: language === 'en' ? 'Zero-heat possible' : 'Popanda apolisi',
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.num}
                      className="rounded-lg border border-white/12 bg-[#0d1820] p-4 flex flex-col gap-2"
                    >
                      <div className="flex items-center justify-between text-xs font-mono-tabular">
                        <span className="text-amber-300 font-bold">{item.num}</span>
                        <Icon className="w-4 h-4 text-teal-300" />
                      </div>
                      <div className="font-display text-base font-bold text-white">
                        {item.title}
                      </div>
                      <p className="text-xs text-stone-300 leading-relaxed flex-1">
                        {item.desc}
                      </p>
                      <div className="pt-2 border-t border-white/8 text-[11px] font-mono-tabular text-stone-400">
                        {item.meta}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-white [text-wrap:balance]">
                    {t.onboardStep2Title}
                  </h3>
                  <p className="mt-1.5 text-sm text-stone-300 leading-relaxed max-w-xl">
                    {t.onboardStep2Sub}
                  </p>
                </div>

                {/* Input Device Switcher */}
                <div
                  role="tablist"
                  aria-label="Input Device"
                  className="inline-flex rounded-lg border border-white/12 bg-[#070f14] p-1 shrink-0"
                >
                  {(
                    [
                      ['keyboard', t.onboardTabKeyboard, Keyboard],
                      ['touch', t.onboardTabTouch, Smartphone],
                      ['gamepad', t.onboardTabGamepad, Gamepad2],
                    ] as Array<[OnboardingInputTab, string, typeof Keyboard]>
                  ).map(([id, label, Icon]) => {
                    const active = inputTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setInputTab(id)}
                        className={`flex items-center gap-1.5 min-h-[44px] px-3 rounded-md text-xs font-display font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-500 text-[#091218]'
                            : 'text-stone-300 hover:text-white'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {inputTab === 'keyboard' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {keyPairs.map(([keyLabel, actionLabel]) => (
                    <div
                      key={keyLabel}
                      className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0d1820] px-3.5 py-2.5"
                    >
                      <span className="text-xs sm:text-sm text-stone-200">{actionLabel}</span>
                      <kbd className="font-mono-tabular text-xs font-bold text-amber-200 border border-white/20 bg-[#070e13] px-2.5 py-1 rounded shrink-0">
                        {keyLabel}
                      </kbd>
                    </div>
                  ))}
                </div>
              )}

              {inputTab === 'touch' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    [t.onboardTouchMoveTitle, t.onboardTouchMoveDesc],
                    [t.onboardTouchActionTitle, t.onboardTouchActionDesc],
                    [t.onboardTouchQuickTitle, t.onboardTouchQuickDesc],
                  ].map(([title, desc]) => (
                    <div
                      key={title}
                      className="rounded-lg border border-white/12 bg-[#0d1820] p-4 space-y-1.5"
                    >
                      <div className="font-display text-sm font-bold text-amber-200">{title}</div>
                      <p className="text-xs text-stone-300 leading-relaxed">{desc}</p>
                    </div>
                  ))}
                </div>
              )}

              {inputTab === 'gamepad' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    [t.onboardPadMoveTitle, t.onboardPadMoveDesc],
                    [t.onboardPadActionTitle, t.onboardPadActionDesc],
                    [t.onboardPadDpadTitle, t.onboardPadDpadDesc],
                  ].map(([title, desc]) => (
                    <div
                      key={title}
                      className="rounded-lg border border-white/12 bg-[#0d1820] p-4 space-y-1.5"
                    >
                      <div className="font-display text-sm font-bold text-teal-200">{title}</div>
                      <p className="text-xs text-stone-300 leading-relaxed">{desc}</p>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-stone-400 leading-relaxed border-t border-white/8 pt-3">
                {t.briefCtrlNote}
              </p>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h3 className="font-display text-lg sm:text-xl font-bold text-white [text-wrap:balance]">
                  {t.onboardStep3Title}
                </h3>
                <p className="mt-1.5 text-sm text-stone-300 leading-relaxed max-w-2xl">
                  {t.onboardStep3Sub}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  { icon: Gauge, title: t.onboardHud1Title, desc: t.onboardHud1Desc },
                  { icon: Compass, title: t.onboardHud2Title, desc: t.onboardHud2Desc },
                  { icon: Trees, title: t.onboardHud3Title, desc: t.onboardHud3Desc },
                  { icon: Eye, title: t.onboardHud4Title, desc: t.onboardHud4Desc },
                ].map(({ icon: Icon, title, desc }) => (
                  <div
                    key={title}
                    className="rounded-lg border border-white/12 bg-[#0d1820] p-4 flex items-start gap-3"
                  >
                    <Icon className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <div className="font-display text-sm font-bold text-white">{title}</div>
                      <p className="mt-1 text-xs text-stone-300 leading-relaxed">{desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10 bg-[#070f14] px-5 py-3.5 sm:px-6">
          <label className="inline-flex items-center gap-2.5 text-xs text-stone-300 cursor-pointer select-none min-h-[44px]">
            <input
              type="checkbox"
              checked={dontShowOnLaunch}
              onChange={(e) => onToggleDontShow(e.target.checked)}
              className="w-4 h-4 accent-amber-400 cursor-pointer"
            />
            <span>{t.onboardDontShow}</span>
          </label>

          <div className="flex items-center justify-end gap-2">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.max(0, prev - 1) as OnboardingStep)}
                className="flex items-center gap-1.5 min-h-[44px] px-4 rounded-lg border border-white/15 bg-[#101c24] hover:bg-[#192b36] text-xs font-display font-bold text-stone-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{t.onboardBack}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-lg border border-white/15 bg-transparent hover:bg-white/5 text-xs font-display font-semibold text-stone-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.onboardSkip}
              </button>
            )}

            {step < 2 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => Math.min(2, prev + 1) as OnboardingStep)}
                className="flex items-center gap-1.5 min-h-[44px] px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#091218] text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{t.onboardNext}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : showStartButton ? (
              <button
                type="button"
                data-testid="onboarding-start-btn"
                onClick={onStartDriving}
                className="flex items-center gap-2 min-h-[44px] px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#091218] text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{t.onboardStart}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#091218] text-xs font-display font-bold uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {t.onboardSkip}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
