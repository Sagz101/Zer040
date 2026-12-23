/**
 * Compact non-blocking tutorial coach card overlay with Skip Confirmation.
 */

import { useState } from 'react';
import type { Language } from '../../types/game';
import { CoachMark } from '../design';
import { TUTORIAL_STEPS, type TutorialStepDef } from './onboardingFsm';

interface TutorialCoachOverlayProps {
  step: TutorialStepDef;
  language: Language;
  onAcknowledge: () => void;
  onConfirmSkip: () => void;
}

export function TutorialCoachOverlay({
  step,
  language,
  onAcknowledge,
  onConfirmSkip,
}: TutorialCoachOverlayProps) {
  const [confirmSkip, setConfirmSkip] = useState(false);

  return (
    <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-3 w-full max-w-sm">
      {confirmSkip ? (
        <CoachMark
          testId="tutorial-skip-confirm"
          title={language === 'en' ? 'Skip remaining tutorial?' : 'Dumphani malangizo?'}
          body={
            language === 'en'
              ? 'You can replay the tutorial anytime from Help Center.'
              : 'Mutha kuwabwereranso mu Malo Othandiza.'
          }
          primaryLabel={language === 'en' ? 'Skip' : 'Dumphani'}
          onAcknowledge={() => {
            setConfirmSkip(false);
            onConfirmSkip();
          }}
          onSkip={() => setConfirmSkip(false)}
        />
      ) : (
        <CoachMark
          testId={`tutorial-coach-${step.id}`}
          stepText={`${step.order}/${TUTORIAL_STEPS.length} · [${step.keyGlyph}]`}
          title={language === 'en' ? step.titleEn : step.titleNy}
          body={language === 'en' ? step.hintEn : step.hintNy}
          primaryLabel={language === 'en' ? 'Got it' : 'Ndazindikira'}
          onAcknowledge={onAcknowledge}
          onSkip={() => setConfirmSkip(true)}
        />
      )}
    </div>
  );
}
