import { useCallback, useEffect, useRef, useState } from 'react';
import { Language, StoryBeatPayload, StoryChoiceId } from '../types/game';
import { FastForward, Radio } from 'lucide-react';

interface StorySceneOverlayProps {
  beat: StoryBeatPayload;
  language: Language;
  subtitlesEnabled: boolean;
  onChoose: (choiceId: StoryChoiceId) => void;
  onSkip: () => void;
}

const BEAT_INPUT_IGNORE_MS = 400;
const HOLD_SKIP_MS = 650;

export function StorySceneOverlay({
  beat,
  language,
  subtitlesEnabled,
  onChoose,
  onSkip,
}: StorySceneOverlayProps) {
  const [remainingSec, setRemainingSec] = useState(beat.durationSec);
  const [holdProgress, setHoldProgress] = useState(0);
  const hasChoices = Boolean(beat.choices && beat.choices.length > 0);
  // Narrative beats are unvoiced text cards — keep visible even when ambient radio captions are off
  const isVisible = Boolean(beat);
  void subtitlesEnabled;

  const beatStartMsRef = useRef<number>(performance.now());
  const holdStartMsRef = useRef<number | null>(null);
  const holdRafRef = useRef<number | null>(null);
  const skippedBeatIdRef = useRef<string | null>(null);
  const onSkipRef = useRef(onSkip);
  onSkipRef.current = onSkip;

  const stopHold = useCallback(() => {
    holdStartMsRef.current = null;
    if (holdRafRef.current !== null) {
      window.cancelAnimationFrame(holdRafRef.current);
      holdRafRef.current = null;
    }
    setHoldProgress(0);
  }, []);

  const startHold = useCallback(() => {
    if (hasChoices) return;
    if (skippedBeatIdRef.current === beat.id) return;
    if (performance.now() - beatStartMsRef.current < BEAT_INPUT_IGNORE_MS) return;
    if (holdStartMsRef.current !== null) return;

    holdStartMsRef.current = performance.now();
    const step = () => {
      if (holdStartMsRef.current === null) return;
      const elapsed = performance.now() - holdStartMsRef.current;
      const pct = Math.min(1, elapsed / HOLD_SKIP_MS);
      setHoldProgress(pct);
      if (pct >= 1) {
        holdStartMsRef.current = null;
        holdRafRef.current = null;
        skippedBeatIdRef.current = beat.id;
        onSkipRef.current();
        return;
      }
      holdRafRef.current = window.requestAnimationFrame(step);
    };
    holdRafRef.current = window.requestAnimationFrame(step);
  }, [beat.id, hasChoices]);

  useEffect(() => {
    beatStartMsRef.current = performance.now();
    skippedBeatIdRef.current = null;
    stopHold();
    setRemainingSec(beat.durationSec);
    if (hasChoices) return;

    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) / 1000;
      const left = Math.max(0, beat.durationSec - elapsed);
      setRemainingSec(left);
      if (left <= 0) {
        window.clearInterval(timer);
        if (skippedBeatIdRef.current !== beat.id) {
          skippedBeatIdRef.current = beat.id;
          onSkipRef.current();
        }
      }
    }, 50);
    return () => {
      window.clearInterval(timer);
      stopHold();
    };
  }, [beat.id, beat.durationSec, hasChoices, stopHold]);

  useEffect(() => {
    if (!isVisible || hasChoices) return;

    const onKeyDown = (e: KeyboardEvent) => {
      // Space is reserved for driving brake / aircraft climb — never skip beats with Space
      if (e.code !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      startHold();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Enter') {
        stopHold();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', stopHold);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', stopHold);
      stopHold();
    };
  }, [isVisible, hasChoices, startHold, stopHold]);

  const handleChooseWithGuard = (choiceId: StoryChoiceId) => {
    if (performance.now() - beatStartMsRef.current < BEAT_INPUT_IGNORE_MS) return;
    onChoose(choiceId);
  };

  const pct = Math.max(0, Math.min(100, (remainingSec / Math.max(0.5, beat.durationSec)) * 100));
  const roleLabel = language === 'en' ? beat.speakerRoleEn : beat.speakerRoleNy;
  const lineText = language === 'en' ? beat.textEn : beat.textNy;

  if (!isVisible) {
    return null;
  }

  return (
    <div
      data-ui-screen="story-overlay"
      className={`absolute inset-x-0 z-25 flex justify-center px-3 pointer-events-none ${
        hasChoices ? 'bottom-24 sm:bottom-28' : 'top-20 sm:top-24'
      }`}
    >
      <div
        className={`w-full pointer-events-auto shadow-[0_18px_48px_rgba(0,0,0,0.48)] ${
          hasChoices
            ? 'max-w-2xl rounded-xl border border-amber-400/40 bg-[#081218]/95 backdrop-blur-md p-4 sm:p-5'
            : 'relative overflow-hidden max-w-xl rounded-lg border border-white/15 bg-[#081218]/86 backdrop-blur-md px-4 py-2.5'
        }`}
      >
        <div className={`flex items-center justify-between gap-3 ${hasChoices ? 'mb-2.5' : 'mb-1.5'}`}>
          <div className="flex items-center gap-2 text-xs min-w-0">
            <Radio className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="font-display font-bold tracking-wide text-amber-300 shrink-0">{beat.speaker}</span>
            {hasChoices && (
              <>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="text-stone-300 truncate">{roleLabel}</span>
              </>
            )}
          </div>

          {!hasChoices && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                startHold();
              }}
              onPointerUp={stopHold}
              onPointerLeave={stopHold}
              onPointerCancel={stopHold}
              onBlur={stopHold}
              className="relative overflow-hidden flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#122029]/90 hover:bg-[#1a2f3c] px-3 py-1 min-h-[44px] min-w-[44px] text-[11px] font-display font-semibold text-stone-100 cursor-pointer select-none touch-none shrink-0"
            >
              <span
                aria-hidden="true"
                className="absolute inset-y-0 left-0 bg-amber-400/35 pointer-events-none"
                style={{ width: `${Math.round(holdProgress * 100)}%` }}
              />
              <span className="relative z-10 whitespace-nowrap">
                {language === 'en' ? 'Hold to Skip' : 'Gwirani'}
              </span>
              <FastForward className="relative z-10 w-3.5 h-3.5 text-amber-300 shrink-0" />
            </button>
          )}
        </div>

        <p className={`${hasChoices ? 'text-sm sm:text-[15px] leading-relaxed' : 'text-xs sm:text-sm leading-snug line-clamp-2'} text-stone-100`}>
          {lineText}
        </p>

        {hasChoices && beat.choices && (
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {beat.choices.map((ch) => (
              <button
                key={ch.id}
                onClick={() => handleChooseWithGuard(ch.id)}
                className="text-left rounded-lg border border-amber-400/35 bg-[#101e27] hover:bg-[#172a36] hover:border-amber-300/60 p-3.5 min-h-[48px] transition-colors cursor-pointer"
              >
                <div className="font-display text-xs sm:text-sm font-bold text-amber-300">
                  {language === 'en' ? ch.labelEn : ch.labelNy}
                </div>
                <div className="mt-1 text-xs text-stone-300 leading-snug">
                  {language === 'en' ? ch.subtextEn : ch.subtextNy}
                </div>
              </button>
            ))}
          </div>
        )}

        {!hasChoices && (
          <div className="absolute bottom-0 inset-x-0 h-[2px] bg-white/10 overflow-hidden">
            <div className="h-full bg-amber-400 transition-none" style={{ width: `${pct}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}
