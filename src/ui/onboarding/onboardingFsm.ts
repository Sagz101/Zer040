/**
 * Pure deterministic Progressive Onboarding FSM for ZERO40: Malawi Pursuit.
 * Resumable 8-step action-detected tutorial, skip/reset transitions, and safe serialization.
 */

import { UI_CONFIG } from '../design/uiConfig';

export type OnboardingPhase = 'welcome' | 'inputCheck' | 'preferences' | 'tutorial' | 'complete' | 'skipped';

export type TutorialActionId =
  | 'accelerate'
  | 'steer'
  | 'brake'
  | 'camera'
  | 'boost'
  | 'lookBack'
  | 'minimap'
  | 'ruralAlert';

export interface TutorialStepDef {
  id: TutorialActionId;
  order: number;
  titleEn: string;
  titleNy: string;
  hintEn: string;
  hintNy: string;
  keyGlyph: string;
}

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = Object.freeze([
  { id: 'accelerate', order: 1, titleEn: 'Roll Out', titleNy: 'Yambani Kuyenda', hintEn: 'Hold throttle to pull away onto Capital Avenue.', hintNy: 'Gwirani mafuta kuti muyambe.', keyGlyph: 'W' },
  { id: 'steer', order: 2, titleEn: 'Smooth Steering', titleNy: 'Tembenukani Bwino', hintEn: 'Keep left and steer smoothly around market traffic.', hintNy: 'Yendani kumanzere pamsewu.', keyGlyph: 'A / D' },
  { id: 'brake', order: 3, titleEn: 'Controlled Braking', titleNy: 'Buleki Modekha', hintEn: 'Tap brake before intersections to hold grip.', hintNy: 'Gwirani buleki pafupi ndi mphambano.', keyGlyph: 'S' },
  { id: 'camera', order: 4, titleEn: 'Switch Camera', titleNy: 'Sinthani Kamera', hintEn: 'Cycle Chase, Far Chase, Bonnet, RHD Cockpit, or Action cam.', hintNy: 'Sinthani kamera ya galimoto.', keyGlyph: 'V / N' },
  { id: 'boost', order: 5, titleEn: 'Burst Boost', titleNy: 'Gwiritsani Boost', hintEn: 'Tap boost on a clear straight to open a gap.', hintNy: 'Dinani boost pamsewu wowongoka.', keyGlyph: 'Shift' },
  { id: 'lookBack', order: 6, titleEn: 'Check Behind', titleNy: 'Yang’anani Kumbuyo', hintEn: 'Hold look-back to spot 990 patrols or chopper lock.', hintNy: 'Gwirani kuti muone kumbuyo.', keyGlyph: 'B' },
  { id: 'minimap', order: 7, titleEn: 'Read the Route', titleNy: 'Werengani Mapu', hintEn: 'Follow the teal corridor on the minimap to your checkpoint.', hintNy: 'Tsatirani mzere wa pa mapu.', keyGlyph: 'M' },
  { id: 'ruralAlert', order: 8, titleEn: 'Rural 990 Dispatch', titleNy: 'Apolisi 990 Kumidzi', hintEn: 'Watch signal bars in rural corridors before calling 990.', hintNy: 'Yang’anani sigino musanayimbire 990.', keyGlyph: 'C' },
]);

export interface OnboardingState {
  version: 1;
  phase: OnboardingPhase;
  completedActions: TutorialActionId[];
  currentStepIndex: number;
  skipConfirmed: boolean;
  welcomeElapsedSec: number;
  timeToFirstDriveSec: number | null;
}

export function createOnboardingState(): OnboardingState {
  return {
    version: 1,
    phase: 'welcome',
    completedActions: [],
    currentStepIndex: 0,
    skipConfirmed: false,
    welcomeElapsedSec: 0,
    timeToFirstDriveSec: null,
  };
}

export function advanceOnboardingPhase(state: OnboardingState, elapsedSec = 0): OnboardingState {
  const nextElapsed = state.welcomeElapsedSec + Math.max(0, elapsedSec);
  if (state.phase === 'welcome') {
    return { ...state, phase: 'inputCheck', welcomeElapsedSec: nextElapsed };
  }
  if (state.phase === 'inputCheck') {
    return { ...state, phase: 'preferences', welcomeElapsedSec: nextElapsed };
  }
  if (state.phase === 'preferences') {
    return { ...state, phase: 'tutorial', welcomeElapsedSec: nextElapsed };
  }
  return state;
}

export function markTutorialAction(
  state: OnboardingState,
  action: TutorialActionId,
  driveElapsedSec?: number,
): OnboardingState {
  const alreadyDone = state.completedActions.includes(action);
  const completedActions = alreadyDone ? state.completedActions : [...state.completedActions, action];
  const nextIdx = TUTORIAL_STEPS.findIndex((step) => !completedActions.includes(step.id));
  const allDone = nextIdx === -1;

  const firstDrive =
    state.timeToFirstDriveSec === null && action === 'accelerate' && typeof driveElapsedSec === 'number'
      ? Math.max(0, Math.round(driveElapsedSec))
      : state.timeToFirstDriveSec;

  return {
    ...state,
    completedActions,
    currentStepIndex: allDone ? TUTORIAL_STEPS.length : nextIdx,
    phase: allDone && state.phase === 'tutorial' ? 'complete' : state.phase,
    timeToFirstDriveSec: firstDrive,
  };
}

export function skipOnboarding(state: OnboardingState, confirmed: boolean): OnboardingState {
  if (!confirmed) return state;
  return { ...state, phase: 'skipped', skipConfirmed: true };
}

export function resumeOnboardingTutorial(state: OnboardingState): OnboardingState {
  if (state.completedActions.length >= TUTORIAL_STEPS.length) {
    return { ...state, phase: 'complete' };
  }
  const nextIdx = TUTORIAL_STEPS.findIndex((step) => !state.completedActions.includes(step.id));
  return {
    ...state,
    phase: 'tutorial',
    skipConfirmed: false,
    currentStepIndex: nextIdx === -1 ? 0 : nextIdx,
  };
}

export function resetOnboardingState(): OnboardingState {
  return createOnboardingState();
}

export function getActiveTutorialStep(state: OnboardingState): TutorialStepDef | null {
  if (state.phase !== 'tutorial') return null;
  return TUTORIAL_STEPS[state.currentStepIndex] ?? null;
}

export function serializeOnboardingState(state: OnboardingState): string {
  return JSON.stringify(state);
}

export function deserializeOnboardingState(raw: string | null | undefined): OnboardingState {
  if (!raw) return createOnboardingState();
  try {
    const parsed = JSON.parse(raw) as Partial<OnboardingState>;
    const validPhases: readonly OnboardingPhase[] = ['welcome', 'inputCheck', 'preferences', 'tutorial', 'complete', 'skipped'];
    const validIds = new Set<string>(TUTORIAL_STEPS.map((s) => s.id));
    const phase: OnboardingPhase =
      parsed.phase && validPhases.includes(parsed.phase) ? parsed.phase : 'welcome';
    const completedActions: TutorialActionId[] = Array.isArray(parsed.completedActions)
      ? parsed.completedActions.filter((id): id is TutorialActionId => typeof id === 'string' && validIds.has(id))
      : [];
    const nextIdx = TUTORIAL_STEPS.findIndex((s) => !completedActions.includes(s.id));
    return {
      version: 1,
      phase,
      completedActions,
      currentStepIndex: nextIdx === -1 ? TUTORIAL_STEPS.length : nextIdx,
      skipConfirmed: Boolean(parsed.skipConfirmed),
      welcomeElapsedSec: typeof parsed.welcomeElapsedSec === 'number' && Number.isFinite(parsed.welcomeElapsedSec)
        ? Math.min(UI_CONFIG.onboarding.welcomeMaxSec, Math.max(0, parsed.welcomeElapsedSec))
        : 0,
      timeToFirstDriveSec: typeof parsed.timeToFirstDriveSec === 'number' && Number.isFinite(parsed.timeToFirstDriveSec)
        ? Math.max(0, parsed.timeToFirstDriveSec)
        : null,
    };
  } catch {
    return createOnboardingState();
  }
}
